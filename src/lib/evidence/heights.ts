// ─── Photos of one visit on more than one floor ──────────────────────────────
// Pure. The altitude of a phone may be tens of metres off, but from one minute
// to the next it is off by the same: what it goes up says a floor went by. Only
// a clean step is told, and only as a question.

export interface Climb { up: string[]; metres: number }
/** Metres between two groups, at the least, and what each group may be spread. */
const STEP = 2.2, SPREAD = 1.6, FEW = 2
export function climbOf(list: ReadonlyArray<{ id: string; alt: number | null | undefined }>): Climb | null {
  const l = list.flatMap((x) => (typeof x.alt === 'number' && Number.isFinite(x.alt) ? [{ id: x.id, alt: x.alt }] : [])).sort((a, b) => a.alt - b.alt)
  // One that does not say it could be of either.
  if (l.length < 2 * FEW) return null
  let at = 1; for (let i = 1; i < l.length; i++) if (l[i].alt - l[i - 1].alt > l[at].alt - l[at - 1].alt) at = i
  const low = l.slice(0, at), up = l.slice(at), wide = (g: typeof l): number => g[g.length - 1].alt - g[0].alt, mid = (g: typeof l): number => g[g.length >> 1].alt
  if (low.length < FEW || up.length < FEW || wide(low) > SPREAD || wide(up) > SPREAD || l[at].alt - l[at - 1].alt < STEP) return null
  return { up: up.map((x) => x.id), metres: mid(up) - mid(low) }
}
/** The floor that is that much higher. Null: none is, or two could be. */
export function floorUp<F extends { key: string; z: number }>(floors: readonly F[], from: string, metres: number): F | null {
  const f = floors.find((x) => x.key === from), near = f ? floors.filter((x) => x !== f && Math.abs(x.z - f.z - metres) <= 1) : []
  return near.length === 1 ? near[0] : null
}
