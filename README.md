# CF-AI-Support-Hub

> One Cloudflare Worker. Unlimited sites. AI support chat for every product you ship.

**CF-AI-Support-Hub** is an open-source, self-hosted AI customer support widget platform built on Cloudflare Workers. Drop a single `<script>` tag into any site and your visitors get instant AI-powered support — powered by Claude, OpenAI, or any compatible API.

Built and battle-tested by [Veritas Technology Solutions](https://veritastech.io).

---

## Why This Exists

You're a solo founder or small team shipping multiple products. You can't afford a $200/month Intercom plan for each one. You don't want to hire a support person. You just want a smart chatbot that knows your product and doesn't embarrass you.

This is that.

---

## How It Works

```
Your Sites → Cloudflare Worker → Claude / OpenAI → Streamed response
```

One Worker serves all your products. Each product gets its own system prompt and personality. The embeddable widget drops into any site in two lines of HTML.

---

## Quick Start

### 1. Clone and install

```bash
git clone https://github.com/your-org/cf-ai-support-hub.git
cd cf-ai-support-hub
npm install
```

### 2. Configure your products

Edit `packages/worker/src/config/products.ts`:

```typescript
export const products = {
  "my-saas": {
    name: "My SaaS",
    systemPrompt: `You are a helpful support assistant for My SaaS, 
      a project management tool for freelancers. 
      Be concise, friendly, and helpful.
      If you don't know the answer, say so and suggest emailing support@mysaas.com.`,
    maxTokens: 400,
    fallbackMessage: "For urgent issues, email support@mysaas.com"
  }
};
```

### 3. Set your secrets

```bash
cd packages/worker

# Copy the example config
cp wrangler.toml.example wrangler.toml

# Set your secrets
npx wrangler secret put AI_API_KEY        # Your Claude or OpenAI API key
npx wrangler secret put ALLOWED_ORIGINS   # e.g. "mysaas.com,app.mysaas.com"
```

### 4. Deploy

```bash
npm run deploy
# → Deployed to https://support.yourworker.workers.dev
```

### 5. Add the widget to your site

```html
<script>
  window.SupportHubConfig = {
    workerUrl: "https://support.yourworker.workers.dev",
    productId: "my-saas",
    productName: "My SaaS Support",
    accentColor: "#6366f1"
  };
</script>
<script src="https://your-cdn/widget.js" async></script>
```

That's it. You're live.

---

## Features

- **Multi-product** — One Worker, unlimited products, each with its own AI personality
- **Streaming responses** — Answers appear word-by-word for a fast, native feel
- **Prompt caching** — 40–70% API cost reduction on repeated system prompts
- **CORS protection** — Only your domains can call your Worker
- **Rate limiting** — Per-IP limits to prevent API credit abuse
- **Provider agnostic** — Claude, OpenAI, Groq, or any OpenAI-compatible endpoint
- **Optional logging** — Store conversations in Cloudflare D1 for prompt improvement
- **Themeable widget** — Accent color, position, greeting, avatar — all configurable
- **Dark mode** — Auto-detects `prefers-color-scheme`
- **Zero dependencies** — Widget is vanilla JS, ~12kb gzipped
- **MIT licensed** — Fork it, white-label it, ship it

---

## Pricing

You pay only for what you use.

**Cloudflare Worker:** Free up to 100k requests/day. $5/month for production.

**AI API costs at Haiku 4.5 pricing:**

| Monthly Volume | Est. Cost |
|---|---|
| 1,000 conversations | ~$0.50 |
| 5,000 conversations | ~$2.50 |
| 10,000 conversations | ~$5.00 |

With prompt caching, real-world costs are typically 40–70% lower.

---

## Configuration Reference

See [docs/configuration.md](docs/configuration.md) for the full configuration guide.

---

## Deploying

See [docs/deploying.md](docs/deploying.md) for step-by-step deployment instructions.

---

## Project Structure

```
cf-ai-support-hub/
├── packages/
│   ├── worker/          # Cloudflare Worker (AI brain)
│   └── widget/          # Embeddable chat widget
└── docs/                # Documentation
```

---

## Contributing

PRs welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

Bugs → [open an issue](https://github.com/your-org/cf-ai-support-hub/issues)  
Feature requests → [open a discussion](https://github.com/your-org/cf-ai-support-hub/discussions)

---

## Built by

[Veritas Technology Solutions](https://veritastech.io) — AI tools for healthcare, public safety, and education.

---

## License

MIT © Veritas Technology Solutions
