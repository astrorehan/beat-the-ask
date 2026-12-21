# Build the storefront once. No private keys, platform validator tools or
# browser binaries enter the production image.
ARG NODE=node:22.23.5-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
FROM ${NODE} AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY web ./web
COPY shared ./shared
COPY assets ./assets
COPY audio ./audio
COPY scripts/build.mjs scripts/portable-kit.mjs scripts/arcade.mjs scripts/music.mjs scripts/precompress.mjs ./scripts/
RUN npm run build && node scripts/precompress.mjs && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM ${NODE}
WORKDIR /app
ENV NODE_ENV=production BTA_PREBUILT=1 HOST=0.0.0.0 PORT=4173 BTA_STORE=/data
RUN mkdir /data && chown node:node /data && chmod 700 /data
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY program/beat_the_ask.so ./program/
COPY assets/recordings.json assets/demo-files.json ./assets/
COPY shared ./shared
COPY server ./server
USER node
VOLUME /data
EXPOSE 4173
HEALTHCHECK --interval=60s --start-interval=3s --timeout=5s --start-period=30s --retries=3 CMD ["node","-e","require('node:http').get('http://127.0.0.1:'+process.env.PORT+'/api/health',r=>process.exit(r.statusCode===200?0:1))"]
CMD ["node","server/index.mjs"]
