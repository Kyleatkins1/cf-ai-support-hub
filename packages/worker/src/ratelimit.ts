import type { Env } from "./config/types";

/**
 * Simple sliding-window rate limiter using Cloudflare KV.
 *
 * Stores a request count per IP with a 60-second TTL.
 * Returns true if the request should be blocked.
 */
export async function isRateLimited(
  request: Request,
  env: Env
): Promise<boolean> {
  const ip =
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For") ??
    "unknown";

  const limit = parseInt(env.RATE_LIMIT_RPM ?? "20", 10);
  const key = `rl:${ip}`;

  try {
    const current = await env.RATE_LIMIT.get(key);
    const count = current ? parseInt(current, 10) : 0;

    if (count >= limit) {
      return true; // Blocked
    }

    // Increment counter, reset TTL to 60s
    await env.RATE_LIMIT.put(key, String(count + 1), {
      expirationTtl: 60,
    });

    return false; // Allowed
  } catch {
    // If KV is unavailable, fail open (allow the request)
    return false;
  }
}
