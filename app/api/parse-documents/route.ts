import { NextResponse } from "next/server";
import { OpenAI } from "openai";
import { Composio } from "@composio/core";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY!,
  toolkitVersions: {
    gmail: process.env.COMPOSIO_GMAIL_TOOLKIT_VERSION!,
  },
});

interface ExtractedProduct {
  product_code: string;
  item_name: string;
  unit: string;
  quantity: number;
}

interface ToolCallResult {
  content: string | Record<string, unknown>;
}

interface ComposioResponse {
  successfull?: boolean;
  data?: {
    file?: {
      s3url?: string;
    };
  };
}

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    console.log("🔍 Starting document parser...");

    const { data: emails, error: fetchError } = await supabase
      .from("messages")
      .select("*")
      .in("status", ["pending", "failed"])
      .not("raw_data->attachments", "is", null);

    if (fetchError) throw fetchError;

    console.log(`📨 Found ${emails?.length || 0} emails to process`);

    let processedCount = 0;
    let errorCount = 0;

    for (const email of emails || []) {
      try {
        console.log(`\n📄 Processing email: ${email.subject}`);

        const attachments = email.raw_data?.attachments || [];

        if (attachments.length === 0) {
          console.log("⚠️ No attachments found, skipping...");
          await supabase
            .from("messages")
            .update({ status: "failed" })
            .eq("id", email.id);
          errorCount++;
          continue;
        }

        for (
          let attachmentIndex = 0;
          attachmentIndex < attachments.length;
          attachmentIndex++
        ) {
          const attachment = attachments[attachmentIndex];
          console.log(
            `\n📎 Processing attachment ${attachmentIndex + 1}/${
              attachments.length
            }: ${attachment.filename}`
          );

          try {
            if (
              attachment.filename.toLowerCase().includes("t&c") ||
              attachment.filename.toLowerCase().includes("terms")
            ) {
              console.log("⏭️ Skipping terms & conditions file");
              continue;
            }

            const entityId = process.env.COMPOSIO_ENTITY_ID!;
            const tools = await composio.tools.get(entityId, {
              toolkits: ["gmail"],
            });

            console.log("⬇️ Downloading attachment via Composio...");

            const downloadResponse = await openai.chat.completions.create({
              model: "gpt-4-turbo-preview",
              messages: [
                {
                  role: "system",
                  content:
                    "You are a Gmail assistant that downloads email attachments.",
                },
                {
                  role: "user",
                  content: `Download the attachment with ID "${attachment.attachmentId}" from message ID "${email.gmail_message_id}".`,
                },
              ],
              tools: tools,
              tool_choice: "auto",
            });

            let s3Url: string | null = null;

            if (downloadResponse.choices[0].message.tool_calls) {
              const results = (await composio.provider.handleToolCalls(
                entityId,
                downloadResponse
              )) as ToolCallResult[];

              for (const result of results) {
                const content =
                  typeof result.content === "string"
                    ? result.content
                    : JSON.stringify(result.content);

                const parsed = JSON.parse(content) as ComposioResponse;

                if (parsed.data?.file?.s3url) {
                  s3Url = parsed.data.file.s3url;
                  break;
                }
              }
            }

            if (!s3Url) {
              throw new Error(
                `Failed to get download URL for: ${attachment.filename}`
              );
            }

            console.log(`✅ Got S3 URL, fetching file...`);

            const fileResponse = await fetch(s3Url);
            if (!fileResponse.ok) {
              throw new Error(`Failed to fetch file: ${fileResponse.status}`);
            }

            const fileBuffer = await fileResponse.arrayBuffer();
            console.log(`✅ Downloaded ${attachment.filename}`);

            const fileExt = attachment.filename.toLowerCase().split(".").pop();
            let textContent = "";

            if (fileExt === "xlsx" || fileExt === "xlsm" || fileExt === "xls") {
              console.log("📊 Parsing Excel file...");

              const workbook = new ExcelJS.Workbook();
              await workbook.xlsx.load(fileBuffer);

              const worksheet = workbook.worksheets[0];
              const allRows: unknown[][] = [];

              worksheet.eachRow((row) => {
                const values = row.values as unknown[];
                allRows.push(values.slice(1));
              });

              // Find header row
              let headerIndex = -1;
              for (let i = 0; i < Math.min(50, allRows.length); i++) {
                const rowText = allRows[i]
                  .map((v) => String(v || "").toUpperCase())
                  .join(" ");
                if (
                  rowText.includes("ITEM") &&
                  rowText.includes("UNIT") &&
                  rowText.includes("QUANTITY")
                ) {
                  headerIndex = i;
                  console.log(`📋 Found header at row ${i + 1}`);
                  break;
                }
              }

              if (headerIndex === -1) {
                throw new Error("Could not find product table header");
              }

              // Extract product rows
              const products: string[] = [];
              for (let i = headerIndex + 1; i < allRows.length; i++) {
                const row = allRows[i];
                const rowNum = row[0];
                const refNo = row[1];
                const item = row[3];
                const quantity = row[6];

                if (!rowNum || !refNo || !item || !quantity) continue;
                if (String(refNo).length < 3) continue;

                products.push(
                  `Code: ${refNo} | Item: ${item} | Desc: ${
                    row[4] || ""
                  } | Unit: ${row[5] || ""} | Qty: ${quantity}`
                );
              }

              textContent = products.join("\n");
              console.log(`📝 Extracted ${products.length} product rows`);
            } else if (fileExt === "pdf") {
              console.log("📄 Parsing PDF...");

              const base64Data = Buffer.from(fileBuffer).toString("base64");
              const pdfResponse = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [
                  {
                    role: "user",
                    content: [
                      { type: "text", text: "Extract all text:" },
                      {
                        type: "image_url",
                        image_url: {
                          url: `data:application/pdf;base64,${base64Data}`,
                        },
                      },
                    ],
                  },
                ],
                max_tokens: 4096,
              });

              textContent = pdfResponse.choices[0].message.content || "";
            } else {
              throw new Error(`Unsupported file type: ${fileExt}`);
            }

            console.log("🤖 Extracting products...");

            const parseResponse = await openai.chat.completions.create({
              model: "gpt-4o",
              messages: [
                {
                  role: "system",
                  content: `Parse product data. Return JSON:
{
  "products": [
    {"product_code": "CODE", "item_name": "Name", "unit": "UNIT", "quantity": 10}
  ]
}`,
                },
                {
                  role: "user",
                  content: textContent.substring(0, 50000),
                },
              ],
              max_tokens: 4096,
              temperature: 0,
            });

            const extractedResponse = parseResponse.choices[0].message.content;
            const jsonMatch = extractedResponse?.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
              throw new Error("Failed to extract JSON");
            }

            const extracted = JSON.parse(jsonMatch[0]) as {
              products: ExtractedProduct[];
            };

            console.log(`✅ Extracted ${extracted.products.length} products`);

            const itemsToInsert = extracted.products.map((product) => ({
              message_id: email.id,
              attachment_filename: attachment.filename,
              attachment_index: attachmentIndex,
              product_code: product.product_code || null,
              item_name: product.item_name,
              unit: product.unit || null,
              quantity: product.quantity,
              raw_data: product,
            }));

            const { error: insertError } = await supabase
              .from("quotation_items")
              .insert(itemsToInsert);

            if (insertError) throw insertError;

            console.log(`✅ Saved ${itemsToInsert.length} products`);

            await supabase.from("agent_runs").insert({
              message_id: email.id,
              agent_type: "document_parser",
              status: "completed",
              input_data: {
                attachment: attachment.filename,
                attachment_index: attachmentIndex,
              },
              output_data: { products_extracted: extracted.products.length },
            });
          } catch (attachmentError) {
            console.error(`❌ Error:`, attachmentError);

            await supabase.from("agent_runs").insert({
              message_id: email.id,
              agent_type: "document_parser",
              status: "failed",
              input_data: {
                attachment: attachment.filename,
                attachment_index: attachmentIndex,
              },
              error_message:
                attachmentError instanceof Error
                  ? attachmentError.message
                  : String(attachmentError),
            });
          }
        }

        await supabase
          .from("messages")
          .update({ status: "parsed" })
          .eq("id", email.id);

        processedCount++;
      } catch (emailError) {
        console.error(`❌ Error:`, emailError);

        await supabase
          .from("messages")
          .update({ status: "failed" })
          .eq("id", email.id);

        await supabase.from("agent_runs").insert({
          message_id: email.id,
          agent_type: "document_parser",
          status: "failed",
          error_message:
            emailError instanceof Error
              ? emailError.message
              : String(emailError),
        });

        errorCount++;
      }
    }

    console.log(
      `\n✅ Complete: ${processedCount} succeeded, ${errorCount} failed`
    );

    return NextResponse.json({
      success: true,
      processed: processedCount,
      failed: errorCount,
    });
  } catch (error) {
    console.error("❌ Fatal error:", error);

    await supabase.from("system_logs").insert({
      level: "error",
      message: error instanceof Error ? error.message : "Unknown error",
      metadata: { error: String(error), context: "document_parser" },
    });

    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
