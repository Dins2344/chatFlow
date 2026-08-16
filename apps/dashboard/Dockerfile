# Build context MUST be the repository root:
#   docker build -f apps/dashboard/Dockerfile .

FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

# ─── Dependencies ────────────────────────────────────
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/dashboard/package.json ./apps/dashboard/
COPY server/package.json ./server/
COPY packages/widget/package.json ./packages/widget/
RUN pnpm install --frozen-lockfile --filter @chatflow/dashboard...

# ─── Build ───────────────────────────────────────────
FROM deps AS builder
COPY apps/dashboard ./apps/dashboard
# Vite inlines VITE_* variables at BUILD time, not runtime — they must be
# passed as build args, and changing one requires rebuilding the image.
ARG VITE_DEMO_BOT_ID=""
ENV VITE_DEMO_BOT_ID=$VITE_DEMO_BOT_ID
RUN pnpm --filter @chatflow/dashboard build

# ─── Runtime ─────────────────────────────────────────
FROM nginx:alpine

COPY --from=builder /app/apps/dashboard/dist /usr/share/nginx/html
COPY <<EOF /etc/nginx/conf.d/default.conf
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    # SPA fallback: React Router owns /dashboard, /billing, /reset-password
    # and the rest, and none of them exist as files on disk.
    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api {
        proxy_pass http://server:4000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        # Without X-Forwarded-For the API's per-IP rate limiter sees only
        # nginx's address and buckets every visitor together.
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # The embeddable widget bundle, served by the API.
    location /widget {
        proxy_pass http://server:4000;
        proxy_set_header Host \$host;
    }
}
EOF

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
