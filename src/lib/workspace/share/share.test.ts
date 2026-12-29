import { beforeEach, describe, expect, it, vi } from 'vitest'
import { zipped, unzipped } from '../projects/full-backup'
import type { ApiPart } from '../../cloud/paid-client'
import type { Shared } from './state'
import type { Gone, Mine } from './parts'

// Two computers and the server. A project here is a list of texts per part; what
// is joined for real is checked in ../projects/full-backup.test.ts.
type Texts = Record<string, string>
interface Computer { project: { texts: Texts; decisions: string[] } | null; memory: Map<string, Shared> }
const w = vi.hoisted(() => ({ me: null as unknown, online: true, before: null as null | (() => Promise<void>), sent: [] as string[] }))
const me = (): Computer => w.me as Computer
const server = { rev: 0, by: '', name: '', files: false, parts: [] as ApiPart[], store: new Map<string, Blob>(), gone: false }
const ok = <T,>(value: T) => ({ ok: true as const, value }), no = (code: string) => ({ ok: false as const, error: { code, message: '' } })

vi.mock('./state', () => ({
  sharedOf: async (id: string) => me().memory.get(id) ?? null,
  keepShared: async (s: Shared) => { me().memory.set(s.id, structuredClone(s)); return true },
  allShared: async () => [...me().memory.values()],
  forgetShared: async (id: string) => { me().memory.delete(id) },
}))
vi.mock('../projects/store', async (o) => ({ ...(await o<object>()), loadProjects: () => (me().project ? [{ id: 'p' }] : []) }))
vi.mock('./parts', async (o) => {
  const real = await o<typeof import('./parts')>()
  return {
    ...real,
    partsOf: async (_: string, files: boolean): Promise<Mine | null> => {
      const p = me().project
      if (!p) return null
      const parts = new Map<string, Blob>(Object.entries(p.texts).filter(([n]) => files || !n.startsWith('files/')).map(([n, t]) => [n, n.endsWith('.gz') ? zipped(t) : new Blob([t])]))
      parts.set('projects.gz', zipped({ decisions: [...p.decisions].sort() }))
      return { name: 'Tower', parts, named: new Set(['files/a']), values: new Map(), words: {}, homes: {}, ids: { d: Object.keys(p.texts).filter((n) => n.startsWith('rounds/')).map((n) => n.slice(7, -3)), i: [], p: [], t: [] } }
    },
    bring: async (theirs: readonly ApiPart[], _: unknown, read: (p: ApiPart) => Promise<Blob>) => {
      const p = (me().project ??= { texts: {}, decisions: [] })
      for (const t of theirs) {
        if (t.n === 'projects.gz') p.decisions = [...new Set([...p.decisions, ...(unzipped(new Uint8Array(await (await read(t)).arrayBuffer())) as { decisions: string[] }).decisions])]
        else if (t.n !== 'gone.json' && !(t.n in p.texts)) p.texts[t.n] = t.n.endsWith('.gz') ? unzipped(new Uint8Array(await (await read(t)).arrayBuffer())) as string : await (await read(t)).text()
      }
      return { ok: true, projects: 1, deliveries: 0, files: 0 }
    },
    takeOut: async (_: string, g: Gone) => { for (const d of g.d) delete me().project!.texts[`rounds/${d}.gz`]; return new Map() },
  }
})
vi.mock('../../cloud/paid-client', () => ({ paidApi: {
  sharedNow: async (_: string, have: number) => (!w.online ? no('network') : server.gone ? no('not_found') : have === server.rev ? ok({ rev: have, same: true }) : ok({ rev: server.rev, same: false, name: server.name, with_files: server.files, parts: server.parts, updated_by: server.by, by_me: false, updated_at: '2026-12-25T10:00:00.000Z' })),
  sendParts: async (_: string, l: ApiPart[]) => (w.online ? ok({ parts: l.filter((p) => !server.store.has(p.h)).map((p) => ({ h: p.h, url: `put:${p.h}` })) }) : no('network')),
  sentParts: async (_: string, l: string[]) => ok({ there: l.filter((h) => server.store.has(h)) }),
  readParts: async (_: string, l: string[]) => ok({ parts: l.map((h) => ({ h, url: `get:${h}` })) }),
  putShared: async (_: string, b: { base: number; name: string; with_files?: boolean; parts: ApiPart[] }) => {
    const f = w.before; w.before = null; await f?.()
    if (b.base !== server.rev) return no('conflict')
    if (b.parts.some((p) => !server.store.has(p.h))) return no('parts_missing')
    Object.assign(server, { rev: server.rev + 1, name: b.name, parts: b.parts, by: 'somebody', files: b.with_files ?? server.files })
    return ok({ rev: server.rev })
  },
  unshare: async () => { server.gone = true; return ok({}) },
} }))
const { share, sync, stopSharing } = await import('./sync')
const { bring: _b, ...pure } = await vi.importActual<typeof import('./parts')>('./parts')

const computer = (texts: Texts | null, decisions: string[] = []): Computer => ({ project: texts && { texts: { ...texts }, decisions }, memory: new Map() })
const at = async <T,>(c: Computer, f: () => Promise<T>): Promise<T> => { const was = w.me; w.me = c; try { return await f() } finally { w.me = was } }
const go = (c: Computer, look = true) => at(c, () => sync('p', 'org', () => undefined, look))
const START: Texts = { 'files/a/one.ifc': 'IFC', 'rounds/v1.gz': 'round one', 'photos/x/1.jpg': 'photo' }

beforeEach(() => {
  Object.assign(server, { rev: 0, by: '', parts: [], files: false, gone: false }); server.store.clear()
  Object.assign(w, { online: true, before: null, sent: [] })
  vi.stubGlobal('fetch', async (url: string, init?: { body?: Blob }) => {
    if (!w.online) throw new TypeError('no network')
    const h = url.slice(4)
    if (url.startsWith('put:')) { server.store.set(h, init!.body!); w.sent.push(h); return { ok: true } }
    return { ok: true, blob: async () => server.store.get(h)! }
  })
})

describe('the same project in two computers', () => {
  it('goes whole to the second one, and what each does reaches the other', async () => {
    const a = computer(START, ['one']), b = computer(null)
    expect(await at(a, () => share('p', 'org', true))).toBe('fine')
    expect(await go(b)).toBe('fine')
    expect(b.project).toEqual(a.project)
    b.project!.decisions.push('two'); a.project!.decisions.push('three')
    expect([await go(b), await go(a), await go(b)]).toEqual(['fine', 'fine', 'fine'])
    expect(a.project!.decisions.sort()).toEqual(['one', 'three', 'two'])
    expect(b.project!.decisions.sort()).toEqual(['one', 'three', 'two'])
  })
  it('is quiet when nobody does anything: the two do not send to each other for ever', async () => {
    const a = computer(START, ['b', 'a']), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b); a.project!.decisions.push('0'); await go(a)
    const rev = server.rev, sent = w.sent.length
    for (let i = 0; i < 4; i++) { await go(b); await go(a) }
    expect([server.rev, w.sent.length]).toEqual([rev, sent])
  })
  it('joins the two when both save at the same moment', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b)
    a.project!.decisions.push('mine'); b.project!.decisions.push('theirs')
    w.before = async () => { await go(b) }
    expect(await go(a)).toBe('fine')
    expect(a.project!.decisions.sort()).toEqual(['mine', 'theirs'])
    await go(b)
    expect(b.project!.decisions.sort()).toEqual(['mine', 'theirs'])
  })
  it('without the IFC files, they never leave; and who does not have them does not take them away', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', false))
    expect(server.parts.map((p) => p.n).filter((n) => n.startsWith('files/'))).toEqual([])
    expect(await Promise.all([...server.store.values()].map((x) => x.text()))).not.toContain('IFC')
    await go(b)
    expect(Object.keys(b.project!.texts)).not.toContain('files/a/one.ifc')
    b.project!.decisions.push('two'); await go(b); await go(a)
    expect(Object.keys(a.project!.texts)).toContain('files/a/one.ifc')
    // Its owner writes something: still not a byte of the IFC.
    a.project!.decisions.push('three'); await go(a)
    expect(await Promise.all([...server.store.values()].map((x) => x.text()))).not.toContain('IFC')
  })
  it('a photo this browser has lost is not deleted from the others', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b)
    delete b.project!.texts['photos/x/1.jpg']; b.project!.decisions.push('two')
    expect(await go(b)).toBe('fine')
    expect(server.parts.map((p) => p.n)).toContain('photos/x/1.jpg')
  })
  it('a version deleted in one goes in the other, and does not come back', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b)
    delete a.project!.texts['rounds/v1.gz']; await go(a)
    b.project!.decisions.push('two'); await go(b)
    expect(Object.keys(b.project!.texts)).not.toContain('rounds/v1.gz')
    await go(a); await go(b)
    expect([a, b].map((c) => 'rounds/v1.gz' in c.project!.texts)).toEqual([false, false])
    expect(server.parts.map((p) => p.n)).not.toContain('rounds/v1.gz')
  })
  it('deleted, sent and brought back with Undo: it stays, here and in the others', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b)
    delete a.project!.texts['rounds/v1.gz']; await go(a); await go(b)
    expect('rounds/v1.gz' in b.project!.texts).toBe(false)
    a.project!.texts['rounds/v1.gz'] = 'round one'; await go(a); await go(b); await go(a)
    expect([a, b].map((c) => 'rounds/v1.gz' in c.project!.texts)).toEqual([true, true])
    // And with something of somebody else in between.
    delete a.project!.texts['rounds/v1.gz']; await go(a); b.project!.decisions.push('two'); await go(b)
    a.project!.texts['rounds/v1.gz'] = 'round one'; await go(a); await go(b)
    expect([a, b].map((c) => 'rounds/v1.gz' in c.project!.texts)).toEqual([true, true])
  })
  it('without network nothing is lost, and it goes when it comes back', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b)
    a.project!.decisions.push('in the basement'); w.online = false
    expect(await go(a)).toBe('no-net')
    w.online = true
    await go(a); await go(b)
    expect(b.project!.decisions).toEqual(['in the basement'])
  })
  it('stops being shared: it stays in both, and nothing more is sent', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b)
    expect(await at(a, () => stopSharing('p'))).toBe('fine')
    expect(await go(b)).toBe('over')
    expect([b.project !== null, b.memory.size, a.memory.size]).toEqual([true, 0, 0])
  })
  it('deleted in this browser, it is not deleted from the company nor brought back alone', async () => {
    const a = computer(START), b = computer(null)
    await at(a, () => share('p', 'org', true)); await go(b)
    b.project = null
    expect(await go(b)).toBe('fine')
    expect([b.project, b.memory.size, server.parts.length > 0]).toEqual([null, 0, true])
  })
})

describe('the parts of a project', () => {
  const p = (n: string): ApiPart => ({ n, h: n, s: 1 })
  it('keeps what the others have, not what was deleted nor what nothing names', () => {
    const theirs = ['projects.gz', 'files/a/x.ifc', 'files/old/y.ifc', 'rounds/v1.gz', 'rounds/v2.gz', 'photos/p1/a.jpg', 'photos/p2/a.jpg', 'gone.json'].map(p)
    expect(pure.keepTheirs(new Map([['projects.gz', 1]]), theirs, { d: ['v1'], i: [], p: ['p2'], t: [] }, new Set(['files/a'])).map((x) => x.n)).toEqual(['files/a/x.ifc', 'rounds/v2.gz', 'photos/p1/a.jpg'])
  })
  it('reads a list of what is gone that somebody has broken', () => {
    expect(pure.readGone({ d: ['a', 3, null], i: 'x' })).toEqual({ d: ['a'], i: [], p: [], t: [] })
    expect(pure.readGone(null)).toEqual(pure.NONE)
  })
  it('knows that something was written while the rest was being joined', async () => {
    const m = (at: string): Mine => ({ name: '', parts: new Map([['workspace.gz', zipped({ tasks: [{ at }] })]]), ids: pure.NONE, named: new Set(), values: new Map(), words: {}, homes: {} })
    expect(await pure.writtenSince(m('2026-12-25T10:00:00.000Z'), [], '2026-12-25T10:00:01.000Z')).toBe(false)
    expect(await pure.writtenSince(m('2026-12-25T10:00:02.000Z'), [], '2026-12-25T10:00:01.000Z')).toBe(true)
  })
})
