// ─── Where a thing is, and since when ────────────────────────────────────────
// A task or an issue can go from project to project, by several people at once,
// and each project travels by itself. So the thing says since when it is where it
// is, and who put it there: each move is after the one that whoever moves it knew,
// whatever their clock says. The last one is the same for every computer. Pure.

import { inCompany } from './number'

export interface Home { at: string; /** By name, or "m1" in a task: whoever has that browser. */ by: string }
interface Placed { projectId?: string; home?: Home; wrote?: object }
/** Never before what is written already: the clock of a colleague may be ahead, and what is changed after theirs has to say so. */
export const after = (at: string, last: string | undefined): string => (last && at <= last ? new Date(Date.parse(last) + 1).toISOString() : at)
/** '': nobody has moved it since 28 December 2026. A task said it before too, without who. */
export const homeAt = (x: Placed): string => { const w = (x.wrote as { projectId?: unknown } | undefined)?.projectId, a = x.home?.at ?? ''; return typeof w === 'string' && w > a ? w : a }
/** Who put it there, when it is known. */
export const homeBy = (x: Placed): string => (x.home && x.home.at === homeAt(x) ? x.home.by : '')
export const homeOf = (x: Placed, now: string, by: string): Home => ({ at: after(now, homeAt(x)), by })
export const readHome = (v: unknown): { home?: Home } => { const h = v as Partial<Home> | null | undefined; return h && typeof h.at === 'string' && typeof h.by === 'string' ? { home: { at: h.at, by: h.by } } : {} }

/** Of two copies, the one that says where it is now. Null: neither knows since when, and it is seen another way. */
export function placedLast<T extends Placed>(a: T, b: T): T | null {
  const x = homeAt(a), y = homeAt(b); if (!x && !y) return null
  if (x !== y) return x > y ? a : b
  // Moved by two in the same thousandth: both computers have to choose the same one.
  const p = a.projectId ?? '', q = b.projectId ?? ''; return p === q ? (homeBy(a) || !homeBy(b) ? a : b) : p > q ? a : b
}
/** The same thing in another place, or in the one of `from`. Its fields stay in their order: two copies that say the same in another order would be sent one after the other for ever. */
export function putIn<T extends Placed>(x: T, project: string | undefined, home: Home | undefined): T {
  const { projectId: was, home: h } = x, w = { ...(x.wrote as Record<string, string> | undefined) }
  // A task has it among its fields too, and a web of before joins it by that.
  if (home) w.projectId = home.at; else delete w.projectId
  const task = 'events' in x && 'kind' in x, wrote = !task ? x.wrote : Object.keys(w).length ? w : undefined
  if ((was ?? '') === (project ?? '') && h?.at === home?.at && h?.by === home?.by && JSON.stringify(wrote) === JSON.stringify(x.wrote)) return x
  const next = { ...x, projectId: project || undefined, ...(wrote || 'wrote' in x ? { wrote } : {}), home } as T, out = {} as Record<string, unknown>
  for (const [k, v] of Object.entries(next)) if (v !== undefined) out[k] = v
  return out as T
}
/** Out, and there again by the hand of this person: since now, whatever was said of it before. Of a project of nobody else nothing has to be said. `by`: as whoever writes in it is called. */
export const backAgain = <T extends Placed>(x: T, by: string): T => (inCompany(x.projectId) ? putIn(x, x.projectId, homeOf(x, new Date().toISOString(), by)) : x)
export const sameHome = <T extends Placed>(x: T, from: T): T => putIn(x, from.projectId, homeAt(from) ? { at: homeAt(from), by: homeBy(from) } : undefined)
