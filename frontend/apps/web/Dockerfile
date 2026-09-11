# syntax=docker/dockerfile:1.7

FROM node:24.14.0-bookworm-slim AS deps
WORKDIR /app/frontend

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0

RUN corepack enable && corepack prepare pnpm@11.17.0 --activate

COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml frontend/turbo.json ./
COPY frontend/packages ./packages
COPY frontend/apps/web/package.json ./apps/web/package.json

RUN --mount=type=cache,id=stackloom-pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --trust-lockfile

FROM node:24.14.0-bookworm-slim AS builder
WORKDIR /app/frontend

ENV NODE_ENV=production \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0

RUN corepack enable && corepack prepare pnpm@11.17.0 --activate

COPY --from=deps /app/frontend/node_modules ./node_modules
COPY --from=deps /app/frontend/apps/web/node_modules ./apps/web/node_modules
COPY frontend ./

RUN cp apps/web/.env.production apps/web/.env && \
    pnpm --filter @ooiai/stackloom-web build

FROM node:24.14.0-bookworm-slim AS runner
WORKDIR /app/frontend

LABEL maintainer="ooiai@gmail.com"
LABEL io.stackloom.app="web"
LABEL io.stackloom.client-profile="STACKLOOM_WEB"

ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=deps --chown=node:node /app/frontend/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/frontend/apps/web/node_modules ./apps/web/node_modules
COPY --from=builder --chown=node:node /app/frontend/apps/web/dist ./apps/web/dist
COPY --from=builder --chown=node:node /app/frontend/apps/web/scripts/start-server.mjs ./apps/web/scripts/start-server.mjs
COPY --from=builder --chown=node:node /app/frontend/apps/web/.env ./apps/web/.env

EXPOSE 3000

USER node

CMD ["node", "apps/web/scripts/start-server.mjs"]
