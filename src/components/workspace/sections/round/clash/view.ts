// What the clashes screen shows, worked out apart from how it looks.

import type { ClashCause, ClashElement, ClashRun, ClashSide, RoundClash } from '../../../../../lib/workspace/round-clash/types'
import type { ClashOrigin, Element, Issue } from '../../../../../lib/workspace/issues/model'
import { streamOf, type Delivery } from '../../../../../lib/workspace/projects/model'

/** A delivery as the words of the clashes want it, before there is a run. */
export const asSide = (d: Delivery): ClashSide => ({ deliveryId: d.id, stream: streamOf(d), label: d.label, fileName: d.fileName })

// ── What the number means ─────────────────────────────────────────────────────

/**
 * 'nothing-read': no file could be measured. 'apart': no two models meet in space.
 * Then a zero is not an answer and is never said as one.
 */
export type Verdict = 'found' | 'none' | 'nothing-read' | 'apart'
export function verdictOf(r: ClashRun): Verdict {
  if (!r.sides.length) return 'nothing-read'
  if (r.total > 0) return 'found'
  const n = r.sides.length, pairs = (n * (n - 1)) / 2
  return pairs > 0 && (r.apart?.length ?? 0) >= pairs ? 'apart' : 'none'
}
export const leftOut = (r: ClashRun): number => Object.values(r.byDesign ?? {}).reduce<number>((n, x) => n + (x ?? 0), 0)

// ── A run is of its moment ────────────────────────────────────────────────────

export type Stale = { why: 'newer'; was: ClashSide; now: ClashSide } | { why: 'added'; now: ClashSide } | { why: 'gone'; was: ClashSide }
/** What changed since: `now` is what would be compared today. */
export function staleOf(r: ClashRun, now: readonly ClashSide[]): Stale[] {
  const had = [...r.sides, ...r.notChecked.map((x) => x.side)], out: Stale[] = []
  for (const s of now) {
    if (had.some((x) => x.deliveryId === s.deliveryId)) continue
    const was = had.find((x) => x.stream === s.stream)
    out.push(was ? { why: 'newer', was, now: s } : { why: 'added', now: s })
  }
  // One that was not measured says nothing here, so nothing of it is out of date.
  for (const s of r.sides) if (!now.some((x) => x.stream === s.stream)) out.push({ why: 'gone', was: s })
  return out
}

// ── The issue of a cause ──────────────────────────────────────────────────────

/** More than this says nothing new about which clashes they are. */
const MAX_PAIRS = 2000
const end = (r: ClashRun, e: ClashElement, c: RoundClash): string => `${r.sides[e.d]?.stream ?? ''}|${e.g || `${e.n}@${c.at.map((x) => x.toFixed(2)).join()}`}`
/** By discipline and not by version, so the next version finds its issue. */
export function pairsOf(r: ClashRun, cause: ClashCause): string[] {
  return cause.clashes.slice(0, MAX_PAIRS).map((i) => { const c = r.clashes[i]; return [end(r, c.a, c), end(r, c.b, c)].sort().join('~') })
}
export const originOf = (r: ClashRun, cause: ClashCause): ClashOrigin => ({ cause: cause.id, pairs: pairsOf(r, cause) })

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
  const sets = mine.map((i) => new Set(i.clash!.pairs))
  for (const cause of r.causes) {
    const pairs = pairsOf(r, cause)
    const k = mine.findIndex((i, n) => i.clash!.cause === cause.id || pairs.filter((x) => sets[n].has(x)).length * 2 >= pairs.length)
    if (k >= 0) out.set(cause.id, mine[k])
  }
  return out
}
/** A closed one was settled, and the clash is here: it can have another. */
export const canCreate = (i: Issue | undefined): boolean => !i || i.status === 'closed'
