# Epic: CF-AI-Support-Hub v1.0

**Goal:** Deliver a working, open-source, self-hosted AI support widget platform deployable by any developer in under 30 minutes.

**Milestone:** v1.0.0  
**Label:** `epic`

---

## Stories (open as individual issues, reference this epic)

### 🏗️ Infrastructure

- [ ] **Story 1** — Worker scaffold & wrangler deploy pipeline
  - `wrangler.toml` configured with KV and D1 bindings
  - Health check `GET /health` returns `{ status: "ok" }`
  - `npm run deploy` deploys to Cloudflare
  - `wrangler.toml.example` provided (no secrets committed)

- [ ] **Story 2** — CORS & security middleware
  - `ALLOWED_ORIGINS` env var parsed, non-listed origins → `403`
  - OPTIONS preflight handled correctly
  - Localhost variants allowed for development

- [ ] **Story 3** — Rate limiting (KV-backed)
  - Per-IP limit configurable via `RATE_LIMIT_RPM` (default: 20)
  - KV namespace `RATE_LIMIT` stores rolling window counts
  - Exceeding limit → `429` with `Retry-After` header

### 🤖 AI Engine

- [ ] **Story 4** — Product routing & system prompts
  - `productId` maps to config in `products.ts`
  - Unknown `productId` falls back to `default`
  - Each product config: `systemPrompt`, `name`, `maxTokens`, `fallbackMessage`

- [ ] **Story 5** — Claude API integration (SSE streaming)
  - Calls Anthropic API with `stream: true`
  - SSE chunks forwarded to client as they arrive
  - Prompt caching header on system prompt block
  - API error → `500` with friendly message

- [ ] **Story 6** — OpenAI-compatible provider abstraction
  - `AI_PROVIDER=openai` routes to OpenAI-format calls
  - `AI_BASE_URL` supports custom endpoints (Groq, Ollama, etc.)
  - Same streaming output format regardless of provider

### 💬 Widget

- [ ] **Story 7** — Widget core UI (FAB + panel)
  - Floating action button in configured position
  - Click opens 360×500 chat panel with animation
  - Header (product name + avatar), message thread, input + send
  - Escape closes panel, focus trapped when open

- [ ] **Story 8** — Widget streaming & markdown rendering
  - Typing indicator (3-dot bounce) while waiting
  - Response streams token-by-token into bubble
  - Renders: bold, italic, inline code, code blocks, bullet lists
  - Input disabled during streaming

- [ ] **Story 9** — Widget theming & embed
  - `window.SupportHubConfig` read on init
  - `accentColor`, `productName`, `greeting`, `position` all configurable
  - Auto dark/light mode via `prefers-color-scheme`
  - Bundle < 15kb gzipped

### 📊 Optional

- [ ] **Story 10** — D1 conversation logging (opt-in)
  - `ENABLE_LOGGING=true` activates
  - Schema: `session_id`, `product_id`, `role`, `content`, `ip_hash`, `created_at`
  - IP stored as SHA-256 hash only
  - Logging failure never breaks chat

### 📝 Docs

- [ ] **Story 11** — README + docs + examples
  - README: what it is, quick start (5 steps), cost table
  - `docs/getting-started.md`
  - `docs/configuration.md` (all env vars + product config)
  - `docs/deploying.md` (step-by-step Cloudflare deploy)
  - Example configs for SaaS, docs site, e-commerce

---

## Build Order

```
1 → Worker scaffold + health endpoint
2 → CORS middleware
3 → Rate limiting
4 → Product routing + prompts
5 → Claude API + streaming
6 → OpenAI provider abstraction
7 → Widget UI
8 → Widget streaming + markdown
9 → Widget theming + embed
10 → D1 logging
11 → Docs + README
```

---

## Definition of Done

- [ ] Worker deploys with `npm run deploy`
- [ ] Widget bundle built with `npm run build`
- [ ] Both products tested end-to-end with at least 2 Veritas sites
- [ ] README quick start verified by someone other than the author
- [ ] No API keys or secrets committed to repo
- [ ] MIT license in place
