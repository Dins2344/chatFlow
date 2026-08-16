import React, { useState, useRef, useEffect, FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Markdown } from './markdown.js';

// ─── Styles (inlined for self-containment) ────────
const STYLES = `
  .cf-widget-container * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  }

  .cf-trigger {
    position: fixed;
    z-index: 99999;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    transition: transform 0.2s, box-shadow 0.2s;
  }
  .cf-trigger:hover {
    transform: scale(1.08);
    box-shadow: 0 6px 28px rgba(0,0,0,0.4);
  }
  .cf-trigger.bottom-right { bottom: 20px; right: 20px; }
  .cf-trigger.bottom-left { bottom: 20px; left: 20px; }

  .cf-panel {
    position: fixed;
    z-index: 99998;
    width: 380px;
    height: 520px;
    border-radius: 16px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: #0f172a;
    border: 1px solid rgba(148,163,184,0.12);
    box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    animation: cf-slide-up 0.3s ease;
  }
  .cf-panel.bottom-right { bottom: 86px; right: 20px; }
  .cf-panel.bottom-left { bottom: 86px; left: 20px; }

  @media (max-width: 480px) {
    .cf-panel {
      width: 100vw;
      height: 100vh;
      bottom: 0 !important;
      right: 0 !important;
      left: 0 !important;
      border-radius: 0;
    }
  }

  @keyframes cf-slide-up {
    from { opacity: 0; transform: translateY(16px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .cf-header {
    padding: 16px 20px;
    display: flex;
    align-items: center;
    gap: 12px;
    border-bottom: 1px solid rgba(148,163,184,0.1);
  }
  .cf-header-icon {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .cf-header-title {
    color: #f1f5f9;
    font-size: 15px;
    font-weight: 600;
  }
  .cf-header-close {
    margin-left: auto;
    background: none;
    border: none;
    color: #94a3b8;
    cursor: pointer;
    padding: 4px;
    border-radius: 6px;
    font-size: 18px;
    line-height: 1;
  }
  .cf-header-close:hover { background: rgba(148,163,184,0.1); color: #e2e8f0; }

  .cf-messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .cf-messages::-webkit-scrollbar { width: 4px; }
  .cf-messages::-webkit-scrollbar-thumb { background: #334155; border-radius: 4px; }

  .cf-msg {
    max-width: 85%;
    padding: 10px 14px;
    border-radius: 16px;
    font-size: 13px;
    line-height: 1.5;
    word-break: break-word;
  }
  .cf-msg-user {
    align-self: flex-end;
    color: white;
    border-bottom-right-radius: 4px;
  }
  .cf-msg-bot {
    align-self: flex-start;
    background: #1e293b;
    color: #e2e8f0;
    border-bottom-left-radius: 4px;
  }

  .cf-typing {
    align-self: flex-start;
    display: flex;
    gap: 4px;
    padding: 12px 16px;
    background: #1e293b;
    border-radius: 16px;
    border-bottom-left-radius: 4px;
  }
  .cf-dot {
    width: 6px; height: 6px;
    background: #64748b;
    border-radius: 50%;
    animation: cf-bounce 1.2s infinite;
  }
  .cf-dot:nth-child(2) { animation-delay: 0.15s; }
  .cf-dot:nth-child(3) { animation-delay: 0.3s; }
  @keyframes cf-bounce {
    0%, 60%, 100% { transform: translateY(0); }
    30% { transform: translateY(-6px); }
  }

  .cf-input-area {
    padding: 12px 16px;
    border-top: 1px solid rgba(148,163,184,0.1);
    display: flex;
    gap: 8px;
  }
  .cf-input {
    flex: 1;
    padding: 10px 14px;
    border-radius: 12px;
    border: 1px solid #334155;
    background: #1e293b;
    color: #e2e8f0;
    font-size: 13px;
    outline: none;
  }
  .cf-input:focus { border-color: #6366f1; }
  .cf-input::placeholder { color: #64748b; }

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
    background: rgba(148,163,184,0.18);
    border-radius: 4px;
    padding: 1px 4px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.9em;
  }
  .cf-md-pre {
    background: rgba(15,23,42,0.6);
    border-radius: 8px;
    padding: 8px 10px;
    margin: 0 0 6px;
    overflow-x: auto;
  }
  .cf-md-pre:last-child { margin-bottom: 0; }
  .cf-md-pre code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    white-space: pre;
  }

  .cf-branding {
    padding: 0 16px 10px;
    text-align: center;
    font-size: 11px;
    color: #64748b;
  }
  .cf-branding a {
    color: #94a3b8;
    text-decoration: none;
    font-weight: 500;
  }
  .cf-branding a:hover { text-decoration: underline; }

  .cf-send {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    border: none;
    color: white;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: opacity 0.2s;
  }
  .cf-send:disabled { opacity: 0.5; cursor: not-allowed; }

  .cf-welcome {
    text-align: center;
    padding: 40px 20px;
    color: #94a3b8;
    font-size: 13px;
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
        { role: 'assistant', content: '⚠️ Connection error. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cf-widget-container">
      {/* Chat Panel */}
      {open && (
        <div className={`cf-panel ${config.position}`}>
          <div className="cf-header">
            <div
              className="cf-header-icon"
              style={{ background: `${config.primaryColor}20` }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke={config.primaryColor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <span className="cf-header-title">{config.title}</span>
            <button className="cf-header-close" onClick={() => setOpen(false)}>
              ✕
            </button>
          </div>

          <div className="cf-messages" ref={messagesRef}>
            {messages.length === 0 && (
              <div className="cf-welcome">{config.welcomeMessage}</div>
            )}
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`cf-msg ${msg.role === 'user' ? 'cf-msg-user' : 'cf-msg-bot'}`}
                style={
                  msg.role === 'user'
                    ? { background: config.primaryColor }
                    : undefined
                }
              >
                {msg.role === 'assistant' ? (
                  <Markdown content={msg.content} />
                ) : (
                  msg.content
                )}
              </div>
            ))}
            {loading && (
              <div className="cf-typing">
                <div className="cf-dot" />
                <div className="cf-dot" />
                <div className="cf-dot" />
              </div>
            )}
          </div>

          <form className="cf-input-area" onSubmit={handleSend}>
            <input
              className="cf-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message..."
            />
            <button
              type="submit"
              className="cf-send"
              disabled={!input.trim() || loading}
              style={{ background: config.primaryColor }}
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
        className={`cf-trigger ${config.position}`}
        onClick={() => setOpen(!open)}
        style={{ background: config.primaryColor }}
      >
        {open ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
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
        primaryColor: '#6366f1',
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
            primaryColor: '#6366f1',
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
