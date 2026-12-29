// ─── What is in the way ──────────────────────────────────────────────────────
// Open issues, and questions and reviews that nobody answered, on pieces or tasks
// that begin soon. Only by ties that are there: the GlobalId, or the name of the
// task in the plan of its own model. Nothing is guessed. Pure.

import type { OnPiece } from './said'

export interface Tied { id: string; pieces: readonly Pick<OnPiece, 'g' | 'm'>[]; tasks: readonly string[]; /** Of the plan of which model. Undefined: nobody says. */ m?: string; who: readonly string[] }
export interface Beginning { guid: string; name: string; model: string; day: string; tasks: readonly string[] }
export interface InTheWay { day: string; /** Days left. */ in: number; pieces: Beginning[]; open: string[]; who: string[] }

const days = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
/** `begin`: what begins in those days, by the plan in sight. The nearest first; the same things on several pieces that begin on one day are said once. */
export function inTheWay(open: readonly Tied[], begin: readonly Beginning[], from: string): InTheWay[] {
  const byPiece = new Map<string, Tied[]>(), byTask = new Map<string, Tied[]>(), put = (m: Map<string, Tied[]>, k: string, t: Tied): void => { const l = m.get(k); if (l) { if (!l.includes(t)) l.push(t) } else m.set(k, [t]) }
  for (const t of open) { for (const p of t.pieces) put(byPiece, p.g, t); for (const n of t.tasks) put(byTask, n, t) }
  if (!byPiece.size && !byTask.size) return []
  const out = new Map<string, InTheWay>()
  for (const b of begin) {
    const its = new Set<Tied>()
    // A GlobalId is of one piece; two models can still bring the same one, and then its model says which.
    for (const t of byPiece.get(b.guid) ?? []) if (t.pieces.some((p) => p.g === b.guid && (p.m === undefined || p.m === b.model))) its.add(t)
    // The name of a task is not: "Walls 1" is in many plans.
    for (const n of b.tasks) for (const t of byTask.get(n) ?? []) if (t.m === b.model) its.add(t)
    if (!its.size) continue
    const ids = [...its].map((t) => t.id).sort(), key = `${b.day}|${ids.join('|')}`, had = out.get(key)
    if (had) had.pieces.push(b); else out.set(key, { day: b.day, in: days(from, b.day), pieces: [b], open: ids, who: [...new Set([...its].flatMap((t) => t.who))].sort() })
  }
  return [...out.values()].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : b.open.length - a.open.length || (a.open.join() < b.open.join() ? -1 : 1)))
}
