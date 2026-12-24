// @vitest-environment node
// A full disk, a database that does not open, a browser that was cleared, two
// tabs at once: what is missing is said by its name, and its file or a backup
// brings it back. With the real engines, on the revision fixtures.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, fullStores, installBrowser, rowsOf, shutDbs, storage } from '../round/test-kit'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./state') & typeof import('./keep') & typeof import('../round/prepare') & typeof import('../round/store') & typeof import('../projects/store') & typeof import('../projects/backup') & typeof import('../projects/full-backup') & typeof import('../issues/store') & typeof import('../cde/store') & typeof import('../projects/deliver') & typeof import('../projects/last-backup')
let m: Mods, newIssue: typeof import('../issues/model').newIssue
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('../projects/last-backup'), ...await import('../projects/deliver'), ...await import('../cde/store'), ...await import('../issues/store'), ...await import('../projects/backup'), ...await import('../projects/full-backup'), ...await import('../projects/store'), ...await import('../round/store'), ...await import('../round/prepare'), ...await import('./keep'), ...await import('./state') }
  newIssue = (await import('../issues/model')).newIssue
}, 60_000)
beforeEach(async () => { await m.kept(); clearDbs(); storage.clear(); m.loadProjects() })

const text = (w: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2', `${w}.ifc`), 'latin1')
const file = (w: 'a' | 'b'): File => new File([Buffer.from(text(w), 'latin1')], `hall_${w}.ifc`)
const drop = async (w: 'a' | 'b', projectId?: string) => m.prepareRound({ opened: await m.openFile(file(w)), to: projectId ? { projectId, stream: '' } : { newProject: { name: 'Hall', check: { kind: 'profile', id: 'quality' } } }, by: 'me', droppedAt: Date.now() })
const two = async (): Promise<{ id: string; v1: string; v2: string }> => { const a = await drop('a'); if (!a.ok) throw a.why; const b = await drop('b', a.projectId); if (!b.ok) throw b.why; return { id: a.projectId, v1: a.delivery.id, v2: b.delivery.id } }
const again = async (w: 'a' | 'b', projectId: string, deliveryId: string) => { const { file: f, bytes, sha256 } = await m.openFile(file(w)); return m.completeVersion({ file: f, bytes, sha256, projectId, deliveryId, by: 'me' }) }
const of = (id: string, d: string) => m.loadProjects().find((p) => p.id === id)!.deliveries.find((x) => x.id === d)!
const blobs = () => rowsOf('ifc-workspace-cde', 'blobs')
const issue = (id: string): Promise<boolean> => m.changeIssues((l, n) => ({ issues: [...l, newIssue({ title: 'One', projectId: id }, n(), 'me')!] }))

describe('a full disk', () => {
  it('a version whose problems do not fit does not come in, and leaves nothing', async () => {
    const a = await drop('a'); if (!a.ok) throw a.why
    const before = storage.getItem('ifc:workspace-projects:v1'), files = blobs().size
    fullStores.add('issues'); expect(await drop('b', a.projectId)).toEqual({ ok: false, why: 'no-room' })
    expect([storage.getItem('ifc:workspace-projects:v1'), blobs().size]).toEqual([before, files])
    // With room, the same file comes in as if nothing had happened.
    fullStores.clear(); expect(await drop('b', a.projectId)).toMatchObject({ ok: true, kept: true, delivery: { label: 'v2' }, round: { model: { failure: null } } })
  })
  it('the same with the round switched off', async () => {
    const a = await drop('a'); if (!a.ok) throw a.why
    fullStores.add('issues'); expect(await m.deliver(a.projectId, file('b'), 'me')).toEqual({ ok: false, why: 'no-room' })
    expect([m.loadProjects()[0].deliveries.length, blobs().size]).toEqual([1, 1])
    fullStores.clear(); expect(await m.deliver(a.projectId, file('b'), 'me')).toMatchObject({ ok: true, kept: true })
  })
  it('one whose file does not fit comes in saying so, and its file dropped again completes it', async () => {
    const a = await drop('a'); if (!a.ok) throw a.why
    fullStores.add('blobs'); fullStores.add('snapshots')
    const b = await drop('b', a.projectId); if (!b.ok) throw b.why
    expect([b.kept, await m.hasOf(b.delivery)]).toEqual([false, { file: false, findings: true, model: false }])
    fullStores.clear(); expect(await m.holeOf(a.projectId, b.delivery.id)).toBe(true); expect(await m.holeOf(a.projectId, a.delivery.id)).toBe(false)
    expect(await again('a', a.projectId, b.delivery.id)).toEqual({ ok: false, why: 'other-file' })
    expect(await again('b', a.projectId, b.delivery.id)).toEqual({ ok: true, kept: true })
    expect([m.loadProjects()[0].deliveries.length, (await m.hasOf(of(a.projectId, b.delivery.id)))?.file, await m.holeOf(a.projectId, b.delivery.id)]).toEqual([2, true, false])
  })
  it('one that today’s app left with nothing is made whole by its file, and its numbers are the ones of the first time', async () => {
    const { id, v2 } = await two(), good = (await m.getRound(v2))!
    m.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((d) => (d.id === v2 ? { ...d, fileId: undefined } : d)) })))
    await m.dropIssues([v2]); await m.dropRounds([v2])
    // A round of nothing would say that it has no problems.
    await expect(m.makeRound(id, v2)).rejects.toThrow(m.NoFileError)
    expect(await again('b', id, v2)).toEqual({ ok: true, kept: true })
    const r = (await m.getRound(v2))!
    expect([r.counts, r.model.failure, r.fromId]).toEqual([good.counts, null, good.fromId])
  })
  it('says of which of the two versions the file is missing', async () => {
    const { id, v1, v2 } = await two()
    for (const [d, detail] of [[v2, 'this'], [v1, undefined]] as const) {
      const was = [...rowsOf('ifc-workspace-rounds', 'snapshots')], f = of(id, d).fileId!, b = blobs().get(f)
      rowsOf('ifc-workspace-rounds', 'snapshots').delete(d); blobs().delete(f)
      const r = (await m.makeRound(id, v2))!
      expect([r.model.failure, r.model.detail]).toEqual(['no-file', detail])
      blobs().set(f, b); for (const [k, v] of was) rowsOf('ifc-workspace-rounds', 'snapshots').set(k, v)
    }
  })
})

describe('a backup', () => {
  it('says what it could not read, is not the last copy, and wipes nothing', async () => {
    const { id } = await two(); await issue(id); await issue(id)
    expect((await m.makeBackup()).missing).toBeUndefined()
    shutDbs.add('ifc-workspace-issues'); const b = await m.makeBackup()
    expect([b.missing, 'tracked' in b]).toEqual([['issues'], false])
    // Nothing goes in while something cannot be read.
    expect(await m.restoreBackup(JSON.stringify(b))).toEqual({ ok: false, why: 'unread' })
    shutDbs.clear(); expect(await m.restoreBackup(JSON.stringify(b))).toMatchObject({ ok: true, without: ['issues'] })
    expect((await m.allIssues()).length).toBe(2)
    // In an empty browser it is not a copy of all there is.
    await m.kept(); clearDbs(); storage.clear(); expect(await m.restoreBackup(JSON.stringify(b))).toMatchObject({ ok: true, projects: 1 }); expect(m.lastBackup()).toBeNull()
  })
  it.each([['ifc-workspace-rounds', 'rounds'], ['ifc-workspace-decisions', 'decisions'], ['ifc-workspace-projects', 'problems']])('%s shut: it says %s', async (db, what) => {
    await two(); shutDbs.add(db); expect((await m.makeBackup()).missing).toEqual([what])
  })
  it('with a damaged list of projects kept apart it is not whole either', async () => {
    await two(); await m.kept(); clearDbs(); storage.setItem('ifc:workspace-projects:v1', storage.getItem('ifc:workspace-projects:v1')!.slice(0, 100)); await m.reopen()
    expect((await m.makeBackup()).missing).toEqual(['projects'])
  })
  it('the full one says it of the files and the clashes too', async () => {
    await two(); shutDbs.add('ifc-workspace-cde'); shutDbs.add('ifc-workspace-round-clash')
    expect((await m.makeFullBackup())!.missing).toEqual(['clashes', 'files'])
  })
})

describe('a browser that was cleared', () => {
  it('is known by what is left, and only then', async () => {
    const { id, v2 } = await two(); expect(await m.isCleared(m.loadProjects())).toBe(false)
    await m.dropIssues([v2]); expect(await m.isCleared(m.loadProjects())).toBe(false)
    await m.kept(); clearDbs(); expect(await m.isCleared(m.loadProjects())).toBe(true)
    // What cannot be read is not known to be gone.
    shutDbs.add('ifc-workspace-projects'); expect(await m.isCleared(m.loadProjects())).toBe(false); shutDbs.clear()
    // A copy of it does not take the place of the good one.
    expect((await m.makeBackup()).missing).toEqual(['issues', 'problems', 'rounds', 'decisions'])
    await issue(id); expect(await m.isCleared(m.loadProjects())).toBe(false)
  })
  it('gets everything back from a full copy, the files that are still in the tree too', async () => {
    const { id, v1, v2 } = await two(); await issue(id)
    const good = await m.getRound(v2), copy = (await m.makeFullBackup())!
    await m.kept(); clearDbs()
    expect(await m.restoreFullBackup(copy.blob)).toMatchObject({ ok: true, projects: 0, deliveries: 0, filled: 2, files: 2 })
    for (const d of [v1, v2]) expect(await m.hasOf(of(id, d))).toMatchObject({ file: true, findings: true })
    expect([await m.getRound(v2), (await m.allIssues()).length, await m.isCleared(m.loadProjects())]).toEqual([good, 1, false])
  })
})

describe('the tree of files', () => {
  it('keeps the files of two that save at once, the slow one too', async () => {
    const { id } = await two(), p = m.loadProjects().find((x) => x.id === id)!, put = m.localCdeStore.putBlob
    let go = (): void => undefined
    const slow = new Promise<void>((res) => { go = res }), store = { ...m.localCdeStore, putBlob: async (k: string, b: Blob) => { await put(k, b); if (b.size > 5) await slow } }
    const big = m.keepFile(p, new File(['0123456789'], 'big.ifc'), 'me', store), small = await m.keepFile(p, new File(['1'], 'small.ifc'), 'me', store)
    go(); const ids = [await big, small]
    const tree = (await m.localCdeStore.load())!
    expect(ids.map((x) => tree.nodes[x!]?.name)).toEqual(['big.ifc', 'small.ifc'])
  })
  it('a screen that saves what it had read does not take out a file that came later, nor bring back one that went', async () => {
    const { id } = await two(), p = m.loadProjects().find((x) => x.id === id)!, was = (await m.localCdeStore.load())!, one = Object.values(was.nodes).find((n) => n.kind === 'file')!
    const late = (await m.keepFile(p, new File(['1'], 'late.ifc'), 'me'))!, { [one.id]: _, ...rest } = was.nodes
    const saved = await m.localCdeStore.save({ ...was, nodes: rest }, was)
    expect([!!saved.nodes[late], !!saved.nodes[one.id], (await m.localCdeStore.load())!.nodes]).toEqual([true, false, saved.nodes])
  })
})
