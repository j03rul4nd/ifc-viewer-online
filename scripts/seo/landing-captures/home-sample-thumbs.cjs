// ─── Home page: the pictures of the four samples ─────────────────────────────
// The viewer itself with its panels off: same sky, same direction, and the
// model as large as the frame allows. Writes public/images/home/sample-<id>.webp
// (640x400). The /demo-thumbs/ pictures belong to other pages.
//
//   npm run dev -- --port 5240
//   node scripts/seo/landing-captures/home-sample-thumbs.cjs [--base http://localhost:5240] [--only steel,vela]
//
// Needs a local Chrome with a GPU. Look at every picture before committing it.

const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')

const ROOT = path.resolve(__dirname, '../../..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback }
const BASE = arg('base', 'http://localhost:5240').replace(/\/$/, '')
const FILES = {
  steel: ['steel-demo/steel-hall.ifc'],
  vela: ['A', 'S', 'M'].map((d) => `hotel-vela/BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`),
  vienna: ['tuwien-vienna/vienna-apartment-building.ifc'],
  cras: ['cras/model.ifc'],
}
const DIR = { steel: [0.62, 0.5, 0.7], vela: [0.62, 0.5, 0.7], vienna: [0.05, 0.5, 0.93], cras: [0.62, 0.5, 0.7] } // from the model to the camera: a corner at the same angle
const FILL = { steel: 0.86, vela: 0.99, vienna: 1.16, cras: 0.84 } // of the frame, by its box: a compact model leaves its box emptier
const TAN = Number(arg('tan', '0.577')) // half the vertical field of view

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  for (const id of arg('only', Object.keys(FILES).join(',')).split(',')) {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 2, colorScheme: 'light' })).newPage()
    const models = FILES[id].map((f) => `/models/${f}`)
    await page.goto(`${BASE}/?ui=article&embed=1&validate=0&bg=sky&grid=0&toolbar=0&controls=0&stats=0&panel=0&tree=0&rail=0&model=${models.join(',')}`)
    await page.waitForFunction((n) => window.__ifcViewer?.getLoadedModelIds().length === n, models.length, { timeout: 180000 })
    await page.waitForTimeout(8000)
    await page.evaluate(([dir, tan, fill]) => {
      const v = window.__ifcViewer, X = ['x', 'y', 'z'], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
      for (const m of v.getLoadedModelIds()) { const b = v.getModelBounds(m); X.forEach((a, i) => { lo[i] = Math.min(lo[i], b.center[a] - b.size[a] / 2); hi[i] = Math.max(hi[i], b.center[a] + b.size[a] / 2) }) }
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], n = Math.hypot(...dir), back = dir.map((x) => x / n)
      const h = Math.hypot(back[0], back[2]), right = [back[2] / h, 0, -back[0] / h]
      const up = [back[1] * right[2] - 0, back[2] * right[0] - back[0] * right[2], -back[1] * right[0]]
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]])
      const c = lo.map((x, i) => (x + hi[i]) / 2)
      const reach = (d) => { // the box on screen, 1 = the edge of the frame
        const p = corners.map((q) => { const r = q.map((x, i) => x - c[i]), z = d - dot(r, back); return z <= 0 ? [9, 9] : [dot(r, right) / z / tan / 1.6, dot(r, up) / z / tan] })
        return { x: [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0]))], y: [Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))] }
      }
      let d = Math.hypot(...hi.map((x, i) => x - lo[i])) * 6
      for (let i = 0; i < 80; i++) { // centre the box, then move in until it fills the frame
        const r = reach(d), mx = (r.x[0] + r.x[1]) / 2, my = (r.y[0] + r.y[1]) / 2
        for (let a = 0; a < 3; a++) c[a] += (right[a] * mx * 1.6 + up[a] * my) * tan * d * 0.4
        d *= Math.sqrt(Math.max((r.x[1] - r.x[0]) / 2, (r.y[1] - r.y[0]) / 2) / fill)
      }
      v.setCameraLookAt({ x: c[0] + back[0] * d, y: c[1] + back[1] * d, z: c[2] + back[2] * d }, { x: c[0], y: c[1], z: c[2] }, false)
    }, [DIR[id], TAN, FILL[id]])
    await page.waitForTimeout(4000)
    const png = await page.screenshot()
    const webp = await page.evaluate(async (b64) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const c = document.createElement('canvas'); c.width = 640; c.height = 400
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, 640, 400)
      return c.toDataURL('image/webp', 0.82).split(',')[1]
    }, png.toString('base64'))
    fs.writeFileSync(path.join(ROOT, `public/images/home/sample-${id}.webp`), Buffer.from(webp, 'base64'))
    console.log('ok', id); await page.context().close()
  }
  await browser.close()
}
main()
