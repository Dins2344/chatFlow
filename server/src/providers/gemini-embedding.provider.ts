import { EMBEDDING_DIMENSIONS, type EmbeddingProvider } from './ai-provider.interface.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error-handler.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('GeminiEmbedding');

/**
 * A constant, not an env var: changing it makes every stored vector
 * incomparable, so it needs the `embeddings` table cleared and every document
 * ingested again.
 */
const MODEL = 'models/gemini-embedding-001';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/${MODEL}:batchEmbedContents`;

/**
 * Gemini's free tier allows 100 texts a minute for the whole project, and
 * every text in a batch counts. 40 every 30 seconds leaves room for visitors'
 * questions while a large document loads.
 *
 * ponytail: paced per document, so simultaneous uploads can still reach the
 * limit; the 429 wait below absorbs that. Use a shared queue if it gets common.
 */
const BATCH_SIZE = 40;
const BATCH_GAP_MS = 30_000;
const MAX_ATTEMPTS = 5;

type TaskType = 'RETRIEVAL_QUERY' | 'RETRIEVAL_DOCUMENT';

interface GeminiError {
  message?: string;
  details?: Array<{ violations?: Array<{ quotaId?: string }>; retryDelay?: string }>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The only EmbeddingProvider. Calls the REST API directly because the
 * installed Google SDK has no option for the output size.
 *
 * Gemini does not normalise vectors at this size. That is fine here: pgvector
 * compares them by cosine distance, which ignores length.
 */
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly name = 'gemini';

  /** For a question. A visitor is waiting, so this never waits out a limit. */
  async generateEmbedding(text: string): Promise<number[]> {
    const [vector] = await this.request([text], 'RETRIEVAL_QUERY', 1);
    return vector;
  }

  /** For document passages. Runs in the background, so it can take minutes. */
  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    const vectors: number[][] = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      if (i > 0) await sleep(BATCH_GAP_MS);
      const batch = texts.slice(i, i + BATCH_SIZE);
      vectors.push(...(await this.request(batch, 'RETRIEVAL_DOCUMENT', MAX_ATTEMPTS)));
    }

    return vectors;
  }

  private async request(
    texts: string[],
    taskType: TaskType,
    maxAttempts: number
  ): Promise<number[][]> {
    for (let attempt = 1; ; attempt++) {
      const last = attempt >= maxAttempts;
      let response: Response;

      try {
        response = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            requests: texts.map((text) => ({
              model: MODEL,
              content: { parts: [{ text }] },
              taskType,
              outputDimensionality: EMBEDDING_DIMENSIONS,
            })),
          }),
          signal: AbortSignal.timeout(30_000),
        });
      } catch (error) {
        logger.warn(`Embedding request failed: ${(error as Error).message}`);
        if (last) throw new AppError('Could not reach Gemini to search the content.', 502);
        await sleep(2000 * attempt);
        continue;
      }

      if (response.ok) {
        const body = (await response.json()) as { embeddings?: Array<{ values: number[] }> };
        return this.validate(body.embeddings?.map((e) => e.values) ?? [], texts.length);
      }

      const body = (await response.json().catch(() => ({}))) as { error?: GeminiError };
      const error = body.error ?? {};
      const retryable = response.status === 429 || response.status >= 500;
      const daily = error.details?.some((d) =>
        d.violations?.some((v) => v.quotaId?.includes('PerDay'))
      );

      if (last || daily || !retryable) throw this.toAppError(response.status, error, daily);

      const asked = parseFloat(error.details?.find((d) => d.retryDelay)?.retryDelay ?? '');
      // One extra second: retrying exactly on the boundary can be refused again.
      const delayMs = asked ? (asked + 1) * 1000 : 2000 * attempt;
      logger.warn(`Embedding got ${response.status}, retrying in ${Math.round(delayMs / 1000)}s`);
      await sleep(delayMs);
    }
  }

  /** A short or misaligned response would silently corrupt retrieval. */
  private validate(vectors: number[][], expected: number): number[][] {
    if (
      vectors.length !== expected ||
      vectors.some((v) => v?.length !== EMBEDDING_DIMENSIONS)
    ) {
      throw new AppError('Gemini returned embeddings in an unexpected shape.', 502);
    }
    return vectors;
  }

  /** The owner sees this text on a failed source, so it says what to do. */
  private toAppError(status: number, error: GeminiError, daily?: boolean): AppError {
    logger.error(`Gemini embedding failed (${status}): ${error.message}`);
    if (daily) {
      return new AppError("Gemini's daily limit has been reached. Try again tomorrow.", 429);
    }
    if (status === 429) {
      return new AppError("Gemini's rate limit was reached. Try again in a minute.", 429);
    }
    if (status === 401 || status === 403 || /API key/i.test(error.message ?? '')) {
      return new AppError('Gemini rejected the configured API key.', 502);
    }
    return new AppError('Gemini could not process this content. Try again later.', 502);
  }
}
