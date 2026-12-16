# joel-ifc-worker: large_frag runner (see runner/index.mjs). Build context: this folder.
FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY runner/package.json runner/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY runner/index.mjs runner/convert.mjs ./
# Non-root; /work and /tmp are tmpfs owned by this uid (compose.yaml).
USER 10001:10001
CMD ["node", "--max-old-space-size=128", "index.mjs"]
