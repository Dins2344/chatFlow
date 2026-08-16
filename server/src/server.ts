// Sentry must initialise before anything else is imported so it can
// instrument the libraries it wraps.
import { initSentry, isSentryEnabled } from './config/sentry.js';
initSentry();

import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { getRedisClient } from './config/redis.js';
import { initPgVector } from './config/pgvector.js';
import { isEmailConfigured } from './services/email.service.js';
import { isObjectStorageConfigured } from './services/storage.service.js';
import { isBillingConfigured } from './modules/billing/billing.service.js';

/**
 * Warns about optional integrations that are missing.
 *
 * These do not stop the server: developing without a Stripe or Resend account
 * has to work. But in production their absence is a silent failure — password
 * resets that go nowhere, upgrade buttons that 503 — so the operator gets told
 * loudly at boot rather than discovering it from a support ticket.
 */
function reportOptionalIntegrations(): void {
  const missing: string[] = [];

  if (!isEmailConfigured()) {
    missing.push(
      'Email (RESEND_API_KEY, EMAIL_FROM) — password reset links will be written to this log instead of sent'
    );
  }
  if (!isBillingConfigured()) {
    missing.push(
      'Billing (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET) — upgrades are unavailable and every account stays on the free plan'
    );
  }
  if (!isSentryEnabled()) {
    missing.push(
      'Error tracking (SENTRY_DSN) — production failures will only appear in this log'
    );
  }
  if (!isObjectStorageConfigured()) {
    missing.push(
      'Object storage (STORAGE_DRIVER=s3) — uploads go to local disk, so this server CANNOT run on more than one instance and will lose files on container restart'
    );
  }

  if (missing.length === 0) return;

  const isProduction = env.NODE_ENV === 'production';
  const label = isProduction ? '❌ NOT CONFIGURED' : '⚠️  Not configured';

  console.warn(`\n${label}:`);
  for (const item of missing) {
    console.warn(`   • ${item}`);
  }
  if (isProduction) {
    console.warn(
      '   These are optional locally but expected in production.\n'
    );
  } else {
    console.warn('   Fine for local development.\n');
  }
}

async function bootstrap(): Promise<void> {
  console.log('🚀 Starting ChatFlow AI Server...\n');

  // Connect to databases
  await connectDatabase();
  getRedisClient();
  await initPgVector();

  reportOptionalIntegrations();

  // Start HTTP server
  app.listen(env.PORT, () => {
    console.log(`\n✅ Server running on http://localhost:${env.PORT}`);
    console.log(`   Environment: ${env.NODE_ENV}`);
    console.log(`   Health check: http://localhost:${env.PORT}/api/health\n`);
  });
}

bootstrap().catch((error) => {
  console.error('❌ Failed to start server:', error);
  process.exit(1);
});
