// @vitest-environment node
// The 40 answers written by hand, against what the code says; and for every point
// of every one of them, that its figure is the length or the sum of its list.
import { describe, expect, it, beforeAll } from 'vitest'
import { goingOf, median } from '../round/going'
import { partsOf } from '../hours/count'
import { entriesOf } from '../work/work-all'
import { noExtras } from '../work/extra'
import type { Round, RoundItem } from '../round/types'
import { answer, movedAt, partsIn, sizeAt, thingsAt } from './answer'
import { askOf, textOf } from './ask'
import { hourFacts } from './from/hours'
import { issueFacts } from './from/issues'
import type { Moved } from './from/moves'
import { taskFacts } from './from/tasks'
import { versionFacts, type OfVersion } from './from/versions'
import { BOOKED, FIRMS, ISSUES, PROBLEMS, PROJECTS, TASKS, TODAY, ZONE } from './job.fixture'
import { order } from './order'
import { CORRECTED, MOVED, TRUTH } from './truth.fixture'
import type { Answer, Ask, FactSet } from './types'

const items = (d: string, was: readonly string[]): RoundItem[] => [
  ...PROBLEMS[d].map((id) => ({ id, state: was.includes(id) ? 'same' : 'new', rule: 'r', severity: 'error', el: null, m: id })), ...was.filter((id) => !PROBLEMS[d].includes(id)).map((id) => ({ id, state: 'fixed', rule: 'r', severity: 'error', el: null, m: id }))] as RoundItem[]
const ROUNDS = new Map(Object.keys(PROBLEMS).map((d) => { const prev = { a2: 'a1', s2: 's1' }[d]; return [d, { items: items(d, prev ? PROBLEMS[prev] : []), fromId: prev ?? null, model: {} } as unknown as Round] }))
const entries = entriesOf({ issues: ISSUES, work: TASKS, projects: PROJECTS, extras: noExtras(), me: '' }), parts = partsOf(BOOKED, new Map(entries.map((e) => [e.key, e])))
const setOf = (a: Ask): FactSet => (a.of === 'issues' ? issueFacts(a.what as Moved, ISSUES, PROJECTS, TODAY, FIRMS) : a.of === 'tasks' ? taskFacts(a.what as Moved, entries, PROJECTS, TODAY, '', FIRMS) : a.of === 'hours' ? hourFacts(parts, PROJECTS, FIRMS) : versionFacts(a.what as OfVersion, PROJECTS, ROUNDS))
const TOLD = { today: TODAY, order: order({ project: (id) => PROJECTS.find((p) => p.id === id)?.name ?? '', names: 'es' }) }
const ask = (t: string): Answer => { const a = askOf(t); if (!a) throw new Error(t); return answer(a, setOf(a), TOLD) }
/** Of a key, the number or name that the truth calls it by. */
const short = (k: string): string => { const i = ISSUES.find((x) => `i-${x.guid}` === k), t = TASKS.find((x) => `t-${x.created}` === k); return i ? `${i.n}` : t ? `${t.n}` : k }
const names = (l: ReadonlyArray<{ key: string }>): string => l.map((f) => short(f.key)).sort((a, b) => Number(a) - Number(b) || (a < b ? -1 : a > b ? 1 : 0)).join('|')

beforeAll(() => { process.env.TZ = ZONE; expect(new Date('2026-03-29T22:30:00Z').getHours()).toBe(0) })
describe('the invented job', () => {
  for (const x of TRUTH) it(x.q, () => {
    const a = ask(x.ask), s = a.all
    expect(s.values.map((v) => (v === null ? v : Math.round(v * 1e9) / 1e9))).toEqual(x.is.map((v) => (v === null ? v : Math.round(v * 1e9) / 1e9)))
    if (x.things) expect(a.steps.map((_, i) => names(thingsAt(s, i)))).toEqual(x.things)
    if (x.parts) expect(Object.fromEntries(a.series.map((p) => [p.key, p.values]))).toEqual(x.parts)
    if (x.left) expect(Object.fromEntries(Object.entries(a.left).map(([k, l]) => [k, l!.length]))).toEqual(x.left)
    if (x.so) expect(a.steps.map((p) => !!p.going)).toEqual(a.steps.map((_, i) => i === a.steps.length - 1))
  })
  it('of every point of every one, the figure is the length or the sum of its list', () => {
    let points = 0
    for (const x of TRUTH) { const a = ask(x.ask); for (const s of [...a.series, a.all]) s.values.forEach((v, i) => {
      const l = thingsAt(s, i); if (v === null) return; points++
      const own = a.how === 'sum' ? l.reduce((n, f) => n + f.value, 0) : a.how === 'half' ? median(l.map((f) => f.value)) : a.how === 'share' ? l.filter((f) => f.yes).length / l.length : a.how === 'one' ? l[0].value : l.length
      expect([x.q, i, own]).toEqual([x.q, i, v]); expect(sizeAt(s, i)).toBe(l.length)
      if (a.ask.split) expect(l.every((f) => !s.key || partsIn(f, a.ask.split!).includes(s.key))).toBe(true)
    }) }
    expect(points).toBeGreaterThan(200)
  })
  it('the order of the people is the one of their names, and nobody is at the end', () => { expect(ask('issues.open.person').steps.map((s) => s.key)).toEqual(['ana', 'berta', 'luis', '']); expect(ask('hours.booked.month.person').series.map((s) => s.key)).toEqual(['ana', 'berta', 'luis']); expect(ask('hours.booked.company').steps.map((s) => s.key)).toEqual(['', 'estructuras sol']) })
  it('other rules in the middle cut the line, and it is a new start: nothing is said to have moved it', () => { const a = ask('versions.score.version?project=h&stream=h/'); expect(a.steps.map((s) => !!s.cut)).toEqual([false, false, true, false]); expect(movedAt(a, a.all, 2)).toBeNull() })
  it('a gap says why', () => {
    expect(ask('versions.problems.version?project=h&stream=h/').all.gaps).toEqual({ 2: 'not-here' }); expect(ask('issues.took.project?project=h').all.gaps).toEqual({ 0: 'few' }); expect(ask('issues.open.week?project=s&from=2026-03-02').all.gaps).toEqual({ 0: 'before', 1: 'before', 2: 'before' })
  })
  for (const m of MOVED) it(`what moved ${m.ask}, ${m.at}`, () => { const a = ask(m.ask), is = movedAt(a, a.all, m.at, setOf(a.ask))!; expect([names(is.in), names(is.out), names(is.passed)]).toEqual([m.in, m.out, m.passed]) })
  it('what moved each point is the difference with the one before', () => { for (const x of TRUTH) { const a = ask(x.ask); for (const s of a.series) s.values.forEach((v, i) => { const mv = movedAt(a, s, i, setOf(a.ask)); if (mv && v !== null) expect(s.values[i - 1]! + mv.in.length - mv.out.length).toBe(v) }) } })
  it('hours taken back with a negative line', () => { const facts = [['2026-03-03', 8], ['2026-03-05', -2], ['2026-03-10', -3]].map(([day, value], k) => ({ key: `${k}`, day: day as string, value: value as number, of: {} })); expect(answer(askOf('hours.booked.week?to=2026-03-15&from=2026-03-02')!, { how: 'sum', unit: 'hours', facts }, TOLD).all.values).toEqual(CORRECTED) })
  it('a question goes to text and back', () => { for (const x of TRUTH) { const a = askOf(x.ask)!; expect(askOf(textOf(a))).toEqual(a) } expect(askOf('money.open.week')).toBeNull(); expect(askOf('issues.open.version')!.by).toBe('day') })
})
describe('"How it goes" and this say the same', () => {
  it('open, opened and finished in each version', () => {
    for (const p of PROJECTS) for (const g of goingOf(p, ISSUES)) {
      if (typeof g.of === 'string') continue
      const one = (what: string): Array<number | null> => ask(`issues.${what}.version?${new URLSearchParams([['project', p.id], ['stream', `${p.id}/${(g.of as { stream: string }).stream}`]])}`).all.values
      expect([one('open'), one('opened'), one('closed')]).toEqual([g.turns.map((t) => t.open), g.turns.map((t) => t.opened), g.turns.map((t) => t.closed)])
    }
  })
})
