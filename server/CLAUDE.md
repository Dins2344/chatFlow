# server

Express + TypeScript API. Owns all business logic and all data access — the dashboard and widget are thin clients.

Read the root `CLAUDE.md` first; its architecture invariants are binding here.

## Three data stores, no foreign keys between them

| Store | Holds | Accessed via |
|---|---|---|
| MongoDB (Mongoose) | users, bots, documents, chat sessions, messages | models in `models/` and `modules/*/` |
| PostgreSQL + pgvector | chunk embeddings | `VectorStoreService` (raw SQL) |
| Redis | response cache, rate-limit counters | `getRedisClient()` |

The `embeddings` table stores Mongo ObjectIds as `VARCHAR(24)` strings in `bot_id` and `document_id`. These are soft references — Postgres has no idea Mongo exists and will not cascade anything. **Any delete in Mongo must explicitly clean up Postgres and disk.**

The pgvector schema is created imperatively at boot by `initPgVector()` (`CREATE TABLE IF NOT EXISTS`). There is no migration tool. Changing that table means writing the migration by hand and thinking about existing rows.

## Providers

Split in two deliberately (`providers/ai-provider.interface.ts`):

- **`EmbeddingProvider`** — Gemini only, not selectable, always 1536-dim. `getEmbeddingProvider()` takes no argument. Use `generateEmbedding` for questions and `generateEmbeddings` for passages; they are embedded differently. Large documents are sent in paced batches to stay under the free tier's limit, so ingestion can take minutes.
- **`ChatProvider`** — Anthropic (default), OpenAI, or Gemini, stored per bot in `bot.model`. `getChatProvider(name)`. Only Anthropic can be chosen today; the others are marked `comingSoon` in `CHAT_PROVIDER_INFO`. To release one, set that flag to `false`. Bots already on a coming-soon model must keep working.

Adding a chat provider means: implement `ChatProvider`, add a case to `getChatProvider`, extend the `ChatProviderName` union, the Mongoose enum in `bot.model.ts`, the zod enum in `bot.schema.ts`, and the dashboard's dropdown and type.

Provider APIs differ in ways that break naive ports — see the comments in `anthropic.provider.ts`. In particular the conversation history window can begin on an assistant turn, which Anthropic and Gemini both reject; both providers trim it.

## Adding a public (unauthenticated) route

Assume it will be found and abused — bot IDs are printed in the embed snippet on every customer site. Required:

1. `rateLimit({...})` with an `identify` that includes the bot ID, so one customer's traffic cannot throttle another's.
2. `verifyBotOrigin` if it is bot-scoped.
3. `enforceQuota`, if it can spend LLM or embedding tokens.
4. Permissive CORS (`publicWidgetCors` in `app.ts`) — never add the customer's domain to the strict allowlist.

## Serving the dashboard

`app.ts` serves `apps/dashboard/dist` when that build exists, with a fallback to `index.html` for React Router paths. Register new API routes above that block. Misses under `/api`, `/widget` and `/assets` must stay 404s, because answering them with HTML turns a clear error into a confusing parse failure. `tests/dashboard-hosting.test.ts` covers this.

## Tests

`pnpm --filter @chatflow/server test` — vitest + supertest against an in-memory MongoDB, so no Docker is required. `tests/global-setup.ts` boots one mongod for the whole run; a per-file instance is slow enough to blow the hook timeout.

Coverage is deliberately narrow: tenant isolation, plan limits, embeddings, and auth — the paths where a bug leaks customer data or costs money. `tests/tenant-isolation.test.ts` is the regression suite for the cross-tenant leak; **if it fails, stop and fix it before shipping.**

Redis and pgvector are not available in tests. That is intentional — it exercises the graceful-degradation paths.

## Gotchas

- **`express.json()` breaks webhook signature verification.** Stripe (and any HMAC-signed webhook) needs the raw body. Mount those routes with `express.raw({ type: 'application/json' })` *before* the global JSON parser in `app.ts`.
- **`req.ip` needs `trust proxy`.** Already set in `app.ts`. Without it every visitor behind the load balancer shares one rate-limit bucket. The nginx config must also forward `X-Forwarded-For`.
- **Ingestion is fire-and-forget** (`document.controller.ts`). A server restart mid-upload loses the job silently. Do not assume a document reaching `pending` will ever reach `completed` — that is what the retry endpoint exists for.
- **Uploads go through `getStorage()`, never `fs` directly.** With `STORAGE_DRIVER=local` the service is stateful and single-instance only; `s3` removes that limit.
- Relative imports need the `.js` extension. Omitting it compiles fine and fails at runtime.
