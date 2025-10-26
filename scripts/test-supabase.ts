import "dotenv/config"; // ← Add this at the very top!
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function testConnection() {
  console.log("🔍 Testing Supabase connection...");
  console.log(
    "URL:",
    process.env.NEXT_PUBLIC_SUPABASE_URL?.substring(0, 30) + "..."
  ); // Debug

  // Test: Insert a dummy log
  const { data, error } = await supabase
    .from("system_logs")
    .insert({
      level: "info",
      message: "Test connection successful",
      metadata: { test: true },
    })
    .select();

  if (error) {
    console.error("❌ Error:", error);
  } else {
    console.log("✅ Success! Data:", data);
  }
}

testConnection().catch(console.error);
