# Free deployment on Render

One Render web service runs the API, dashboard and widget (`render.yaml`).
Suitable for demos and early testing, not paying customers.

## 1. Create the data services

Pick Singapore wherever a region is offered, to match `render.yaml`.

| Service | What to copy | Render variable |
|---|---|---|
| MongoDB Atlas (free) | Connection string including a database name, e.g. `...mongodb.net/chatflow` | `MONGODB_URI` |
| Neon | Connection string. pgvector and the table are created at boot | `PG_CONNECTION_STRING` |
| Upstash Redis | The **TCP** URL starting `rediss://` (not the REST URL) | `REDIS_URL` |
| Cloudflare R2 | Private bucket plus an Object Read & Write token | `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` |

- Atlas: check for the previous deployment's cluster first; it may be paused
  with the old data intact.
- Atlas → Network Access must allow Render's outbound IPs (service → Connect →
  Outbound). `0.0.0.0/0` also works but relies on the database password alone.
- `S3_ENDPOINT` is `https://<account-id>.r2.cloudflarestorage.com`, without the
  bucket name.

## 2. Deploy

Render → New → Blueprint → select this repository → fill in the prompted values.

If the service URL is not `https://chatflow-dctech.onrender.com`, update
`DASHBOARD_URL`, `WIDGET_URL` and `APP_URL`.

Optional variables (Resend, Stripe, Anthropic, Sentry) are listed in
`.env.example`. Without Resend, password reset links only appear in the logs.

## 3. Keep it awake

UptimeRobot → HTTP(s) monitor → `https://<service>/api/health`, every 5 minutes.
The endpoint does not query a database, so it does not use Neon compute hours.

An always-on service uses up to 744 of the 750 free hours a month, so do not run
a second free web service in the same Render workspace.

## 4. Check

1. `/api/health` returns `ok`.
2. Sign up, create a bot, upload a PDF and wait for `completed`.
3. Ask the bot a question from that PDF.
4. In the Render log, confirm requests show real visitor IPs, not one shared
   proxy address. The per-visitor rate limit depends on it.
