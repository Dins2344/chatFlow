import { useState } from 'react';
import { useBots } from '../hooks/useBots';
import { useChatSessions, useSessionMessages } from '../hooks/useChat';
import { PageLoader } from '../components/ui/Spinner';
import { MessageSquare, Bot as BotIcon, Clock, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

export function ChatHistoryPage() {
  const { data: bots, isLoading: botsLoading } = useBots();
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const { data: sessions } = useChatSessions(selectedBotId || '');
  const { data: messages } = useSessionMessages(selectedSessionId || '');

  if (botsLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-100">Chat History</h1>
        <p className="text-surface-400 text-sm mt-1">
          View conversations from your bots
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" style={{ minHeight: '500px' }}>
        {/* Bot selector */}
        <div className="glass rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-surface-800">
            <h3 className="text-sm font-medium text-surface-300">Select Bot</h3>
          </div>
          <div className="p-2 space-y-1">
            {bots?.map((bot) => (
              <button
                key={bot._id}
                onClick={() => {
                  setSelectedBotId(bot._id);
                  setSelectedSessionId(null);
                }}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all text-sm cursor-pointer
                  ${selectedBotId === bot._id
                    ? 'bg-primary-600/15 text-primary-400'
                    : 'text-surface-400 hover:bg-surface-800/50 hover:text-surface-200'
                  }
                `}
              >
                <BotIcon size={16} />
                <span className="truncate">{bot.name}</span>
                <ChevronRight size={14} className="ml-auto shrink-0 opacity-50" />
              </button>
            ))}
            {(!bots || bots.length === 0) && (
              <p className="text-sm text-surface-500 p-3 text-center">No bots</p>
            )}
          </div>
        </div>

        {/* Sessions */}
        <div className="glass rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-surface-800">
            <h3 className="text-sm font-medium text-surface-300">Sessions</h3>
          </div>
          <div className="p-2 space-y-1 overflow-y-auto" style={{ maxHeight: '450px' }}>
            {sessions?.map(({ session, messageCount }) => (
              <button
                key={session._id}
                onClick={() => setSelectedSessionId(session._id)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all text-sm cursor-pointer
                  ${selectedSessionId === session._id
                    ? 'bg-primary-600/15 text-primary-400'
                    : 'text-surface-400 hover:bg-surface-800/50 hover:text-surface-200'
                  }
                `}
              >
                <MessageSquare size={14} />
                <div className="flex-1 min-w-0">
                  <p className="truncate text-xs">
                    Session {session._id.slice(-6)}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Clock size={10} className="text-surface-500" />
                    <span className="text-xs text-surface-500">
                      {new Date(session.createdAt).toLocaleDateString()}
                    </span>
                    <span className="text-xs text-surface-500">
                      {messageCount} msgs
                    </span>
                  </div>
                </div>
              </button>
            ))}
            {!selectedBotId && (
              <p className="text-sm text-surface-500 p-3 text-center">
                Select a bot first
              </p>
            )}
            {selectedBotId && (!sessions || sessions.length === 0) && (
              <p className="text-sm text-surface-500 p-3 text-center">
                No sessions yet
              </p>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="glass rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-surface-800">
            <h3 className="text-sm font-medium text-surface-300">Messages</h3>
          </div>
          <div
            className="flex-1 overflow-y-auto p-4 space-y-3"
            style={{ maxHeight: '450px' }}
          >
            {messages?.map((msg, i) => (
              <motion.div
                key={msg._id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.03 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : ''}`}
              >
                <div
                  className={`
                    max-w-[90%] px-3.5 py-2.5 rounded-xl text-xs leading-relaxed
                    ${msg.role === 'user'
                      ? 'bg-primary-600/20 text-primary-200'
                      : 'bg-surface-800 text-surface-300'
                    }
                  `}
                >
                  {msg.content}
                </div>
              </motion.div>
            ))}
            {!selectedSessionId && (
              <p className="text-sm text-surface-500 p-3 text-center">
                Select a session to view messages
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
