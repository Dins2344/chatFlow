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

export interface AIProvider {
  readonly name: string;

  /**
   * Generate an embedding vector for a single text input.
   */
  generateEmbedding(text: string): Promise<number[]>;

  /**
   * Generate embedding vectors for multiple text inputs (batch).
   */
  generateEmbeddings(texts: string[]): Promise<number[][]>;

  /**
   * Generate a chat response using the provided context and messages.
   */
  generateResponse(params: GenerateResponseParams): Promise<string>;
}
