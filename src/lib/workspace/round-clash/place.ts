// ─── A model where it goes, before it is crossed ─────────────────────────────
// The triangles of a file are in its own metres, y up. What was said of its
// place is in metres of the project, z up (lib/evidence/fit). Also: when that
// changes, what was measured before is not worth anything any more.

import { placed, type Placing } from '../../evidence/fit'
import { signOf } from '../../evidence/positions'
import type { ReadFile } from './read'
import type { Signs } from '../../evidence/seats'
import type { ClashRun, ClashSeat } from './types'

/** Everything of a file that is given to a worker, or given back. */
export const buffersOf = (l: readonly ReadFile[]): Transferable[] => l.flatMap((f) => [f, ...(f.voids ? [f.voids] : [])].flatMap((x) => [x.positions.buffer, x.offsets.buffer, x.origins.buffer] as Transferable[]))

export function placedFile(f: ReadFile, p: Placing | undefined): ReadFile {
  if (!signOf(p)) return f
  return { ...f, ...moved(f, p!), ...(f.voids ? { voids: { ...f.voids, ...moved(f.voids, p!) } } : {}), elements: f.elements.map((e) => (e.z === null ? e : { ...e, z: e.z + p!.dz })) }
}
function moved(f: Pick<ReadFile, 'positions' | 'origins'>, p: Placing): Pick<ReadFile, 'positions' | 'origins'> {
  const t = (p.turnDeg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), positions = f.positions, origins = f.origins.slice()
  // Each element around its own origin, that is far from zero in a big project: turning it all at once would lose the millimetres.
  if (p.turnDeg) for (let i = 0; i < positions.length; i += 3) { const x = positions[i], z = positions[i + 2]; positions[i] = x * c + z * s; positions[i + 2] = -x * s + z * c }
  for (let i = 0; i < origins.length; i += 3) { const [x, y] = placed(p, origins[i], -origins[i + 2]); origins[i] = x; origins[i + 1] += p.dz; origins[i + 2] = -y }
  return { positions, origins }
}

type Seated = Pick<ClashRun, 'sides' | 'seats'>
/** Where a side was when it was crossed. */
export const signIn = (r: Seated, deliveryId: string): string => { const d = r.sides.findIndex((s) => s.deliveryId === deliveryId); return signOf(r.seats?.[d]?.p) }
/** Every model of the search is still where it was then. */
export const sameSigns = (r: Seated, now: ReadonlyMap<string, string>): boolean => r.sides.every((s, d) => signOf(r.seats?.[d]?.p) === (now.get(s.deliveryId) ?? ''))
/** One of today's versions (`want`) is not where it was then: what the search measured is of before. */
export const movedSince = (r: Seated, want: readonly string[], now: ReadonlyMap<string, string>): boolean => r.sides.some((s) => want.includes(s.deliveryId) && signIn(r, s.deliveryId) !== (now.get(s.deliveryId) ?? ''))
/** The same answer is the same object: two parts of a screen that ask apart know that it is one search. */
const again = new WeakMap<ClashRun, Map<string, ClashRun>>()
/** The same search with what is known today of its models: somebody may have said since that one is in its place, or taken it back. Where they were when they were crossed does not change. */
export function reseat(r: ClashRun, now: Signs): ClashRun {
  const today = now.seats; if (!today || !r.seats || !sameSigns(r, now)) return r
  const seats = r.seats.map((s, d): ClashSeat => { const n = today.get(r.sides[d]?.deliveryId ?? ''); if (!n) return s; const { withId, odd: _o, p: _, ...x } = n, w = r.sides.findIndex((y) => y.deliveryId === withId); return { ...x, ...(s.p ? { p: s.p } : {}), ...(w >= 0 ? { with: w } : {}) } })
  if (seats.every((s, d) => s.ok === r.seats![d].ok && s.say === r.seats![d].say && s.floors === r.seats![d].floors)) return r
  const kept = again.get(r) ?? new Map<string, ClashRun>(), key = JSON.stringify(seats), out = kept.get(key) ?? { ...r, seats }
  again.set(r, kept.set(key, out)); return out
}
/** How the models of a search sit today, when they are not where they were then: that one is out of its place now is worth more than what was found when it was not. */
export function seatsToday(r: Seated, now: Signs): ClashSeat[] | undefined {
  const l = r.sides.map((s) => now.seats?.get(s.deliveryId)); if (!l.every((n) => !!n)) return undefined
  return l.map((n) => { const { withId, odd: _o, ...x } = n!, w = r.sides.findIndex((y) => y.deliveryId === withId); return { ...x, ...(w >= 0 ? { with: w } : {}) } })
}
/** It is known that it is not in its place, and not only that nobody knows. */
export const isOut = (s: ClashSeat | undefined): boolean => !!s && !s.ok && (!!s.floors || !['unknown', 'fits'].includes(s.say))
/** Of the ones that are not known to be with the others: which are out of place, and of which nothing is known. `at`: only when it matters to this side. */
export function looseSides(r: Pick<ClashRun, 'sides' | 'seats' | 'apart'>, at = -1): { out: number[]; unsure: number[] } {
  const l = loosePairs(r).some((x) => at < 0 || x.includes(at)) ? r.sides.map((_, d) => d).filter((d) => !r.seats![d]?.ok) : []
  return { out: l.filter((d) => isOut(r.seats![d])), unsure: l.filter((d) => !isOut(r.seats![d])) }
}
/** This version, or one that it is crossed with, is known to be out of its place: how many of its clashes are new says nothing. */
export const outWith = (r: Pick<ClashRun, 'sides' | 'seats' | 'apart'> | null | undefined, deliveryId: string): boolean => { const at = r ? r.sides.findIndex((s) => s.deliveryId === deliveryId) : -1; return at >= 0 && looseSides(r!, at).out.length > 0 }
/** Pairs of sides that nobody knows to be together: no clashes between them is not an answer. The ones that do not even meet are said apart. */
export function loosePairs(r: Pick<ClashRun, 'sides' | 'seats' | 'apart'>): Array<[number, number]> {
  if (!r.seats) return []
  const out: Array<[number, number]> = [], far = new Set((r.apart ?? []).map((x) => x.join()))
  for (let a = 0; a < r.sides.length; a++) for (let b = a + 1; b < r.sides.length; b++) if (!(r.seats[a]?.ok && r.seats[b]?.ok) && !far.has(`${a},${b}`)) out.push([a, b])
  return out
}
