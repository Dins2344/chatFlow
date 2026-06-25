import { GoogleGenerativeAI } from '@google/generative-ai';
import type {
  AIProvider,
  GenerateResponseParams,
} from './ai-provider.interface.js';
import { env } from '../config/env.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('GeminiProvider');

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini';
  private client: GoogleGenerativeAI;

  constructor() {
    if (!env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is required for Gemini provider');
    }
    this.client = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const model = this.client.getGenerativeModel({
      model: 'text-embedding-004',
    });

    const result = await model.embedContent(text);
    const embedding = result.embedding.values;

    // Pad or truncate to 1536 dimensions for consistency with pgvector schema
    return this.normalizeEmbedding(embedding, 1536);
  }

  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    const model = this.client.getGenerativeModel({
      model: 'text-embedding-004',
    });

    const embeddings: number[][] = [];

    // Gemini doesn't support batch embedding — process sequentially
    for (let i = 0; i < texts.length; i++) {
      logger.debug(`Generating embedding ${i + 1}/${texts.length}`);
      const result = await model.embedContent(texts[i]);
      embeddings.push(this.normalizeEmbedding(result.embedding.values, 1536));
    }

    return embeddings;
  }

  async generateResponse(params: GenerateResponseParams): Promise<string> {
    const { systemPrompt, messages, context, maxTokens = 1024 } = params;

    const model = this.client.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: `${systemPrompt}\n\n--- CONTEXT ---\n${context}\n--- END CONTEXT ---\n\nUse the above context to answer questions. If the context doesn't contain relevant information, say you don't have enough information to answer.`,
    });

    // Convert message history to Gemini format
    const history = messages.slice(0, -1).map((m) => ({
      role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: m.content }],
    }));

    const chat = model.startChat({
      history,
      generationConfig: {
        maxOutputTokens: maxTokens,
        temperature: 0.7,
      },
    });

    const lastMessage = messages[messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const response = result.response;

    return response.text() || 'Sorry, I could not generate a response.';
  }

  /**
   * Normalizes embedding to target dimensions by padding with zeros or truncating.
   */
  private normalizeEmbedding(
    embedding: number[],
    targetDim: number
  ): number[] {
    if (embedding.length === targetDim) return embedding;
    if (embedding.length > targetDim) return embedding.slice(0, targetDim);

    // Pad with zeros
    const padded = new Array(targetDim).fill(0);
    for (let i = 0; i < embedding.length; i++) {
      padded[i] = embedding[i];
    }
    return padded;
  }
}
