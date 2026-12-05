# Production image for apps/web (Next.js standalone server).
# Build from the repository root, because the web app imports workspace packages:
#   docker build -f apps/web/Dockerfile -t smsw-web .
# API_ORIGIN is read at build time (the /api/v1 rewrite is compiled into the
# routes manifest), so it must be passed as a build argument as well.

FROM oven/bun:1.4.4 AS bun

FROM node:22-slim AS build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json bun.lock bunfig.toml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/api-client/package.json packages/api-client/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
COPY packages/schemas/package.json packages/schemas/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN bun install --frozen-lockfile
COPY packages ./packages
COPY apps/web ./apps/web
ARG API_ORIGIN
ARG NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
ENV API_ORIGIN=$API_ORIGIN NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=$NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
RUN bun run --filter @sejuta/web build

FROM node:22-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /srv
COPY --from=build --chown=root:root /repo/apps/web/.next/standalone ./
COPY --from=build --chown=root:root /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=root:root /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
