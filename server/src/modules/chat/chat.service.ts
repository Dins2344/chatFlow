import { ChatSession } from './session.model.js';
import { Message, IMessage } from './message.model.js';
import { Bot } from '../bots/bot.model.js';
import { EmbeddingService } from '../../services/embedding.service.js';
import { VectorStoreService } from '../../services/vector-store.service.js';
import {
  getChatProvider,
  getEmbeddingProvider,
} from '../../providers/provider.factory.js';
import { getRedisClient } from '../../config/redis.js';
import { UsageService } from '../usage/usage.service.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';
import type { ChatMessage } from '../../providers/ai-provider.interface.js';

const logger = createLogger('ChatService');
const vectorStore = new VectorStoreService();
const usageService = new UsageService();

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

    // Embeddings are always OpenAI; only the answering model follows bot.model.
    const embeddingService = new EmbeddingService(getEmbeddingProvider());
    const chatProvider = getChatProvider(bot.model);

    // 2. Get or create session
    let session;
    if (sessionId) {
      // Scoped by bot: the session ID comes from an anonymous caller, and an
      // unscoped lookup would pull another tenant's transcript into this prompt.
      session = await ChatSession.findOne({ _id: sessionId, botId });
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

    // 8. Try Redis cache for identical queries within the SAME session.
    // The session ID must be part of the key: without it, two different
    // visitors asking the same question inside the TTL receive a byte-identical
    // answer regardless of their own conversation history.
    const redis = getRedisClient();
    const cacheKey = `chat:${botId}:${session._id.toString()}:${userMessage
      .toLowerCase()
      .trim()}`;
    // The cache is an optimisation: a Redis outage must cost a cache miss, not
    // the visitor's answer.
    const cached = await redis.get(cacheKey).catch((error: Error) => {
      logger.warn(`Response cache read failed: ${error.message}`);
      return null;
    });

    let responseText: string;

    if (cached) {
      logger.debug('Cache hit!');
      responseText = cached;
    } else {
      // 9. Generate AI response
      logger.debug('Generating AI response...');
      responseText = await chatProvider.generateResponse({
        systemPrompt: bot.systemPrompt,
        messages: chatHistory,
        context: context || 'No relevant context found in the knowledge base.',
      });

      // Cache for 5 minutes
      await redis.setex(cacheKey, 300, responseText).catch((error: Error) => {
        logger.warn(`Response cache write failed: ${error.message}`);
      });

      // Meter only real generations. A cache hit costs us no LLM tokens, so
      // billing the customer for it would be charging for nothing. Recorded
      // after the call succeeds — a failed request is not billable either.
      await usageService.recordMessage(bot.userId.toString());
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
   * Scoped to the owning user — conversation transcripts contain end-user PII
   * and bot IDs are public (they appear in every embed snippet).
   */
  async getSessions(
    botId: string,
    userId: string
  ): Promise<
    Array<{
      session: typeof ChatSession.prototype;
      messageCount: number;
      lastMessage?: IMessage;
    }>
  > {
    // Verify bot belongs to user
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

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
   * Resolves session -> bot -> owner so one tenant cannot read another's transcripts.
   */
  async getSessionMessages(
    sessionId: string,
    userId: string
  ): Promise<IMessage[]> {
    const session = await ChatSession.findById(sessionId);
    if (!session) {
      throw new AppError('Session not found', 404);
    }

    const bot = await Bot.findOne({ _id: session.botId, userId });
    if (!bot) {
      throw new AppError('Session not found', 404);
    }

    return Message.find({ sessionId }).sort({ createdAt: 1 });
  }
}
