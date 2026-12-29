// @vitest-environment node
// The folder of the end of a job, against what must come out of it, that was
// written before the code: every path, every row of its table and every number
// of its first page. And what must never come out.

import { createHash } from 'node:crypto'
import { strFromU8, unzipSync } from 'fflate'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { jpeg } from '../../evidence/photo-fixture'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import { CONTRACT, madeUp, PROJECT, SECRET, TOLD, VERSION_NOTE, type MadeUp } from './made-up'

type Mods = typeof import('./job') & typeof import('./make') & typeof import('./left') & typeof import('./choose')
let m: Mods, up: MadeUp
const painted: number[][] = [], NOW = '2026-12-26T10:00:00.000Z'
/** A browser that draws, only as far as it needs: what is painted is written down. */
const PAINTED = jpeg({ size: [640, 480] })
function canvas(works = true): void {
  vi.stubGlobal('createImageBitmap', async () => { if (!works) throw new Error('no picture'); return { width: 1000, height: 500, close: () => undefined } })
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: () => undefined, fillRect: (...b: number[]) => { painted.push(b) }, set fillStyle(_: string) {} }), toBlob: (f: (b: Blob) => void) => f(new Blob([PAINTED as BlobPart], { type: 'image/jpeg' })) }) })
}
beforeAll(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); m = { ...await import('./job'), ...await import('./make'), ...await import('./left'), ...await import('./choose') } })
beforeEach(async () => { clearDbs(); storage.clear(); (await import('../projects/store')).loadProjects(); painted.length = 0; canvas(); up = await madeUp() })
afterEach(() => vi.unstubAllGlobals())

type Files = Record<string, Uint8Array>
const ALL = ['models', 'photos', 'documents', 'issues', 'rules', 'plans'] as const
/** The five of the truth. */
const FIVE = ['Minutes.pdf', 'Cálculo: losa <1>.pdf', 'Damp report.pdf', 'CON.pdf']
const folder = async (x: { lang?: string; place?: boolean; talk?: boolean; notes?: boolean; options?: boolean; /** Names of the documents that go. `start`: the ones that are ticked at first. */ docs?: readonly string[] | 'start'; kinds?: readonly (typeof ALL)[number][]; max?: number } = {}): Promise<{ files: Files; parts: Files[]; left: string[]; made: Awaited<ReturnType<Mods['makeFolder']>> }> => {
  const lang = x.lang ?? 'en', job = await m.readJob(up.projectId), docs = x.docs === 'start' ? m.startsTicked(job) : new Set(job.documents.filter((d) => (x.docs ?? FIVE).includes(d.p.name)).map((d) => d.p.id)), made = await m.makeFolder(job, { lang, kinds: new Set(x.kinds ?? ALL), docs, place: !!x.place, talk: !!x.talk, notes: !!x.notes, options: x.options }, { now: NOW, ...(x.max ? { max: x.max } : {}) })
  const parts = await Promise.all(made.parts.map(async (b) => unzipSync(new Uint8Array(await b.arrayBuffer())))), files: Files = {}
  for (const p of parts) for (const [k, v] of Object.entries(p)) { expect(files[k], `${k} twice`).toBeUndefined(); files[k] = v }
  return { files, parts, left: made.left.map((l) => m.leftText(lang, l, 'maker')), made }
}
const page = (f: Files, path: string): string => strFromU8(f[path])
const words = (html: string): string => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const csv = (f: Files): string[] => { const t = new TextDecoder('utf-8', { ignoreBOM: true }).decode(f['index.csv']); expect(t[0]).toBe('\uFEFF'); return t.slice(1).trimEnd().split('\r\n') }

// ── The truth ─────────────────────────────────────────────────────────────────
const DAMP = '4 Issues/001 Damp in the slab.html'
/** Path, and its row without the size and the sum. */
const TRUTH: ReadonlyArray<readonly [path: string, row: string]> = [
  ['index.html', 'index.html,Page of this folder,,,,'],
  ['1 Models/Architecture/ARQ.ifc', 'ARQ.ifc,Model,2026-09-01,Architecture,,Delivery rules v1'],
  ['1 Models/Structure/EST.ifc', 'EST.ifc,Model,2026-10-05,Structure,,Delivery rules v1'],
  ['1 Models/Architecture/ARQ (v2).ifc', 'ARQ.ifc,Model,2026-11-20,Architecture,,Delivery rules v2'],
  ['2 Photos/2026-11-12/photo.jpg', 'photo.jpg,Photo,2026-11-12,,,'],
  ['2 Photos/2026-11-12/IMG_0001.jpg', 'IMG_0001.jpg,Photo,2026-11-12 09:00,,Level 1 · Kitchen,Slab S-1'],
  ['2 Photos/2026-11-12/IMG_0002.jpg', 'IMG_0002.jpg,Photo,2026-11-12 09:05,,Level 1,'],
  ['2 Photos/2026-11-12/IMG_0003.jpg', 'IMG_0003.jpg,Photo,2026-11-12 09:10,,Level 1,'],
  ['2 Photos/2026-11-12/IMG_0004.jpg', 'IMG_0004.HEIC,Photo,2026-11-12 09:15,,,'],
  ['2 Photos/2026-11-12.html', '"Photos of November 12, 2026",Page of this folder,2026-11-12,,,'],
  ['2 Photos/2026-11-13/IMG_0101.jpg', 'IMG_0101.jpg,Photo,2026-11-13 08:00,,Level 1,'],
  ['2 Photos/2026-11-13/IMG_0102.jpg', 'IMG_0102.jpg,Photo,2026-11-13 08:10,,,'],
  ['2 Photos/2026-11-13/IMG_0103.jpg', 'IMG_0103.jpg,Photo,2026-11-13 08:20,,,'],
  ['2 Photos/2026-11-13/img_0103 (2).JPG', 'img_0103.JPG,Photo,2026-11-13 08:30,,,'],
  ['2 Photos/2026-11-13.html', '"Photos of November 13, 2026",Page of this folder,2026-11-13,,,'],
  ['2 Photos/2026-12-02/IMG_0201.jpg', 'IMG_0201.jpg,Photo,2026-12-02 10:00,,Level 1 · Kitchen,Issue 1: Damp in the slab'],
  ['2 Photos/2026-12-02/IMG_0202.jpg', 'IMG_0202.jpg,Photo,2026-12-02 10:05,,,Structure · v1'],
  ['2 Photos/2026-12-02/IMG_0203.jpg', 'IMG_0203.jpg,Photo,2026-12-02 10:10,,,'],
  ['2 Photos/2026-12-02.html', '"Photos of December 2, 2026",Page of this folder,2026-12-02,,,'],
  ['3 Documents/Minutes.pdf', 'Minutes.pdf,Document,2026-11-01,,,'],
  ['3 Documents/Minutes (2).pdf', 'Minutes.pdf,Document,2026-11-15,,,Structure · v1'],
  ['3 Documents/Cálculo- losa -1-.pdf', "Cálculo: losa <1>.pdf,Document,2026-11-20,,,'=SUM(1)*Slab"],
  ['3 Documents/Damp report.pdf', 'Damp report.pdf,Document,2026-12-05,,,Issue 1: Damp in the slab'],
  ['3 Documents/CON_.pdf', 'CON.pdf,Document,2026-12-06,,,"November 13, 2026"'],
  ['4 Issues/Issues.bcfzip', 'Issues.bcfzip,Issues for other programs (BCF),2026-12-26,,,'],
  [DAMP, 'Damp in the slab,Issue,2026-12-02,,,'],
  ['4 Issues/002 Beam through the duct -script-alert(1)-script-.html', 'Beam through the duct <script>alert(1)</script>,Issue,2026-10-06,,,'],
  ['4 Issues/003 The door opens the wrong way.html', 'The door opens the wrong way,Issue,2026-11-21,,,'],
  ['4 Issues/004 Is the fire rating missing-.html', 'Is the fire rating missing?,Issue,2026-11-22,,,'],
  ['5 Rules/Delivery rules v1.ids', 'Delivery rules v1.ids,Rules,2026-08-01,,,"Architecture · v1; Structure · v1"'],
  ['5 Rules/Delivery rules v2.ids', 'Delivery rules v2.ids,Rules,2026-11-10,,,Architecture · v2'],
  ['6 Plans/Level 1.pdf', 'Level 1.pdf,Plan,2026-09-02,,Level 1,'],
  ['Pictures of the first page/Architecture v2.jpg', 'Architecture · v2,Picture of a model,,Architecture,,'],
  ['Pictures of the first page/2026-11-12 photo.jpg', 'photo.jpg,Small copy for the first page,2026-11-12,,,'],
  ['Pictures of the first page/2026-11-12 IMG_0001.jpg', 'IMG_0001.jpg,Small copy for the first page,2026-11-12,,,'],
  ['Pictures of the first page/2026-11-12 IMG_0002.jpg', 'IMG_0002.jpg,Small copy for the first page,2026-11-12,,,'],
  ['Pictures of the first page/2026-11-13 IMG_0101.jpg', 'IMG_0101.jpg,Small copy for the first page,2026-11-13,,,'],
  ['Pictures of the first page/2026-11-13 IMG_0102.jpg', 'IMG_0102.jpg,Small copy for the first page,2026-11-13,,,'],
  ['Pictures of the first page/2026-11-13 IMG_0103.jpg', 'IMG_0103.jpg,Small copy for the first page,2026-11-13,,,'],
  ['Pictures of the first page/2026-12-02 IMG_0201.jpg', 'IMG_0201.jpg,Small copy for the first page,2026-12-02,,,'],
  ['Pictures of the first page/2026-12-02 IMG_0202.jpg', 'IMG_0202.jpg,Small copy for the first page,2026-12-02,,,'],
  ['Pictures of the first page/2026-12-02 IMG_0203.jpg', 'IMG_0203.jpg,Small copy for the first page,2026-12-02,,,'],
]
const NUMBERS = ['Versions: 3 · Models: 2 ·', 'Photos: 12 · Days: 3 ·', 'Documents: 5 ·', 'Ended: 2 · Still open: 2', 'Sets of rules: 2', 'Plans: 1 ·']

describe('the folder of the end of a job', () => {
  it('has the files that it must, each one in its row and with its sum', async () => {
    const { files, parts } = await folder()
    expect(parts).toHaveLength(1); expect(Object.keys(files).sort()).toEqual([...TRUTH.map(([p]) => p), 'checksums.txt', 'index.csv'].sort())
    const [head, ...rows] = csv(files)
    expect(head).toBe('Path,Name,Kind,Date,Discipline,Place,Linked to,Size in bytes,SHA-256')
    expect(rows).toEqual(TRUTH.map(([p, row]) => `${p},${row},${files[p].length},${createHash('sha256').update(files[p]).digest('hex')}`))
    expect(strFromU8(files['checksums.txt']).trimEnd().split('\n')).toEqual([...TRUTH.map(([p]) => p), 'index.csv'].map((p) => `${createHash('sha256').update(files[p]).digest('hex')}  ${p}`))
    expect(strFromU8(files['1 Models/Architecture/ARQ (v2).ifc'])).toContain('architecture two'); expect(strFromU8(files['3 Documents/Minutes (2).pdf'])).toContain('second day')
  })

  it('what each kind weighs is what its own folder weighs, without the small pictures of the first page', async () => {
    const { files } = await folder(), said = words(page(files, 'index.html')), { fmtBytes } = await import('../cde/model')
    for (const [dir, line] of [['1 Models/', 'Versions: 3 · Models: 2 · '], ['2 Photos/', 'Photos: 12 · Days: 3 · ']]) expect(said).toContain(line + fmtBytes(Object.entries(files).reduce((n, [k, v]) => n + (k.startsWith(dir) && !k.endsWith('.html') ? v.length : 0), 0), 'en'))
  })

  it('its first page says the numbers, and the two questions are answered with it', async () => {
    const { files } = await folder(), html = page(files, 'index.html'), said = words(html)
    for (const n of NUMBERS) expect(said).toContain(n)
    expect(said).toContain(PROJECT); expect(html).not.toContain('<b>&')
    // «The photos of the slab before it was poured», «How the damp in the slab ended».
    expect(said).toMatch(/November 12, 2026 Photos: 5 .{0,40}Reinforcement of the slab, before it was poured/)
    expect(said).toMatch(/1 · Damp in the slab Closed on December 10, 2026 by Marc.{0,80}The pump works again and the slab is dry/)
    expect(said).toMatch(/v2 .{0,12}the last one/); expect(said).toContain('2 of 12 rules are not met.'); expect(said).toContain('Problems found: 10')
    expect(said).toContain('It was called “CON.pdf”.'); expect(said).toContain('Version 2')
    const damp = words(page(files, DAMP)); for (const x of ['Water comes out next to the kitchen.', 'Olga', 'Marc', 'Slab S-1', TOLD, 'Seen on the site. Thank you.', 'IMG_0201.jpg', 'Damp report.pdf']) expect(damp).toContain(x)
  })

  it('runs nothing, calls nobody, and every file is reached from the first page', async () => {
    for (const lang of ['en', 'es', 'ja']) {
      const { files } = await folder({ lang, place: true, talk: true }), seen = new Set(['index.html']), todo = ['index.html']
      while (todo.length) {
        const at = todo.pop()!, html = page(files, at), dir = at.includes('/') ? at.slice(0, at.lastIndexOf('/') + 1) : ''
        expect(html).toMatch(new RegExp(`^<!DOCTYPE html><html lang="${lang}">`)); expect(html).not.toMatch(/<script|<iframe|<object|<embed|<link|<form|javascript:|@import|url\(/i)
        const tags = [...html.matchAll(/<[a-z][^>]*>/gi)].map((t) => t[0]), ids = new Set(tags.flatMap((t) => / id="([^"]+)"/.exec(t)?.[1] ?? [])); for (const t of tags) expect(t).not.toMatch(/\son[a-z]+\s*=/i)
        expect((html.match(/<h1/g) ?? []).length).toBe(1); for (const t of tags.filter((x) => x.startsWith('<img'))) expect(t).toMatch(/ alt="[^"]+"/)
        for (const t of tags) for (const [, , url] of t.matchAll(/\s(href|src|srcset|action|poster)="([^"]*)"/g)) {
          if (url.startsWith('data:image/')) continue
          expect(url).not.toMatch(/^[a-z][a-z0-9+.-]*:|^\/|\\/i)
          const [to, hash] = url.split('#'); if (!to) { expect(ids.has(hash), `${at} #${hash}`).toBe(true); continue }
          const path = `${dir}${decodeURIComponent(to)}`.replace(/[^/]+\/\.\.\//g, ''); expect(files[path], `${at} → ${path}`).toBeDefined()
          if (!seen.has(path)) { seen.add(path); if (path.endsWith('.html')) todo.push(path) }
        }
      }
      expect(Object.keys(files).filter((p) => !seen.has(p))).toEqual([]); expect(seen.size).toBe(TRUTH.length + 2)
    }
  })

  it('gives no place, no camera and nothing covered; the place only when it is asked for', async () => {
    const { files, left } = await folder(), all = Object.entries(files).map(([k, v]) => k + strFromU8(v, true)).join('\n')
    expect(all).not.toMatch(/SecretMaker|SecretPhone|Exif/); expect(all).not.toMatch(/41\.40|2\.174/)
    expect(painted).toEqual([[100, 100, 200, 100], [32, 32, 64, 32]]); expect(files['Pictures of the first page/2026-11-12 IMG_0002.jpg']).toEqual(PAINTED); expect(files['2 Photos/2026-11-12/IMG_0002.jpg']).toEqual(PAINTED)
    expect(words(page(files, '2 Photos/2026-11-12.html'))).toContain('Something in this photo is covered.'); expect(left).toContain('Photos that know the place where they were taken, that is not given: 1.')
    const told = await folder({ place: true }); expect(csv(told.files).find((r) => r.startsWith('2 Photos/2026-11-12/IMG_0003.jpg'))).toContain('"Level 1 · 41.40363, 2.17436"'); expect(told.left.join()).not.toContain('know the place')
    expect(strFromU8(told.files['2 Photos/2026-11-12/IMG_0003.jpg'], true)).not.toContain('Exif'); expect(words(page(told.files, '2 Photos/2026-11-12.html'))).toContain('41.40363, 2.17436')
  })

  it('what the team wrote between themselves stays, and it is said; with the tick it goes', async () => {
    const all = async (talk: boolean): Promise<{ text: string; left: string[] }> => { const { files, left } = await folder({ talk }), bcf = unzipSync(files['4 Issues/Issues.bcfzip']); return { text: [...Object.values(files), ...Object.values(bcf)].map((b) => strFromU8(b)).join('\n'), left } }
    const off = await all(false); expect(off.text).not.toContain(SECRET); expect(off.text.split(TOLD).length).toBeGreaterThan(3); expect(off.left).toContain('Messages that the team wrote between themselves in the issues: 1.')
    const on = await all(true); expect(on.text.split(SECRET)).toHaveLength(3); expect(on.left.join()).not.toContain('between themselves')
  })

  it('what the team wrote is still of the team after going out in a BCF and coming back; what others wrote is not', async () => {
    const F = await import('../bcf/test-file'), { putRows } = await import('../bcf/store'), I = await import('../issues/store'), k = (await F.bring(F.FILE21)).kept[0]
    const i = (await I.allIssues()).find((x) => x.comments.some((c) => c.text === SECRET))!, own = i.comments.find((c) => c.text === SECRET)!, topic = { ...k.base, guid: i.guid, comments: [{ guid: own.guid, date: own.at, author: own.by, text: own.text }] }
    const has = async (known: unknown[]): Promise<boolean> => { expect(await putRows([{ guid: i.guid, kept: { ...k, guid: i.guid, base: topic }, known: known as never }])).toBe(true); return Object.values((await folder()).files).some((b) => strFromU8(b).includes(SECRET)) }
    expect(await has([{ at: 1, gave: true, t: topic }, { at: 2, t: topic }])).toBe(false)
    expect(await has([{ at: 1, t: topic }, { at: 2, gave: true, t: topic }])).toBe(true)
  })

  it('says what does not go: what is not here, what cannot be painted, what is open and what was not chosen', async () => {
    const { changeProjects } = await import('../projects/store'), { dropProofs } = await import('../../evidence/store')
    changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((d) => (d.label === 'v2' ? { ...d, fileId: undefined } : d)) })))
    canvas(false); expect(await dropProofs(up.projectId, [up.photo['IMG_0203.jpg']])).toBe(true)
    const { files, left } = await folder({ kinds: ['models', 'photos', 'issues'] }), said = words(page(files, 'index.html'))
    expect(left).toContain('Photos that could not be cleaned of what must not be seen: IMG_0002.jpg.'); expect(said).toContain('Photos that could not be cleaned of what must not be seen: 1.'); expect(said).not.toContain('IMG_0002')
    for (const x of ['Versions whose file was not in the browser: Architecture · v2.', 'Issues that were still open: #3 The door opens the wrong way, #4 Is the fire rating missing?.', 'Not chosen by whoever made this folder: Documents (9), Rules (2), Plans (1).']) { expect(left).toContain(x); expect(said).toContain(x) }
    expect(Object.keys(files).some((p) => /^[356] /.test(p))).toBe(false); expect(files['2 Photos/2026-11-12/IMG_0002.jpg']).toBeUndefined(); expect(said).toContain('Photos: 10 · Days: 3'); expect(said).toContain('Versions: 2 · Models: 2')
    expect(said).not.toContain('The door opens the wrong way 3 Documents')
  })

  it('the options that were not chosen are not in the folder: the maker reads their names, and the client how many, only with the tick', async () => {
    const { changeProjects } = await import('../projects/store'), { addDelivery } = await import('../projects/model'), { endLine, putLine } = await import('../projects/lines'), before = await folder()
    expect(before.left.join()).not.toContain('Options')
    changeProjects((l) => {
      const v = l.find((p) => p.id === up.projectId)!.deliveries[0], s = v.stream ?? '', add = (x: typeof l, tag: string): typeof l => putLine(addDelivery(x, up.projectId, { ...v, id: `opt-${tag}`, sha256: `opt${tag}`, fileName: `secret-${tag}.ifc`, stream: `${s}~o${tag}`, note: `note ${tag}`, checkKey: `ids:only-${tag}`, rules: `Rules of ${tag}` }, null)[0], up.projectId, { id: `${s}~o${tag}`, name: `Idea ${tag}`, at: v.at, from: v.id })
      // One is still being studied, one was put away and one was chosen.
      let x = add(add(add([...l], 'A'), 'B'), 'C'); x = endLine(x, up.projectId, `${s}~oB`, { what: 'kept', at: v.at, by: 'Ana' }); return endLine(x, up.projectId, `${s}~oC`, { what: 'chosen', at: v.at, by: 'Ana', as: v.id })
    })
    const text = (f: Record<string, Uint8Array>): string => Object.entries(f).map(([k, v]) => k + strFromU8(v)).join('\n'), told = 'Options that were studied and not chosen', waits = 'Options that nobody has decided about yet'
    const off = await folder(), on = await folder({ options: true })
    for (const x of [off, on]) { expect(Object.keys(x.files).sort()).toEqual(Object.keys(before.files).sort()); expect(text(x.files)).not.toMatch(/secret-|Idea [ABC]|note [ABC]|Rules of/); expect(x.left.find((y) => y.startsWith(told))).toMatch(/: [^,]*Option B «Idea B» · B1\.$/); expect(x.left.find((y) => y.startsWith(waits))).toMatch(/: [^,]*Option A «Idea A» · A1\.$/) }
    // Which one was chosen: whoever makes the folder reads it always; the client, only with the tick, and by its letter.
    const was = 'Options that were chosen'; expect(off.left.find((x) => x.startsWith(was))).toMatch(/Option C «Idea C» → .*v1\. The client does not read it\.$/); expect(on.left.find((x) => x.startsWith(was))).toMatch(/→ .*v1\.$/)
    expect(text(off.files)).not.toMatch(/Option C|was chosen/); expect(words(page(on.files, 'index.html'))).toMatch(/this is the one that was chosen: [^.]*Option C\./); expect(text(on.files)).not.toContain(was)
    for (const x of [told, waits]) { expect(text(off.files)).not.toContain(x); expect(words(page(on.files, 'index.html'))).toContain(`${x}: 1.`) }
  })

  it('an issue of an option that does not count is in no number of the folder: it is apart, with its option by its letter, and in a column of the table', async () => {
    const { changeProjects } = await import('../projects/store'), { addDelivery } = await import('../projects/model'), { putLine } = await import('../projects/lines'), { changeIssues } = await import('../issues/store'), before = await folder()
    // Damp (1) and the duct (2) were ended. The duct was only ever in option A, that nobody has chosen: ended 1, open 2, apart 1.
    expect(words(page(before.files, 'index.html'))).toContain('Ended: 2 · Still open: 2')
    let of = ''
    changeProjects((l) => { const v = l.find((p) => p.id === up.projectId)!.deliveries[0], s = v.stream ?? ''; of = `${s}~oA`; return putLine(addDelivery([...l], up.projectId, { ...v, id: 'opt-A', sha256: 'optA', stream: of }, null)[0], up.projectId, { id: of, name: 'Idea A', at: v.at, from: v.id }) })
    await changeIssues((l) => ({ issues: l.map((i) => (i.n === 2 ? { ...i, clash: { cause: 'c', pairs: [`${of}|w~Structure|p`] } } : i)) }))
    // Nobody said that the options are told: of its issue there is nothing anywhere, and whoever makes the folder reads which one stays out.
    const no = await folder(), all = Object.entries(no.files).filter(([k]) => /html|csv$/.test(k)).map(([k, v]) => k + strFromU8(v)).join()
    expect(words(page(no.files, 'index.html'))).toContain('Ended: 1 · Still open: 2'); expect(all).not.toMatch(/duct|do not count|Option A/i); expect(Object.keys(no.files).filter((k) => k.startsWith('4 Issues/00'))).toHaveLength(3); expect(no.left.join()).toMatch(/Issues of options that do not count: #2 .*duct/i)
    const { files, left } = await folder({ options: true }), said = words(page(files, 'index.html')), rows = csv(files), its = rows.findIndex((r) => r.startsWith('4 Issues/002')), text = Object.entries(files).filter(([k]) => /html|csv$/.test(k)).map(([, v]) => strFromU8(v)).join()
    expect(said).toContain('Ended: 1 · Still open: 2'); expect(said).toContain('Of options that do not count: 1'); expect(said.split('Of options that do not count')[0]).not.toMatch(/2 · .*duct/i); expect(left.join()).not.toMatch(/still open: [^.]*#2/)
    expect(words(page(files, rows[its].split('.html')[0] + '.html'))).toMatch(/It is of .*Option A \(being studied: it does not count\), and it is not in the numbers of the job\./)
    expect(rows[0]).toMatch(/,SHA-256,Of an option that does not count$/); expect(rows[its]).toMatch(/Option A \(being studied: it does not count\)"?$/); expect(rows.filter((r) => /Option A/.test(r))).toHaveLength(1); expect(csv(before.files)[0]).toMatch(/,SHA-256$/)
    expect(text).not.toContain('Idea A')
  })

  it('nobody\'s mail address is in what the client gets, and their name is', async () => {
    const { changeIssues } = await import('../issues/store')
    await changeIssues((l) => ({ issues: l.map((i) => (i.n === 3 ? { ...i, assignee: 'luis@obra.es', author: 'Ana Ruiz <ana@obra.es>', comments: [...i.comments, { guid: 'mail', at: i.created, by: 'berta@obra.es', text: 'Seen on site' }], events: [...i.events, { at: i.created, by: 'ana@obra.es', what: 'assignee' as const, to: 'luis@obra.es' }] } : i)) }))
    const { files } = await folder({ talk: true }), all = Object.entries(files).filter(([k]) => /html|csv$/.test(k)).map(([, v]) => strFromU8(v)).join(), bcf = Object.entries(unzipSync(files[Object.keys(files).find((k) => k.endsWith('.bcfzip'))!])).map(([, v]) => strFromU8(v)).join()
    for (const x of [all, bcf]) { expect(x).not.toMatch(/@obra\.es/); for (const who of ['luis', 'Ana Ruiz', 'berta']) expect(x).toContain(who) }
  })

  it('a photo without a date has its page, and a document says which one it takes the place of', async () => {
    const ev = await import('../../evidence/store'), { changeIssues } = await import('../issues/store'), had = await ev.evidenceOf(up.projectId), first = had.proofs.find((p) => p.kind === 'photo')!, [a, b] = had.papers.filter((p) => p.name === 'Minutes.pdf').sort((x, y) => (x.addedAt < y.addedAt ? -1 : 1))
    await ev.addProofs([{ ...first, id: 'f'.repeat(64), name: 'scene.jpg', said: [], read: { ...first.read, at: null, place: null } }, { ...first, id: 'd'.repeat(64), name: 'away.jpg', said: [] }]); await ev.keepFile(up.projectId, 'f'.repeat(64), { thumb: new Blob([jpeg({}) as BlobPart]) })
    await ev.say(up.projectId, 'Olga', new Map([[b.id, [{ what: 'link' as const, value: { to: 'proof' as const, id: a.id, name: a.name }, from: 'person' as const }]]])); await changeIssues((l) => ({ issues: l.map((i) => (i.n === 3 ? { ...i, site: { proof: 'f'.repeat(64) } } : i)) }))
    const { files, left } = await folder(), html = page(files, 'index.html'); expect(html).toContain('src="2%20Photos/Without%20a%20date/scene.jpg"')
    expect(files['2 Photos/Without a date/scene.jpg']).toBeDefined(); expect(words(page(files, '2 Photos/Without a date.html'))).toContain('Issue 3: The door opens the wrong way'); expect(page(files, '4 Issues/003 The door opens the wrong way.html')).toContain('src="../2%20Photos/Without%20a%20date/scene.jpg"')
    expect(words(html)).toContain('Newer version of Minutes.pdf'); expect(words(html)).toContain('Photos: 13 · Days: 3 ·')
    for (const x of ['Photos that were not in the browser: away.jpg.', 'Photos that go only in small, because the browser had nothing better: scene.jpg.']) expect(left).toContain(x)
    expect(Object.keys(files).join()).not.toMatch(/away/)
  })

  it('at first are ticked the ones linked to something, and never what can say where it was recorded', async () => {
    const job = await m.readJob(up.projectId), start = m.startsTicked(job), names = (f: (id: string) => boolean): string[] => job.documents.filter((x) => f(x.p.id)).map((x) => x.p.name)
    expect(names((id) => start.has(id))).toEqual(['Minutes.pdf', 'Cálculo: losa <1>.pdf', 'Damp report.pdf', 'CON.pdf']); expect(names((id) => !start.has(id)).sort()).toEqual([CONTRACT, 'DJI_0007.MP4', 'DJI_0007.SRT', 'Minutes.pdf', 'crane.mov'])
    for (const n of ['a.gpx', 'a.KML', 'a.kmz', 'a.srt', 'DJI_1.LRF', 'x.insv', 'x.360', 'a.mkv', 'a.tcx', 'a.fit', 'a.dng', 'a.TIF', 'a.heic']) expect(m.saysWhere({ name: n, type: '', kind: 'document' }), n).toBe(true)
    for (const n of ['a.pdf', 'a.docx', 'plan.dwg', 'a.png', 'a.jpg']) expect(m.saysWhere({ name: n, type: '', kind: 'document' }), n).toBe(false)
    expect(m.saysWhere({ name: 'film', type: 'video/mp4', kind: 'document' })).toBe(true)
  })

  it('what was not chosen is told by its name to whoever makes it, and to the client only how many', async () => {
    const all = async (docs: readonly string[] | 'start'): Promise<{ text: string; left: string[]; index: string; files: Files }> => { const { files, left } = await folder({ docs }), bcf = unzipSync(files['4 Issues/Issues.bcfzip']); return { text: [...Object.entries(files), ...Object.entries(bcf)].map(([k, b]) => k + strFromU8(b)).join('\n'), left, index: words(page(files, 'index.html')), files } }
    const first = await all('start'); expect(first.text).not.toMatch(/Contract with|DJI_0007|crane|latitude|41\.40/)
    expect(first.left).toContain(`Documents that you did not choose: Contract with Pérez.pdf, Minutes.pdf.`); expect(first.left).toContain('Files that can say where they were recorded, such as videos and tracks: crane.mov, DJI_0007.MP4, DJI_0007.SRT.')
    expect(first.index).toContain('Not chosen by whoever made this folder: Documents (2).'); expect(first.index).toContain('Files that can say where they were recorded, such as videos and tracks: 3.')
    // Attached to an issue and not chosen, it does not go by the door of the issue.
    const none = await all([]); expect(none.text).not.toMatch(/Damp report|Minutes|CON\.pdf|Cálculo/); expect(none.index).toContain('Documents (6)'); expect(none.left.join()).toContain('Damp report.pdf')
  })

  it('nor by the door of a BCF that brought its own files, and with nothing of another program that nobody has looked at', async () => {
    const F = await import('../bcf/test-file'), { putRows } = await import('../bcf/store'), k = (await F.bring(F.FILE21)).kept[0]; expect(k.markup).toContain('nota.pdf')
    expect(await putRows([{ guid: up.issues[0].guid, kept: { ...k, guid: up.issues[0].guid }, known: [] }])).toBe(true)
    const { files } = await folder(), bcf = unzipSync(files['4 Issues/Issues.bcfzip']), text = Object.entries(bcf).map(([p, b]) => p + strFromU8(b)).join('\n'); expect(text).toContain('Damp in the slab'); expect(text).not.toMatch(/nota\.pdf|DocumentReference/)
  })

  it('a video and its track go whole when they are ticked, and only then', async () => {
    const { files, left } = await folder({ docs: ['DJI_0007.MP4', 'DJI_0007.SRT'] }), rows = csv(files)
    expect(strFromU8(files['3 Documents/DJI_0007.MP4'])).toBe('film'); expect(strFromU8(files['3 Documents/DJI_0007.SRT'])).toContain('latitude: 41.403630'); expect(rows.find((r) => r.includes('DJI_0007.MP4'))).toContain(',Video,'); expect(rows.find((r) => r.includes('DJI_0007.SRT'))).toContain(',Track,')
    expect(left).toContain('Files that can say where they were recorded, such as videos and tracks: crane.mov.'); expect(words(page(files, DAMP))).toContain('DJI_0007.MP4')
  })

  it('a kind that was not chosen does not show its names in the others', async () => {
    const text = (f: Files): string => Object.entries(f).map(([k, b]) => k + strFromU8(b)).join('\n')
    const photos = text((await folder({ kinds: ['photos'] })).files); expect(photos).not.toMatch(/Issue 1|Structure|Delivery rules|Minutes/); expect(words(photos)).toContain('Slab S-1')
    const models = text((await folder({ kinds: ['models'] })).files); expect(models).not.toMatch(/Delivery rules|Damp|Kitchen/); expect(words(models)).toContain('2 of 12 rules are not met.')
    const rules = text((await folder({ kinds: ['rules', 'documents'] })).files); expect(rules).not.toMatch(/Structure|Architecture|Issue 1:/)
  })

  it('the note of a version goes only with its tick, and without it only how many there are is said', async () => {
    const off = await folder(); expect(page(off.files, 'index.html')).not.toContain('Sent late'); expect(off.left).toContain('Notes that the team wrote in the versions: 1.'); expect(words(page(off.files, 'index.html'))).toContain('Notes that the team wrote in the versions: 1.')
    const on = await folder({ notes: true }); expect(words(page(on.files, 'index.html'))).toContain(VERSION_NOTE); expect(on.left.join()).not.toContain('Notes that')
  })

  it('its first page has some small photos of each day and the picture of a model that there is, all with their words', async () => {
    const { files } = await folder(), html = page(files, 'index.html'), pictures = [...html.matchAll(/<img src="([^"]+)" alt="([^"]+)"/g)].map((x) => [decodeURIComponent(x[1]), x[2]])
    expect(pictures.map((x) => x[0])).toEqual(TRUTH.map(([p]) => p).filter((p) => p.startsWith('Pictures'))); expect(pictures[0][1]).toBe('Architecture · v2, cut to see inside'); expect(pictures[2][1]).toBe('Reinforcement of the slab, before it was poured')
    const sums = Object.entries(files).filter(([p]) => !p.includes('IMG_0002')).map(([, b]) => createHash('sha256').update(b).digest('hex')); expect(new Set(sums).size).toBe(sums.length)
    expect(Object.keys((await folder({ kinds: ['documents'] })).files).some((p) => p.startsWith('Pictures'))).toBe(false)
  })

  it('in several ZIPs no path is twice, none is bigger than it can be, and the first one has the first page', async () => {
    const big = (n: string): Promise<Uint8Array> => Promise.resolve(new TextEncoder().encode(n.repeat(20_000)))
    clearDbs(); storage.clear(); (await import('../projects/store')).loadProjects(); up = await madeUp({ ifc: big })
    const { files, parts, made } = await folder({ max: 700_000 })
    expect(parts.length).toBeGreaterThan(1); for (const b of made.parts) expect(b.size).toBeLessThanOrEqual(700_000)
    for (const p of ['index.html', 'index.csv', 'checksums.txt']) expect(parts[0][p]).toBeDefined()
    expect(Object.keys(files)).toHaveLength(TRUTH.length + 2); expect(words(page(files, 'index.html'))).toContain(`This folder came in ${parts.length} ZIP files`)
    const small = await folder({ max: 200_000 }); expect(small.left.some((l) => l.startsWith('Too big for a ZIP file: ') && l.includes('Architecture · v1'))).toBe(true)
  })

  it('in the ten languages it is the same folder, with its words', async () => {
    for (const lang of ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']) {
      const { files } = await folder({ lang }), html = page(files, 'index.html')
      expect(Object.keys(files), lang).toHaveLength(TRUTH.length + 2); expect(html).not.toContain('{{'); expect(words(html)).not.toMatch(/Still open|Not chosen|Sets of rules/)
      expect(words(html)).not.toMatch(/\bISO\b|legal|certif/i)
    }
    const es = (await folder({ lang: 'es' })).files; expect(es['1 Modelos/Arquitectura/ARQ.ifc']).toBeDefined(); expect(csv(es)[0].split(';')).toHaveLength(9)
  })
})
