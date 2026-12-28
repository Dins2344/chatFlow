import type { EmbeddingProvider } from '../providers/ai-provider.interface.js';

export class EmbeddingService {
  constructor(private provider: EmbeddingProvider) {}

  /**
   * Generate embedding for a single text.
   */
  async embed(text: string): Promise<number[]> {
    return this.provider.generateEmbedding(text);
  }

  /** Embed document passages. The provider owns pacing and retries. */
  async embedBatch(texts: string[]): Promise<number[][]> {
    return this.provider.generateEmbeddings(texts);
  }
}
