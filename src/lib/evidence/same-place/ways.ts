// ─── From one photo of a place to another ────────────────────────────────────
// Two things tell them apart: when, and where they look. Going to another day
// keeps the direction, and turning keeps the day. When there is none it is
// said, and nothing is shown as if it were. Pure.

import type { Stood } from './viewpoints'

/** Farther than this, in degrees, it looks to another place: with the lens of a phone, less than half of the picture would be the same. */
export const SAME_WAY = 25
/** The ones that have no date: never on a day. */
export const NO_DAY = ''
export const dayOf = (s: Pick<Stood, 'when'>): string => s.when?.slice(0, 10) ?? NO_DAY
/** From −180 to 180: how much `b` is turned clockwise from `a`. */
export const turned = (a: number, b: number): number => ((((b - a) % 360) + 540) % 360) - 180

/** A photo, and how many degrees to the right it looks. */
export interface Found { id: string; by: number }
/** `by` null: of one of the two nobody knows where it looks. */
export type Step =
  | { at: 'photo'; id: string; by: number | null }
  /** `near`: what there is that day, the nearest. `next`, `prev`: the days that do have one. `n`: how many there are that day. */
  | { at: 'none'; day: string; n: number; near: Found | null; next: Found & { day: string } | null; prev: Found & { day: string } | null }

/** The days that have photos, in order; the ones without a date last. */
export function daysOf(list: readonly Stood[]): Array<{ day: string; list: Stood[] }> {
  const by = new Map<string, Stood[]>()
  for (const s of list) { const d = dayOf(s), l = by.get(d); if (l) l.push(s); else by.set(d, [s]) }
  return [...by].map(([day, l]) => ({ day, list: l })).sort((a, b) => (a.day === NO_DAY ? 1 : b.day === NO_DAY ? -1 : a.day < b.day ? -1 : 1))
}

/** The one that looks nearest to there, wherever that is. */
export function nearest(list: readonly Stood[], look: number): Found | null {
  let best: Found | null = null
  for (const s of list) { if (s.look === null || s.around) continue; const by = turned(look, s.look); if (!best || Math.abs(by) < Math.abs(best.by) || (Math.abs(by) === Math.abs(best.by) && s.id < best.id)) best = { id: s.id, by } }
  return best
}
const same = (f: Found | null): Found | null => (f && Math.abs(f.by) <= SAME_WAY ? f : null)

/** For each day, the one that looks there. The days that have none are not in it. */
export function wayThrough(list: readonly Stood[], look: number): Array<Found & { day: string }> {
  return daysOf(list).flatMap(({ day, list: l }) => { const f = day === NO_DAY ? null : same(nearest(l, look)); return f ? [{ ...f, day }] : [] })
}

/** To another day, looking to the same place. */
export function toDay(list: readonly Stood[], from: Stood, day: string): Step {
  const there = list.filter((s) => dayOf(s) === day)
  // Without a direction there is none to keep: the first one of that day, and it is said.
  if (from.look === null || from.around) { const f = there.find((s) => s.id !== from.id) ?? there[0]; if (f) return { at: 'photo', id: f.id, by: null } }
  const near = from.look === null ? null : nearest(there, from.look), f = same(near)
  if (f) return { at: 'photo', ...f }
  const way = from.look === null ? [] : wayThrough(list, from.look)
  return { at: 'none', day, n: there.length, near, next: way.find((w) => w.day > day) ?? null, prev: way.filter((w) => w.day < day).pop() ?? null }
}

/** To another direction, on the same day. */
export function toWay(list: readonly Stood[], from: Stood, look: number): Step {
  const day = dayOf(from), there = list.filter((s) => dayOf(s) === day), near = nearest(there, look), f = same(near)
  if (f) return { at: 'photo', ...f }
  const way = wayThrough(list, look)
  return { at: 'none', day, n: there.length, near, next: way.find((w) => w.day > day) ?? null, prev: way.filter((w) => w.day < day).pop() ?? null }
}

/** The one beside it on its day, going round to the right (1) or to the left (−1). Null: it is alone. */
export function beside(list: readonly Stood[], from: Stood, side: 1 | -1): Found | null {
  if (from.look === null) return null
  const day = dayOf(from)
  return list.filter((s) => dayOf(s) === day && s.look !== null && !s.around && s.id !== from.id).map((s): Found => ({ id: s.id, by: turned(from.look!, s.look!) }))
    .map((f) => ({ ...f, far: ((f.by * side) % 360 + 360) % 360 || 360 })).sort((a, b) => a.far - b.far || (a.id < b.id ? -1 : 1)).map(({ id, by }) => ({ id, by }))[0] ?? null
}

/** The next day with photos and the one before, whatever they look at. */
export function nextDay(list: readonly Stood[], day: string, side: 1 | -1): string | null { const l = daysOf(list).map((d) => d.day), i = l.indexOf(day); return i < 0 ? null : l[i + side] ?? null }

/** The photos of the list, with the degrees they are turned from one. In the order of the circle, from its left to its right; the ones that do not say it, last. */
export function strip(list: readonly Stood[], look: number | null): Array<{ s: Stood; by: number | null }> {
  return list.map((s) => ({ s, by: look === null || s.look === null || s.around ? null : turned(look, s.look) })).sort((a, b) => (a.by === null ? (b.by === null ? 0 : 1) : b.by === null ? -1 : a.by - b.by))
}
