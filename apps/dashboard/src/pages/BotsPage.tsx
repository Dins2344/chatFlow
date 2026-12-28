import { useState, useEffect } from 'react';
import {
  useBots,
  useCreateBot,
  useDeleteBot,
  useChatProviders,
} from '../hooks/useBots';
import { BotList } from '../components/BotList';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

export function BotsPage() {
  const { data: bots, isLoading } = useBots();
  const createBot = useCreateBot();
  const deleteBot = useDeleteBot();
  const { data: providers } = useChatProviders();
  const [showCreate, setShowCreate] = useState(false);
  const [newBot, setNewBot] = useState<{
    name: string;
    description: string;
    model: 'anthropic' | 'openai' | 'gemini';
  }>({ name: '', description: '', model: 'gemini' });

  const firstConfigured = providers?.find((p) => p.configured)?.id;
  const noProviders = providers !== undefined && !firstConfigured;

  // Match the server's default, then fall back to whatever is actually
  // configured — pointing the form at a provider with no key would leave a
  // disabled option selected and fail on save.
  useEffect(() => {
    if (!providers || !firstConfigured) return;
    const selected = providers.find((p) => p.id === newBot.model);
    if (!selected?.configured) {
      setNewBot((prev) => ({ ...prev, model: firstConfigured }));
    }
  }, [providers, firstConfigured, newBot.model]);

  const handleCreate = async () => {
    if (!newBot.name.trim()) {
      toast.error('Bot name is required');
      return;
    }
    try {
      await createBot.mutateAsync(newBot);
      toast.success('Bot created');
      setShowCreate(false);
      setNewBot({
        name: '',
        description: '',
        model: firstConfigured ?? 'gemini',
      });
    } catch (err) {
      // Surface the server's message — it names which providers ARE
      // available, or which plan limit was hit.
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Failed to create bot';
      toast.error(message);
    }
  };

  const handleDelete = async (botId: string, botName: string) => {
    if (!confirm(`Delete "${botName}" with its sources and conversations? This can't be undone.`)) return;
    try {
      await deleteBot.mutateAsync(botId);
      toast.success('Bot deleted');
    } catch {
      toast.error('Failed to delete bot');
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold tracking-tight text-surface-50">Bots</h1>
        {bots && bots.length > 0 && (
          <Button onClick={() => setShowCreate(true)}>
            <Plus size={17} /> New bot
          </Button>
        )}
      </header>

      {bots && bots.length > 0 ? (
        <BotList
          bots={bots}
          action={(bot) => (
            <button
              type="button"
              onClick={() => handleDelete(bot._id, bot.name)}
              className="icon-button hover:text-rose-300"
              aria-label={`Delete ${bot.name}`}
              title="Delete bot"
            >
              <Trash2 size={16} />
            </button>
          )}
        />
      ) : (
        <div className="panel px-6 py-14 sm:px-12">
          <h2 className="text-2xl font-semibold text-surface-50">Create your first bot</h2>
          <p className="mt-2 mb-7 max-w-[52ch] text-surface-300">
            Give it a name, add a page or PDF for it to read, then paste one
            script tag into your website.
          </p>
          <Button size="lg" onClick={() => setShowCreate(true)}>
            <Plus size={18} /> Create a bot
          </Button>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create a bot"
      >
        <div className="space-y-4">
          <Input
            label="Name"
            placeholder="My Customer Support Bot"
            value={newBot.name}
            onChange={(e) => setNewBot({ ...newBot, name: e.target.value })}
          />
          <Input
            label="Description (optional)"
            placeholder="Handles FAQs for our product"
            value={newBot.description}
            onChange={(e) =>
              setNewBot({ ...newBot, description: e.target.value })
            }
          />
          <div className="space-y-1.5">
            <label htmlFor="bot-model" className="block text-sm font-medium text-surface-200">
              Answering model
            </label>
            <select
              id="bot-model"
              value={newBot.model}
              onChange={(e) =>
                setNewBot({
                  ...newBot,
                  model: e.target.value as 'anthropic' | 'openai' | 'gemini',
                })
              }
              className="field"
            >
              {/* Options come from the server, which reports the model ID it
                  will actually call and whether it has a key for it. An
                  unconfigured provider is shown but disabled — hiding it
                  entirely would leave someone wondering where Gemini went. */}
              {(providers ?? []).map((p) => (
                <option key={p.id} value={p.id} disabled={!p.configured}>
                  {p.label} ({p.model})
                  {p.configured ? '' : ' — not configured'}
                </option>
              ))}
            </select>
            {noProviders ? (
              <p className="text-sm text-orange-300">
                No answering model is configured on the server. Add an
                ANTHROPIC_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY.
              </p>
            ) : (
              <p className="text-sm text-surface-400">
                Controls how answers are written. Document search always uses
                the same engine, so you can change this any time without
                retraining.
              </p>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setShowCreate(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              isLoading={createBot.isPending}
              className="flex-1"
            >
              Create bot
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
