// ─── The story of one element ────────────────────────────────────────────────
// Since when is this wall like that, and who decided it? Pure: the rounds of its
// chain, the issues, the decisions and the searches for clashes → one list with
// dates. It starts in the version where somebody pressed the element and walks
// both ways, with the id it had in each one.
//
// "No change" is only written when that round compared this element and can say
// so. Where it cannot (no round, ids made again, a list that was cut) there is a
// gap with its reason: a story that says "it did not change" when nobody looked
// is the worst thing this file could do.

import { byTime, liveOf } from '../decide/line'
import type { ClashState, ClashTrend, Decision } from '../decide/types'
import { originStream, type Issue } from '../issues/model'
import { isOption, officialOf, officialStreams } from '../projects/lines'
import { inStream, previous, type Delivery, type Project } from '../projects/model'
import type { ClashElement, ClashRun, RoundClash } from '../round-clash/types'
import { idsIn, streamsOf } from '../round-clash/pairs'
import { isStale } from './stale'
import type { CompareFailure, Round, RoundChange, RoundElement, RoundItem, UnknownWhy } from './types'

export type GapWhy =
  /** Nobody compared this version with the one before. */
  | 'no-round'
  /** It is being compared right now. */
  | 'making'
  /** It was compared with a version that is not the one before any more. */
  | 'stale'
  | Exclude<CompareFailure, null | 'first'>
  /** The round has more changes than the ones it keeps, and this element is not among them. */
  | 'not-listed'
  /** After a gap: nothing says that it was still there. */
  | 'lost'
  | UnknownWhy
/** What a person can do about a gap; absent = nothing. */
export type Fill = 'compare' | 'file-this' | 'file-before'

interface Base { at: string; /** Of the version it speaks of. */ label: string; /** Null: that version was taken away. */ deliveryId: string | null }
export type StoryStep = Base & (
  | { kind: 'appeared'; /** It was already in the first version there is. */ first?: true; /** It had been deleted before. */ back?: true }
  | { kind: 'changed'; change: RoundChange; from: string }
  | { kind: 'removed'; from: string }
  | { kind: 'failed'; item: RoundItem; /** Already in the first version: nobody knows since when. */ first?: true }
  | { kind: 'fixed'; item: RoundItem }
  | { kind: 'issue'; issue: Issue; /** It does not say of which discipline it is, and this id is, or may be, in another one too. */ unsure?: true }
  | { kind: 'decided'; decision: Decision; /** Somebody took it back later. */ undone?: true; /** Of a line that takes one back. */ of?: Decision }
  | { kind: 'clash'; state: Exclude<ClashState, 'same'> | 'found'; with: Array<ClashElement & { depth?: number }> }
  /** `soft`: the round left something without comparing, so it is "no change was seen". */
  | { kind: 'quiet'; from: string; soft?: true }
  | { kind: 'gap'; why: GapWhy; from: string; fill?: Fill; /** Only about this rule: whether it still fails. */ rule?: string }
)
export type StepKind = StoryStep['kind']

/** `twice`: the id is on several elements of that version, and nobody can say of which one this would be. */
export type Story = { twice: { label: string } } | { twice?: undefined; /** Its ids, one per version it was seen in. */ ids: ReadonlyMap<string, string>; el: RoundElement | null; /** The oldest first. */ steps: StoryStep[] }

/** What the models say where a round is not enough (./story-read). */
export interface ModelFacts {
  /** By version: how many elements have an id. */
  times?: ReadonlyMap<string, (g: string) => number>
  /** By version: an id of the version before → in this one, and back; null when nobody can say. */
  ways?: ReadonlyMap<string, { now(g: string): string | null; was(g: string): string | null }>
}

export interface StoryInput extends ModelFacts {
  project: Project; stream: string; g: string
  /** The version it was pressed in. */
  at: string
  /** Nobody has seen it in that version (it comes from an issue): only what is known says that it is there. */
  unseen?: true
  rounds: ReadonlyMap<string, Round>
  /** Being compared right now. */
  making?: ReadonlySet<string>
  issues: readonly Issue[]
  /** The whole log of the project, with what was taken back. */
  decisions: readonly Decision[]
  runs: ReadonlyArray<{ run: ClashRun; trend: ClashTrend | null; before: ClashRun | null }>
}

/** The versions of a chain, the oldest first; the ones an option was made from go before it. */
export function chainOf(p: Project, stream: string): Delivery[] {
  const own = inStream(p, stream), out = [...own]
  for (let d = own[0] && isOption(stream) ? previous(p, own[0].id) : undefined; d && !out.includes(d); d = previous(p, d.id)) out.unshift(d)
  return out
}

const kept = (r: Round): boolean => Object.entries(r.model.byKind).reduce((n, [k, v]) => n + (k === 'unchanged' ? 0 : v ?? 0), 0) <= r.model.changes.length
/** An element that this round does not name: does that say anything? Not with ids made again, elements not recognised, a list that was cut, or an element that became two. */
export const speaksForAll = (r: Round): boolean => !r.model.failure && !r.model.guidRegenerated && !r.model.notCompared.notRecognised && kept(r) && !r.model.changes.some((c) => c.match.method === 'split' || c.match.method === 'merge')
/** Several elements with one id, or some without any, in one of its two versions. */
export const hasNameless = (r: Round): boolean => r.model.notCompared.noIdentity > 0
const isSoft = (r: Round): boolean => { const n = r.model.notCompared; return n.noIdentity + n.unreadable + n.noGeometry + n.meshOnly > 0 || !!n.notRecognised || !!r.cut }

const before = (e: RoundElement): string => e.was ?? e.g
const DUPLICATE = 'RULE_DUPLICATE_GUID'

/** Where the element is: `here` null = nobody knows. */
interface Place { g: string; here: boolean | null }
interface Crossed { to: Place; change?: RoundChange; gap?: GapWhy; quiet?: true; /** Known now of the side it came from. */ from?: boolean }

/** From one version to the next one, or to the one before. */
function cross(r: Round, cur: Place, way: 'on' | 'back', facts: { near?: (g: string) => number; far?: (g: string) => number; via?: (g: string) => string | null }): Crossed {
  const near = (c: RoundChange): string | null => (way === 'on' ? (c.kind === 'added' ? null : before(c.el)) : c.kind === 'removed' ? null : c.el.g)
  const far = (c: RoundChange): string | null => (way === 'on' ? (c.kind === 'removed' ? null : c.el.g) : c.kind === 'added' ? null : before(c.el))
  // The names of a repeated id say nothing of this one.
  if ((facts.near?.(cur.g) ?? 0) > 1 || (facts.far?.(cur.g) ?? 0) > 1) return { to: { g: cur.g, here: null }, gap: 'repeated-id' }
  const c = r.model.changes.find((x) => near(x) === cur.g)
  if (c) { const g = far(c); return g === null ? { to: { g: cur.g, here: false }, change: c, from: true } : { to: { g, here: true }, change: c, from: true } }
  // It was not here, and it is on the other side: deleted, or come back.
  const born = r.model.changes.find((x) => near(x) === null && far(x) === cur.g)
  if (born) return { to: { g: cur.g, here: true }, change: born, from: false }
  // An item of the list proves that it is there, and which id it had.
  const i = r.items.find((x) => x.el && !x.old && (way === 'on' ? before(x.el) === cur.g && x.state !== 'new' : x.el.g === cur.g && (x.state === 'same' || x.state === 'new'))), here = cur.here ?? (i && i.state !== 'gone' ? true : facts.near ? facts.near(cur.g) > 0 : null)
  const there = facts.far ? facts.far(cur.g) > 0 : null
  if (here === false) return there && !speaksForAll(r) ? { to: { g: cur.g, here: true }, gap: 'not-recognised' } : { to: { g: cur.g, here: there ?? (speaksForAll(r) ? false : null) } }
  if (here === null) return there ? { to: { g: cur.g, here: true }, gap: 'lost' } : { to: { g: cur.g, here: null }, gap: 'lost' }
  if (i?.state === 'gone' && way === 'on') return { to: { g: cur.g, here: false }, change: { kind: 'removed', kinds: ['removed'], el: i.el!, match: { method: 'guid', confidence: 1 }, summary: { key: '', params: {} } }, from: true }
  if (speaksForAll(r)) return { to: { g: cur.g, here: true }, quiet: true, from: true }
  const listed = kept(r)
  if (there) return listed ? { to: { g: cur.g, here: true }, quiet: true, from: true } : { to: { g: cur.g, here: true }, gap: 'not-listed', from: true }
  const g = facts.via?.(cur.g) ?? (i?.el && i.el.was ? (way === 'on' ? i.el.g : i.el.was) : null)
  if (g) return listed ? { to: { g, here: true }, quiet: true, from: true } : { to: { g, here: true }, gap: 'not-listed', from: true }
  return { to: { g: cur.g, here: null }, gap: listed || r.model.guidRegenerated ? 'not-recognised' : 'not-listed', from: true }
}

const fillOf = (why: GapWhy, r: Round | undefined): Fill | undefined => (why === 'no-round' || why === 'stale' || why === 'skipped' ? 'compare' : why === 'no-file' ? (r?.model.detail === 'this' ? 'file-this' : 'file-before') : undefined)
const sameTrade = (a: string, b: string): boolean => officialOf(a) === officialOf(b)

export function storyOf(o: StoryInput): Story {
  const { project: p, rounds } = o, chain = chainOf(p, o.stream), start = chain.findIndex((d) => d.id === o.at)
  if (start < 0) return { ids: new Map(), el: null, steps: [] }
  const roundOf = (i: number): Round | undefined => rounds.get(chain[i].id)
  const twiceAt = (i: number, g: string): boolean => (o.times?.get(chain[i].id)?.(g) ?? 0) > 1 || !!roundOf(i)?.items.some((x) => x.el?.g === g && (x.why === 'repeated-id' || (x.rule === DUPLICATE && (x.state === 'new' || x.state === 'same'))))
  if (twiceAt(start, o.g)) return { twice: { label: chain[start].label } }

  /** Why nothing can be read from the round of a version. */
  const closed = (i: number): GapWhy | null => {
    const r = roundOf(i)
    if (o.making?.has(chain[i].id)) return 'making'
    if (!r) return 'no-round'
    if (isStale(p, r)) return 'stale'
    return r.model.failure === 'first' ? 'no-round' : r.model.failure
  }
  const steps: StoryStep[] = [], places: Place[] = []
  const base = (i: number): Base => ({ at: chain[i].at, label: chain[i].label, deliveryId: chain[i].id })
  const from = (i: number): string => chain[i - 1].label
  const seen = (i: number, d: 'on' | 'back', cur: Place): Place => {
    const why = closed(i), far = d === 'on' ? i : i - 1, near = d === 'on' ? i - 1 : i
    const times = (k: number): ((g: string) => number) | undefined => o.times?.get(chain[k].id)
    if (why) {
      if (cur.here !== false || !times(far) || times(far)!(cur.g)) steps.push({ ...base(i), kind: 'gap', why, from: from(i), ...((f) => (f ? { fill: f } : {}))(fillOf(why, roundOf(i))) })
      const n = times(far)?.(cur.g)
      return { g: cur.g, here: n === undefined ? null : n > 0 }
    }
    const r = roundOf(i)!, w = o.ways?.get(chain[i].id), x = cross(r, cur, d, { near: times(near), far: times(far), via: w && (d === 'on' ? w.now : w.was) }), { change, gap } = x
    if (change) {
      if (change.kind === 'removed') steps.push({ ...base(i), kind: 'removed', from: from(i) })
      else if (change.kind === 'added') steps.push({ ...base(i), kind: 'appeared' })
      else steps.push({ ...base(i), kind: 'changed', change, from: from(i) })
    } else if (gap) steps.push({ ...base(i), kind: 'gap', why: gap, from: from(i) })
    else if (x.quiet) steps.push({ ...base(i), kind: 'quiet', from: from(i), ...(isSoft(r) ? { soft: true as const } : {}) })
    if (cur.here === null && x.from !== undefined) cur.here = x.from
    return x.to
  }

  // It may have been pressed among the deleted ones: then it was in the version before, and not in this one.
  const r0 = roundOf(start), dead = !!r0 && !closed(start) && (r0.model.changes.some((c) => c.kind === 'removed' && c.el.g === o.g) || r0.items.some((x) => x.state === 'gone' && x.el?.g === o.g))
  const named = (): boolean => !!r0 && !closed(start) && (r0.model.changes.some((c) => c.kind !== 'removed' && c.el.g === o.g) || r0.items.some((x) => x.el?.g === o.g && (x.state === 'new' || x.state === 'same'))), n0 = o.times?.get(chain[start].id)?.(o.g)
  places[start] = { g: o.g, here: dead ? false : !o.unseen || named() ? true : n0 === undefined ? null : n0 > 0 }
  for (let i = start; i > 0; i--) places[i - 1] = seen(i, 'back', places[i])
  for (let i = start + 1; i < chain.length; i++) places[i] = seen(i, 'on', places[i - 1])
  if (places[0].here) steps.push({ ...base(0), kind: 'appeared', first: true })

  // ── What it failed ──
  let el: RoundElement | null = null
  const see = (e: RoundElement | null | undefined): void => { if (e && (e.n || !el)) el = { ...e, ...(el?.storey && !e.storey ? { storey: el.storey } : {}) } }
  for (let i = 0; i < chain.length; i++) {
    const r = roundOf(i), now = places[i], was = i ? places[i - 1] : null
    if (!r || o.making?.has(chain[i].id) || isStale(p, r)) continue
    const mine = (x: RoundItem): boolean => !!x.el?.g && ((now.here !== false && x.el.g === now.g) || (was?.here === true && before(x.el) === was.g && (x.state === 'fixed' || !!x.old)))
    for (const c of r.model.changes) if (c.el.g === now.g && now.here !== false) see(c.el)
    for (const item of r.items) {
      if (item.ids && item.state === 'new' && now.here !== false && item.ids.includes(now.g)) { steps.push({ ...base(i), kind: 'failed', item, ...(r.fromId ? {} : { first: true as const }) }); continue }
      if (item.count || !mine(item)) continue
      see(item.el)
      if (item.state === 'new') steps.push({ ...base(i), kind: 'failed', item, ...(r.fromId ? {} : { first: true as const }) })
      else if (item.state === 'fixed') steps.push({ ...base(i), kind: 'fixed', item })
      else if (item.state === 'unknown' && item.why) steps.push({ ...base(i), kind: 'gap', why: item.why, rule: item.rule, from: i ? from(i) : '' })
    }
  }
  // What went right or wrong is already something that was seen in that version.
  const loud = new Set(steps.flatMap((s) => (s.kind === 'failed' || s.kind === 'fixed' ? [s.deliveryId] : [])))
  let out = steps.filter((s) => !(s.kind === 'quiet' && loud.has(s.deliveryId)))
  for (const s of out) if (s.kind === 'appeared' && !s.first && out.some((x) => x.kind === 'removed' && x.at < s.at)) s.back = true

  // ── What people did ──
  const ids = new Map(chain.flatMap((d, i) => (places[i].here ? [[d.id, places[i].g] as const] : []))), names = new Set([o.g, ...ids.values()])
  const place = (id: string, label: string, at: string): Base => ({ at, label, deliveryId: p.deliveries.some((d) => d.id === id) ? id : null })
  // An option carries what was decided on the model it was made from.
  const own = (s: string): boolean => sameTrade(s, o.stream) && (s === o.stream || !isOption(s))
  const labelAt = (at: string): Base => { const d = [...chain].reverse().find((x) => x.at <= at) ?? chain[0]; return { at, label: d.label, deliveryId: d.id } }
  const told = new Set<string>()
  for (const i of o.issues) {
    if (i.projectId !== p.id) continue
    if (i.clash) { if (streamsOf(i.clash.pairs).some((s) => own(s) && idsIn(i.clash!.pairs, s).some((g) => names.has(g)))) { told.add(i.guid); out.push({ ...labelAt(i.created), kind: 'issue', issue: i }) } continue }
    if (!i.elements.some((e) => names.has(e.g))) continue
    if (i.origin) { if (own(originStream(i.origin, p))) { told.add(i.guid); out.push({ ...place(i.origin.deliveryId, i.origin.label, i.created), kind: 'issue', issue: i }) } continue }
    told.add(i.guid); out.push({ ...labelAt(i.created), kind: 'issue', issue: i, ...(officialStreams(p).length > 1 ? { unsure: true as const } : {}) })
  }
  const about = (d: Decision): boolean => d.prints.some((x) => (x.k === 'clash' ? [x.a, x.b].some((e) => names.has(e.g) && sameTrade(e.s, o.stream)) : own(d.stream) && ((!!x.g && names.has(x.g)) || !!x.ids?.some((g) => names.has(g)))))
  const live = new Set(liveOf(o.decisions, true).map((d) => d.id)), by = new Map(o.decisions.map((d) => [d.id, d]))
  for (const d of [...o.decisions].sort(byTime)) {
    const of = d.of ? by.get(d.of) : undefined
    // Whoever has it is said by its issue, that is already here.
    if (d.projectId !== p.id || !about(of ?? d) || ((of ?? d).what === 'assign' && told.has((of ?? d).issue ?? ''))) continue
    out.push({ ...place(d.deliveryId, d.label, d.at), kind: 'decided', decision: d, ...(d.what !== 'undo' && !live.has(d.id) ? { undone: true as const } : {}), ...(of ? { of } : {}) })
  }

  // ── What it crossed ──
  // What was last said of each one it crosses: after "it is not known", a search
  // that finds it has to say so, also when it is the same as in an older version.
  const said = new Map<string, Extract<StoryStep, { kind: 'clash' }>['state']>()
  for (const { run, trend, before: last } of [...o.runs].sort((a, b) => (a.run.at < b.run.at ? -1 : a.run.at > b.run.at ? 1 : 0))) {
    if (run.projectId !== p.id) continue
    const sideOf = (r: ClashRun): { d: number; g: ReadonlySet<string>; side: ClashRun['sides'][number] } | null => { const d = r.sides.findIndex((s) => own(s.stream)); if (d < 0) return null; const id = ids.get(r.sides[d].deliveryId); return { d, side: r.sides[d], g: id ? new Set([id]) : chain.some((x) => x.id === r.sides[d].deliveryId) ? new Set() : names } }
    const s = sideOf(run), w = last && sideOf(last), who = (r: ClashRun, e: ClashElement): string => `${r.sides[e.d]?.stream ?? ''}|${e.g || e.n}`
    if (!s) continue
    const other = (at: typeof s, c: RoundClash): (ClashElement & { depth?: number }) | null => { const e = c.a.d === at.d && at.g.has(c.a.g) ? c.b : c.b.d === at.d && at.g.has(c.b.g) ? c.a : null; if (e && !el) { const own = e === c.b ? c.a : c.b; see({ g: own.g, n: own.n, c: own.c, ...(own.s ? { storey: own.s } : {}) }) } return e && { ...e, ...(c.depth === undefined ? {} : { depth: c.depth }) } }
    const found = new Map<Extract<StoryStep, { kind: 'clash' }>['state'], Array<ClashElement & { depth?: number }>>(), put = (r: ClashRun, state: Extract<StoryStep, { kind: 'clash' }>['state'], e: ClashElement): void => { found.set(state, [...(found.get(state) ?? []), e]); said.set(who(r, e), state) }
    run.clashes.forEach((c, i) => {
      const e = other(s, c); if (!e) return
      // It is there: that it crosses is known. What may not be known is if it is new, and then nothing is said of that.
      const then = said.get(who(run, e))
      if (trend?.fromId && trend.now[i]?.state === 'new') put(run, 'new', e); else if (then !== 'found' && then !== 'new') put(run, 'found', e)
    })
    if (w && trend?.fromId) for (const x of trend.before) { const c = last!.clashes[x.i], e = c && other(w, c); if (e) put(last!, x.state, e) }
    for (const [state, list] of found) out.push({ ...place(s.side.deliveryId, s.side.label, run.at), kind: 'clash', state, with: list })
  }

  const rank: Record<StepKind, number> = { appeared: 0, removed: 0, changed: 1, quiet: 1, gap: 1, failed: 2, fixed: 2, clash: 3, issue: 4, decided: 5 }
  out = out.map((s, i) => [s, i] as const).sort(([a, i], [b, j]) => (a.at < b.at ? -1 : a.at > b.at ? 1 : rank[a.kind] - rank[b.kind] || i - j)).map(([s]) => s)
  return { ids, el, steps: out }
}
