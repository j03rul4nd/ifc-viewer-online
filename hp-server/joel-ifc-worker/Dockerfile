# joel-ifc-worker: large_frag runner (see runner/index.mjs). Build context: this folder.
FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY runner/package.json runner/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY runner/index.mjs runner/convert.mjs runner/engine.mjs ./
# Non-root. /tmp is tmpfs; /work is a volume that takes this folder's owner (compose.yaml).
RUN mkdir /work && chown 10001:10001 /work
USER 10001:10001
CMD ["node", "--max-old-space-size=128", "index.mjs"]
