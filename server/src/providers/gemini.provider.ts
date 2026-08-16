import { GoogleGenerativeAI } from '@google/generative-ai';
import type {
  ChatProvider,
  GenerateResponseParams,
} from './ai-provider.interface.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error-handler.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('GeminiProvider');

/**
 * Answer generation via Google Gemini.
 *
 * Chat only. This provider used to generate embeddings too, zero-padding
 * Gemini's 768-dim vectors up to the 1536-dim pgvector column. That produced
 * vectors which were structurally valid but not comparable to OpenAI's, so
 * similarity search silently degraded — and switching a bot's provider after
 * ingestion corrupted retrieval with no error. Embeddings are now OpenAI-only
 * (see EmbeddingProvider), which removes that failure mode by construction.
 */
export class GeminiProvider implements ChatProvider {
  readonly name = 'gemini';
  private client: GoogleGenerativeAI;
  private model: string;

  constructor() {
    if (!env.GEMINI_API_KEY) {
      throw new AppError(
        'This bot is set to answer with Gemini, but GEMINI_API_KEY is not configured on the server.',
        503
      );
    }
    this.client = new GoogleGenerativeAI(env.GEMINI_API_KEY);
    this.model = env.GEMINI_MODEL;
  }

  async generateResponse(params: GenerateResponseParams): Promise<string> {
    const { systemPrompt, messages, context, maxTokens = 1024 } = params;

    const model = this.client.getGenerativeModel({
      model: this.model,
      // Gemini takes the system prompt as `systemInstruction`, a dedicated
      // field — not as a message in the history, and not as part of the first
      // user turn.
      systemInstruction: `${systemPrompt}\n\n--- CONTEXT ---\n${context}\n--- END CONTEXT ---\n\nUse the above context to answer questions. If the context doesn't contain relevant information, say you don't have enough information to answer.`,
    });

    // Gemini requires the history to begin on a user turn. The caller passes a
    // trailing window of conversation, which can easily start on an assistant
    // message, so trim any leading model turns.
    const firstUser = messages.findIndex((m) => m.role === 'user');
    const trimmed = firstUser === -1 ? [] : messages.slice(firstUser);

    if (trimmed.length === 0) {
      throw new AppError('Cannot generate a response from an empty message list', 400);
    }

    // Gemini names the assistant role 'model', not 'assistant'.
    const history = trimmed.slice(0, -1).map((m) => ({
      role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: m.content }],
    }));

    const lastMessage = trimmed[trimmed.length - 1];

    /**
     * Retry transient capacity failures.
     *
     * Gemini's free tier returns 503 "high demand" often — measured at roughly
     * 2 in 5 calls across several models. Without retrying, that is the share
     * of visitors on a customer's website who get an error instead of an
     * answer, which makes the product look broken rather than the API busy.
     *
     * Bounded tightly: a visitor is waiting on this request, so two quick
     * retries, not an exponential crawl. Only capacity errors are retried —
     * a retired model or a bad key will fail identically every time.
     */
    const MAX_ATTEMPTS = 3;
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const chat = model.startChat({
          history,
          generationConfig: {
            maxOutputTokens: maxTokens,
            temperature: 0.7,
          },
        });

        const result = await chat.sendMessage(lastMessage.content);

        // A response blocked by safety filters has no text and throws on
        // .text(), so check the finish reason before reading it.
        const candidate = result.response.candidates?.[0];
        if (candidate?.finishReason === 'SAFETY') {
          logger.warn('Response blocked by Gemini safety filters');
          return "I'm not able to help with that request.";
        }

        return result.response.text() || 'Sorry, I could not generate a response.';
      } catch (error) {
        lastError = error;

        if (!this.isTransient(error) || attempt === MAX_ATTEMPTS) {
          break;
        }

        const delayMs = 400 * attempt;
        logger.warn(
          `Gemini busy (attempt ${attempt}/${MAX_ATTEMPTS}), retrying in ${delayMs}ms`
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    throw this.toAppError(lastError);
  }

  /** Capacity and rate-limit failures are worth retrying; nothing else is. */
  private isTransient(error: unknown): boolean {
    const err = error as Error & { status?: number };
    if (err.status === 503 || err.status === 429) return true;
    return /high demand|overloaded|503|rate limit/i.test(err.message ?? '');
  }

  /**
   * Turns an SDK error into something a customer can act on.
   *
   * Without this the widget shows a generic failure and the dashboard owner
   * has no idea their model ID was retired or their key was revoked — the two
   * failures that actually happen in practice.
   */
  private toAppError(error: unknown): AppError {
    const err = error as Error & { status?: number };
    const message = err.message ?? '';

    // Google retires model IDs on a schedule; this is the most likely failure
    // and the least obvious from a generic error.
    if (err.status === 404 || /no longer available|not found/i.test(message)) {
      logger.error(`Gemini model "${this.model}" is unavailable: ${message}`);
      return new AppError(
        `The configured Gemini model "${this.model}" is not available. It may have been retired — set GEMINI_MODEL to a current one.`,
        502
      );
    }

    if (err.status === 401 || err.status === 403 || /API key/i.test(message)) {
      logger.error(`Gemini authentication failed: ${message}`);
      return new AppError(
        'Gemini rejected the configured API key.',
        502
      );
    }

    if (err.status === 429 || /quota|rate limit/i.test(message)) {
      logger.warn(`Gemini rate limited: ${message}`);
      return new AppError(
        'The Gemini API is rate limiting requests. Please try again shortly.',
        429
      );
    }

    // Still overloaded after the retries above.
    if (err.status === 503 || /high demand|overloaded/i.test(message)) {
      logger.warn(`Gemini overloaded after retries: ${message}`);
      return new AppError(
        'The Gemini API is busy. Please try again in a moment.',
        503
      );
    }

    logger.error(`Gemini request failed: ${message}`);
    return new AppError('The answering model could not be reached.', 502);
  }
}
