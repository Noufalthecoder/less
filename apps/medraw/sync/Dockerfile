# Stage 1: compile TypeScript, then drop dev dependencies
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# Stage 2: run
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    MEDRAW_SYNC_HOST=0.0.0.0 \
    MEDRAW_SYNC_PORT=1234
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 1234
# Board documents live in memory while people are on them; cap the heap so a runaway cannot starve the VPS.
CMD ["node", "--max-old-space-size=256", "dist/index.js"]
