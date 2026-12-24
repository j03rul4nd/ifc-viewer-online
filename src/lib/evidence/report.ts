// ─── The report of a visit ───────────────────────────────────────────────────
// Pure. What the shift takes away: what was done, what is out of service and the
// photos by place. Nothing in it is written by us.

import type { Joined } from './connectors'
import type { Row } from './rows'
import { valueOf } from './rows'

export interface ShownPhoto { id: string; /** 2026-12-16T01:12:20, by its clock. */ at: string | null; note: string; /** Key of its level; null when nobody knows. */ level: string | null; /** A stair, a room or a zone. Null: only the level is known. */ place: string | null }
export interface Group { level: string | null; place: string | null; photos: ShownPhoto[] }

/** By level from the top down, as one goes in; in each one its places in the order they were gone to. The ones with no level go last. */
export function byPlace(photos: readonly ShownPhoto[], levels: readonly string[]): Group[] {
  const out = new Map<string, Group>()
  for (const p of photos) { const k = `${p.level ?? ''}|${p.level === null ? '' : p.place ?? ''}`, g = out.get(k); if (g) g.photos.push(p); else out.set(k, { level: p.level, place: p.level === null ? null : p.place, photos: [p] }) }
  const at = (g: Group): number => (g.level === null ? Infinity : -levels.indexOf(g.level))
  return [...out.values()].map((g, i) => ({ g, i })).sort((a, b) => (at(a.g) === at(b.g) ? a.i - b.i : at(a.g) - at(b.g))).map((x) => x.g)
}

/** From eight in the evening to six in the morning, by its middle. */
export function isNight(from: string | null, to: string | null): boolean {
  if (!from || !to) return false
  const a = Date.parse(`${from}Z`), h = new Date((a + Date.parse(`${to}Z`)) / 2).getUTCHours(); return h >= 20 || h < 6
}

export const visitRow = (photo: string): string => `vi:${photo}`
/** What was written of a visit. Two that became one keep both. */
export const writtenOf = (rows: readonly Row[], ids: ReadonlySet<string>): Array<{ id: string; text: string }> => rows.flatMap((r) => { if (r.kind !== 'visit') return []; const v = valueOf(r as Row<'visit'>); return v?.photo && v.text && ids.has(v.photo) ? [{ id: r.id, text: v.text }] : [] })

/** What does not work, the oldest first. */
export const outNow = (joined: readonly Joined[]): Joined[] => joined.filter((c) => c.out).sort((a, b) => (a.out!.since < b.out!.since ? -1 : 1))
