// Makes the example that opens at once: the corner building (./building.mjs) goes
// through the program as any job does, one day after another, and what is left is
// kept as a copy of the project with its pictures. Run it again when the building,
// a rule, the shape of what is kept or the drawing of the covers change:
//
//   npm run dev                                       (another terminal)
//   node scripts/example/make-pack.mjs http://127.0.0.1:5173 [samples of each photo]
//
// Leaves src/lib/workspace/example/corner/corner.zip. It downloads nothing. The test
// beside it (pack.test.ts) says when it is not the one of this building any more.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { chromium } from 'playwright-core'
import { FILES } from './building.mjs'
import { DAY_1, DAY_2, SHOTS } from './shots.mjs'
import { sheetOf } from './sheet.mjs'

const [, , base = 'http://127.0.0.1:5173', samples = '128', seen = ''] = process.argv, OUT = fileURLToPath(new URL('../../src/lib/workspace/example/corner/corner.zip', import.meta.url))
const limits = JSON.parse(readFileSync(new URL('../../fixtures/example/expected.json', import.meta.url), 'utf8')).limits
/** The day of the example. When it is opened, all its days are moved so that this one is that day. */
const TODAY = '2026-12-16', day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10)
const text = Object.fromEntries(Object.entries(FILES).map(([k, [, make]]) => [k, make()])), FLOOR = ['Level -1', 'Level 0', 'Level 1', 'Level 2']
const things = (t) => t.split('\n').flatMap((l) => { const m = /^#\d+=(IFC[A-Z]+)\('([^']{22})',#\d+,.*?,'([A-Z]-[^']+)'/.exec(l); return m ? [{ c: m[1], g: m[2], tag: m[3] }] : [] })

const profile = mkdtempSync(join(tmpdir(), 'example-')), ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true, timezoneId: 'UTC', args: [`--use-angle=${process.env.GPU ?? 'gl-egl'}`, '--enable-gpu', '--ignore-gpu-blocklist'] }), page = ctx.pages()[0] ?? await ctx.newPage()
page.on('pageerror', (e) => console.log('  page:', e.message.slice(0, 300)))
const ask = (file, fn, o) => page.evaluate(async ([file, fn, o]) => (await import(/* @vite-ignore */ `/scripts/example/${file}.mjs`))[fn](o), [file, fn, o])
/** Something done on a day and at an hour. */
const on = async (n, hour, fn, o = {}) => { await page.clock.setSystemTime(new Date(`${day(n)}T${hour}:00Z`)); const r = await ask('project', fn, o); console.log(day(n), hour, fn, r === undefined ? '' : JSON.stringify(r).slice(0, 200)); return r }

try {
  // The switches of the workspace, and a page with nothing of the app in it.
  await page.goto(new URL('/workspace/work?preview=pricing&round=1&site=1&lang=en', base).href); await page.waitForTimeout(3000); await page.goto(new URL('/robots.txt', base).href)
  const tags = Object.fromEntries([text.A2, text.S1, text.M1].flatMap(things).map((t) => [t.g, t.tag]))
  const drawn = await ask('photos', 'photos', { files: { A: text.A2, S: text.S1, M: text.M1 }, tags, shots: SHOTS, samples: Number(samples) }); console.log('photos', drawn.map((x) => Math.round(x.data.length * 0.75 / 1024)).join(' '), 'KB')
  if (seen) for (const x of drawn) writeFileSync(join(seen, x.name), Buffer.from(x.data, 'base64'))
  const shots = (v) => SHOTS.filter((s) => s.visit === v).map((s) => ({ ...s, data: drawn.find((x) => x.name === s.name).data, day: day(v === 1 ? DAY_1 : DAY_2), storey: FLOOR[s.floor] }))
  /** Corners that are easy to find: of the slabs and the columns. */
  const corners = [0, 3.9, 7.4].flatMap((z) => [[0, 4.8], [4.8, 0], [15, 0], [15, 12], [0, 12], [4.8, 4.8]].flatMap(([x, y]) => [[x, y, z]])).concat([5.2, 9.8].flatMap((x) => [4.8, 8].flatMap((y) => [[x, y, 0], [x, y, 3.4], [x, y, 3.9], [x, y, 7]])))
  const plan = (n, hour, second) => on(n, hour, 'plan', { files: { '': n < -9 ? text.A1 : text.A2, S: n < -9 ? text.S1 : text.S2, M: text.M1 }, by: 'Jonas', second: { on: second, today: TODAY } })
  const file = (k) => ({ name: FILES[k][0], text: text[k] })

  await on(-24, '09:05', 'version', { ...file('A1'), stream: '', by: 'Marta' })
  await on(-24, '09:12', 'version', { ...file('S1'), stream: 'S', by: 'Jonas' }); await on(-24, '09:20', 'seated', { stream: 'S', by: 'Jonas' })
  await on(-23, '10:30', 'version', { ...file('M1'), stream: 'M', by: 'Leila' }); await on(-23, '10:36', 'seated', { stream: 'M', by: 'Leila' }); await on(-23, '10:40', 'crossed', { stream: 'M' })
  await on(-22, '12:10', 'issueOfRule', { stream: '', ask: 'ask.rooms', title: 'issue.rooms', text: 'issue.rooms.text', who: 'Marta', by: 'Jonas', due: day(-6) })
  await on(-22, '12:20', 'issueOfRule', { stream: 'S', ask: 'ask.columns', title: 'issue.columns', text: 'issue.columns.text', who: 'Jonas', by: 'Marta', due: day(-6) })
  const first = await plan(-20, '16:00', 0)
  await on(DAY_1, '13:30', 'visit', { photos: shots(1), by: 'Leila', corners })
  await on(DAY_1, '13:40', 'done', { stream: 'S', text: text.S1, test: '^[A-Z]-[B01]', day: day(DAY_1), by: 'Leila', photos: ['IMG_0412.jpg', 'IMG_0419.jpg'] })
  const cut = await on(-11, '08:50', 'linesOf', { stream: '', storey: 'Level 0' }), sheet = sheetOf(cut)
  await on(-11, '09:00', 'sheet', { name: 'IVO-CB-ZZ-00-D2-A-0101.pdf', data: Buffer.from(sheet.pdf, 'latin1').toString('base64'), storey: 'Level 0', pairs: sheet.pairs, by: 'Marta' })
  await on(-3, '17:05', 'version', { ...file('A2'), stream: '', by: 'Marta' }); await on(-3, '17:15', 'version', { ...file('S2'), stream: 'S', by: 'Jonas' })
  await on(-3, '17:20', 'seated', { stream: 'S', by: 'Jonas' }); const hit = await on(-3, '17:25', 'crossed', { stream: 'S' })
  for (const [t, by] of [['issue.rooms', 'Marta'], ['issue.columns', 'Jonas']]) await on(-3, '17:40', 'answer', { title: t, by, status: 'closed' })
  const second = await plan(-3, '18:10', 9)
  await on(DAY_2, '13:10', 'visit', { photos: shots(2), by: 'Leila', corners })
  for (const [stream, t, test, photos] of [['S', 'S2', '^[A-Z]-2', ['IMG_0488.jpg']], ['', 'A2', '^(W-[01]\\.0|W-0\\.1|W-1\\.1[01]|V-0|F-0)', ['IMG_0488.jpg', 'IMG_0492.jpg']], ['M', 'M1', '^[KG]-[B01]', ['IMG_0497.jpg']]]) await on(DAY_2, '13:30', 'done', { stream, text: text[t], test, day: day(DAY_2), by: 'Leila', photos })
  await on(DAY_2, '15:00', 'issueOfClash', { stream: 'S', title: 'issue.clash', text: 'issue.clash.text', who: 'Jonas', by: 'Leila', due: day(2) })
  await on(DAY_2, '15:20', 'issueOfRule', { stream: '', ask: 'ask.doors', title: 'issue.door', text: 'issue.door.text', who: 'Marta', by: 'Jonas', due: day(4), high: true })
  await on(DAY_2, '15:40', 'issueOfPhoto', { photo: 'IMG_0492.jpg', title: 'issue.photo', text: 'issue.photo.text', who: 'Leila', by: 'Marta', due: day(1), tags: ['K-0.06'], things: things(text.M1) })
  await on(-1, '09:10', 'answer', { title: 'issue.clash', text: 'issue.clash.answer', by: 'Jonas' })
  await on(-1, '09:30', 'task', { title: 'task.photos', who: 'Leila', by: 'Marta', due: day(5) }); await on(-1, '09:31', 'task', { title: 'task.window', who: 'Marta', by: 'Jonas', due: day(3), state: 'doing' })
  await on(-1, '09:32', 'task', { title: 'task.plan', who: 'Jonas', by: 'Marta', due: day(6) }); await on(-1, '09:33', 'task', { title: 'task.stair', who: 'Leila', by: 'Jonas', due: day(-2), state: 'done' })
  const { pictures, none } = await on(-1, '12:00', 'covers'); console.log('covers', pictures.length, 'none:', none.join(', '))
  const { zip, missing, hollow } = await on(-1, '12:30', 'copy'); if (missing || hollow) throw new Error(`the copy is not whole: ${missing} ${hollow}`)
  if (hit.total !== 4 || hit.first !== 'IFCCOLUMN,IFCDOOR') throw new Error(JSON.stringify(hit))

  // ── What travels: each text open, to be read in any language and on any day ──
  const out = {}, put = (n, b, level = 9) => { out[n] = [b, { level, mtime: '1980-01-01' }] }
  for (const [n, b] of Object.entries(unzipSync(Buffer.from(zip, 'base64')))) {
    // The three sizes of a photo are one, and its small one.
    if (n === 'part.json' || n === 'things.json') continue
    if (/^photos\/.*\/original$/.test(n)) { const work = n.replace(/original$/, 'work'); put(work, b, 0); continue }
    if (/^photos\/.*\/work$/.test(n)) { if (!out[n]) put(n, b, 0); continue }
    if (/^photos\//.test(n)) put(n, b, 0); else if (n.endsWith('.gz')) put(n.replace(/\.gz$/, '.json'), gunzipSync(b)); else put(n, b)
  }
  pictures.forEach((p, i) => { const { image, row, ...rest } = p; put(`covers/${i}.webp`, Buffer.from(image, 'base64'), 0); if (row) put(`covers/${i}-row.webp`, Buffer.from(row, 'base64'), 0); pictures[i] = { ...rest, ...(row ? { row: true } : {}) } })
  put('covers.json', strToU8(JSON.stringify(pictures))); put('example.json', strToU8(JSON.stringify({ v: 1, day: TODAY, end: { first, second } })))
  const done = zipSync(out), sum = {}; for (const [n, [b]] of Object.entries(out)) { const k = n.split('/')[0]; sum[k] = (sum[k] ?? 0) + b.length }
  console.log(Object.entries(sum).map(([k, n]) => `${k} ${Math.round(n / 1024)}`).join(' · '), 'KB open'); console.log('corner.zip', done.length)
  if (done.length > limits.bytes) throw new Error(`it weighs ${done.length}`)
  if (/§[^§]*$/.test(strFromU8(out['covers.json'][0]))) throw new Error('half a mark')
  writeFileSync(OUT, done)
  // The same pictures on their own, for who has nothing yet: they do not wait for the pack.
  const own = fileURLToPath(new URL('../../src/components/covers/examples/corner/', import.meta.url)), seenAs = ['whole', 'clash', 'walls', 'column', '', 'door', 'duct'], count = {}; mkdirSync(own, { recursive: true })
  pictures.forEach((p, i) => { const theme = p.key.split('|').at(-2), n = count[theme] = (count[theme] ?? -1) + 1; if (seenAs[n]) writeFileSync(join(own, `${seenAs[n]}-${theme}.webp`), out[`covers/${i}.webp`][0]) })
} finally { await ctx.close(); rmSync(profile, { recursive: true, force: true }) }
