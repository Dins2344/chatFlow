import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),

  // MongoDB
  MONGODB_URI: z.string().default('mongodb://localhost:27017/chatflow'),

  // PostgreSQL (pgvector)
  PG_CONNECTION_STRING: z.string().default('postgresql://chatflow:chatflow_secret@localhost:5432/chatflow_vectors'),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // JWT
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // AI Providers
  //
  // OPENAI_API_KEY is REQUIRED, not optional: OpenAI is the only embedding
  // provider, so without it documents cannot be ingested and questions cannot
  // be matched against them — the whole RAG pipeline is dead. Failing at boot
  // is much better than failing halfway through a customer's first upload.
  OPENAI_API_KEY: z.string().min(1, 'OPENAI_API_KEY is required — it powers embeddings for every bot, regardless of the chosen answering model'),

  // Answering models. Optional — each is only needed if a bot selects it.
  // Note: an ANTHROPIC_API_KEY is separate from a Claude.ai subscription.
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default('claude-haiku-4-5'),

  GEMINI_API_KEY: z.string().optional(),
  /**
   * Pinned to a specific version rather than the `-latest` alias, on evidence.
   *
   * Two competing failure modes were measured here:
   *
   *  1. Retirement. Google retires model IDs aggressively and a retired ID
   *     404s at REQUEST time, not at boot — it surfaces as broken customer
   *     chats. `gemini-2.0-flash` and `gemini-2.5-flash` were both already
   *     dead when tested (2.5 is "no longer available to new users" while
   *     still being listed by the models endpoint).
   *  2. Saturation. `gemini-flash-latest` is popular and correspondingly
   *     overloaded: it returned 503 on 2 of 5 calls and once failed three
   *     consecutive retries, while `gemini-3.6-flash` returned 5 of 5.
   *
   * Saturation is the worse of the two: it fails intermittently on real
   * visitor traffic, whereas a retirement fails loudly and permanently with an
   * error message naming this variable and telling you to change it.
   *
   * So: pin, and re-pin when it retires. List what your key can reach with
   *   curl "https://generativelanguage.googleapis.com/v1beta/models?key=$GEMINI_API_KEY"
   * but verify before trusting it — that list includes models new keys cannot
   * actually use.
   */
  GEMINI_MODEL: z.string().default('gemini-3.6-flash'),

  OPENAI_MODEL: z.string().default('gpt-4o-mini'),

  // CORS
  DASHBOARD_URL: z.string().default('http://localhost:5173'),
  WIDGET_URL: z.string().default('http://localhost:5174'),

  // Where Stripe sends the customer back after checkout / portal.
  APP_URL: z.string().default('http://localhost:5173'),

  // ── Stripe ────────────────────────────────
  // Optional so the app still runs locally without billing configured. When
  // these are absent the billing routes return a clear 503 rather than
  // crashing at boot — see modules/billing/billing.service.ts.
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_STARTER: z.string().optional(),
  STRIPE_PRICE_PRO: z.string().optional(),

  // ── Email (Resend) ────────────────────────
  // Optional so local development works without an email provider. When unset,
  // password reset links are written to the server log instead of sent — fine
  // for development, silently broken in production, so server.ts warns at boot.
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),

  // ── File storage ──────────────────────────
  // 'local' writes to server/uploads/ and makes this service stateful — it
  // cannot run on more than one instance and loses files when the container
  // restarts. Use 's3' (any S3-compatible endpoint, incl. Cloudflare R2) for
  // any deployment that scales or runs on ephemeral disks.
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // ── Error tracking ────────────────────────
  SENTRY_DSN: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
