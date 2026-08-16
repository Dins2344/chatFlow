#!/usr/bin/env bash
#
# Deploys ChatFlow to its dedicated EC2 instance.
#
#   CHATFLOW_HOST=<elastic-ip> ./deploy/deploy.sh
#
# Assumes provision.sh has run, the certificate exists, and chatflow.env is in
# place on the server (see RUNBOOK.md). Safe to re-run.

set -euo pipefail

HOST="${CHATFLOW_HOST:?Set CHATFLOW_HOST to the instance Elastic IP}"
USER="${CHATFLOW_SSH_USER:-ubuntu}"
KEY="${CHATFLOW_SSH_KEY:-$HOME/.ssh/chatflowkey.pem}"
IMAGE="${CHATFLOW_IMAGE:-dinsoncd/chatflow-api:latest}"
REMOTE_DIR="/home/ubuntu/chatflow"

SSHOPTS=(-i "$KEY" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR)
SSH=(ssh "${SSHOPTS[@]}" "$USER@$HOST")

say()  { printf '\n\033[1;36m==> %s\033[0m\n' "$1"; }
fail() { printf '\n\033[1;31mFAILED: %s\033[0m\n' "$1"; exit 1; }

# ── 0. Preflight ──────────────────────────────────────
say "Preflight"
"${SSH[@]}" "test -f $REMOTE_DIR/chatflow.env" \
  || fail "$REMOTE_DIR/chatflow.env missing on the server. See deploy/RUNBOOK.md step 5."
"${SSH[@]}" "test -f $REMOTE_DIR/.env" \
  || fail "$REMOTE_DIR/.env (PG_PASSWORD) missing. See deploy/RUNBOOK.md step 5."
echo "  env files present"

# ── 1. Build frontend assets ──────────────────────────
# Built here rather than on the instance: vite on a small box is slow, and the
# instance has no Node toolchain at all.
say "Building dashboard and widget"
pnpm --filter @chatflow/widget build >/dev/null
pnpm --filter @chatflow/dashboard build >/dev/null
echo "  built"

# ── 2. Upload ─────────────────────────────────────────
say "Uploading compose and static assets"
scp -q "${SSHOPTS[@]}" deploy/docker-compose.prod.yml "$USER@$HOST:$REMOTE_DIR/"

# Staged in /tmp then moved with sudo, because the nginx root is owned by
# www-data and scp connects as ubuntu.
"${SSH[@]}" "rm -rf /tmp/cf-dist && mkdir -p /tmp/cf-dist/widget"
scp -q -r "${SSHOPTS[@]}" apps/dashboard/dist/. "$USER@$HOST:/tmp/cf-dist/"
scp -q "${SSHOPTS[@]}" packages/widget/dist/chatflow-widget.iife.js "$USER@$HOST:/tmp/cf-dist/widget/"
"${SSH[@]}" "sudo rsync -a --delete /tmp/cf-dist/ /usr/share/nginx/chatflow/ \
             && sudo chown -R www-data:www-data /usr/share/nginx/chatflow && rm -rf /tmp/cf-dist"
echo "  uploaded"

# ── 3. Pull and restart ───────────────────────────────
say "Pulling $IMAGE and restarting"
"${SSH[@]}" "cd $REMOTE_DIR && CHATFLOW_IMAGE=$IMAGE docker compose -f docker-compose.prod.yml pull -q \
             && CHATFLOW_IMAGE=$IMAGE docker compose -f docker-compose.prod.yml up -d"

# ── 4. Health ─────────────────────────────────────────
say "Waiting for the API"
for i in $(seq 1 45); do
  if "${SSH[@]}" "curl -sf -m 3 http://127.0.0.1:4100/api/health >/dev/null 2>&1"; then
    echo "  healthy after ${i}s"; break
  fi
  [ "$i" = 45 ] && {
    echo "  not healthy — last 40 log lines:"
    "${SSH[@]}" "docker logs --tail 40 chatflow-api" || true
    fail "API did not become healthy"
  }
  sleep 1
done

# ── 5. Reload nginx ───────────────────────────────────
say "Reloading nginx"
"${SSH[@]}" "sudo nginx -t && sudo systemctl reload nginx"
echo "  reloaded"

# ── 6. Verify from outside ────────────────────────────
say "Verifying over the public internet"
for path in /api/health / /widget/chatflow-widget.iife.js; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -m 20 "https://chatflow.dctech.space$path" || echo FAIL)
  printf '  %-40s -> %s\n' "$path" "$code"
done

say "Deployed"
