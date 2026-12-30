// ─── Every decision there has been about a discipline ────────────────────────
// Pure. Choosing one puts others away in the same moment, and each option keeps
// its part of it (./lines). Here they are put together again: one moment, one
// decision, with the ones that stand and the ones that do not.

import { isOption, lineOf, officialOf, optionsOf, type End, type Moment, type Undone } from './lines'
import type { Project } from './model'

export interface Taken extends Moment {
  /** The option that was chosen. Absent: the current version stayed. */
  option?: string
  /** What it became. */
  as?: string
  label?: string
  /** The ones that were put away with it. */
  aside: string[]
  why: string
  /** The part that has the figures and the opinions. */
  end: End | Undone
  /** It does not stand. `over`: by what came from another copy; without it, somebody took it back. */
  undone?: Moment
  over?: Undone['over']
}
const isUndone = (e: End | Undone): e is Undone => 'undone' in e

/** The oldest first. Two in the same moment by two people are two. */
export function takenOf(p: Pick<Project, 'lines' | 'deliveries'>, stream: string): Taken[] {
  const base = officialOf(stream), by = new Map<string, Array<{ id: string; e: End | Undone }>>()
  for (const id of optionsOf(p as Project, base)) { const l = lineOf(p, id); for (const e of [...(l?.was ?? []), ...(l?.end ? [l.end] : [])]) { const k = `${e.at}|${e.by}`; by.set(k, [...(by.get(k) ?? []), { id, e }]) } }
  return [...by.values()].map((l): Taken => {
    const chosen = l.find((x) => x.e.what === 'chosen'), main = chosen ?? l.find((x) => !isUndone(x.e)) ?? l[0], e = main.e, label = (isUndone(e) ? e.label : undefined) ?? p.deliveries.find((d) => d.id === e.as)?.label ?? e.there?.as
    return {
      at: e.at, by: e.by, ...(chosen ? { option: chosen.id } : {}), ...(e.as ? { as: e.as } : {}), ...(chosen && label ? { label } : {}), aside: l.filter((x) => x.e.what === 'kept').map((x) => x.id), why: e.why?.trim() ?? '',
      end: l.find((x) => x.e.figures?.length || x.e.opinions?.length)?.e ?? e, ...(isUndone(e) ? { undone: { at: e.undone, by: e.undoneBy ?? '' }, ...(e.over ? { over: e.over } : {}) } : {}),
    }
  }).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.by < b.by ? -1 : 1))
}
/** What this one took the place of: the one just before it, if it had been taken back, and the ones of other copies. Empty when the one before stands: then it is one more. */
export function replacedBy(p: Pick<Project, 'lines' | 'deliveries'>, stream: string, one: Moment): Taken[] {
  const all = takenOf(p, stream), i = all.findIndex((x) => x.at === one.at && x.by === one.by), before = all[i - 1]
  return all.filter((x) => x.undone && x.at !== one.at && (x.over ? x.over.at === one.at && !x.over.undo : x === before))
}
export interface Apart { projectId: string; stream: string; /** Null: what was done last was to go back. */ stands: Taken | null; last: Moment; other: Taken }
/** Decisions of two copies about one discipline, of which one stands: the ones that were not known here before. */
export function decidedApart(before: readonly Project[], after: readonly Project[]): Apart[] {
  return after.flatMap((p) => {
    const was = before.find((x) => x.id === p.id); if (!was) return []
    return [...new Set((p.lines ?? []).filter((l) => isOption(l.id)).map((l) => officialOf(l.id)))].flatMap((stream) => {
      const all = takenOf(p, stream), known = new Set(takenOf(was, stream).flatMap((x) => (x.over ? [`${x.at}|${x.by}`] : [])))
      return all.flatMap((other): Apart[] => (other.over && !known.has(`${other.at}|${other.by}`) ? [{ projectId: p.id, stream, stands: all.find((x) => !x.undone && x.at === other.over!.at) ?? null, last: { at: other.over.at, by: other.over.by }, other }] : []))
    })
  })
}
