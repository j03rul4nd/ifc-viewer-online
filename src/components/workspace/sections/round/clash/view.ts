// What the clashes screen shows, worked out apart from how it looks.

import { MAX_PAIRS, endsOf, joined, pairOf, pairsOf } from '../../../../../lib/workspace/round-clash/pairs'
import { inGround } from '../../../../../lib/workspace/round-clash/basics'
import { loosePairs, signIn } from '../../../../../lib/workspace/round-clash/place'
import { endsInOrder } from '../viewer/ends'
import { sideOf } from '../../../../../lib/workspace/round-clash/run'
import type { ClashCause, ClashRun, ClashSide } from '../../../../../lib/workspace/round-clash/types'
import type { ClashOrigin, Element, Issue } from '../../../../../lib/workspace/issues/model'
import { type Delivery, type Project } from '../../../../../lib/workspace/projects/model'

/** A delivery as the words of the clashes want it, before there is a run. */
export const asSide = (p: Project) => (d: Delivery): ClashSide => sideOf(p, d)

// ── What the number means ─────────────────────────────────────────────────────

/**
 * 'nothing-read': no file could be measured. 'apart': no two models meet in space.
 * Then a zero is not an answer and is never said as one.
 * 'loose': nobody knows if the models are together, and that is no answer either.
 */
export type Verdict = 'found' | 'none' | 'nothing-read' | 'apart' | 'loose'
export function verdictOf(r: ClashRun): Verdict {
  if (!r.sides.length) return 'nothing-read'
  if (r.total > 0) return 'found'
  const n = r.sides.length, pairs = (n * (n - 1)) / 2
  return pairs > 0 && (r.apart?.length ?? 0) >= pairs ? 'apart' : loosePairs(r).length ? 'loose' : 'none'
}
export const leftOut = (r: ClashRun): number => Object.values(r.byDesign ?? {}).reduce<number>((n, x) => n + (x ?? 0), 0)

// ── A run is of its moment ────────────────────────────────────────────────────

export type Stale = { why: 'newer'; was: ClashSide; now: ClashSide } | { why: 'added'; now: ClashSide } | { why: 'gone'; was: ClashSide } | { why: 'placed'; now: ClashSide }
/** What changed since: `now` is what would be compared today. */
export function staleOf(r: ClashRun, now: readonly ClashSide[], signs: ReadonlyMap<string, string> = new Map()): Stale[] {
  const had = [...r.sides, ...r.notChecked.map((x) => x.side)], out: Stale[] = []
  for (const s of now) {
    if (had.some((x) => x.deliveryId === s.deliveryId)) continue
    const was = had.find((x) => x.stream === s.stream)
    out.push(was ? { why: 'newer', was, now: s } : { why: 'added', now: s })
  }
  // One that was not measured says nothing here, so nothing of it is out of date.
  for (const s of r.sides) if (!now.some((x) => x.stream === s.stream || x.deliveryId === s.deliveryId)) out.push({ why: 'gone', was: s })
  for (const s of now) if (r.sides.some((x) => x.deliveryId === s.deliveryId) && signIn(r, s.deliveryId) !== (signs.get(s.deliveryId) ?? '')) out.push({ why: 'placed', now: s })
  return out
}

// ── The issue of a cause ──────────────────────────────────────────────────────

export const originOf = (r: ClashRun, cause: ClashCause): ClashOrigin => ({ cause: cause.id, pairs: pairsOf(r, cause), versions: Object.fromEntries(r.sides.map((s) => [s.stream, s.deliveryId])), ...placedOf(r), ...atOf(r, cause) })
const atOf = (r: ClashRun, cause: ClashCause): Pick<ClashOrigin, 'at'> => { const c = r.clashes[cause.clashes[0]]; return c?.at?.every(Number.isFinite) ? { at: [c.at[0], c.at[1], c.at[2]] } : {} }
function placedOf(r: ClashRun): Pick<ClashOrigin, 'placed'> { const l = r.sides.flatMap((s) => { const at = signIn(r, s.deliveryId); return at ? [[s.stream, at] as const] : [] }); return l.length ? { placed: Object.fromEntries(l) } : {} }

/** Every element of both sides, once each, in the order the sentence names them: the first one is the first colour. */
export function elementsOf(r: ClashRun, cause: ClashCause): Element[] {
  const seen = new Map<string, Element>()
  for (const i of cause.clashes) for (const e of endsInOrder(r, i)) if (e.g && !seen.has(e.g)) seen.set(e.g, { g: e.g, c: e.c, ...(e.n ? { n: e.n } : {}) })
  return [...seen.values()]
}

/** Which issues have some of the crossings of a row, and the ones no open issue has. */
export interface Held { /** One that is not closed goes before a closed one. `n`: how many of the row it has. */ by: Array<{ issue: Issue; n: number }>; of: number; /** Index in `ClashRun.clashes`. A closed one was settled and the clash is here: it can have another. */ rest: number[] }

/**
 * The issues of each cause, by cause id, crossing by crossing. Never by the id of the cause: a wall
 * that crosses other pipes in another version has the same one, and that issue is not about these.
 */
export function issuesOf(r: ClashRun, issues: readonly Issue[]): ReadonlyMap<string, Held> {
  const mine = issues.filter((i) => i.projectId === r.projectId && i.clash).sort((a, b) => Number(a.status === 'closed') - Number(b.status === 'closed') || b.n - a.n)
  const out = new Map<string, Held>()
  // With the ids of these versions, when they changed: without them the same clash would get a second issue.
  const now = r.renamed, known = (pair: string): string => { const e = now && endsOf(pair); return e && e.every((x) => x.g) ? joined(`${e[0].stream}|${now[e[0].g] ?? e[0].g}`, `${e[1].stream}|${now[e[1].g] ?? e[1].g}`) : pair }
  const sets = mine.map((i) => new Set(i.clash!.pairs.map(known)))
  for (const cause of r.causes) {
    const pairs = cause.clashes.map((k) => pairOf(r, r.clashes[k]))
    // Only so many are written in an issue: of a longer list, it is about the whole cause.
    const has = mine.map((i, n) => { const all = i.clash!.pairs.length >= MAX_PAIRS && i.clash!.cause === cause.id; return pairs.map((x) => all || sets[n].has(x)) })
    const first = pairs.map((_, k) => has.findIndex((l) => l[k])), by = mine.flatMap((issue, n) => (first.includes(n) ? [{ issue, n: has[n].filter(Boolean).length }] : []))
    out.set(cause.id, { by, of: pairs.length, rest: cause.clashes.filter((_, k) => first[k] < 0 || mine[first[k]].status === 'closed') })
  }
  return out
}

/** A cause with only some of its crossings: its words are about them. */
export function someOf(r: ClashRun, cause: ClashCause, some: readonly number[]): ClashCause {
  if (!some.length || some.length >= cause.clashes.length) return cause
  const at = new Set(some.map((k) => r.clashes[k].a.s || r.clashes[k].b.s || '')), b = new Set(some.map((k) => { const { a, b } = r.clashes[k]; return a.g === cause.main?.g ? b.g || b.n : a.g || a.n })).size
  return {
    ...cause, clashes: [...some], show: some.includes(cause.show) ? cause.show : some[0], storeys: cause.storeys.filter((s) => at.has(s)),
    params: { ...cause.params, n: some.length, b, ...(cause.kind === 'repeated' ? { storeys: at.size } : {}) },
    ...(some.length === 1 && cause.kind !== 'duplicates' ? { kind: 'single' as const } : some.length > 1 && cause.kind === 'repeated' && at.size < 2 ? { kind: 'same-pair' as const } : {}),
  }
}

/** The order to look at them: what goes into the ground, and what is of models that may not be in their place, after the rest. The numbers of the run stay as they are. */
export function inTurn(r: Pick<ClashRun, 'causes' | 'clashes' | 'sides' | 'seats' | 'apart'>): ClashCause[] {
  const loose = new Set(loosePairs(r).map((x) => x.join())), noise = (x: ClashCause): number => { const l = x.clashes.map((k) => r.clashes[k]); return Number(l.every((c) => loose.has([Math.min(c.a.d, c.b.d), Math.max(c.a.d, c.b.d)].join()))) * 2 + Number(l.every(inGround)) }
  return r.causes.map((x, k) => ({ x, k, n: noise(x) })).sort((p, q) => p.n - q.n || p.k - q.k).map((p) => p.x)
}
