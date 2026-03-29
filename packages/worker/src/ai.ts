import type { AIProviderOptions } from "./config/types";

/**
 * Calls Claude (Anthropic) API with streaming enabled.
 * Uses prompt caching on the system prompt to reduce costs by ~90%.
 */
async function callClaude(options: AIProviderOptions): Promise<ReadableStream> {
  const { apiKey, model, systemPrompt, messages, maxTokens } = options;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "prompt-caching-2024-07-31",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      stream: true,
      system: [
        {
          type: "text",
          text: systemPrompt,
          // Cache the system prompt — saves ~90% on repeated calls
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    }),
  });

  if (!response.ok || !response.body) {
    const error = await response.text();
    throw new Error(`Claude API error ${response.status}: ${error}`);
  }

  // Transform Anthropic SSE format → plain text SSE chunks
  return transformClaudeStream(response.body);
}

/**
 * Transforms Anthropic's SSE stream format into a simple text stream
 * that the widget can consume directly.
 */
function transformClaudeStream(body: ReadableStream): ReadableStream {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === "content_block_delta") {
                const text = parsed.delta?.text ?? "";
                if (text) {
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify({ text })}\n\n`)
                  );
                }
              } else if (parsed.type === "message_stop") {
                controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              }
            } catch {
              // Skip unparseable lines
            }
          }
        }
      } finally {
        reader.releaseLock();
        controller.close();
      }
    },
  });
}

/**
 * Calls an OpenAI-compatible API with streaming enabled.
 * Works with: OpenAI, Groq, Together, local Ollama, etc.
 */
async function callOpenAI(options: AIProviderOptions): Promise<ReadableStream> {
  const { apiKey, model, baseUrl, systemPrompt, messages, maxTokens } = options;
  const endpoint = `${baseUrl ?? "https://api.openai.com/v1"}/chat/completions`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
  });

  if (!response.ok || !response.body) {
    const error = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${error}`);
  }

  // Transform OpenAI SSE → unified format
  return transformOpenAIStream(response.body);
}

/**
 * Transforms OpenAI's SSE stream format into the unified format.
 */
function transformOpenAIStream(body: ReadableStream): ReadableStream {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (data === "[DONE]") {
              controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              continue;
            }

            try {
              const parsed = JSON.parse(data);
              const text = parsed.choices?.[0]?.delta?.content ?? "";
              if (text) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ text })}\n\n`)
                );
              }
            } catch {
              // Skip unparseable lines
            }
          }
        }
      } finally {
        reader.releaseLock();
        controller.close();
      }
    },
  });
}

/**
 * Main AI caller — routes to Claude or OpenAI based on env config.
 */
export async function streamAIResponse(
  options: AIProviderOptions,
  provider: "claude" | "openai"
): Promise<ReadableStream> {
  if (provider === "claude") {
    return callClaude(options);
  }
  return callOpenAI(options);
}
