// The browser of the text test: a clean one for each world, with its storage
// written before the app opens, and the engines that take time replaced by ones
// that stop where a screen needs them (window.__fake). Everything else is the app.

import { createServer, request } from 'node:http'
import { createRequire } from 'node:module'
import { world } from './data.mjs'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const APP = process.env.ROUND_ORIGIN ?? 'http://127.0.0.1:3473'
const Q = 'preview=pricing&round=1', SRC = '/src/components/workspace/sections/round/'
export const HEIGHT = { 320: 568, 390: 844, 640: 400, 768: 1024, 1280: 800, 1440: 900 }

/** A module of the app with some of its exports changed; the rest is the real one. */
const FAKES = [
  [/sections\/round\/engine\.ts$/, `import { engine as real } from '${SRC}engine.ts?real'
    const how = (name) => (window.__fake?.engine ?? {})[name] ?? window.__fake?.engine?.['*'] ?? 'hang', never = () => new Promise(() => {})
    const end = (h, onStep) => { if (h === 'hang') { onStep('rules', 100); onStep('model', 30); return never() } if (h === 'start') { onStep('rules', 5); return never() } if (h === 'boom') throw new Error('x'); return h }
    export const engine = { ...real, open: async (f, s) => (how(f.name) === 'opening' ? never() : real.open(f, s)), prepare: async (o) => end(how(o.opened.file.name), o.onStep), make: async (p, d, o) => end(window.__fake?.make ?? 'hang', o.onStep) }`],
  [/sections\/round\/clash\/engine\.ts$/, `import { engine as real } from '${SRC}clash/engine.ts?real'
    export const engine = { ...real, run: async (i) => { if (window.__fake?.clash === 'fail') throw new Error('x'); i.onProgress({ step: 'read', pct: 35, name: i.project.deliveries[0].fileName }); return new Promise(() => {}) } }`],
  [/workspace\/example\/example\.ts$/, `export * from '/src/lib/workspace/example/example.ts?real'
    export const addExample = async (w, o) => { if (window.__fake?.example === 'fail') return null; o.onStep(42); return new Promise(() => {}) }
    export const removeExample = async () => false`],
  [/workspace\/round\/prepare\.ts$/, `export * from '/src/lib/workspace/round/prepare.ts?real'
    export const makeRound = async () => (window.__fake?.again === 'fail' ? null : new Promise(() => {}))`],
]
/** The embedded viewer without its engine: it answers what a screen needs to be seen. */
const VIEWER = `<!doctype html><body style="margin:0;background:#dcdad4"><script>
  const say = (m) => parent.postMessage({ source: 'ifc-validator', ...m }, location.origin), how = parent.__fake?.viewer ?? 'ok'
  addEventListener('message', (e) => { const { type, requestId } = e.data ?? {}; if (!requestId || how === 'hang') return
    if (/load/.test(type)) say(how === 'fail' ? { type: 'model-error', requestId, message: 'x' } : { type: 'model-loaded', requestId, modelId: 'm' + requestId })
    else say({ type: 'result', requestId, ok: true, data: { found: how === 'none' ? 0 : 1, of: 1, drawn: 1 } }) })
  say({ type: 'ready' })</script>`

/** In front of `vite`: what was served once is not asked for again, so a screen opens in a second and not in six; the fakes; and no reload when somebody saves a file. */
async function front() {
  const kept = new Map(), ask = (path) => new Promise((res, rej) => request(`${APP}${path}`, (r) => { const l = []; r.on('data', (d) => l.push(d)); r.on('end', () => res([r.statusCode, r.headers['content-type'] ?? '', Buffer.concat(l)])) }).on('error', rej).end())
  const server = createServer(async (q, r) => {
    const path = q.url, fake = FAKES.find(([url]) => url.test(path.split('?')[0]) && !/[?&]real/.test(path)), page = !/\.\w+(\?|$)|^\/@|\/node_modules\//.test(path)
    try {
      let got = /[?&]embed=1/.test(path) ? [200, 'text/html', VIEWER] : fake ? [200, 'text/javascript', fake[1]] : await (kept.get(path) ?? kept.set(path, ask(path)).get(path))
      if (path.startsWith('/@vite/client')) got = [200, got[1], `const WebSocket = class { addEventListener() {} send() {} close() {} };${got[2]}`]
      if (got[0] !== 200) kept.delete(path)
      r.writeHead(got[0], { 'content-type': got[1], 'cache-control': page || got[0] !== 200 ? 'no-store' : 'max-age=86400, immutable' }).end(got[2])
    } catch { kept.delete(path); r.writeHead(502).end() }
  })
  await new Promise((go) => server.listen(0, '127.0.0.1', go)); server.unref()
  return `http://127.0.0.1:${server.address().port}`
}
export const ORIGIN = await front()

export const launch = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--force-color-profile=srgb'] })

async function fill(page, w) {
  await page.evaluate(async (w) => {
    const c = Object.assign(document.createElement('canvas'), { width: 640, height: 400 }), g = c.getContext('2d')
    g.fillStyle = '#dcdad4'; g.fillRect(0, 0, 640, 400); g.fillStyle = '#0a8481'; g.fillRect(200, 120, 240, 160)
    const picture = c.toDataURL('image/jpeg', 0.6), value = (v) => (v === '@picture' ? picture : v === '@file' ? new Blob(['ISO-10303-21;']) : v)
    const { causesOf } = await import('/src/lib/workspace/round-clash/causes.ts')
    for (const [k, v] of Object.entries(w.local)) localStorage.setItem(k, v)
    for (const [name, version, stores, rows] of w.dbs) await new Promise((res, rej) => {
      const q = indexedDB.open(name, version)
      q.onupgradeneeded = () => { for (const [s, keyPath] of stores) if (!q.result.objectStoreNames.contains(s)) q.result.createObjectStore(s, keyPath ? { keyPath } : undefined) }
      q.onerror = () => rej(q.error)
      q.onsuccess = () => {
        const t = q.result.transaction(stores.map(([s]) => s), 'readwrite')
        for (const [s, l] of Object.entries(rows)) for (const [key, v] of l) { if (v?.causes === null) v.causes = causesOf(v.clashes, v.sides); key === null ? t.objectStore(s).put(value(v)) : t.objectStore(s).put(value(v), key) }
        t.oncomplete = () => { q.result.close(); res() }; t.onabort = () => rej(t.error)
      }
    })
  }, w)
}

/** One context per world: they share nothing, and leave nothing on the disk. */
export async function openWorld(browser, kind) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-GB', serviceWorkers: 'block', reducedMotion: 'reduce' }), page = await ctx.newPage()
  await page.goto(`${ORIGIN}/round/`, { waitUntil: 'load' })
  await fill(page, world(kind)); await page.close()
  return ctx
}

/** A screen that needs nothing but its address, so the page of the one before can go there. */
export const isPlain = (s) => !s.act && !s.env && !s.url

/** To another screen without loading the app again. */
export async function goScreen(page, s, width) {
  await page.setViewportSize({ width, height: HEIGHT[width] ?? 800 })
  // By a screen of another kind: what a page remembers of itself starts again.
  for (const path of ['settings', s.path ?? '']) {
    await page.evaluate((url) => { history.pushState(null, '', url); dispatchEvent(new PopStateEvent('popstate')); scrollTo(0, 0) }, `/workspace${path ? `/${path}` : ''}${path.includes('?') ? '&' : '?'}${Q}`)
    await page.waitForTimeout(80)
  }
  await page.locator('main :is(h1, header)').first().waitFor({ timeout: 40_000 }); await settle(page, s.busy)
}

/** A page on a screen, in a language. `s`: a line of ./screens. */
export async function openScreen(ctx, s, { lang, theme = 'light', width = 1280, height }) {
  const page = await ctx.newPage(), errors = []
  page.setDefaultTimeout(12_000)
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)))
  await page.setViewportSize({ width, height: height ?? HEIGHT[width] ?? 800 })
  await page.addInitScript(({ lang, theme, fake, blocked, hang, full, old }) => {
    if (window !== top) return
    window.__fake = fake ?? {}
    try { localStorage.setItem('ifc-locale', lang); localStorage.setItem('ifc-theme', theme); localStorage.setItem('lp-theme', theme) } catch { /* about:blank */ }
    if (blocked) indexedDB.open = () => { throw new DOMException('blocked', 'SecurityError') }
    if (hang) { const open = indexedDB.open.bind(indexedDB); indexedDB.open = (n, v) => (n === hang ? {} : v === undefined ? open(n) : open(n, v)) }
    if (full) { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^ifc:workspace/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v) }; IDBObjectStore.prototype.put = IDBObjectStore.prototype.add = function () { try { this.transaction.abort() } catch { /* already */ } return {} } }
    if (old) delete window.CompressionStream
  }, { lang, theme, ...s.env })
  if (s.url) await page.goto(`${ORIGIN}${typeof s.url === 'function' ? await s.url(page, { lang }) : s.url}`, { waitUntil: 'load', timeout: 60_000 })
  else {
    await page.goto(`${ORIGIN}/workspace${s.path ? `/${s.path}` : ''}${s.path?.includes('?') ? '&' : '?'}${Q}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.locator('main :is(h1, header)').first().waitFor({ timeout: 40_000 })
  }
  await settle(page, s.busy)
  if (s.act) { try { await s.act(page, { lang, width }) } catch (e) { throw Object.assign(e, { page }) } await settle(page, s.busy) }
  return { page, errors }
}

/** The letters are there and nothing moves any more. `busy`: the screen is the one that waits. */
export const settle = (page, busy = false, quiet = 220) => page.evaluate(async ({ busy, quiet }) => {
  const look = () => `${document.body.innerText.length}|${document.querySelectorAll('*').length}|${document.documentElement.scrollHeight}|${[...document.fonts].filter((f) => f.status === 'loading').length}`
  let was = '', since = performance.now()
  const start = since
  for (;;) {
    await new Promise((r) => setTimeout(r, 40))
    const now = look(), t = performance.now()
    if (now !== was || (!busy && document.querySelector('[aria-busy="true"]')) || document.fonts.status === 'loading') { was = now; since = t }
    if (t - since > quiet || t - start > 9000) break
  }
  await document.fonts.ready
}, { busy, quiet })

/** Files let go over the page, as a person does. */
export const dropFiles = (page, files) => page.evaluate((files) => {
  const dt = new DataTransfer()
  for (const [name, text] of files) dt.items.add(new File([text], name))
  document.querySelector('main').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
}, files)
export const dragOver = (page) => page.evaluate(() => {
  const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.ifc'))
  const go = () => document.querySelector('main').dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }))
  go(); setInterval(go, 200)
})
