// An E57 through every other door of the viewer, and a real measurement on one.
//   node scripts/e2e/e57-entry-points.mjs <outDir> <baseUrl> <small.e57> <other.e57>
// Env: ONLY=panel,replace,asbuilt,scene,sdk,measure · CRAS=<e57 of the CRAS scan> · MEASURE=<big.e57>
// CSS=<built stylesheet> when the dev server's Tailwind output is stale.
// Needs the DEV server. "On screen" = pixels of the bare canvas that change when the scan is hidden.
import { chromium } from 'playwright-core'
import { mkdirSync, openAsBlob, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, join } from 'node:path'

const [OUT, BASE, SMALL, OTHER] = process.argv.slice(2)
const only = process.env.ONLY?.split(',')
const FZK = '/models/fzk-haus/AC20-FZK-Haus-vielha.ifc'
mkdirSync(OUT, { recursive: true })
// A plain file host with CORS, the way a customer's bucket answers.
const FILES = [SMALL, OTHER, process.env.MEASURE].filter(Boolean)
const host = createServer(async (req, res) => {
  const f = FILES.find((x) => req.url === `/${basename(x)}`)
  res.setHeader('access-control-allow-origin', '*')
  if (!f) { res.statusCode = 404; res.end(); return }
  const blob = await openAsBlob(f); res.setHeader('content-length', blob.size)
  for await (const part of blob.stream()) if (!res.write(part)) await new Promise((r) => res.once('drain', r))
  res.end()
}).listen(0)
const FILE_HOST = `http://localhost:${host.address().port}`
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] })

const cloudsIn = (f) => f.evaluate(async () => (await import('/src/stores/pointCloudStore.ts')).usePointCloudStore.getState().clouds
  .map((c) => ({ id: c.id, name: c.fileName, format: c.format, status: c.status, points: c.pointCount, error: c.errorKey })))
async function ready(f, name, ms = 180_000) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 500))) {
    const c = (await cloudsIn(f).catch(() => [])).find((x) => x.name === name)
    if (c && c.status !== 'parsing') return c
  }
  throw new Error(`${name} never settled: ${JSON.stringify(await cloudsIn(f).catch((e) => e.message))}`)
}
/** Pixels of the viewer canvas that change when the scans are hidden. */
async function onScreen(page, f, tag) {
  await f.evaluate(async () => {
    const [m] = (await window.__layerQA.measure()).slice(-1), h = m.maxY - m.minY, r = Math.max(0.35, h * 1.5)
    await window.__measure.controls().setLookAt(m.centre.x - r, m.minY + h + r * 0.5, m.centre.z + r, m.centre.x, m.minY + h / 2, m.centre.z, false)
  })
  const show = (v) => f.evaluate(async (v) => {
    const s = (await import('/src/stores/pointCloudStore.ts')).usePointCloudStore.getState()
    for (const c of s.clouds) s.setVisible(c.id, v)
  }, v)
  await page.waitForTimeout(3500)
  // Nothing but the 3D canvas: the panel's own eye icon changes with the scan too.
  const style = await f.addStyleTag({ content: '*{visibility:hidden!important}canvas[data-qa]{visibility:visible!important}' })
  const canvas = await f.evaluateHandle(() => { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]; c.dataset.qa = '1'; return c })
  const a = await canvas.screenshot({ path: join(OUT, `${tag}.png`) })
  await show(false); await page.waitForTimeout(1500)
  const b = await canvas.screenshot()
  await show(true)
  await style.evaluate((e) => e.remove())
  return page.evaluate(async ([a, b]) => {
    const px = async (s) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data }
    const p = await px(a), q = await px(b); let n = 0
    for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 40) n++
    return n
  }, [a.toString('base64'), b.toString('base64')])
}
async function viewer(model, extra = '') {
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 800 }, locale: 'en-GB' })).newPage()
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message.slice(0, 200)))
  await page.goto(`${BASE}/?lang=en&validate=0&model=${encodeURIComponent(model)}${extra}`, { timeout: 240_000, waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__layerQA && window.__measure?.camera, null, { timeout: 240_000 })
  await page.waitForTimeout(12_000)
  return page
}
async function drop(page, file) {
  await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'qa-in'; i.style.display = 'none'; document.body.appendChild(i) })
  await page.setInputFiles('#qa-in', file)
  await page.evaluate(() => { const dt = new DataTransfer(); dt.items.add(document.getElementById('qa-in').files[0]); for (const t of ['dragenter', 'drop']) window.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true })) })
}
const say = (tag, c, px, more = '') => console.log(c.status === 'ready' && c.format === 'e57' && px > 300 ? 'PASS' : 'FAIL', tag, JSON.stringify(c), `pixels ${px}`, more)
const openPanel = async (page) => { if (await page.locator('[data-testid="point-cloud-panel"]').isVisible()) return; await page.getByRole('button', { name: 'Point cloud' }).first().click(); await page.waitForTimeout(2500) }
const small = basename(SMALL), other = basename(OTHER)

const cases = {
  async panel() {
    const page = await viewer(FZK); await openPanel(page)
    await page.locator('input[type=file][accept*=".e57"][multiple]').first().setInputFiles(OTHER)
    say('panel', await ready(page, other), await onScreen(page, page, 'panel'))
    // Same page: swap the file behind the layer from its properties.
    const before = await cloudsIn(page)
    await page.evaluate((id) => window.dispatchEvent(new CustomEvent('qa:open-layer', { detail: { kind: 'cloud', id } })), before[0].id)
    await page.locator('[data-testid="layer-replace-input"]').first().setInputFiles(process.env.CRAS, { timeout: 20_000 })
    const c = await ready(page, basename(process.env.CRAS))
    await page.waitForTimeout(1500)
    say('replace', c, await onScreen(page, page, 'replace'), `layers ${before.length} -> ${(await cloudsIn(page)).map((x) => x.name)}`)
  },
  async asbuilt() {
    const page = await viewer('/models/cras/model.ifc', '&asbuilt=1')
    await drop(page, process.env.CRAS)
    const c = await ready(page, basename(process.env.CRAS)); await openPanel(page)
    const px = await onScreen(page, page, 'asbuilt-scan')
    await page.getByText('Analyze', { exact: true }).first().click(); await page.waitForTimeout(1500)
    if (!(await page.locator('[data-testid="asbuilt-panel"]').isVisible())) await page.locator('[data-testid="asbuilt-section"]').getByText('Compare with model').first().click()
    await page.locator('[data-testid="asbuilt-panel"]').waitFor({ timeout: 60_000 })
    // The scan is already in the model's coordinates, so its own corners pair with themselves.
    await page.evaluate(async (id) => {
      const st = (await import('/src/stores/asBuiltStore.ts')).useAsBuiltStore.getState(), [m] = await window.__layerQA.measure()
      const { x, z } = m.centre, y0 = m.minY, y1 = m.maxY
      st.setCloudId(id); st.setDeclaredMm(100)
      st.setPairs([[x - 4, y0, z - 4], [x + 4, y0, z - 4], [x + 4, y1, z + 4], [x - 4, y1, z + 4], [x, y0, z]].map((p) => ({ model: p, cloud: p })))
    }, c.id)
    await page.waitForTimeout(1000)
    await page.locator('[data-testid="asbuilt-run"]').click({ timeout: 10_000 })
    await page.locator('[data-testid="asbuilt-results"]').waitFor({ timeout: 300_000 })
    await page.screenshot({ path: join(OUT, 'asbuilt.png') })
    const states = await page.locator('[data-testid="asbuilt-row"]').evaluateAll((r) => r.reduce((o, e) => ({ ...o, [e.dataset.state]: (o[e.dataset.state] ?? 0) + 1 }), {}))
    say('asbuilt', c, px, `rows ${JSON.stringify(states)}`)
  },
  async scene() {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 800 }, locale: 'en-GB' })).newPage()
    page.on('pageerror', (e) => console.log('PAGE ERROR', e.message.slice(0, 200)))
    await page.goto(`${BASE}/workspace/scenes?lang=en&preview=pricing`, { timeout: 240_000, waitUntil: 'domcontentloaded' })
    await page.locator('input[type=file][accept*=".e57"]').first().waitFor({ state: 'attached', timeout: 180_000 })
    await page.locator('input[type=file][accept*=".e57"]').first().setInputFiles(SMALL)
    if (process.env.CSS) await page.addStyleTag({ content: readFileSync(process.env.CSS, 'utf8') })
    const f = await embedded(page), c = await ready(f, small)
    await page.waitForTimeout(6000)
    await page.screenshot({ path: join(OUT, 'scene-page.png') })
    say('scene', c, await onScreen(page, f, 'scene'), page.url().replace(BASE, ''))
  },
  async sdk() {
    const page = await sdkHost(), bytes = readFileSync(SMALL)
    const id = await page.evaluate(async ([base, name, b64]) => {
      const { IfcViewer } = await import('/sdk/ifc-viewer.es.js')
      const v = window.v = new IfcViewer(document.getElementById('v'), { baseUrl: base })
      const buf = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      return v.addPointCloud(name, buf)
    }, [BASE, small, bytes.toString('base64')])
    const f = await embedded(page)
    say('sdk bytes', await ready(f, small), await onScreen(page, f, 'sdk-bytes'), id)
    await page.evaluate((id) => window.v.removePointCloud(id), id)
    await page.evaluate(([u]) => window.v.addPointCloudFromUrl(u), [`${FILE_HOST}/${other}`])
    say('sdk url', await ready(f, other), await onScreen(page, f, 'sdk-url'))
  },
  async measure() {
    // The scan alone, so no wall of the model stands in front of it.
    const file = process.env.MEASURE, page = await sdkHost()
    await page.evaluate(async ([base, url]) => {
      const { IfcViewer } = await import('/sdk/ifc-viewer.es.js')
      window.v = new IfcViewer(document.getElementById('v'), { baseUrl: base })
      await window.v.addPointCloudFromUrl(url)
    }, [BASE, `${FILE_HOST}/${basename(file)}`])
    const f = await embedded(page), c = await ready(f, basename(file), 300_000)
    await page.waitForTimeout(3000)
    const px = await onScreen(page, f, 'measure-scan')
    const at = await page.locator('iframe').first().boundingBox()
    // Close in on one side of the scan, then aim at two points the GPU holds.
    const plan = await f.evaluate(async () => {
      const m = window.__measure, pts = [], V = m.camera().position.constructor
      const root = []; m.scene().traverse((o) => { if (o.isPoints && o.geometry?.attributes.position && o.geometry.attributes.pcColor) root.push(o) })
      const [q] = await window.__layerQA.measure()
      await m.controls().setLookAt(q.centre.x, q.groundY + 1.6, q.centre.z, q.centre.x + 3, q.groundY + 1.2, q.centre.z + 1, false)
      await new Promise((r) => setTimeout(r, 4000))
      const box = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
      for (const o of root) for (let i = 0; i < o.geometry.drawRange.count; i += 997) {
        const p = new V().fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld), at = m.picker.project(p)
        if (!at || at.x < box.left + 60 || at.x > box.right - 460 || at.y < box.top + 120 || at.y > box.bottom - 160) continue
        const hit = await m.picker.pick(at.x, at.y, { snaps: null }).catch(() => null)
        if (hit && hit.modelId === null && hit.map === null) pts.push({ at: { x: at.x, y: at.y }, aimed: p.toArray(), off: hit.surfacePoint.distanceTo(p) })
        if (pts.length > 40) break
      }
      return pts
    })
    const pairs = []
    await f.evaluate(() => window.__measure.measure.setTool('distance'))
    for (const [a, b] of [[0, 1], [2, 3], [4, 5]].map(([i, j]) => [plan[Math.floor(i * plan.length / 6)], plan[Math.floor(j * plan.length / 6)]])) {
      if (!a || !b) continue
      for (const p of [a, b]) { await page.mouse.move(at.x + p.at.x, at.y + p.at.y); await page.waitForTimeout(700); await page.mouse.click(at.x + p.at.x, at.y + p.at.y); await page.waitForTimeout(900) }
      pairs.push([a, b])
    }
    await page.screenshot({ path: join(OUT, 'measure.png') })
    const got = await f.evaluate(async () => {
      const m = window.__measure, V = m.camera().position.constructor, snap = m.measure.getSnapshot()
      const { frame } = (await import('/src/stores/pointCloudStore.ts')).usePointCloudStore.getState().clouds[0]
      let root = null; m.scene().traverse((o) => { if (o.isPoints && o.geometry?.attributes.pcColor) root ??= o.parent })
      root.updateMatrixWorld(true)
      return (snap.items).map((k) => ({ value: k.value, points: k.points.map((p) => { const q = root.worldToLocal(new V(p.x, p.y, p.z)); return [q.x + frame.origin.x, q.y + frame.origin.y, q.z + frame.origin.z] }) }))
    })
    writeFileSync(join(OUT, 'measured.json'), JSON.stringify(got, null, 1))
    say('measure', c, px, `candidates ${plan.length}, aimed-to-picked m ${plan.slice(0, 8).map((p) => p.off.toFixed(4))}, measured ${JSON.stringify(got.map((g) => g.value))}`)
  },
}
/** An empty page that embeds the viewer through the published SDK. */
async function sdkHost() {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 760 }, locale: 'en-GB' })).newPage()
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message.slice(0, 200)))
  await page.route('**/qa-host.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="v" style="height:700px"></div>' }))
  await page.goto(`${BASE}/qa-host.html`)
  return page
}
/** The viewer frame inside a host page, once it is up. */
async function embedded(page) {
  for (const end = Date.now() + 180_000; Date.now() < end; await page.waitForTimeout(500)) {
    for (const f of page.frames().slice(1)) if (await f.evaluate(() => !!(window.__layerQA && window.__measure?.camera)).catch(() => false)) return f
  }
  throw new Error('no viewer frame: ' + page.frames().map((f) => f.url()))
}
for (const [name, run] of Object.entries(cases)) {
  if (only && !only.includes(name)) continue
  await run().catch((e) => console.log('FAIL', name, e.message.slice(0, 400)))
  for (const c of browser.contexts()) await c.close()
}
await browser.close()
host.close()
