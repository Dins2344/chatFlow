#!/usr/bin/env bash
#
# Provisions a bare Ubuntu EC2 instance to run ChatFlow.
# Run ON the instance:
#   curl -fsSL <this file> | bash    — or scp it over and `bash provision.sh`
#
# Idempotent: safe to re-run.

set -euo pipefail

DOMAIN="${CHATFLOW_DOMAIN:-chatflow.dctech.space}"
APP_DIR=/home/ubuntu/chatflow

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$1"; }

# ── Swap ──────────────────────────────────────────────
# A small instance running four services benefits from swap as a safety net
# against a transient spike OOM-killing a database. It is a cushion, not
# capacity: if the box swaps steadily, the instance is too small.
if ! swapon --show | grep -q .; then
  say "Creating 2G swap"
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
  # Prefer reclaiming cache over swapping out live database pages.
  sudo sysctl -w vm.swappiness=10
  echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf >/dev/null
else
  say "Swap already present — skipping"
fi

# ── Docker ────────────────────────────────────────────
if ! command -v docker >/dev/null 2>&1; then
  say "Installing Docker"
  sudo apt-get update -qq
  sudo apt-get install -y -qq ca-certificates curl gnupg
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
    | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update -qq
  sudo apt-get install -y -qq docker-ce docker-ce-cli containerd.io \
    docker-buildx-plugin docker-compose-plugin
  sudo usermod -aG docker ubuntu
  sudo systemctl enable --now docker
else
  say "Docker already installed — skipping"
fi

# ── nginx + certbot ───────────────────────────────────
# nginx runs on the HOST here, not in a container. Nothing else competes for
# ports 80/443 on this instance, and a host nginx keeps certbot's webroot
# challenge trivially simple.
if ! command -v nginx >/dev/null 2>&1; then
  say "Installing nginx and certbot"
  sudo apt-get install -y -qq nginx certbot
  sudo systemctl enable --now nginx
else
  say "nginx already installed — skipping"
fi

# ── Directories ───────────────────────────────────────
say "Creating application directories"
sudo mkdir -p "$APP_DIR" /var/www/certbot /usr/share/nginx/chatflow /home/ubuntu/backups
sudo chown -R ubuntu:ubuntu "$APP_DIR" /home/ubuntu/backups
sudo chown -R www-data:www-data /var/www/certbot /usr/share/nginx/chatflow

# ── Bootstrap nginx vhost (HTTP only) ─────────────────
# The real config is installed after the certificate exists — nginx will not
# start with an ssl_certificate directive pointing at a file that is not there
# yet, which is the usual chicken-and-egg failure in this setup.
say "Installing bootstrap nginx config (HTTP only, for the ACME challenge)"
sudo tee /etc/nginx/sites-available/chatflow >/dev/null <<NGINX
server {
    listen 80;
    server_name ${DOMAIN};

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 200 'ChatFlow: awaiting certificate issuance\n';
        add_header Content-Type text/plain;
    }
}
NGINX
sudo ln -sf /etc/nginx/sites-available/chatflow /etc/nginx/sites-enabled/chatflow
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# ── certbot renewal hook ──────────────────────────────
# Installed up front so the very first renewal reloads nginx. Its absence is
# exactly why the GaragePulse certificate silently went stale.
say "Installing certbot deploy hook"
sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh >/dev/null <<'HOOK'
#!/bin/sh
# Renewal writes new files to disk; nginx keeps the old certificate in memory
# until told otherwise. Without this reload the site serves an expired cert
# while /etc/letsencrypt looks perfectly healthy.
systemctl reload nginx 2>/dev/null || true
HOOK
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

say "Provisioning complete"
echo
echo "  Next:"
echo "    1. Point ${DOMAIN} at this instance's Elastic IP"
echo "    2. sudo certbot certonly --webroot -w /var/www/certbot -d ${DOMAIN}"
echo "    3. Install the TLS nginx config, upload chatflow.env, and start the stack"
echo
free -h | sed 's/^/  /'
