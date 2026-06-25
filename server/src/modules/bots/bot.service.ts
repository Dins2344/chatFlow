import { Bot, IBot } from './bot.model.js';
import { AppError } from '../../middleware/error-handler.js';
import type { CreateBotInput, UpdateBotInput } from './bot.schema.js';

export class BotService {
  async create(userId: string, input: CreateBotInput): Promise<IBot> {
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

  async delete(botId: string, userId: string): Promise<void> {
    const bot = await Bot.findOneAndDelete({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }
    // TODO: Clean up associated documents, embeddings, and chat sessions
  }
}
