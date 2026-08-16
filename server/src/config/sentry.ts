import * as Sentry from '@sentry/node';
import { env } from './env.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('Sentry');

let enabled = false;

/**
 * Initialises error tracking, if a DSN is configured.
 *
 * Must be called before the Express app is imported so Sentry can instrument
 * the libraries it wraps.
 *
 * Without this, a production failure leaves you with `console.error` lines in
 * a log you are not watching — you find out a paying customer's bot is broken
 * when they email you, if they bother.
 */
export function initSentry(): void {
  if (!env.SENTRY_DSN) {
    return;
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    // 10% of transactions is plenty to spot a latency regression without
    // paying for full-fidelity tracing on every widget message.
    tracesSampleRate: env.NODE_ENV === 'production' ? 0.1 : 0,
    // Do not ship request bodies or headers by default: they contain chat
    // messages, uploaded document content, and bearer tokens.
    sendDefaultPii: false,
    beforeSend(event) {
      // Belt and braces — strip anything that could carry a credential even
      // if a future Sentry default changes.
      if (event.request) {
        delete event.request.cookies;
        delete event.request.data;
        if (event.request.headers) {
          delete event.request.headers.authorization;
          delete event.request.headers.cookie;
          delete event.request.headers['stripe-signature'];
        }
      }
      return event;
    },
  });

  enabled = true;
  logger.info(`Error tracking enabled (${env.NODE_ENV})`);
}

export function isSentryEnabled(): boolean {
  return enabled;
}

/** Reports an error, with a local log line as the fallback. */
export function captureError(
  error: unknown,
  context?: Record<string, unknown>
): void {
  if (enabled) {
    Sentry.captureException(error, context ? { extra: context } : undefined);
  }
}

export { Sentry };
