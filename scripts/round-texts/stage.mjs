// The browser of the text test: a clean one for each world, with its storage
// written before the app opens, and the engines that take time replaced by ones
// that stop where a screen needs them (window.__fake). Everything else is the app.

import { createRequire } from 'node:module'
import { world } from './data.mjs'

const { chromium } = createRequire(import.meta.url)('playwright-core')
export const ORIGIN = process.env.ROUND_ORIGIN ?? 'http://127.0.0.1:3473'
const Q = 'preview=pricing&round=1', SRC = '/src/components/workspace/sections/round/'
export const HEIGHT = { 320: 568, 390: 844, 640: 400, 768: 1024, 1280: 800, 1440: 900 }

/** A module of the app with some of its exports changed; the rest is the real one. */
const FAKES = [
  [/sections\/round\/engine\.ts(\?t=\d+)?$/, `import { engine as real } from '${SRC}engine.ts?real'
    const how = (name) => (window.__fake?.engine ?? {})[name] ?? window.__fake?.engine?.['*'] ?? 'hang', never = () => new Promise(() => {})
    const end = (h, onStep) => { if (h === 'hang') { onStep('rules', 100); onStep('model', 30); return never() } if (h === 'start') { onStep('rules', 5); return never() } if (h === 'boom') throw new Error('x'); return h }
    export const engine = { ...real, open: async (f, s) => (how(f.name) === 'opening' ? never() : real.open(f, s)), prepare: async (o) => end(how(o.opened.file.name), o.onStep), make: async (p, d, o) => end(window.__fake?.make ?? 'hang', o.onStep) }`],
  [/sections\/round\/clash\/engine\.ts(\?t=\d+)?$/, `import { engine as real } from '${SRC}clash/engine.ts?real'
    export const engine = { ...real, run: async (i) => { if (window.__fake?.clash === 'fail') throw new Error('x'); i.onProgress({ step: 'read', pct: 35, name: i.project.deliveries[0].fileName }); return new Promise(() => {}) } }`],
  [/workspace\/example\/example\.ts(\?t=\d+)?$/, `export * from '/src/lib/workspace/example/example.ts?real'
    export const addExample = async (w, o) => { if (window.__fake?.example === 'fail') throw new Error('x'); o.onStep(42); return new Promise(() => {}) }
    export const removeExample = async () => false`],
  [/workspace\/round\/prepare\.ts(\?t=\d+)?$/, `export * from '/src/lib/workspace/round/prepare.ts?real'
    export const makeRound = async () => (window.__fake?.again === 'fail' ? null : new Promise(() => {}))`],
]
/** The embedded viewer without its engine: it answers what a screen needs to be seen. */
const VIEWER = `<!doctype html><body style="margin:0;background:#dcdad4"><script>
  const say = (m) => parent.postMessage({ source: 'ifc-validator', ...m }, location.origin), how = parent.__fake?.viewer ?? 'ok'
  addEventListener('message', (e) => { const { type, requestId } = e.data ?? {}; if (!requestId || how === 'hang') return
    if (/load/.test(type)) say(how === 'fail' ? { type: 'model-error', requestId, message: 'x' } : { type: 'model-loaded', requestId, modelId: 'm' + requestId })
    else say({ type: 'result', requestId, ok: true, data: { found: how === 'none' ? 0 : 1, of: 1, drawn: 1 } }) })
  say({ type: 'ready' })</script>`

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
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-GB', reducedMotion: 'reduce' }), page = await ctx.newPage()
  await page.goto(`${ORIGIN}/round/`, { waitUntil: 'load' })
  await fill(page, world(kind)); await page.close()
  return ctx
}

/** A page on a screen, in a language. `s`: a line of ./screens. */
export async function openScreen(ctx, s, { lang, theme = 'light', width = 1280, height }) {
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)))
  await page.setViewportSize({ width, height: height ?? HEIGHT[width] ?? 800 })
  // Not page.route(): it turns the cache of the browser off, and every screen would load the app again.
  const cdp = await ctx.newCDPSession(page), send = (id, type, body) => cdp.send('Fetch.fulfillRequest', { requestId: id, responseCode: 200, responseHeaders: [{ name: 'content-type', value: type }], body: Buffer.from(body).toString('base64') }).catch(() => {})
  cdp.on('Fetch.requestPaused', ({ requestId, request }) => {
    const fake = FAKES.find(([url]) => url.test(request.url))
    if (fake) void send(requestId, 'text/javascript', fake[1]); else if (/\?embed=1/.test(request.url)) void send(requestId, 'text/html', VIEWER); else void cdp.send('Fetch.continueRequest', { requestId }).catch(() => {})
  })
  await cdp.send('Fetch.enable', { patterns: ['*/round/engine.ts*', '*/clash/engine.ts*', '*/example/example.ts*', '*/round/prepare.ts*', '*?embed=1*'].map((urlPattern) => ({ urlPattern })) })
  await page.addInitScript(({ lang, theme, fake, blocked, hang, full, old }) => {
    if (window !== top) return
    window.__fake = fake ?? {}
    try { localStorage.setItem('ifc-locale', lang); localStorage.setItem('ifc-theme', theme); localStorage.setItem('lp-theme', theme) } catch { /* about:blank */ }
    if (blocked) indexedDB.open = () => { throw new DOMException('blocked', 'SecurityError') }
    if (hang) { const open = indexedDB.open.bind(indexedDB); indexedDB.open = (n, v) => (n === hang ? {} : v === undefined ? open(n) : open(n, v)) }
    if (full) { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^ifc:workspace/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v) }; const tx = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (s, m, o) { if (m === 'readwrite') throw new DOMException('full', 'QuotaExceededError'); return tx.call(this, s, m, o) } }
    if (old) delete window.CompressionStream
  }, { lang, theme, ...s.env })
  if (s.url) await page.goto(`${ORIGIN}${typeof s.url === 'function' ? await s.url(page, { lang }) : s.url}`, { waitUntil: 'load' })
  else {
    await page.goto(`${ORIGIN}/workspace${s.path ? `/${s.path}` : ''}${s.path?.includes('?') ? '&' : '?'}${Q}`, { waitUntil: 'domcontentloaded' })
    await page.locator('main h1').first().waitFor({ timeout: 60_000 })
  }
  await settle(page, s.busy)
  if (s.act) { await s.act(page, { lang, width }); await settle(page, s.busy) }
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
