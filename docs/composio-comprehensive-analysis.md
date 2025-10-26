# Composio Platform - Comprehensive Documentation Analysis

## Executive Summary

Composio is a comprehensive platform that enables AI agents to take real-world actions through 3000+ pre-built integrations. It abstracts away the complexity of individual API integrations, authentication flows, and tool formatting, allowing developers to focus on agent reasoning rather than integration plumbing.

## Core Architecture

### Platform Overview

- **Purpose**: Bridge between AI agents and external services/APIs
- **Scale**: 3000+ tools across popular apps (Gmail, GitHub, Slack, Notion, etc.)
- **Authentication**: Handles OAuth2, API keys, Bearer tokens, Basic Auth
- **Integration**: Works with OpenAI, Anthropic, LangChain, Vercel AI SDK
- **Execution**: Automatic tool call optimization for better accuracy

### Key Components

1. **Tools** - Individual API actions with schema, parameters, and return types
2. **Toolkits** - Collections of related tools (e.g., Gmail toolkit, GitHub toolkit)
3. **Auth Configs** - Authentication blueprints defining how auth works per toolkit
4. **Connected Accounts** - User-specific authenticated connections to services
5. **Triggers** - Event-driven automation when external events occur
6. **User Management** - Scoping system for multi-user applications

## Authentication System

### Auth Config Creation

```python
# Dashboard or programmatic creation
auth_config = composio.auth_configs.create(
    toolkit="gmail",
    auth_scheme="OAUTH2",
    scopes=["gmail.modify", "gmail.readonly"]
)
```

### Connection Methods

#### 1. Hosted Authentication (Connect Link)

```python
connection_request = composio.connected_accounts.link(
    user_id="user-123",
    auth_config_id="ac_xxx",
    callback_url="https://your-app.com/callback"
)
# User visits connection_request.redirect_url
connected_account = connection_request.wait_for_connection()
```

#### 2. Direct SDK Integration

```python
# OAuth Flow
connection_request = composio.connected_accounts.initiate(
    user_id="user-123",
    auth_config_id="ac_xxx",
    config={"auth_scheme": "OAUTH2"},
    callback_url="https://your-app.com/callback"
)

# API Key Flow
connection_request = composio.connected_accounts.initiate(
    user_id="user-123",
    auth_config_id="ac_xxx",
    config={"auth_scheme": "API_KEY", "val": {"api_key": "user_key"}}
)
```

### Supported Auth Methods

- **OAuth2** - Most common for consumer apps (Gmail, GitHub, Slack)
- **API Key** - Developer/enterprise tools (Stripe, Perplexity)
- **Bearer Token** - Similar to API keys
- **Basic Auth** - Username/password combinations
- **Custom Schemes** - Toolkit-specific authentication

## Tool Execution

### 1. Chat Completions (Recommended)

```python
from composio import Composio
from composio_openai import OpenAIProvider
from openai import OpenAI

composio = Composio(provider=OpenAIProvider())
openai = OpenAI()

# Get tools for user
tools = composio.tools.get(
    user_id="user-123",
    tools=["GMAIL_SEND_EMAIL", "GITHUB_CREATE_ISSUE"]
)

# Execute via OpenAI
response = openai.chat.completions.create(
    model="gpt-4o",
    tools=tools,
    messages=[{"role": "user", "content": "Send email and create GitHub issue"}]
)

# Handle tool calls
result = composio.provider.handle_tool_calls(
    user_id="user-123",
    response=response
)
```

### 2. Direct Tool Execution

```python
# Execute tool directly without LLM
result = composio.tools.execute(
    "GITHUB_LIST_STARGAZERS",
    user_id="user-123",
    arguments={"owner": "ComposioHQ", "repo": "composio", "page": 1}
)
```

### 3. Proxy Execute (Custom API Calls)

```python
# Call any API endpoint with injected auth
response = composio.tools.proxy(
    endpoint="/repos/composiohq/composio/issues/1",
    method="GET",
    connected_account_id="ca_xxx",
    parameters=[{
        "name": "Accept",
        "value": "application/vnd.github.v3+json",
        "type": "header"
    }]
)
```

## File Handling

### Automatic File Operations

```python
# File Upload - pass local paths, URLs, or File objects
result = composio.tools.execute(
    "GOOGLEDRIVE_UPLOAD_FILE",
    user_id="user-123",
    arguments={"file_to_upload": "/path/to/document.pdf"}
)

# File Download - returns local file path
composio = Composio(
    api_key="key",
    file_download_dir="./downloads"
)
result = composio.tools.execute(
    "GOOGLEDRIVE_DOWNLOAD_FILE",
    user_id="user-123",
    arguments={"file_id": "file_id"}
)
# result contains local file path
```

### Manual File Handling (TypeScript)

```typescript
const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY,
  autoUploadDownloadFiles: false,
});

// Manual upload
const fileData = await composio.files.upload({
  filePath: path.join(__dirname, "document.pdf"),
  toolSlug: "GOOGLEDRIVE_UPLOAD_FILE",
  toolkitSlug: "googledrive",
});
```

## Triggers & Event Automation

### Trigger Creation

```python
# Check required configuration
trigger_type = composio.triggers.get_type("GITHUB_COMMIT_EVENT")
print(trigger_type.config)  # Shows required fields

# Create trigger
trigger = composio.triggers.create(
    slug="GITHUB_COMMIT_EVENT",
    user_id="user-123",
    trigger_config={"owner": "repo-owner", "repo": "repo-name"}
)
```

### Webhook Subscription (Production)

```python
# Configure webhook URL in dashboard settings
# Implement webhook handler
from fastapi import FastAPI, Request

app = FastAPI()

@app.post("/webhook")
async def webhook_handler(request: Request):
    payload = await request.json()
    print(f"Received trigger: {payload}")
    # Process trigger event
    return {"status": "success"}
```

### Direct Subscription (Development)

```python
# For prototyping only
subscription = composio.triggers.subscribe()

@subscription.handle(trigger_id="trigger_xxx")
def handle_github_commit(data):
    print(f"New commit: {data}")
    # Custom logic here
```

## User Management Patterns

### Individual User Accounts (B2C)

```python
# Each user connects their own accounts
user_id = user.id  # Use database UUID/primary key

# User connects their personal Gmail
connection = composio.connected_accounts.initiate(
    user_id=user_id,
    auth_config_id="gmail_config"
)

# User executes tools on their own data
tools = composio.tools.get(user_id=user_id, toolkits=["gmail"])
```

### Organization Accounts (B2B)

```python
# Admin connects accounts, team members share access
org_id = organization.id  # Use organization UUID

# Admin connects company Slack
connection = composio.connected_accounts.initiate(
    user_id=org_id,  # Use org ID as user ID
    auth_config_id="slack_config"
)

# All team members use org ID for shared tools
tools = composio.tools.get(user_id=org_id, toolkits=["slack"])

# Implement permission checks in your app
if not user_can_send_messages(user.id, org_id):
    raise PermissionError("Insufficient permissions")
```

### Hybrid Pattern

```python
# Personal tools with user ID
personal_tools = composio.tools.get(
    user_id=user.id,
    toolkits=["gmail"]  # Personal Gmail
)

# Shared tools with org ID
shared_tools = composio.tools.get(
    user_id=user.organization_id,
    toolkits=["slack", "jira"]  # Company tools
)
```

## API Reference Structure

### Base URL

`https://backend.composio.dev/api/v3/`

### Authentication

All API calls require `x-api-key` header with your Composio API key.

### Key Endpoints

#### Session Management

- `GET /auth/session/info` - Get current session details

#### Connected Accounts

- `GET /connected_accounts` - List user's connected accounts
- `POST /connected_accounts` - Create new connection

#### Tools

- `GET /tools` - List available tools with filtering
  - Query params: `toolkit_slug`, `search`, `scopes`, `limit`, `cursor`
- `POST /tools/execute` - Execute tool directly
- `POST /tools/proxy` - Proxy request with auth injection

#### Triggers

- `GET /triggers` - List available triggers
- `POST /triggers` - Create new trigger
- `GET /triggers/{id}` - Get trigger details

## SDK Providers

### OpenAI Provider (Default)

```python
from composio_openai import OpenAIProvider
composio = Composio(provider=OpenAIProvider())

# Chat Completions API
response = openai.chat.completions.create(
    model="gpt-4o",
    tools=tools,
    messages=messages
)

# Responses API (Recommended for agentic flows)
from composio_openai import OpenAIResponsesProvider
composio = Composio(provider=OpenAIResponsesProvider())
response = openai.responses.create(
    model="gpt-5",
    tools=tools,
    input=input_messages
)
```

### Other Providers

- **Anthropic** - `composio_anthropic`
- **LangChain** - `composio_langchain`
- **Vercel AI SDK** - `composio_vercel`
- **Google AI** - `composio_google`

## Advanced Features

### Tool Modifiers

```python
# Intercept and modify tool schemas, requests, responses
def custom_modifier(tool_schema):
    # Modify schema before execution
    return modified_schema

composio = Composio(modifiers=[custom_modifier])
```

### Multiple Connected Accounts

```python
# User can have multiple accounts per toolkit
accounts = composio.connected_accounts.list(user_id="user-123")

# Execute on specific account
result = composio.tools.execute(
    "GMAIL_SEND_EMAIL",
    user_id="user-123",
    connected_account_id="ca_specific_account",
    arguments={"to": "user@example.com", "subject": "Test"}
)
```

### Toolkit Versioning

```python
# Specify toolkit versions
tools = composio.tools.get(
    user_id="user-123",
    toolkits=["gmail"],
    toolkit_versions={"gmail": "20241201_00"}
)
```

## Integration with Your SAP Automation System

### Current Usage Analysis

Your system uses Composio for:

1. **Gmail Integration**

   ```typescript
   // Current implementation in gmail-monitor/route.ts
   const tools = await composio.tools.get(entityId, { toolkits: ["gmail"] });

   const response = await openai.chat.completions.create({
     model: "gpt-4-turbo-preview",
     messages: [
       { role: "system", content: "Fetch unread emails from Gmail." },
       {
         role: "user",
         content: 'Fetch all unread emails using query "is:unread".',
       },
     ],
     tools: tools,
     tool_choice: "auto",
   });

   const results = await composio.provider.handleToolCalls(entityId, response);
   ```

2. **Document Processing**
   ```typescript
   // Current implementation in parse-documents/route.ts
   const downloadResponse = await openai.chat.completions.create({
     model: "gpt-4-turbo-preview",
     messages: [
       {
         role: "user",
         content: `Download the attachment with ID "${attachment.attachmentId}" from message ID "${email.gmail_message_id}".`,
       },
     ],
     tools: tools,
     tool_choice: "auto",
   });
   ```

### Recommended Improvements

1. **User Management**

   ```typescript
   // Replace COMPOSIO_ENTITY_ID with proper user scoping
   const userId = req.user?.id || `org_${process.env.ORGANIZATION_ID}`;
   const tools = await composio.tools.get(userId, { toolkits: ["gmail"] });
   ```

2. **Error Handling**

   ```typescript
   try {
     const result = await composio.provider.handleToolCalls(userId, response);
   } catch (error) {
     if (error.code === "AUTHENTICATION_FAILED") {
       // Redirect to re-authentication
     }
     // Handle other errors
   }
   ```

3. **Tool Optimization**
   ```typescript
   // Use specific tools instead of entire toolkits
   const tools = await composio.tools.get(userId, {
     tools: [
       "GMAIL_LIST_MESSAGES",
       "GMAIL_GET_MESSAGE",
       "GMAIL_DOWNLOAD_ATTACHMENT",
     ],
   });
   ```

## Best Practices

### Security

- Never use 'default' as userId in production
- Implement proper permission checks for organization tools
- Use stable, non-changing identifiers for user IDs
- Store auth configs securely, not in code

### Performance

- Cache tools list when possible
- Use specific tool names instead of entire toolkits
- Implement retry logic for rate limits
- Use proxy execute for custom API endpoints

### Error Handling

- Check connection status before tool execution
- Handle authentication failures gracefully
- Implement fallback mechanisms for critical operations
- Log tool execution results for debugging

### Development

- Use webhook.site or ngrok for local trigger testing
- Test with multiple user accounts to verify isolation
- Monitor trigger logs in Composio dashboard
- Use type-safe payload definitions for triggers

## Conclusion

Composio provides a robust, scalable platform for AI agent integrations. Your SAP automation system is well-positioned to leverage its capabilities, particularly for Gmail processing and potential future SAP Business One integration. The platform's user management, authentication handling, and tool execution capabilities align well with enterprise requirements.

Key areas for enhancement in your system:

1. Implement proper user scoping instead of single entity ID
2. Add comprehensive error handling and retry logic
3. Optimize tool selection for better performance
4. Consider adding trigger-based automation for real-time processing
