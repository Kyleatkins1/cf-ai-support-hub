# Getting Started

This guide walks you from zero to a live AI support widget in under 30 minutes.

## Prerequisites

- Node.js 18+
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works)
- A Claude API key from [console.anthropic.com](https://console.anthropic.com) or an OpenAI API key
- `npm` or `pnpm`

---

## Step 1 — Clone and install

```bash
git clone https://github.com/your-org/cf-ai-support-hub.git
cd cf-ai-support-hub
npm install
```

---

## Step 2 — Authenticate with Cloudflare

```bash
npx wrangler login
```

This opens a browser window. Log in and authorize Wrangler.

---

## Step 3 — Create Cloudflare resources

### KV Namespace (for rate limiting)

```bash
cd packages/worker
npx wrangler kv namespace create RATE_LIMIT
```

Copy the `id` from the output. You'll need it in the next step.

### D1 Database (optional — for conversation logging)

```bash
npx wrangler d1 create support-hub-logs
```

Copy the `database_id` from the output.

---

## Step 4 — Configure wrangler.toml

```bash
cp wrangler.toml.example wrangler.toml
```

Open `wrangler.toml` and paste in your KV namespace ID (and optionally your D1 database ID).

```toml
[[kv_namespaces]]
binding = "RATE_LIMIT"
id = "YOUR_KV_NAMESPACE_ID_HERE"   # ← paste here
```

---

## Step 5 — Set your secrets

```bash
# Your AI API key
npx wrangler secret put AI_API_KEY
# → Paste your Claude or OpenAI API key when prompted

# Domains allowed to call your Worker (comma-separated)
npx wrangler secret put ALLOWED_ORIGINS
# → e.g.: myapp.com,app.myapp.com,www.myapp.com
```

---

## Step 6 — Configure your products

Open `packages/worker/src/config/products.ts`.

Add an entry for each of your products:

```typescript
export const products = {
  "my-saas": {
    name: "My SaaS",
    systemPrompt: `You are a helpful support assistant for My SaaS.
      
      KEY FEATURES:
      - [Describe feature 1]
      - [Describe feature 2]
      
      COMMON QUESTIONS:
      Q: How do I reset my password?
      A: Click "Forgot password" on the login page and follow the email link.
      
      ESCALATION: For billing issues, direct users to billing@mysaas.com`,
    maxTokens: 400,
    fallbackMessage: "Email us at support@mysaas.com"
  }
};
```

The more specific your system prompt, the better your support bot will be. Include your actual FAQs directly in the prompt.

---

## Step 7 — Deploy the Worker

```bash
npm run deploy
```

You'll see output like:

```
Deployed cf-ai-support-hub to:
  https://cf-ai-support-hub.YOUR-SUBDOMAIN.workers.dev
```

Save that URL — it's your `workerUrl`.

---

## Step 8 — Build the widget

```bash
npm run build --workspace=packages/widget
```

This outputs `packages/widget/dist/widget.iife.js`.

Host this file somewhere accessible — your CDN, Cloudflare Pages, or even a public GitHub release.

---

## Step 9 — Add the widget to your site

Add this to the `<body>` of any page you want the chat widget on:

```html
<script>
  window.SupportHubConfig = {
    workerUrl: "https://cf-ai-support-hub.YOUR-SUBDOMAIN.workers.dev",
    productId: "my-saas",
    productName: "My SaaS Support",
    accentColor: "#6366f1",   // Your brand color
    position: "bottom-right",
    greeting: "Hi! How can I help you today?",
    placeholder: "Ask a question..."
  };
</script>
<script src="https://your-cdn.com/widget.iife.js" async></script>
```

---

## Step 10 — Test it

Open your site and click the chat bubble in the corner. Ask a question about your product.

Check the Worker logs to confirm requests are going through:

```bash
npx wrangler tail
```

---

## Next steps

- [Configuration reference](./configuration.md) — All config options explained
- [Deploying to production](./deploying.md) — Custom domain, caching, and performance tips
- [Writing better system prompts](./examples/) — Example configs for different product types
