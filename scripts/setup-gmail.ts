import { Composio } from '@composio/core';

const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY!
});

async function setupGmail() {
  const userId = "default-user";
  const authConfigId = process.env.COMPOSIO_GMAIL_AUTH_CONFIG_ID!;

  if (!authConfigId) {
    console.error("❌ COMPOSIO_GMAIL_AUTH_CONFIG_ID not found in environment variables");
    console.log("\n📝 Steps to get Auth Config ID:");
    console.log("1. Visit https://app.composio.dev");
    console.log("2. Go to Apps → Gmail");
    console.log("3. Create Auth Config (OAuth2)");
    console.log("4. Copy the Auth Config ID (starts with ac_)");
    console.log("5. Add it to your .env.local file");
    return;
  }

  console.log("🔗 Initiating Gmail connection...");
  console.log(`   User ID: ${userId}`);
  console.log(`   Auth Config: ${authConfigId}`);
  
  try {
    // Create connection request with correct arguments
    const connectionRequest = await composio.connectedAccounts.initiate(
      userId,
      authConfigId
    );

    console.log("\n📧 IMPORTANT: Visit this URL to authenticate Gmail:");
    console.log(connectionRequest.redirectUrl);
    console.log("\n⏳ Waiting for you to complete authentication...");
    console.log("(This will timeout after 60 seconds)");

    // Wait for connection to complete (60 second timeout)
    await connectionRequest.waitForConnection(60);

    console.log("\n✅ Connection successful!");

    // List all connected accounts for this user
    const connections = await composio.connectedAccounts.list({
      userIds: [userId] // Note: plural 'userIds', not 'userId'
    });

    console.log("\n📋 Connected accounts:");
    console.log(JSON.stringify(connections, null, 2));

  } catch (error) {
    console.error("\n❌ Error during setup:");
    if (error instanceof Error) {
      console.error(error.message);
    } else {
      console.error(error);
    }
  }
}

setupGmail().catch(console.error);