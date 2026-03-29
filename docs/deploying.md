# Deploying to Production

## Custom Domain (Recommended)

Instead of using the default `*.workers.dev` URL, point a subdomain at your Worker.

### 1. Add a route in wrangler.toml

```toml
routes = [
  { pattern = "support.yourdomain.com/*", zone_name = "yourdomain.com" }
]
```

### 2. Create a DNS record in Cloudflare

In your Cloudflare dashboard → DNS → Add record:

```
Type:    AAAA
Name:    support
Content: 100::   (Cloudflare proxy placeholder)
Proxy:   ✓ Proxied (orange cloud)
```

### 3. Deploy

```bash
npm run deploy
```

Your Worker is now reachable at `https://support.yourdomain.com`.

Update your widget config:

```javascript
window.SupportHubConfig = {
  workerUrl: "https://support.yourdomain.com",
  // ...
};
```

---

## Hosting the Widget File

The widget JS file needs to be publicly accessible. Options:

### Option A: Cloudflare Pages (recommended)

1. Create a new Pages project
2. Upload `packages/widget/dist/widget.iife.js`
3. Widget URL: `https://your-pages-project.pages.dev/widget.iife.js`

### Option B: Attach to your existing deployment

If your site already deploys to Cloudflare Pages or Vercel, just copy the widget file into your `public/` directory.

### Option C: GitHub Releases

Tag a release and attach the widget file. Use the raw GitHub URL in your embed tag.

---

## Environment: Staging vs Production

Use Cloudflare Workers environments to separate staging and production:

```toml
# wrangler.toml

[env.staging]
name = "cf-ai-support-hub-staging"
routes = [{ pattern = "support-staging.yourdomain.com/*", zone_name = "yourdomain.com" }]

[env.production]
name = "cf-ai-support-hub"
routes = [{ pattern = "support.yourdomain.com/*", zone_name = "yourdomain.com" }]
```

Deploy to each:

```bash
# Staging
npx wrangler deploy --env staging

# Production
npx wrangler deploy --env production
```

Set secrets per environment:

```bash
npx wrangler secret put AI_API_KEY --env production
npx wrangler secret put AI_API_KEY --env staging
```

---

## CI/CD (Optional)

A GitHub Actions workflow for automatic deploys on push:

```yaml
# .github/workflows/deploy.yml
name: Deploy Worker

on:
  push:
    branches: [main]
    paths:
      - 'packages/worker/**'

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm install
      - run: npm run deploy --workspace=packages/worker
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
```

Add your Cloudflare API token as a GitHub secret:
1. Cloudflare Dashboard → Profile → API Tokens → Create Token
2. Use "Edit Cloudflare Workers" template
3. Add as `CLOUDFLARE_API_TOKEN` in your GitHub repo secrets

---

## Monitoring

### View live logs

```bash
npx wrangler tail
```

### Check analytics

Cloudflare Workers dashboard shows: request count, error rate, CPU time, response times.

### Set up alerts

In Cloudflare Dashboard → Notifications, you can alert on:
- Worker error rate spikes
- CPU time exceeded
- Request volume anomalies

---

## Cost Monitoring

Set a monthly spending limit to prevent surprises:

1. Cloudflare Dashboard → Workers & Pages → your worker
2. Settings → Usage Model → set a spending limit

For AI API costs, set a limit in:
- **Anthropic:** console.anthropic.com → Settings → Limits
- **OpenAI:** platform.openai.com → Settings → Limits

---

## Checklist Before Going Live

- [ ] Custom domain configured
- [ ] `ALLOWED_ORIGINS` set to production domains only (no `*`)
- [ ] API key is a secret (not in `wrangler.toml`)
- [ ] Rate limiting tested
- [ ] Widget tested in Chrome, Firefox, Safari, and mobile
- [ ] Dark mode tested
- [ ] `wrangler.toml` does NOT contain any secrets or API keys
- [ ] `.gitignore` includes `wrangler.toml` (use `wrangler.toml.example` for the repo)
- [ ] Spending limits set on both Cloudflare and AI provider
