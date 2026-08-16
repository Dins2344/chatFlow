# Build context MUST be the repository root, not server/:
#   docker build -f server/Dockerfile .
#
# This is a pnpm workspace. The previous version ran `npm install` against a
# single package.json, which cannot resolve workspace protocol dependencies or
# reuse the lockfile — it silently produced a different dependency tree from
# the one developed and tested against.

FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

# ─── Dependencies ────────────────────────────────────
# Manifests are copied before source so a source-only change reuses this layer.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json ./server/
COPY apps/dashboard/package.json ./apps/dashboard/
COPY packages/widget/package.json ./packages/widget/
# --frozen-lockfile fails the build if the lockfile is stale, rather than
# quietly resolving different versions than were tested.
RUN pnpm install --frozen-lockfile --filter @chatflow/server...

# ─── Build ───────────────────────────────────────────
FROM deps AS builder
COPY server ./server
RUN pnpm --filter @chatflow/server build

# ─── Production dependencies only ────────────────────
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json ./server/
RUN pnpm install --frozen-lockfile --prod --filter @chatflow/server...

# ─── Runtime ─────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app

# Run as a non-root user. The base image ships a `node` user for this.
ENV NODE_ENV=production

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/server/node_modules ./server/node_modules
COPY --from=builder --chown=node:node /app/server/dist ./server/dist
COPY --chown=node:node server/package.json ./server/

# Only used when STORAGE_DRIVER=local. On a multi-instance deployment set
# STORAGE_DRIVER=s3 — this directory is per-container and disappears on restart.
RUN mkdir -p /app/server/uploads && chown node:node /app/server/uploads

USER node
WORKDIR /app/server
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
