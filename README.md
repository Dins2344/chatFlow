# 🚀 ChatFlow AI

<div align="center">

**AI chatbot platform with RAG architecture**

*Point it at your website or upload your docs → embed a chat widget anywhere*

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

</div>

---

## 📋 Features

**Core**
- **🌐 Train from a URL or a file** — paste any web page, or upload PDF / TXT / MD
- **🧠 RAG pipeline** — chunk → embed → pgvector similarity search → grounded answer
- **💬 Embeddable widget** — one `<script>` tag, self-contained, works on any domain
- **🎨 Widget customization** — colour, title, welcome message, position, system prompt, live preview
- **📊 Chat history** — browse every conversation per bot

**Commercial**
- **💳 Stripe billing** — Checkout + Customer Portal, three plan tiers
- **📈 Usage metering & quotas** — monthly message limits enforced server-side
- **🏷️ Removable branding** — "Powered by ChatFlow" badge as a paid perk
- **🛬 Landing & pricing page** — public marketing surface at `/`

**Platform**
- **🔐 Auth** — JWT signup/login plus password reset over email
- **🛡️ Abuse protection** — per-IP rate limiting, per-bot domain allowlist, SSRF-guarded URL fetching
- **☁️ Pluggable storage** — local disk or any S3-compatible service (R2, MinIO)
- **🔌 Pluggable answering model** — Claude, OpenAI, or Gemini, per bot

## 🏗️ Architecture

```
Visitor's browser                    Customer's browser
   (widget on                          (dashboard)
 any customer site)                         │
        │                                   │
        │  public, any origin               │  authenticated, strict CORS
        ▼                                   ▼
┌────────────────────────────────────────────────────┐
│                   Express API                      │
│  rate limit → domain allowlist → quota → handler   │
└────────────────────────────────────────────────────┘
        │              │              │            │
        ▼              ▼              ▼            ▼
    MongoDB         pgvector        Redis      S3 / disk
  users, bots,     embeddings     cache +      uploaded
  docs, chats                     counters      files
        │
        ├──── embeddings ──────→ OpenAI (always)
        └──── answers ─────────→ Claude / OpenAI / Gemini (per bot)
```

**Why two databases:** MongoDB holds the application domain; pgvector holds embeddings because vector similarity search needs an index built for it (HNSW / cosine). They are linked by ObjectId strings with **no foreign keys** — deletes must cascade explicitly. See [docs/architecture.md](docs/architecture.md).

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, TypeScript, Vite, TailwindCSS v4, Zustand, TanStack Query |
| **Backend** | Node.js, Express, TypeScript, Zod |
| **Databases** | MongoDB (Mongoose), PostgreSQL + pgvector |
| **Cache** | Redis (ioredis) |
| **Embeddings** | OpenAI `text-embedding-3-small` (1536-dim) — **not pluggable, see below** |
| **Answering** | Claude Haiku 4.5 (default), GPT-4o-mini, Gemini 2.0 Flash |
| **Billing** | Stripe Checkout + Customer Portal |
| **Email** | Resend |
| **Storage** | Local disk or S3-compatible (AWS S3, Cloudflare R2, MinIO) |
| **Monitoring** | Sentry (optional) |
| **Widget** | Standalone React bundle (IIFE, ~64 kB gzipped) |
| **Tests** | Vitest + Supertest + in-memory MongoDB |

### ⚠️ An OpenAI key is always required

Embeddings and answers are **separate concerns** here:

| Step | Provider | Selectable? |
|---|---|---|
| Text → vector (ingestion and every question) | **OpenAI only** | ❌ No |
| Context → written answer | Claude / OpenAI / Gemini | ✅ Per bot |

Two reasons. **Anthropic has no embeddings API**, so Claude can only write answers. And vectors from different embedding models are not comparable — mixing them in one table degrades retrieval *silently*, with no error, just steadily worse answers. Pinning embeddings to one provider makes "every row is comparable" an invariant rather than a hope.

Embeddings are cheap (~$0.02 per million tokens), so this costs cents even on an all-Claude setup.

> An Anthropic **API key** is not the same thing as a Claude.ai Pro/Max subscription. The API bills separately — get a key at [console.anthropic.com](https://console.anthropic.com).

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v20+
- [pnpm](https://pnpm.io/) v9+
- [Docker](https://www.docker.com/) (for databases)

### 1. Clone & install

```bash
git clone https://github.com/yourusername/chatflow-ai.git
cd chatflow-ai
pnpm install
```

### 2. Start databases

```bash
docker compose up -d
```

Starts MongoDB, PostgreSQL (with pgvector), and Redis.

### 3. Configure

```bash
cp .env.example server/.env
```

Minimum to boot:

| Variable | Why |
|---|---|
| `JWT_SECRET` | 16+ chars. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `OPENAI_API_KEY` | Powers embeddings for **every** bot — the server exits at boot without it |

Then at least one answering model — `ANTHROPIC_API_KEY` is the default for new bots.

Everything else is optional. The server prints a startup summary of what's missing and what that costs you.

### 4. Run

```bash
pnpm dev
```

- Dashboard: http://localhost:5173
- API: http://localhost:4000
- Health: http://localhost:4000/api/health

The widget must be built to be served: `pnpm --filter @chatflow/widget build`.

### Whole stack in containers

```bash
docker compose --profile app up -d --build
```

Dashboard on :8080, API on :4000. Use this to verify the images build — `pnpm dev` is the better development loop.

## 🧪 Tests

```bash
pnpm --filter @chatflow/server test
```

Vitest + Supertest against an **in-memory MongoDB** — no Docker required, runs in ~17s.

Coverage is deliberately narrow: the paths where a bug leaks customer data or costs money.

| Suite | Covers |
|---|---|
| `tenant-isolation.test.ts` | One account cannot read another's bots, sessions, or transcripts |
| `plan-limits.test.ts` | Bot caps, message quota, branding entitlement, advertised pricing matches enforced pricing |
| `auth.test.ts` | Password hashing, enumeration resistance, reset token hashing and rotation |

`tenant-isolation.test.ts` is a regression suite for a real cross-tenant leak. **If it fails, stop and fix it before shipping.**

## 📁 Project Structure

```
chatflow-ai/
├── apps/dashboard/          # React admin dashboard + public landing page
├── packages/widget/         # Embeddable chat widget (IIFE bundle)
├── server/
│   ├── src/
│   │   ├── config/          # env, databases, plans, Sentry
│   │   ├── middleware/      # auth, rate limit, quota, origin check, errors
│   │   ├── modules/         # auth, bots, documents, chat, widget,
│   │   │                    #   billing, usage, stats
│   │   ├── providers/       # EmbeddingProvider + ChatProvider abstractions
│   │   ├── services/        # embeddings, vector store, storage, email
│   │   └── utils/           # chunker, PDF parser, web fetcher, logger
│   └── tests/               # Vitest smoke tests
├── docs/architecture.md     # Why the system is shaped this way
├── CLAUDE.md                # Architecture invariants and conventions
└── docker-compose.yml
```

Each package has its own `CLAUDE.md` with rules specific to it.

## 🔗 API Endpoints

**Auth**

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | ❌ | Create account |
| POST | `/api/auth/login` | ❌ | Login |
| POST | `/api/auth/forgot-password` | ❌ | Request reset link |
| POST | `/api/auth/reset-password` | ❌ | Complete reset |
| GET | `/api/auth/me` | ✅ | Current user |

**Bots & documents**

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST/GET | `/api/bots` | ✅ | Create / list bots |
| GET/PATCH/DELETE | `/api/bots/:id` | ✅ | Get / update / delete (cascades) |
| POST | `/api/bots/:botId/documents` | ✅ | Upload a file |
| POST | `/api/bots/:botId/documents/url` | ✅ | Train from a web page |
| GET | `/api/bots/:botId/documents` | ✅ | List sources |
| POST | `/api/bots/:botId/documents/:id/retry` | ✅ | Re-run failed ingestion |
| DELETE | `/api/bots/:botId/documents/:id` | ✅ | Delete a source |

**Chat & widget**

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/chat/:botId/message` | ❌ | Send a message (rate limited + quota gated) |
| GET | `/api/chat/:botId/sessions` | ✅ | List sessions |
| GET | `/api/chat/sessions/:id/messages` | ✅ | Read a transcript |
| GET | `/api/widget/:botId/config` | ❌ | Widget config (branding resolved against the owner's current plan) |
| GET | `/api/widget/:botId/script` | ❌ | Generated embed snippet |

**Billing & stats**

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/billing/plans` | ❌ | Plan catalogue (pricing page) |
| GET | `/api/billing/status` | ✅ | Plan + month-to-date usage |
| POST | `/api/billing/checkout` | ✅ | Stripe Checkout session |
| POST | `/api/billing/portal` | ✅ | Stripe Customer Portal |
| POST | `/api/billing/webhook` | 🔏 | Stripe events (signature verified) |
| GET | `/api/stats` | ✅ | Dashboard counts |

> `POST /api/chat/:botId/message` is deliberately public — anonymous visitors use it. **Bot IDs are not secrets**; they appear in the embed snippet on every customer's site. Three layers guard the endpoint: per-IP rate limit, per-bot domain allowlist, and the owner's monthly quota.

## 💬 Widget Integration

```html
<script
  src="https://your-domain.com/widget/chatflow-widget.iife.js"
  data-bot-id="YOUR_BOT_ID"
  data-api-url="https://your-api-domain.com"
  defer>
</script>
```

Self-contained (React is bundled in), `cf-`-prefixed styles so it cannot collide with the host page, and it degrades to sensible defaults if the config request fails.

## 📝 Environment Variables

**Required**

| Variable | Description |
|----------|-------------|
| `JWT_SECRET` | Signing secret, 16+ chars |
| `OPENAI_API_KEY` | Embeddings for every bot — server exits without it |
| `MONGODB_URI` | Defaults to `mongodb://localhost:27017/chatflow` |
| `PG_CONNECTION_STRING` | Defaults to the docker-compose Postgres |
| `REDIS_URL` | Defaults to `redis://localhost:6379` |

**Answering models** — at least one, matching the bots you create

| Variable | Description |
|----------|-------------|
| `ANTHROPIC_API_KEY` | Default for new bots. Not a Claude.ai subscription. |
| `ANTHROPIC_MODEL` | Defaults to `claude-haiku-4-5` |
| `GEMINI_API_KEY` | Optional |

**Optional** — each degrades gracefully, and the server warns at boot

| Variable | Unset behaviour |
|----------|-----------------|
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*` | Billing endpoints 503; everyone stays on the free plan |
| `RESEND_API_KEY`, `EMAIL_FROM` | Reset links printed to the server log instead of emailed |
| `STORAGE_DRIVER`, `S3_*` | Uploads go to local disk — **single instance only**, lost on container restart |
| `SENTRY_DSN` | Errors only reach the container log |
| `APP_URL` | Base for reset links and Stripe redirects |

Full annotated list in [.env.example](.env.example).

## 🚢 Deployment

Live reference deployment: **https://chatflow.dctech.space** on a single EC2
`t2.micro` (1 vCPU, 951 MB RAM, 6.7 GB disk), Ubuntu 26.04 LTS.

Everything below was run against that instance and verified. Deployment
artifacts live in [`deploy/`](deploy/); a longer operational reference is in
[`deploy/RUNBOOK.md`](deploy/RUNBOOK.md).

### Architecture on the instance

```
Internet ──► nginx (host, :80/:443, TLS) ──► 127.0.0.1:4100 ──► chatflow-api
                    │                                              │
                    ├── / and /assets/  → static dashboard          ├──► chatflow-postgres  (pgvector, docker net)
                    └── /widget/        → static widget bundle      ├──► chatflow-redis     (cache, docker net)
                                                                    └──► MongoDB Atlas      (managed, over TLS)
```

Only nginx is exposed. The API binds loopback; Postgres and Redis are reachable
only on the private Docker network and are never published to the host.

### Sizing: what actually fits

Measured on the running `t2.micro` (`docker stats`), idle:

| Service | Actual | Cap | Where it runs |
|---|---|---|---|
| `chatflow-api` | 72 MB | 380 MB | Docker |
| `chatflow-postgres` | 44 MB | 260 MB | Docker |
| `chatflow-redis` | 5 MB | 96 MB | Docker |
| MongoDB | — | — | **Atlas — does not fit locally** |

Idle totals ~121 MB, leaving ~468 MB available. Caps are deliberately well
above idle: they exist so a leak restarts one container instead of letting the
OOM killer choose a victim.

**Self-hosting MongoDB was attempted and failed twice over.** The `mongo:7`
image is ~900 MB against 1.1 GB of free disk, and its working set pushed the
four-service total to ~690 MB against 639 MB available. Postgres stays local
because pgvector on a managed host would add a network hop to every similarity
search, and its footprint is a third of Mongo's.

If you self-host on ≥2 GB, restore the `mongo` service to
`deploy/docker-compose.prod.yml` and raise `--wiredTigerCacheSizeGB`.

### 0. Prerequisites

| | |
|---|---|
| Security group | Inbound **22**, **80**, **443**. Databases need no rules — they are not published. |
| DNS | An **A record** for your subdomain → the instance's **Elastic IP**. Must resolve *before* requesting a certificate. |
| SSH key | `chmod 600 ~/.ssh/yourkey.pem` — SSH refuses world-readable keys. |
| Docker Hub | `docker login -u <user>` on your workstation. |

```bash
# Confirm DNS before going further; a certificate request against the wrong
# host burns a Let's Encrypt rate limit.
dig +short chatflow.dctech.space          # must print the Elastic IP
```

### 1. Build and push the API image (workstation)

**Never build on the instance.** `pnpm install && tsc` on one shared vCPU is
slow enough to time out.

```bash
docker build -f server/Dockerfile -t <user>/chatflow-api:latest --platform linux/amd64 .
docker push <user>/chatflow-api:latest
```

`--platform linux/amd64` matters when building from an ARM Mac — the image must
match the instance architecture.

> ⚠️ **A [`.dockerignore`](.dockerignore) is mandatory, not hygiene.** Without
> it `COPY server ./server` bakes `server/.env` — live API keys — into an image
> layer. `docker history` reads them straight out, and pushing publishes them.
> Deleting the file in a later layer does not help; the earlier layer keeps it.
>
> Verify before every push:
> ```bash
> docker run --rm --entrypoint sh <user>/chatflow-api:latest \
>   -c "find /app -name '.env' -not -path '*/node_modules/*'"   # must print nothing
> ```

### 2. Provision the instance (once)

```bash
scp -i ~/.ssh/key.pem deploy/provision.sh ubuntu@<IP>:~
ssh -i ~/.ssh/key.pem ubuntu@<IP> 'bash provision.sh'
```

Installs Docker + compose, nginx, certbot, 2 GB swap (`vm.swappiness=10`),
application directories, an HTTP-only bootstrap vhost, and the certbot deploy
hook. Idempotent.

The bootstrap vhost exists to break a chicken-and-egg: nginx will not start
with `ssl_certificate` pointing at a file that does not exist yet, and certbot
needs nginx serving port 80 to answer the challenge.

### 3. Issue the TLS certificate

```bash
ssh -i ~/.ssh/key.pem ubuntu@<IP> \
  'sudo certbot certonly --webroot -w /var/www/certbot \
     -d chatflow.dctech.space --agree-tos -m you@example.com --non-interactive'
```

> ⚠️ **Use `--webroot`, never `--standalone`.** Standalone binds port 80
> itself and fails when nginx already holds it. That exact misconfiguration
> silently broke renewals on a sibling instance for two months — the timer ran
> on schedule and failed every time, and it was only caught four days before
> expiry. Verify renewal actually works rather than trusting the timer:
> ```bash
> sudo certbot renew --dry-run
> ```

Renewal writes new files but nginx keeps the old certificate in memory, so
`provision.sh` installs a deploy hook that reloads it. Without that hook a site
serves an expired certificate while `/etc/letsencrypt` looks perfectly healthy.

### 4. Install the TLS nginx config

```bash
scp -i ~/.ssh/key.pem deploy/nginx-chatflow.conf ubuntu@<IP>:/tmp/
ssh -i ~/.ssh/key.pem ubuntu@<IP> \
  'sudo mv /tmp/nginx-chatflow.conf /etc/nginx/sites-available/chatflow \
   && sudo nginx -t && sudo systemctl reload nginx'
```

### 5. Create the environment file (on the instance)

Never commit it and never bake it into an image. Generate secrets on the box so
they never transit anything else:

```bash
ssh -i ~/.ssh/key.pem ubuntu@<IP>
cd ~/chatflow

# Postgres password — read by compose from the shell environment
echo "PG_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=')" > .env

nano chatflow.env
```

```ini
# node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
JWT_SECRET=<64+ random chars>
JWT_EXPIRES_IN=7d

# REQUIRED — the only embedding provider. Server exits at boot without it.
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini

# Managed MongoDB. Use a database name unique to this app if the cluster is shared.
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/chatflow?appName=Cluster0

# Default answering model for new bots.
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.6-flash

# ANTHROPIC_API_KEY=          # optional; NOT a Claude.ai subscription

DASHBOARD_URL=https://chatflow.dctech.space
WIDGET_URL=https://chatflow.dctech.space
APP_URL=https://chatflow.dctech.space
STORAGE_DRIVER=local
```

```bash
chmod 600 chatflow.env .env
```

### 6. Deploy

```bash
CHATFLOW_HOST=<IP> ./deploy/deploy.sh
```

Builds the frontend locally, uploads compose + static assets, pulls the image,
restarts, waits for health, reloads nginx, and verifies from outside. Re-run it
for every subsequent deploy.

Manually, the same thing is:

```bash
# workstation
pnpm --filter @chatflow/widget build
pnpm --filter @chatflow/dashboard build
scp -i ~/.ssh/key.pem deploy/docker-compose.prod.yml ubuntu@<IP>:~/chatflow/
scp -i ~/.ssh/key.pem -r apps/dashboard/dist/. ubuntu@<IP>:/tmp/cf-dist/
scp -i ~/.ssh/key.pem packages/widget/dist/chatflow-widget.iife.js ubuntu@<IP>:/tmp/cf-dist/widget/

# instance
sudo cp -r /tmp/cf-dist/. /usr/share/nginx/chatflow/
sudo chown -R www-data:www-data /usr/share/nginx/chatflow
cd ~/chatflow && docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

> ⚠️ **The widget bundle is served as a static file by nginx, not proxied to
> the API.** In development the API serves it from `packages/widget/dist`, but
> the production image contains only the compiled server — proxying `/widget/`
> there returns 404. It also needs `Access-Control-Allow-Origin: *`, since it
> loads cross-origin from customer domains.

> **Note:** a fresh `docker` group membership does not apply to an existing SSH
> session. Either reconnect, or wrap commands: `sg docker -c "docker ps"`.

### 7. Verify

```bash
curl -s https://chatflow.dctech.space/api/health          # {"status":"ok",...}
curl -sI https://chatflow.dctech.space/ | head -1          # 200
curl -sI https://chatflow.dctech.space/widget/chatflow-widget.iife.js \
  | grep -i access-control                                 # must be *
```

Full path, which exercises Mongo, Postgres/pgvector, Redis, the URL fetcher and
both AI providers:

```bash
B=https://chatflow.dctech.space
TOKEN=$(curl -s -X POST $B/api/auth/signup -H 'Content-Type: application/json' \
  -d '{"name":"Test","email":"t@example.com","password":"password123"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0)).data.token")

curl -s $B/api/bots/providers -H "Authorization: Bearer $TOKEN"   # which models are usable

BOT=$(curl -s -X POST $B/api/bots -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"name":"Smoke Test"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0)).data.bot._id")

curl -s -X POST $B/api/bots/$BOT/documents/url -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"url":"https://example.com"}'

# Poll until status is "completed"; "failed" carries errorMessage explaining why.
curl -s $B/api/bots/$BOT/documents -H "Authorization: Bearer $TOKEN"
```

### Operations

```bash
docker logs -f chatflow-api                  # application logs
docker ps --format '{{.Names}}\t{{.Status}}' # health
free -h && docker stats --no-stream          # memory — the usual failure on a small box
df -h /                                      # disk — images fill 6.7 GB fast
sudo certbot renew --dry-run                 # prove renewal works
```

**Redeploy after a code change:** rebuild, push, re-run `deploy.sh`.

**Backups.** Postgres is self-hosted, so its data is yours to lose. Atlas
handles Mongo.

```bash
crontab -e
0 3 * * * docker exec chatflow-postgres pg_dump -U chatflow chatflow_vectors | gzip > ~/backups/pg-$(date +\%F).sql.gz
30 3 * * * find ~/backups -type f -mtime +14 -delete
```

Copy them off the instance — a backup on the disk you are protecting against is
not a backup.

### Troubleshooting

| Symptom | Cause |
|---|---|
| API restarts in a loop | Missing `OPENAI_API_KEY` or `JWT_SECRET` under 16 chars — `docker logs chatflow-api` names it |
| Ingestion fails, `insufficient_quota` | OpenAI account out of credit. **Nothing works without it** — it is the only embedding provider |
| 502 from nginx | API down, or not listening on `127.0.0.1:4100` |
| `/widget/...` returns 404 | Being proxied to the API instead of served statically (see step 6) |
| Chat fails, everything else fine | Gemini model retired — check logs, set a current `GEMINI_MODEL` |
| Widget loads but cannot send | `DASHBOARD_URL`/`WIDGET_URL` must be the https origin |
| `no space left on device` on pull | 6.7 GB fills fast: `docker system prune -af`, `sudo apt-get clean` |
| Everything slow, swap climbing | Instance too small — `free -h`; move Postgres to Neon or resize |
| Cert expired despite an active timer | `certbot renew --dry-run`; a `standalone` authenticator cannot bind port 80 while nginx holds it |

### Other notes

- **Mount the Stripe webhook before any JSON body parser.** Signature
  verification hashes raw bytes; re-serialized JSON fails every time. Handled in
  `app.ts` — don't move it.
- **Forward `X-Forwarded-For`** (nginx config does). Without it the per-IP rate
  limiter buckets every visitor together.
- **`STORAGE_DRIVER=local` loses uploads** when the container is recreated. Move
  to S3/R2 before real users.
- **Ingestion is fire-and-forget.** A restart mid-upload strands a document; the
  retry endpoint is the recovery path.

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Read [CLAUDE.md](CLAUDE.md) — the architecture invariants there are not optional
4. Run `pnpm typecheck && pnpm lint && pnpm --filter @chatflow/server test`
5. Open a Pull Request

## 📄 License

**Not yet licensed.** No `LICENSE` file exists in this repository.

Without one, default copyright applies: others may view the code but have no right to use, modify, or distribute it. If you intend to publish this as open source, add a license file. If you intend to run it as a commercial product, consider whether a permissive licence like MIT is what you want — it would let anyone take the code and compete with your hosted service.
