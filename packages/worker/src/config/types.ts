// ─── Environment bindings ─────────────────────────────────────────────────────

export interface Env {
  // KV namespace for rate limiting
  RATE_LIMIT: KVNamespace;

  // D1 database for optional logging
  DB?: D1Database;

  // Required secrets
  AI_API_KEY: string;
  ALLOWED_ORIGINS: string;

  // Optional vars
  AI_PROVIDER: "claude" | "openai";
  AI_MODEL: string;
  AI_BASE_URL?: string;
  RATE_LIMIT_RPM?: string;
  ENABLE_LOGGING?: string;
}

// ─── Chat types ───────────────────────────────────────────────────────────────

export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ChatRequest {
  productId: string;
  messages: Message[];
  sessionId?: string;
}

export interface ChatResponse {
  error?: string;
}

// ─── Product config types ─────────────────────────────────────────────────────

export interface ProductConfig {
  name: string;
  systemPrompt: string;
  maxTokens?: number;
  fallbackMessage?: string;
}

// ─── AI provider types ────────────────────────────────────────────────────────

export interface AIProviderOptions {
  apiKey: string;
  model: string;
  baseUrl?: string;
  systemPrompt: string;
  messages: Message[];
  maxTokens: number;
}
