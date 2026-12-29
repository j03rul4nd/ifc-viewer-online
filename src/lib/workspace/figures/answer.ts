// The question, answered. One pass over the facts: each one goes to the point it
// is of, and the figure of a point is the length (or the sum) of what is in it.
// Of what is there for a time only the changes are kept, what came in and what
// went out: the list of a point is the changes up to it, and so is its figure.

import { median } from '../round/going'
import { daysOf, stepsOf, stretchOf, dayNumber } from './steps'
import { ENOUGH, isTime, type Answer, type Ask, type Dim, type Fact, type FactSet, type Gap, type Movement, type Series, type Step, type Why } from './types'

export interface Told {
  today: string
  /** The order of the kinds of one sort, and never by how many when they are people or companies (docs/FIGURES.md). */
  order?: (dim: Dim, keys: readonly string[]) => string[]
}
/** With more of them, the last ones go together. People and companies never do. */
export const MOST = 6
/** Kinds that are put by how many they have. Nobody is behind these. */
const BY_SIZE: ReadonlySet<Dim> = new Set<Dim>(['label', 'kind'])
const APART: ReadonlySet<Dim> = new Set<Dim>(['person', 'company', 'project'])

export const partsIn = (f: Pick<Fact, 'of'>, d: Dim): readonly string[] => { const v = f.of[d]; return v === undefined ? [''] : typeof v === 'string' ? [v] : v.length ? v : [''] }
const passes = (of: Fact['of'], ask: Ask, but?: Dim): boolean => { for (const [d, l] of Object.entries(ask.where) as Array<[Dim, readonly string[]]>) if (l && d !== but && !partsIn({ of }, d).some((x) => l.includes(x))) return false; return true }
const round = (n: number): number => Math.round(n * 1e6) / 1e6

function valueOf(how: FactSet['how'], l: readonly Fact[]): { value: number | null; gap?: Gap } {
  if (how === 'sum') return { value: round(l.reduce((n, f) => n + f.value, 0)) }
  if (how === 'half') return l.length < ENOUGH ? { value: null, gap: l.length ? 'few' : 'none' } : { value: median(l.map((f) => f.value)) }
  if (how === 'share') return l.length ? { value: l.filter((f) => f.yes).length / l.length } : { value: null, gap: 'none' }
  if (how === 'one') return l.length ? { value: l[l.length - 1].value } : { value: null, gap: 'none' }
  return { value: l.length }
}

/** One series of what is there for a time. */
function standing(key: string, facts: readonly Fact[], steps: readonly Step[], enter: (f: Fact) => number, leave: (f: Fact) => number): Series {
  const into: Fact[][] = steps.map(() => []), out: Fact[][] = steps.map(() => []), passed: Fact[][] = steps.map(() => [])
  for (const f of facts) {
    const a = Math.max(0, enter(f)), b = leave(f)
    if (a >= steps.length || b < 0) continue
    // In the first one it is not known what came and went before: that is not said.
    if (b <= a) { if (enter(f) >= 0 && b === a) passed[a].push(f); continue }
    into[a].push(f); if (b < steps.length) out[b].push(f)
  }
  let n = 0
  return { key, into, out, passed, gaps: {}, values: steps.map((_, i) => (n += into[i].length - out[i].length)) }
}
function happened(key: string, how: FactSet['how'], facts: readonly Fact[], steps: readonly Step[], at: (f: Fact) => number): Series {
  const into: Fact[][] = steps.map(() => []), gaps: Series['gaps'] = {}
  for (const f of facts) { const i = at(f); if (i >= 0 && i < steps.length) into[i].push(f) }
  const values = into.map((l, i) => { const v = valueOf(how, l); if (v.gap) gaps[i] = v.gap; return v.value })
  return { key, into, gaps, values }
}

/** The things of a point: what its figure counts. */
export function thingsAt(s: Series, i: number): readonly Fact[] {
  if (!s.out) return s.into[i] ?? []
  const l = new Set<Fact>()
  for (let k = 0; k <= i && k < s.into.length; k++) { for (const f of s.out[k]) l.delete(f); for (const f of s.into[k]) l.add(f) }
  return [...l]
}
/** What moved it from the point before. Null: there is no point before, or nobody can tell. */
export function movedAt(a: Answer, s: Series, i: number, set?: Pick<FactSet, 'moved'>): Movement | null {
  if (i < 1 || a.steps[i]?.cut || s.values[i] === null || s.values[i - 1] === null) return null
  if (s.out) return { in: s.into[i], out: s.out[i], passed: s.passed?.[i] ?? [] }
  const m = a.ask.by === 'version' && a.how === 'count' ? set?.moved?.[a.steps[i].key] : undefined
  if (!m || m.from !== a.steps[i - 1].key) return null
  // One line can speak for more of them than before. What does not add up is not said.
  return m.unsure.length || s.values[i]! - s.values[i - 1]! === m.in.length - m.out.length ? { in: m.in, out: m.out, passed: [], unsure: m.unsure } : null
}
/** How many things a point has, without making its list again. */
export const sizeAt = (s: Series, i: number): number => (s.out ? s.values[i] ?? 0 : s.into[i]?.length ?? 0)

function seriesOf(ask: Ask, set: FactSet, key: string, facts: readonly Fact[], steps: readonly Step[], since: string): Series {
  if (ask.by === 'all') return happened(key, set.how === 'there' ? 'count' : set.how, facts.filter((f) => set.how !== 'there' || f.until === undefined), steps, () => 0)
  if (ask.by === 'version') {
    const from = steps.map((s) => Date.parse(s.mark!.at)), days = steps.map((s) => s.from), index = new Map(steps.map((s, i) => [s.key, i]))
    // An instant tells the versions apart. What only has a day is of the version there was that day.
    const at = (ms: number | undefined, day: string): number => { let i = 0; while (i + 1 < steps.length && (ms !== undefined ? ms >= from[i + 1] : day >= days[i + 1])) i++; return i }
    const s = set.how === 'there' ? standing(key, facts, steps, (f) => at(f.ms, f.day), (f) => (f.until === undefined ? Infinity : at(f.msUntil, f.until)))
      : happened(key, set.how, facts, steps, (f) => (f.version !== undefined ? index.get(f.version) ?? -1 : at(f.ms, f.day)))
    steps.forEach((x, i) => { const why = set.unknown?.[x.key]; if (why) { s.values[i] = null; s.gaps[i] = why } })
    return s
  }
  if (!isTime(ask.by)) return happened(key, set.how, [], steps, () => 0)
  const by = ask.by, index = new Map(steps.map((s, i) => [s.key, i])), first = steps[0]?.from ?? '', last = steps[steps.length - 1]?.to ?? ''
  /** −1: before all of it. */
  const at = (day: string): number => (day < first ? -1 : day > last ? steps.length : index.get(stretchOf(day, by))!)
  const s = set.how === 'there' ? standing(key, facts, steps, (f) => at(f.day), (f) => (f.until === undefined ? Infinity : at(f.until)))
    : happened(key, set.how, facts, steps, (f) => at(f.day))
  if (since) steps.forEach((x, i) => { if (x.to < since) { s.values[i] = null; s.gaps[i] = 'before' } })
  return s
}

const EVERY = ''
export function answer(ask: Ask, set: FactSet, told: Told): Answer {
  const mine = set.facts.filter((f) => passes(f.of, ask)), left: Answer['left'] = {}
  for (const x of set.left ?? []) if (passes(x.of, ask)) (left[x.why] ??= []).push(x.key)
  const kinds = ask.by !== 'version' && ask.by !== 'all' && !isTime(ask.by), withDay = kinds && set.how === 'there' ? mine : mine.filter((f) => f.day || f.version !== undefined)
  const lost = mine.length === withDay.length ? [] : mine.filter((f) => !f.day && f.version === undefined); if (lost.length && ask.by !== 'all') left['no-day' satisfies Why] = [...(left['no-day'] ?? []), ...lost.map((f) => f.key)]
  const projects = ask.where.project, sinceOf = (l: readonly string[] | undefined): string => Object.entries(set.since ?? {}).filter(([k]) => !l || l.includes(k)).map(([, d]) => d).sort()[0] ?? ''
  // Something that came from outside can be older than its project here.
  const first = [sinceOf(projects), withDay.reduce((m, f) => (f.day && (!m || f.day < m) ? f.day : m), '')].filter(Boolean).sort()[0] ?? ''
  const days = daysOf(ask.span, first, told.today), within = (f: Fact): boolean => ask.span === 'all' || set.how === 'there' || (f.day >= days.from && f.day <= days.to)

  let steps: Step[], facts = withDay
  if (isTime(ask.by)) steps = mine.length || first ? stepsOf(days, ask.by, told.today, typeof ask.span === 'object' && 'from' in ask.span) : []
  else if (ask.by === 'version') {
    const l = (set.marks ?? []).filter((m) => passes({ stream: m.stream, project: m.stream.split('/')[0] }, { ...ask, where: { stream: ask.where.stream, project: projects } }))
    steps = l.map((m, i) => ({ key: m.id, from: dayIn(m.at), to: l[i + 1] ? dayIn(l[i + 1].at) : told.today, mark: m, ...(set.byRules && i > 0 && l[i - 1].rules !== m.rules ? { cut: true as const } : {}), ...(i === l.length - 1 && !set.byRules && set.facts.every((f) => f.version === undefined) ? { going: true as const } : {}) }))
  } else if (ask.by === 'all') { facts = facts.filter(within); steps = facts.length ? [{ key: '', from: days.from, to: days.to }] : [] }
  else {
    const dim = ask.by; facts = facts.filter((f) => within(f) && (set.how !== 'there' || f.until === undefined))
    const by = new Map<string, Fact[]>()
    for (const f of facts) for (const k of partsIn(f, dim)) { if (ask.where[dim] && !ask.where[dim]!.includes(k)) continue; const l = by.get(k); if (l) l.push(f); else by.set(k, [f]) }
    steps = inOrder(dim, by, told).map((key) => ({ key, from: '', to: '' }))
    const one = (key: string, keep: (f: Fact) => boolean): Series => { const gaps: Series['gaps'] = {}, into = steps.map((s) => by.get(s.key)!.filter(keep)); return { key, into, gaps, values: into.map((l, i) => { const v = valueOf(set.how, l); if (v.gap) gaps[i] = v.gap; return v.value }) } }
    const all = one(EVERY, () => true), series = ask.split ? groups(ask, facts, told).map(([k]) => one(k, (f) => partsIn(f, ask.split!).includes(k))) : [all]
    return { ask, how: set.how, unit: set.unit, steps, series, all, left }
  }
  if (!steps.length) return { ask, how: set.how, unit: set.unit, steps: [], series: [], all: { key: '', values: [], gaps: {}, into: [] }, left }
  const since = first, whole = seriesOf(ask, set, EVERY, facts, steps, since)
  if (!ask.split) return { ask, how: set.how, unit: set.unit, steps, series: [whole], all: whole, left }
  const dim = ask.split, by = groups(ask, facts, told), keep = keepOf(dim, by), rest = by.filter(([k]) => !keep.has(k))
  const mineSince = (k: string): string => (dim === 'project' ? [sinceOf([k]) || since, by.find(([x]) => x === k)![1].reduce((m, f) => (f.day && f.day < m ? f.day : m), '9')].sort()[0] : since)
  // What never had anything in what is looked at is not a line at nought.
  const series = by.filter(([k]) => keep.has(k)).map(([k, l]) => seriesOf(ask, set, k, l, steps, mineSince(k))).filter((s) => s.values.some((v) => v) || s.into.some((l) => l.length))
  if (rest.length) series.push({ ...seriesOf(ask, set, '\u0000', [...new Set(rest.flatMap(([, l]) => l))], steps, since), others: rest.map(([k]) => k) })
  return { ask, how: set.how, unit: set.unit, steps, series, all: whole, left, ...(facts.some((f) => partsIn(f, dim).length > 1) ? { over: true as const } : {}) }
}
/** Its key when it is "the others together". */
export const OTHERS = '\u0000'
const dayIn = (iso: string): string => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function groups(ask: Ask, facts: readonly Fact[], told: Told): Array<[string, Fact[]]> {
  const by = new Map<string, Fact[]>(), dim = ask.split!
  for (const f of facts) for (const k of partsIn(f, dim)) { if (ask.where[dim] && !ask.where[dim]!.includes(k)) continue; const l = by.get(k); if (l) l.push(f); else by.set(k, [f]) }
  return inOrder(dim, by, told).map((k) => [k, by.get(k)!])
}
function inOrder(dim: Dim, by: ReadonlyMap<string, readonly Fact[]>, told: Told): string[] {
  const keys = told.order?.(dim, [...by.keys()]) ?? [...by.keys()].sort((a, b) => Number(!a) - Number(!b) || (a < b ? -1 : 1))
  // What is of none, at the end.
  return BY_SIZE.has(dim) ? keys.map((k, i) => ({ k, i, n: by.get(k)!.length })).sort((a, b) => Number(!a.k) - Number(!b.k) || b.n - a.n || a.i - b.i).map((x) => x.k) : keys
}
function keepOf(dim: Dim, by: ReadonlyArray<readonly [string, readonly Fact[]]>): ReadonlySet<string> {
  if (by.length <= MOST || APART.has(dim)) return new Set(by.map(([k]) => k))
  return new Set([...by].sort((a, b) => b[1].length - a[1].length).slice(0, MOST - 1).map(([k]) => k))
}
export { dayNumber }
