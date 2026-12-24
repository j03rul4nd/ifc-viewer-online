// What the clashes screen shows, worked out apart from how it looks.

import { joined, endsOf, pairsOf } from '../../../../../lib/workspace/round-clash/pairs'
import { loosePairs, signIn } from '../../../../../lib/workspace/round-clash/place'
import type { ClashCause, ClashRun, ClashSide } from '../../../../../lib/workspace/round-clash/types'
import type { ClashOrigin, Element, Issue } from '../../../../../lib/workspace/issues/model'
import { streamOf, type Delivery } from '../../../../../lib/workspace/projects/model'

/** A delivery as the words of the clashes want it, before there is a run. */
export const asSide = (d: Delivery): ClashSide => ({ deliveryId: d.id, stream: streamOf(d), label: d.label, fileName: d.fileName })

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
  for (const s of r.sides) if (!now.some((x) => x.stream === s.stream)) out.push({ why: 'gone', was: s })
  for (const s of now) if (r.sides.some((x) => x.deliveryId === s.deliveryId) && signIn(r, s.deliveryId) !== (signs.get(s.deliveryId) ?? '')) out.push({ why: 'placed', now: s })
  return out
}

// ── The issue of a cause ──────────────────────────────────────────────────────

export const originOf = (r: ClashRun, cause: ClashCause): ClashOrigin => ({ cause: cause.id, pairs: pairsOf(r, cause), versions: Object.fromEntries(r.sides.map((s) => [s.stream, s.deliveryId])), ...placedOf(r) })
function placedOf(r: ClashRun): Pick<ClashOrigin, 'placed'> { const l = r.sides.flatMap((s) => { const at = signIn(r, s.deliveryId); return at ? [[s.stream, at] as const] : [] }); return l.length ? { placed: Object.fromEntries(l) } : {} }

/** Every element of both sides, once each. */
export function elementsOf(r: ClashRun, cause: ClashCause): Element[] {
  const seen = new Map<string, Element>()
  for (const i of cause.clashes) for (const e of [r.clashes[i].a, r.clashes[i].b]) if (e.g && !seen.has(e.g)) seen.set(e.g, { g: e.g, c: e.c, ...(e.n ? { n: e.n } : {}) })
  return [...seen.values()]
}

/**
 * The issue about each cause, by cause id. One that is not closed goes before a
 * closed one. The id changes when one of its clashes is solved: then the clashes
 * say it, when at least half of them are in the issue.
 */
export function issuesOf(r: ClashRun, issues: readonly Issue[]): ReadonlyMap<string, Issue> {
  const mine = issues.filter((i) => i.projectId === r.projectId && i.clash).sort((a, b) => Number(a.status === 'closed') - Number(b.status === 'closed') || b.n - a.n)
  const out = new Map<string, Issue>()
  if (!mine.length) return out
  // With the ids of these versions, when they changed: without them the same clash would get a second issue.
  const now = r.renamed, known = (pair: string): string => { const e = now && endsOf(pair); return e && e.every((x) => x.g) ? joined(`${e[0].stream}|${now[e[0].g] ?? e[0].g}`, `${e[1].stream}|${now[e[1].g] ?? e[1].g}`) : pair }
  const sets = mine.map((i) => new Set(i.clash!.pairs.map(known)))
  for (const cause of r.causes) {
    const pairs = pairsOf(r, cause)
    const k = mine.findIndex((i, n) => i.clash!.cause === cause.id || pairs.filter((x) => sets[n].has(x)).length * 2 >= pairs.length)
    if (k >= 0) out.set(cause.id, mine[k])
  }
  return out
}
/** A closed one was settled, and the clash is here: it can have another. */
export const canCreate = (i: Issue | undefined): boolean => !i || i.status === 'closed'
