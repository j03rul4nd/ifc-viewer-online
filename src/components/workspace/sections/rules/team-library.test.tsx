// @vitest-environment jsdom
// Two people on the same rules, against a server that answers like ours: nothing of anybody is lost.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { approveLatest, DEFAULT_RULE, latest, newSet, putRule, submitForReview, type RuleSet } from './rules-lib'
import { usable } from '../../../../lib/workspace/rules/store'
import type { Synced } from './library-sync'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const srv = vi.hoisted(() => ({ rows: new Map<string, { set: unknown; at: number }>(), fail: '', /** It reads, and does not let write. */ refuse: false, slow: 0, saves: 0, dropped: [] as string[] }))
const heard = vi.hoisted(() => ({ f: new Set<(m: object, lead: boolean) => void>() }))
vi.mock('../../../../lib/workspace/live/socket', async (o) => ({ ...(await o<object>()), onHeard: (f: (m: object, lead: boolean) => void) => { heard.f.add(f); return () => { heard.f.delete(f) } } }))
vi.mock('../../../../lib/cloud/paid-client', async (o) => ({ ...(await o<object>()), paidApi: { deleteRuleset: async (id: string) => { if (srv.fail) return { ok: false, error: { code: srv.fail } }; srv.rows.delete(id); srv.dropped.push(id); return { ok: true, value: { deleted: true } } } } }))
vi.mock('./library-sync', () => ({
  loadLibrary: async () => (srv.fail && srv.fail !== 'forbidden' ? { ok: false, error: { code: srv.fail } } : { ok: true, sets: [...srv.rows.values()].map((x) => structuredClone(x.set)), sync: Object.fromEntries([...srv.rows].map(([id, x]) => [id, { serverId: id, updatedAt: String(x.at) }])) }),
  saveSet: async (set: RuleSet, known?: Synced) => {
    srv.saves++; await new Promise((ok) => setTimeout(ok, srv.slow))
    if (srv.fail || srv.refuse) return { ok: false, error: { code: srv.fail || 'forbidden' } }
    const row = srv.rows.get(set.id)
    if (row && known?.updatedAt !== String(row.at)) return { ok: false, conflict: structuredClone(row.set), synced: { serverId: set.id, updatedAt: String(row.at) } }
    const at = (row?.at ?? 0) + 1; srv.rows.set(set.id, { set: structuredClone(set), at }); return { ok: true, synced: { serverId: set.id, updatedAt: String(at) } }
  },
}))
const { useTeamLibrary } = await import('./team-library'), { companyOf, keepUnsent, readUnsent } = await import('./unsent')

const rule = (id: string, message: string) => ({ ...DEFAULT_RULE, id, message }) as typeof DEFAULT_RULE
const base = (): RuleSet => newSet('Hospital', '', 'Ana', '2026-12-25', '', [rule('a', 'one'), rule('b', 'two')])
type Lib = ReturnType<typeof useTeamLibrary>
const told: string[] = [], may = { now: true }
let lib!: Lib, root: ReturnType<typeof createRoot>
const Probe = (): null => { lib = useTeamLibrary({ live: true, may: may.now, copyName: (n) => `${n} (yours)`, onOff: () => told.push('off'), tell: (t) => told.push(t.kind === 'error' ? t.code : t.kind), onLoadError: (e) => told.push(e.code) }); return null }
const wait = (ms = 30): Promise<void> => act(async () => { await new Promise((ok) => setTimeout(ok, ms)) })
const titles = (s: RuleSet): Array<string | undefined> => latest(s).rules.map((x) => x.message)
const held = (id: string): RuleSet => srv.rows.get(id)!.set as RuleSet
/** Somebody else saves from another computer. */
const other = (s: RuleSet): void => { srv.rows.set(s.id, { set: structuredClone(s), at: srv.rows.get(s.id)!.at + 1 }) }
const open = async (s?: RuleSet): Promise<void> => { if (s) srv.rows.set(s.id, { set: structuredClone(s), at: 1 }); root = createRoot(document.createElement('div')); await act(async () => { root.render(<Probe />) }); await wait() }
const edit = (id: string, r: typeof DEFAULT_RULE): void => act(() => lib.change((l) => l.map((x) => (x.id === id ? putRule(x, 'Ana', '2026-12-25', r, '') : x))))

beforeEach(() => { localStorage.clear(); srv.rows.clear(); srv.fail = ''; srv.refuse = false; may.now = true; srv.slow = 0; srv.saves = 0; srv.dropped = []; told.length = 0 })
afterEach(() => act(() => root.unmount()))

it('two changes one after the other are one person, not two', async () => {
  const s = base(); await open(s); srv.slow = 15
  edit(s.id, rule('a', 'ONE')); edit(s.id, rule('b', 'TWO')); await wait(120)
  expect(titles(held(s.id))).toEqual(['ONE', 'TWO']); expect(told).toEqual(['saved']); expect(lib.doubt).toBeNull(); expect(srv.saves).toBe(2)
})
it('changes of two people in different rules are joined, and said', async () => {
  const s = base(); await open(s); other(putRule(s, 'Leo', '2026-12-25', rule('b', 'of Leo'), ''))
  edit(s.id, rule('a', 'of Ana')); await wait()
  expect(titles(held(s.id))).toEqual(['of Ana', 'of Leo']); expect(titles(lib.sets[0])).toEqual(['of Ana', 'of Leo']); expect(told).toContain('joined'); expect(lib.doubt).toBeNull()
})
it('the same rule by two is asked, and nothing is saved until somebody chooses', async () => {
  const s = base(); await open(s); other(putRule(s, 'Leo', '2026-12-25', rule('a', 'of Leo'), ''))
  edit(s.id, rule('a', 'of Ana')); await wait()
  expect(lib.doubt?.clashes).toHaveLength(1); expect(titles(held(s.id))[0]).toBe('of Leo'); expect(titles(lib.sets[0])[0]).toBe('of Ana')
  act(() => lib.settle(new Map([['a', 'mine']]))); await wait()
  expect(titles(held(s.id))).toEqual(['of Ana', 'two']); expect(lib.doubt).toBeNull()
})
it('what is written while they choose is not lost', async () => {
  const s = base(); await open(s); other(putRule(s, 'Leo', '2026-12-25', rule('a', 'of Leo'), ''))
  edit(s.id, rule('a', 'of Ana')); await wait(); edit(s.id, rule('b', 'later')); await wait()
  act(() => lib.settle(new Map([['a', 'theirs']]))); await wait()
  expect(titles(held(s.id))).toEqual(['of Leo', 'later'])
})
it('a failure keeps the change on screen, and the next one takes both', async () => {
  const s = base(); await open(s); srv.fail = 'network'; edit(s.id, rule('a', 'ONE')); await wait()
  expect(told).toEqual(['network']); expect(titles(lib.sets[0])[0]).toBe('ONE'); expect(titles(held(s.id))[0]).toBe('one')
  srv.fail = ''; edit(s.id, rule('b', 'TWO')); await wait(); expect(titles(held(s.id))).toEqual(['ONE', 'TWO'])
})
it('back on the page brings what others did, and not over what is not saved', async () => {
  const s = base(); await open(s); other(putRule(s, 'Leo', '2026-12-25', rule('b', 'of Leo'), ''))
  act(() => { document.dispatchEvent(new Event('visibilitychange')) }); await wait(); expect(titles(lib.sets[0])).toEqual(['one', 'of Leo'])
  srv.fail = 'network'; edit(s.id, rule('a', 'ONE')); await wait(); srv.fail = ''
  act(() => { document.dispatchEvent(new Event('visibilitychange')) }); await wait(); expect(titles(lib.sets[0])[0]).toBe('ONE')
})
it('with the page open, what somebody saves is heard and read, and not over what is not saved here', async () => {
  const s = base(); await open(s)
  srv.rows.set(s.id, { set: { ...structuredClone(s), name: 'Renamed by Leo' }, at: 9 }); act(() => heard.f.forEach((f) => f({ t: 'rev', project: 'p_other', rev: 3 }, true))); await wait(400); expect(lib.sets[0].name).toBe(s.name)
  act(() => heard.f.forEach((f) => f({ t: 'rev', project: 'rules', rev: 0 }, true))); await wait(400); expect(lib.sets[0].name).toBe('Renamed by Leo')
})
it('deleting one deletes it for all; if it could not, it comes back and is said', async () => {
  const s = base(); await open(s); srv.fail = 'network'; act(() => lib.change(() => [])); await wait(); expect(lib.sets).toHaveLength(1); expect(told).toEqual(['network'])
  srv.fail = ''; act(() => lib.change(() => [])); await wait(); expect(srv.dropped).toEqual([s.id]); expect(lib.sets).toHaveLength(0)
})
it('deleted by somebody while this person had something not saved: theirs stays', async () => {
  const s = base(); await open(s); srv.fail = 'network'; edit(s.id, rule('a', 'ONE')); await wait(); srv.fail = ''; srv.rows.clear()
  act(() => { document.dispatchEvent(new Event('visibilitychange')) }); await wait()
  expect(titles(lib.sets[0])[0]).toBe('ONE'); expect(titles(held(s.id))[0]).toBe('ONE')
})
it('closing the page without connection loses nothing: it is there on coming back, and it is sent', async () => {
  const s = base(); await open(s); srv.fail = 'network'; edit(s.id, rule('a', 'ONE')); const n = { ...base(), name: 'New' }; act(() => lib.change((l) => [...l, n])); await wait()
  act(() => root.unmount()); await open()
  expect(lib.failed).toBe(true); expect(lib.sets.map((x) => x.name).sort()).toEqual(['Hospital', 'New']); expect(titles(lib.sets.find((x) => x.id === s.id)!)[0]).toBe('ONE')
  srv.fail = ''; act(() => { dispatchEvent(new Event('online')) }); await wait(60)
  expect(lib.failed).toBe(false); expect(titles(held(s.id))[0]).toBe('ONE'); expect(srv.rows.has(n.id)).toBe(true); expect(localStorage.length).toBe(0)
})
it('and what somebody else saved meanwhile is joined with it', async () => {
  const s = base(); await open(s); srv.fail = 'network'; edit(s.id, rule('a', 'of Ana')); await wait(); act(() => root.unmount())
  srv.fail = ''; other(putRule(s, 'Leo', '2026-12-25', rule('b', 'of Leo'), '')); await open(); await wait(60)
  expect(titles(held(s.id))).toEqual(['of Ana', 'of Leo'])
})
it('what was written for one company is not seen from another', () => {
  const jwt = (o: object): string => `x.${btoa(JSON.stringify(o))}.y`, s = base()
  expect([companyOf(jwt({ sub: 'u', org_id: 'a' })), companyOf(jwt({ sub: 'u', o: { id: 'b' } })), companyOf(jwt({ sub: 'u' })), companyOf('dev:u:c'), companyOf('bad'), companyOf(null)]).toEqual(['a', 'b', 'u', 'c', '', ''])
  keepUnsent('a', [{ set: s }]); expect([readUnsent('b'), readUnsent('a').map((x) => x.set.name)]).toEqual([[], ['Hospital']])
  keepUnsent('a', []); expect(localStorage.length).toBe(0)
})

it('an approval that the company refuses is undone: on the screen, in what is kept and after a reload', async () => {
  const s = submitForReview(base()); await open(s); srv.fail = 'forbidden'
  act(() => lib.change((l) => l.map((x) => approveLatest(x, 'Nerea') as RuleSet))); expect(latest(lib.sets[0]).status).toBe('approved')
  // On its way it is not approved: nothing can be made of it.
  expect(usable(lib.sets[0], lib.there(s.id), true)).toBeNull()
  await wait(); expect(told).toEqual(['refused']); expect(latest(lib.sets[0])).toMatchObject({ status: 'review' }); expect(latest(lib.sets[0]).approvedBy).toBeUndefined(); expect(lib.sets).toHaveLength(1); expect(localStorage.length).toBe(0)
  srv.fail = ''; act(() => root.unmount()); await open(); expect(latest(lib.sets[0]).status).toBe('review'); expect(latest(held(s.id)).status).toBe('review')
})
it('one that a browser kept from before, as if it was approved, is undone too on coming in', async () => {
  const s = submitForReview(base()), a = approveLatest(s, 'Nerea') as RuleSet; srv.rows.set(s.id, { set: structuredClone(s), at: 1 })
  keepUnsent('', [{ set: a, base: s, at: { serverId: s.id, updatedAt: '1' } }]); const load = srv.rows; srv.refuse = true
  await open(); await wait(60); expect(load.size).toBe(1); expect(latest(lib.sets[0]).status).toBe('review'); expect(localStorage.length).toBe(0)
})
it('and what somebody had written in it is not lost: it is a copy of theirs, that goes nowhere', async () => {
  const s = base(); await open(s); srv.refuse = true; edit(s.id, rule('a', 'mine')); await wait()
  expect(lib.sets.map((x) => [x.name, titles(x)[0], !!lib.there(x.id)])).toEqual([['Hospital', 'one', true], ['Hospital (yours)', 'mine', false]]); const n = srv.saves
  act(() => { document.dispatchEvent(new Event('visibilitychange')) }); await wait(); expect([srv.saves, srv.rows.size]).toEqual([n, 1])
  act(() => root.unmount()); may.now = false; await open(); await wait(60); expect(lib.sets.map((x) => x.name).sort()).toEqual(['Hospital', 'Hospital (yours)']); expect(srv.rows.size).toBe(1)
  // They may write them now: it is of the company.
  may.now = true; srv.refuse = false; await act(async () => { root.render(<Probe />) }); await wait(60); expect(srv.rows.size).toBe(2)
})
