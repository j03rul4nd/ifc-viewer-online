// The six pictures of /ifc-viewer-examples/ and the numbers on its cards.
//
//   node scripts/seo/example-renders.mjs                 # every model
//   node scripts/seo/example-renders.mjs steel --draft   # one, fast and noisier
//   node scripts/seo/example-renders.mjs --facts         # only example-facts.json
//
// web-ifc reads each file: the numbers go to scripts/seo/example-facts.json and
// the triangles to Blender (BLENDER_EXE), which renders the model on warm paper,
// coloured by IFC class. Nothing is added to the geometry.
//
//   public/images/landings/<picture>.jpg        1600x900
//   public/images/landings/<picture>-<w>.webp   800 and 1600
import { execFileSync, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { openIfc, readElements, writeGlb } from '../blog/explainer/ifc-geometry.mjs'
import { EXAMPLES } from './example-models.mjs'

const require = createRequire(join(process.cwd(), 'package.json'))
const { chromium } = require('playwright-core')
const CHROME = process.env.CHROME_EXE ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const BLENDER = process.env.BLENDER_EXE ?? 'C:/tools/blender-4.5.12-windows-x64/blender.exe'
const CACHE = resolve(process.env.EXPLAINER_CACHE ?? join(tmpdir(), 'ifc-explainer'), 'examples')
const W = 1600, H = 900, MAX_BYTES = 260 * 1024
const args = process.argv.slice(2), flag = (n) => args.includes(`--${n}`), only = args.filter((a) => !a.startsWith('--'))

// Most of these files carry no colours, so every model is painted the same way: by class.
const FINISH = {
  shell: { color: '#E4DCCF' }, floor: { color: '#CBBFAE' }, roof: { color: '#B4654A' }, glass: { color: '#5F9296', roughness: 0.3, specular: 0.45, alpha: 0.42 },
  column: { color: '#1F5F66', roughness: 0.6 }, beam: { color: '#D98A2B', roughness: 0.6 }, member: { color: '#7FA8AB', roughness: 0.65 },
  service: { color: '#C8452F', roughness: 0.6 }, door: { color: '#8A6B4A' }, solar: { color: '#2B3A55', roughness: 0.35 }, other: { color: '#D8D0C4' },
}
const KIND = {
  IfcWall: 'shell', IfcWallStandardCase: 'shell', IfcCovering: 'shell', IfcSlab: 'floor', IfcStairFlight: 'floor', IfcStair: 'floor', IfcFooting: 'floor', IfcRoof: 'roof',
  IfcCurtainWall: 'glass', IfcPlate: 'glass', IfcWindow: 'glass', IfcColumn: 'column', IfcBeam: 'beam', IfcMember: 'member', IfcRailing: 'member', IfcDoor: 'door', IfcSolarDevice: 'solar',
  IfcDuctSegment: 'service', IfcDuctFitting: 'service', IfcAirTerminalBox: 'service', IfcTank: 'service',
}

const facts = JSON.parse((() => { try { return readFileSync('scripts/seo/example-facts.json', 'utf8') } catch { return '{}' } })())
const todo = EXAMPLES.filter((x) => !only.length || only.includes(x.id))
const browser = flag('facts') ? null : await chromium.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb'] })
for (const x of todo) {
  const parts = []
  let bytes = 0, elements = 0, schema = '', storeys = new Set()
  for (const f of x.files) {
    const file = join('public', f), ifc = await openIfc(file)
    // The size that is served: a checkout on Windows can add a byte per line.
    bytes += Number(execFileSync('git', ['cat-file', '-s', `:public/${f}`]))
    schema = ifc.api.GetModelSchema(ifc.model)
    for (const s of ifc.all('IFCBUILDINGSTOREY')) storeys.add(String(ifc.val(ifc.line(s).Name)))
    const read = readElements(ifc)
    elements += read.length
    for (const e of read) {
      // A layer of a wall is drawn as the wall it belongs to.
      const type = e.type === 'IfcBuildingElementPart' ? ifc.className(e.ancestors[0]) : e.type
      if (!x.hide?.(e)) parts.push({ ...e, key: `m${parts.length}`, kind: x.kind?.[type] ?? KIND[type] ?? 'other' })
    }
    ifc.api.CloseModel(ifc.model)
  }
  facts[x.id] = { files: x.files.length, schema, bytes, storeys: storeys.size, elements }
  console.log(x.id, JSON.stringify(facts[x.id]))
  if (!browser) continue
  const dir = join(CACHE, x.id), at = (n) => join(dir, n)
  mkdirSync(dir, { recursive: true })
  const mid = [0, 1, 2].map((i) => { let a = Infinity, b = -Infinity; for (const e of parts) { a = Math.min(a, e.min[i]); b = Math.max(b, e.max[i]) } return (a + b) / 2 })
  writeGlb(at('model.glb'), parts, mid)
  const groups = Object.fromEntries(Object.entries(FINISH).map(([k, finish]) => [k, { finish, keys: parts.filter((e) => e.kind === k).map((e) => e.key) }]).filter(([, g]) => g.keys.length))
  const s = flag('draft') ? 0.75 : 1.5
  writeFileSync(at('job.json'), JSON.stringify({ glb: at('model.glb'), origin: mid, png: at('render.png'), meta: at('meta.json'), width: W * s, height: H * s, samples: flag('draft') ? 24 : 160, groups, camera: { lens: 70, frame: [0.08, 0.07, 0.92, 0.91], ...x.camera }, light: x.light, anchors: [] }))
  const run = spawnSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', resolve('scripts/blender/render-explainer.py'), '--', at('job.json')], { encoding: 'utf8', maxBuffer: 1 << 28 })
  if (run.status !== 0) throw new Error(`blender: ${(run.stdout + run.stderr).slice(-1200)}`)
  const page = await browser.newPage()
  const out = await page.evaluate(async ({ src, W, H, MAX }) => {
    const img = new Image(); img.src = src; await img.decode()
    const draw = (w, h) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const g = c.getContext('2d'); g.fillStyle = '#F5EBDD'; g.fillRect(0, 0, w, h)
      g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h)
      return c
    }
    const fit = (c, type, q) => { for (;; q -= 0.04) { const d = c.toDataURL(type, q).split(',')[1]; if (d.length * 0.75 <= MAX || q < 0.5) return d } }
    return { '.jpg': fit(draw(W, H), 'image/jpeg', 0.9), [`-${W}.webp`]: fit(draw(W, H), 'image/webp', 0.88), [`-${W / 2}.webp`]: fit(draw(W / 2, H / 2), 'image/webp', 0.86) }
  }, { src: `data:image/png;base64,${readFileSync(at('render.png')).toString('base64')}`, W, H, MAX: MAX_BYTES })
  await page.close()
  for (const [ext, data] of Object.entries(out)) writeFileSync(join('public/images/landings', x.picture + ext), Buffer.from(data, 'base64'))
}
await browser?.close()
writeFileSync('scripts/seo/example-facts.json', `${JSON.stringify(facts, null, 2)}\n`)
