import { Bot, IBot } from './bot.model.js';
import { DocumentModel } from '../documents/document.model.js';
import { ChatSession } from '../chat/session.model.js';
import { Message } from '../chat/message.model.js';
import { VectorStoreService } from '../../services/vector-store.service.js';
import { getStorage } from '../../services/storage.service.js';
import { User } from '../../models/user.model.js';
import { getPlan } from '../../config/plans.js';
import {
  isChatProviderConfigured,
  listChatProviders,
  CHAT_PROVIDER_INFO,
} from '../../providers/provider.factory.js';
import type { ChatProviderName } from '../../providers/ai-provider.interface.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';
import type { CreateBotInput, UpdateBotInput } from './bot.schema.js';

const logger = createLogger('BotService');
const vectorStore = new VectorStoreService();

export class BotService {
  /**
   * Rejects an answering model that is not released yet, or that the server has
   * no credentials for.
   *
   * Checked at create and update time so the owner sees it immediately in the
   * dashboard, rather than a visitor hitting a broken bot on their website.
   */
  private assertProviderAvailable(model?: ChatProviderName): void {
    if (!model) return;
    const { label, comingSoon } = CHAT_PROVIDER_INFO[model];
    if (!comingSoon && isChatProviderConfigured(model)) return;

    const problem = comingSoon ? 'is coming soon' : 'is not configured on this server';
    const available = listChatProviders()
      .filter((p) => p.configured && !p.comingSoon)
      .map((p) => p.label);

    throw new AppError(
      available.length > 0
        ? `${label} ${problem}. Available: ${available.join(', ')}.`
        : `${label} ${problem}, and no answering model is currently available.`,
      400
    );
  }

  async create(userId: string, input: CreateBotInput): Promise<IBot> {
    this.assertProviderAvailable(input.model);

    // Enforce the plan's bot allowance. Checked server-side because the
    // dashboard's copy of the limit is display only — anyone can call the API
    // directly.
    const user = await User.findById(userId).select('plan');
    const plan = getPlan(user?.plan);
    const existing = await Bot.countDocuments({ userId });

    if (existing >= plan.maxBots) {
      throw new AppError(
        `Your ${plan.name} plan includes ${plan.maxBots} bot${plan.maxBots === 1 ? '' : 's'}. Upgrade to create more.`,
        402
      );
    }

    const bot = await Bot.create({
      ...input,
      userId,
    });
    return bot;
  }

  async findAllByUser(userId: string): Promise<IBot[]> {
    return Bot.find({ userId }).sort({ createdAt: -1 });
  }

  async findById(botId: string, userId: string): Promise<IBot> {
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }
    return bot;
  }

  async findByIdPublic(botId: string): Promise<IBot> {
    const bot = await Bot.findById(botId);
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }
    return bot;
  }

  async update(botId: string, userId: string, input: UpdateBotInput): Promise<IBot> {
    this.assertProviderAvailable(input.model);

    // Removing the badge is a paid perk. Rejecting the write with a clear
    // message beats silently ignoring it — the user would otherwise toggle it
    // off, see it save, and wonder why the badge is still on their site.
    // (The public config endpoint also forces it on at read time, which is
    // what handles downgrades.)
    if (input.widgetConfig?.showBranding === false) {
      const user = await User.findById(userId).select('plan');
      const plan = getPlan(user?.plan);
      if (!plan.canRemoveBranding) {
        throw new AppError(
          'Removing the ChatFlow badge is available on the Starter plan and above.',
          402
        );
      }
    }

    const bot = await Bot.findOneAndUpdate(
      { _id: botId, userId },
      { $set: input },
      { new: true, runValidators: true }
    );
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }
    return bot;
  }

  /**
   * Deletes a bot and everything that hangs off it.
   *
   * Ownership is verified BEFORE any destructive work, so a request for someone
   * else's bot cannot delete their data. Child data is then removed across all
   * three stores: Mongo (documents, sessions, messages), Postgres/pgvector
   * (embeddings), and the local disk (uploaded files).
   *
   * Cascading is not optional housekeeping — orphaned rows are an unbounded
   * storage cost, and orphaned transcripts are a data-deletion (GDPR) problem
   * the moment there are EU customers.
   */
  async delete(botId: string, userId: string): Promise<void> {
    // Verify ownership first — do not destroy anything we do not own.
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    // 1. Stored file objects, and their document records. URL sources have no
    // stored bytes — their filePath is a page address, not a storage key.
    const documents = await DocumentModel.find({ botId });
    const storage = getStorage();
    for (const doc of documents) {
      if (doc.fileType === 'url' || !doc.filePath) continue;
      try {
        await storage.delete(doc.filePath);
      } catch (error) {
        // A storage failure must not abort the rest of the cascade — the
        // Mongo and pgvector cleanup below matters far more.
        logger.warn(
          `Could not delete stored object ${doc.filePath}: ${(error as Error).message}`
        );
      }
    }
    await DocumentModel.deleteMany({ botId });

    // 2. Vectors in Postgres. Cross-store reference, no FK to cascade for us.
    await vectorStore.deleteByBot(botId);

    // 3. Conversations. Messages reference sessions, so collect the session
    // IDs before deleting the sessions themselves.
    const sessions = await ChatSession.find({ botId }).select('_id');
    if (sessions.length > 0) {
      await Message.deleteMany({
        sessionId: { $in: sessions.map((s) => s._id) },
      });
      await ChatSession.deleteMany({ botId });
    }

    // 4. Finally the bot itself.
    await Bot.findByIdAndDelete(botId);

    logger.info(
      `Deleted bot ${botId} with ${documents.length} document(s) and ${sessions.length} session(s)`
    );
  }
}
