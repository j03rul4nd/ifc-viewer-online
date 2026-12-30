// Makes the example picture and clip of each function (src/components/covers/functions.ts)
// with the program itself: the corner building of the example
// (scripts/example/building.mjs) in the same set where the covers of everybody are
// made. What they show is what is in that building, never something put there for
// the picture. Run it again when the building, the light or the camera change:
//
//   npm run dev                                       (another terminal)
//   node scripts/covers/examples.mjs http://127.0.0.1:5173 [one,another]
//
// Leaves <name>-<light|dark>.webp and .mp4 in src/components/covers/examples,
// and stops if one weighs more than 300 KB. It downloads nothing.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { FILES } from '../example/building.mjs'
import { SHOTS } from '../example/shots.mjs'

const [, , base = 'http://127.0.0.1:5173', only = ''] = process.argv
const OUT = process.env.OUT ?? fileURLToPath(new URL('../../src/components/covers/examples/', import.meta.url)), MOST = 300 * 1024
const profile = mkdtempSync(join(tmpdir(), 'covers-')), page = await (async () => {
  const ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true, args: [`--use-angle=${process.env.GPU ?? 'gl-egl'}`, '--enable-gpu', '--ignore-gpu-blocklist'] })
  return ctx.pages()[0] ?? ctx.newPage()
})()

/** What the scenes need of the building: its files, what each thing is called in them, and where the photos were taken. */
const texts = Object.fromEntries(Object.entries(FILES).map(([k, [, make]]) => [k, make()])), expected = JSON.parse(readFileSync(new URL('../../fixtures/example/expected.json', import.meta.url), 'utf8'))
const ids = Object.fromEntries(Object.entries(texts).map(([k, t]) => [k, Object.fromEntries([...t.matchAll(/^#\d+=IFC(?!\w*TYPE\()(?!SPACE|FURNITURE|RELDEF)\w+\('([^']{22})',#\d+,.*?,'([A-Z]-[^']+)'/gm)].map((m) => [m[2], m[1]]))]))
const photos = SHOTS.filter((x) => x.visit === 2 && x.floor === 1).map((x) => x.pose.at ?? x.pose.eye).map((x) => [x[0], x[1]])

/** Runs in the page: it is the app that draws. */
async function make({ want, texts, ids, photos, expected }) {
  const [{ setRoom }, { INK, CHANGED, WAS }, { CLIP }] = await Promise.all(['/src/lib/covers/client.ts', '/src/lib/covers/recipes.ts', '/src/lib/covers/motion.ts'].map((x) => import(/* @vite-ignore */ x)))
  const { A1, S1, A2, S2, M1 } = ids, all = ['A2', 'S2', 'M1'], file = (k, only) => ({ key: only ? `${k}~${only.join()}` : k, blob: async () => new Blob([texts[k]]), ...(only ? { only } : {}) })
  const like = (o, re) => Object.entries(o).filter(([tag]) => re.test(tag)).map(([, g]) => g), of = (o, tags) => tags.map((t) => { if (!o[t]) throw new Error(`no ${t}`); return o[t] })
  /** One beside the other, on the same ground. */
  const row = (keys, apart) => ({ sources: keys.map((k, i) => ({ ...file(k), key: `${k}#${i}` })), models: keys.map((k, i) => ({ key: `${k}#${i}`, place: { dx: i * apart, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] } })) })
  /** From the street, a little to a side: none is behind another. */
  const across = { azimuth: Math.PI / 2 + 0.24, up: 0.3, near: 1 }
  const red = (model, guids) => ({ model, guids, color: INK.bad }), whole = all.map((k) => file(k)), v = expected.versions, c = expected.changes
  const fails = (k) => of(ids[k], [...Object.values(v[k].general).flat(), ...Object.entries(v[k].asked).filter(([n]) => n !== 'rooms').flatMap(([, l]) => l)])
  const pair = (a, am, b, bm) => [{ model: am, guids: [a], color: INK.a }, { model: bm, guids: [b], color: INK.b }]
  const jobs = {
    projects: { sources: whole, job: {} },
    compare: { sources: [file('A2'), file('S2'), file('A1', of(A1, c.A.removed))], job: { painted: [{ model: 0, guids: of(A2, ['V-1.14']), color: CHANGED.added }, { model: 1, guids: of(S2, c.S.moved), color: CHANGED.moved }, { model: 2, guids: of(A1, c.A.removed), color: CHANGED.removed, alpha: WAS }] } },
    rules: { sources: [file('A2')], job: { painted: [red(0, fails('A2'))] } },
    clashes: { sources: whole, job: { close: true, front: 1, painted: pair(S2['C-0.02'], 1, A2['D-0.06'], 0) } },
    issues: { sources: [file('A2'), file('S2')], job: { close: true, painted: [red(0, of(A2, ['D-0.03']))] } },
    photos: { sources: [file('A2')], job: { storey: { name: 'Level 0' }, pins: { at: photos, color: INK.pin } } },
    files: { ...row(['A2', 'S2', 'M1'], 20), job: { view: across } },
    scenes: { sources: [file('A2')], job: { storey: { name: 'Level 1' } } },
    jobs: { ...row(['A1', 'S1', 'M1'], 20), job: { view: across, painted: ['A1', 'S1', 'M1'].map((k, i) => red(i, fails(k))) } },
    quality: { ...row(['S1', 'S2'], 20), job: { view: across, painted: [red(0, fails('S1'))] } },
    // What the example says that is done on the site; the rest is still to come.
    value: { sources: whole, job: { coloured: true, painted: [[0, like(A2, /^(?!(W-[01]\.0|W-0\.1|W-1\.1[01]|V-0|F-0|T-))/)], [2, like(M1, /^(?![KG]-[B01])/)]].map(([model, guids]) => ({ model, guids, color: [0.7, 0.72, 0.74], alpha: 0.16 })) } },
    pages: { sources: whole, job: { view: { azimuth: 2, up: 0.14, near: 1 } } },
    minutes: { sources: whole, job: { painted: [red(0, of(A2, ['V-1.14', 'D-0.03'])), ...pair(S2['C-0.02'], 1, A2['D-0.06'], 0)] } },
  }
  const text = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }, out = []
  for (const name of want.length ? want : Object.keys(jobs)) for (const theme of ['light', 'dark']) {
    const { sources, models, job } = jobs[name], s = await setRoom.take({ sources, maxClip: 150_000, job: { models: models ?? sources.map((x) => ({ key: x.key })), theme, photo: { width: 960, height: 600 }, clip: CLIP, ...job } })
    if (!s?.image || !s.clip || s.clip.type !== 'video/mp4') throw new Error(`${name} ${theme}: ${s?.clip?.type ?? 'nothing'}`)
    out.push({ name: `${name}-${theme}`, image: await text(s.image), clip: await text(s.clip), seen: s.seen, shape: s.shape })
  }
  return out
}

try {
  await page.goto(new URL('/robots.txt', base).href)
  mkdirSync(OUT, { recursive: true })
  for (const x of await page.evaluate(make, { want: only.split(',').filter(Boolean), texts, ids, photos, expected })) for (const [ext, data] of [['webp', x.image], ['mp4', x.clip]]) {
    const b = Buffer.from(data, 'base64'); if (b.length > MOST) throw new Error(`${x.name}.${ext} weighs ${b.length}`)
    writeFileSync(join(OUT, `${x.name}.${ext}`), b); console.log(`${x.name}.${ext}`, `${Math.round(b.length / 1024)} KB`, x.shape, x.seen)
  }
} finally { await page.context().close(); rmSync(profile, { recursive: true, force: true }) }
