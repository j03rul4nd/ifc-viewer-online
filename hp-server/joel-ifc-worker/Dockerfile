# joel-ifc-worker: large_frag runner (see runner/index.mjs). Build context: this folder.
FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY runner/package.json runner/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY runner/index.mjs runner/convert.mjs runner/engine.mjs ./
# Non-root. /work is a named volume (compose.yaml): Docker copies this folder's owner
# into it the first time. /tmp is a tmpfs of the same uid.
RUN mkdir -p /work && chown 10001:10001 /work
USER 10001:10001
CMD ["node", "--max-old-space-size=128", "index.mjs"]
