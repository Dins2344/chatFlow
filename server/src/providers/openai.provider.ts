import OpenAI from 'openai';
import type {
  ChatProvider,
  GenerateResponseParams,
} from './ai-provider.interface.js';
import { env } from '../config/env.js';

/** Answer generation via OpenAI. Chat only: embeddings come from Gemini. */
export class OpenAIProvider implements ChatProvider {
  readonly name = 'openai';
  private client: OpenAI;

  constructor() {
    if (!env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is required for OpenAI provider');
    }
    this.client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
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
