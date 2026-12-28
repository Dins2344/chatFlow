import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBots } from '../hooks/useBots';
import { useChatSessions, useSessionMessages } from '../hooks/useChat';
import { PageLoader } from '../components/ui/Spinner';

export function ChatHistoryPage() {
  const { data: bots, isLoading: botsLoading } = useBots();
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  // Most accounts have one bot, so start on it rather than on an empty screen.
  const botId = selectedBotId ?? bots?.[0]?._id ?? '';

  const { data: sessions, isLoading: sessionsLoading } = useChatSessions(botId);
  const { data: messages } = useSessionMessages(selectedSessionId || '');

  if (botsLoading) return <PageLoader />;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold tracking-tight text-surface-50">Conversations</h1>
        {bots && bots.length > 0 && (
          <select
            aria-label="Bot"
            value={botId}
            onChange={(e) => {
              setSelectedBotId(e.target.value);
              setSelectedSessionId(null);
            }}
            className="field w-auto max-w-full"
          >
            {bots.map((bot) => (
              <option key={bot._id} value={bot._id}>
                {bot.name}
              </option>
            ))}
          </select>
        )}
      </header>

      {!bots?.length ? (
        <p className="text-surface-300">
          Conversations appear here once you{' '}
          <Link to="/bots" className="link">
            create a bot
          </Link>{' '}
          and visitors start using it.
        </p>
      ) : sessionsLoading ? (
        <PageLoader />
      ) : !sessions?.length ? (
        <p className="text-surface-300">
          Nobody has messaged this bot yet.{' '}
          <Link to={`/bots/${botId}`} className="link">
            Put it on your site
          </Link>{' '}
          or try it yourself to see a conversation here.
        </p>
      ) : (
        <div className="panel grid overflow-hidden lg:h-[70vh] lg:grid-cols-[20rem_minmax(0,1fr)]">
          <ul className="max-h-72 overflow-y-auto border-b border-surface-700/50 p-2 lg:max-h-none lg:border-b-0 lg:border-r">
            {sessions.map(({ session, messageCount, lastMessage }) => {
              const selected = selectedSessionId === session._id;
              return (
                <li key={session._id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedSessionId(session._id)}
                    className={`w-full rounded-lg px-3 py-3 text-left transition-colors ${
                      selected ? 'bg-primary-600 text-white' : 'hover:bg-surface-800'
                    }`}
                  >
                    <span className="block truncate text-sm font-medium">
                      {lastMessage?.content ?? 'No messages'}
                    </span>
                    <span
                      className={`mt-1 flex justify-between gap-3 text-sm tabular-nums ${
                        selected ? 'text-white' : 'text-surface-400'
                      }`}
                    >
                      <span>
                        {new Date(session.createdAt).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span className="shrink-0">{messageCount} msg</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="min-h-64 space-y-3 overflow-y-auto bg-surface-950/40 p-5 sm:p-7">
            {!selectedSessionId && (
              <p className="text-surface-400">Choose a conversation to read it.</p>
            )}
            {messages?.map((msg) => (
              <div
                key={msg._id}
                className={`w-fit max-w-[min(85%,60ch)] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-auto rounded-br-sm bg-primary-600 text-white'
                    : 'rounded-bl-sm bg-surface-800 text-surface-100'
                }`}
              >
                {msg.content}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
