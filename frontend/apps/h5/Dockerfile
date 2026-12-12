# syntax=docker/dockerfile:1.7

FROM node:26.15.0-bookworm-slim AS deps
WORKDIR /app/frontend

RUN npm install --global pnpm@12.29.0

COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml frontend/turbo.json ./
COPY frontend/packages ./packages
COPY frontend/apps/h5/package.json ./apps/h5/package.json

RUN --mount=type=cache,id=stackloom-pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --trust-lockfile

FROM deps AS builder

ENV NODE_ENV=production

COPY frontend/apps/h5 ./apps/h5

RUN cp apps/h5/.env.production apps/h5/.env && \
    pnpm --filter @ooiai/stackloom-h5 build

FROM node:26.15.0-bookworm-slim AS runner
WORKDIR /app/frontend

LABEL maintainer="ooiai@gmail.com"
LABEL io.stackloom.app="h5"
LABEL io.stackloom.client-profile="STACKLOOM_H5"

ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=deps --chown=node:node /app/frontend/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/frontend/apps/h5/node_modules ./apps/h5/node_modules
COPY --from=builder --chown=node:node /app/frontend/apps/h5/dist ./apps/h5/dist
COPY --from=builder --chown=node:node /app/frontend/apps/h5/scripts/start-server.mjs ./apps/h5/scripts/start-server.mjs
COPY --from=builder --chown=node:node /app/frontend/apps/h5/.env ./apps/h5/.env

EXPOSE 3000

USER node

CMD ["node", "apps/h5/scripts/start-server.mjs"]
