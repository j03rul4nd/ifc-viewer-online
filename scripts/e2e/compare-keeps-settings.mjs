// Comparing does not lose any setting of the viewer (docs/COMPARE_ANYWHERE.md).
//   CHROME=<chrome> node scripts/e2e/compare-keeps-settings.mjs <app url> <url of an IFC> <file of another version> [folder for pictures]
// With a dev server (it reads the stores). It sets a view: camera, a storey and a
// category hidden, a section, a measurement, a selection; writes down everything
// that it can read; compares; comes back with Escape and then with Back, and
// fails if anything is not the same.
import { chromium } from 'playwright-core'
import { readdirSync } from 'node:fs'

const [, , app, ifc, other, pics] = process.argv
const stores = [...readdirSync(new URL('../../src/stores', import.meta.url)).filter((f) => /Store\.ts$/.test(f)).map((f) => `/src/stores/${f}`), '/src/lib/inspector.ts', '/src/lib/privacy/external-data.ts', '/src/lib/ski/ski-time.ts']
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: [`--use-angle=${process.env.GPU ?? 'swiftshader'}`, '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(90000)
await p.goto(`${app}/?lang=en&model=${encodeURIComponent(ifc)}`, { waitUntil: 'commit' })
await p.waitForFunction(() => globalThis.__ifcViewer?.getLoadedModelIds?.().length > 0)
await p.waitForTimeout(12000)

await p.evaluate(async () => {
  const v = globalThis.__ifcViewer, id = v.getLoadedModelIds()[0], storeys = (await v.getStoreys(id)).filter((x) => x.elementIds.length)
  const { useUIStore } = await import('/src/stores/uiStore.ts')
  useUIStore.getState().setElementsVisible(storeys[storeys.length - 1].elementIds, false, id)
  const s = v.getSections(), plane = s.addAxisPlane('x'), c = v.getModelBounds(id)
  s.setOffset(plane, s.getSnapshot().planes[0].offset * 0.8, true)
  const d = Math.hypot(c.size.x, c.size.y, c.size.z)
  v.setCameraLookAt({ x: c.center.x + d * 0.7, y: c.center.y + d * 0.5, z: c.center.z + d * 0.8 }, c.center, false)
  v.setGridVisible(false)
})
await p.waitForTimeout(1500)
// A category, from the legend; a measurement and a selection, on the model.
await p.getByRole('button', { name: 'Legend' }).first().click()
await p.waitForTimeout(600)
const eye = await p.evaluate(() => { const e = [...document.querySelectorAll('span,div,button')].reverse().find((x) => x.textContent.trim() === 'Windows' && x.getBoundingClientRect().left > 1040), r = e?.getBoundingClientRect(); return r ? { y: r.y, height: r.height } : null })
if (eye) { await p.mouse.move(1200, eye.y + eye.height / 2); await p.waitForTimeout(500); await p.mouse.click(1358, eye.y + eye.height / 2) }
await p.evaluate(() => globalThis.__ifcViewer.getMeasure().setTool('distance'))
const spots = await p.evaluate(() => {
  const v = globalThis.__ifcViewer, { center: c, size: s } = v.getModelBounds(v.getLoadedModelIds()[0]), r = v.getCanvas().getBoundingClientRect()
  return v.projectToScreen([c, { ...c, y: c.y + s.y * 0.15 }]).map((q) => ({ x: r.x + q.x, y: r.y + q.y }))
})
for (const q of spots) { await p.mouse.move(q.x, q.y); await p.waitForTimeout(700); await p.mouse.click(q.x, q.y); await p.waitForTimeout(700) }
await p.evaluate(() => globalThis.__ifcViewer.getMeasure().setTool('none'))
await p.mouse.click(spots[0].x + 12, spots[0].y + 12)
await p.waitForTimeout(2000)

const read = () => p.evaluate(async (files) => {
  const v = globalThis.__ifcViewer, o = {}
  const say = (x) => JSON.stringify(x, (k, z) => (typeof z === 'number' ? +z.toFixed(4) : typeof z === 'function' ? undefined : z instanceof Map || z instanceof Set ? [...z] : z?.isTexture ? 'texture' : z))
  o.camera = say(v.getCameraViewpoint()); o.models = say(v.getLoadedModelIds())
  o.sections = say(v.getSections().getSnapshot()); o.measurements = say(v.getMeasure().getSnapshot())
  for (const id of v.getLoadedModelIds()) {
    const m = v.getFragmentsModel(id), ids = await m.getItemsIdsWithGeometry(), seen = await m.getVisible(ids)
    o[`visible ${id}`] = ids.filter((_, i) => seen[i]).join(); o[`colours ${id}`] = say(await m.getHighlight(ids)); o[`place ${id}`] = say([v.getModelBounds(id), v.getModelTransform(id)])
  }
  for (const f of files) for (const [n, h] of Object.entries(await import(f))) if (/^use.*Store$/.test(n) && h?.getState) { try { const { session, ...rest } = h.getState(); /* How many workers were started and how much memory was used: counters of the loading, that also move by themselves. */ o[n] = say(n === 'useLoadingStore' ? rest : { session, ...rest }) } catch { o[n] = '(not said)' } }
  o.address = location.href; o.title = document.title; o.kept = say({ ...localStorage })
  o.page = document.getElementById('root').innerText.replace(/\d+ ?ms/g, '')
  return o
}, stores)
const differ = (a, c) => Object.keys({ ...a, ...c }).filter((k) => a[k] !== c[k]).map((k) => { let i = 0; while (a[k]?.[i] === c[k]?.[i]) i++; return `${k}: ${String(a[k]).slice(Math.max(0, i - 40), i + 60)} ≠ ${String(c[k]).slice(Math.max(0, i - 40), i + 60)}` })

await read(); await p.waitForTimeout(1500)
const before = await read(), set = JSON.parse(before.measurements).items.length + JSON.parse(before.sections).planes.length
let bad = set < 2 ? ['the view was not set'] : []
if (pics) await p.screenshot({ path: `${pics}/settings-before.png` })
for (const back of ['Escape', 'Back']) {
  await p.locator('[data-testid=toolbar-compare]').click()
  await p.locator('[data-testid=compare-sheet] input[type=file]').setInputFiles([other])
  await p.locator('[data-testid=compare-changed]:enabled').waitFor()
  await p.waitForFunction(() => performance.getEntriesByName('compare:3d:2').length > 0)
  await p.waitForTimeout(1500)
  for (let i = 0; i < 4; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(200) }
  await p.keyboard.press('b'); await p.waitForTimeout(800)
  if (back === 'Escape') await p.keyboard.press('Escape'); else await p.locator('[data-testid=compare-back]').click()
  await p.waitForTimeout(2500)
  bad = [...bad, ...differ(before, await read()).map((x) => `${back} — ${x}`)]
  if (pics) await p.screenshot({ path: `${pics}/settings-after-${back}.png` })
  await p.evaluate(() => performance.clearMarks())
}
console.log(`${Object.keys(before).length} things read, before and after each way back`)
console.log(bad.length ? bad.join('\n') : 'Nothing was lost.')
await b.close()
process.exit(bad.length ? 1 : 0)
