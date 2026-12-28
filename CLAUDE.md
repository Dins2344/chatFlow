# ChatFlow AI

RAG chatbot builder sold as a hosted SaaS. A customer uploads documents, we chunk and embed them into pgvector, and a `<script>` tag drops a chat widget onto their website that answers visitor questions grounded in those documents.

## Commands

```bash
docker compose up -d          # Mongo + Postgres/pgvector + Redis
pnpm dev                      # all packages via turbo
pnpm build                    # all packages
pnpm typecheck                # all packages
pnpm lint                     # all packages
pnpm --filter @chatflow/server test       # smoke tests (in-memory Mongo, no Docker needed)

pnpm --filter @chatflow/server dev        # one package at a time
pnpm --filter @chatflow/dashboard dev
pnpm --filter @chatflow/widget build      # widget must be BUILT to be served

docker compose --profile app up -d --build   # whole stack in containers
```

`docker compose up -d` starts the databases only; run `pnpm dev` alongside it for hot reload. The `app` profile additionally builds and runs the API and dashboard — use it to check the containers work, not for day-to-day development.

Docker builds take the **repository root** as context (`docker build -f server/Dockerfile .`) because this is a pnpm workspace and the build needs the root lockfile.

The server refuses to boot without `JWT_SECRET` (min 16 chars) and `GEMINI_API_KEY`. Copy `.env.example` to `.env` first.

## Layout

| Package | What it owns |
|---|---|
| `server/` | Express API, all business logic, all data access. Not under `apps/`. |
| `apps/dashboard/` | React 19 + Vite SPA where customers manage bots. Auth-gated. |
| `packages/widget/` | The embeddable chat widget. Builds to a single self-contained IIFE. |

Each package has its own `CLAUDE.md` with rules specific to it. Read that one too when working inside it.

## Architecture invariants

These are the rules that are easy to break and expensive to fix. See `docs/architecture.md` for the reasoning.

**1. Every query for a bot, document, session, or message must be scoped by `userId`.**
Bot IDs are public — they appear in the embed snippet on every customer's website — so a bot ID is not a secret and never authorizes anything. The pattern is `Bot.findOne({ _id: botId, userId })` before touching any child data; for a session, resolve session → bot → owner. On the public chat route there is no user, so scope by bot instead: `ChatSession.findOne({ _id: sessionId, botId })`. The session ID there comes from an anonymous caller, and an unscoped `findById` once let one bot's visitor pull another bot's transcript into their prompt (`tests/chat-message.test.ts`). Never `find({ botId })` on its own in an authenticated route. This rule exists because it was once broken in `chat.service.ts` and any logged-in user could read every other customer's conversation transcripts.

**2. Embeddings are Gemini-only (`gemini-embedding-001`) and always 1536 dimensions.**
`getEmbeddingProvider()` takes no argument by design. Vectors from different embedding models are not comparable, and mixing them in the `embeddings` table degrades retrieval silently — no error, just worse answers over time. Never add a second `EmbeddingProvider` implementation, and never write a vector into that table from anywhere but the ingestion pipeline. The bot's `model` field selects who *writes the answer*, never who embeds. Changing the embedding model means emptying the `embeddings` table and ingesting every document again.

**3. Anthropic has no embeddings API.**
Claude implements `ChatProvider` only. A `GEMINI_API_KEY` is required even for an all-Claude deployment. This is why the provider interface is split in two.

**4. Any endpoint the widget can reach must be rate-limited and quota-checked.**
`POST /api/chat/:botId/message` is unauthenticated — anonymous visitors use it — which makes it the one route that can burn the LLM budget without a login. It is guarded by `rateLimit`, `verifyBotOrigin`, and `enforceQuota` (the owner's monthly quota). Any new public route needs the same treatment.

**5. Deleting a parent must cascade to all three stores.**
Mongo holds documents/sessions/messages, Postgres holds embeddings, and the local disk holds uploads. There are no foreign keys between them, so nothing cascades on its own. Orphans are an unbounded storage cost and a GDPR deletion problem. See `BotService.delete` for the reference implementation.

**6. Money and plan state are server-side only.**
Never trust a plan, quota, or entitlement value sent by the client. Quota checks belong in middleware on the server, not in dashboard rendering logic. Plan limits live in one place — `server/src/config/plans.ts` — and everything that enforces or advertises a limit reads from there.

**7. Never touch the filesystem for uploads. Go through the storage driver.**
`getStorage()` in `server/src/services/storage.service.ts` abstracts local disk vs S3. A direct `fs.readFile` on an upload works locally and breaks the moment `STORAGE_DRIVER=s3` or a second instance starts. A document's `filePath` is an opaque storage key, not a path — except for `fileType: 'url'` sources, where it holds the page address and there are no stored bytes.

**8. Anything that talks to Redis must degrade gracefully AND fast.**
Rate limiting, usage counters, and the response cache all tolerate Redis being down. The client is configured with `enableOfflineQueue: false` so commands fail in milliseconds — with ioredis defaults a Redis outage added ~8 seconds to every rate-limited request, which is an outage in all but name. Don't reintroduce blocking Redis calls on a request path. Failing fast still means *rejecting*, so every call needs its own `.catch`: an outage should cost a cache miss, not the visitor's answer.

## Deployment

Production is one Render web service (`render.yaml`, setup in `deploy/RENDER.md`): Express serves the API, the widget and the built dashboard from one origin.

- **Merging to `main` deploys to production.** Work on a branch and open a pull request. Before merging, run `pnpm build`, `pnpm typecheck`, `pnpm lint` and the server tests.
- **Render's disk is wiped on every restart.** Production must stay on `STORAGE_DRIVER=s3` (Cloudflare R2).
- **`server/.env` may point at the hosted databases.** Check before running the server, a script or a delete locally. The test suite is safe; it uses in-memory Mongo.
- **`MONGODB_URI` must include a database name** (`...mongodb.net/chatflow`). Without one, Mongo silently uses `test` and existing accounts appear to be missing.
- **New environment variables go in `.env.example` and `render.yaml`**, with `sync: false` for secrets. Never put a real value in either: the repository is public.
- **Documents failing and bots not answering together usually means Gemini's quota.** Every question is embedded with Gemini first, so a used-up quota stops Claude bots too. The free tier allows 100 texts a minute for the whole project. Check for a 429 before debugging code.
- **Gemini's free tier uses submitted content to improve Google products.** That includes customers' documents and visitors' questions. Move to a paid key before taking real customers.

## Module conventions

Every feature under `server/src/modules/<name>/` follows the same four-file shape:

- `*.routes.ts` — wires middleware and delegates to the controller. No logic.
- `*.controller.ts` — reads `req`, calls the service, shapes the response. No database access, no business rules.
- `*.service.ts` — all business logic and data access. Where ownership checks live.
- `*.schema.ts` — zod schemas for request validation.
- `*.model.ts` — the Mongoose model, when the module owns one.

Follow it for new modules. Additional rules:

- Validate every request body with zod via the `validate` middleware. Do not hand-roll checks in controllers.
- Throw `AppError(message, statusCode)`, never a bare `Error`. The error handler keys off it, and a bare `Error` leaks as a 500 with an unhelpful message in production.
- Return "not found" (404), not "forbidden" (403), when a resource exists but belongs to someone else. 403 confirms the resource exists, which leaks information.
- Responses are `{ status: 'success', data: {...} }` or `{ status: 'error', message }`.

## Style

- TypeScript strict mode, ES modules. **Relative imports need the `.js` extension** even though the source is `.ts` — this is a NodeNext resolution requirement and omitting it fails at runtime, not at compile time.
- Comments explain *why*, not *what*. Match the density of surrounding code. A comment stating a constraint the code cannot express is valuable; a comment narrating the next line is noise.
- No `console.log` in new code — use `createLogger(context)` from `utils/logger.ts`.
