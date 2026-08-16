import type { EmbeddingProvider } from '../providers/ai-provider.interface.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('EmbeddingService');

export class EmbeddingService {
  constructor(private provider: EmbeddingProvider) {}

  /**
   * Generate embedding for a single text.
   */
  async embed(text: string): Promise<number[]> {
    return this.provider.generateEmbedding(text);
  }

  /**
   * Generate embeddings for multiple texts with retry logic.
   */
  async embedBatch(texts: string[], maxRetries: number = 3): Promise<number[][]> {
    let attempt = 0;

    while (attempt < maxRetries) {
      try {
        return await this.provider.generateEmbeddings(texts);
      } catch (error) {
        attempt++;
        if (attempt >= maxRetries) {
          logger.error(`Embedding batch failed after ${maxRetries} retries`, error);
          throw error;
        }
        const delay = Math.pow(2, attempt) * 1000;
        logger.warn(`Embedding batch attempt ${attempt} failed, retrying in ${delay}ms`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw new Error('Embedding generation failed');
  }
}
