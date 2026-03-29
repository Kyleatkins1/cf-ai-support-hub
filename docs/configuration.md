# Configuration Reference

## Worker Environment Variables

Set these with `npx wrangler secret put` (for secrets) or directly in `wrangler.toml` (for non-sensitive vars).

### Required

| Variable | Type | Description |
|---|---|---|
| `AI_API_KEY` | Secret | Your Claude or OpenAI API key |
| `ALLOWED_ORIGINS` | Secret | Comma-separated list of allowed origins, e.g. `myapp.com,app.myapp.com` |

### Optional

| Variable | Default | Description |
|---|---|---|
| `AI_PROVIDER` | `claude` | AI provider: `claude` or `openai` |
| `AI_MODEL` | `claude-haiku-4-5-20251001` | Model identifier |
| `AI_BASE_URL` | _(Anthropic/OpenAI default)_ | Override API endpoint (for Groq, Ollama, etc.) |
| `RATE_LIMIT_RPM` | `20` | Max requests per IP per minute |
| `ENABLE_LOGGING` | `false` | Set to `true` to log conversations to D1 |

### Model recommendations

| Use case | Recommended model | Why |
|---|---|---|
| General support chat | `claude-haiku-4-5-20251001` | Fast, cheap, more than capable |
| Complex technical questions | `claude-sonnet-4-6` | Smarter, worth the extra cost |
| Compliance/legal-sensitive | `claude-sonnet-4-6` | Fewer hallucinations on nuanced topics |
| OpenAI alternative | `gpt-4o-mini` | Cheapest GPT option |

---

## Product Configuration (`products.ts`)

Each entry in `products.ts` maps a `productId` to a support configuration.

```typescript
interface ProductConfig {
  name: string;          // Display name (used in logs)
  systemPrompt: string;  // Instructions for the AI
  maxTokens?: number;    // Max response length (default: 400)
  fallbackMessage?: string; // Shown when AI can't help
}
```

### Tips for effective system prompts

**1. Describe the product clearly**
```
You are the support assistant for Acme CRM, a customer relationship 
management tool for small sales teams.
```

**2. List the most common questions with direct answers**
```
COMMON QUESTIONS:
Q: How do I import contacts?
A: Go to Contacts → Import → Upload CSV. The file must have columns: 
   first_name, last_name, email.
```

**3. Set tone expectations**
```
TONE: Professional but warm. Users are busy salespeople — be concise.
```

**4. Define escalation paths**
```
ESCALATION: For billing issues, direct to billing@acmecrm.com.
For bugs, ask them to submit a ticket at acmecrm.com/support.
```

**5. Tell it what NOT to do**
```
Do NOT speculate about features that aren't listed here.
If you don't know the answer, say so clearly.
```

### Token budgeting

Your system prompt + conversation history + response all consume tokens.

| `maxTokens` | Best for |
|---|---|
| `200–300` | Simple FAQ bots, short answers |
| `400–500` | General support (recommended default) |
| `600–800` | Complex technical explanations |

Keep system prompts under 1,500 tokens. Longer prompts cost more and rarely improve quality meaningfully.

---

## Widget Configuration (`window.SupportHubConfig`)

```typescript
interface SupportHubConfig {
  workerUrl: string;          // Required. Your deployed Worker URL
  productId: string;          // Required. Must match a key in products.ts
  productName?: string;       // Widget header text (default: "Support")
  accentColor?: string;       // Hex color (default: "#6366f1")
  position?: "bottom-right" | "bottom-left"; // (default: "bottom-right")
  greeting?: string;          // First message shown (default: "Hi! How can I help?")
  placeholder?: string;       // Input placeholder text
  avatarUrl?: string;         // URL to logo image for widget header
}
```

### Multiple products on one site

If you have a site that serves multiple products (e.g. a portal), you can dynamically set the `productId`:

```javascript
window.SupportHubConfig = {
  workerUrl: "https://support.yourworker.workers.dev",
  productId: getCurrentProductId(), // Your function
  productName: getCurrentProductName(),
  accentColor: "#6366f1"
};
```

### Styling tips

The widget injects a `<style>` tag with CSS custom properties. You can override them:

```css
/* Override widget accent after it loads */
:root {
  --sh-accent: #your-brand-color;
  --sh-accent-dark: #your-brand-color-darker;
}
```

---

## CORS Configuration

The `ALLOWED_ORIGINS` secret controls which domains can call your Worker.

```
# Single domain
myapp.com

# Multiple domains (comma-separated)
myapp.com,app.myapp.com,www.myapp.com,staging.myapp.com

# Allow all (NOT recommended for production)
*
```

Localhost is always allowed for development — you don't need to add it.

---

## Rate Limiting

Rate limiting is per-IP using a 60-second rolling window.

```toml
# In wrangler.toml
[vars]
RATE_LIMIT_RPM = "20"   # 20 requests per minute per IP
```

At 20 RPM, a user can have a sustained back-and-forth conversation without hitting the limit. This is primarily to prevent abuse, not restrict normal usage.

---

## D1 Logging Schema

If `ENABLE_LOGGING=true`, conversations are written to a D1 table:

```sql
CREATE TABLE IF NOT EXISTS conversations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  TEXT,
  product_id  TEXT NOT NULL,
  role        TEXT NOT NULL,        -- 'user' or 'assistant'
  content     TEXT NOT NULL,
  ip_hash     TEXT,                 -- SHA-256 hash, first 16 chars
  created_at  TEXT DEFAULT (datetime('now'))
);
```

To create this table after enabling D1:

```bash
npx wrangler d1 execute support-hub-logs --remote \
  --command "CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT,
    product_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    ip_hash TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );"
```

To query your logs:

```bash
npx wrangler d1 execute support-hub-logs --remote \
  --command "SELECT product_id, role, content, created_at 
             FROM conversations 
             ORDER BY created_at DESC 
             LIMIT 50;"
```
