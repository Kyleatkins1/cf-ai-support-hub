import type { Env } from "./config/types";

/**
 * Logs a conversation exchange to Cloudflare D1.
 * Only runs when ENABLE_LOGGING=true and the DB binding exists.
 *
 * IP is stored as a hash for privacy.
 *
 * Schema (created via wrangler migration):
 * CREATE TABLE IF NOT EXISTS conversations (
 *   id INTEGER PRIMARY KEY AUTOINCREMENT,
 *   session_id TEXT,
 *   product_id TEXT NOT NULL,
 *   role TEXT NOT NULL,
 *   content TEXT NOT NULL,
 *   ip_hash TEXT,
 *   created_at TEXT DEFAULT (datetime('now'))
 * );
 */
export async function logConversation(
  env: Env,
  {
    sessionId,
    productId,
    userMessage,
    assistantResponse,
    ipHash,
  }: {
    sessionId?: string;
    productId: string;
    userMessage: string;
    assistantResponse: string;
    ipHash: string;
  }
): Promise<void> {
  if (env.ENABLE_LOGGING !== "true" || !env.DB) return;

  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO conversations (session_id, product_id, role, content, ip_hash)
         VALUES (?, ?, 'user', ?, ?)`
      ).bind(sessionId ?? null, productId, userMessage, ipHash),
      env.DB.prepare(
        `INSERT INTO conversations (session_id, product_id, role, content, ip_hash)
         VALUES (?, ?, 'assistant', ?, ?)`
      ).bind(sessionId ?? null, productId, assistantResponse, ipHash),
    ]);
  } catch {
    // Logging failure must never break the chat response
    console.error("D1 logging failed");
  }
}

/**
 * Hashes an IP address for privacy-safe storage.
 */
export async function hashIP(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16); // First 16 chars is enough for de-duplication
}
