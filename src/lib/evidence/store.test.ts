// @vitest-environment node
// What is kept of a photo of the site, and that no cut, full disk, second tab
// or copy loses it. The storage is the small one of ../workspace/round/test-kit.

import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { clearDbs, fullStores, installBrowser, rowsOf, shutDbs, storage } from '../workspace/round/test-kit'
import type { Proof } from './types'

type Mods = typeof import('./store') & typeof import('./copy') & typeof import('../workspace/projects/full-backup') & Pick<typeof import('../workspace/projects/store'), 'changeProjects' | 'loadProjects'> & typeof import('../workspace/projects/model') & typeof import('../workspace/cde/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined })
  m = { ...await import('../workspace/projects/full-backup'), ...await import('../workspace/projects/store'), ...await import('../workspace/projects/model'), ...await import('../workspace/cde/store'), ...await import('./copy'), ...await import('./store') }
})
const DB = 'ifc-workspace-evidence'
const project = (name = 'House'): string => { m.changeProjects((l) => m.createProject(l, { name, client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<Mods['createProject']>[1])[0]); return m.loadProjects().find((p) => p.name === name)!.id }
beforeEach(() => { clearDbs(); storage.clear(); m.loadProjects() })

const read = { v: 1, at: '2026-12-01T09:00:00', zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: 26, fov: null, orientation: 1, make: null, model: null, drone: null, pano: null } as Proof['read']
const ORIGINAL = 'the original', id = createHash('sha256').update(ORIGINAL).digest('hex')
const proof = (projectId: string, x: Partial<Proof> = {}): Proof => ({ v: 1, id, projectId, kind: 'photo', name: 'a.jpg', type: 'image/jpeg', bytes: 12, addedAt: '2026-12-02T10:00:00Z', by: 'Nuria', read, said: [], kept: { work: false, original: false }, ...x })
const blob = (t: string): Blob => new Blob([t])
const whole = async (pid: string): Promise<void> => { await m.addProofs([proof(pid)]); await m.keepFile(pid, id, { work: blob('work'), thumb: blob('thumb') }); await m.keepFile(pid, id, { original: blob(ORIGINAL) }) }
const floor = (key: string) => new Map([[id, [{ what: 'storey' as const, value: key, how: 'by-hand' as const }]]])
const one = async (pid: string): Promise<Proof> => (await m.evidenceOf(pid)).proofs[0]
/** A browser that has the project and none of its photos. */
const leave = (): Map<string, unknown> => { const was = new Map(storage.dump()); clearDbs(); storage.clear(); m.loadProjects(); return was }

describe('kept', () => {
  it('the same photo again does not touch what somebody said of it', async () => {
    await whole('p'); await m.say('p', 'Nuria', floor('L1'))
    expect(await m.addProofs([proof('p', { name: 'other.jpg' })])).toEqual(['had'])
    expect([(await one('p')).name, (await one('p')).said.length]).toEqual(['a.jpg', 1])
  })
  it('taking back where a person put it, and putting it back', async () => {
    await whole('p'); await m.say('p', 'Nuria', new Map([[id, [{ what: 'where' as const, value: { x: 1, y: 2 }, d: 'v', margin: 0.5 }, { what: 'storey' as const, value: 'L1', how: 'by-hand' as const }]]]))
    const at = (await m.takeBack('p', id, ['where', 'look', 'walk']))!, live = async (): Promise<string[]> => (await one('p')).said.filter((x) => !x.undone).map((x) => x.what)
    expect(await live()).toEqual(['storey']); expect(await m.putBack('p', id, at)).toBe(true); expect(await live()).toEqual(['where', 'storey'])
  })
  it('a photo whose picture was never kept is counted in the copy, and on the other side', async () => {
    const pid = project(); await m.addProofs([proof(pid)]); expect(m.isBare(await one(pid))).toBe(true)
    const b = (await m.makeFullBackup(m.memoryCdeStore()))!; expect(b.photosBare).toBe(1)
    leave(); expect(await m.restoreFullBackup(b.blob, m.memoryCdeStore())).toMatchObject({ ok: true, photos: 1, photosBare: 1 })
  })
  it('without room for the picture, its data stays and does not say it has one', async () => {
    await m.addProofs([proof('p')]); fullStores.add('files')
    expect(await m.keepFile('p', id, { work: blob('work') })).toBe(false)
    expect((await one('p')).kept).toEqual({ work: false, original: false })
    fullStores.clear(); expect(await m.addProofs([proof('p')])).toEqual(['had-half'])
  })
  it('what two people say stays, and each is taken back alone', async () => {
    await whole('p')
    const a = await m.say('p', 'Nuria', floor('L1')), b = await m.say('p', 'Clara', floor('L2'))
    expect((await one('p')).said.map((s) => s.by).sort()).toEqual(['Clara', 'Nuria'])
    await m.unsay('p', a!); const said = (await one('p')).said
    expect([!!said.find((s) => s.id === a)!.undone, !!said.find((s) => s.id === b)!.undone]).toEqual([true, false])
  })
  it('a storage that does not open is not "there are none"', async () => { shutDbs.add(DB); expect((await m.evidenceOf('p')).ok).toBe(false) })
  it('one that this version cannot read is counted and stays', async () => {
    await whole('p'); rowsOf(DB, 'proofs').set('p|new', { v: 9, id: 'new', projectId: 'p' })
    const e = await m.evidenceOf('p'); expect([e.proofs.length, e.unread]).toEqual([1, 1])
  })
  it('deleting a project takes its photos, and not the picture that another one has too', async () => {
    await whole('p'); await whole('q'); await m.dropProofs('p')
    expect([(await m.evidenceOf('p')).proofs.length, (await m.evidenceOf('q')).proofs.length, await (await m.fileOf(id, 'original'))!.text()]).toEqual([0, 1, ORIGINAL])
    await m.dropProofs('q'); expect(rowsOf(DB, 'files').size).toBe(0)
  })
  it('a browser where nobody ever added a photo gets no storage for them', async () => {
    project(); await m.proofCount(); await m.dropProofs('p'); await m.dropSiteModels(['d']); await m.makeFullBackup(m.memoryCdeStore())
    expect([...rowsOf(DB, 'proofs')]).toEqual([]); expect(rowsOf(DB, 'proofs')).not.toBe(undefined)
    expect((await m.evidenceRows('p'))).toBe('none')
  })
})

describe('leaving room', () => {
  it('takes away the originals and nothing else, in every project that has them, and they can be dropped again', async () => {
    await whole('p'); await whole('q'); await m.say('p', 'Nuria', floor('L1'))
    expect(m.spareOf((await m.evidenceOf('p')).proofs)).toEqual({ n: 1, bytes: 12 })
    expect(await m.dropOriginals('p')).toBe(true)
    for (const x of ['p', 'q']) expect((await one(x)).kept).toEqual({ work: true, original: false })
    expect([await m.fileOf(id, 'original'), !!(await m.fileOf(id, 'work')), !!(await m.fileOf(id, 'thumb')), (await one('p')).said.length]).toEqual([null, true, true, 1])
    expect(m.spareOf((await m.evidenceOf('p')).proofs).n).toBe(0); expect(await m.addProofs([proof('p')])).toEqual(['had-half'])
  })
  it('one that this browser cannot draw keeps its original: it is all there is of it', async () => {
    await m.addProofs([proof('p')]); await m.keepFile('p', id, { original: blob(ORIGINAL) }); await m.dropOriginals('p')
    expect(!!(await m.fileOf(id, 'original'))).toBe(true); expect((await one('p')).kept.original).toBe(true)
  })
})

describe('the full copy', () => {
  it('takes them to another computer whole: data, what was said, and the three sizes', async () => {
    const pid = project(); await whole(pid); await m.say(pid, 'Nuria', floor('L1')); const before = await one(pid)
    const b = (await m.makeFullBackup(m.memoryCdeStore()))!; leave()
    expect(await m.restoreFullBackup(b.blob, m.memoryCdeStore())).toMatchObject({ ok: true, projects: 1, photos: 1 })
    expect(await one(pid)).toEqual(before)
    for (const [s, t] of [['thumb', 'thumb'], ['work', 'work'], ['original', ORIGINAL]] as const) expect(await (await m.fileOf(id, s))!.text()).toBe(t)
    const again = await m.restoreFullBackup(b.blob, m.memoryCdeStore()); expect(again).toMatchObject({ ok: true }); expect(again).not.toHaveProperty('photos'); expect(again).not.toHaveProperty('photosLost')
  })
  it('takes the map of the project too, also when it has no photo, and the one that is there is not written over', async () => {
    const pid = project(); expect(await m.setMap(pid, { base: { id: 'nat-cat-orto', opacity: 0.6 } })).toBe(true)
    const b = (await m.makeFullBackup(m.memoryCdeStore()))!; leave()
    expect(await m.restoreFullBackup(b.blob, m.memoryCdeStore())).toMatchObject({ ok: true, projects: 1 })
    expect((await m.mapOf(pid))?.base).toEqual({ id: 'nat-cat-orto', opacity: 0.6 })
    await m.setMap(pid, { base: null }); await m.restoreFullBackup(b.blob, m.memoryCdeStore()); expect((await m.mapOf(pid))?.base).toBeNull()
    await m.dropProofs(pid); expect(await m.mapOf(pid)).toBeNull()
  })
  it('a map of a newer version of the app is not written over', async () => {
    await m.setMap('p', { base: null }); rowsOf(DB, 'maps').set('p', { v: 2, projectId: 'p', base: 'other' })
    expect([await m.mapOf('p'), await m.setMap('p', { base: null })]).toEqual([null, false]); expect(rowsOf(DB, 'maps').get('p')).toMatchObject({ v: 2, base: 'other' })
  })
  it('joins what was said in both places, and what was taken back in either stays taken back', async () => {
    const pid = project(); await whole(pid); const first = (await m.say(pid, 'Nuria', floor('L1')))!
    const b = (await m.makeFullBackup(m.memoryCdeStore()))!
    await m.unsay(pid, first); await m.say(pid, 'Clara', floor('L2'))
    await m.restoreFullBackup(b.blob, m.memoryCdeStore())
    expect((await one(pid)).said.map((s) => [s.by, !!s.undone])).toEqual([['Nuria', true], ['Clara', false]])
  })
  it('an original that changed on the way is not taken for it, and it is said', async () => {
    const pid = project(); await whole(pid); rowsOf(DB, 'files').set(`${id}|original`, blob('something else'))
    rowsOf(DB, 'files').delete(`${id}|work`); rowsOf(DB, 'files').delete(`${id}|thumb`)
    const b = (await m.makeFullBackup(m.memoryCdeStore()))!; leave()
    expect(await m.restoreFullBackup(b.blob, m.memoryCdeStore())).toMatchObject({ ok: true, photosLost: 1 })
    expect((await one(pid)).kept).toEqual({ work: false, original: false })
  })
  it('with the disk full the data comes in, the picture is counted as missing, and the same copy puts it later', async () => {
    const pid = project(); await whole(pid); const b = (await m.makeFullBackup(m.memoryCdeStore()))!; leave()
    fullStores.add('files'); expect(await m.restoreFullBackup(b.blob, m.memoryCdeStore())).toMatchObject({ ok: true, photos: 1, photosLost: 1 })
    fullStores.clear(); const again = await m.restoreFullBackup(b.blob, m.memoryCdeStore()); expect(again).not.toHaveProperty('photosLost'); expect(again).toMatchObject({ photosMended: 1 }); expect(again).not.toHaveProperty('photos')
    leave(); expect(await m.restoreFullBackup(b.blob, m.memoryCdeStore())).not.toHaveProperty('photosMended')
    expect((await one(pid)).kept).toEqual({ work: true, original: true })
  })
  it('when they cannot be read, the copy says that they are not in it', async () => {
    const pid = project(); await whole(pid); shutDbs.add(DB)
    expect((await m.makeFullBackup(m.memoryCdeStore()))!.missing).toContain('photos')
  })
  it('one of a newer version of the app travels as it is', async () => {
    const pid = project(); await whole(pid); rowsOf(DB, 'proofs').set(`${pid}|new`, { v: 9, id: 'new', projectId: pid, more: 1 })
    const b = (await m.makeFullBackup(m.memoryCdeStore()))!; leave(); await m.restoreFullBackup(b.blob, m.memoryCdeStore())
    expect(rowsOf(DB, 'proofs').get(`${pid}|new`)).toMatchObject({ v: 9, more: 1 })
  })
  it('the levels go in the full copy and come back, and go with the project; a copy from before them opens the same', async () => {
    const pid = project(), rows = await import('./rows'), set = { name: 'Vestíbulo', z: -5 }; await rows.tellRows(pid, 'Salma', 'person', [{ id: 'lv1', kind: 'level', set }])
    const out = (await m.proofsOut([pid]))!; expect(out.rows[0][1].places).toHaveLength(1)
    await m.dropProofs(pid); expect((await rows.placesOf(pid)).rows).toEqual([])
    const entries = new Map(out.rows.map(([n, r]) => [n, async () => new Blob([JSON.stringify(r)])])), open = async (b: Blob): Promise<unknown> => JSON.parse(await b.text())
    await m.proofsIn(entries, [pid], open); expect((await rows.placesOf(pid)).rows.map((r) => rows.valueOf(r))).toEqual([set])
    const { places: _p, ...before } = out.rows[0][1]; expect(await m.proofsIn(new Map([[out.rows[0][0], async () => new Blob([JSON.stringify(before)])]]), [pid], open)).toEqual({ photos: 0, lost: 0, bare: 0, mended: 0 })
  })
  it('a set that counted goes in the full copy and comes back', async () => {
    const pid = project(), rows = await import('./rows'), sets = await import('./sets'), set = { name: 'Entrega de marzo', day: '2026-03-25', sides: [{ stream: 'S', delivery: 'd1', position: [3, -1.5, 0, 12.345678912] as [number, number, number, number] }, { stream: 'M', delivery: null, position: null }] }
    await rows.tellRows(pid, 'Salma', 'person', [{ id: sets.setRow('a'), kind: 'set', set }]); const b = (await m.makeFullBackup(m.memoryCdeStore()))!; leave()
    expect((await rows.placesOf(pid)).rows).toEqual([]); await m.restoreFullBackup(b.blob, m.memoryCdeStore()); expect(sets.readSets((await rows.placesOf(pid)).rows)).toEqual([{ id: 'a', ...set }])
  })
})
