# syntax=docker/dockerfile:1.7

FROM rust:1.94.0-bookworm AS builder
WORKDIR /src/stackloom/backend

ENV CARGO_BUILD_JOBS=4 \
    CARGO_INCREMENTAL=0 \
    RUST_MIN_STACK=16777216

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    protobuf-compiler \
    pkg-config \
    libpq-dev \
    libssl-dev && \
    rm -rf /var/lib/apt/lists/*

COPY backend ./
COPY --from=neocrates / /src/neocrates

RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/usr/local/cargo/git \
    --mount=type=cache,target=/src/stackloom/backend/target \
    cargo build --release -p monolith && \
    cp target/release/monolith /tmp/monolith

FROM debian:bookworm-slim AS runner
WORKDIR /app

LABEL maintainer="ooiai@gmail.com"
LABEL io.stackloom.app="backend"

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    libpq5 \
    libssl3 && \
    rm -rf /var/lib/apt/lists/* && \
    useradd --uid 10001 --create-home --shell /usr/sbin/nologin appuser

ENV ENV=prod

COPY --from=builder /tmp/monolith /app/monolith
COPY --chown=10001:10001 backend/config.yml.prod /app/config.prod.yml

USER 10001:10001

EXPOSE 6620

CMD ["/app/monolith"]
