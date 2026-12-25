# Deployment — Cloudflare Pages

> **Updated 2026-12-05.** Production is served by **Cloudflare Pages** (project
> `ifc-viewer-online`) and deployed **manually from a local machine**. Pushing to `main`
> does not deploy anything.

## Stack

- Vite 6 + React 18 + TypeScript, `base: '/'` in `vite.config.ts`
- Site: Cloudflare Pages at `https://www.ifcvieweronline.eu/`
- Demo models: the `ifc-viewer-models` Cloudflare Worker (not part of the Pages upload)
- Unknown addresses answer 404 (`cf-pages/not-found.mjs`), so nothing falls back to `index.html`.
  A page with a file needs nothing; a route only `App.tsx` draws needs a line in
  `cf-pages/routes.mjs`. `scripts/seo/pages-routes.test.ts` and `prepare.mjs` both check it.

## Deploy the site

1. Put the production variables in `.env.production.local` (gitignored, see
   `.env.example`). `VITE_POSTHOG_KEY` is required: `cf-pages/prepare.mjs` refuses to
   deploy a build with no analytics key (set `ALLOW_NO_ANALYTICS=1` only on purpose).
2. Build and deploy in one command:

   ```bash
   npm run build && npm run deploy:pages
   ```

   `deploy:pages` runs `cf-pages/prepare.mjs` (drops the demo models from `dist/`,
   writes `_redirects` and `_headers` from `vercel.json`, which stays the single source
   for redirects and headers) and then `wrangler pages deploy`.
3. Before deploying, check that the generated pages are there, for example
   `dist/de/preise/index.html`. If it is missing, the SEO generators did not run and
   the build is incomplete.
4. After deploying, check production:

   ```bash
   curl -I https://www.ifcvieweronline.eu/
   curl -I https://www.ifcvieweronline.eu/de/preise/
   ```

Never run two builds into the same `dist/` at once.

## Deploy the demo models

Files in `public/models/` are published to the models Worker, separately from the site:

```bash
npm run deploy:models
```

Run it after adding or changing a model. `_redirects` points `/models/*` at the Worker.

## History

Until November 2026 the site was deployed by **Vercel** from `main` (and before
June 2026 by GitHub Pages under `/ifc-viewer-online/`). Notes below that mention
those hosts are kept as historical context for the bugs they document; the root
causes apply on any static host.

---

## IFC loading pipeline

Full reference: [`MODEL_LOADING.md`](./MODEL_LOADING.md) (D-29). What matters for a deployment:

```
Upload dialog · drop · demo · ?model= · SDK
  └─ LoadManager job (src/lib/loading/)
       ├─ download            fetch, byte progress; File.lastModified = Last-Modified or 0
       ├─ OPFS cache lookup   key v3:name:size:lastModified + content fingerprint
       ├─ IfcConvertPool → ifc-parser.worker.ts  ← Web Worker (ES module, separate bundle)
       │    ├─ @thatopen/fragments IfcImporter
       │    └─ web-ifc WASM   (loaded from BASE_URL)
       └─ viewer.loadFragments → fragments worker (fetched at viewer start, see below)
```

### Worker

The IFC parser runs entirely off the main thread in `src/workers/ifc-parser.worker.ts`.
Vite builds it as an independent ES module chunk in `dist/assets/ifc-parser.worker-HASH.js`.
`IfcConvertPool` may start several instances of that one script over a session. It
recycles a worker after a large file and reaps idle ones after 60 s, so the chunk and
the WASM are fetched once and then served from the HTTP cache.

### Fragments worker (third-party fetch)

`viewer.ts` initialises fragments with `OBC.FragmentsManager.getWorker()`, which
fetches `https://unpkg.com/@thatopen/fragments@<version>/dist/worker/worker.mjs` when
the viewer starts. That is the one runtime script the app does not serve itself.
An unpkg outage or a blocked CDN means no model can attach: conversion succeeds and the
load fails at `attach`. Self-hosting it is listed in `MODEL_LOADING.md` §13.

### Serving IFC for `?model=` / `ifcviewer:load`

The model host needs CORS (see `EMBED_URL_PARAMS.md`). It should also send a
`Last-Modified` header. The fetched `File` takes its `lastModified` from it (or 0), and
that value is part of the OPFS cache key, so a stable header lets repeat visits skip
conversion. A header that changes on every request (some dynamic endpoints) makes
every load a cache miss.

### WASM

`web-ifc.wasm` and `web-ifc-mt.wasm` are copied to `dist/` root by the `copy-web-ifc-wasm`
Vite plugin (see `vite.config.ts`). At runtime the worker loads them via:

```ts
importer.wasm = { path: import.meta.env.BASE_URL, absolute: true }
// → /web-ifc.wasm  (BASE_URL is '/'; it was /ifc-viewer-online/ on the old GitHub Pages host)
```

`forceSingleThread: true` is passed to `IfcAPI.Init` so only the ST WASM is used,
avoiding Emscripten pthread sub-workers (which would fail inside a nested ES module worker).

### COEP/COOP

`vercel.json` (and so the generated `_headers`) does not declare COOP/COEP response headers, so `coi-serviceworker.js`
(in `public/` → `dist/`) is registered in `index.html` and injects
`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`
on the fly, satisfying SharedArrayBuffer requirements without server-side headers. (This is the
same mechanism the project used on GitHub Pages, which could not set custom headers at all.) If
you ever move cross-origin isolation to real headers, add them in `vercel.json` (copied to `_headers` on deploy) and the service
worker becomes redundant.

---

## Production bug fixed — 2026-05-09

### Symptom

```
[IFC Loader] Load failed: IFC parsing failed: Parser worker script error: undefined
```

Only on GitHub Pages. Worked fine in `localhost`.

### Root cause

`vite.config.ts` had:

```js
worker: {
  format: 'es',
  rollupOptions: { external: ['three'] },  // BUG
}
```

`external: ['three']` told Rollup **not** to bundle `three` into the worker chunk.
The built worker file therefore started with:

```js
import { ... } from 'three';   // unresolvable in a browser Web Worker
```

A browser Web Worker has no `node_modules`, no module resolver, and no import map
for bare specifiers. When the browser tried to load the worker module it could not
resolve `'three'` and the worker failed to start before executing any user code.
Chrome fires an `ErrorEvent` with `message: ""` / `undefined` for this class of
failure — hence the useless `undefined` in the error string.

**Why it worked in dev:** Vite's dev server resolves all imports through its own
middleware (including inside workers). `three` was available transparently. In the
production build the worker is a self-contained Rollup bundle, so externals are fatal.

### Fix

Removed `rollupOptions: { external: ['three'] }` from the `worker` config in
`vite.config.ts`. Rollup now bundles `three` inline into the worker chunk
(`ifc-parser.worker-HASH.js`, ~4.2 MB). The worker loads and initialises correctly.

### Files changed

| File | Change |
|---|---|
| `vite.config.ts` | Removed `worker.rollupOptions.external: ['three']` |
| `src/lib/loader.ts` | Improved `errorHandler` to include `filename`, `lineno`, `colno` and a fallback message when `e.message` is empty *(2026-09: worker error handling now lives in `src/lib/loading/ifc-convert-pool.ts`, which classifies a worker that fails to start as `worker-init` and one that dies as `worker-crash`, and retries once on a fresh worker)* |

### Verification

After `npm run build`, confirm:

```sh
# No bare 'three' import in the worker bundle:
grep "from 'three'" dist/assets/ifc-parser.worker-*.js
# → (no output)

# WASM files present in dist root:
ls dist/*.wasm
# → web-ifc.wasm  web-ifc-mt.wasm
```
