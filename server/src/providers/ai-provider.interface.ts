export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface GenerateResponseParams {
  systemPrompt: string;
  messages: ChatMessage[];
  context: string;
  maxTokens?: number;
}

/**
 * The dimensionality of every vector in the pgvector `embeddings` table.
 * Fixed by the column definition in config/pgvector.ts.
 */
export const EMBEDDING_DIMENSIONS = 1536;

/**
 * Turns text into vectors for storage in and retrieval from pgvector.
 *
 * There is deliberately only ONE implementation (Gemini) and it is not
 * user-selectable. Vectors from different embedding models are not comparable:
 * mixing them in a single table silently corrupts similarity search, with no
 * error — just steadily worse answers. Keeping this to one provider makes
 * "every row is a comparable 1536-dim Gemini vector" an invariant rather
 * than a hope.
 *
 * Anthropic offers no embeddings endpoint, which is why Claude implements
 * ChatProvider only.
 */
export interface EmbeddingProvider {
  readonly name: string;

  /**
   * Embed a question to search with.
   */
  generateEmbedding(text: string): Promise<number[]>;

  /**
   * Embed document passages to be searched. Questions and passages are embedded
   * differently, so the two methods are not interchangeable.
   */
  generateEmbeddings(texts: string[]): Promise<number[][]>;
}

/**
 * Generates the assistant's reply from retrieved context.
 *
 * This IS user-selectable per bot — swapping the answering model changes
 * answer quality and cost but never invalidates stored data, unlike swapping
 * the embedding model.
 */
export interface ChatProvider {
  readonly name: string;

  /**
   * Generate a chat response using the provided context and messages.
   */
  generateResponse(params: GenerateResponseParams): Promise<string>;
}

/** Identifiers accepted by `bot.model`. */
export type ChatProviderName = 'anthropic' | 'openai' | 'gemini';
