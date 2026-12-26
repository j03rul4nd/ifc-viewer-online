// ─── river-bank ───────────────────────────────────────────────────────────────
// The bank of a mountain river mapped as an area.
//
// A steep valley on a grid of elevation has its river a few metres to one side of the
// mapped one. Held down only inside the mapped water, the ground then stood beside it as
// a wall as high as the hill: a sheet of snow or grass, straight up out of the river.
//
// Here the ground comes up from the water as a bank does: a low step at the edge, then a
// slope that grows steeper until it meets the hill. It only ever takes ground away, and
// where the hill comes down by itself nothing changes. An ESTIMATE, like the river's bed.
//
// Pure, in local metres.

export interface P { x: number; y: number }

/** How far from the water the ground is still a bank, metres. */
export const BANK_M = 16
const CELL = BANK_M

/** The bank over the water at `d` metres from it: 0.35 m at the edge, half as steep as a stair, then as a scree. */
export const bankTopM = (d: number): number => 0.35 + 0.62 * d + 0.034 * d * d

/** The ground with its banks: `levelAt` is the river's surface beside a point. Null without a river. */
export function riverBanks(rivers: ReadonlyArray<{ ring: ReadonlyArray<P>; levelAt: (x: number, y: number) => number }>): ((x: number, y: number, h: number) => number) | null {
  const cells = new Map<string, number[]>(), seg: number[] = [], owner: number[] = []
  rivers.forEach(({ ring }, r) => {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j], b = ring[i], id = owner.length
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue
      owner.push(r); seg.push(a.x, a.y, b.x, b.y)
      for (let cy = Math.floor((Math.min(a.y, b.y) - BANK_M) / CELL); cy <= Math.floor((Math.max(a.y, b.y) + BANK_M) / CELL); cy++) {
        for (let cx = Math.floor((Math.min(a.x, b.x) - BANK_M) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + BANK_M) / CELL); cx++) {
          const k = `${cx},${cy}`, c = cells.get(k)
          if (c) c.push(id); else cells.set(k, [id])
        }
      }
    }
  })
  if (owner.length === 0) return null
  return (x, y, h) => {
    const near = cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)
    if (!near) return h
    let best = BANK_M, of = -1
    for (const id of near) {
      const ax = seg[id * 4], ay = seg[id * 4 + 1], dx = seg[id * 4 + 2] - ax, dy = seg[id * 4 + 3] - ay
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
      const d = Math.hypot(ax + dx * t - x, ay + dy * t - y)
      if (d < best) { best = d; of = owner[id] }
    }
    if (of < 0) return h
    // Eased out to nothing at the far edge, so a high hill is not cut by a line.
    const top = rivers[of].levelAt(x, y) + bankTopM(best), out = Math.max(0, (best - BANK_M * 0.6) / (BANK_M * 0.4))
    return h <= top ? h : top + (h - top) * out * out * (3 - 2 * out)
  }
}
