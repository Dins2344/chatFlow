# ChatFlow deployment runbook

Target: dedicated EC2 instance serving `chatflow.dctech.space`.

All four services (API, MongoDB, Postgres/pgvector, Redis) run in Docker on the
instance. nginx runs on the host and terminates TLS.

---

## Prerequisites

| | |
|---|---|
| DNS | `chatflow.dctech.space` → the instance's Elastic IP |
| Security group | Inbound **22**, **80**, **443** only. Databases are never published to the host, so they need no rules. |
| SSH key | `~/.ssh/chatflowkey.pem`, mode `600` |
| Docker Hub | `docker login -u dinsoncd` on the workstation |

---

## 1. Build and push the API image (workstation)

Never build on the instance — `pnpm install && tsc` is too slow on a small box.

```bash
docker build -f server/Dockerfile -t dinsoncd/chatflow-api:latest --platform linux/amd64 .
docker push dinsoncd/chatflow-api:latest
```

`--platform linux/amd64` matters if you ever build from an ARM Mac; the image
must match the instance architecture.

## 2. Provision the instance (once)

```bash
scp -i ~/.ssh/chatflowkey.pem deploy/provision.sh ubuntu@<IP>:~
ssh -i ~/.ssh/chatflowkey.pem ubuntu@<IP> 'bash provision.sh'
```

Installs Docker, nginx, certbot, 2 GB swap, directories, and a bootstrap
HTTP-only vhost so the ACME challenge can succeed.

## 3. Issue the certificate

Requires DNS to resolve first — verify before running, or you burn a rate limit:

```bash
dig +short chatflow.dctech.space     # must return the Elastic IP

ssh -i ~/.ssh/chatflowkey.pem ubuntu@<IP> \
  'sudo certbot certonly --webroot -w /var/www/certbot \
     -d chatflow.dctech.space --agree-tos -m you@example.com --non-interactive'
```

`--webroot`, not `--standalone`: standalone binds port 80 itself and fails when
nginx already holds it. That exact misconfiguration silently broke renewals on
the GaragePulse instance for two months.

## 4. Install the real nginx config

```bash
scp -i ~/.ssh/chatflowkey.pem deploy/nginx-chatflow.conf ubuntu@<IP>:/tmp/
ssh -i ~/.ssh/chatflowkey.pem ubuntu@<IP> \
  'sudo mv /tmp/nginx-chatflow.conf /etc/nginx/sites-available/chatflow \
   && sudo nginx -t && sudo systemctl reload nginx'
```

## 5. Create the environment file (once, on the instance)

**Never commit this and never bake it into an image.** Create it directly:

```bash
ssh -i ~/.ssh/chatflowkey.pem ubuntu@<IP>
nano ~/chatflow/chatflow.env
```

```ini
# Generate: node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
JWT_SECRET=<64+ random chars>
JWT_EXPIRES_IN=7d

# Required — the only embedding provider. Server exits at boot without it.
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini

# Default answering model for new bots.
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.6-flash

# Optional, add later.
# ANTHROPIC_API_KEY=
# ANTHROPIC_MODEL=claude-haiku-4-5

DASHBOARD_URL=https://chatflow.dctech.space
WIDGET_URL=https://chatflow.dctech.space
APP_URL=https://chatflow.dctech.space

STORAGE_DRIVER=local

# Optional; the server warns at boot when unset and degrades gracefully.
# STRIPE_SECRET_KEY=
# STRIPE_WEBHOOK_SECRET=
# STRIPE_PRICE_STARTER=
# STRIPE_PRICE_PRO=
# RESEND_API_KEY=
# EMAIL_FROM=ChatFlow <hello@dctech.space>
# SENTRY_DSN=
```

Then the Postgres password, which compose reads from the shell environment:

```bash
echo "PG_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=')" >> ~/chatflow/.env
chmod 600 ~/chatflow/chatflow.env ~/chatflow/.env
```

## 6. Deploy

```bash
./deploy/deploy.sh
```

Uploads compose, pulls the image, restarts, waits for health, uploads the
dashboard and widget bundles, reloads nginx, and verifies.

---

## Verify

```bash
curl https://chatflow.dctech.space/api/health          # {"status":"ok",...}
curl -I https://chatflow.dctech.space/                  # 200, landing page
curl -I https://chatflow.dctech.space/widget/chatflow-widget.iife.js
```

Then in a browser: sign up → create a bot → add a page from a website → wait
for `completed` → ask a question in Chat Preview.

---

## Operations

**Logs**
```bash
docker logs -f chatflow-api
docker compose -f ~/chatflow/docker-compose.prod.yml logs --tail 100
```

**Memory** — the thing most likely to bite on a small instance:
```bash
free -h && docker stats --no-stream
```

**Backups.** Self-hosting means the data is yours to lose. Nightly dump:
```bash
crontab -e
0 3 * * * docker exec chatflow-mongo mongodump --archive=/tmp/m.gz --gzip --quiet && docker cp chatflow-mongo:/tmp/m.gz ~/backups/mongo-$(date +\%F).gz
15 3 * * * docker exec chatflow-postgres pg_dump -U chatflow chatflow_vectors | gzip > ~/backups/pg-$(date +\%F).sql.gz
30 3 * * * find ~/backups -type f -mtime +14 -delete
```
Copy them off the instance periodically — a backup on the disk you are
protecting against is not a backup.

**Certificate** — auto-renews via `certbot.timer`; the deploy hook reloads
nginx. Confirm it works rather than assuming:
```bash
sudo certbot renew --dry-run
```

---

## Troubleshooting

| Symptom | Cause |
|---|---|
| API restarts in a loop | Missing `OPENAI_API_KEY` or short `JWT_SECRET` — `docker logs chatflow-api` states which |
| 502 from nginx | API container down, or not listening on 127.0.0.1:4100 |
| Chat replies fail, everything else fine | Gemini model retired — check `docker logs chatflow-api`, set a current `GEMINI_MODEL` |
| Widget loads but cannot send | CORS: `DASHBOARD_URL`/`WIDGET_URL` must be the https origin |
| Everything slow, high swap | Instance too small — check `free -h`, consider moving Mongo to Atlas |
| Cert expired despite the timer | Run `sudo certbot renew --dry-run`; a `standalone` authenticator cannot bind port 80 while nginx holds it |
