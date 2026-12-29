FROM scratch AS npm-cache
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN --mount=from=npm-cache,target=/packages --mount=type=cache,id=portfolio-npm,target=/root/.npm \
    if [ -f /packages/packages.tar ]; then \
      tar -xf /packages/packages.tar -C /root/.npm && npm ci --offline --no-audit --no-fund; \
    else npm ci --prefer-offline --no-audit --no-fund; fi
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=80 DATA_DIR=/data
WORKDIR /app
COPY package*.json ./
COPY --from=build /app/dist ./dist
RUN --mount=type=cache,id=portfolio-npm,target=/root/.npm npm ci --offline --omit=dev --no-audit --no-fund
COPY backend ./backend
COPY src/data ./src/data
COPY src/assets ./src/assets
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s CMD node -e "fetch('http://127.0.0.1:80/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","backend/server.js"]
