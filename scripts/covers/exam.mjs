// The exam of the covers: some sixty fixed cases chosen to hurt, their pictures
// and their notes, on one sheet. The same before and after a change.
//
//   npm run dev                                                   (another terminal)
//   node scripts/covers/exam.mjs --base http://127.0.0.1:5173 --out <folder> --tag before [--models models.json] [--only tiny,buried]
//   node scripts/covers/exam.mjs --out <folder> --sheet before,after
//
// models.json: { "hospital": "/path/to.ifc", … }, only of this computer: without
// it, the cases of the buildings made here (exam-models.mjs) are enough. It
// downloads nothing and sends nothing; the pictures stay in the folder.
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1] }
const base = arg('base', 'http://127.0.0.1:5173'), OUT = arg('out'), TAG = arg('tag', 'now'), only = arg('only', '').split(',').filter(Boolean), sheet = arg('sheet')
if (!OUT) throw new Error('--out <folder>')
const real = arg('models') ? JSON.parse(readFileSync(arg('models'), 'utf8')) : {}

// pick: how an element is found in a file that is not in the repository. Always the same one.
const el = (id, type, m, key, o = {}) => ({ id, type, m, kind: 'element', key, ...o })
export const CASES = [
  el('desk', 'normal', 'offices', 'T-23'), el('window', 'normal', 'offices', 'V-3S5'), el('door-in', 'inside', 'offices', 'D-2S3'), el('entry', 'normal', 'offices', 'ENTRY'),
  el('drain', 'tiny', 'offices', 'DRAIN'), el('basin', 'inside', 'offices', 'KW-3'), el('footing', 'buried', 'offices', 'F-31'), el('pipe-under', 'buried', 'offices', 'PIPE'),
  el('beam-long', 'long', 'offices', 'BEAM'), el('duct-long', 'long', 'offices', 'G-3'), el('slab', 'flat', 'offices', 'S-3'), el('roof', 'flat', 'offices', 'ROOF'), el('tile', 'flat', 'offices', 'TILE'),
  el('column-in', 'inside', 'offices', 'C-231'), el('wall-room', 'inside', 'offices', 'IS-24'), el('wall-front', 'flat', 'offices', 'WS-2'), el('wall-basement', 'buried', 'offices', 'I-06.6'),
  el('space', 'no shape', 'offices', 'R-32'), el('no-shape', 'no shape', 'offices', 'EMPTY'), el('not-there', 'gone', 'offices-2', 'V-3S5'),
  { id: 'gone', type: 'gone', m: 'offices-2', from: 'offices', kind: 'gone', key: 'V-3S5' }, { id: 'gone-inside', type: 'gone', m: 'offices-2', from: 'offices', kind: 'gone', key: 'IS-22' },
  { id: 'moved', type: 'moved', m: 'offices-2', from: 'offices', kind: 'moved', key: 'T-23' }, { id: 'moved-wall', type: 'moved', m: 'offices-2', from: 'offices', kind: 'moved', key: 'IS-24' },
  { id: 'five-floors', type: 'scattered', m: 'offices', kind: 'many', match: '^D-[1-5]S3$' }, { id: 'columns-all', type: 'scattered', m: 'offices', kind: 'many', match: '^C-' }, { id: 'windows-row', type: 'many alike', m: 'offices', kind: 'many', match: '^V-3S' }, { id: 'desks', type: 'scattered', m: 'offices', kind: 'many', match: '^T-' }, { id: 'one-door-each-end', type: 'scattered', m: 'offices', kind: 'many', match: '^(D-1S0|D-5N6)$' }, { id: 'everything', type: 'scattered', m: 'offices', kind: 'many', match: '.' },
  { id: 'clash-duct-beam', type: 'clash', m: 'offices', kind: 'clash', a: 'GB-23', b: 'I-26.6', at: [21.05, 6.66, 6.2] }, { id: 'clash-small-huge', type: 'clash', m: 'offices', kind: 'clash', a: 'DRAIN', b: 'S-3', at: [19.66, 8.26, 6.8] }, { id: 'clash-column-duct', type: 'clash', m: 'offices', kind: 'clash', a: 'G-3', b: 'C-331', at: [18, 7.9, 9.6] },
  el('red-on-red', 'same colour', 'brick', 'WS-2'), el('red-window', 'same colour', 'brick', 'V-3S5'), el('far-desk', 'far origin', 'far', 'T-23'), el('far-window', 'far origin', 'far', 'V-3S5'), el('lost-one', 'lost object', 'lost', 'LOST'), el('lost-other', 'lost object', 'lost', 'V-3S5'),
  el('gully', 'road', 'road', 'GULLY'), el('road-slab', 'road', 'road', 'RD30'), el('valve', 'only services', 'pipes', 'VALVE'), el('pipe', 'only services', 'pipes', 'P3'), el('land-piece', 'only ground', 'land', 'L77'), el('column-of-four', 'four columns', 'columns', 'C2'),
  { id: 'storey-four', type: 'four columns', m: 'columns', kind: 'storey' }, { id: 'storey', type: 'storey', m: 'offices', kind: 'storey', name: 'P02' }, { id: 'whole', type: 'whole', m: 'offices', kind: 'whole' }, { id: 'whole-far', type: 'whole', m: 'far', kind: 'whole' }, { id: 'whole-lost', type: 'whole', m: 'lost', kind: 'whole' }, { id: 'whole-land', type: 'whole', m: 'land', kind: 'whole' },
  // Of real files, if they are said.
  ...[['flat-door', 'inside', 'IFCDOOR', 0.5], ['flat-window', 'normal', 'IFCWINDOW', 0.6], ['flat-beam', 'long', 'IFCBEAM', 0.97], ['flat-slab', 'flat', 'IFCSLAB', 0.9], ['flat-stair', 'inside', 'IFCSTAIR', 0.5], ['flat-wall', 'inside', 'IFCWALLSTANDARDCASE', 0.4], ['flat-small', 'tiny', '.', 0.02]].map(([id, type, cls, at]) => ({ id, type, m: 'flats', kind: 'element', cls, at })),
  ...[['hosp-small', 'tiny', '.', 0.01], ['hosp-door', 'inside', 'IFCDOOR', 0.5], ['hosp-long', 'long', 'IFCWALL', 0.999]].map(([id, type, cls, at]) => ({ id, type, m: 'hospital', kind: 'element', cls, at })), { id: 'hosp-doors', type: 'scattered', m: 'hospital', kind: 'some', cls: 'IFCDOOR', share: 0.08 },
  ...[['drain-hosp', 'only services', '.', 0.05], ['pipe-hosp', 'only services', 'IFCPIPESEGMENT', 0.98]].map(([id, type, cls, at]) => ({ id, type, m: 'plumbing', kind: 'element', cls, at })),
  { id: 'bridge-piece', type: 'bridge', m: 'bridge', kind: 'element', cls: '.', at: 0.6 }, { id: 'bridge-small', type: 'bridge', m: 'bridge', kind: 'element', cls: '.', at: 0.1 }, { id: 'tower-window', type: 'tower', m: 'tower', kind: 'element', cls: '.', at: 0.5 }, { id: 'tower-doors', type: 'tower', m: 'tower', kind: 'some', cls: 'IFCDOOR', share: 0.2 },
].flatMap((c) => (['drain', 'window', 'red-window', 'clash-duct-beam', 'flat-door', 'five-floors', 'slab'].includes(c.id) ? [c, { ...c, id: `${c.id}-dark`, theme: 'dark' }] : [c]))

const types = { '.webp': 'image/webp', '.html': 'text/html', '.json': 'application/json' }
/** The files of the exam, only for this browser. */
const files = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/model/') ? real[u.slice(7)] : join(OUT, u), h = { 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Content-Type': types[/\.\w+$/.exec(u)?.[0]] ?? 'application/octet-stream' }
  if (!f || f.includes('..') || !existsSync(f)) { r.writeHead(404, h); r.end(); return }
  r.writeHead(200, { ...h, 'Content-Length': statSync(f).size }); createReadStream(f).pipe(r)
})
await new Promise((r) => files.listen(0, '127.0.0.1', r)); const store = `http://127.0.0.1:${files.address().port}`

const profile = mkdtempSync(join(tmpdir(), 'cover-exam-')), ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true, viewport: { width: 1500, height: 900 }, args: [`--use-angle=${process.env.GPU ?? 'gl-egl'}`, '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = ctx.pages()[0] ?? await ctx.newPage()

/** Runs in the page: it is the app that draws. */
async function take({ c, store, pick, clip, photo }) {
  const load = (x) => import(/* @vite-ignore */ x), [{ setRoom, readForCover }, recipes, { MADE, idOf }] = await Promise.all([load('/src/lib/covers/client.ts'), load('/src/lib/covers/recipes.ts'), load('/scripts/covers/exam-models.mjs')]), { INK } = recipes
  window.__blobs ??= new Map()
  const blobOf = async (m) => { if (!window.__blobs.has(m)) window.__blobs.set(m, MADE[m] ? new Blob([MADE[m]()]) : await (await fetch(`${store}/model/${m}`)).blob()); return window.__blobs.get(m) }
  const source = (m, only) => ({ key: `${m}${only ? `~${only}` : ''}`, blob: () => blobOf(m), ...(only ? { only: [only] } : {}) })
  const made = !!MADE[c.m]
  if (!pick) {
    if (!made && ['element', 'some'].includes(c.kind)) {
      const { port1, port2 } = new MessageChannel(), got = new Promise((r) => { port1.onmessage = (e) => { port1.close(); r(e.data) } })
      await readForCover({ blob: await blobOf(c.m), port: port2, most: 9e8 }); const m = await got, re = new RegExp(`^${c.cls === '.' ? '.*' : c.cls}$`), cls = m.classes.split('\n'), g = m.guids.split('\n')
      const l = cls.map((x, e) => ({ e, size: Math.hypot(...[0, 1, 2].map((k) => m.boxes[e * 6 + 3 + k] - m.boxes[e * 6 + k])) })).filter((x) => re.test(cls[x.e]) && Number.isFinite(x.size) && g[x.e]).sort((a, b) => a.size - b.size || a.e - b.e)
      if (!l.length) return { none: `no ${c.cls}` }
      pick = c.kind === 'some' ? l.filter((_, i) => i % Math.max(1, Math.round(1 / c.share)) === 0).map((x) => g[x.e]) : [g[l[Math.min(l.length - 1, Math.floor(c.at * l.length))].e]]
    } else if (c.kind === 'many') pick = [...new Set([...(await (await blobOf(c.m)).text()).matchAll(/^#\d+=IFC(?!SITE|BUILDING\(|BUILDINGSTOREY|PROJECT|SPACE|REL)\w+\('([^']{22})',\$,'([^']*)'/gm)].filter((x) => new RegExp(c.match).test(x[2])).map((x) => x[1]))]
    else pick = ['key', 'a', 'b'].flatMap((k) => (c[k] ? [idOf(c[k])] : []))
  }
  const up = ([x, y, z]) => [x, z, -y], one = [{ key: c.m }], jobs = {
    element: () => ({ sources: [source(c.m)], job: { models: one, close: true, painted: [{ model: 0, guids: pick, color: INK.bad }] } }),
    many: () => ({ sources: [source(c.m)], job: { models: one, painted: [{ model: 0, guids: pick, color: INK.bad }] } }), whole: () => ({ sources: [source(c.m)], job: { models: one } }), storey: () => ({ sources: [source(c.m)], job: { models: one, storey: c.name ? { name: c.name } : {} } }),
    clash: () => ({ sources: [source(c.m)], job: { models: one, close: true, at: up(c.at), painted: [{ model: 0, guids: [pick[0]], color: INK.a }, { model: 0, guids: [pick[1]], color: INK.b }] } }),
    gone: () => { const s = source(c.from, pick[0]); return { sources: [source(c.m), s], job: { models: [...one, { key: s.key }], close: true, painted: [{ model: 0, guids: pick, color: recipes.CHANGED.moved }, { model: 1, guids: pick, color: recipes.CHANGED.was, alone: recipes.CHANGED.removed, alpha: recipes.WAS, unlike: 0 }] } } },
    moved: () => { const s = source(c.from, pick[0]); return { sources: [source(c.m), s], job: { models: [...one, { key: s.key }], close: true, painted: [{ model: 0, guids: pick, color: recipes.CHANGED.moved }, { model: 1, guids: pick, color: recipes.CHANGED.was, alone: recipes.CHANGED.removed, alpha: recipes.WAS, unlike: 0 }] } } },
  }
  jobs.some = jobs.many
  const { sources, job } = jobs[c.kind](), t = performance.now(); let last = t, worst = 0, on = true; const tick = () => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; if (on) setTimeout(tick, 4) }; tick()
  const text = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }
  try {
    const s = await setRoom.take({ sources, keep: 420e6, job: { ...job, theme: c.theme ?? 'light', photo, clip } }); on = false
    const total = Math.round(performance.now() - t)
    if (!s?.image) return { pick, none: s?.none ?? 'nothing', total }
    const { image, clip: film, row, ...rest } = s
    return { pick, total, worst: Math.round(worst), gpu: setRoom.gpu, kb: Math.round(image.size / 1024), ...rest, image: await text(image), ...(row ? { row: await text(row) } : {}), ...(film ? { film: await text(film) } : {}) }
  } catch (e) { on = false; return { pick, none: `error: ${String(e?.message ?? e).slice(0, 200)}` } }
}

const round = (x, n = 2) => (typeof x === 'number' ? Number(x.toFixed(n)) : x)
/** Pictures in their size in a card, and beside them the one of a row. */
async function sheetOf(tags) {
  const data = tags.map((t) => JSON.parse(readFileSync(join(OUT, t, 'notes.json'), 'utf8'))), ids = CASES.map((c) => c.id).filter((id) => data.some((d) => d[id])), PER = 24
  for (let at = 0, n = 1; at < ids.length; at += PER, n++) {
    const cell = (t, id) => { const x = t[1][id]; if (!x) return '<td></td>'; const f = `${store}/${t[0]}/${id}.webp?${x.at ?? 0}`; return x.none ? `<td class=none>${x.none}</td>` : `<td title="${x.how}"><img src="${f}" class=md><img src="${x.has ? f.replace('.webp', '.row.webp') : f}" class=sm><div>${round(x.note?.mark, 1) ?? ''} ${x.how ?? ''}${x.taken ? ` −${x.taken}` : ''} · dots ${x.note?.dots} · open ${round(x.note?.open)} · in ${round(x.note?.inside)} · c ${round(x.note?.contrast)} / ${round(x.note?.blind)} · place ${x.note?.place} · ${x.ms.choose + x.ms.photo | 0} ms</div></td>` }
    const cols = tags.length > 1 ? 2 : 4, cells = ids.slice(at, at + PER).map((id) => `<table><tr><th colspan=${tags.length}>${id}</th></tr><tr>${tags.map((t, i) => cell([t, data[i]], id)).join('')}</tr></table>`)
    await page.setViewportSize({ width: cols * tags.length * 372 + 30, height: 900 }); await page.setContent(`<style>body{font:11px sans-serif;margin:8px;display:grid;grid-template-columns:repeat(${cols},max-content);gap:8px;background:#fff}td{width:360px;vertical-align:top;position:relative}th{text-align:left;font-size:13px}.md{width:280px;display:inline-block}.sm{width:72px;height:45px;margin-left:4px;vertical-align:top;border-radius:6px}.none{color:#a00;height:175px}</style>${cells.join('')}`)
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)))); const f = join(OUT, `sheet-${tags.join('-')}-${n}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f)
  }
}

try {
  if (sheet) await sheetOf(sheet.split(','))
  else {
    const dir = join(OUT, TAG), notes = join(dir, 'notes.json'), picks = join(OUT, 'picks.json'); mkdirSync(dir, { recursive: true })
    const kept = existsSync(notes) ? JSON.parse(readFileSync(notes, 'utf8')) : {}, chosen = existsSync(picks) ? JSON.parse(readFileSync(picks, 'utf8')) : {}
    await page.goto(new URL('/robots.txt', base).href)
    const photo = { width: 960, height: 600 }, clip = process.argv.includes('--clip') ? { seconds: 4.8, fps: 25, width: 640, height: 400 } : null
    const made = new Set(['offices', 'offices-2', 'brick', 'far', 'lost', 'columns', 'land', 'road', 'pipes'])
    for (const c of CASES) {
      if (only.length ? !only.some((o) => c.id === o || c.type === o || c.m === o) : false) continue
      if (!made.has(c.m) && !real[c.m]) continue
      const x = await page.evaluate(take, { c, store, pick: chosen[c.id], clip, photo })
      if (x.pick) chosen[c.id] = x.pick; delete x.pick
      if (x.image) writeFileSync(join(dir, `${c.id}.webp`), Buffer.from(x.image, 'base64')); if (x.film) writeFileSync(join(dir, `${c.id}.mp4`), Buffer.from(x.film, 'base64')); if (x.row) writeFileSync(join(dir, `${c.id}.row.webp`), Buffer.from(x.row, 'base64')); x.has = !!x.row; delete x.image; delete x.film; delete x.row
      kept[c.id] = { type: c.type, at: Date.now(), ...x }; writeFileSync(notes, JSON.stringify(kept, null, 1)); writeFileSync(picks, JSON.stringify(chosen))
      const n = x.note; console.log(c.id.padEnd(22), x.none ? `NONE ${x.none}` : `${x.how ?? ''} ${x.taken ?? ''} ${round(n?.mark, 1)} fill ${round(n?.fill)} dots ${n?.dots} open ${round(n?.open)} in ${round(n?.inside)} c ${round(n?.contrast)}/${round(n?.blind)} place ${n?.place} | choose ${x.ms.choose | 0} photo ${x.ms.photo | 0} total ${x.total} worst ${x.worst}`)
    }
  }
} finally { await ctx.close(); files.close(); rmSync(profile, { recursive: true, force: true }) }
