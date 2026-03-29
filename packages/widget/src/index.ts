/**
 * CF-AI-Support-Hub — Embeddable Chat Widget
 *
 * Usage:
 *   <script>
 *     window.SupportHubConfig = {
 *       workerUrl: "https://support.yourworker.workers.dev",
 *       productId: "my-product",
 *       productName: "My Product",
 *       accentColor: "#6366f1",
 *       position: "bottom-right",
 *       greeting: "Hi! How can I help you today?",
 *       placeholder: "Ask me anything...",
 *       avatarUrl: ""
 *     };
 *   </script>
 *   <script src="widget.js" async></script>
 */

interface SupportHubConfig {
  workerUrl: string;
  productId: string;
  productName?: string;
  accentColor?: string;
  position?: "bottom-right" | "bottom-left";
  greeting?: string;
  placeholder?: string;
  avatarUrl?: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

declare global {
  interface Window {
    SupportHubConfig: SupportHubConfig;
  }
}

(function () {
  "use strict";

  const config: SupportHubConfig = window.SupportHubConfig ?? {};
  const {
    workerUrl = "",
    productId = "default",
    productName = "Support",
    accentColor = "#6366f1",
    position = "bottom-right",
    greeting = "Hi! How can I help you today?",
    placeholder = "Ask me anything...",
    avatarUrl = "",
  } = config;

  if (!workerUrl) {
    console.error("[SupportHub] workerUrl is required in SupportHubConfig");
    return;
  }

  // ─── State ─────────────────────────────────────────────────────────────────

  let isOpen = false;
  let isStreaming = false;
  const messages: Message[] = [];
  const sessionId = Math.random().toString(36).slice(2);

  // ─── Styles ────────────────────────────────────────────────────────────────

  const css = `
    :root {
      --sh-accent: ${accentColor};
      --sh-accent-dark: color-mix(in srgb, ${accentColor} 80%, black);
    }

    #sh-fab {
      position: fixed;
      ${position === "bottom-right" ? "right: 24px;" : "left: 24px;"}
      bottom: 24px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: var(--sh-accent);
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
      z-index: 9998;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }
    #sh-fab:hover {
      transform: scale(1.08);
      box-shadow: 0 6px 24px rgba(0,0,0,0.28);
    }
    #sh-fab svg { pointer-events: none; }

    #sh-panel {
      position: fixed;
      ${position === "bottom-right" ? "right: 24px;" : "left: 24px;"}
      bottom: 92px;
      width: 360px;
      height: 500px;
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: #fff;
      box-shadow: 0 8px 40px rgba(0,0,0,0.18);
      z-index: 9999;
      transform: scale(0.96) translateY(8px);
      opacity: 0;
      pointer-events: none;
      transition: transform 0.2s ease, opacity 0.2s ease;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    #sh-panel.sh-open {
      transform: scale(1) translateY(0);
      opacity: 1;
      pointer-events: all;
    }

    @media (prefers-color-scheme: dark) {
      #sh-panel { background: #1a1a2e; color: #e8e8f0; }
      #sh-header { background: var(--sh-accent-dark) !important; }
      #sh-messages { background: #1a1a2e; }
      #sh-input-area { background: #23233a; border-top: 1px solid #333; }
      #sh-input { background: #2d2d45; color: #e8e8f0; border-color: #444; }
    }

    #sh-header {
      background: var(--sh-accent);
      color: #fff;
      padding: 14px 16px;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    #sh-header-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: rgba(255,255,255,0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
    }
    #sh-header-avatar img { width: 100%; height: 100%; object-fit: cover; }
    #sh-header-name { font-weight: 600; font-size: 15px; flex: 1; }
    #sh-close {
      background: none;
      border: none;
      color: rgba(255,255,255,0.8);
      cursor: pointer;
      padding: 4px;
      border-radius: 4px;
      display: flex;
      align-items: center;
    }
    #sh-close:hover { color: #fff; background: rgba(255,255,255,0.15); }

    #sh-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      scroll-behavior: smooth;
    }

    .sh-msg {
      max-width: 85%;
      padding: 10px 14px;
      border-radius: 14px;
      font-size: 14px;
      line-height: 1.5;
      word-wrap: break-word;
    }
    .sh-msg-assistant {
      background: #f1f3f8;
      color: #1a1a2e;
      align-self: flex-start;
      border-bottom-left-radius: 4px;
    }
    @media (prefers-color-scheme: dark) {
      .sh-msg-assistant { background: #2d2d45; color: #e8e8f0; }
    }
    .sh-msg-user {
      background: var(--sh-accent);
      color: #fff;
      align-self: flex-end;
      border-bottom-right-radius: 4px;
    }

    .sh-typing {
      display: flex;
      gap: 4px;
      padding: 12px 16px;
      align-self: flex-start;
    }
    .sh-typing span {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #aab;
      animation: sh-bounce 1.2s infinite;
    }
    .sh-typing span:nth-child(2) { animation-delay: 0.2s; }
    .sh-typing span:nth-child(3) { animation-delay: 0.4s; }
    @keyframes sh-bounce {
      0%, 60%, 100% { transform: translateY(0); }
      30% { transform: translateY(-6px); }
    }

    .sh-msg code {
      background: rgba(0,0,0,0.08);
      padding: 1px 5px;
      border-radius: 4px;
      font-family: monospace;
      font-size: 13px;
    }
    .sh-msg pre {
      background: rgba(0,0,0,0.08);
      padding: 10px;
      border-radius: 8px;
      overflow-x: auto;
      margin: 6px 0;
    }
    .sh-msg pre code { background: none; padding: 0; }

    #sh-input-area {
      padding: 12px;
      border-top: 1px solid #eee;
      display: flex;
      gap: 8px;
      align-items: flex-end;
      flex-shrink: 0;
    }
    #sh-input {
      flex: 1;
      border: 1px solid #dde;
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 14px;
      resize: none;
      outline: none;
      max-height: 120px;
      font-family: inherit;
      background: #fff;
      transition: border-color 0.15s;
    }
    #sh-input:focus { border-color: var(--sh-accent); }
    #sh-send {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: var(--sh-accent);
      border: none;
      color: #fff;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: background 0.15s, transform 0.1s;
    }
    #sh-send:hover:not(:disabled) { background: var(--sh-accent-dark); }
    #sh-send:active:not(:disabled) { transform: scale(0.95); }
    #sh-send:disabled { opacity: 0.5; cursor: not-allowed; }

    @media (max-width: 420px) {
      #sh-panel {
        width: 100vw;
        height: 100dvh;
        bottom: 0;
        right: 0;
        left: 0;
        border-radius: 0;
      }
    }
  `;

  // ─── DOM construction ──────────────────────────────────────────────────────

  function injectStyles() {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
  }

  function buildFAB(): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.id = "sh-fab";
    btn.setAttribute("aria-label", "Open support chat");
    btn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    return btn;
  }

  function buildPanel(): HTMLElement {
    const panel = document.createElement("div");
    panel.id = "sh-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", `${productName} Support Chat`);
    panel.setAttribute("aria-modal", "true");

    const avatarHtml = avatarUrl
      ? `<img src="${avatarUrl}" alt="${productName} logo">`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`;

    panel.innerHTML = `
      <div id="sh-header">
        <div id="sh-header-avatar">${avatarHtml}</div>
        <span id="sh-header-name">${productName}</span>
        <button id="sh-close" aria-label="Close chat">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div id="sh-messages"></div>
      <div id="sh-input-area">
        <textarea id="sh-input" placeholder="${placeholder}" rows="1" aria-label="Your message"></textarea>
        <button id="sh-send" aria-label="Send message">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        </button>
      </div>
    `;

    return panel;
  }

  // ─── Markdown renderer (lightweight) ──────────────────────────────────────

  function renderMarkdown(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      // Code blocks
      .replace(/```[\w]*\n?([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
      // Inline code
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      // Bold
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      // Italic
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      // Unordered lists
      .replace(/^[•\-\*] (.+)$/gm, "<li>$1</li>")
      .replace(/(<li>.*<\/li>)/s, "<ul>$1</ul>")
      // Numbered lists
      .replace(/^\d+\. (.+)$/gm, "<li>$1</li>")
      // Line breaks
      .replace(/\n\n/g, "</p><p>")
      .replace(/\n/g, "<br>");
  }

  // ─── Message rendering ─────────────────────────────────────────────────────

  function appendMessage(role: "user" | "assistant", content: string): HTMLElement {
    const el = document.createElement("div");
    el.className = `sh-msg sh-msg-${role}`;
    if (role === "assistant") {
      el.innerHTML = renderMarkdown(content);
    } else {
      el.textContent = content;
    }
    const container = document.getElementById("sh-messages")!;
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
    return el;
  }

  function showTyping(): HTMLElement {
    const el = document.createElement("div");
    el.className = "sh-typing";
    el.innerHTML = "<span></span><span></span><span></span>";
    const container = document.getElementById("sh-messages")!;
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
    return el;
  }

  // ─── Chat logic ────────────────────────────────────────────────────────────

  async function sendMessage(userText: string) {
    if (!userText.trim() || isStreaming) return;

    isStreaming = true;
    const sendBtn = document.getElementById("sh-send") as HTMLButtonElement;
    const inputEl = document.getElementById("sh-input") as HTMLTextAreaElement;
    sendBtn.disabled = true;
    inputEl.disabled = true;

    // Add to local history
    messages.push({ role: "user", content: userText });
    appendMessage("user", userText);

    const typing = showTyping();

    let assistantMessage = "";
    let assistantEl: HTMLElement | null = null;

    try {
      const response = await fetch(`${workerUrl}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, messages, sessionId }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      typing.remove();
      assistantEl = appendMessage("assistant", "");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6).trim();
          if (data === "[DONE]") break;

          try {
            const parsed = JSON.parse(data);
            const text = parsed.text ?? "";
            assistantMessage += text;
            assistantEl.innerHTML = renderMarkdown(assistantMessage);
            const container = document.getElementById("sh-messages")!;
            container.scrollTop = container.scrollHeight;
          } catch {
            // Skip malformed chunks
          }
        }
      }

      messages.push({ role: "assistant", content: assistantMessage });
    } catch (err) {
      typing.remove();
      if (assistantEl) assistantEl.remove();
      appendMessage(
        "assistant",
        "Sorry, I couldn't reach the support service. Please try again or email us directly."
      );
    } finally {
      isStreaming = false;
      sendBtn.disabled = false;
      inputEl.disabled = false;
      inputEl.focus();
    }
  }

  // ─── Panel open/close ──────────────────────────────────────────────────────

  function openPanel() {
    isOpen = true;
    const panel = document.getElementById("sh-panel")!;
    const fab = document.getElementById("sh-fab")!;
    panel.classList.add("sh-open");
    fab.setAttribute("aria-expanded", "true");

    // Show greeting on first open
    if (messages.length === 0) {
      const container = document.getElementById("sh-messages")!;
      if (!container.hasChildNodes()) {
        appendMessage("assistant", greeting);
      }
    }

    const input = document.getElementById("sh-input") as HTMLTextAreaElement;
    setTimeout(() => input?.focus(), 200);
  }

  function closePanel() {
    isOpen = false;
    const panel = document.getElementById("sh-panel")!;
    const fab = document.getElementById("sh-fab")!;
    panel.classList.remove("sh-open");
    fab.setAttribute("aria-expanded", "false");
    fab.focus();
  }

  // ─── Event wiring ──────────────────────────────────────────────────────────

  function wireEvents(fab: HTMLButtonElement, panel: HTMLElement) {
    fab.addEventListener("click", () => (isOpen ? closePanel() : openPanel()));

    panel.querySelector("#sh-close")?.addEventListener("click", closePanel);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen) closePanel();
    });

    const input = panel.querySelector("#sh-input") as HTMLTextAreaElement;
    const sendBtn = panel.querySelector("#sh-send") as HTMLButtonElement;

    input.addEventListener("input", () => {
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        const text = input.value.trim();
        if (text) {
          input.value = "";
          input.style.height = "auto";
          sendMessage(text);
        }
      }
    });

    sendBtn.addEventListener("click", () => {
      const text = input.value.trim();
      if (text) {
        input.value = "";
        input.style.height = "auto";
        sendMessage(text);
      }
    });
  }

  // ─── Init ──────────────────────────────────────────────────────────────────

  function init() {
    injectStyles();
    const fab = buildFAB();
    const panel = buildPanel();
    document.body.appendChild(fab);
    document.body.appendChild(panel);
    wireEvents(fab, panel);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
