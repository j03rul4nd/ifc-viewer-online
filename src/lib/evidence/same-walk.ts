// ─── What another night already knows ────────────────────────────────────────
// Who walks the same way every night was asked for the same stairs every night.
// The two walks are laid one beside the other, picture by picture and in order,
// and the picture where a stair began the other time shows where it begins now.
// It only takes one to it: a person looks, and says it.

import { unlike, type Route, type Walked } from './route'

/**
 * It is the whole walk that says whether it is the same one, and not a picture: one alone is
 * mistaken (5 of 24), and in order none of them. Measured with the two walks of the station, that
 * are drawn pictures: laid side by side they are 10.6 greys apart, and any two of them 24.
 */
export const LOOKS_SAME = 0.65
const middle = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0
/** Of the longest one no more than these are looked at: a video gives hundreds. */
const MOST = 40

type Way = Pick<Route, 'legs'>
/** The same levels and stairs, one after another. The corners may be others. */
export const alikeWay = (a: Way, b: Way): boolean => a.legs.length === b.legs.length && a.legs.every((l, i) => l.via === b.legs[i].via && l.level === b.legs[i].level)
/** The nearest walk in time that went the same way and has the hour of some stair. */
export function toldBefore(r: Pick<Walked, 'id' | 'day' | 'legs'>, all: readonly Walked[]): Walked | null {
  const away = (x: Walked): number => Math.abs(Date.parse(x.day) - Date.parse(r.day)) || 0
  return all.filter((x) => x.id !== r.id && alikeWay(x, r) && x.pins.some((p) => x.legs[p.leg]?.via && (p.s < 0.01 || p.s > 0.99))).sort((a, b) => away(a) - away(b) || (a.id < b.id ? -1 : 1))[0] ?? null
}

/** Goes with each one of `a`, both in order: of all the ways of laying them, the one that is least unlike. */
export function sideBySide(cost: readonly (readonly number[])[]): Array<{ at: number; unlike: number }> {
  const n = cost.length, m = cost[0]?.length ?? 0; if (!n || !m) return []
  const sum = cost.map((r) => r.map(() => Infinity))
  const back = (i: number, j: number): [number, number] => { let to: [number, number] = [i, j], best = Infinity; for (const [p, q] of [[i - 1, j - 1], [i - 1, j], [i, j - 1]]) if (p >= 0 && q >= 0 && sum[p][q] < best) { best = sum[p][q]; to = [p, q] } return to }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const [p, q] = back(i, j); sum[i][j] = cost[i][j] + (i || j ? sum[p][q] : 0) }
  const out = cost.map(() => ({ at: 0, unlike: Infinity })); let i = n - 1, j = m - 1
  for (;;) { if (cost[i][j] <= out[i].unlike) out[i] = { at: j, unlike: cost[i][j] }; if (!i && !j) return out; [i, j] = back(i, j) }
}

type Small = Uint8Array | null
/** The picture of `r` where that foot seems to be. `between`: it was said between a picture and the next one. Null: they are not alike enough to say so, or it goes against what is said. */
export function footLike(old: Pick<Route, 'shots' | 'pins'>, olds: readonly Small[], r: Pick<Route, 'shots' | 'pins'>, news: readonly Small[], foot: { leg: number; end: 0 | 1 }): { at: number; from: number; between: boolean } | null {
  const pin = old.pins.find((p) => p.leg === foot.leg && Math.abs(p.s - foot.end) < 0.01); if (!pin) return null
  const from = old.shots.reduce((b, s, k) => (s.t <= pin.t + 0.01 ? k : b), 0), between = pin.t - old.shots[from].t > 0.5 && from + 1 < old.shots.length && old.shots[from + 1].t - pin.t > 0.5
  const some = (l: readonly Small[], keep: number[]): number[] => { const step = Math.ceil(l.length / MOST); return l.flatMap((x, k) => (x && (k % step === 0 || keep.includes(k)) ? [k] : [])) }
  const a = some(olds, [from, from + 1]), b = news.flatMap((x, k) => (x ? [k] : [])), i = a.indexOf(from); if (i < 0 || !b.length) return null
  const cost = a.map((p) => b.map((q) => unlike(olds[p]!, news[q]!))), went = sideBySide(cost), hit = went[i]
  if (!(went.reduce((s, x) => s + x.unlike, 0) / went.length <= LOOKS_SAME * middle(cost.flat())) || !(hit.unlike < middle(cost[i]))) return null
  const at = b[hit.at], t = r.shots[at].t, place = (p: { leg: number; s: number }): number => p.leg + Math.min(p.s, 0.999), me = foot.leg + (foot.end ? 0.999 : 0)
  return r.pins.some((p) => (place(p) < me && p.t > t) || (place(p) > me && p.t < t)) ? null : { at, from, between: between && at + 1 < r.shots.length }
}
