import type { AIProvider } from './ai-provider.interface.js';
import { OpenAIProvider } from './openai.provider.js';
import { GeminiProvider } from './gemini.provider.js';
import { env } from '../config/env.js';

const providers = new Map<string, AIProvider>();

/**
 * Factory function that returns the correct AI provider based on name.
 * Providers are cached (singleton per type).
 */
export function getAIProvider(providerName: 'openai' | 'gemini'): AIProvider {
  if (providers.has(providerName)) {
    return providers.get(providerName)!;
  }

  let provider: AIProvider;

  switch (providerName) {
    case 'openai':
      provider = new OpenAIProvider();
      break;
    case 'gemini':
      provider = new GeminiProvider();
      break;
    default:
      throw new Error(`Unknown AI provider: ${providerName}`);
  }

  providers.set(providerName, provider);
  return provider;
}

/**
 * Returns the default provider based on available API keys.
 */
export function getDefaultProvider(): AIProvider {
  if (env.OPENAI_API_KEY) {
    return getAIProvider('openai');
  }
  if (env.GEMINI_API_KEY) {
    return getAIProvider('gemini');
  }
  throw new Error('No AI provider API key configured. Set OPENAI_API_KEY or GEMINI_API_KEY.');
}
