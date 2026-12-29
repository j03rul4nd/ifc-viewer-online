// @vitest-environment node
// The test of the truth: a workspace with one thing of every kind goes out, the
// browser is emptied, it comes back, and it is compared store by store and row by
// row. What is not the same has to be in a list, with its reason.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync, zipSync } from 'fflate'
import { clearDbs, everyRow, everyStore, installBrowser, rowsOf, storage } from '../../round/test-kit'
import { lineOf, putLine } from '../lines'
import type { Project } from '../model'
import { fullHouse, houseMods, text, type Built, type House } from './full-house'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
let m: typeof import('../full-backup') & typeof import('./parts') & typeof import('./things') & typeof import('../../local-data') & typeof import('../../../site/site-copy'), h: House
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../../workers/validator.worker'), ids: () => import('../../../../workers/ids.worker') })
  vi.stubEnv('VITE_FEATURE_SITE', '1')
  h = await houseMods(); m = { ...await import('../full-backup'), ...await import('./parts'), ...await import('./things'), ...await import('../../local-data'), ...await import('../../../site/site-copy') }
}, 60_000)
const wipe = async (): Promise<void> => { await h.kept(); clearDbs(); storage.clear(); h.loadProjects() }
beforeEach(wipe); afterEach(() => vi.restoreAllMocks())

/** What is not in the copy, and why. By store, or by the rows of one. */
const STAYS: Array<[RegExp, string]> = [
  [/^ifc-workspace-projects\/issues\/#kept:/, 'the texts, written twice in this browser: the texts are in the copy, and this is made again when they are saved'],
  [/^ifc-workspace-cde\/covers\//, 'the miniature of a file: it is drawn again from it'],
  [/^ifc-workspace-evidence\/plans\//, 'the plans cut from a model, while its file is here: they are cut again. Without the file they go'],
  [/^ifc-workspace-cuts\/cuts\//, 'the drawing of a scan: it is drawn again from it'],
  [/^ifc-covers\/(pictures|prints)\//, 'covers drawn by the app and the print of a file: they are made again'],
  [/^ifc-workspace-doing\/tabs\//, 'what is being done in this moment by one tab'],
  [/^ifc-workspace-folders\/folders\//, 'the permission over a folder of this computer: it is worth nothing in another one, and a browser does not let it be written'],
]
/** The same, of the texts. */
const TEXT_STAYS: Array<[RegExp, string]> = [
  [/#kept$/, 'the mark of the text that was written twice'],
  [/^ifc-ws-map-keys$/, 'keys of paid maps: they are secret, and a copy is given to others'],
  [/^ifc:workspace-last-backup:v1$/, 'when the last copy was made here'],
]
const stays = (k: string): boolean => STAYS.some(([r]) => r.test(k))
const shown = async (v: unknown): Promise<unknown> => {
  if (v instanceof Blob) return { blob: Buffer.from(await v.arrayBuffer()).toString('latin1') }
  if (ArrayBuffer.isView(v)) return { [v.constructor.name]: [...(v as Uint8Array)] }
  if (Array.isArray(v)) return Promise.all(v.map(shown))
  return v && typeof v === 'object' ? Object.fromEntries(await Promise.all(Object.entries(v).filter(([, x]) => x !== undefined).map(async ([k, x]) => [k, await shown(x)]))) : v
}
/** A map that is joined with another one gets its lists, also the empty ones: with none in it, it is the same as without the list. */
const someOf = (v: unknown): unknown => Object.fromEntries(Object.entries(v as object).filter(([, x]) => !Array.isArray(x) || x.length))
interface State { rows: Record<string, unknown>; texts: Record<string, unknown> }
const state = async (): Promise<State> => {
  await h.kept()
  const rows = Object.fromEntries(await Promise.all(everyRow().map(async ([k, v]) => [k, await shown(k.startsWith('ifc-workspace-evidence/maps/') ? someOf(v) : v)] as const)))
  const texts = Object.fromEntries(storage.dump().map(([k, v]) => { try { return [k, JSON.parse(v)] } catch { return [k, v] } }))
  return { rows, texts }
}
const without = (s: State, more: (k: string) => boolean = () => false): State => ({ rows: Object.fromEntries(Object.entries(s.rows).filter(([k]) => !stays(k) && !more(k))), texts: Object.fromEntries(Object.entries(s.texts).filter(([k]) => !TEXT_STAYS.some(([r]) => r.test(k)))) })
/** The versions whose file is gone have something more in the copy. */
const kept = (s: State, b: Built): Record<string, unknown> => Object.fromEntries([`ifc-workspace-rounds/snapshots/${b.v1}`, `ifc-workspace-evidence/plans/${b.v1}`].map((k) => [k, s.rows[k]]))
/** Its model is not in the browser where the copy is made. */
const GONE = { hollow: ['hall_a.ifc'] }

const parts = async (n: number, o: Parameters<typeof m.prepareCopy>[0] = {}): Promise<{ copy: Awaited<ReturnType<typeof m.prepareCopy>>; files: Blob[] }> => {
  // Things are not cut, so not every size gives that many: the biggest one that does.
  const got = await m.collect(h.localCdeStore, o.one); let most = 80_000
  while (most > 0 && m.planOf(got, { ...o, most }).parts.length !== n) most -= 100
  const copy = m.planOf(got, { ...o, most }); expect(copy.parts.length).toBe(n)
  const files: Blob[] = []; for (const p of copy.parts) files.push(await copy.make(p.part)); return { copy, files }
}

describe('every store', () => {
  it('has something in this test, and is in the copy or in the list of what is not', async () => {
    const b = await fullHouse(), before = await state(), dbs = new Map(everyStore())
    for (const db of [...m.DATABASES, ...m.SITE_DBS]) {
      const stores = dbs.get(db)
      expect(stores, `${db}: put something of it in full-house.ts`).toBeTruthy()
      for (const s of stores!) expect(rowsOf(db, s).size, `${db}/${s}: put something of it in full-house.ts`).toBeGreaterThan(0)
    }
    const copy = (await m.makeFullBackup())!; await wipe(); expect(await m.restoreFullBackup(copy.blob)).toMatchObject({ ok: true })
    const now = await state()
    // Whole stores: each one has all that it had, or a reason.
    for (const [db, stores] of dbs) for (const s of stores) {
      const mine = Object.keys(before.rows).filter((k) => k.startsWith(`${db}/${s}/`)), lost = mine.filter((k) => !(k in now.rows) && !stays(k))
      expect(lost, `${db}/${s} is not whole in the copy`).toEqual([])
    }
    expect(kept(now, b)).toEqual(kept(before, b))
  })
  it('no database of the workspace is out of the list of all of them without a reason', () => {
    const OUT: Record<string, string> = {
      'ifc-workspace-shared': 'what this browser remembers of a project shared in a company: losing it costs reading the project again',
      'ifc-scene-reach': 'what a rule reached in a file: it is looked for again', 'ifc-compare-pictures': 'pictures of a comparison: they are made again', 'ifc-workspace-bin': 'what was deleted: it waits thirty days in the browser where it was deleted, and nobody else gets it',
      'ifc-workspace-build': 'the days that a file gives: they are read again from it',
      'ifc-workspace-outbox': 'what waits for the net to go to a colleague: it is a message of whoever wrote it here, and sent from a copy it would go twice',
      'ifc-workspace-faces': 'the faces of the papers: they are made again from them',
      'ifc-workspace-rule-answers': 'what each file answered to each rule: it is asked again',
    }
    const found = new Set<string>(), walk = (d: string): void => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f) && !/\.test\./.test(f)) { const t = readFileSync(p, 'utf8'); if (t.includes('indexedDB.open(')) for (const [, n] of t.matchAll(/\b\w*DB = '([\w-]+)'/g)) found.add(n) } } }
    for (const d of ['src/lib/workspace', 'src/lib/evidence', 'src/lib/covers', 'src/lib/open-mine', 'src/components/workspace']) walk(d)
    expect(found.size).toBeGreaterThan(10); expect([...found].filter((n) => !m.DATABASES.includes(n) && !OUT[n])).toEqual([])
    // Out of the copy is not out of "delete it all".
    expect([...m.MADE_AGAIN].sort()).toEqual(Object.keys(OUT).sort())
  })
})

describe('out, an empty browser, and in', () => {
  it('is the same, row by row and text by text; a second time changes nothing', async () => {
    const b = await fullHouse(), before = await state(), copy = (await m.makeFullBackup())!
    expect(copy.hollow).toEqual(GONE.hollow); expect(copy).not.toHaveProperty('missing'); expect(copy).not.toHaveProperty('photosBare')
    // Of one that says a print of its own: any program opens it.
    const zip = unzipSync(new Uint8Array(await copy.blob.arrayBuffer())); expect(Object.keys(zip)).toEqual(expect.arrayContaining(['part.json', 'projects.json', 'workspace.json', 'left.csv'])); expect(new TextDecoder().decode(zip['left.csv'])).toContain('hall_a.ifc,Model,19980')
    expect(Buffer.concat(Object.values(zip)).toString('latin1')).not.toContain('SECRET-KEY')
    await wipe()
    const r = await m.restoreFullBackup(copy.blob)
    // Two photos and a whole turn, two documents (one of them of a newer version of the app), a film and a scan.
    expect(r).toMatchObject({ ok: true, projects: 2, deliveries: 2, tracked: 1, files: 2, photos: 3, documents: 2, heavy: 2, signs: 'Nuria', ...GONE })
    for (const k of ['missing', 'short', 'lacks', 'photosLost', 'photosBare', 'cut']) expect(r).not.toHaveProperty(k)
    const now = await state(); expect(without(now)).toEqual(without(before)); expect(kept(now, b)).toEqual(kept(before, b))
    const again = await m.restoreFullBackup(copy.blob); expect(again).toEqual({ ok: true, projects: 0, deliveries: 0, files: 0, ...GONE }); expect(without(await state())).toEqual(without(before))
  })
  /** An option of the project, as it comes in: its file, its round, what was decided in it and the place somebody gave it. */
  const tried = async (id: string, name: string, extra: string): Promise<string> => {
    const { positionId } = await import('../../../evidence/positions')
    const r = await h.prepareRound({ opened: await h.openFile(new File([Buffer.from(text('b') + extra, 'latin1')], `${name}.ifc`)), to: { projectId: id, stream: '~oA' }, by: name, droppedAt: Date.now() }); if (!r.ok) throw r.why
    h.changeProjects((l) => called(l, id, name)); expect(r.delivery).toMatchObject({ stream: '~oA', label: 'A1' })
    await h.log.decide([{ projectId: id, stream: '~oA', deliveryId: r.delivery.id, label: 'A1', by: name, what: 'accept', why: 'It is only tried', prints: [{ k: 'problem', rule: 'R', key: `R|${name}`, g: 'g1', n: 'Beam', c: 'IfcBeam', m: 'm' }] }] as never)
    await h.rows.tellRows(id, name, 'person', [{ id: positionId('~oA'), kind: 'position', set: { stream: '~oA', from: r.delivery.id, dx: 1, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0], why: name } as never }])
    return r.delivery.id
  }
  const called = (l: readonly Project[], id: string, name: string): Project[] => putLine(l, id, { ...lineOf(l.find((p) => p.id === id)!, '~oA')!, name })
  it('with options is the same, and joining two copies that called theirs with the same letter loses nothing of either', async () => {
    const b = await fullHouse(), base = (await m.makeFullBackup())!
    const patio = await tried(b.id, 'patio', ' '), before = await state(), one = (await m.makeFullBackup())!
    await wipe(); expect(await m.restoreFullBackup(one.blob)).toMatchObject({ ok: true, deliveries: 3 }); expect(without(await state())).toEqual(without(before))
    await wipe(); await m.restoreFullBackup(base.blob); const stairs = await tried(b.id, 'stairs', '  ')
    const r = await m.restoreFullBackup(one.blob); expect(r).toMatchObject({ ok: true, deliveries: 1, decided: 1 }); expect(r).not.toHaveProperty('missing')
    const p = h.loadProjects().find((x) => x.id === b.id)!, now = await state(), at = (id: string) => p.deliveries.find((d) => d.id === id)!
    expect(p.lines!.map((l) => [l.id, l.name, l.from])).toEqual([['~oA', 'stairs', b.v2], ['~oB', 'patio', b.v2]]); expect([at(stairs), at(patio)].map((d) => [d.stream, d.label])).toEqual([['~oA', 'A1'], ['~oB', 'B1']])
    expect((await h.getRound(patio))).toMatchObject({ stream: '~oB', fromId: b.v2 }); expect((await h.getRound(stairs))).toMatchObject({ stream: '~oA' })
    const rows = Object.entries(now.rows).filter(([k]) => k.startsWith('ifc-workspace-decisions/')).map(([, v]) => v as { deliveryId: string; stream: string; label: string })
    expect([rows.find((x) => x.deliveryId === patio), rows.find((x) => x.deliveryId === stairs)]).toMatchObject([{ stream: '~oB', label: 'B1' }, { stream: '~oA', label: 'A1' }])
    expect((await h.rows.rowsOut(b.id))!.flatMap((x) => { const y = x as { id: string; said: Array<{ set: { why?: string; stream?: string } }> }; return y.id.startsWith('po:') ? [[y.id, y.said.map((z) => [z.set.stream, z.set.why])]] : [] }).sort()).toEqual([['po:~oA', [['~oA', 'stairs']]], ['po:~oB', [['~oB', 'patio']]]])
    // The same copy again: nothing else moves.
    expect(await m.restoreFullBackup(one.blob)).toMatchObject({ ok: true, projects: 0, deliveries: 0 }); expect(without(await state())).toEqual(without(now))
  })
  it('in three parts, all at once and in another order, is the same', async () => {
    const b = await fullHouse(), before = await state(), { copy, files } = await parts(3)
    expect(copy.parts.map((p) => p.part)).toEqual([1, 2, 3])
    await wipe(); const r = await m.restoreFullBackup([files[2], files[0], files[1]])
    expect(r).toMatchObject({ ok: true, projects: 2, files: 2, photos: 3, documents: 2, heavy: 2, ...GONE }); for (const k of ['missing', 'short', 'lacks', 'photosLost', 'photosBare']) expect(r).not.toHaveProperty(k)
    const now = await state(); expect(without(now)).toEqual(without(before)); expect(kept(now, b)).toEqual(kept(before, b))
  })
  it('one after another, the last one first, it says each time what has not come yet, and ends the same', async () => {
    await fullHouse(); const before = await state(), { files } = await parts(3); await wipe()
    const one = await m.restoreFullBackup(files[2]); if (!one.ok) throw one.why
    expect(one.projects).toBe(2); expect(one.lacks?.map((l) => [l.part, l.of])).toEqual([[1, 3], [2, 3]])
    // What waits in another part is not said to be damaged, nor to have to be dropped again.
    for (const k of ['photosBare', 'photosLost', 'short']) expect(one).not.toHaveProperty(k); expect(one.hollow).toEqual(GONE.hollow)
    const two = await m.restoreFullBackup(files[0]); expect(two).toMatchObject({ ok: true, projects: 0 }); if (two.ok) expect(two.lacks?.map((l) => l.part)).toEqual([2])
    const three = await m.restoreFullBackup(files[1]); expect(three).not.toHaveProperty('lacks'); expect(storage.getItem('ifc:workspace-copy-came')).toBeNull()
    expect(without(await state())).toEqual(without(before))
  })
  it('with one missing, all the rest is here and what is missing is said by its name', async () => {
    await fullHouse(); const before = await state(), { copy, files } = await parts(3), all = await Promise.all(files.map(async (f) => unzipSync(new Uint8Array(await f.arrayBuffer())))), k = all.findIndex((z) => Object.keys(z).some((n) => /^(files|photos)\//.test(n))), lost = all[k]; await wipe()
    const r = await m.restoreFullBackup(files.filter((_, i) => i !== k)); if (!r.ok) throw r.why
    expect(r.lacks).toHaveLength(1); const [l] = r.lacks!; expect([l.part, l.of]).toEqual([k + 1, copy.parts.length])
    const names: Record<string, string> = { photo: 'IMG_1.jpg', heic: 'IMG_2.heic', around: 'R0010.jpg', pdf: 'Plan rev B.pdf', video: 'walk.mp4', scan: 'hall.e57', odd: 'of tomorrow' }, { print } = await import('./full-house'), idOf = (n: string): string => Object.entries(names).find(([k]) => k === 'odd' ? n.includes('odd') : n.includes(print(`${k} original`)))![1]
    const inside = new Set(Object.keys(lost).filter((n) => /^(files|photos)\//.test(n)).map((n) => (n.startsWith('files/') ? n.split('/')[2] : idOf(n))))
    expect(inside.size).toBeGreaterThan(0); expect(new Set(l.things.filter((t) => t.sort !== 'rest').map((t) => t.name))).toEqual(inside)
    // Nothing else is different: each row that is not here is one of that part.
    const now = await state(), key = (k: string): boolean => k in now.rows; for (const k of Object.keys(without(before).rows).filter((x) => !key(x))) { const [db, , ...rest] = k.split('/'), id = db.startsWith('ifc-site-') ? db : rest.join('/').split('|')[0].replace(/^#rules:|#ids$/g, ''); expect(Object.keys(lost).some((n) => decodeURIComponent(n).includes(id)), k).toBe(true) }
    expect(await m.restoreFullBackup(files[k])).not.toHaveProperty('lacks'); expect(without(await state())).toEqual(without(before))
  })
  it('without the originals of the photos, the picture goes and nothing that is not a photo stays out', async () => {
    const b = await fullHouse(), copy = await m.prepareCopy({ light: true }), whole = await m.prepareCopy()
    // The one that this browser cannot draw goes whole: it is all there is of it.
    expect(copy.left.filter((l) => l.why === 'asked').map((l) => l.name).sort()).toEqual(['IMG_1.jpg', 'R0010.jpg']); expect(whole.sizes.spare).toEqual({ n: 2, bytes: 'photo original'.length + 'around original'.length })
    expect(copy.bytes).toBeLessThan(whole.bytes); const csv = new TextDecoder().decode(unzipSync(new Uint8Array(await (await copy.make(1)).arrayBuffer()))['left.csv']); expect(csv).toContain('IMG_1.jpg,Photo,14,')
    const z = await copy.make(1); await wipe(); const r = await m.restoreFullBackup(z); expect(r).toMatchObject({ ok: true, photos: 3, documents: 2, heavy: 2 }); expect(r).not.toHaveProperty('short')
    for (const k of ['pdf', 'video', 'scan', 'heic'] as const) expect(await (await h.ev.fileOf(b.ids[k], 'original'))!.text(), k).toBe(`${k} original`)
    expect([await h.ev.fileOf(b.ids.photo, 'original'), await (await h.ev.fileOf(b.ids.photo, 'work'))!.text()]).toEqual([null, 'photo work'])
  })
  it('one project, to give it, has all of it and nothing of the other', async () => {
    const b = await fullHouse(), before = await state(), { files } = await parts(2, { one: b.id }), said = (await Promise.all(files.map(async (f) => Object.keys(unzipSync(new Uint8Array(await f.arrayBuffer())))))).flat()
    expect(said.some((n) => n.startsWith('rules/'))).toBe(true); expect(said.some((n) => n.startsWith('viewer/'))).toBe(false); await wipe()
    const r = await m.restoreFullBackup([...files].reverse()); expect(r).toMatchObject({ ok: true, projects: 1, photos: 3 }); expect(r).not.toHaveProperty('lacks'); expect(r).not.toHaveProperty('short')
    // What is of the whole workspace, and not of a project, is not given.
    const now = await state(), ofAll = /^ifc-site-|\/-\||^ifc-workspace-cde\/blobs\/(view:|f)|^ifc-workspace-issues\/meta/, lost = Object.keys(without(before).rows).filter((k) => !(k in now.rows) && !ofAll.test(k)); expect(lost).toEqual([])
    expect([JSON.stringify(now), storage.getItem('ifc-company-brand-v1')].join()).not.toContain('Bridge')
  })
})

/** One byte of the contents of an entry, turned. */
async function spoil(z: Blob, name: (n: string) => boolean): Promise<Blob> {
  const b = new Uint8Array(await z.arrayBuffer()), d = new DataView(b.buffer); let hit = 0
  for (let i = 0; i + 30 < b.length; i++) if (d.getUint32(i, true) === 0x04034b50) { const l = d.getUint16(i + 26, true), n = new TextDecoder().decode(b.subarray(i + 30, i + 30 + l)); if (name(n)) { b[i + 30 + l + d.getUint16(i + 28, true) + 2] ^= 0x40; hit++ } }
  expect(hit).toBeGreaterThan(0); return new Blob([b])
}
describe('a damaged copy', () => {
  it('names the one that is damaged, and the rest comes in', async () => {
    const b = await fullHouse(), before = await state(), z = (await m.makeFullBackup())!.blob
    for (const [what, name, sort] of [[b.ids.pdf, 'Plan rev B.pdf', 'document'], [`${b.ids.photo}/work`, 'IMG_1.jpg', 'photo'], ['hall_b.ifc', 'hall_b.ifc', 'model'], ['rules/', 'Rules of before', 'rest'], ['rounds/', 'Hall · v2', 'rest'], ['bcf/', 'BCF · #1 Damp', 'rest']] as const) {
      const bad = await spoil(z, (n) => n.includes(what)); await wipe(); const r = await m.restoreFullBackup(bad); if (!r.ok) throw r.why
      expect(r.short, what).toEqual(expect.arrayContaining([expect.objectContaining({ name, sort, why: 'damaged' })])); expect(new Set(r.short!.map((s) => s.name)).size, what).toBe(1)
      const now = await state(), lost = Object.keys(without(before).rows).filter((k) => !(k in now.rows)); expect(lost.length, what).toBeLessThanOrEqual(2)
      // With the good one it is mended.
      expect(await m.restoreFullBackup(z)).not.toHaveProperty('short'); expect(without(await state()).rows).toEqual(without(before).rows)
    }
  })
  it('changed inside and zipped again, it is not what was kept either, and it is said', async () => {
    const b = await fullHouse(), z = (await m.makeFullBackup())!.blob, all = unzipSync(new Uint8Array(await z.arrayBuffer())), names = Object.keys(all).filter((n) => n.includes(`${b.ids.photo}/original`)); expect(names).toHaveLength(1)
    all[names[0]] = all[names[0]].slice(); all[names[0]][2] ^= 1; const { zipSync } = await import('fflate'); await wipe()
    const r = await m.restoreFullBackup(new Blob([zipSync(all, { level: 0 }) as BlobPart])); if (!r.ok) throw r.why
    expect(r.short).toEqual([expect.objectContaining({ name: 'IMG_1.jpg', why: 'damaged' })])
  })
  it('with its text damaged nothing changes; in parts, the text of another one is as good', async () => {
    await fullHouse(); const before = await state(), z = (await m.makeFullBackup())!.blob, { files } = await parts(2); await wipe(); const none = await state()
    for (const n of ['projects.json', 'workspace.json']) { expect(await m.restoreFullBackup(await spoil(z, (x) => x === n))).toEqual({ ok: false, why: 'damaged' }); expect(await state()).toEqual(none) }
    expect(await m.restoreFullBackup([await spoil(files[0], (x) => x.startsWith('text/')), files[1]])).not.toHaveProperty('short'); expect(without(await state())).toEqual(without(before))
  })
  it('a part cut short is said by its name, and what was in it too', async () => {
    await fullHouse(); const { files } = await parts(3), cut = new File([files[1].slice(0, files[1].size - 50)], 'two.zip'); await wipe()
    const r = await m.restoreFullBackup([files[0], cut, files[2]]); expect(r).toMatchObject({ ok: true, shut: ['two.zip'], lacks: [{ part: 2, of: 3 }] })
  })
  it('the parts of two copies are not mixed, and nothing changes', async () => {
    await fullHouse(); const a = await parts(2), b = await parts(2); await wipe(); const none = await state()
    expect(await m.restoreFullBackup([a.files[0], b.files[1]])).toEqual({ ok: false, why: 'two-copies' }); expect(await state()).toEqual(none)
    expect((await m.restoreFullBackup([a.files[0], a.files[0], a.files[1]]))).toMatchObject({ ok: true, projects: 2 })
  })
})

describe('copies and versions of before', () => {
  /** As the code of before left it: the same names, without the list and without what it did not take. */
  const old = async (z: Blob): Promise<Record<string, Uint8Array>> => Object.fromEntries(Object.entries(unzipSync(new Uint8Array(await z.arrayBuffer()))).filter(([n]) => !/^(part\.json|things\.gz|left\.csv|(rules|ids|snapshots|plans)\/)/.test(n)))
  it('a copy made until today opens, also zipped again, and one damaged thing is named', async () => {
    const b = await fullHouse(), before = await state(), was = await old((await m.makeFullBackup())!.blob)
    for (const level of [0, 6] as const) {
      await wipe(); const z = new Blob([zipSync(was, { level }) as BlobPart]), r = await m.restoreFullBackup(z); expect(r).toMatchObject({ ok: true, projects: 2, files: 2, photos: 3, ...GONE }); expect(r).not.toHaveProperty('short')
      const ofNow = (k: string): boolean => /snapshots\/#rules:|#ids$|\/snapshots\/[^#]+$/.test(k); expect(without(await state(), ofNow).rows).toEqual(without(before, ofNow).rows)
      if (level === 0) { await wipe(); const bad = await m.restoreFullBackup(await spoil(z, (n) => n.includes(b.ids.pdf))); expect(bad).toMatchObject({ ok: true, short: [{ name: 'Plan rev B.pdf', sort: 'document', why: 'damaged' }] }) }
    }
  })
  it('a document without its file in a copy of before is said by its name, and is not a photo', async () => {
    const b = await fullHouse(), was = await old((await m.makeFullBackup())!.blob); delete was[`photos/${b.ids.pdf}/original`]; await wipe()
    const r = await m.restoreFullBackup(new Blob([zipSync(was, { level: 0 }) as BlobPart])); expect(r).toMatchObject({ ok: true, short: [{ name: 'Plan rev B.pdf', sort: 'document', why: 'not-in-copy' }] }); expect(r).not.toHaveProperty('photosBare')
  })
  it('a part has not the names that an older version looks for, and it changes nothing with it', async () => {
    await fullHouse(); const { files } = await parts(3)
    for (const f of files) { const n = Object.keys(unzipSync(new Uint8Array(await f.arrayBuffer()))); expect(n).toContain('part.json'); expect(n).not.toContain('projects.json'); expect(n).not.toContain('workspace.json') }
  })
})

describe('how big it is', () => {
  it('is known without opening a file, and it is what the copy takes', async () => {
    const b = await fullHouse(); let read = 0
    for (const f of ['arrayBuffer', 'text', 'stream'] as const) { const real = Blob.prototype[f] as () => unknown; vi.spyOn(Blob.prototype, f).mockImplementation(function (this: Blob) { read++; return real.call(this) as never }) }
    const s = await m.quickSizes(); expect(read).toBe(0); vi.restoreAllMocks()
    const model = 20_063, len = (...l: string[]): number => l.join('').length
    expect(s.by).toEqual({ model: { n: 1, bytes: model }, photo: { n: 3, bytes: len('photo thumb', 'photo work', 'photo original', 'around thumb', 'around work', 'around original', 'heic original') }, document: { n: 3, bytes: len('CONTRACT', 'pdf original', 'ODD') }, heavy: { n: 2, bytes: len('video original', 'scan original') } })
    expect(s.hollow.map((x) => x.name)).toEqual(['hall_a.ifc']); expect(s.unread).toBe(false); expect((await m.quickSizes(b.other)).bytes).toBe(0)
    const copy = await m.prepareCopy(), z = await copy.make(1); expect(z.size / copy.bytes).toBeGreaterThan(0.95); expect(z.size / copy.bytes).toBeLessThan(1.1)
  })
  it('6,000 photos and 5 GB: under a second, and nothing is read', async () => {
    const b = await fullHouse(), of = 6000, big = (n: number): Blob => Object.defineProperty(new Blob(['x']), 'size', { value: n }), row = [...rowsOf('ifc-workspace-evidence', 'proofs').values()].find((p) => (p as { name?: string }).name === 'IMG_1.jpg') as object
    for (let k = 0; k < of; k++) { const { print } = await import('./full-house'), id = print(`many ${k}`); rowsOf('ifc-workspace-evidence', 'proofs').set(`${b.id}|${id}`, { ...row, id, name: `P${k}.jpg` }); for (const [s2, n] of [['thumb', 2e4], ['work', 3e5], ['original', 5.2e5]] as const) rowsOf('ifc-workspace-evidence', 'files').set(`${id}|${s2}`, big(n)) }
    const read = vi.spyOn(Blob.prototype, 'arrayBuffer'), t = performance.now(), s = await m.quickSizes(), took = performance.now() - t
    console.info(`${(s.bytes / 1e9).toFixed(2)} GB in ${s.by.photo.n} photos, added up in ${Math.round(took)} ms`)
    expect(read).not.toHaveBeenCalled(); expect(s.by.photo.n).toBe(of + 3); expect(s.bytes).toBeGreaterThan(5e9); expect(took).toBeLessThan(1000)
    const copy = await m.prepareCopy({ most: 2e9 }); expect(copy.parts.length).toBe(3); expect(copy.parts.every((p) => p.size <= 2e9)).toBe(true); expect((await m.prepareCopy({ most: 2e9, light: true })).parts.length).toBe(1)
  })
})
