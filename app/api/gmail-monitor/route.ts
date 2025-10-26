// import { NextResponse } from "next/server";
// import { OpenAI } from "openai";
// import { Composio } from "@composio/core";
// import { createClient } from "@supabase/supabase-js";

// const openai = new OpenAI({
//   apiKey: process.env.OPENAI_API_KEY!,
// });

// const composio = new Composio({
//   apiKey: process.env.COMPOSIO_API_KEY!,
//   toolkitVersions: {
//     gmail: process.env.COMPOSIO_GMAIL_TOOLKIT_VERSION!,
//   },
// });

// interface GmailMessageFromComposio {
//   messageId: string;
//   threadId: string;
//   subject: string;
//   sender: string;
//   to: string;
//   messageText: string;
//   messageTimestamp: string;
//   attachmentList?: Array<{
//     attachmentId: string;
//     filename: string;
//     mimeType: string;
//   }>;
//   labelIds?: string[];
// }

// export async function GET() {
//   const supabase = createClient(
//     process.env.NEXT_PUBLIC_SUPABASE_URL!,
//     process.env.SUPABASE_SERVICE_ROLE_KEY!
//   );

//   try {
//     console.log("🔍 Starting Gmail monitor...");

//     const entityId = process.env.COMPOSIO_ENTITY_ID!;
//     const tools = await composio.tools.get(entityId, { toolkits: ["gmail"] });

//     console.log(`📧 Loaded ${tools.length} Gmail tools`);

//     const response = await openai.chat.completions.create({
//       model: "gpt-4-turbo-preview",
//       messages: [
//         { role: "system", content: "Fetch unread emails from Gmail." },
//         {
//           role: "user",
//           content: 'Fetch all unread emails using query "is:unread".',
//         },
//       ],
//       tools: tools,
//       tool_choice: "auto",
//     });

//     console.log("🤖 AI Response received");

//     const emails: GmailMessageFromComposio[] = [];

//     if (response.choices[0].message.tool_calls) {
//       const results = await composio.provider.handleToolCalls(
//         entityId,
//         response
//       );

//       for (const result of results) {
//         const content =
//           typeof result.content === "string"
//             ? result.content
//             : JSON.stringify(result.content);
//         try {
//           const parsed = JSON.parse(content);
//           if (parsed.data?.messages && Array.isArray(parsed.data.messages)) {
//             emails.push(...parsed.data.messages);
//           }
//         } catch (e) {
//           console.error("Error parsing result:", e);
//         }
//       }
//       console.log(`📨 Found ${emails.length} emails`);
//     }

//     let savedCount = 0;
//     for (const email of emails) {
//       const { error } = await supabase.from("messages").upsert(
//         {
//           gmail_message_id: email.messageId,
//           from_email: email.sender,
//           subject: email.subject,
//           received_at: email.messageTimestamp,
//           status: "pending",
//           raw_data: {
//             threadId: email.threadId,
//             to: email.to,
//             messageText: email.messageText,
//             attachments: email.attachmentList,
//             labels: email.labelIds,
//           },
//         },
//         { onConflict: "gmail_message_id", ignoreDuplicates: true }
//       );

//       if (!error) savedCount++;
//       else console.error("Error saving email:", error);
//     }

//     await supabase
//       .from("agent_runs")
//       .insert({
//         agent_type: "gmail_monitor",
//         status: "completed",
//         input_data: { action: "fetch_unread" },
//         output_data: { emails_found: emails.length, emails_saved: savedCount },
//       });

//     console.log(`✅ Saved ${savedCount} emails`);

//     return NextResponse.json({
//       success: true,
//       message: `Found ${emails.length} emails, saved ${savedCount}`,
//       emails_found: emails.length,
//       emails_saved: savedCount,
//     });
//   } catch (error) {
//     console.error("❌ Error:", error);
//     await supabase
//       .from("system_logs")
//       .insert({
//         level: "error",
//         message: error instanceof Error ? error.message : "Unknown error",
//         metadata: { error: String(error), context: "gmail_monitor" },
//       });
//     return NextResponse.json(
//       { success: false, error: String(error) },
//       { status: 500 }
//     );
//   }
// }

import { NextResponse } from "next/server";
import { OpenAI } from "openai";
import { Composio } from "@composio/core";
import { createClient } from "@supabase/supabase-js";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY!,
  toolkitVersions: {
    gmail: process.env.COMPOSIO_GMAIL_TOOLKIT_VERSION!,
  },
});

interface GmailMessageFromComposio {
  messageId: string;
  threadId: string;
  subject: string;
  sender: string;
  to: string;
  messageText: string;
  messageTimestamp: string;
  attachmentList?: Array<{
    attachmentId: string;
    filename: string;
    mimeType: string;
  }>;
  labelIds?: string[];
}

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    console.log("🔍 Starting Gmail monitor...");

    const entityId = process.env.COMPOSIO_ENTITY_ID!;
    const tools = await composio.tools.get(entityId, {
      tools: ["GMAIL_LIST_MESSAGES"],
    });
    // Loads 1 tool (97% reduction)

    console.log(`📧 Loaded ${tools.length} Gmail tools`);

    const response = await openai.chat.completions.create({
      model: "gpt-4-turbo-preview",
      messages: [
        {
          role: "system",
          content:
            "You are a Gmail assistant. When fetching emails, always use maxResults=100 to get as many emails as possible.",
        },
        {
          role: "user",
          content:
            'Fetch unread emails using query "is:unread" with maxResults set to 100.',
        },
      ],
      tools: tools,
      tool_choice: "auto",
    });

    console.log("🤖 AI Response received");

    const emails: GmailMessageFromComposio[] = [];

    if (response.choices[0].message.tool_calls) {
      const results = await composio.provider.handleToolCalls(
        entityId,
        response
      );

      for (const result of results) {
        const content =
          typeof result.content === "string"
            ? result.content
            : JSON.stringify(result.content);
        try {
          const parsed = JSON.parse(content);
          if (parsed.data?.messages && Array.isArray(parsed.data.messages)) {
            emails.push(...parsed.data.messages);
          }
        } catch (e) {
          console.error("Error parsing result:", e);
        }
      }
      console.log(`📨 Found ${emails.length} emails`);
    }

    let savedCount = 0;
    for (const email of emails) {
      const { error } = await supabase.from("messages").upsert(
        {
          gmail_message_id: email.messageId,
          from_email: email.sender,
          subject: email.subject,
          received_at: email.messageTimestamp,
          status: "pending",
          raw_data: {
            threadId: email.threadId,
            to: email.to,
            messageText: email.messageText,
            attachments: email.attachmentList,
            labels: email.labelIds,
          },
        },
        { onConflict: "gmail_message_id", ignoreDuplicates: true }
      );

      if (!error) savedCount++;
      else console.error("Error saving email:", error);
    }

    await supabase.from("agent_runs").insert({
      agent_type: "gmail_monitor",
      status: "completed",
      input_data: { action: "fetch_unread" },
      output_data: { emails_found: emails.length, emails_saved: savedCount },
    });

    console.log(`✅ Saved ${savedCount} emails`);

    return NextResponse.json({
      success: true,
      message: `Found ${emails.length} emails, saved ${savedCount}`,
      emails_found: emails.length,
      emails_saved: savedCount,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    await supabase.from("system_logs").insert({
      level: "error",
      message: error instanceof Error ? error.message : "Unknown error",
      metadata: { error: String(error), context: "gmail_monitor" },
    });
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
