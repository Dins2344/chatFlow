import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBots, useCreateBot, useDeleteBot } from '../hooks/useBots';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';
import { Bot, Plus, Trash2, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';

export function BotsPage() {
  const { data: bots, isLoading } = useBots();
  const createBot = useCreateBot();
  const deleteBot = useDeleteBot();
  const [showCreate, setShowCreate] = useState(false);
  const [newBot, setNewBot] = useState<{
    name: string;
    description: string;
    model: 'openai' | 'gemini';
  }>({ name: '', description: '', model: 'openai' });

  const handleCreate = async () => {
    if (!newBot.name.trim()) {
      toast.error('Bot name is required');
      return;
    }
    try {
      await createBot.mutateAsync(newBot);
      toast.success('Bot created!');
      setShowCreate(false);
      setNewBot({ name: '', description: '', model: 'openai' });
    } catch {
      toast.error('Failed to create bot');
    }
  };

  const handleDelete = async (botId: string, botName: string) => {
    if (!confirm(`Delete "${botName}"? This action cannot be undone.`)) return;
    try {
      await deleteBot.mutateAsync(botId);
      toast.success('Bot deleted');
    } catch {
      toast.error('Failed to delete bot');
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-surface-100">My Bots</h1>
          <p className="text-surface-400 text-sm mt-1">
            Manage your AI chatbots
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus size={16} /> New Bot
        </Button>
      </div>

      {/* Bots grid */}
      {bots && bots.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {bots.map((bot, i) => (
            <motion.div
              key={bot._id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-xl p-5 group hover:border-primary-500/30 hover:glow-sm transition-all duration-300"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-primary-600/15 flex items-center justify-center text-primary-400 group-hover:scale-110 transition-transform">
                    <Bot size={22} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-surface-100">{bot.name}</h3>
                    <p className="text-xs text-surface-500 capitalize">{bot.model} model</p>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    handleDelete(bot._id, bot.name);
                  }}
                  className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-600/10 text-surface-500 hover:text-red-400 transition-all cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {bot.description && (
                <p className="text-sm text-surface-400 mb-4 line-clamp-2">
                  {bot.description}
                </p>
              )}
              <Link
                to={`/bots/${bot._id}`}
                className="flex items-center gap-1 text-sm text-primary-400 hover:text-primary-300 font-medium transition-colors"
              >
                Manage <ChevronRight size={14} />
              </Link>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="glass rounded-xl p-16 text-center">
          <div className="w-20 h-20 rounded-2xl bg-primary-600/10 flex items-center justify-center mx-auto mb-5">
            <Bot size={36} className="text-primary-400" />
          </div>
          <h3 className="text-xl font-semibold text-surface-200 mb-2">
            Create your first bot
          </h3>
          <p className="text-surface-400 mb-6 max-w-md mx-auto">
            Upload PDFs, train with your content, and deploy an AI chatbot
            anywhere with a simple embed code.
          </p>
          <Button size="lg" onClick={() => setShowCreate(true)}>
            <Plus size={18} /> Create Bot
          </Button>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create New Bot"
      >
        <div className="space-y-4">
          <Input
            label="Bot Name"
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
            <label className="block text-sm font-medium text-surface-300">
              AI Model
            </label>
            <select
              value={newBot.model}
              onChange={(e) =>
                setNewBot({ ...newBot, model: e.target.value as 'openai' | 'gemini' })
              }
              className="w-full px-4 py-2.5 rounded-lg text-sm bg-surface-900 border border-surface-700 text-surface-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              <option value="openai">OpenAI (GPT-4o-mini)</option>
              <option value="gemini">Google Gemini (2.0 Flash)</option>
            </select>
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
              Create Bot
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
