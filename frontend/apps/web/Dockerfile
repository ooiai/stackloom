# syntax=docker/dockerfile:1.7

FROM node:26.15.0-bookworm-slim AS deps
WORKDIR /app/frontend

RUN npm install --global pnpm@12.29.0

COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml frontend/turbo.json ./
COPY frontend/packages ./packages
COPY frontend/apps/web/package.json ./apps/web/package.json

RUN --mount=type=cache,id=stackloom-pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --trust-lockfile

FROM deps AS builder

ENV NODE_ENV=production

COPY frontend/apps/web ./apps/web

RUN cp apps/web/.env.production apps/web/.env && \
    pnpm --filter @ooiai/stackloom-web build

FROM node:26.15.0-bookworm-slim AS runner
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
