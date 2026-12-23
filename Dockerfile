# syntax=docker/dockerfile:1

# Dependencies stage
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Build stage
FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Canonical links, sitemap and robots are fixed at build time. Leave empty for the live shop;
# any other host (dev, staging) is built as noindex.
ARG SITE_URL=
ENV SITE_URL=$SITE_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Runner stage
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
EXPOSE 3000

# Copy standalone output
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

# Next writes its prerender cache under .next at runtime, so the node user must own it.
RUN mkdir -p .next/cache && chown node:node .next/cache

# Next writes its page cache next to the server; the node user must own that folder.
RUN mkdir -p .next/cache && chown -R node:node .next

USER node

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r => { if (r.status >= 500) process.exit(1); }).catch(() => process.exit(1))"

CMD ["node", "server.js"]
