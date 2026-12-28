# Architecture

Why the system is shaped the way it is. For the rules that follow from this, see the `CLAUDE.md` files.

## What the product does

A customer signs up, creates a bot, uploads documents, and pastes a `<script>` tag onto their website. Visitors to that site get a chat widget that answers questions using only the customer's documents.

The value is grounding: a generic chatbot invents answers about your refund policy, and this one quotes it.

## The RAG pipeline

Two phases, and they use different models.

**Ingestion** (once per document, `modules/documents/ingestion.service.ts`):

```
upload → extract text (pdf-parse) → chunk (500 chars, 50 overlap)
       → embed each chunk (Gemini) → INSERT into pgvector
```

**Query** (every visitor message, `modules/chat/chat.service.ts`):

```
question → embed (Gemini) → cosine search pgvector, top 5
         → build context block → send to the answering model with history
         → persist both messages → return answer + sources
```

The retrieval half determines whether the right passage is found at all. The generation half only phrases what retrieval handed it. That asymmetry is why the answering model can be a cheap one and why the embedding model must never change casually.

## Why the provider interface is split

`EmbeddingProvider` and `ChatProvider` are separate contracts with separate factories. Three reasons:

**Anthropic offers no embeddings API.** Claude can write answers but cannot produce vectors. A single combined interface makes a Claude provider impossible to implement, which is what forced the split.

**Embedding models are not interchangeable, and failure is silent.** Two embedding models place the same sentence at different coordinates. Mix their output in one table and cosine similarity returns confident nonsense — no exception, no log line, just gradually worse answers that look like a prompt problem. The original code made this concrete: the Gemini provider zero-padded its 768-dim vectors up to the 1536-dim column so they would fit. Structurally valid, semantically meaningless, and switching a bot's provider after ingestion corrupted its retrieval permanently. (Today's `gemini-embedding-001` produces 1536 dimensions itself, with no padding.)

Making `getEmbeddingProvider()` argument-less removes the decision. There is one embedding model, so every row is comparable by construction.

**Chat models are safely interchangeable.** Changing who writes the answer alters cost and tone but invalidates no stored data. So `bot.model` selects only that.

Consequence: `GEMINI_API_KEY` is required even for an all-Claude deployment.

Embeddings came from OpenAI until December 2026. The move to Gemini was made to run without OpenAI credits, while the table was empty. The trade-offs are a free-tier limit of 100 texts a minute, which is why large documents are embedded in paced batches, and that Google uses free-tier content to improve its products.

## Why two databases

**MongoDB** holds the application domain — users, bots, documents, sessions, messages. Schemas evolve freely, which suits a product still finding its shape.

**PostgreSQL + pgvector** holds embeddings. Vector similarity search needs an index built for it (HNSW on cosine distance); doing this in Mongo would mean scanning every vector on every question.

**Redis** is not a store of record. It caches responses and counts rate-limit hits. Everything in it is reconstructible, so losing it costs latency and nothing else.

### The seam between them

The `embeddings` table stores Mongo ObjectIds as `VARCHAR(24)`:

```sql
CREATE TABLE embeddings (
  id           BIGSERIAL PRIMARY KEY,
  document_id  VARCHAR(24),   -- Mongo ObjectId, as a string
  bot_id       VARCHAR(24),   -- Mongo ObjectId, as a string
  chunk_index  INT,
  content      TEXT,
  embedding    VECTOR(1536),
  metadata     JSONB,
  created_at   TIMESTAMPTZ
);
```

These are soft references. Postgres does not know Mongo exists, cannot validate them, and will never cascade a delete. **Every Mongo delete must explicitly clean up Postgres and the disk.** `BotService.delete` is the reference implementation: verify ownership, then remove files, documents, vectors, messages, sessions, and finally the bot.

Skipping this leaves rows nothing will ever reclaim, and transcripts that survive a deletion request.

There is no migration tool. `initPgVector()` runs `CREATE TABLE IF NOT EXISTS` at boot, which handles a fresh database and nothing else. Changing that table on a running system is a hand-written migration.

## Trust boundaries

Three tiers, and the middle one is the one that surprises people:

| Surface | Trust | Guard |
|---|---|---|
| `/api/auth`, `/api/bots` | Authenticated, first-party | JWT + strict CORS allowlist |
| `/api/chat/:botId/message`, `/api/widget/*` | **Anonymous, any origin** | Rate limit + per-bot domain allowlist + quota |
| Static `/widget` bundle | Public | — |

**A bot ID is not a secret.** It is printed in the embed snippet on every customer's website. Anything that treats possession of a bot ID as authorization is a vulnerability. This is exactly how the original `getSessions` and `getSessionMessages` leaked: they queried by `botId` with no owner check, so any logged-in account could read any other customer's conversation transcripts by reading a bot ID out of a public page.

CORS cannot protect the widget endpoints, because the widget is *designed* to run on arbitrary customer domains — a fixed allowlist would reject every real installation. So those routes accept any origin and gate per-bot instead, via `verifyBotOrigin`. That check is not a hard security boundary either (Origin and Referer are forgeable by a non-browser client); it stops casual bot-ID reuse. The real cost ceiling is the rate limiter plus the account's monthly quota.

## Known weak points

Documented so they are decisions rather than surprises:

- **Ingestion is fire-and-forget in-process.** No queue. A restart mid-upload loses the job with only a `console.error`. A document reaching `pending` is not a promise it will reach `completed`.
- **Uploads go to local disk.** This makes the server stateful — it cannot scale horizontally and loses files on container restart on most PaaS. Blocks multi-instance deployment until it moves to object storage.
- **Retrieval has no relevance floor.** `topK = 5` with no similarity threshold, so the five nearest chunks are injected even when all five are irrelevant.
- **Response caching is per session.** Correct, but it means the cache hit rate is near zero in practice. It is nearly free to keep and could reasonably be removed.
