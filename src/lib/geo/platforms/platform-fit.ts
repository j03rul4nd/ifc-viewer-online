// ─── platform-fit ─────────────────────────────────────────────────────────────
// WHERE THINGS STAND ON A PLATFORM: benches, bins, machines, boards, signs.
//
// Whether there are benches or bins is the map's when it says so. Where each one
// stands is not surveyed: they are set out as they are on platforms, in the line
// of the posts, with a way free beside them, clear of stairs and of the studs.
//
// PURE.

import { bays, postRow, roofSection } from './platform-body'
import { chance, coverAt, lengthOf, stripAt, type PlatformStrip } from './platform-strip'

export const SLOTS = ['bench', 'machine', 'bins', 'board', 'foot', 'clock', 'speaker', 'button'] as const
export type FitSlot = typeof SLOTS[number]
export interface Fit { slot: FitSlot; x: number; y: number; z: number; yaw: number; cover: number }
/** A hanging sign: its middle and lower edge; `yaw` is the way its width runs. */
export interface SignAt { kind: 'name' | 'number'; x: number; y: number; z: number; yaw: number; widthM: number; heightM: number; hangM: number; cover: number }

/** Free floor at both sides of a thing in the middle, from the studs in. */
const WALK_M = 0.7

export function planFit(p: PlatformStrip): { fits: Fit[]; signs: SignAt[] } {
  const fits: Fit[] = [], signs: SignAt[] = [], L = lengthOf(p), f = p.facts, posts = postRow(p)
  const put = (slot: FitSlot, s: number, d: number, turn = 0, z = 0): void => {
    const q = stripAt(p, s)
    fits.push({ slot, x: q.x - q.uy * d, y: q.y + q.ux * d, z: q.z + z, yaw: Math.atan2(q.uy, q.ux) + turn, cover: coverAt(p, s) })
  }
  const taken: Array<[number, number]> = [...p.wells, ...(p.stairs ?? []), ...(p.lifts ?? [])].map((w) => [w.from - 2, w.to + 2])
  /** The line things stand in at `s`: the middle of an island, the back of a side platform. Null where there is no room. */
  const lane = (s: number, deep: number): { d: number; back: -1 | 0 | 1 } | null => {
    const q = stripAt(p, s), w = q.left - q.right
    if (q.onRight === q.onLeft) return w > deep + 2 * (1.1 + WALK_M) ? { d: 0, back: 0 } : null
    if (w < deep + 0.3 + 1.1 + WALK_M) return null
    return q.onRight ? { d: q.left - 0.35 - deep / 2, back: 1 } : { d: q.right + 0.35 + deep / 2, back: -1 }
  }
  const place = (slot: FitSlot, s: number, long: number, deep: number): boolean => {
    if (s < long + 1.5 || s > L - long - 1.5 || taken.some(([a, b]) => s + long / 2 > a && s - long / 2 < b)) return false
    const l = lane(s, deep)
    if (!l) return false
    taken.push([s - long / 2 - 0.6, s + long / 2 + 0.6])
    // The front of a thing is its −y side: towards the track where it has a back.
    put(slot, s, l.d, l.back < 0 ? Math.PI : 0)
    return true
  }
  // Between two posts, in the order of what there is least of.
  const slots: number[] = p.roofs.flatMap(([a, b]) => bays(a, b).map((s) => s + 3)).filter((s) => s < L)
  if (!slots.length) for (let s = 12; s < L - 6; s += 9) slots.push(s)
  const small = p.low || L < 60
  slots.forEach((s, i) => {
    const k = (i + (p.family % 7)) % 14
    if (small) { if (f.bench !== false) place('bench', s, 2.2, 0.6); return }
    if (f.machines && (k === 2 || k === 9)) { place('machine', s, 2.2, 0.8); return }
    if (f.board !== false && (k === 4 || k === 11)) { place('board', s, 2.1, 0.3); return }
    if (f.bin !== false && k === 6) { place('bins', s, 1.2, 0.5); return }
    if (f.bench !== false && k !== 0 && k !== 13) place('bench', s, 2.2, 0.6)
  })
  posts.forEach(({ s, d }, i) => {
    put('foot', s, d)
    if (small) return
    if (i % 9 === 4) put('button', s, d, chance(p.family, i) < 0.5 ? 0 : Math.PI)
    if (i % 7 === 2) put('speaker', s, d, 0, 2.75)
  })
  // What hangs. Over one's head it needs 2.5 m under it, and a roof to hang from.
  for (const [a, b] of p.roofs) {
    if (p.low) continue
    const row = bays(a, b)
    row.forEach((s0, i) => {
      const s = s0 + 1.5
      if (s > b - 1 || taken.some(([m, n]) => s > m - 0.5 && s < n + 0.5 && n - m > 5)) return
      const q = stripAt(p, s), sec = roofSection(p, q), w = q.left - q.right
      const sign = (kind: SignAt['kind'], d: number, along: boolean, widthM: number, heightM: number): void => {
        let j = 1
        while (j < sec.d.length - 1 && sec.d[j] < d) j++
        const top = sec.z[j - 1] + (sec.z[j] - sec.z[j - 1]) * ((d - sec.d[j - 1]) / (sec.d[j] - sec.d[j - 1])), z = Math.max(2.45, Math.min(2.72, top - 0.6 - heightM))
        signs.push({ kind, x: q.x - q.uy * d, y: q.y + q.ux * d, z: q.z + z, yaw: Math.atan2(q.uy, q.ux) + (along ? 0 : Math.PI / 2), widthM, heightM, hangM: Math.max(0.05, top - 0.1 - z - heightM), cover: 0.9 })
      }
      // Its name along each track, its numbers across the way one walks.
      if (i % 5 === 1 && f.name) {
        const h = Math.min(w * 0.3, w / 2 - 1.35)
        if (q.onRight) sign('name', q.onLeft ? -h : q.right + 1.6, true, 2.4, 0.4)
        if (q.onLeft) sign('name', q.onRight ? h : q.left - 1.6, true, 2.4, 0.4)
      }
      if (i % 5 === 3 && f.numbers.length && w > 3) sign('number', q.onRight === q.onLeft ? 0 : q.onRight ? q.right + 2 : q.left - 2, false, 0.8, 0.4)
    })
    if (row.length > 5 && f.machines) { const q = row[row.length >> 1] + 2.2, d = roofSection(p, stripAt(p, q)).posts.length > 1 ? 0 : 0.7; put('clock', q, d, Math.PI / 2, 2.78) }
  }
  return { fits, signs }
}
