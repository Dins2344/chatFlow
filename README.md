# ChatFlow AI

ChatFlow lets a business add a chatbot to its website that answers from its own content. A customer adds web pages or documents, ChatFlow indexes them, and a single `<script>` tag puts a chat widget on their site. Answers are based on passages retrieved from those sources.

**Live deployment:** https://chatflow-dctech.onrender.com

![ChatFlow landing page: an example answer linked to the source passage it came from](docs/images/landing.png)

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Technology](#technology)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Embedding the widget](#embedding-the-widget)
- [Plans and limits](#plans-and-limits)
- [API reference](#api-reference)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [License](#license)

## Features

**Chatbots**

- Add sources from a web page URL or by uploading PDF, TXT or MD files (up to 20 MB each)
- Try a bot in the dashboard and see the passages it was given for each reply
- Answers written by Claude Haiku, with OpenAI and Gemini models coming soon
- Customise the widget's colour, title, welcome message, position and the bot's instructions, with a live preview
- Read visitor conversations for each bot

**Accounts and billing**

- Email and password accounts with password reset
- Three plans through Stripe Checkout and the Stripe Customer Portal
- Monthly message limits enforced on the server
- Removable "Powered by ChatFlow" badge on paid plans

**Security and operations**

- Every authenticated query is scoped to the account that owns the data
- Rate limiting, a monthly quota and an optional per-bot domain allowlist on the public chat endpoint
- Protection against server-side request forgery when fetching customer URLs
- File storage on local disk or any S3-compatible service
- Optional error tracking with Sentry

## Architecture

```mermaid
flowchart TD
    V["Visitor on a customer's website (widget)"] -->|Public, any origin| API
    C["Customer (dashboard)"] -->|Authenticated| API
    API["Express API"] --> M[("MongoDB: accounts, bots, conversations")]
    API --> P[("PostgreSQL + pgvector: embeddings")]
    API --> R[("Redis: cache, rate limits, usage")]
    API --> S[("Local disk or S3: uploaded files")]
    API -->|Embeddings| G["Gemini"]
    API -->|Answers| L["Claude"]
```

1. **Adding a source:** text is extracted, split into chunks of about 500 characters, embedded, and stored in pgvector.
2. **Answering a question:** the question is embedded, the five closest passages are retrieved, and Claude writes an answer from them.

There are no foreign keys between the data stores, so deletes are cascaded in application code. [docs/architecture.md](docs/architecture.md) explains the design decisions.

### A Gemini key is always required

Gemini creates the embeddings for every bot, whichever model writes the answers. Anthropic has no embeddings API, and vectors from different embedding models cannot be compared: mixing them makes answers worse without raising an error. If the Gemini quota runs out, adding sources and answering questions both stop working for every bot.

## Technology

| Area | Technology |
|---|---|
| Dashboard | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, Zustand |
| Widget | React, built as one self-contained script (about 65 kB gzipped) |
| API | Node.js, Express, TypeScript, Zod |
| Data | MongoDB (Mongoose), PostgreSQL with pgvector, Redis |
| Embeddings | Gemini `gemini-embedding-001` (1536 dimensions) |
| Answering models | Claude Haiku 4.5. OpenAI and Gemini are coming soon. |
| Services | Stripe (billing), Resend (email), Sentry (errors), all optional |
| Tooling | pnpm workspaces, Turborepo, Oxlint, Vitest |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 22.12 or later (Render uses 24.13.1)
- [pnpm](https://pnpm.io/) 9
- [Docker](https://www.docker.com/), for the local databases
- A [Gemini API key](https://aistudio.google.com/apikey) and an [Anthropic API key](https://console.anthropic.com)

### Installation

```bash
git clone https://github.com/Dins2344/chatFlow.git
cd chatFlow
pnpm install
docker compose up -d              # MongoDB, PostgreSQL with pgvector, Redis
cp .env.example server/.env
```

In `server/.env`:

1. Set `JWT_SECRET` to at least 16 characters. To generate one:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

2. Set `GEMINI_API_KEY`.
3. Set `ANTHROPIC_API_KEY`. Claude writes the answers for new bots.
4. Clear the placeholder values of any models and services you are not using, such as Stripe and Resend. Otherwise the server treats them as configured.

Build the widget once, then start everything:

```bash
pnpm --filter @chatflow/widget build
pnpm dev
```

| Service | Address |
|---|---|
| Dashboard | http://localhost:5173 |
| API | http://localhost:4000 |
| Health check | http://localhost:4000/api/health |

Rebuild the widget after changing it; the API serves the built file.

### Common commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Run all packages with hot reload |
| `pnpm build` | Build all packages |
| `pnpm typecheck` | Type-check all packages |
| `pnpm lint` | Lint all packages |
| `pnpm --filter @chatflow/server test` | Run the server tests |

### Running everything in containers

This setup reads `.env` from the repository root instead of `server/.env`:

```bash
cp server/.env .env
docker compose --profile app up -d --build
```

The dashboard runs on port 8080 and the API on port 4000. Use this to check the images; `pnpm dev` is faster for development.

## Configuration

[.env.example](.env.example) lists every variable with notes. Never commit a real `.env` file.

**Required**

| Variable | Description |
|---|---|
| `JWT_SECRET` | Signing secret, at least 16 characters. The server will not start without it. |
| `GEMINI_API_KEY` | Embeddings for every bot. The server will not start without it. |
| `MONGODB_URI` | Defaults to the local container. Include a database name, or MongoDB uses `test`. |
| `PG_CONNECTION_STRING` | Defaults to the local container. |
| `REDIS_URL` | Defaults to the local container. |

**Answering models**

New bots can only use Claude for now. The other keys serve bots created earlier with those models.

| Variable | Default |
|---|---|
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | `claude-haiku-4-5` |
| `GEMINI_MODEL` | `gemini-3.6-flash` |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | `gpt-4o-mini` |

An Anthropic API key is billed separately from a Claude Pro or Max subscription.

**Addresses**

| Variable | Description |
|---|---|
| `DASHBOARD_URL`, `WIDGET_URL` | Origins allowed to call the authenticated API |
| `APP_URL` | Base address for password reset links and Stripe redirects |

**Optional services**

| Variable | When not set |
|---|---|
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PRO` | Billing is unavailable and every account stays on the Free plan |
| `RESEND_API_KEY`, `EMAIL_FROM` | Password reset links are written to the server log instead of emailed |
| `STORAGE_DRIVER=s3` and `S3_*` | Files are stored on local disk, which limits the app to one server |
| `SENTRY_DSN` | Errors appear only in the server log |

## Embedding the widget

Copy the snippet from the bot's **Install** tab, where the bot ID and addresses are already filled in, and paste it before the closing `</body>` tag:

```html
<script
  src="https://your-chatflow-host/widget/chatflow-widget.iife.js"
  data-bot-id="YOUR_BOT_ID"
  data-api-url="https://your-chatflow-host"
  defer>
</script>
```

The widget has no external dependencies, contacts only the configured API address, and prefixes its CSS classes to avoid clashing with the host page.

Bot IDs are public by design, because they appear in this snippet.

## Plans and limits

| | Free | Starter | Pro |
|---|---|---|---|
| Price per month | $0 | $29 | $79 |
| Bots | 1 | 2 | 10 |
| Messages per month | 100 | 2,000 | 10,000 |
| Sources per bot | 3 | 25 | 200 |
| Remove ChatFlow badge | No | Yes | Yes |

Limits are defined in [server/src/config/plans.ts](server/src/config/plans.ts). Stripe determines the amount actually charged.

## API reference

Authenticated endpoints expect an `Authorization: Bearer <token>` header. Responses have the form `{ "status": "success", "data": { } }` or `{ "status": "error", "message": "" }`.

**Accounts**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | Public | Create an account |
| POST | `/api/auth/login` | Public | Sign in |
| POST | `/api/auth/forgot-password` | Public | Request a password reset link |
| POST | `/api/auth/reset-password` | Public | Set a new password |
| GET | `/api/auth/me` | Authenticated | Current user |

**Bots and sources**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/bots/providers` | Authenticated | Answering models and whether each is configured |
| POST | `/api/bots` | Authenticated | Create a bot |
| GET | `/api/bots` | Authenticated | List bots |
| GET | `/api/bots/:id` | Authenticated | Get a bot |
| PATCH | `/api/bots/:id` | Authenticated | Update a bot |
| DELETE | `/api/bots/:id` | Authenticated | Delete a bot and all of its data |
| POST | `/api/bots/:botId/documents` | Authenticated | Upload a file |
| POST | `/api/bots/:botId/documents/url` | Authenticated | Add a web page |
| GET | `/api/bots/:botId/documents` | Authenticated | List sources |
| POST | `/api/bots/:botId/documents/:documentId/retry` | Authenticated | Retry a failed source |
| DELETE | `/api/bots/:botId/documents/:documentId` | Authenticated | Delete a source |

**Chat and widget**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/chat/:botId/message` | Public, limited | Send a message |
| GET | `/api/chat/:botId/sessions` | Authenticated | List conversations |
| GET | `/api/chat/sessions/:sessionId/messages` | Authenticated | Read a conversation |
| GET | `/api/widget/:botId/config` | Public | Widget appearance |
| GET | `/api/widget/:botId/script` | Public | Generated embed snippet |

**Billing and status**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/billing/plans` | Public | Available plans |
| GET | `/api/billing/status` | Authenticated | Current plan and usage |
| POST | `/api/billing/checkout` | Authenticated | Start a Stripe Checkout session |
| POST | `/api/billing/portal` | Authenticated | Open the Stripe Customer Portal |
| POST | `/api/billing/webhook` | Stripe signature | Receive Stripe events |
| GET | `/api/stats` | Authenticated | Dashboard totals |
| GET | `/api/health` | Public | Health check |

## Testing

```bash
pnpm --filter @chatflow/server test
```

The tests use an in-memory MongoDB, so Docker is not needed.

| Suite | Covers |
|---|---|
| `tenant-isolation.test.ts` | One account cannot read another account's bots or conversations |
| `chat-message.test.ts` | A visitor cannot reach another bot's conversation, and chat works when Redis is down |
| `plan-limits.test.ts` | Bot limits, message quota, badge entitlement and published prices |
| `answering-models.test.ts` | New bots use Claude, and coming-soon models cannot be selected |
| `embeddings.test.ts` | Gemini limits are respected, and deleted sources leave nothing behind |
| `auth.test.ts` | Password hashing, account enumeration and reset tokens |
| `dashboard-hosting.test.ts` | Dashboard routes load, and missing API paths return 404 |

A failure in `tenant-isolation.test.ts` means customer data may be exposed. Fix it before releasing.

## Deployment

| Target | Status | Guide |
|---|---|---|
| Render | Current. One web service runs the API, dashboard and widget, with hosted databases. | [deploy/RENDER.md](deploy/RENDER.md) |
| AWS EC2 | Previous deployment, kept for reference. | [deploy/RUNBOOK.md](deploy/RUNBOOK.md) |

Merging to `main` deploys to Render automatically. The service is defined in [render.yaml](render.yaml).

The free Render setup suits demos and early testing. Move to paid hosting before relying on it for customers.

## Project structure

```
chatFlow/
├── apps/dashboard/       Dashboard and landing page
├── packages/widget/      Embeddable chat widget
├── server/
│   ├── src/config/       Environment, databases, plans
│   ├── src/middleware/   Authentication, rate limits, quota, origin checks
│   ├── src/modules/      Features: auth, bots, documents, chat, billing and others
│   ├── src/providers/    Embedding and answering models
│   ├── src/services/     Embeddings, vector search, storage, email
│   └── tests/            Server tests
├── deploy/               Deployment guides and scripts
├── docs/                 Architecture notes
└── render.yaml           Render service definition
```

## Known limitations

- **Gemini's free tier is slow and shared:** it allows 100 passages or questions a minute across the whole project, so large documents take several minutes. Google also uses free-tier content to improve its products. Use a paid key for real customers.
- **Interrupted sources:** documents are processed inside the API process, without a job queue. A restart can leave a source unfinished; delete it and add it again.
- **Retrieval has no relevance threshold:** the five closest passages are always passed to the model, even when none are relevant.
- **History retention is not enforced:** plans define a retention period, but older conversations are not deleted yet.
- **The domain allowlist has no dashboard setting:** set `allowedDomains` through the API. A bot with an empty list accepts requests from any site.
- **No database migration tool:** changes to the `embeddings` table must be migrated by hand.

## Contributing

1. Create a branch from `main`.
2. Read [CLAUDE.md](CLAUDE.md) and the `CLAUDE.md` in the package you are changing. They hold the architecture and design rules.
3. Run `pnpm build`, `pnpm typecheck`, `pnpm lint` and `pnpm --filter @chatflow/server test`.
4. Open a pull request.

## License

This repository has no license, so all rights are reserved. You may view the code on GitHub, but using, modifying or distributing it requires the owner's permission.
