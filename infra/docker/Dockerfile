# Production image (S-01). Digest-pinned Node 22 Alpine.
# Build: docker build -f infra/docker/Dockerfile -t stockwell:local .
# Run:   docker run --rm -p 3000:3000 --env-file .env stockwell:local

# ── deps ──────────────────────────────────────────────────────────────────────
FROM node:22-alpine@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32 AS deps
WORKDIR /app
ENV HUSKY=0
RUN corepack enable && corepack prepare pnpm@10.34.1 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# ── build ─────────────────────────────────────────────────────────────────────
FROM deps AS build
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN pnpm build

# ── production dependencies only ──────────────────────────────────────────────
FROM node:22-alpine@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32 AS prod-deps
WORKDIR /app
ENV HUSKY=0
RUN corepack enable && corepack prepare pnpm@10.34.1 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

# ── runtime ───────────────────────────────────────────────────────────────────
FROM node:22-alpine@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32 AS runtime
WORKDIR /app

RUN apk add --no-cache dumb-init wget \
  && addgroup -S stockwell && adduser -S stockwell -G stockwell

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=prod-deps --chown=stockwell:stockwell /app/node_modules ./node_modules
COPY --from=build --chown=stockwell:stockwell /app/dist ./dist
COPY --chown=stockwell:stockwell package.json ./

USER stockwell
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/v1/health/live || exit 1

# dumb-init as PID 1 so SIGTERM reaches Node (graceful shutdown / BullMQ drain).
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
