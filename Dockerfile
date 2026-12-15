FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY package*.json index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
# Keep the client toolchain and the npm cache out of image layers.
RUN --mount=type=tmpfs,target=/app/node_modules --mount=type=tmpfs,target=/root/.npm \
    npm ci --no-fund --no-audit --ignore-scripts && npm run build

FROM node:26-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN --mount=type=tmpfs,target=/root/.npm npm ci --omit=dev --no-fund --no-audit --ignore-scripts
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/server ./src/server
COPY --from=build /app/src/shared ./src/shared
USER node
CMD ["node", "src/server/index.ts"]
