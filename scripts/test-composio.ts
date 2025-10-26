import { Composio } from "@composio/core";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

async function test() {
  const composio = new Composio({
    apiKey: process.env.COMPOSIO_API_KEY!,
  });

  console.log("Testing Composio API...");

  // Try getting tools
  const tools = await composio.tools.get(process.env.COMPOSIO_ENTITY_ID!, {
    toolkits: ["gmail"],
  });

  console.log(`✅ Got ${tools.length} tools`);
  console.log("First tool:", tools[0]);
}

test().catch(console.error);
