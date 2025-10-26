import { Composio } from "@composio/core";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

async function test() {
  const composio = new Composio({
    apiKey: process.env.COMPOSIO_API_KEY!,
  });

  console.log("Testing Composio API...");

  // Try getting specific Gmail tools (optimized)
  const tools = await composio.tools.get(process.env.COMPOSIO_ENTITY_ID!, {
    tools: ["GMAIL_LIST_MESSAGES", "GMAIL_DOWNLOAD_ATTACHMENT"],
  });

  console.log(`✅ Got ${tools.length} Gmail tools (optimized)`);
  console.log("First tool:", tools[0]);
}

test().catch(console.error);
