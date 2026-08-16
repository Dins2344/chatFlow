import OpenAI from 'openai';
import type {
  ChatProvider,
  EmbeddingProvider,
  GenerateResponseParams,
} from './ai-provider.interface.js';
import { env } from '../config/env.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('OpenAIProvider');

/**
 * OpenAI serves both roles.
 *
 * Its embedding half is the sole EmbeddingProvider in the system — every
 * vector in pgvector comes from `text-embedding-3-small` — while its chat half
 * is one selectable option among several.
 */
export class OpenAIProvider implements EmbeddingProvider, ChatProvider {
  readonly name = 'openai';
  private client: OpenAI;

  constructor() {
    if (!env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is required for OpenAI provider');
    }
    this.client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const response = await this.client.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });
    return response.data[0].embedding;
  }

  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    // OpenAI supports batch embedding
    const batchSize = 100;
    const allEmbeddings: number[][] = [];

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      logger.debug(`Processing embedding batch ${i / batchSize + 1}`);

      const response = await this.client.embeddings.create({
        model: 'text-embedding-3-small',
        input: batch,
      });

      const embeddings = response.data
        .sort((a, b) => a.index - b.index)
        .map((d) => d.embedding);

      allEmbeddings.push(...embeddings);
    }

    return allEmbeddings;
  }

  async generateResponse(params: GenerateResponseParams): Promise<string> {
    const { systemPrompt, messages, context, maxTokens = 1024 } = params;

    const systemMessage = `${systemPrompt}\n\n--- CONTEXT ---\n${context}\n--- END CONTEXT ---\n\nUse the above context to answer questions. If the context doesn't contain relevant information, say you don't have enough information to answer.`;

    const response = await this.client.chat.completions.create({
      model: env.OPENAI_MODEL,
      messages: [
        { role: 'system', content: systemMessage },
        ...messages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ],
      max_tokens: maxTokens,
      temperature: 0.7,
    });

    return response.choices[0]?.message?.content || 'Sorry, I could not generate a response.';
  }
}
