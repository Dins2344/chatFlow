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
  Palette,
  Link as LinkIcon,
  Globe,
  RotateCw,
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import type { ChatResponse, Bot as BotType } from '../types';

type Tab = 'documents' | 'chat' | 'appearance' | 'widget';

export function BotDetailPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { data: bot, isLoading: botLoading } = useBot(botId!);
  const [activeTab, setActiveTab] = useState<Tab>('documents');

  if (botLoading) return <PageLoader />;
  if (!bot) {
    return (
      <p className="text-surface-300">
        This bot doesn't exist or was deleted.{' '}
        <Link to="/bots" className="link">
          Back to your bots
        </Link>
      </p>
    );
  }

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'documents', label: 'Sources', icon: <FileText size={16} /> },
    { key: 'chat', label: 'Try it', icon: <MessageSquare size={16} /> },
    { key: 'appearance', label: 'Appearance', icon: <Palette size={16} /> },
    { key: 'widget', label: 'Install', icon: <Code size={16} /> },
  ];

  return (
    <div className="space-y-8">
      <header>
        <Link
          to="/bots"
          className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 text-sm text-surface-400 transition-colors hover:text-surface-100"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Bots
        </Link>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-surface-50 break-words">
          {bot.name}
        </h1>
        {bot.description && <p className="mt-2 text-surface-300">{bot.description}</p>}
      </header>

      <nav
        aria-label="Bot settings"
        className="flex gap-1 overflow-x-auto border-b border-surface-700/60"
      >
        {tabs.map(({ key, label, icon }) => (
          <button
            key={key}
            type="button"
            aria-current={activeTab === key ? 'page' : undefined}
            onClick={() => setActiveTab(key)}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-[15px] font-medium outline-offset-[-2px] transition-colors sm:px-4 ${
              activeTab === key
                ? 'border-primary-400 text-surface-50'
                : 'border-transparent text-surface-400 hover:text-surface-100'
            }`}
          >
            {icon} {label}
          </button>
        ))}
      </nav>

      {activeTab === 'documents' && <DocumentsTab botId={botId!} />}
      {activeTab === 'chat' && <ChatPreviewTab botId={botId!} />}
      {activeTab === 'appearance' && <AppearanceTab bot={bot} />}
      {activeTab === 'widget' && <WidgetSetupTab botId={botId!} />}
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
      <div className="panel grid divide-y divide-surface-700/50 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Train from a URL — listed first because most small businesses have a
            website but no PDF of their own business. */}
        <form onSubmit={handleAddUrl} className="p-6 sm:p-7">
          <label
            htmlFor="source-url"
            className="font-display text-lg font-semibold text-surface-50"
          >
            Add a page from your website
          </label>
          <p className="mt-1 mb-5 text-surface-300">
            Pricing, FAQ and policy pages work well.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="source-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://yourcompany.com/faq"
              className="field"
            />
            <Button type="submit" disabled={!url.trim()} isLoading={addUrl.isPending}>
              {!addUrl.isPending && <LinkIcon size={15} />} Add page
            </Button>
          </div>
        </form>

        <div className="p-3">
          <div
            {...getRootProps()}
            className={`flex h-full flex-col justify-center rounded-lg border border-dashed px-5 py-6 transition-colors ${
              isDragActive
                ? 'border-primary-400 bg-primary-600/15'
                : 'border-surface-600 hover:bg-surface-800/60'
            }`}
          >
            <input {...getInputProps()} aria-label="Upload files" />
            <p className="flex items-center gap-2.5 font-display text-lg font-semibold text-surface-50">
              <Upload size={18} className="text-primary-300" aria-hidden="true" />
              {isDragActive ? 'Drop to upload' : 'Upload files'}
            </p>
            <p className="mt-1 text-surface-300">
              Drop them here or click to choose. PDF, TXT or MD, up to 20 MB each.
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : documents && documents.length > 0 ? (
        <ul className="panel divide-y divide-surface-700/50">
          {documents.map((doc) => {
            const Icon = doc.fileType === 'url' ? Globe : FileText;
            const reading = doc.status === 'pending' || doc.status === 'processing';
            return (
              <li key={doc._id} className="py-4 pl-5 pr-3">
                <div className="flex items-center gap-4">
                  <Icon size={19} className="shrink-0 text-surface-400" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-surface-50">{doc.fileName}</p>
                    <p className="truncate text-sm text-surface-400">
                      {doc.fileType === 'url' ? (
                        <a
                          href={doc.filePath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-surface-100"
                        >
                          {doc.filePath}
                        </a>
                      ) : (
                        formatSize(doc.fileSize)
                      )}
                      {doc.chunkCount > 0 &&
                        `, ${doc.chunkCount} passage${doc.chunkCount === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <StatusBadge status={doc.status} />
                  <div className="flex">
                    {doc.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() =>
                          retryDoc.mutate(
                            { botId, documentId: doc._id },
                            {
                              onSuccess: () => toast.success('Reading it again'),
                              onError: () => toast.error('Could not retry'),
                            }
                          )
                        }
                        className="icon-button"
                        aria-label={`Retry ${doc.fileName}`}
                        title="Retry"
                      >
                        <RotateCw size={16} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteDoc.mutate({ botId, documentId: doc._id })}
                      className="icon-button hover:text-rose-300"
                      aria-label={`Delete ${doc.fileName}`}
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                {reading && <div className="trace-progress mt-3 mr-2" />}
                {/* Shown in full: a tooltip hid the one thing that explains
                    why the bot cannot answer. */}
                {doc.status === 'failed' && doc.errorMessage && (
                  <p className="mt-2 pl-9 text-sm text-rose-300 break-words">
                    {doc.errorMessage}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-surface-300">
          This bot has nothing to answer from yet. Add a page or a file to get started.
        </p>
      )}
    </div>
  );
}

// ─── Chat Preview Tab ────────────────────────────
interface PreviewMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatResponse['sources'];
}

function ChatPreviewTab({ botId }: { botId: string }) {
  const [messages, setMessages] = useState<PreviewMessage[]>([]);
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
        { role: 'assistant', content: result.response, sources: result.sources },
      ]);
    } catch (err) {
      // The owner is testing their own bot, so show the server's reason (a
      // rejected key, a spent quota) rather than a generic failure.
      const reason = (err as { response?: { data?: { message?: string } } })?.response
        ?.data?.message;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `No answer came back. ${reason ?? 'Try sending it again.'}`,
        },
      ]);
    }
  };

  return (
    <div className="panel flex h-[min(70vh,640px)] flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-7" aria-live="polite">
        {messages.length === 0 && (
          <p className="max-w-[48ch] text-surface-300">
            Ask something a customer would. Under each reply you'll see the
            passages the bot was given to answer from.
          </p>
        )}
        {messages.map((msg, i) => (
          <div key={i}>
            <div
              className={`w-fit max-w-[min(85%,60ch)] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-auto rounded-br-sm bg-primary-600 text-white'
                  : 'rounded-bl-sm bg-surface-800 text-surface-100'
              }`}
            >
              {msg.content}
            </div>
            {msg.sources && <Sources sources={msg.sources} />}
          </div>
        ))}
        {sendMessage.isPending && (
          <div className="w-32 rounded-2xl rounded-bl-sm bg-surface-800 px-4 py-5" role="status">
            <span className="sr-only">Finding an answer</span>
            <div className="trace-progress" />
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className="flex gap-3 border-t border-surface-700/50 p-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Your question"
          placeholder="What are your opening hours?"
          className="field"
        />
        <Button type="submit" disabled={!input.trim() || sendMessage.isPending}>
          <Send size={16} aria-hidden="true" /> Send
        </Button>
      </form>
    </div>
  );
}

/**
 * The passages retrieved for one answer. Worded as "given", not "used":
 * retrieval always returns its closest matches, even when none are relevant.
 */
function Sources({ sources }: { sources: ChatResponse['sources'] }) {
  if (sources.length === 0) {
    return (
      <p className="mt-2 pl-4 text-sm text-surface-400">
        No passages found. Check that this bot has a source marked Ready.
      </p>
    );
  }

  return (
    <details className="mt-1 ml-4 max-w-[60ch]">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-md py-1.5 text-sm font-medium text-signal [&::-webkit-details-marker]:hidden">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M2 0v5c0 5 4 5 9 5" stroke="currentColor" strokeWidth="2" />
          <circle cx="12.5" cy="10" r="2.5" fill="currentColor" />
        </svg>
        {sources.length} passage{sources.length === 1 ? '' : 's'} given to the bot
      </summary>
      <ol className="mt-1 space-y-px overflow-hidden rounded-md">
        {sources.map((source, i) => (
          <li key={i} className="bg-paper px-4 py-3 text-sm leading-relaxed text-ink">
            <p className="break-words">{source.content}</p>
            <p className="mt-1 text-[#5d5689] tabular-nums">
              {Math.round(source.similarity * 100)}% match
            </p>
          </li>
        ))}
      </ol>
    </details>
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
    primaryColor: bot.widgetConfig?.primaryColor ?? '#6d55f5',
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
      <div className="panel p-6 sm:p-7 space-y-6">
        <h2 className="text-xl font-semibold text-surface-50">Chat window</h2>

        <div className="space-y-1.5">
          <label htmlFor="cf-accent" className="block text-sm font-medium text-surface-200">
            Accent colour
          </label>
          <div className="flex items-center gap-3">
            <input
              id="cf-accent"
              type="color"
              value={form.primaryColor}
              onChange={(e) =>
                setForm({ ...form, primaryColor: e.target.value })
              }
              className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-surface-700 bg-surface-950 p-1"
            />
            <input
              value={form.primaryColor}
              onChange={(e) =>
                setForm({ ...form, primaryColor: e.target.value })
              }
              aria-label="Accent colour as a hex code"
              className="field font-mono"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cf-title" className="block text-sm font-medium text-surface-200">
            Header title
          </label>
          <input
            id="cf-title"
            value={form.title}
            maxLength={100}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="field"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cf-welcome" className="block text-sm font-medium text-surface-200">
            Welcome message
          </label>
          <textarea
            id="cf-welcome"
            value={form.welcomeMessage}
            maxLength={500}
            rows={2}
            onChange={(e) =>
              setForm({ ...form, welcomeMessage: e.target.value })
            }
            className="field resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cf-position" className="block text-sm font-medium text-surface-200">
            Position
          </label>
          <select
            id="cf-position"
            value={form.position}
            onChange={(e) =>
              setForm({
                ...form,
                position: e.target.value as 'bottom-right' | 'bottom-left',
              })
            }
            className="field"
          >
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
          </select>
        </div>

        <div className="flex items-start justify-between gap-4 pt-1">
          <div>
            <p className="text-sm font-medium text-surface-200">
              Show “Powered by ChatFlow”
            </p>
            <p className="text-sm text-surface-400 mt-0.5">
              {canRemoveBranding
                ? 'Turn off to remove our badge from your widget.'
                : 'Removing the badge is available on Starter and above.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.showBranding}
            aria-label="Show Powered by ChatFlow"
            disabled={!canRemoveBranding}
            onClick={() =>
              setForm({ ...form, showBranding: !form.showBranding })
            }
            className={`
              relative w-11 h-6 rounded-full shrink-0 transition-colors
              ${form.showBranding ? 'bg-primary-600' : 'bg-surface-700'}
              ${canRemoveBranding ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}
            `}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                form.showBranding ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-surface-800">
          <label htmlFor="cf-personality" className="block text-sm font-medium text-surface-200 pt-3">
            Bot personality
          </label>
          <p className="text-sm text-surface-400">
            Instructions the bot follows when answering. Keep the guidance to
            only use uploaded documents unless you want it inventing answers.
          </p>
          <textarea
            id="cf-personality"
            value={form.systemPrompt}
            maxLength={2000}
            rows={5}
            onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
            className="field resize-y"
          />
        </div>

        <Button onClick={handleSave} isLoading={updateBot.isPending}>
          Save changes
        </Button>
      </div>

      {/* Live preview */}
      <div className="lg:sticky lg:top-8 lg:self-start">
        <h2 className="mb-4 text-xl font-semibold text-surface-50">Preview</h2>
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
  const onPrimary = readableOn(primaryColor);

  return (
    <div className="max-w-[380px] overflow-hidden rounded-[20px] bg-white text-[#1a1830] shadow-[0_24px_60px_rgb(8_5_30/0.5)]">
      <div className="px-5 py-4" style={{ background: primaryColor, color: onPrimary }}>
        <p className="truncate font-semibold">{title || 'Chat with us'}</p>
      </div>

      <div className="min-h-[220px] space-y-3 p-4 text-sm leading-relaxed">
        <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-[#f0eff6] px-3.5 py-2.5">
          {welcomeMessage || 'Hi! How can I help you today?'}
        </div>
        <div
          className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2.5"
          style={{ background: primaryColor, color: onPrimary }}
        >
          What are your opening hours?
        </div>
      </div>

      <div className="mx-4 mb-4 flex items-center gap-2 rounded-xl border border-[#8f8ca3] py-1.5 pl-3.5 pr-1.5 text-sm text-[#6b6880]">
        <span className="flex-1">Type a message</span>
        <span
          className="grid size-9 place-items-center rounded-lg"
          style={{ background: primaryColor, color: onPrimary }}
        >
          <Send size={15} />
        </span>
      </div>

      {showBranding && (
        <p className="pb-3 text-center text-xs text-[#6b6880]">Powered by ChatFlow</p>
      )}
    </div>
  );
}

/**
 * Text colour for a customer-chosen background. Mirrors `readableOn` in
 * packages/widget/src/embed.tsx, so the preview matches the live widget.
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
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="max-w-3xl">
      <h2 className="text-xl font-semibold text-surface-50">Put it on your site</h2>
      <p className="mt-2 mb-6 max-w-[60ch] text-surface-300">
        Paste this just before the closing{' '}
        <code className="font-mono text-sm text-surface-100">&lt;/body&gt;</code> tag on
        every page where the chat should appear.
      </p>

      <div className="panel overflow-hidden">
        <pre className="overflow-x-auto p-6 font-mono text-sm leading-relaxed text-surface-200">
          {embedCode}
        </pre>
        <div className="border-t border-surface-700/50 p-4">
          <Button onClick={handleCopy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied' : 'Copy code'}
          </Button>
        </div>
      </div>
    </section>
  );
}
