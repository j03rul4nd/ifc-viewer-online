// Real IFC renders for the blog: our own models in the viewer's photo look
// (HDRI light, PBR materials by IFC class, soft sun on a paper ground).
//
//   node scripts/blog/capture-ifc-renders.mjs                # every shot
//   node scripts/blog/capture-ifc-renders.mjs hotel-wide ... # some shots
//   node scripts/blog/capture-ifc-renders.mjs --base=http://localhost:3000   # use a running dev server
//
// Starts `vite` on a free port (unless --base), loads each scene headless,
// frames the building so it fills the picture, and writes
//   public/blog/images/renders/<shot>.webp      1600x900
//   public/blog/images/renders/<shot>-800.webp   800x450
// then stops the server. CHROME_EXE overrides the browser.
//
// Models: Hotel Vela is ours; Vienna is CC BY 4.0, TU Wien (doi:10.48436/wzp90-dmf60)
// — every picture of it must carry that credit. No generative imagery.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const require = createRequire(join(process.cwd(), 'package.json'))
const { chromium } = require('playwright-core')
const EXE = process.env.CHROME_EXE ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const OUT = resolve('public/blog/images/renders')
const PORT = 3400 + Math.floor(Math.random() * 90)
const args = process.argv.slice(2)
const baseArg = args.find((a) => a.startsWith('--base='))?.slice(7)
const only = args.filter((a) => !a.startsWith('--'))
const log = (...a) => console.log('[renders]', ...a)

const HV = '/models/hotel-vela/BCN-IVO-ZZ-XX-M3-'
const HOTEL = [`${HV}A-0002.ifc`, `${HV}S-0002.ifc`]
const HOTEL_FED = [...HOTEL, `${HV}M-0002.ifc`]
const VIENNA = ['/models/tuwien-vienna/vienna-apartment-building.ifc']
const STEEL = ['/models/steel-demo/steel-hall.ifc']

/** Discipline colours (T-405 palettes): architecture paper, structure terracotta, MEP steel blue. */
const DISCIPLINE = { architecture: '#E7E1D6', structure: '#A3462B', mep: '#1F4E79' }

/**
 * Each shot: the models, then `pose(ctx)` run in the page. ctx = { v, b, ids }:
 * the viewer API, the combined bounds {center,size}, and model ids by discipline.
 * It returns the box to fill the frame with ({center,size}), default the bounds.
 */
const SHOTS = [
  { name: 'hotel-wide', models: HOTEL, pose: `await v.framePhoto('wide')` },
  { name: 'hotel-aerial', models: HOTEL, pose: `
      const c = b.center, s = b.size, r = Math.max(s.x, s.z)
      v.setCameraLookAt({ x: c.x + r * 0.8, y: c.y + s.y * 1.1, z: c.z + r * 0.85 }, { x: c.x, y: c.y - s.y * 0.15, z: c.z }, false)` },
  { name: 'hotel-detail', models: HOTEL, pose: `await v.framePhoto('detail')`, fill: false },
  // The frame alone: columns picked out, envelope gone (spatial structure, quantities, measuring).
  { name: 'hotel-structure', models: HOTEL, photo: false, pose: `
      const colors = {}, opac = {}
      for (const [d, list] of Object.entries(ids)) for (const id of list) { colors[id] = d === 'structure' ? '#D8D2C6' : '#cfc9bf'; opac[id] = d === 'structure' ? 1 : 0.07 }
      await v.setPresentationLook({ base: 'ghost', baseColor: '#cfc9bf', baseOpacity: 0.2, focusTypes: ['IFCCOLUMN'], focusColor: '#A3462B', modelColors: colors, modelOpacities: opac })
      const c = b.center, s = b.size, r = Math.max(s.x, s.y, s.z)
      v.setCameraLookAt({ x: c.x - r * 1.2, y: c.y + s.y * 0.35, z: c.z + r * 1.5 }, c, false)` },
  { name: 'hotel-federated', models: HOTEL_FED, photo: false, pose: `
      const colors = {}, opac = {}
      for (const [d, list] of Object.entries(ids)) for (const id of list) { colors[id] = D[d] ?? '#cfc9bf'; opac[id] = d === 'architecture' ? 0.16 : 1 }
      await v.setPresentationLook({ base: 'ghost', baseColor: '#cfc9bf', baseOpacity: 0.2, focusTypes: [], focusColor: null, modelColors: colors, modelOpacities: opac })
      const c = b.center, s = b.size, r = Math.max(s.x, s.y, s.z)
      v.setCameraLookAt({ x: c.x + r * 1.25, y: c.y + s.y * 0.1, z: c.z + r * 1.55 }, c, false)` },
  { name: 'hotel-clash', models: HOTEL_FED, photo: false, pose: `
      const colors = {}, opac = {}
      for (const [d, list] of Object.entries(ids)) for (const id of list) { colors[id] = d === 'mep' ? '#D9A55B' : d === 'structure' ? '#8a8378' : '#cfc9bf'; opac[id] = d === 'architecture' ? 0.06 : d === 'structure' ? 0.55 : 1 }
      await v.setPresentationLook({ base: 'ghost', baseColor: '#cfc9bf', baseOpacity: 0.2, focusTypes: [], focusColor: null, modelColors: colors, modelOpacities: opac })
      // The plant on the roof, where ducts meet the core: the MEP model's own bounds.
      const m = v.getModelBounds(ids.mep[0]), r = Math.max(m.size.x, m.size.y, m.size.z, 12)
      v.setCameraLookAt({ x: m.center.x + r * 1.6, y: m.center.y + r * 0.9, z: m.center.z + r * 1.9 }, m.center, false)
      return m` },
  { name: 'vienna-wide', models: VIENNA, pose: `await v.framePhoto('wide')` },
  { name: 'steel-wide', models: STEEL, pose: `await v.framePhoto('wide')` },
  { name: 'steel-detail', models: STEEL, fill: false, pose: `
      await v.setPresentationLook({ base: 'clay', baseColor: '#E7E1D6', baseOpacity: 1, focusTypes: ['IFCBEAM', 'IFCMEMBER'], focusColor: '#A3462B', modelColors: {}, modelOpacities: {} })
      await v.framePhoto('detail')` },
].filter((s) => !only.length || only.includes(s.name))

async function startServer() {
  if (baseArg) return { base: baseArg, stop: () => {} }
  const child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(PORT) } })
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('vite did not start in 90 s')), 90_000)
    child.stdout.on('data', (d) => { if (String(d).includes(`${PORT}`)) { clearTimeout(t); ok() } })
    child.on('exit', (c) => fail(new Error(`vite exited ${c}`)))
  })
  const stop = () => {
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill('SIGTERM')
  }
  return { base: `http://localhost:${PORT}`, stop }
}

async function waitLoaded(page, n) {
  await page.waitForFunction((count) => {
    const jobs = globalThis.__ifcLoad?.snapshot?.().jobs ?? []
    return !!globalThis.__ifcViewer && jobs.filter((j) => j.status === 'loaded').length >= count
  }, n, { timeout: 300_000, polling: 1000 })
  await page.waitForTimeout(4000)
}

/** Hide every panel and button over the 3D view. */
const hideUi = () => {
  const c = document.querySelector('canvas')
  const keep = new Set(); for (let e = c; e; e = e.parentElement) keep.add(e)
  for (const el of document.querySelectorAll('body *')) if (!keep.has(el) && !el.contains(c)) el.style.visibility = 'hidden'
}

/** Screen rect (CSS px) of a box's eight corners. */
const projectBox = ({ center: c, size: s }) => {
  const cam = globalThis.__measure.camera()
  const r = document.querySelector('canvas').getBoundingClientRect()
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) {
    const p = new cam.position.constructor(c.x + dx * s.x, c.y + dy * s.y, c.z + dz * s.z).project(cam)
    const x = r.left + (p.x + 1) / 2 * r.width, y = r.top + (1 - p.y) / 2 * r.height
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  return { x0, y0, x1, y1, w: r.width, h: r.height, left: r.left, top: r.top }
}

/** A 16:9 crop around the building, ~7% air, never smaller than half the view. */
function cropFor(rect) {
  const m = 1.14
  let w = Math.max((rect.x1 - rect.x0) * m, (rect.y1 - rect.y0) * m * 16 / 9, rect.w * 0.5)
  w = Math.min(w, rect.w, rect.h * 16 / 9)
  const h = w * 9 / 16
  const cx = (rect.x0 + rect.x1) / 2, cy = (rect.y0 + rect.y1) / 2
  const x = Math.min(Math.max(cx - w / 2, rect.left), rect.left + rect.w - w)
  const y = Math.min(Math.max(cy - h / 2, rect.top), rect.top + rect.h - h)
  return { x, y, width: w, height: h }
}

async function encodeWebp(browser, png, name) {
  const page = await browser.newPage()
  const out = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode()
    const res = {}
    for (const [w, h, q] of [[1600, 900, 0.82], [800, 450, 0.8]]) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h)
      res[w] = cv.toDataURL('image/webp', q).split(',')[1]
    }
    return res
  }, `data:image/png;base64,${png.toString('base64')}`)
  await page.close()
  writeFileSync(join(OUT, `${name}.webp`), Buffer.from(out[1600], 'base64'))
  writeFileSync(join(OUT, `${name}-800.webp`), Buffer.from(out[800], 'base64'))
  return Buffer.from(out[1600], 'base64').length
}

mkdirSync(OUT, { recursive: true })
const server = await startServer()
const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--force-color-profile=srgb'] })
try {
  for (const shot of SHOTS) {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light' })
    await ctx.addInitScript(() => { try { localStorage.setItem('theme', 'light'); localStorage.setItem('ifc-theme', 'light') } catch { /* private mode */ } })
    const page = await ctx.newPage()
    try {
      const q = shot.models.map((m) => `model=${encodeURIComponent(m)}`).join('&')
      await page.goto(`${server.base}/?${q}&validate=0&ui=client&lang=en`, { timeout: 240_000 })
      await waitLoaded(page, shot.models.length)
      // Discipline colours read as a coordination view: no photo materials there.
      const on = await page.evaluate((want) => globalThis.__ifcViewer.setPhotoLook(want), shot.photo !== false)
      if (!on && shot.photo !== false) throw new Error('photo look refused (touch / low memory?)')
      await page.waitForTimeout(3000)
      const box = await page.evaluate(async ({ pose, D }) => {
        const v = globalThis.__ifcViewer
        const b = v.getModelBounds()
        const ids = {}
        for (const j of globalThis.__ifcLoad.snapshot().jobs) if (j.resultId) (ids[j.discipline] ??= []).push(j.resultId)
        // eslint-disable-next-line no-new-func
        const own = await new Function('v', 'b', 'ids', 'D', `return (async () => { ${pose} })()`)(v, b, ids, D)
        return own ?? b
      }, { pose: shot.pose, D: DISCIPLINE })
      await page.evaluate(hideUi)
      await page.waitForTimeout(6000)
      const rect = await page.evaluate(projectBox, box)
      const clip = shot.fill === false ? cropFor({ ...rect, x0: rect.left, x1: rect.left + rect.w, y0: rect.top, y1: rect.top + rect.h }) : cropFor(rect)
      const png = await page.screenshot({ type: 'png', clip })
      const bytes = await encodeWebp(browser, png, shot.name)
      log(`✓ ${shot.name} ${Math.round(clip.width)}x${Math.round(clip.height)} css px → ${(bytes / 1024) | 0} KB`)
    } catch (e) {
      log(`✗ ${shot.name}: ${String(e?.message ?? e).slice(0, 160)}`)
      process.exitCode = 1
    } finally {
      await ctx.close()
    }
  }
} finally {
  await browser.close()
  server.stop()
}
