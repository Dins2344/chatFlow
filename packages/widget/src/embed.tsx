import React, { useState, useRef, useEffect, FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Markdown } from './markdown.js';

// ─── Styles (inlined for self-containment) ────────
const STYLES = `
  .cf-widget-container * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    letter-spacing: normal;
    text-transform: none;
  }
  .cf-widget-container :focus-visible {
    outline: 2px solid #1a1830;
    outline-offset: 2px;
    box-shadow: 0 0 0 2px #ffffff;
  }

  .cf-trigger {
    position: fixed;
    z-index: 99999;
    width: 58px;
    height: 58px;
    border-radius: 20px 20px 6px 20px;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 8px 24px rgba(20,16,50,0.28);
    transition: transform 0.2s cubic-bezier(0.16,1,0.3,1);
  }
  .cf-trigger:hover { transform: translateY(-2px); }
  .cf-trigger.bottom-right { bottom: 20px; right: 20px; }
  .cf-trigger.bottom-left { bottom: 20px; left: 20px; border-radius: 20px 20px 20px 6px; }

  .cf-panel {
    position: fixed;
    z-index: 99998;
    width: 380px;
    height: min(580px, calc(100vh - 112px));
    border-radius: 20px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: #ffffff;
    color: #1a1830;
    box-shadow: 0 1px 3px rgba(20,16,50,0.12), 0 24px 60px rgba(20,16,50,0.26);
    animation: cf-open 0.32s cubic-bezier(0.16,1,0.3,1);
  }
  .cf-panel.bottom-right { bottom: 92px; right: 20px; transform-origin: bottom right; }
  .cf-panel.bottom-left { bottom: 92px; left: 20px; transform-origin: bottom left; }

  @keyframes cf-open {
    from { opacity: 0; transform: translateY(10px) scale(0.96); }
    to { opacity: 1; transform: none; }
  }

  .cf-header {
    padding: 10px 10px 10px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .cf-header-title {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cf-header-close {
    width: 40px;
    height: 40px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
    color: inherit;
    cursor: pointer;
    border-radius: 10px;
  }
  .cf-header-close:hover { background: rgba(127,127,127,0.25); }

  .cf-messages {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 18px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    scrollbar-width: thin;
    scrollbar-color: #c9c6d8 transparent;
  }

  .cf-msg {
    max-width: 85%;
    padding: 10px 14px;
    border-radius: 16px;
    font-size: 14.5px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .cf-msg-user {
    align-self: flex-end;
    border-bottom-right-radius: 4px;
  }
  .cf-msg-bot {
    align-self: flex-start;
    background: #f0eff6;
    color: #1a1830;
    border-bottom-left-radius: 4px;
  }
  .cf-msg-bot a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }

  .cf-typing {
    align-self: flex-start;
    display: flex;
    gap: 5px;
    padding: 15px 16px;
    background: #f0eff6;
    border-radius: 16px;
    border-bottom-left-radius: 4px;
  }
  .cf-dot {
    width: 6px; height: 6px;
    background: #6b6880;
    border-radius: 50%;
    animation: cf-pulse 1.2s infinite;
  }
  .cf-dot:nth-child(2) { animation-delay: 0.15s; }
  .cf-dot:nth-child(3) { animation-delay: 0.3s; }
  @keyframes cf-pulse {
    0%, 60%, 100% { opacity: 0.3; }
    30% { opacity: 1; }
  }

  .cf-input-area {
    margin: 0 14px 14px;
    padding: 5px;
    border: 1px solid #8f8ca3;
    border-radius: 14px;
    background: #ffffff;
    display: flex;
    gap: 6px;
  }
  .cf-input-area:focus-within { border-color: #1a1830; box-shadow: 0 0 0 1px #1a1830; }
  .cf-input {
    flex: 1;
    min-width: 0;
    padding: 8px 10px;
    border: none;
    background: transparent;
    color: #1a1830;
    /* 16px: iOS Safari zooms the host page when a smaller input is focused. */
    font-size: 16px;
    line-height: 1.4;
  }
  .cf-widget-container .cf-input:focus { outline: none; box-shadow: none; }
  .cf-input::placeholder { color: #6b6880; opacity: 1; }

  /* Markdown output. Tight margins because these live inside chat bubbles. */
  .cf-md-p { margin: 0 0 6px; }
  .cf-md-p:last-child { margin-bottom: 0; }
  .cf-md-list {
    margin: 0 0 6px;
    padding-left: 18px;
  }
  .cf-md-list:last-child { margin-bottom: 0; }
  .cf-md-list li { margin: 2px 0; }
  .cf-code {
    background: rgba(26,24,48,0.09);
    border-radius: 4px;
    padding: 1px 4px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.9em;
  }
  .cf-md-pre {
    background: rgba(26,24,48,0.07);
    border-radius: 8px;
    padding: 8px 10px;
    margin: 0 0 6px;
    overflow-x: auto;
  }
  .cf-md-pre:last-child { margin-bottom: 0; }
  .cf-md-pre code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12.5px;
    white-space: pre;
  }

  .cf-branding {
    padding: 0 16px 12px;
    text-align: center;
    font-size: 12px;
    color: #6b6880;
  }
  .cf-branding a {
    color: #3d3a55;
    text-decoration: none;
    font-weight: 600;
  }
  .cf-branding a:hover { text-decoration: underline; }

  .cf-send {
    width: 40px;
    height: 40px;
    flex: none;
    border-radius: 10px;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: opacity 0.2s;
  }
  .cf-send:disabled { opacity: 0.45; cursor: not-allowed; }

  @media (max-width: 480px) {
    .cf-panel, .cf-panel.bottom-right, .cf-panel.bottom-left {
      inset: 0;
      width: auto;
      height: 100vh;
      height: 100dvh;
      border-radius: 0;
    }
    /* The full-screen panel has its own close button, and the launcher would
       otherwise sit on top of the send button. */
    .cf-trigger-open { display: none; }
  }

  @media (prefers-reduced-motion: reduce) {
    .cf-panel, .cf-dot { animation: none; }
    .cf-trigger { transition: none; }
  }
`;

// ─── Types ────────────────────────────────────────
interface WidgetConfig {
  primaryColor: string;
  title: string;
  welcomeMessage: string;
  position: 'bottom-right' | 'bottom-left';
  /**
   * Server-controlled. The config endpoint resolves this against the owner's
   * current plan on every read, so the widget can render it as given — it is
   * never a client-side entitlement decision.
   */
  showBranding?: boolean;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Maps an HTTP status to visitor-facing copy.
 *
 * Deliberately vague about *why*. The person reading this is a visitor on our
 * customer's website, not our customer — they cannot act on a quota being
 * exhausted or a domain being unconfigured, and telling them makes the site
 * owner look bad. The real diagnostics belong in the owner's dashboard.
 */
function friendlyError(status: number): string {
  if (status === 429) {
    return 'You’re sending messages a little quickly — please wait a moment and try again.';
  }
  if (status === 402 || status === 403) {
    return 'This chat is temporarily unavailable. Please try again later.';
  }
  return 'Sorry, something went wrong. Please try again.';
}

/**
 * Dark or white text, whichever is legible on the customer's brand colour.
 * Mirrored in the dashboard's BotDetailPage so its preview matches.
 */
function readableOn(hex: string): string {
  const full = hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.2 ? '#1a1830' : '#ffffff';
}

// ─── Widget Component ─────────────────────────────
function ChatWidget({
  botId,
  apiUrl,
  config,
}: {
  botId: string;
  apiUrl: string;
  config: WidgetConfig;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(
    () => localStorage.getItem(`cf_session_${botId}`)
  );
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const brand = {
    background: config.primaryColor,
    color: readableOn(config.primaryColor),
  };

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    // The launcher is hidden on phones while open, so wait for it to return.
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    messagesRef.current?.scrollTo({
      top: messagesRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setLoading(true);

    try {
      const res = await fetch(`${apiUrl}/api/chat/${botId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          sessionId: sessionId || undefined,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        // This widget runs on a customer's own website, in front of their
        // visitors. Never surface billing state, quota numbers, or status
        // codes here — a visitor seeing "monthly message limit reached"
        // reflects badly on the site owner, not on us.
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: friendlyError(res.status) },
        ]);
        return;
      }

      if (data.data?.sessionId) {
        setSessionId(data.data.sessionId);
        localStorage.setItem(`cf_session_${botId}`, data.data.sessionId);
      }

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.data?.response || 'Sorry, something went wrong.' },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'That didn’t send. Check your connection and try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cf-widget-container">
      {/* Chat Panel */}
      {open && (
        <div
          className={`cf-panel ${config.position}`}
          role="dialog"
          aria-label={config.title}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close();
          }}
        >
          <div className="cf-header" style={brand}>
            <span className="cf-header-title">{config.title}</span>
            <button
              type="button"
              className="cf-header-close"
              onClick={close}
              aria-label="Close chat"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="cf-messages" ref={messagesRef} role="log">
            <div className="cf-msg cf-msg-bot">{config.welcomeMessage}</div>
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`cf-msg ${msg.role === 'user' ? 'cf-msg-user' : 'cf-msg-bot'}`}
                style={msg.role === 'user' ? brand : undefined}
              >
                {msg.role === 'assistant' ? (
                  <Markdown content={msg.content} />
                ) : (
                  msg.content
                )}
              </div>
            ))}
            {loading && (
              <div className="cf-typing" role="status" aria-label="Writing a reply">
                <div className="cf-dot" />
                <div className="cf-dot" />
                <div className="cf-dot" />
              </div>
            )}
          </div>

          <form className="cf-input-area" onSubmit={handleSend}>
            <input
              ref={inputRef}
              className="cf-input"
              aria-label="Message"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message"
            />
            <button
              type="submit"
              className="cf-send"
              aria-label="Send"
              disabled={!input.trim() || loading}
              style={brand}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </form>

          {config.showBranding !== false && (
            <div className="cf-branding">
              Powered by{' '}
              <a
                href="https://chatflow.ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                ChatFlow
              </a>
            </div>
          )}
        </div>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        className={`cf-trigger ${config.position}${open ? ' cf-trigger-open' : ''}`}
        onClick={() => (open ? close() : setOpen(true))}
        style={brand}
        aria-label={open ? 'Close chat' : 'Open chat'}
        aria-expanded={open}
      >
        {open ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        )}
      </button>
    </div>
  );
}

// ─── Auto-initialize from script tag ──────────────
function init() {
  // Find the script tag
  const scripts = document.querySelectorAll('script[data-bot-id]');
  const script = scripts[scripts.length - 1]; // Last matching script

  if (!script) {
    console.error('[ChatFlow] Missing data-bot-id attribute on script tag');
    return;
  }

  const botId = script.getAttribute('data-bot-id');
  const apiUrl = script.getAttribute('data-api-url') || window.location.origin;

  if (!botId) {
    console.error('[ChatFlow] data-bot-id is required');
    return;
  }

  // Inject styles
  const style = document.createElement('style');
  style.textContent = STYLES;
  document.head.appendChild(style);

  // Create container
  const container = document.createElement('div');
  container.id = 'chatflow-widget-root';
  document.body.appendChild(container);

  // Fetch widget config
  fetch(`${apiUrl}/api/widget/${botId}/config`)
    .then((res) => res.json())
    .then((data) => {
      const config: WidgetConfig = data.data?.widgetConfig || {
        primaryColor: '#6d55f5',
        title: 'Chat with us',
        welcomeMessage: 'Hi! 👋 How can I help you today?',
        position: 'bottom-right',
        // Default to showing the badge when config is unavailable: the
        // fallback must never hand out a paid perk for free.
        showBranding: true,
      };

      const root = createRoot(container);
      root.render(
        <ChatWidget botId={botId} apiUrl={apiUrl} config={config} />
      );
    })
    .catch((err) => {
      console.error('[ChatFlow] Failed to load widget config:', err);
      // Render with defaults
      const root = createRoot(container);
      root.render(
        <ChatWidget
          botId={botId}
          apiUrl={apiUrl}
          config={{
            primaryColor: '#6d55f5',
            title: 'Chat with us',
            welcomeMessage: 'Hi! 👋 How can I help you today?',
            position: 'bottom-right',
            showBranding: true,
          }}
        />
      );
    });
}

// Wait for DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
