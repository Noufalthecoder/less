# syntax=docker/dockerfile:1.7
# LESS. web (Next.js standalone). Build context = repo root:
#   docker build -f infra/docker/web.Dockerfile -t less/web .
# Requires `output: "standalone"` in apps/web/next.config.ts.

ARG NODE_VERSION=22

# ---------------------------------------------------------------- deps
FROM node:${NODE_VERSION}-alpine AS base
RUN apk add --no-cache libc6-compat && corepack enable
ENV PNPM_HOME=/pnpm \
    NEXT_TELEMETRY_DISABLED=1
ENV PATH="${PNPM_HOME}:${PATH}"
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/ packages/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    if [ -f pnpm-lock.yaml ]; then FROZEN=--frozen-lockfile; else FROZEN=; fi; \
    pnpm install $FROZEN --filter @less/web...

# ---------------------------------------------------------------- build
FROM deps AS builder
ARG NEXT_PUBLIC_API_URL=https://localhost/api/v1
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
COPY apps/web/ apps/web/
RUN pnpm --filter @less/web build

# ---------------------------------------------------------------- runtime
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 10001 less && adduser -S -u 10001 -G less less
WORKDIR /app
COPY --from=builder --chown=less:less /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=less:less /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=less:less /repo/apps/web/public ./apps/web/public
USER less
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
