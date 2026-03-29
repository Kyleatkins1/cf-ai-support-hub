# Product Requirements Document
## CF-AI-Support-Hub
### Cloudflare-Powered AI Support Widget Platform

**Version:** 1.0.0  
**Author:** Kyle Atkins / Veritas Technology Solutions  
**Status:** Approved — Ready for Build  
**Last Updated:** 2026-03-28

---

## 1. Overview

### 1.1 Problem Statement

Solo founders and small teams building multiple SaaS products have no scalable way to provide real-time support across all their products. Hiring support staff is expensive. Generic chatbot platforms are bloated, costly, and require no technical knowledge to configure — but also offer no flexibility. Vibe coders and indie hackers need something they can self-host, configure in minutes, and drop into any site with a script tag.

### 1.2 Solution

**CF-AI-Support-Hub** is an open-source, self-hosted AI customer support platform built on Cloudflare Workers. It consists of:

1. **A Cloudflare Worker** — The AI brain. Routes incoming chat requests, loads per-product system prompts, calls the Claude API (or any OpenAI-compatible endpoint), and streams responses back.
2. **An embeddable chat widget** — A lightweight (~12kb) vanilla JS widget that drops into any site via a `<script>` tag. Zero framework dependencies.
3. **A configuration system** — Per-product knowledge bases and system prompts defined in a single `config.ts` file.

### 1.3 Design Principles

- **Zero lock-in** — Works with Claude, OpenAI, or any OpenAI-compatible API
- **Self-hosted** — Runs entirely on the user's own Cloudflare account
- **Drop-in** — One script tag, one config value, live in minutes
- **Multi-product** — One Worker serves unlimited products/sites
- **Open source** — MIT licensed, forkable, hackable

---

## 2. Target Users

### Primary: Vibe Coders / Indie Hackers
- Building 1–5 SaaS products simultaneously
- No dedicated support staff
- Comfortable deploying to Cloudflare
- Want to avoid $50–500/month SaaS support tools

### Secondary: Small Agencies
- Managing multiple client sites
- Want one AI support deployment they can reuse
- Can white-label for clients

### Tertiary: Veritas Technology Solutions (internal)
- First production user of the platform
- Drives real-world validation across NarcTrack, EMS Study Buddy, AHVAP AI Insight Hub, Quill, BLACKBOX, and the Portal

---

## 3. Scope — v1.0

### In Scope
- [ ] Cloudflare Worker with `/chat` POST endpoint
- [ ] Claude API integration (streaming responses)
- [ ] OpenAI-compatible API support (drop-in swap)
- [ ] Per-product system prompt routing via `productId`
- [ ] CORS origin allowlist (only your domains can call the Worker)
- [ ] Embeddable vanilla JS chat widget
- [ ] Widget theming (accent color, position, avatar, product name)
- [ ] Conversation history within session (multi-turn context)
- [ ] Prompt caching support (system prompt cached for cost reduction)
- [ ] D1 database logging (optional — conversations stored for review)
- [ ] Rate limiting per IP (abuse prevention)
- [ ] `wrangler.toml` + deploy guide
- [ ] Example configs for 3 product types
- [ ] MIT license

### Out of Scope (v2+)
- Dashboard UI for conversation review
- Email escalation / ticketing integration
- Authentication (user identity passed to widget)
- Analytics / metrics dashboard
- Webhook support (post-conversation hooks)
- Multi-language support

---

## 4. Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT SITES                         │
│                                                             │
│   Site A (narctrack.io)     Site B (quill.com)             │
│   <script src="widget.js"   <script src="widget.js"        │
│    productId="narctrack">    productId="quill">             │
└─────────────────┬───────────────────┬───────────────────────┘
                  │                   │
                  ▼                   ▼
┌─────────────────────────────────────────────────────────────┐
│              CLOUDFLARE WORKER  (support.yourdomain.com)    │
│                                                             │
│  1. Validate origin (CORS allowlist)                        │
│  2. Rate limit by IP (Cloudflare KV)                        │
│  3. Load system prompt by productId                         │
│  4. Append conversation history                             │
│  5. Call AI provider (Claude / OpenAI)                      │
│  6. Stream response back                                    │
│  7. Log to D1 (optional)                                    │
└──────────────────────────┬──────────────────────────────────┘
                           │
              ┌────────────┴────────────┐
              ▼                         ▼
   ┌──────────────────┐     ┌──────────────────────┐
   │   Claude API     │     │   OpenAI-compatible  │
   │ (Anthropic)      │     │   (OpenAI, Groq,     │
   │                  │     │    local Ollama, etc) │
   └──────────────────┘     └──────────────────────┘
```

---

## 5. Worker — Functional Requirements

### 5.1 Endpoint

```
POST /chat
Content-Type: application/json

{
  "productId": "narctrack",
  "messages": [
    { "role": "user", "content": "How do I add a new medication box?" }
  ],
  "sessionId": "abc-123"   // optional, for logging
}
```

**Response:** Server-Sent Events (SSE) stream of text chunks, or JSON if streaming not supported by client.

### 5.2 CORS & Security
- Allowlist of domains in `wrangler.toml` secrets
- Reject requests from unlisted origins with `403`
- API key stored as Cloudflare Worker secret (never in code)

### 5.3 Rate Limiting
- Max 20 requests per IP per minute (configurable)
- Uses Cloudflare KV for counter storage
- Returns `429` with retry-after header on breach

### 5.4 Product Routing
- `productId` maps to a system prompt in `src/prompts/index.ts`
- Unknown `productId` returns the default/fallback prompt
- Each prompt can include: product description, FAQ, tone instructions, escalation guidance

### 5.5 Prompt Caching
- System prompt sent with `cache_control` header on Claude API calls
- Dramatically reduces cost for repeated conversations (90% savings on system prompt tokens)

### 5.6 Conversation History
- Client sends full `messages[]` array each request (stateless Worker)
- Worker prepends system prompt and forwards to AI provider
- No server-side session storage required in v1

### 5.7 Optional D1 Logging
- If `ENABLE_LOGGING=true` in Worker env, log to D1 table:
  - `session_id`, `product_id`, `user_message`, `assistant_response`, `timestamp`, `ip_hash`
- IP stored as hash only (privacy)

---

## 6. Widget — Functional Requirements

### 6.1 Embed Code

```html
<script>
  window.SupportHubConfig = {
    workerUrl: "https://support.yourdomain.com",
    productId: "your-product",
    productName: "Your Product",
    accentColor: "#6366f1",
    position: "bottom-right",  // bottom-right | bottom-left
    greeting: "Hi! How can I help you today?",
    placeholder: "Ask me anything...",
    avatarUrl: ""  // optional logo URL
  };
</script>
<script src="https://cdn.yourdomain.com/widget.js" async></script>
```

### 6.2 Widget UI States
- **Closed:** Floating action button (FAB) with chat icon
- **Open:** Chat panel (360px wide, 500px tall)
- **Typing:** Animated dots while waiting for response
- **Streaming:** Text appears token-by-token as response streams in
- **Error:** Friendly error message if Worker unreachable

### 6.3 Widget Features
- Multi-turn conversation (history persists in memory for session)
- Markdown rendering (bold, code blocks, lists)
- Copy response button on each message
- Clear conversation button
- Mobile responsive (full-screen on small viewports)
- Keyboard accessible (focus trap when open, Escape to close)
- No cookies, no localStorage — session memory only

### 6.4 Widget Theming
- Accent color drives: FAB, send button, user message bubbles, focus rings
- Auto-detects light/dark mode via `prefers-color-scheme`
- No external CSS dependencies

---

## 7. Configuration System

### 7.1 Product Config (`src/config/products.ts`)

```typescript
export const products: Record<string, ProductConfig> = {
  narctrack: {
    name: "NarcTrack",
    systemPrompt: `You are the NarcTrack support assistant...`,
    fallbackMessage: "For urgent issues, email support@narctrack.io",
    maxTokens: 500,
  },
  default: {
    name: "Support",
    systemPrompt: `You are a helpful customer support assistant...`,
    fallbackMessage: "Please contact support for further help.",
    maxTokens: 400,
  }
};
```

### 7.2 Environment Variables (Worker Secrets)

| Variable | Required | Description |
|---|---|---|
| `AI_PROVIDER` | Yes | `claude` or `openai` |
| `AI_API_KEY` | Yes | API key for chosen provider |
| `AI_MODEL` | Yes | e.g. `claude-haiku-4-5-20251001` |
| `ALLOWED_ORIGINS` | Yes | Comma-separated domain list |
| `ENABLE_LOGGING` | No | `true` to enable D1 logging |
| `RATE_LIMIT_RPM` | No | Requests per minute per IP (default: 20) |

---

## 8. Monorepo Structure

```
cf-ai-support-hub/
├── README.md
├── PRD.md
├── LICENSE                        # MIT
├── package.json                   # Workspace root
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   └── workflows/
│       └── deploy.yml             # Optional CI deploy
├── packages/
│   ├── worker/                    # Cloudflare Worker
│   │   ├── package.json
│   │   ├── wrangler.toml
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts           # Worker entry point
│   │       ├── router.ts          # Request routing
│   │       ├── ai.ts              # AI provider abstraction
│   │       ├── ratelimit.ts       # KV-based rate limiter
│   │       ├── logger.ts          # D1 logging (optional)
│   │       └── config/
│   │           ├── products.ts    # Per-product system prompts
│   │           └── types.ts       # TypeScript types
│   └── widget/                    # Embeddable chat widget
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts
│       └── src/
│           ├── index.ts           # Widget entry / mount
│           ├── ui.ts              # DOM construction
│           ├── chat.ts            # API calls + streaming
│           ├── markdown.ts        # Lightweight MD renderer
│           └── styles.ts          # Injected CSS-in-JS
└── docs/
    ├── getting-started.md
    ├── configuration.md
    ├── deploying.md
    └── examples/
        ├── saas-product.md
        ├── ecommerce.md
        └── docs-site.md
```

---

## 9. Epic & Stories

### Epic: CF-AI-Support-Hub v1.0

**Goal:** Deliver a working, open-source, self-hosted AI support widget platform deployable by any developer in under 30 minutes.

---

#### Story 1: Worker Scaffold & Deploy Pipeline
**As a** developer setting up the project,  
**I want** a working Cloudflare Worker scaffold with `wrangler deploy`,  
**So that** I have a deployable base to build on.

**Acceptance Criteria:**
- `wrangler.toml` configured with KV and D1 bindings
- Health check endpoint `GET /health` returns `{ status: "ok" }`
- `npm run deploy` deploys successfully to Cloudflare
- `wrangler.toml.example` provided (no secrets committed)

---

#### Story 2: CORS & Security Middleware
**As a** deployer,  
**I want** requests from unlisted origins to be rejected,  
**So that** my AI API key can't be used by anyone else.

**Acceptance Criteria:**
- `ALLOWED_ORIGINS` env var parsed as comma-separated list
- OPTIONS preflight handled correctly
- Non-allowlisted origins receive `403 Forbidden`
- Same-origin requests (Cloudflare test console) allowed

---

#### Story 3: Rate Limiting
**As a** deployer,  
**I want** per-IP rate limiting,  
**So that** no single user can drain my API credits.

**Acceptance Criteria:**
- KV namespace `RATE_LIMIT` stores request counts per IP
- Limit configurable via `RATE_LIMIT_RPM` (default: 20)
- Exceeding limit returns `429` with `Retry-After` header
- Counts reset on 60-second rolling window

---

#### Story 4: Product Routing & System Prompts
**As a** multi-product founder,  
**I want** different AI personalities/knowledge per product,  
**So that** each site gets contextually accurate support.

**Acceptance Criteria:**
- `productId` in request body maps to config in `products.ts`
- Unknown `productId` falls back to `default` config
- System prompt injected as first message in AI call
- Each product config supports: `systemPrompt`, `name`, `maxTokens`, `fallbackMessage`

---

#### Story 5: Claude API Integration (Streaming)
**As a** user chatting with support,  
**I want** responses to appear word-by-word as they generate,  
**So that** the experience feels fast and responsive.

**Acceptance Criteria:**
- Worker calls Anthropic API with `stream: true`
- SSE chunks forwarded to client as they arrive
- Full response assembled correctly
- Prompt caching header applied to system prompt block
- Error from API returns `500` with friendly message

---

#### Story 6: OpenAI-Compatible API Support
**As a** developer who prefers a different model,  
**I want** to swap in any OpenAI-compatible endpoint,  
**So that** I'm not locked into Claude.

**Acceptance Criteria:**
- `AI_PROVIDER=openai` routes to OpenAI-format API calls
- `AI_BASE_URL` env var allows custom endpoint (Groq, local Ollama, etc.)
- Claude and OpenAI paths share the same streaming output format
- Switching providers requires only env var changes

---

#### Story 7: Chat Widget — Core UI
**As a** site visitor,  
**I want** a floating chat button that opens a chat panel,  
**So that** I can ask for help without leaving the page.

**Acceptance Criteria:**
- FAB renders in configured position (bottom-right default)
- Click opens 360×500 chat panel with animation
- Panel shows: header (product name + avatar), message thread, input + send button
- Escape key closes panel
- Focus trapped inside panel when open

---

#### Story 8: Chat Widget — Streaming & Markdown
**As a** site visitor,  
**I want** responses to stream in and render formatted text,  
**So that** the experience is polished and readable.

**Acceptance Criteria:**
- Typing indicator (3-dot animation) shown while waiting
- Response streams token-by-token into message bubble
- Basic markdown rendered: bold, italic, inline code, code blocks, bullet lists
- User messages appear immediately on send
- Input disabled during response generation

---

#### Story 9: Widget Theming & Embed
**As a** site builder,  
**I want** to configure the widget's appearance via a config object,  
**So that** it matches my brand.

**Acceptance Criteria:**
- `window.SupportHubConfig` read on widget init
- `accentColor` applied to FAB, send button, user bubbles
- `productName` shown in widget header
- `greeting` shown as first assistant message
- Auto dark/light mode via `prefers-color-scheme`
- Widget bundle < 15kb gzipped

---

#### Story 10: Optional D1 Conversation Logging
**As a** deployer,  
**I want** to optionally log conversations to a D1 database,  
**So that** I can review common questions and improve my prompts.

**Acceptance Criteria:**
- `ENABLE_LOGGING=true` activates logging
- Schema: `session_id`, `product_id`, `role`, `content`, `timestamp`, `ip_hash`
- IP stored as SHA-256 hash only
- D1 table created via migration in `wrangler.toml`
- Logging failure does NOT break chat response

---

#### Story 11: Documentation & README
**As a** developer discovering the project,  
**I want** clear docs to go from zero to deployed in under 30 minutes,  
**So that** I can actually use this project.

**Acceptance Criteria:**
- README: what it is, screenshot/demo, quick start (5 steps)
- `docs/getting-started.md`: full walkthrough
- `docs/configuration.md`: all env vars and product config options
- `docs/deploying.md`: step-by-step Cloudflare deploy
- Example configs for: SaaS product, docs site, e-commerce
- `wrangler.toml.example` with all variables documented

---

## 10. Build Order (Agent Instructions)

Build in this exact sequence. Each story is a discrete unit the agent can complete and verify before moving to the next.

```
1  → Worker scaffold + wrangler.toml + health endpoint
2  → CORS middleware + origin allowlist
3  → Rate limiting (KV)
4  → Product config system + routing
5  → Claude API integration + SSE streaming
6  → OpenAI-compatible provider abstraction
7  → Widget core UI (FAB + panel + input)
8  → Widget streaming + markdown rendering
9  → Widget theming + embed script
10 → D1 logging (optional flag)
11 → README + docs + examples
```

---

## 11. Cost Model

At **Claude Haiku 4.5** pricing ($1 input / $5 output per million tokens):

| Monthly Chat Volume | Est. Monthly Cost |
|---|---|
| 1,000 exchanges | ~$0.50 |
| 5,000 exchanges | ~$2.50 |
| 10,000 exchanges | ~$5.00 |
| 50,000 exchanges | ~$25.00 |

With prompt caching enabled, real-world costs are 40–70% lower than estimates above.

Cloudflare Worker free tier: 100,000 requests/day. Paid plan ($5/month) for production.

---

## 12. Open Source Strategy

**License:** MIT — use it, fork it, sell it, white-label it.

**Why open source this:**
- Solves a real problem for the vibe coder community
- Establishes Veritas as a technical brand, not just a consulting firm
- GitHub stars and forks = organic marketing
- First production user is Veritas itself — forces quality

**Repository name:** `cf-ai-support-hub`  
**GitHub org:** To be published under Kyle's personal GitHub or a Veritas org  
**npm package (widget):** `@cf-ai-support-hub/widget` (v2 consideration)

---

## 13. Success Metrics (v1.0)

- [ ] Deployed and live on at least 2 Veritas product sites within 30 days
- [ ] README complete with working quick start
- [ ] Widget bundle < 15kb gzipped
- [ ] Cold start latency < 50ms (Cloudflare Worker)
- [ ] First external GitHub star (someone else found it useful)
