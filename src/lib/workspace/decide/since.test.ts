import { expect, it } from 'vitest'
import { checkAgainst, newIssue, type Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'
import type { Round } from '../round/types'
import type { ReviewInput } from './review'
import { sinceOf } from './since'

const dl = (s: string, v: number): Delivery => ({ id: s + v, stream: s, label: `v${v}`, at: `2026-12-0${v}T08:00:00Z`, fileName: 'x.ifc', checkKey: 'k' }) as unknown as Delivery
const p = { id: 'p', name: 'P', deliveries: [dl('A', 1), dl('S', 1), dl('A', 2)] } as unknown as Project
const el = (d: number, g: string) => ({ d, g, n: g, c: 'IFCWALL' })
/** Sides A, S and M: the last clash is of two others. */
const before = { id: 'A1', sides: [{ stream: 'A' }, { stream: 'S' }, { stream: 'M' }], clashes: [{ a: el(0, 'a'), b: el(1, 's') }, { a: el(0, 'b'), b: el(1, 's') }, { a: el(1, 's'), b: el(2, 'm') }, { a: el(0, 'c'), b: el(1, 's') }] } as unknown as ClashRun
const trend = { fromId: 'A1', counts: {}, now: [{ state: 'same' }, { state: 'new' }], before: [{ i: 0, state: 'resolved' }, { i: 1, state: 'gone' }, { i: 2, state: 'resolved' }, { i: 3, state: 'unknown' }] } as unknown as ReviewInput['trend']
const made = (guid: string, o: Partial<Issue>): Issue => ({ ...newIssue({ title: guid, projectId: 'p' }, 1, 'me', '2026-12-01T09:00:00Z')!, guid, ...o })
const clash = (guid: string, o: Partial<Issue> = {}): Issue => made(guid, { clash: { cause: 'c', pairs: ['A|a~S|s'], versions: { A: 'A1', S: 'S1' } }, ...o })
const rule = (guid: string, o = {}): Issue => made(guid, { origin: { deliveryId: 'A1', label: 'v1', rule: 'R', checkKey: 'k', ...o } })
const round = (o: Partial<Round> = {}): Round => ({ id: 'A2', stream: 'A', fromId: 'A1', items: [], proposals: [], model: {}, ...o }) as unknown as Round
const input = (r: Round, issues: Issue[], t = trend): ReviewInput => ({ project: p, delivery: p.deliveries[2], round: r, clashes: null, trend: t, issues, decisions: [], today: '2026-12-10' })

it('the clashes that went are of this discipline, and the ones nobody could tell are not among them', () => {
  const s = sinceOf(input(round(), []), before)
  expect(s.clashes).toMatchObject({ new: 1, same: 1, unknown: 0, lost: 1 }); expect(s.clashes!.went.map((x) => [x.clash.a.g, x.is])).toEqual([['a', 'resolved'], ['b', 'gone']])
  // Nobody looked with the version before: nothing is new and nothing went.
  expect(sinceOf(input(round(), [], { ...trend!, fromId: null }), null).clashes).toBeNull(); expect(sinceOf(input(round(), [], null), null).clashes).toBeNull()
})
it('where it was measured with the others of today, that is what went, and not what another version solved', () => {
  const measured = { sides: [{ deliveryId: 'A2', stream: 'A' }, { deliveryId: 'S1', stream: 'S' }], notChecked: [], clashes: [], affected: [{ d: 0, from: { deliveryId: 'A1' }, items: [], total: 0, counts: [], changed: 1, went: [{ x: el(1, 's'), e: el(0, 'b') }] }] } as unknown as ClashRun
  const s = sinceOf({ ...input(round(), []), clashes: measured }, before); expect(s.clashes).toMatchObject({ new: 1, same: 1, lost: 0, today: true }); expect(s.clashes!.went.map((x) => [x.clash.a.g, x.clash.b.g, x.is])).toEqual([['b', 's', 'resolved']])
})
it('out of its place, how many are new says nothing, and it is not said', () => {
  const sides = [{ deliveryId: 'A2', stream: 'A' }, { deliveryId: 'S1', stream: 'S' }], at = (seats: object[]) => sinceOf({ ...input(round(), []), clashes: { sides, notChecked: [], clashes: [], seats } as unknown as ClashRun }, before).clashes
  expect(at([{ ok: false, say: 'turned', turn: 12, with: 1 }, { ok: true, say: 'fits' }])).toBeNull(); expect(at([{ ok: true, say: 'fits' }, { ok: true, say: 'fits' }])).not.toBeNull()
  // Not known is not out.
  expect(at([{ ok: true, say: 'fits' }, { ok: false, say: 'unknown' }])).not.toBeNull()
})
it('each issue of before with what this version says of it, and never "still there" or "fixed" without a proof', () => {
  const now = { A: 'A2', S: 'S1' }, prop = (guid: string, suggest: string, o = {}) => ({ guid, suggest, left: 0, of: 2, gone: 0, unknown: 0, now: [], before: [], ...o })
  const r = round({ still: [{ guid: 'here', left: 1, of: 2, with: now }], proposals: [prop('solved', 'resolve', { clash: { with: now } }), prop('filled', 'resolve'), prop('lost', 'ask', { gone: 2 })] as unknown as Round['proposals'] })
  const said = [{ id: 's', at: '2026-12-01T10:00:00Z', by: 'Marta', what: 'done', label: 'v1', deliveryId: 'A1' }] as Issue['said']
  const got = sinceOf(input(r, [clash('here', { said }), clash('solved'), clash('nobody looked'), rule('filled'), rule('lost'), rule('fails'), rule('other rules', { checkKey: 'z' }), rule('of now', { deliveryId: 'A2' }), clash('closed', { status: 'closed' }), clash('of others', { clash: { cause: 'c', pairs: ['S|s~M|m'] } })]), before).issues
  expect(got.map((x) => [x.issue.guid, x.is, x.claimed])).toEqual([['here', 'still', true], ['solved', 'fixed', false], ['nobody looked', 'unknown', false], ['filled', 'fixed', false], ['lost', 'gone', false], ['fails', 'still', false], ['other rules', 'unknown', false]])
  expect(got[0]).toMatchObject({ left: 1, of: 2 })
  // Two files that could not be compared say nothing of what is still there.
  expect(sinceOf(input(round({ model: { failure: 'no-snapshot' } as unknown as Round['model'] }), [rule('fails')]), before).issues[0].is).toBe('unknown')
})
it('with other rules, what both ask for and is still failing is said, also of one that was closed; nothing else is', () => {
  const same = (g: string, rule = 'R', state = 'same') => ({ id: g + rule, state, rule, severity: 'error', el: { g, n: g, c: 'IFCWALL' }, m: '' }), els = (...g: string[]) => ({ elements: g.map((x) => ({ g: x })) }) as Partial<Issue>
  const r = round({ checkKey: 'k2', rules: { key: 'k', split: true, asked: 1 }, renamed: { old: 'b' }, items: [same('a'), same('b'), same('c', 'R', 'new'), same('d', 'other')] as unknown as Round['items'] }), q = { ...p, deliveries: p.deliveries.map((d) => (d.id === 'A2' ? { ...d, checkKey: 'k2' } : d)) } as Project
  const at = (guid: string, o: Partial<Issue>, origin = {}): Issue => ({ ...rule(guid, origin), ...o })
  const got = sinceOf({ ...input(r, [at('open', els('a', 'old', 'x')), at('shut', { ...els('a'), status: 'closed' }), at('shut and right', { ...els('x'), status: 'closed' }), at('asked now', els('c')), at('another rule', els('d')), at('from before', els('a'), { checkKey: 'k0' })]), project: q, delivery: q.deliveries[2] }, null).issues
  expect(got.map((x) => [x.issue.guid, x.is, x.left ?? null, !!x.closed])).toEqual([['open', 'still', 2, false], ['shut', 'still', 1, true], ['asked now', 'unknown', null, false], ['another rule', 'unknown', null, false], ['from before', 'unknown', null, false]])
  // The list of work says the same.
  const of = (i: Issue) => checkAgainst(i, q, [], r); expect(of(at('shut', { ...els('a'), status: 'closed' }))).toEqual({ state: 'still', label: 'v2', left: 1, of: 1 }); expect(of(at('asked now', els('c')))).toEqual({ state: 'other-check', label: 'v2' })
})
it('made on the option that this version was: it is said here, and while it is only an option it is of the option', () => {
  const opt = { ...dl('A', 1), id: 'B1', stream: 'A~oB', label: 'B1', at: '2026-12-01T12:00:00Z' } as Delivery, line = { id: 'A~oB', at: '2026-12-01T12:00:00Z' }, end = { what: 'chosen', at: '2026-12-02T08:00:00Z', by: 'Ana', as: 'A2' }
  const with_ = (l: object): Project => ({ ...p, lines: [l], deliveries: [...p.deliveries, opt] }) as unknown as Project, issues = [rule('of-b', { deliveryId: 'B1', stream: 'A~oB' }), clash('cross-b', { clash: { cause: 'c', pairs: ['A~oB|a~S|s'], versions: { 'A~oB': 'B1', S: 'S1' } } })]
  const r = round({ still: [{ guid: 'cross-b', left: 1, of: 1, with: { A: 'A2', S: 'S1' } }] as never }), said = (q: Project) => sinceOf({ ...input(r, issues), project: q }, null).issues.map((x) => [x.issue.guid, x.is])
  expect(said(with_({ ...line, end }))).toEqual([['of-b', 'still'], ['cross-b', 'still']]); expect(said(with_(line))).toEqual([])
})
