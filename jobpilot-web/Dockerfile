# ── Stage 1: Build client ─────────────────────────────────────────────────────
FROM node:20-alpine AS client-build
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ .
RUN npm run build

# ── Stage 2: Build server ─────────────────────────────────────────────────────
FROM node:20-alpine AS server-build
WORKDIR /server
COPY server/package*.json ./
RUN npm ci
COPY server/ .
RUN npm run build

# ── Stage 3: Production image with Playwright ─────────────────────────────────
FROM mcr.microsoft.com/playwright:v1.44.0-jammy

WORKDIR /app

# Copy server dist and node_modules
COPY --from=server-build /server/dist ./dist
COPY --from=server-build /server/node_modules ./node_modules

# Copy built client into the public folder that Fastify will serve
COPY --from=client-build /client/dist ./public

ENV PORT=3000
ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "dist/index.js"]
