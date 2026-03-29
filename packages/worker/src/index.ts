/**
 * CF-AI-Support-Hub — Cloudflare Worker
 *
 * Routes:
 *   GET  /health  → Health check
 *   POST /chat    → Chat endpoint (SSE streaming response)
 *   OPTIONS *     → CORS preflight
 */

import { streamAIResponse } from "./ai";
import { isRateLimited } from "./ratelimit";
import { logConversation, hashIP } from "./logger";
import { products } from "./config/products";
import type { Env, ChatRequest } from "./config/types";

// ─── CORS helpers ─────────────────────────────────────────────────────────────

function getAllowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function getCorsHeaders(origin: string, allowedOrigins: string[]): Headers {
  const headers = new Headers();

  if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  headers.set("Access-Control-Max-Age", "86400");
  return headers;
}

function isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
  // Allow localhost variants for development
  if (
    origin.startsWith("http://localhost") ||
    origin.startsWith("http://127.0.0.1")
  ) {
    return true;
  }
  return allowedOrigins.includes("*") || allowedOrigins.includes(origin);
}

// ─── Main handler ─────────────────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") ?? "";
    const allowedOrigins = getAllowedOrigins(env);
    const corsHeaders = getCorsHeaders(origin, allowedOrigins);

    // ── CORS preflight ────────────────────────────────────────────────────────
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // ── Health check ──────────────────────────────────────────────────────────
    if (url.pathname === "/health" && request.method === "GET") {
      return new Response(
        JSON.stringify({ status: "ok", timestamp: new Date().toISOString() }),
        {
          status: 200,
          headers: { ...Object.fromEntries(corsHeaders), "Content-Type": "application/json" },
        }
      );
    }

    // ── Chat endpoint ─────────────────────────────────────────────────────────
    if (url.pathname === "/chat" && request.method === "POST") {
      // 1. Validate origin
      if (origin && !isOriginAllowed(origin, allowedOrigins)) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }

      // 2. Rate limiting
      if (await isRateLimited(request, env)) {
        return new Response(
          JSON.stringify({ error: "Too many requests. Please wait a moment." }),
          {
            status: 429,
            headers: {
              ...Object.fromEntries(corsHeaders),
              "Content-Type": "application/json",
              "Retry-After": "60",
            },
          }
        );
      }

      // 3. Parse request body
      let body: ChatRequest;
      try {
        body = await request.json();
      } catch {
        return new Response(
          JSON.stringify({ error: "Invalid JSON in request body" }),
          {
            status: 400,
            headers: { ...Object.fromEntries(corsHeaders), "Content-Type": "application/json" },
          }
        );
      }

      const { productId, messages, sessionId } = body;

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        return new Response(
          JSON.stringify({ error: "messages array is required" }),
          {
            status: 400,
            headers: { ...Object.fromEntries(corsHeaders), "Content-Type": "application/json" },
          }
        );
      }

      // 4. Load product config
      const productConfig =
        products[productId] ?? products["default"];

      // 5. Stream AI response
      let stream: ReadableStream;
      try {
        stream = await streamAIResponse(
          {
            apiKey: env.AI_API_KEY,
            model: env.AI_MODEL ?? "claude-haiku-4-5-20251001",
            baseUrl: env.AI_BASE_URL,
            systemPrompt: productConfig.systemPrompt,
            messages,
            maxTokens: productConfig.maxTokens ?? 400,
          },
          (env.AI_PROVIDER as "claude" | "openai") ?? "claude"
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "AI provider error";
        console.error("AI call failed:", message);
        return new Response(
          JSON.stringify({
            error: "Failed to reach AI provider. Please try again.",
          }),
          {
            status: 500,
            headers: { ...Object.fromEntries(corsHeaders), "Content-Type": "application/json" },
          }
        );
      }

      // 6. Optional: log conversation (fire-and-forget after streaming)
      // Full response is assembled for logging after streaming completes.
      // For simplicity in v1, we log the last user message only.
      const lastUserMessage =
        [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

      if (env.ENABLE_LOGGING === "true" && env.DB) {
        const ip =
          request.headers.get("CF-Connecting-IP") ??
          request.headers.get("X-Forwarded-For") ??
          "unknown";
        const ipHash = await hashIP(ip);

        // Log async — don't await so it doesn't block response
        logConversation(env, {
          sessionId,
          productId: productId ?? "unknown",
          userMessage: lastUserMessage,
          assistantResponse: "[streaming — see follow-up]",
          ipHash,
        }).catch(console.error);
      }

      // 7. Return SSE stream
      return new Response(stream, {
        status: 200,
        headers: {
          ...Object.fromEntries(corsHeaders),
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    // ── 404 ───────────────────────────────────────────────────────────────────
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { ...Object.fromEntries(corsHeaders), "Content-Type": "application/json" },
    });
  },
};
