import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { ClashCause, ClashElement, ClashRun, ClashSide } from '../../../../../lib/workspace/round-clash/types'
import { newIssue, patchIssue, readIssue, toTopic, type Issue } from '../../../../../lib/workspace/issues/model'
import { followUp } from '../../../../../lib/workspace/issues/follow-up'
import { proposeIssues } from '../../../../../lib/workspace/round/issues'
import { checkedRun } from '../../../../../lib/workspace/round-clash/store'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { LANGS } from '../../projects/strings'
import type { IssueProposal } from '../../../../../lib/workspace/round/types'
import { sortProposals } from '../view'
import { clashSaid, heldText } from './issue-words'
import { CLASH_TAB, clashTabT, listText } from './strings'
import { MOST, readDue, toResume, toSearch } from './alone'
import { createClashes, jobOfNow, runOfNow, type ClashEngine, type Job } from './session'
import { createClashIssues } from './create'
import { elementsOf, issuesOf, leftOut, originOf, someOf, staleOf, verdictOf } from './view'
import { causeText, clashT } from '../viewer/clash-strings'

const side = (stream: string, label = 'v1'): ClashSide => ({ deliveryId: `${stream}-${label}`, stream, label, fileName: `${stream}.ifc` })
const el = (d: number, g: string): ClashElement => ({ d, g, n: `n${g}`, c: 'IFCBEAM' })
const cause = (id: string, clashes: number[]): ClashCause => ({ id, kind: 'same-pair', clashes, classes: ['IFCBEAM', 'IFCBEAM'], storeys: ['P1'], params: {}, show: clashes[0] })
const pairs = (l: Array<[string, string]>): ClashRun['clashes'] => l.map(([a, b]) => ({ a: el(0, a), b: el(1, b), kind: 'hard', at: [0, 0, 0] }))
const run = (o: Partial<ClashRun> = {}): ClashRun => ({ v: 1, id: 'S-v1', projectId: 'p', at: '', sides: [side('S'), side('M')], clashes: pairs([['a', 'x'], ['a', 'y'], ['b', 'z']]), total: 3, causes: [cause('c1', [0, 1]), cause('c2', [2])], notChecked: [], noShape: 0, tolerance: 0.01, ms: 1, ...o })
const about = (r: ClashRun, i: number, o: Partial<Issue> = {}): Issue => ({ ...newIssue({ title: 'x', projectId: 'p', elements: elementsOf(r, r.causes[i]), clash: originOf(r, r.causes[i]), type: 'Clash' }, 12, 'me')!, ...o })

describe('what the number means', () => {
  it('a zero is an answer only when something was measured against something', () => {
    const none = { clashes: [], causes: [], total: 0 }
    expect(verdictOf(run())).toBe('found')
    expect(verdictOf(run(none))).toBe('none')
    expect(verdictOf(run({ ...none, sides: [] }))).toBe('nothing-read')
    expect(verdictOf(run({ ...none, apart: [[0, 1]] }))).toBe('apart')
    expect(verdictOf(run({ ...none, sides: [side('S'), side('M'), side('A')], apart: [[0, 1]] }))).toBe('none')
    expect(leftOut(run({ byDesign: { twice: 40, mounted: 5 } }))).toBe(45)
  })
  it('says what changed since', () => {
    expect(staleOf(run(), [side('S'), side('M')])).toEqual([])
    expect(staleOf(run(), [side('S'), side('M', 'v2')])).toEqual([{ why: 'newer', was: side('M'), now: side('M', 'v2') }])
    expect(staleOf(run(), [side('S'), side('M'), side('A')])).toEqual([{ why: 'added', now: side('A') }])
    expect(staleOf(run(), [side('S')])).toEqual([{ why: 'gone', was: side('M') }])
    // One that was there and could not be measured is not new.
    expect(staleOf(run({ notChecked: [{ side: side('A'), why: 'no-file' }] }), [side('S'), side('M'), side('A')])).toEqual([])
    expect(staleOf(run({ notChecked: [{ side: side('A'), why: 'no-file' }] }), [side('S'), side('M')])).toEqual([])
  })
})

// The list of issues of this browser, without a browser.
const kept = vi.hoisted(() => ({ l: [] as unknown[] }))
vi.mock('../../../../../lib/workspace/issues/store', async (real) => ({ ...await real<object>(), changeIssues: async (f: (l: unknown[], next: () => number) => { issues: unknown[] }) => { kept.l = f(kept.l, () => kept.l.length + 1).issues; return true } }))

describe('the issue of a cause', () => {
  /** Which issue has how many, and how many nobody has. */
  const say = (r: ClashRun, l: Issue[], id: string): [string, number] => { const h = issuesOf(r, l).get(id)!; return [h.by.map((x) => `#${x.issue.n} ${x.n}/${h.of}`).join(', '), h.rest.length] }
  it('is found again by its clashes when the cause has changed', () => {
    const r = run(), i = about(r, 0)
    expect(i.elements.map((e) => e.g)).toEqual(['a', 'x', 'y'])
    expect([...issuesOf(r, [i])]).toEqual([['c1', { by: [{ issue: i, n: 2 }], of: 2, rest: [] }], ['c2', { by: [], of: 1, rest: [2] }]])
    // The next version: the sides in another order, one of the two clashes solved, another id.
    const next = run({ sides: [side('M'), side('S', 'v2')], clashes: [{ a: el(0, 'y'), b: el(1, 'a'), kind: 'hard', at: [0, 0, 0] }], causes: [cause('other', [0])] })
    expect(say(next, [i], 'other')).toEqual(['#12 1/1', 0])
    expect(say({ ...r, projectId: 'q' }, [i], 'c1')).toEqual(['', 2])
    // One that was there among many new ones: the issue has that one, and the others are nobody's.
    const many = run({ clashes: pairs([['a', 'x'], ['k', 'l'], ['m', 'n']]), causes: [cause('big', [0, 1, 2])] })
    expect(say(many, [i], 'big')).toEqual(['#12 1/3', 2])
  })
  it('the same wall with other pipes in another version: that issue is not about them, whatever the group is called', () => {
    const i = about(run(), 0), next = run({ clashes: pairs([['a', 'p11'], ['a', 'p12']]), causes: [cause('c1', [0, 1])] })
    expect(say(next, [i], 'c1')).toEqual(['', 2])
  })
  it('nine, and an issue has two of them: it says so, and the other seven can be given to somebody', async () => {
    const r = run({ clashes: pairs([...'abcdefghi'].map((x) => [x, 'w'])), total: 9, causes: [{ ...cause('c9', [0, 1, 2, 3, 4, 5, 6, 7, 8]), params: { n: 9 } }] })
    const i = { ...about({ ...r, causes: [cause('c9', [0, 1])] }, 0), n: 7 }, h = issuesOf(r, [i]).get('c9')!
    expect([say(r, [i], 'c9'), h.rest]).toEqual([['#7 2/9', 7], [2, 3, 4, 5, 6, 7, 8]])
    expect(heldText((t, v) => clashTabT('es', t, v), i, h.by[0].n, h.of)).toBe('La incidencia #7 tiene 2 de estos 9')
    const rest = someOf(r, r.causes[0], h.rest), make = (x: ClashCause) => createClashIssues(r, [{ cause: x, title: 't', description: '' }], 'Ana', 'me')
    expect(causeText(rest, r, clashT('es')).title).toContain('7 veces'); expect(rest.show).toBe(2)
    kept.l = [i]
    expect((await make(rest))!.made[0].clash!.pairs).toHaveLength(7)
    // Again, or from a tab that still shows the nine: they are somebody's already.
    const again = await make(r.causes[0]); expect([again!.made, again!.had.length]).toEqual([[], 1])
    expect(say(r, kept.l as Issue[], 'c9')).toEqual(['#7 2/9, #2 7/9', 0])
  })
  it('is found again when a version has other ids', () => {
    const i = about(run(), 0), next = run({ clashes: pairs([['a2', 'x'], ['a2', 'y']]), causes: [cause('other', [0, 1])] })
    expect(say(next, [i], 'other')).toEqual(['', 2])
    expect(say({ ...next, renamed: { a: 'a2' } }, [i], 'other')).toEqual(['#12 2/2', 0])
  })
  it('a closed one lets another be made, and an open one goes first', () => {
    const r = run(), closed = about(r, 0, { status: 'closed', n: 20 }), open = about(r, 0, { n: 3 })
    expect(say(r, [closed, open], 'c1')).toEqual(['#3 2/2', 0]); expect(say(r, [closed], 'c1')).toEqual(['#20 2/2', 2]); expect(say(r, [{ ...open, status: 'resolved' }], 'c1')).toEqual(['#3 2/2', 0])
  })
  it('survives being stored, and a damaged one loses only that', () => {
    const i = about(run(), 0)
    expect(readIssue(JSON.parse(JSON.stringify(i)))).toEqual(i)
    expect(readIssue({ ...i, clash: { cause: 4 } })).not.toHaveProperty('clash')
    // One made before the versions were kept.
    const { versions, ...old } = i.clash!
    expect(versions).toEqual({ S: 'S-v1', M: 'M-v1' }); expect(readIssue(JSON.parse(JSON.stringify({ ...i, clash: old })))).toEqual({ ...i, clash: old })
    expect(toTopic(i).topicType).toBe('Clash')
    // A run from before: without the classes of what has no shape, nor the ids that changed.
    expect(checkedRun(JSON.parse(JSON.stringify(run({ noShape: 3 }))))).toEqual(run({ noShape: 3 }))
  })
  it('no delivery closes it or opens it again: a clash is not a rule, and until somebody looks for clashes it only waits', () => {
    const d = (label: string): Delivery => ({ id: `S-${label}`, label, at: '', fileName: 'S.ifc', size: 1, sha256: label, score: 100, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'k', stream: 'S' }) as unknown as Delivery
    const p = { id: 'p', name: 'P', deliveries: [d('v1'), d('v2')], onDelivery: { sync: true, open: 'all', assignee: '', days: null } } as unknown as Project
    const open = about(run(), 0), resolved = patchIssue(about(run(), 1), { status: 'resolved' }, 'me')
    // The version finds no problems at all: every issue made from a rule would be closed.
    const r = followUp([open, resolved], p, p.deliveries[1], [], { next: () => 1, title: (x) => x, author: 'me' })
    expect(r.issues).toEqual([open, resolved])
    expect(r.done).toEqual({ opened: 0, resolved: 0, reopened: 0, grown: 0 })
    // The round, with everything fixed: of the clash it only says that nobody has looked.
    const verdict = { blind: () => null, count: () => 0, isProperty: () => false, field: () => ({ state: 'unknown' as const, ids: [] }), element: (_: string, g: string) => ({ state: 'fixed' as const, ids: [g] }), key: () => 'fixed' as const, follow: (g: string) => g, isGone: () => false, isHere: () => true }
    const rule = newIssue({ title: 'r', projectId: 'p', elements: [{ g: 'a' }], origin: { deliveryId: 'S-v1', label: 'v1', rule: 'R1', checkKey: 'k', stream: 'S' } }, 5, 'me')!
    expect(proposeIssues({ project: p, delivery: p.deliveries[1], issues: [open, resolved, rule], verdict, renamed: {} }).proposals.map((x) => [x.n, x.suggest, x.clash])).toEqual([[12, 'ask', { with: { M: '' }, why: { 'not-searched': 2 } }], [5, 'resolve', undefined]])
    // Its elements of this discipline are followed all the same, also in the resolved one: new ids, and the deleted ones.
    const next = proposeIssues({ project: p, delivery: p.deliveries[1], issues: [open, resolved], verdict: { ...verdict, follow: (g: string) => (g === 'a' ? 'a2' : null), isGone: (g: string) => g === 'b' }, renamed: {} })
    expect([next.renamed, next.gone]).toEqual([{ a: 'a2' }, ['b']])
  })
})

describe('what the issue says after a search', () => {
  const p = (o: Partial<IssueProposal>): IssueProposal => ({ guid: 'g', n: 4, title: 't', assignee: '', suggest: 'resolve', left: 0, of: 4, gone: 0, unknown: 0, now: [], before: [], clash: { with: {} }, ...o })
  const c = (t: string, v?: Record<string, unknown>): string => clashTabT('es', t, v)
  it('counts clashes, and says why somebody has to look', () => {
    expect(clashSaid(c, p({}))).toBe('Ya no está ninguno de los 4 choques'); expect(clashSaid(c, p({ of: 1 }))).toBe('El choque ya no está')
    expect(clashSaid(c, p({ suggest: 'reopen', left: 2 }))).toBe('Vuelven a estar 2 de 4 choques')
    expect(clashSaid(c, p({ suggest: 'ask', gone: 1, unknown: 3, clash: { with: {}, why: { 'no-shape': 3 } } }))).toBe('En 1 de 4 choques se borró un elemento · No se sabe si 3 de 4 choques siguen ahí. Hay elementos suyos sin forma en esta versión y no se pueden medir')
  })
  it('the ones nobody has looked for wait apart, in one line', () => {
    const s = sortProposals([p({ guid: '1', suggest: 'ask', clash: { with: {}, why: { 'not-searched': 4 } } }), p({ guid: '2', suggest: 'ask', clash: { with: {}, why: { 'no-file': 4 } } })])
    expect([s.ask, s.unsearched].map((l) => l.map((x) => x.guid))).toEqual([['2'], ['1']])
  })
})

describe('the searches', () => {
  const project = { id: 'p', deliveries: [] } as unknown as Project, tick = async (): Promise<void> => { for (let i = 0; i < 12; i++) await Promise.resolve() }
  const engine = (o: Partial<ClashEngine> = {}): ClashEngine => ({ run: vi.fn(async () => run()), load: async () => null, drop: vi.fn(async () => undefined), quiet: async () => undefined, exists: () => true, ...o })
  it('one at a time, and it goes on with nobody looking', async () => {
    const ends: Array<(r: ClashRun) => void> = [], e = engine({ run: vi.fn(() => new Promise<ClashRun>((r) => { ends.push(r) })) }), s = createClashes(async () => e)
    s.start(project, 'a'); s.start(project, 'b'); s.start(project, 'a'); await tick()
    expect([s.job('a')?.state, s.job('b')?.state, ends.length]).toEqual(['working', 'waiting', 1])
    ends[0](run()); await tick()
    expect([s.job('a'), s.run('a')?.total, s.job('b')?.state]).toEqual([undefined, 3, 'working'])
  })
  it('stopping leaves what there was', async () => {
    const e = engine({ load: async () => run({ total: 9 }), run: ({ signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(new DOMException('x', 'AbortError')))) }), s = createClashes(async () => e)
    s.read('a'); await tick(); s.start(project, 'a'); await tick(); s.stop('a'); await tick()
    expect([s.job('a'), s.run('a')?.total]).toEqual([undefined, 9])
  })
  it('one that breaks says so; one of a deleted version keeps nothing', async () => {
    const bad = createClashes(async () => engine({ run: async () => { throw new Error('x') } }))
    bad.start(project, 'a'); await tick()
    expect(bad.job('a')?.state).toBe('failed')
    const e = engine({ exists: () => false }), s = createClashes(async () => e)
    s.start(project, 'a'); await tick()
    expect(e.drop).toHaveBeenCalledWith(['a']); expect([s.run('a'), s.job('a')]).toEqual([undefined, undefined])
  })
})

describe('words', () => {
  it('every row is whole, with the same values, and every one is used', () => {
    const params = (s: string): string => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort().join()
    for (const [en, row] of Object.entries(CLASH_TAB)) { expect(row, en).toHaveLength(LANGS.length); for (const t of row) { expect(t.trim(), en).not.toBe(''); expect(params(t), `${en} → ${t}`).toBe(params(en)) } }
    const dir = 'src/components/workspace/sections/round/clash', code = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.') && f !== 'strings.ts').map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n')
    expect(Object.keys(CLASH_TAB).filter((k) => !code.includes(`'${k}'`))).toEqual([])
    expect([...code.matchAll(/\bc\('([^']+)'/g)].map((m) => m[1]).filter((k) => !CLASH_TAB[k])).toEqual([])
  })
  it('lists as each language writes them', () => {
    expect(listText('es', ['Estructura v1', 'Instalaciones v3'])).toBe('Estructura v1 e Instalaciones v3'); expect(listText('en', ['A', 'B'])).toBe('A and B')
  })
})

describe('the rules in plain words', () => {
  it('drops a message that only repeats the name, and keeps one that adds something', async () => {
    const { repeatsRule, loadPlainRule } = await import('../plain-rule'), say = await loadPlainRule('es')
    expect(say('RULE_EMPTY_NAME')).toBe('Elementos sin nombre'); expect(say('ids:Fire rating')).toBe('Fire rating')
    expect(repeatsRule('RULE_EMPTY_NAME', 'Element has no Name')).toBe(true)
    expect(repeatsRule('RULE_DUPLICATE_NAME', 'Duplicate Name "A" among siblings')).toBe(false)
    expect(repeatsRule('RULE_ORPHAN_ELEMENT', 'Element is directly contained in IfcBuilding')).toBe(false)
  })
})

describe('the search nobody asks for', () => {
  const d = (id: string, stream: string, size = 1e6, o: Partial<Delivery> = {}): Delivery => ({ id, stream, label: 'v1', at: `2026-12-0${id.length}`, fileName: `${id}.ifc`, size, fileId: `f${id}`, ...o }) as unknown as Delivery
  const p = (id: string, deliveries: Delivery[], o: Partial<Project> = {}): Project => ({ id, name: id, deliveries, ...o }) as unknown as Project
  const ids = (arrived: Array<[string, string]>, projects: Project[], memory?: number): string[] => toSearch(arrived.map(([projectId, deliveryId]) => ({ projectId, deliveryId, kept: true })), projects, memory).map((x) => x.deliveryId)
  it('one for each project, with the last that arrived', () => {
    expect(ids([['p', 'a'], ['p', 'bb'], ['q', 'c']], [p('p', [d('a', 'A'), d('bb', 'S')]), p('q', [d('c', '')])])).toEqual(['bb', 'c'])
  })
  it('not when it could choke the computer, when a file is not here, nor for an option, the example or an archived one', () => {
    const one = p('p', [d('a', 'A'), d('bb', 'S')])
    expect([ids([['p', 'bb']], [one], 8), ids([['p', 'bb']], [one], 2)]).toEqual([['bb'], []])
    expect(ids([['p', 'bb']], [p('p', [d('a', 'A', MOST), d('bb', 'S')])])).toEqual([])
    expect(ids([['p', 'bb']], [p('p', [d('a', 'A'), d('bb', 'S', 1e6, { fileId: undefined })])])).toEqual([])
    expect(ids([['p', 'bb']], [p('p', [d('a', 'A'), d('bb', 'A~oB')])])).toEqual([])
    for (const o of [{ example: true }, { archived: true }]) expect(ids([['p', 'a']], [p('p', [d('a', 'A')], o as unknown as Partial<Project>)])).toEqual([])
    expect(ids([['gone', 'a']], [one])).toEqual([])
  })
  it('goes on after a page closed half way, and only once', () => {
    const one = p('p', [d('a', 'A'), d('bb', 'S')])
    expect(toResume(readDue({ p: { d: 'bb' } }), [one]).map((x) => x.deliveryId)).toEqual(['bb'])
    expect(toResume(readDue({ p: { d: 'bb', again: true } }), [one])).toEqual([])
    for (const bad of [null, undefined, '', 3, [], { p: null }, { p: { d: 7 } }]) expect(readDue(bad)).toEqual({})
  })
})

describe('one search for all the disciplines that came together', () => {
  const all = ['S-v1', 'M-v1'], shared = run({ id: 'M-v1' }), old = run({ id: 'S-v1', sides: [side('S'), side('M', 'v0')] })
  const get = (o: Record<string, ClashRun | null>) => (id: string) => o[id]
  it('is found from each of them', () => {
    expect(runOfNow(all, get({ 'S-v1': null, 'M-v1': shared }))).toBe(shared)
    expect(runOfNow(all, get({ 'S-v1': old, 'M-v1': shared }))).toBe(shared)
    // Of other versions it is not of now, and its own old one still says what it was done with.
    expect(runOfNow(all, get({ 'S-v1': old, 'M-v1': null }))).toBe(old)
    expect(runOfNow(['S-v1', 'M-v1', 'A-v1'], get({ 'S-v1': null, 'M-v1': shared, 'A-v1': null }))).toBeNull()
  })
  it('the same versions with a model in another place: it is of before, and it is there to say so', () => {
    const placed = run({ id: 'M-v1', seats: [{ ok: true, say: 'fits', p: { dx: 1, dy: 0, dz: 0, turnDeg: 12, pivot: [0, 0] } }, { ok: true, say: 'fits' }] } as unknown as Partial<ClashRun>)
    expect(runOfNow(all, get({ 'S-v1': null, 'M-v1': placed }))).toBe(placed)
    expect(staleOf(placed, [side('S'), side('M')])).toEqual([{ why: 'placed', now: side('S') }])
  })
  it('is not "nobody has looked" while it is still being read', () => { expect(runOfNow(all, get({ 'S-v1': null }))).toBeUndefined() })
  it('is seen going on from each of them', () => {
    const j = (state: Job['state']): Job => ({ state, step: 'read', pct: 0 })
    expect(jobOfNow(all, (id) => (id === 'M-v1' ? j('working') : j('failed')))).toBe('M-v1')
    expect(jobOfNow(all, () => undefined)).toBe('S-v1')
  })
})
