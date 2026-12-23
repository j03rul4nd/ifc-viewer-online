// Real E57 files in the real viewer: how many points, where, how fast, how much
// memory, whether the page stays alive meanwhile, and whether a measure sticks.
//   node scripts/e2e/e57-open.mjs <outDir> <baseUrl> <file.e57> [more.e57…]
// Env: MODEL=/path.ifc (default FZK-Haus), MOBILE=1, VIA=drop|url, BENCH=1 (time the worker alone).
// Needs the DEV server: it reads the stores and window.__measure.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, openAsBlob, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, join } from 'node:path'

const [OUT, BASE, ...FILES] = process.argv.slice(2)
const MODEL = process.env.MODEL ?? '/models/fzk-haus/AC20-FZK-Haus-vielha.ifc'
const mobile = !!process.env.MOBILE
const via = process.env.VIA ?? 'drop'
mkdirSync(OUT, { recursive: true })

// A plain file host with CORS, for the ?scan= route.
const host = createServer(async (req, res) => {
  const f = FILES[Number(new URL(req.url, 'http://x').pathname.split('/')[1])]
  res.setHeader('access-control-allow-origin', '*')
  if (!f) { res.statusCode = 404; res.end(); return }
  const blob = await openAsBlob(f)
  res.setHeader('content-length', blob.size)
  for await (const part of blob.stream()) if (!res.write(part)) await new Promise((r) => res.once('drain', r))
  res.end()
}).listen(0)
const port = host.address().port

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const cdp = await browser.newBrowserCDPSession()
/** Working set of the page's renderer process (its workers live there too), MB. */
async function rendererMb() {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo')
  const pids = processInfo.filter((p) => p.type === 'renderer').map((p) => p.id)
  const out = execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pids.join(',')} | Measure-Object WorkingSet64 -Maximum).Maximum`]).toString()
  return Math.round(Number(out) / 1048576)
}

for (let n = 0; n < FILES.length; n++) {
  const file = FILES[n], name = basename(file), tag = `${name.replace(/\W+/g, '-')}${mobile ? '-mobile' : ''}${via === 'url' ? '-url' : ''}`
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'en-GB' }
    : { viewport: { width: 1366, height: 800 }, locale: 'en-GB' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log(tag, 'PAGE ERROR', e.message.slice(0, 200)))
  const scan = via === 'url' ? `&scan=${encodeURIComponent(`http://localhost:${port}/${n}/${name}`)}` : ''
  await page.goto(`${BASE}/?lang=en&validate=0&model=${encodeURIComponent(MODEL)}${scan}`, { timeout: 240_000, waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__layerQA && window.__measure?.camera, null, { timeout: 240_000 })
  if (via === 'drop') await page.waitForTimeout(12_000)
  const before = await rendererMb()

  // Longest gap between two animation frames while the scan loads.
  await page.evaluate(() => {
    let last = performance.now(); window.__gaps = []
    const tick = () => { const t = performance.now(); window.__gaps.push(t - last); last = t; requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })
  const t0 = Date.now()
  if (via === 'drop') {
    await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'qa-in'; i.style.display = 'none'; document.body.appendChild(i) })
    await page.setInputFiles('#qa-in', file)
    await page.evaluate(() => {
      const dt = new DataTransfer(); dt.items.add(document.getElementById('qa-in').files[0])
      for (const type of ['dragenter', 'drop']) window.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }))
    })
  }
  const clouds = () => page.evaluate(async () => {
    const { usePointCloudStore } = await import('/src/stores/pointCloudStore.ts')
    return usePointCloudStore.getState().clouds.map(({ status, errorKey, pointCount, declaredCount, truncated, format, attributes, frame, alignment }) =>
      ({ status, errorKey, pointCount, declaredCount, truncated, format, attributes, frame, rung: alignment?.rung, scale: alignment?.scale }))
  })
  let peak = before, state = [], first = null
  for (const end = Date.now() + 420_000; Date.now() < end;) {
    state = await clouds()
    if (first === null && state[0]?.pointCount > 0) first = Date.now() - t0
    peak = Math.max(peak, await rendererMb())
    if (state[0] && state[0].status !== 'parsing') break
    if (state.length === 0 && Date.now() - t0 > 60_000) break
    await page.waitForTimeout(150)
  }
  const ms = Date.now() - t0
  const gaps = await page.evaluate(() => { const g = window.__gaps.slice().sort((a, b) => b - a); return g.slice(0, 5).map(Math.round) })
  await page.waitForTimeout(5000)
  console.log(tag, JSON.stringify({
    seconds: +(ms / 1000).toFixed(1), firstPointsS: first && +(first / 1000).toFixed(1), MBs: +(statSync(file).size / 1e6 / (ms / 1000)).toFixed(0),
    Mpts: +((state[0]?.pointCount ?? 0) / 1e6 / (ms / 1000)).toFixed(2), rendererMbBefore: before, peakMb: peak, afterMb: await rendererMb(), longestFramesMs: gaps,
  }))
  console.log(tag, 'cloud', JSON.stringify(state))
  console.log(tag, 'placement', JSON.stringify(await page.evaluate(() => window.__layerQA.measure())))
  console.log(tag, 'toasts', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="status"],[role="alert"]')].map((e) => e.textContent.trim().slice(0, 160)).filter(Boolean))))
  await page.screenshot({ path: join(OUT, `${tag}-with-ifc.png`) })

  if (state[0]?.status === 'ready') {
    // Look at the scan from a corner, aim at points the GPU holds, and pick there
    // the way the measure tool does. No model id means the cloud, not the IFC.
    await page.evaluate(async () => {
      const [m] = await window.__layerQA.measure(), y = m.groundY, r = 9
      await window.__measure.controls().setLookAt(m.centre.x - r, y + r * 0.7, m.centre.z + r, m.centre.x, y + 1, m.centre.z, false)
    })
    await page.waitForTimeout(6000)
    await page.screenshot({ path: join(OUT, `${tag}-scan.png`) })
    const measured = await page.evaluate(async () => {
      const m = window.__measure, points = []
      m.scene().traverse((o) => { if (o.isPoints && o.geometry?.attributes.position && o.visible) points.push(o) })
      const canvas = document.querySelector('canvas'), box = canvas.getBoundingClientRect(), hits = []
      const V = m.camera().position.constructor
      for (let i = 0; i < 400 && hits.length < 12; i++) {
        const o = points[(i * 7) % points.length], pos = o.geometry.attributes.position
        const p = new V().fromBufferAttribute(pos, (i * 131) % Math.min(pos.count, 2000)).applyMatrix4(o.matrixWorld)
        const at = m.picker.project(p)
        if (!at || at.x < box.left + 20 || at.x > box.right - 60 || at.y < box.top + 20 || at.y > box.bottom - 20) continue
        const hit = await m.picker.pick(at.x, at.y, { snaps: null }).catch(() => null)
        hits.push({ cloud: !!hit && hit.modelId === null && hit.map === null, off: hit ? +hit.surfacePoint.distanceTo(p).toFixed(3) : null, p: hit?.surfacePoint })
      }
      const on = hits.filter((h) => h.cloud), first = on[0], last = on[on.length - 1]
      return { aimed: hits.length, onCloud: on.length, offsets: on.map((h) => h.off), metres: first && last ? +first.p.distanceTo(last.p).toFixed(3) : null }
    })
    console.log(tag, 'pick', JSON.stringify(measured))
  }
  if (process.env.BENCH) {
    // The worker on its own: what the decoder costs without the viewer's share.
    await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'qa-bench'; i.style.display = 'none'; document.body.appendChild(i) })
    await page.setInputFiles('#qa-bench', file)
    console.log(tag, 'worker', JSON.stringify(await page.evaluate(async (format) => {
      const f = document.getElementById('qa-bench').files[0]
      const w = new Worker('/src/workers/point-cloud.worker.ts?worker_file&type=module', { type: 'module' })
      const once = () => new Promise((resolve) => {
        const t0 = performance.now(); let header = 0
        w.onmessage = ({ data }) => {
          if (data.type === 'header') { header = performance.now(); w.postMessage({ type: 'budget', id: 'b', maxPoints: 1e9 }) }
          if (data.type === 'error') resolve({ error: data.errorKey })
          if (data.type === 'done') { const s = (performance.now() - header) / 1000; resolve({ points: data.pointCount, headerMs: Math.round(header - t0), readS: +s.toFixed(2), MBs: Math.round(f.size / 1e6 / s), Mpts: +(data.pointCount / 1e6 / s).toFixed(2) }) }
        }
        w.postMessage({ type: 'parse', id: 'b', file: f, format, chunkPoints: 65536 })
      })
      const runs = [await once(), await once()]
      w.terminate()
      return runs
    }, name.split('.').pop())))
  }
  await ctx.close()
}
await browser.close()
host.close()
