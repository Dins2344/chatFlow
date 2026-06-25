import { useState, useRef, useEffect, FormEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useBot } from '../hooks/useBots';
import { useDocuments, useUploadDocument, useDeleteDocument } from '../hooks/useDocuments';
import { useSendMessage } from '../hooks/useChat';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import { PageLoader } from '../components/ui/Spinner';
import {
  ArrowLeft,
  FileText,
  Upload,
  Trash2,
  Send,
  MessageSquare,
  Code,
  Copy,
  Check,
  Bot as BotIcon,
  User,
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import type { ChatResponse } from '../types';

type Tab = 'documents' | 'chat' | 'widget';

export function BotDetailPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { data: bot, isLoading: botLoading } = useBot(botId!);
  const [activeTab, setActiveTab] = useState<Tab>('documents');

  if (botLoading) return <PageLoader />;
  if (!bot) return <div className="text-center text-surface-400 py-20">Bot not found</div>;

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'documents', label: 'Documents', icon: <FileText size={16} /> },
    { key: 'chat', label: 'Chat Preview', icon: <MessageSquare size={16} /> },
    { key: 'widget', label: 'Widget Setup', icon: <Code size={16} /> },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          to="/bots"
          className="p-2 rounded-lg hover:bg-surface-800 text-surface-400 transition-colors"
        >
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-surface-100">{bot.name}</h1>
          <p className="text-surface-400 text-sm">{bot.description || 'No description'}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 glass rounded-xl w-fit">
        {tabs.map(({ key, label, icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`
              flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer
              ${activeTab === key
                ? 'bg-primary-600/20 text-primary-400'
                : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800/50'
              }
            `}
          >
            {icon} {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === 'documents' && <DocumentsTab botId={botId!} />}
          {activeTab === 'chat' && <ChatPreviewTab botId={botId!} />}
          {activeTab === 'widget' && <WidgetSetupTab botId={botId!} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ─── Documents Tab ───────────────────────────────
function DocumentsTab({ botId }: { botId: string }) {
  const { data: documents, isLoading } = useDocuments(botId);
  const uploadDoc = useUploadDocument();
  const deleteDoc = useDeleteDocument();

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'text/plain': ['.txt'],
      'text/markdown': ['.md'],
    },
    maxSize: 20 * 1024 * 1024,
    onDrop: async (files) => {
      for (const file of files) {
        try {
          await uploadDoc.mutateAsync({ botId, file });
          toast.success(`Uploaded ${file.name}`);
        } catch {
          toast.error(`Failed to upload ${file.name}`);
        }
      }
    },
  });

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Upload area */}
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all
          ${isDragActive
            ? 'border-primary-500 bg-primary-600/5'
            : 'border-surface-700 hover:border-surface-600 hover:bg-surface-800/30'
          }
        `}
      >
        <input {...getInputProps()} />
        <div className="w-14 h-14 rounded-2xl bg-primary-600/10 flex items-center justify-center mx-auto mb-4">
          <Upload size={24} className="text-primary-400" />
        </div>
        <p className="text-surface-200 font-medium">
          {isDragActive ? 'Drop files here' : 'Drag & drop files here'}
        </p>
        <p className="text-surface-500 text-sm mt-1">
          PDF, TXT, or MD files up to 20MB
        </p>
      </div>

      {/* Document list */}
      {isLoading ? (
        <PageLoader />
      ) : documents && documents.length > 0 ? (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc._id}
              className="glass rounded-xl px-5 py-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-surface-800 flex items-center justify-center">
                  <FileText size={18} className="text-surface-400" />
                </div>
                <div>
                  <p className="font-medium text-surface-200 text-sm">
                    {doc.fileName}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-xs text-surface-500">
                      {formatSize(doc.fileSize)}
                    </span>
                    {doc.chunkCount > 0 && (
                      <span className="text-xs text-surface-500">
                        {doc.chunkCount} chunks
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={doc.status} />
                <button
                  onClick={() => deleteDoc.mutate({ botId, documentId: doc._id })}
                  className="p-1.5 rounded-lg hover:bg-red-600/10 text-surface-500 hover:text-red-400 transition-all cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8 text-surface-500 text-sm">
          No documents uploaded yet. Upload a PDF to train your bot.
        </div>
      )}
    </div>
  );
}

// ─── Chat Preview Tab ────────────────────────────
function ChatPreviewTab({ botId }: { botId: string }) {
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [input, setInput] = useState('');
  const [sessionId, setSessionId] = useState<string | undefined>();
  const sendMessage = useSendMessage();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sendMessage.isPending) return;

    const userMsg = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);

    try {
      const result: ChatResponse = await sendMessage.mutateAsync({
        botId,
        message: userMsg,
        sessionId,
      });
      setSessionId(result.sessionId);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: result.response },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: '⚠️ Failed to get response. Please try again.' },
      ]);
    }
  };

  return (
    <div className="glass rounded-xl overflow-hidden flex flex-col" style={{ height: '500px' }}>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-16 text-surface-500">
            <MessageSquare size={32} className="mx-auto mb-3 opacity-50" />
            <p className="text-sm">Test your bot here. Ask a question about your uploaded documents.</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
          >
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 rounded-lg bg-primary-600/15 flex items-center justify-center shrink-0">
                <BotIcon size={16} className="text-primary-400" />
              </div>
            )}
            <div
              className={`
                max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed
                ${msg.role === 'user'
                  ? 'bg-primary-600 text-white rounded-br-md'
                  : 'bg-surface-800 text-surface-200 rounded-bl-md'
                }
              `}
            >
              {msg.content}
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-lg bg-surface-700 flex items-center justify-center shrink-0">
                <User size={16} className="text-surface-300" />
              </div>
            )}
          </motion.div>
        ))}
        {sendMessage.isPending && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary-600/15 flex items-center justify-center">
              <BotIcon size={16} className="text-primary-400" />
            </div>
            <div className="bg-surface-800 px-4 py-3 rounded-2xl rounded-bl-md">
              <div className="flex gap-1.5">
                <span className="w-2 h-2 bg-surface-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-surface-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-surface-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="p-4 border-t border-surface-800">
        <div className="flex gap-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your documents..."
            className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-surface-800 border border-surface-700 text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          />
          <Button type="submit" disabled={!input.trim() || sendMessage.isPending}>
            <Send size={16} />
          </Button>
        </div>
      </form>
    </div>
  );
}

// ─── Widget Setup Tab ────────────────────────────
function WidgetSetupTab({ botId }: { botId: string }) {
  const [copied, setCopied] = useState(false);
  const apiUrl = window.location.origin;

  const embedCode = `<!-- ChatFlow AI Widget -->
<script
  src="${apiUrl}/widget/chatflow-widget.iife.js"
  data-bot-id="${botId}"
  data-api-url="${apiUrl}"
  defer>
</script>`;

  const handleCopy = () => {
    navigator.clipboard.writeText(embedCode);
    setCopied(true);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="glass rounded-xl p-6">
        <h3 className="font-semibold text-surface-200 mb-2">Embed Your Widget</h3>
        <p className="text-sm text-surface-400 mb-4">
          Add this script to any webpage to display the chat widget.
        </p>

        <div className="relative">
          <pre className="bg-surface-950 rounded-xl p-5 text-sm font-mono text-surface-300 overflow-x-auto border border-surface-800">
            {embedCode}
          </pre>
          <button
            onClick={handleCopy}
            className="absolute top-3 right-3 p-2 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-400 hover:text-surface-200 transition-all cursor-pointer"
          >
            {copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
          </button>
        </div>
      </div>

      <div className="glass rounded-xl p-6">
        <h3 className="font-semibold text-surface-200 mb-2">Widget Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center justify-between py-2.5 px-4 bg-surface-800/50 rounded-lg">
            <span className="text-surface-400">Bot ID</span>
            <code className="text-primary-400 font-mono text-xs">{botId}</code>
          </div>
          <div className="flex items-center justify-between py-2.5 px-4 bg-surface-800/50 rounded-lg">
            <span className="text-surface-400">API URL</span>
            <code className="text-primary-400 font-mono text-xs">{apiUrl}</code>
          </div>
        </div>
      </div>
    </div>
  );
}
