// Makes the example clips of "What each thing does" with the program itself: the
// house of the example (src/lib/workspace/example/house.ts) in the same set
// where the covers of everybody are made. Run it again when the house, the light
// or the camera change:
//
//   npm run dev                                       (another terminal)
//   node scripts/covers/examples.mjs http://127.0.0.1:5173 [one,another]
//
// Leaves <name>-<light|dark>.webp and .mp4 in src/components/covers/examples,
// and stops if one weighs more than 300 KB. It downloads nothing.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const [, , base = 'http://127.0.0.1:5173', only = ''] = process.argv
const OUT = fileURLToPath(new URL('../../src/components/covers/examples/', import.meta.url)), MOST = 300 * 1024
const profile = mkdtempSync(join(tmpdir(), 'covers-')), page = await (async () => {
  const ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true, args: [`--use-angle=${process.env.GPU ?? 'gl-egl'}`, '--enable-gpu', '--ignore-gpu-blocklist'] })
  return ctx.pages()[0] ?? ctx.newPage()
})()

/** Runs in the page: it is the app that draws. */
async function make(want) {
  const [{ houseIfc }, { setRoom }, { INK, CHANGED, WAS }, { CLIP }] = await Promise.all(['/src/lib/workspace/example/house.ts', '/src/lib/covers/client.ts', '/src/lib/covers/recipes.ts', '/src/lib/covers/motion.ts'].map((x) => import(/* @vite-ignore */ x)))
  const now = houseIfc(2), before = houseIfc(1)
  /** The GlobalId of a part, by its code: it is its Tag in the file. */
  const id = (text, tag) => { const line = text.split('\n').find((l) => l.includes(`,'${tag}',`) && /^#\d+=IFC(WALL|SLAB|COLUMN|DOOR|WINDOW)\(/.test(l)); return /\('([^']{22})'/.exec(line)[1] }
  // A duct through the inner wall: the house has no services, and this one is only for the clash.
  const duct = duction([2.2, 2.9, 2.15], [5, 0.42, 0.34])
  const v2 = { key: 'house-2', blob: async () => new Blob([now]) }, of = (list) => list.map((tag) => id(now, tag))
  const jobs = {
    project: { sources: [v2], job: {} },
    compare: { sources: [v2, { key: 'house-1~gone', blob: async () => new Blob([before]), only: [id(before, 'W-11')] }], job: { painted: [{ model: 0, guids: of(['V-08', 'V-09']), color: CHANGED.added }, { model: 0, guids: of(['W-05']), color: CHANGED.moved }, { model: 1, guids: [id(before, 'W-11')], color: CHANGED.removed, alpha: WAS }] } },
    rules: { sources: [v2], job: { painted: [{ model: 0, guids: of(['C-01', 'V-04', 'V-06', 'V-08', 'V-09']), color: INK.bad }] } },
    clashes: { sources: [v2, { key: 'duct', blob: async () => new Blob([duct]) }], job: { close: true, at: [4.56, 2.32, -3.11], painted: [{ model: 1, guids: ['0duct0000000000000000$'], color: INK.a }, { model: 0, guids: of(['W-05']), color: INK.b }] } },
    issues: { sources: [v2], job: { close: true, painted: [{ model: 0, guids: of(['C-01']), color: INK.bad }] } },
    photos: { sources: [v2], job: { storey: { name: 'Level 0' }, pins: { at: [[2.1, 2.2], [6.4, 4.3], [3.2, 4.6]], color: INK.pin } } },
  }
  function duction(at, size) {
    const n = (x) => (Number.isInteger(x) ? `${x}.` : String(x)), p = (l) => `(${l.map(n).join(',')})`
    const l = ["IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)", 'IFCUNITASSIGNMENT((#1))', 'IFCCARTESIANPOINT((0.,0.,0.))', 'IFCAXIS2PLACEMENT3D(#3,$,$)', "IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#4,$)", "IFCPROJECT('0duct000000000000000p$',$,'Duct',$,$,$,$,(#5),#2)",
      'IFCCARTESIANPOINT((0.,0.))', 'IFCAXIS2PLACEMENT2D(#7,$)', `IFCRECTANGLEPROFILEDEF(.AREA.,$,#8,${n(size[0])},${n(size[1])})`, 'IFCDIRECTION((0.,0.,1.))', `IFCEXTRUDEDAREASOLID(#9,#4,#10,${n(size[2])})`, "IFCSHAPEREPRESENTATION(#5,'Body','SweptSolid',(#11))", 'IFCPRODUCTDEFINITIONSHAPE($,$,(#12))',
      `IFCCARTESIANPOINT(${p([at[0] + size[0] / 2, at[1] + size[1] / 2, at[2]])})`, 'IFCAXIS2PLACEMENT3D(#14,$,$)', 'IFCLOCALPLACEMENT($,#15)', "IFCDUCTSEGMENT('0duct0000000000000000$',$,'Duct',$,$,#16,#13,'M-01',.RIGIDSEGMENT.)"]
    return ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('duct.ifc','2026-01-01T09:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...l.map((x, i) => `#${i + 1}=${x};`), 'ENDSEC;', 'END-ISO-10303-21;'].join('\n')
  }
  const text = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }, out = []
  for (const name of want.length ? want : Object.keys(jobs)) for (const theme of ['light', 'dark']) {
    const { sources, job } = jobs[name], s = await setRoom.take({ sources, maxClip: 190_000, job: { models: sources.map((x) => ({ key: x.key })), theme, photo: { width: 960, height: 600 }, clip: CLIP, ...job } })
    if (!s?.image || !s.clip || s.clip.type !== 'video/mp4') throw new Error(`${name} ${theme}: ${s?.clip?.type ?? 'nothing'}`)
    out.push({ name: `${name}-${theme}`, image: await text(s.image), clip: await text(s.clip), seen: s.seen, shape: s.shape })
  }
  return out
}

try {
  await page.goto(new URL('/robots.txt', base).href)
  mkdirSync(OUT, { recursive: true })
  for (const x of await page.evaluate(make, only.split(',').filter(Boolean))) for (const [ext, data] of [['webp', x.image], ['mp4', x.clip]]) {
    const b = Buffer.from(data, 'base64'); if (b.length > MOST) throw new Error(`${x.name}.${ext} weighs ${b.length}`)
    writeFileSync(join(OUT, `${x.name}.${ext}`), b); console.log(`${x.name}.${ext}`, `${Math.round(b.length / 1024)} KB`, x.shape, x.seen)
  }
} finally { await page.context().close(); rmSync(profile, { recursive: true, force: true }) }
