import type {
  ChatProvider,
  ChatProviderName,
  EmbeddingProvider,
} from './ai-provider.interface.js';
import { AnthropicProvider } from './anthropic.provider.js';
import { OpenAIProvider } from './openai.provider.js';
import { GeminiProvider } from './gemini.provider.js';
import { GeminiEmbeddingProvider } from './gemini-embedding.provider.js';

import { env } from '../config/env.js';

const chatProviders = new Map<string, ChatProvider>();
let embeddingProvider: EmbeddingProvider | null = null;

/**
 * Whether a chat provider has the credentials it needs.
 *
 * Used to reject a bot configured for a provider the server cannot reach, at
 * CREATION time. Without this the failure surfaces on a visitor's first
 * message — on the customer's own website — which is the worst possible place
 * to discover a missing environment variable.
 */
export function isChatProviderConfigured(name: ChatProviderName): boolean {
  switch (name) {
    case 'anthropic':
      return Boolean(env.ANTHROPIC_API_KEY);
    case 'openai':
      return Boolean(env.OPENAI_API_KEY);
    case 'gemini':
      return Boolean(env.GEMINI_API_KEY);
    default:
      return false;
  }
}

/**
 * Human-readable labels and the model each provider will actually use.
 *
 * `comingSoon` models are shown but cannot be selected. Bots already using one
 * keep working, so `getChatProvider` deliberately ignores the flag.
 */
export const CHAT_PROVIDER_INFO: Record<
  ChatProviderName,
  { label: string; model: string; comingSoon: boolean }
> = {
  anthropic: { label: 'Claude', model: env.ANTHROPIC_MODEL, comingSoon: false },
  openai: { label: 'OpenAI', model: env.OPENAI_MODEL, comingSoon: true },
  gemini: { label: 'Google Gemini', model: env.GEMINI_MODEL, comingSoon: true },
};

/** The provider catalogue, for the dashboard's model picker. */
export function listChatProviders() {
  return (Object.keys(CHAT_PROVIDER_INFO) as ChatProviderName[]).map((id) => ({
    id,
    ...CHAT_PROVIDER_INFO[id],
    configured: isChatProviderConfigured(id),
  }));
}

/**
 * Returns the embedding provider. Always Gemini — there is no argument and no
 * per-bot choice.
 *
 * Every vector in the pgvector `embeddings` table must come from the same
 * model to be comparable. Making this selectable is how you get silently
 * degraded retrieval, so the decision is taken away from callers.
 */
export function getEmbeddingProvider(): EmbeddingProvider {
  if (!embeddingProvider) {
    embeddingProvider = new GeminiEmbeddingProvider();
  }
  return embeddingProvider;
}

/**
 * Returns the chat provider that generates a bot's answers.
 * Safe to vary per bot — unlike embeddings, changing this never invalidates
 * stored data.
 */
export function getChatProvider(providerName: ChatProviderName): ChatProvider {
  const cached = chatProviders.get(providerName);
  if (cached) {
    return cached;
  }

  let provider: ChatProvider;

  switch (providerName) {
    case 'anthropic':
      provider = new AnthropicProvider();
      break;
    case 'openai':
      provider = new OpenAIProvider();
      break;
    case 'gemini':
      provider = new GeminiProvider();
      break;
    default:
      throw new Error(`Unknown chat provider: ${providerName}`);
  }

  chatProviders.set(providerName, provider);
  return provider;
}
