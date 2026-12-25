// ─── Where a scan goes on a plan ─────────────────────────────────────────────
// A scan brings its metres: only its turn and its place are missing. Its walls
// are tried on the lines of the plan everywhere, and the place is said only when
// it is much better than any other one. It is never put there without a yes.

type XY = readonly [number, number]
export interface ScanFit {
  /** From metres of the scan to metres of the project: turned, then moved. */
  turn: number; x: number; y: number
  /** Of what stands in the scan, how much falls within `ON_M` of a line of the plan: there, and at the next best place. */
  share: number; next: number
}
export const ON_M = 0.05
const COARSE = 0.2, HALF = 0.45, BETTER = 1.25, APART = 0.8, FEW = 60

/** Of all the directions, the one in which the points make the sharpest rows, 0 to 90°. */
export function mainTurn(p: ArrayLike<number>): number {
  let best = 0, most = -1
  const sharp = (a: number): number => { const c = Math.cos(a), s = Math.sin(a), n = [new Map<number, number>(), new Map<number, number>()]; for (let i = 0; i < p.length; i += 2) { const u = Math.floor((p[i] * c + p[i + 1] * s) / 0.05), v = Math.floor((p[i + 1] * c - p[i] * s) / 0.05); n[0].set(u, (n[0].get(u) ?? 0) + 1); n[1].set(v, (n[1].get(v) ?? 0) + 1) } let t = 0; for (const m of n) for (const k of m.values()) t += k * k; return t }
  const look = (from: number, to: number, step: number): void => { for (let d = from; d < to; d += step) { const v = sharp((d * Math.PI) / 180); if (v > most) { most = v; best = d } } }
  look(0, 90, 1); const near = best; look(near - 1, near + 1, 0.1)
  return (best * Math.PI) / 180
}
/** The points along some lines, so that both sides are looked at in the same way. */
export function along(lines: ArrayLike<number>, o: XY, step = 0.1): Float64Array {
  const out: number[] = []
  for (let i = 0; i + 3 < lines.length; i += 4) { const dx = lines[i + 2] - lines[i], dy = lines[i + 3] - lines[i + 1], n = Math.max(1, Math.round(Math.hypot(dx, dy) / step)); for (let k = 0; k <= n; k++) out.push(lines[i] + o[0] + (dx * k) / n, lines[i + 1] + o[1] + (dy * k) / n) }
  return Float64Array.from(out)
}
const thin = (p: ArrayLike<number>, most: number): number[] => { const n = p.length / 2, k = Math.max(1, n / most), out: number[] = []; for (let i = 0; i < n; i += k) { const j = Math.floor(i) * 2; out.push(p[j], p[j + 1]) } return out }

/** Which parts of the plan have a line near, in small squares. */
class Near {
  readonly w: number; readonly h: number; private readonly on: Uint8Array
  constructor(p: ArrayLike<number>, readonly x0: number, readonly y0: number, x1: number, y1: number, readonly step: number, reach: number) {
    this.w = Math.ceil((x1 - x0) / step) + 1; this.h = Math.ceil((y1 - y0) / step) + 1; this.on = new Uint8Array(this.w * this.h); const r = Math.round(reach / step)
    for (let i = 0; i < p.length; i += 2) { const a = Math.floor((p[i] - x0) / step), b = Math.floor((p[i + 1] - y0) / step); for (let q = -r; q <= r; q++) for (let s = -r; s <= r; s++) { const u = a + s, v = b + q; if (u >= 0 && v >= 0 && u < this.w && v < this.h) this.on[v * this.w + u] = 1 } }
  }
  has(x: number, y: number): number { const a = Math.floor((x - this.x0) / this.step), b = Math.floor((y - this.y0) / this.step); return a >= 0 && b >= 0 && a < this.w && b < this.h ? this.on[b * this.w + a] : 0 }
  /** How much of the plan is near a line: what would be right by chance. */
  get part(): number { let n = 0; for (const v of this.on) n += v; return n / this.on.length }
}
const box = (p: ArrayLike<number>): [number, number, number, number] => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.min(b, p[i + 1]); c = Math.max(c, p[i]); d = Math.max(d, p[i + 1]) } return [a, b, c, d] }
const turned = (p: ArrayLike<number>, a: number): Float64Array => { const c = Math.cos(a), s = Math.sin(a), out = new Float64Array(p.length); for (let i = 0; i < p.length; i += 2) { out[i] = p[i] * c - p[i + 1] * s; out[i + 1] = p[i] * s + p[i + 1] * c } return out }

/**
 * `walls`: x, y of what stands in the scan, in metres. Null: too little of it, or
 * no place that is clearly the one. A floor with equal bays has several, and says so with null.
 */
export function fitScan(walls: ArrayLike<number>, floor: { lines: ArrayLike<number>; origin: XY }): ScanFit | null {
  if (walls.length < FEW * 2 || floor.lines.length < 16) return null
  const plan = along(floor.lines, floor.origin), [a, b, c, d] = box(plan), few = thin(walls, 700), many = thin(walls, 6000), size = box(few), reach = Math.hypot(size[2] - size[0], size[3] - size[1])
  // Two hundred metres in squares of 20 cm, with room for a scan that only touches the edge.
  if (c - a > 600 || d - b > 600) return null
  const wide = new Near(plan, a, b, c, d, COARSE, COARSE), fine = new Near(along(floor.lines, floor.origin, 0.02), a - 1, b - 1, c + 1, d + 1, 0.025, ON_M)
  const share = (p: ArrayLike<number>, x: number, y: number, n: Near): number => { let k = 0; for (let i = 0; i < p.length; i += 2) k += n.has(p[i] + x, p[i + 1] + y); return k / (p.length / 2) }
  const found: Array<{ turn: number; x: number; y: number; s: number }> = [], base = mainTurn(thin(plan, 5000)) - mainTurn(thin(walls, 5000))
  const tries: Array<{ turn: number; x: number; y: number; s: number }> = []
  for (let q = 0; q < 4; q++) {
    const turn = base + (q * Math.PI) / 2, p = turned(few, turn), [e, f, g, h] = box(p), step = COARSE * 1.5
    const best: typeof tries = []
    for (let y = b - h + 1; y <= d - f - 1; y += step) for (let x = a - g + 1; x <= c - e - 1; x += step) {
      let k = 0; const need = (best.length > 11 ? best[best.length - 1].s : 0.2) * (p.length / 2), n = p.length / 2
      for (let i = 0; i < p.length; i += 2) { k += wide.has(p[i] + x, p[i + 1] + y); if (k + n - i / 2 < need) break }
      const s = k / n; if (s < 0.2 || (best.length > 11 && s <= best[best.length - 1].s)) continue
      // One for each place: the ones beside it are the same.
      const same = best.findIndex((t) => Math.hypot(t.x - x, t.y - y) < APART); if (same >= 0) { if (best[same].s < s) best[same] = { turn, x, y, s } } else best.push({ turn, x, y, s })
      best.sort((u, v) => v.s - u.s); if (best.length > 12) best.pop()
    }
    tries.push(...best)
  }
  // Also as it comes: a scan made with the coordinates of the project is in its place already.
  tries.push({ turn: 0, x: 0, y: 0, s: 1 })
  for (const t of tries.sort((u, v) => v.s - u.s).slice(0, 24)) {
    let at = { ...t, s: share(turned(few, t.turn), t.x, t.y, fine) }
    // Its middle stays where it is when it turns.
    const mx = (size[0] + size[2]) / 2, my = (size[1] + size[3]) / 2
    for (const [move, tilt] of [[0.1, 0.01], [0.05, 0.005], [0.025, 0.002], [0.0125, 0.001]] as const) for (let again = 0; again < 8; again++) {
      let next = at
      for (const dt of [-tilt, 0, tilt]) { const turn = at.turn + dt, p = turned(few, turn), ox = mx * (Math.cos(at.turn) - Math.cos(turn)) - my * (Math.sin(at.turn) - Math.sin(turn)), oy = mx * (Math.sin(at.turn) - Math.sin(turn)) + my * (Math.cos(at.turn) - Math.cos(turn)); for (const dx of [-move, 0, move]) for (const dy of [-move, 0, move]) { const x = at.x + ox + dx, y = at.y + oy + dy, s = share(p, x, y, fine); if (s > next.s) next = { turn, x, y, s } } }
      if (next === at) break; at = next
    }
    found.push({ ...at, s: share(turned(many, at.turn), at.x, at.y, fine) })
  }
  found.sort((u, v) => v.s - u.s); const top = found[0], mid = (t: typeof top): XY => { const p = turned([(size[0] + size[2]) / 2, (size[1] + size[3]) / 2], t.turn); return [p[0] + t.x, p[1] + t.y] }, [px, py] = mid(top)
  const other = found.find((t) => { const [x, y] = mid(t); return Math.hypot(x - px, y - py) > APART || Math.abs(Math.sin((t.turn - top.turn) / 2)) > 0.1 }), next = other?.s ?? 0
  if (reach < 1 || top.s < HALF || top.s < next * BETTER || top.s < fine.part * 2) return null
  return { turn: Math.atan2(Math.sin(top.turn), Math.cos(top.turn)), x: top.x, y: top.y, share: top.s, next }
}
