// ─── In which version it was measured ────────────────────────────────────────
// "The wall crosses 4 pipes" was true in v1. When there is a v2, whoever has it
// to do is told so, and what is known of it there: what its search found, and
// nothing when nobody has looked. Pure.

import { latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import type { Round } from '../round/types'
import { endsOf, joined, pairOf } from '../round-clash/pairs'
import type { ClashRun } from '../round-clash/types'
import { isOpen, type Issue } from './model'

export interface Measured { stream: string; was: Delivery; now: Delivery; /** The last of each model that it is about. */ last: Delivery[] }
/** Null: it was measured in what there is now, or it is not known where. */
export function measuredIn(i: Issue, p: Project | undefined): Measured | null {
  if (!p || !isOpen(i) || i.projectId !== p.id) return null
  const of = i.clash?.versions ?? (i.origin ? { [i.origin.stream ?? '']: i.origin.deliveryId } : {}), find = (id: string): Delivery | undefined => p.deliveries.find((d) => d.from === id) ?? p.deliveries.find((d) => d.id === id)
  const all = Object.values(of).flatMap((id) => { const was = find(id), now = was && latestIn(p, streamOf(was)); return was && now ? [{ stream: streamOf(was), was, now }] : [] })
  const old = all.filter((x) => x.was.id !== x.now.id && x.now.at > x.was.at).sort((a, b) => (a.now.at < b.now.at ? 1 : -1))[0]
  return old ? { ...old, last: all.map((x) => x.now) } : null
}
/** The search that crossed the last ones, among the ones that are kept. */
export const searchOf = (m: Measured, runs: readonly (ClashRun | null)[]): ClashRun | null => runs.find((r): r is ClashRun => !!r && !r.elsewhere && m.last.every((d) => r.sides.some((s) => s.deliveryId === d.id))) ?? null

/** `n`: what crosses it now, all that it does. `name`: the element that all of them had, when it has moved. */
export interface Now { n: number; /** It is one element that crosses several. */ one: boolean; moved: boolean; name: string }
/** Null: that search does not say it for sure. */
export function nowOf(i: Issue, m: Measured, run: ClashRun | null, round: Pick<Round, 'model' | 'renamed'> | null): Now | null {
  const pairs = (i.clash?.pairs ?? []).map(endsOf); if (!run || !pairs.length || pairs.some((x) => !x)) return null
  // Something of these models was not looked at: zero would not be a zero.
  if (run.cut || run.notChecked.some((x) => m.last.some((d) => d.id === x.side.deliveryId))) return null
  const now = (g: string): string => run.renamed?.[g] ?? round?.renamed?.[g] ?? g, key = (e: { stream: string; g: string }): string => `${e.stream}|${now(e.g)}`
  const ends = pairs.map((x) => x!.map(key)), one = ends[0].find((k) => ends.every((x) => x.includes(k))), found = run.clashes.map((c) => pairOf(run, c))
  const el = one?.slice(one.indexOf('|') + 1), change = el && one!.startsWith(`${m.stream}|`) ? round?.model.changes.find((c) => c.el.g === el || c.el.was === el) : undefined
  const others = new Set(ends.flatMap((x) => x.filter((k) => k !== one).map((k) => k.slice(0, k.indexOf('|')))))
  const n = one && pairs.length > 1 ? found.filter((f) => { const two = endsOf(f)?.map((e) => `${e.stream}|${e.g}`); return !!two?.includes(one) && two.some((k) => k !== one && others.has(k.slice(0, k.indexOf('|')))) }).length
    : new Set(ends.map(([a, b]) => joined(a, b)).filter((k) => found.includes(k))).size
  return { n, one: !!one && pairs.length > 1, moved: !!change?.kinds.includes('moved'), name: i.elements.find((x) => x.g && now(x.g) === el)?.n ?? '' }
}
