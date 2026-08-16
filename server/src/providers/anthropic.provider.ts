import Anthropic from '@anthropic-ai/sdk';
import type {
  ChatProvider,
  GenerateResponseParams,
} from './ai-provider.interface.js';
import { env } from '../config/env.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('AnthropicProvider');

/**
 * Claude Haiku 4.5 — $1/$5 per million input/output tokens.
 *
 * Deliberately the small model: retrieval has already done the hard work of
 * finding the right passages, so the model is mostly phrasing an answer from
 * supplied context. At a $29/mo price point the cost difference matters more
 * than the capability difference. `claude-sonnet-5` is the upgrade path if a
 * higher tier ever wants "better answers" as a selling point.
 */
const DEFAULT_MODEL = 'claude-haiku-4-5';

/**
 * Answer generation via the Anthropic API.
 *
 * Implements ChatProvider ONLY — Anthropic has no embeddings endpoint, so
 * embeddings always come from OpenAI regardless of which bot model is chosen.
 *
 * Note: a Claude.ai Pro/Max subscription does not authenticate this. The
 * Anthropic API is billed separately and needs its own ANTHROPIC_API_KEY.
 */
export class AnthropicProvider implements ChatProvider {
  readonly name = 'anthropic';
  private client: Anthropic;
  private model: string;

  constructor() {
    if (!env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is required for Anthropic provider');
    }
    this.client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    this.model = env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  }

  async generateResponse(params: GenerateResponseParams): Promise<string> {
    const { systemPrompt, messages, context, maxTokens = 1024 } = params;

    // Difference 1 vs the OpenAI provider: the system prompt is a top-level
    // parameter, not a message with role 'system'. Putting it in `messages`
    // would be rejected.
    const system = `${systemPrompt}\n\n--- CONTEXT ---\n${context}\n--- END CONTEXT ---\n\nUse the above context to answer questions. If the context doesn't contain relevant information, say you don't have enough information to answer.`;

    // Difference 2: the conversation must begin with a user turn. The caller
    // passes a trailing window of history, which can easily start on an
    // assistant message — that is a 400, so trim any leading assistant turns.
    const trimmed = this.dropLeadingAssistantTurns(messages);

    if (trimmed.length === 0) {
      // Nothing left to send. Shouldn't happen (the current user message is
      // always appended before this call) but a request with an empty
      // messages array is also a 400, so fail loudly rather than at the API.
      throw new Error('Cannot generate a response from an empty message list');
    }

    // No `thinking` and no `effort` parameter: extended reasoning adds latency
    // and cost with no benefit for grounded Q&A over retrieved passages, and
    // `effort` is rejected on Haiku 4.5 anyway.
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: maxTokens,
      system,
      messages: trimmed.map((m) => ({
        role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        content: m.content,
      })),
    });

    if (response.stop_reason === 'refusal') {
      logger.warn('Response was declined by safety classifiers');
      return "I'm not able to help with that request.";
    }

    // Difference 3: `content` is an array of typed blocks, not a string.
    // Indexing content[0].text blindly breaks whenever the first block is
    // not a text block.
    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();

    if (!text) {
      logger.warn(`No text block in response (stop_reason: ${response.stop_reason})`);
      return 'Sorry, I could not generate a response.';
    }

    return text;
  }

  /**
   * Removes assistant messages from the front of the window so the history
   * always opens on a user turn, as the Messages API requires.
   * Returns an empty array when there is no user turn at all.
   */
  private dropLeadingAssistantTurns(
    messages: GenerateResponseParams['messages']
  ): GenerateResponseParams['messages'] {
    const firstUser = messages.findIndex((m) => m.role === 'user');
    return firstUser === -1 ? [] : messages.slice(firstUser);
  }
}
