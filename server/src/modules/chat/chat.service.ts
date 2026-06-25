import { ChatSession } from './session.model.js';
import { Message, IMessage } from './message.model.js';
import { Bot } from '../bots/bot.model.js';
import { EmbeddingService } from '../../services/embedding.service.js';
import { VectorStoreService } from '../../services/vector-store.service.js';
import { getAIProvider } from '../../providers/provider.factory.js';
import { getRedisClient } from '../../config/redis.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';
import type { ChatMessage } from '../../providers/ai-provider.interface.js';

const logger = createLogger('ChatService');
const vectorStore = new VectorStoreService();

export class ChatService {
  /**
   * The core RAG chat flow:
   * 1. Embed the user question
   * 2. Vector search for relevant chunks
   * 3. Build prompt with context
   * 4. Generate AI response
   * 5. Store messages
   */
  async sendMessage(
    botId: string,
    userMessage: string,
    sessionId?: string
  ): Promise<{
    response: string;
    sessionId: string;
    sources: Array<{ content: string; similarity: number }>;
  }> {
    // 1. Get bot config
    const bot = await Bot.findById(botId);
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    const provider = getAIProvider(bot.model);
    const embeddingService = new EmbeddingService(provider);

    // 2. Get or create session
    let session;
    if (sessionId) {
      session = await ChatSession.findById(sessionId);
      if (!session) {
        session = await ChatSession.create({ botId });
      }
    } else {
      session = await ChatSession.create({ botId });
    }

    // 3. Store user message
    await Message.create({
      sessionId: session._id,
      role: 'user',
      content: userMessage,
    });

    // 4. Generate embedding for the question
    logger.debug('Generating query embedding...');
    const queryEmbedding = await embeddingService.embed(userMessage);

    // 5. Vector search for relevant chunks
    logger.debug('Searching for relevant context...');
    const searchResults = await vectorStore.searchSimilar(
      botId,
      queryEmbedding,
      5
    );

    // 6. Build context from retrieved chunks
    const context = searchResults
      .map(
        (r, i) =>
          `[Source ${i + 1} (relevance: ${(r.similarity * 100).toFixed(1)}%)]\n${r.content}`
      )
      .join('\n\n');

    // 7. Get conversation history (last 10 messages)
    const previousMessages = await Message.find({ sessionId: session._id })
      .sort({ createdAt: -1 })
      .limit(10);

    const chatHistory: ChatMessage[] = previousMessages
      .reverse()
      .map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));

    // 8. Try Redis cache for identical queries
    const redis = getRedisClient();
    const cacheKey = `chat:${botId}:${userMessage.toLowerCase().trim()}`;
    const cached = await redis.get(cacheKey);

    let responseText: string;

    if (cached) {
      logger.debug('Cache hit!');
      responseText = cached;
    } else {
      // 9. Generate AI response
      logger.debug('Generating AI response...');
      responseText = await provider.generateResponse({
        systemPrompt: bot.systemPrompt,
        messages: chatHistory,
        context: context || 'No relevant context found in the knowledge base.',
      });

      // Cache for 5 minutes
      await redis.setex(cacheKey, 300, responseText);
    }

    // 10. Store assistant message
    await Message.create({
      sessionId: session._id,
      role: 'assistant',
      content: responseText,
    });

    return {
      response: responseText,
      sessionId: session._id.toString(),
      sources: searchResults.map((r) => ({
        content: r.content.slice(0, 200),
        similarity: r.similarity,
      })),
    };
  }

  /**
   * Get all chat sessions for a bot (admin view).
   */
  async getSessions(botId: string): Promise<
    Array<{
      session: typeof ChatSession.prototype;
      messageCount: number;
      lastMessage?: IMessage;
    }>
  > {
    const sessions = await ChatSession.find({ botId }).sort({
      createdAt: -1,
    });

    const result = await Promise.all(
      sessions.map(async (session) => {
        const messageCount = await Message.countDocuments({
          sessionId: session._id,
        });
        const lastMessage = await Message.findOne({
          sessionId: session._id,
        }).sort({ createdAt: -1 });

        return {
          session,
          messageCount,
          lastMessage: lastMessage || undefined,
        };
      })
    );

    return result;
  }

  /**
   * Get messages for a specific session.
   */
  async getSessionMessages(sessionId: string): Promise<IMessage[]> {
    return Message.find({ sessionId }).sort({ createdAt: 1 });
  }
}
