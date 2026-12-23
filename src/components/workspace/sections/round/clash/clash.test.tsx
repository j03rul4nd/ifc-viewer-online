import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { ClashCause, ClashElement, ClashRun, ClashSide } from '../../../../../lib/workspace/round-clash/types'
import { newIssue, patchIssue, readIssue, toTopic, type Issue } from '../../../../../lib/workspace/issues/model'
import { followUp } from '../../../../../lib/workspace/issues/follow-up'
import { proposeIssues } from '../../../../../lib/workspace/round/issues'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { LANGS } from '../../projects/strings'
import { CLASH_TAB, listText } from './strings'
import { createClashes, type ClashEngine } from './session'
import { canCreate, elementsOf, issuesOf, leftOut, originOf, staleOf, verdictOf } from './view'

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

describe('the issue of a cause', () => {
  it('is found again by its clashes when the cause has changed', () => {
    const r = run(), i = about(r, 0)
    expect(i.elements.map((e) => e.g)).toEqual(['a', 'x', 'y'])
    expect([...issuesOf(r, [i])]).toEqual([['c1', i]])
    // The next version: the sides in another order, one of the two clashes solved, another id.
    const next = run({ sides: [side('M'), side('S', 'v2')], clashes: [{ a: el(0, 'y'), b: el(1, 'a'), kind: 'hard', at: [0, 0, 0] }], causes: [cause('other', [0])] })
    expect(issuesOf(next, [i]).get('other')?.n).toBe(12)
    expect(issuesOf({ ...r, projectId: 'q' }, [i]).size).toBe(0)
    // One that was there among many new ones is not that issue.
    const many = run({ clashes: pairs([['a', 'x'], ['k', 'l'], ['m', 'n']]), causes: [cause('big', [0, 1, 2])] })
    expect(issuesOf(many, [i]).size).toBe(0)
  })
  it('a closed one lets another be made, and an open one goes first', () => {
    const r = run(), closed = about(r, 0, { status: 'closed', n: 20 }), open = about(r, 0, { n: 3 })
    expect(issuesOf(r, [closed, open]).get('c1')?.n).toBe(3)
    expect([canCreate(undefined), canCreate(closed), canCreate(open), canCreate({ ...open, status: 'resolved' })]).toEqual([true, true, false, false])
  })
  it('survives being stored, and a damaged one loses only that', () => {
    const i = about(run(), 0)
    expect(readIssue(JSON.parse(JSON.stringify(i)))).toEqual(i)
    expect(readIssue({ ...i, clash: { cause: 4 } })).not.toHaveProperty('clash')
    expect(toTopic(i).topicType).toBe('Clash')
  })
  it('no delivery closes it, opens it again or asks about it: a clash is not a rule', () => {
    const d = (label: string): Delivery => ({ id: `S-${label}`, label, at: '', fileName: 'S.ifc', size: 1, sha256: label, score: 100, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'k', stream: 'S' }) as unknown as Delivery
    const p = { id: 'p', name: 'P', deliveries: [d('v1'), d('v2')], onDelivery: { sync: true, open: 'all', assignee: '', days: null } } as unknown as Project
    const open = about(run(), 0), resolved = patchIssue(about(run(), 1), { status: 'resolved' }, 'me')
    // The version finds no problems at all: every issue made from a rule would be closed.
    const r = followUp([open, resolved], p, p.deliveries[1], [], { next: () => 1, title: (x) => x, author: 'me' })
    expect(r.issues).toEqual([open, resolved])
    expect(r.done).toEqual({ opened: 0, resolved: 0, reopened: 0, grown: 0 })
    // The round, with everything fixed: it speaks of the one made from a rule and never of the clash.
    const verdict = { blind: () => null, count: () => 0, isProperty: () => false, element: (_: string, g: string) => ({ state: 'fixed' as const, ids: [g] }), key: () => 'fixed' as const, follow: (g: string) => g, isGone: () => false, isHere: () => true }
    const rule = newIssue({ title: 'r', projectId: 'p', elements: [{ g: 'a' }], origin: { deliveryId: 'S-v1', label: 'v1', rule: 'R1', checkKey: 'k', stream: 'S' } }, 5, 'me')!
    expect(proposeIssues({ project: p, delivery: p.deliveries[1], issues: [open, resolved, rule], verdict, renamed: {} }).proposals.map((x) => x.n)).toEqual([5])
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
