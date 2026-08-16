import { useState, useRef, useEffect, FormEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useBot, useUpdateBot } from '../hooks/useBots';
import {
  useDocuments,
  useUploadDocument,
  useDeleteDocument,
  useAddUrl,
  useRetryDocument,
} from '../hooks/useDocuments';
import { useSendMessage } from '../hooks/useChat';
import { useBillingStatus } from '../hooks/useStats';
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
  Palette,
  Link as LinkIcon,
  Globe,
  RotateCw,
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import type { ChatResponse, Bot as BotType } from '../types';

type Tab = 'documents' | 'chat' | 'appearance' | 'widget';

export function BotDetailPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { data: bot, isLoading: botLoading } = useBot(botId!);
  const [activeTab, setActiveTab] = useState<Tab>('documents');

  if (botLoading) return <PageLoader />;
  if (!bot) return <div className="text-center text-surface-400 py-20">Bot not found</div>;

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'documents', label: 'Documents', icon: <FileText size={16} /> },
    { key: 'chat', label: 'Chat Preview', icon: <MessageSquare size={16} /> },
    { key: 'appearance', label: 'Appearance', icon: <Palette size={16} /> },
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
          {activeTab === 'appearance' && <AppearanceTab bot={bot} />}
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
  const retryDoc = useRetryDocument();
  const addUrl = useAddUrl();
  const [url, setUrl] = useState('');

  const handleAddUrl = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;

    try {
      await addUrl.mutateAsync({ botId, url: trimmed });
      setUrl('');
      toast.success('Page added — training now');
    } catch (err) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Could not add that page';
      toast.error(message);
    }
  };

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
      {/* Train from a URL — listed first because most small businesses have a
          website but no PDF of their own business. */}
      <form onSubmit={handleAddUrl} className="glass rounded-xl p-5">
        <label className="block text-sm font-medium text-surface-300 mb-1.5">
          Train from your website
        </label>
        <p className="text-xs text-surface-500 mb-3">
          Paste any page — pricing, FAQ, about — and we’ll read it.
        </p>
        <div className="flex gap-3">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://yourcompany.com/faq"
            className="flex-1 px-4 py-2.5 rounded-lg text-sm bg-surface-900 border border-surface-700 text-surface-100 placeholder-surface-600 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          />
          <Button type="submit" disabled={!url.trim() || addUrl.isPending}>
            {addUrl.isPending ? 'Adding…' : <><LinkIcon size={15} /> Add page</>}
          </Button>
        </div>
      </form>

      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-surface-800" />
        <span className="text-xs text-surface-600 uppercase tracking-wide">or upload files</span>
        <div className="flex-1 h-px bg-surface-800" />
      </div>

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
                <div className="w-10 h-10 rounded-lg bg-surface-800 flex items-center justify-center shrink-0">
                  {doc.fileType === 'url' ? (
                    <Globe size={18} className="text-surface-400" />
                  ) : (
                    <FileText size={18} className="text-surface-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-surface-200 text-sm truncate">
                    {doc.fileName}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5">
                    {doc.fileType === 'url' ? (
                      <a
                        href={doc.filePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-surface-500 hover:text-primary-400 transition-colors truncate max-w-xs"
                      >
                        {doc.filePath}
                      </a>
                    ) : (
                      <span className="text-xs text-surface-500">
                        {formatSize(doc.fileSize)}
                      </span>
                    )}
                    {doc.chunkCount > 0 && (
                      <span className="text-xs text-surface-500 shrink-0">
                        {doc.chunkCount} chunks
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {doc.status === 'failed' && (
                  <button
                    onClick={() =>
                      retryDoc.mutate(
                        { botId, documentId: doc._id },
                        {
                          onSuccess: () => toast.success('Retrying…'),
                          onError: () => toast.error('Could not retry'),
                        }
                      )
                    }
                    title={doc.errorMessage || 'Retry processing'}
                    className="p-1.5 rounded-lg hover:bg-primary-600/10 text-surface-500 hover:text-primary-400 transition-all cursor-pointer"
                  >
                    <RotateCw size={14} />
                  </button>
                )}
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

// ─── Appearance Tab ──────────────────────────────
/**
 * Widget theming. The backend already stored and honoured every one of these
 * fields; there was simply no form, so every deployed widget was indigo and
 * titled "Chat with us".
 */
function AppearanceTab({ bot }: { bot: BotType }) {
  const updateBot = useUpdateBot();
  const { data: billing } = useBillingStatus();

  const [form, setForm] = useState({
    primaryColor: bot.widgetConfig?.primaryColor ?? '#6366f1',
    title: bot.widgetConfig?.title ?? 'Chat with us',
    welcomeMessage:
      bot.widgetConfig?.welcomeMessage ?? 'Hi! 👋 How can I help you today?',
    position: bot.widgetConfig?.position ?? 'bottom-right',
    showBranding: bot.widgetConfig?.showBranding !== false,
    systemPrompt: bot.systemPrompt ?? '',
  });

  const canRemoveBranding = billing?.plan.canRemoveBranding ?? false;

  const handleSave = async () => {
    try {
      await updateBot.mutateAsync({
        botId: bot._id,
        systemPrompt: form.systemPrompt,
        widgetConfig: {
          primaryColor: form.primaryColor,
          title: form.title,
          welcomeMessage: form.welcomeMessage,
          position: form.position,
          showBranding: form.showBranding,
        },
      });
      toast.success('Widget updated');
    } catch (err) {
      // The server rejects branding removal on the free plan with a 402 and a
      // message naming the plan — surface it rather than a generic failure.
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Failed to save changes';
      toast.error(message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Settings */}
      <div className="glass rounded-xl p-6 space-y-5">
        <h3 className="font-semibold text-surface-200">Appearance</h3>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-surface-300">
            Accent colour
          </label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={form.primaryColor}
              onChange={(e) =>
                setForm({ ...form, primaryColor: e.target.value })
              }
              className="w-12 h-10 rounded-lg bg-surface-800 border border-surface-700 cursor-pointer"
            />
            <input
              value={form.primaryColor}
              onChange={(e) =>
                setForm({ ...form, primaryColor: e.target.value })
              }
              className="flex-1 px-4 py-2.5 rounded-lg text-sm font-mono bg-surface-900 border border-surface-700 text-surface-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-surface-300">
            Header title
          </label>
          <input
            value={form.title}
            maxLength={100}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-4 py-2.5 rounded-lg text-sm bg-surface-900 border border-surface-700 text-surface-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-surface-300">
            Welcome message
          </label>
          <textarea
            value={form.welcomeMessage}
            maxLength={500}
            rows={2}
            onChange={(e) =>
              setForm({ ...form, welcomeMessage: e.target.value })
            }
            className="w-full px-4 py-2.5 rounded-lg text-sm bg-surface-900 border border-surface-700 text-surface-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-surface-300">
            Position
          </label>
          <select
            value={form.position}
            onChange={(e) =>
              setForm({
                ...form,
                position: e.target.value as 'bottom-right' | 'bottom-left',
              })
            }
            className="w-full px-4 py-2.5 rounded-lg text-sm bg-surface-900 border border-surface-700 text-surface-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          >
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
          </select>
        </div>

        <div className="flex items-start justify-between gap-4 pt-1">
          <div>
            <p className="text-sm font-medium text-surface-300">
              Show “Powered by ChatFlow”
            </p>
            <p className="text-xs text-surface-500 mt-0.5">
              {canRemoveBranding
                ? 'Turn off to remove our badge from your widget.'
                : 'Removing the badge is available on Starter and above.'}
            </p>
          </div>
          <button
            type="button"
            disabled={!canRemoveBranding}
            onClick={() =>
              setForm({ ...form, showBranding: !form.showBranding })
            }
            className={`
              relative w-11 h-6 rounded-full shrink-0 transition-colors
              ${form.showBranding ? 'bg-surface-700' : 'bg-primary-600'}
              ${canRemoveBranding ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}
            `}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                form.showBranding ? 'left-0.5' : 'left-[22px]'
              }`}
            />
          </button>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-surface-800">
          <label className="block text-sm font-medium text-surface-300 pt-3">
            Bot personality
          </label>
          <p className="text-xs text-surface-500">
            Instructions the bot follows when answering. Keep the guidance to
            only use uploaded documents unless you want it inventing answers.
          </p>
          <textarea
            value={form.systemPrompt}
            maxLength={2000}
            rows={5}
            onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
            className="w-full px-4 py-2.5 rounded-lg text-sm bg-surface-900 border border-surface-700 text-surface-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
          />
        </div>

        <Button onClick={handleSave} disabled={updateBot.isPending}>
          {updateBot.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>

      {/* Live preview */}
      <div className="glass rounded-xl p-6">
        <h3 className="font-semibold text-surface-200 mb-4">Preview</h3>
        <WidgetPreview
          primaryColor={form.primaryColor}
          title={form.title}
          welcomeMessage={form.welcomeMessage}
          showBranding={form.showBranding}
        />
      </div>
    </div>
  );
}

/** A static mock of the widget panel, so changes are visible before saving. */
function WidgetPreview({
  primaryColor,
  title,
  welcomeMessage,
  showBranding,
}: {
  primaryColor: string;
  title: string;
  welcomeMessage: string;
  showBranding: boolean;
}) {
  return (
    <div className="rounded-2xl overflow-hidden border border-surface-800 bg-surface-950 max-w-[380px]">
      <div
        className="px-4 py-3.5 flex items-center gap-3"
        style={{ background: primaryColor }}
      >
        <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
          <BotIcon size={16} className="text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-white font-semibold text-sm truncate">
            {title || 'Chat with us'}
          </p>
          <p className="text-white/70 text-[11px]">We reply instantly</p>
        </div>
      </div>

      <div className="p-4 space-y-3 min-h-[180px]">
        <div className="bg-surface-800 text-surface-200 text-sm px-3.5 py-2.5 rounded-2xl rounded-bl-md max-w-[85%]">
          {welcomeMessage || 'Hi! How can I help you today?'}
        </div>
        <div
          className="text-white text-sm px-3.5 py-2.5 rounded-2xl rounded-br-md max-w-[85%] ml-auto"
          style={{ background: primaryColor }}
        >
          What are your opening hours?
        </div>
      </div>

      <div className="px-4 pb-3 flex gap-2">
        <div className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-800 border border-surface-700 text-surface-500 text-sm">
          Type a message...
        </div>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: primaryColor }}
        >
          <Send size={14} className="text-white" />
        </div>
      </div>

      {showBranding && (
        <p className="text-center text-[11px] text-surface-500 pb-2.5">
          Powered by <span className="text-surface-400">ChatFlow</span>
        </p>
      )}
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
