// ─── mall-form ────────────────────────────────────────────────────────────────
// WHAT MAKES A SHOPPING CENTRE LOOK LIKE ONE: a long blank box, one or two tall
// glazed ways in with a canopy and a lit sign over them, a strip of skylight down
// the middle of its roof, and the machines that cool it. Along the walls people
// walk past, a ground floor of shops: windows, doors, boards and a canopy.
//
// The outline and the floors are the map's. Where the doors are, the skylight
// and the plant are ESTIMATES: the doors go in the longest free walls, on
// opposite sides. The sign says nothing: a brand would be somebody's.
//
// PURE: metres round the building's centre in, triangles out.

import { hallWalls } from './hall-wall'
import { mainAxis, type P2, type RGB } from './building-soup'
import { SkinSoup } from './skin-soup'
import { within } from './parking-bays'

const GLASS: RGB = [0.040, 0.055, 0.068]
const GLASS_HIGH: RGB = [0.075, 0.115, 0.150]
const MULLION: RGB = [0.45, 0.46, 0.47]
const CANOPY: RGB = [0.10, 0.105, 0.115]
const SIGN: RGB = [0.66, 0.66, 0.63]
const DOOR: RGB = [0.02, 0.022, 0.026]
const PLANT: RGB = [0.35, 0.36, 0.36]
const PLANT_DARK: RGB = [0.09, 0.095, 0.10]

export interface MallShape {
  ring: ReadonlyArray<P2>
  holes: ReadonlyArray<ReadonlyArray<P2>>
  /** Street level to the roof deck, and to the top of the wall, metres. */
  deckM: number
  topM: number
  /** Draw what stands on the roof: not on a deck cars park on, nor under a tower. */
  roof: boolean
  /** Does something stand against this side? */
  blocked(a: P2, b: P2): boolean
  /** The street at a point, metres over the building's own ground. */
  groundM(p: P2): number
  /** What a wall looks at: 0 nothing, 3 an avenue (mall-kinds). Without it, no shops. */
  street?(a: P2, b: P2): number
  seed?: number
  /** Garages, docks and mapped shops with fronts of their own: nothing goes over them. */
  doors?: ReadonlyArray<P2 & { r: number }>
  /** Near enough for piers, doors and the canopy. */
  fine?: boolean
}

interface Side { a: P2; b: P2; l: number; n: P2 }

/** The walls that get an entrance: the longest free one, and the longest that looks away from it. */
export function entranceSides(m: Pick<MallShape, 'ring' | 'blocked'>): Side[] {
  const sides = m.ring.map((a, i): Side => {
    const b = m.ring[(i + 1) % m.ring.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { a, b, l, n: { x: (b.y - a.y) / l, y: -(b.x - a.x) / l } }
  }).filter((s) => s.l > 16 && !m.blocked(s.a, s.b)
    // A wall of a notch looks at another wall.
    && [6, 14].every((d) => !within({ x: (s.a.x + s.b.x) / 2 + s.n.x * d, y: (s.a.y + s.b.y) / 2 + s.n.y * d }, m.ring)))
    .sort((p, q) => q.l - p.l)
  const first = sides[0], second = first && sides.find((s) => s.n.x * first.n.x + s.n.y * first.n.y < -0.3)
  return [first, second].filter((s): s is Side => !!s)
}

export function mallForm(m: MallShape): SkinSoup {
  const out = new SkinSoup(), ways = entranceSides(m)
  // Clad first: what hangs on a wall stands before it. A hall nobody looked at the streets of keeps its plain walls.
  const shop = !!m.street && m.topM > 4.4
  if (m.street) hallWalls(out, m, (s) => shop && s.l >= 6 && m.street!(s.a, s.b) >= STREET, ways)
  for (const s of ways) entrance(out, m, s)
  if (shop) shops(out, m, ways)
  if (m.roof) roof(out, m)
  out.pad()
  return out
}

/** Boards over the shops: quiet, and none of them somebody's. */
const BOARDS: ReadonlyArray<RGB> = [[0.10, 0.105, 0.115], [0.50, 0.49, 0.46], [0.24, 0.20, 0.16], [0.32, 0.33, 0.34], [0.11, 0.16, 0.15], [0.20, 0.07, 0.06], [0.42, 0.30, 0.12], [0.09, 0.13, 0.22], [0.36, 0.13, 0.07], [0.16, 0.22, 0.13]]
const PIER: RGB = [0.52, 0.51, 0.48], RISER: RGB = [0.20, 0.20, 0.195]
/** A shop's share of the wall, metres, and how much of a street makes one worth its rent. */
const SHOP_M = 7.5, STREET = 0.55

/** The stretches of a wall from `from` to `to` that nothing in `cuts` takes. */
export function freeStretches(from: number, to: number, cuts: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let at = from
  for (const [a, b] of [...cuts].sort((p, q) => p[0] - q[0])) {
    if (a > at) out.push([at, Math.min(a, to)])
    at = Math.max(at, b)
    if (at >= to) return out
  }
  if (to > at) out.push([at, to])
  return out
}

/** Units of a row, no two centres let alike: narrow ones, and now and then one of three bays. They add up to the row. */
export function shopWidths(l: number, seed: number): number[] {
  const share: number[] = []
  for (let sum = 0, k = 0; sum < l - SHOP_M * 0.45; k++) { const v = ((seed * 7919 + k * 104729) % 997) / 997, w = SHOP_M * (v < 0.4 ? 0.7 : v < 0.8 ? 1 : 1.9); share.push(w); sum += w }
  if (!share.length) share.push(l)
  const all = share.reduce((a, w) => a + w, 0)
  return share.map((w) => (w * l) / all)
}

/** A ground floor of shops along the walls that look at a street, each on the level of the pavement before it. */
function shops(out: SkinSoup, m: MallShape, ways: ReadonlyArray<Side>): void {
  m.ring.forEach((a, i) => {
    const b = m.ring[(i + 1) % m.ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 6 || m.blocked(a, b) || m.street!(a, b) < STREET) return
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: u.y, y: -u.x }
    const at = (t: number, d: number): P2 => ({ x: a.x + u.x * t + n.x * d, y: a.y + u.y * t + n.y * d })
    const cuts: Array<[number, number]> = []
    if (ways.some((s) => s.a === a)) { const w = Math.min(14, l * 0.4) / 2 + 0.9; cuts.push([l / 2 - w, l / 2 + w]) }
    for (const d of m.doors ?? []) {
      const x = d.x - a.x, y = d.y - a.y, t = x * u.x + y * u.y
      if (Math.abs(x * n.x + y * n.y) < 1.5 && t > -d.r && t < l + d.r) cuts.push([t - d.r, t + d.r])
    }
    for (const [from, to] of freeStretches(0.5, l - 0.5, cuts)) {
      if (to - from < 3.6) continue
      const widths = shopWidths(to - from, (m.seed ?? 0) + i * 31)
      widths.reduce((t, w, k) => { shop(out, m, at, u, t, w, (m.seed ?? 0) + i * 31 + k, k === widths.length - 1); return t + w }, from)
    }
  })
}

function shop(out: SkinSoup, m: MallShape, at: (t: number, d: number) => P2, u: P2, t: number, w: number, seed: number, last: boolean): void {
  const g = [0, w / 2, w].map((x) => m.groundM(at(t + x, 0.8))), z = Math.max(...g) + 0.28, low = Math.min(...g) - 0.2
  const sill = z + 0.32, head = Math.min(z + 3.7, m.topM - 0.9), top = Math.min(z + 4.75, m.topM - 0.2), c = t + w / 2, tone = BOARDS[(seed * 7 + (seed >> 3)) % BOARDS.length]
  if (head - sill < 2) return
  out.wall(at(t, 0.13), at(t + w, 0.13), low, sill, RISER)
  out.face(at(t, 0.13), at(t + w, 0.13), sill, head, { kind: 'display', tone: MULLION, p: 2.4, seed })
  out.box(at(c, 0.19), u, w / 2, 0.19, head, top, tone)
  if (!m.fine) return
  for (const e of last ? [0, w] : [0]) out.box(at(t + e, 0.24), u, 0.24, 0.24, low, top + 0.12, PIER)
  // A plain lit strip where the name would be, and the canopy one walks under.
  const v = (seed * 37 + 11) % 5, long = Math.min(2.6, w * (0.14 + 0.05 * v)), off = v === 2 ? -w * 0.22 : v === 4 ? w * 0.18 : 0
  out.box(at(c + off, 0.4), u, long, 0.04, head + 0.42, head + 0.62 + 0.07 * (v % 3), SIGN)
  // A canopy of the centre, or an awning the shop put up; some have neither.
  if (v === 1) {
    const z0 = head - 0.05, p = at(t + 0.2, 0.38), q = at(t + w - 0.2, 0.38), r = at(t + w - 0.2, 1.68), x = at(t + 0.2, 1.68)
    out.quad([x.x, x.y, z0 - 0.55], [r.x, r.y, z0 - 0.55], [q.x, q.y, z0 + 0.05], [p.x, p.y, z0 + 0.05], tone, mixed(tone))
    out.quad([p.x, p.y, z0 + 0.02], [q.x, q.y, z0 + 0.02], [r.x, r.y, z0 - 0.58], [x.x, x.y, z0 - 0.58], PIER)
    out.wall(x, r, z0 - 0.78, z0 - 0.55, tone)
  } else if (v !== 3) out.box(at(c, 1.05), u, w / 2, 0.95, head - 0.02, head + 0.12, CANOPY)
  if (v === 1 || v === 3) return door(out, at, u, c, w, z, seed)
  const [p, q, r, s] = [at(t, 0.1), at(t + w, 0.1), at(t + w, 2), at(t, 2)]
  out.quad([p.x, p.y, head - 0.03], [q.x, q.y, head - 0.03], [r.x, r.y, head - 0.03], [s.x, s.y, head - 0.03], PIER)
  door(out, at, u, c, w, z, seed)
}

const mixed = (t: RGB): RGB => [t[0] * 0.8 + 0.12, t[1] * 0.8 + 0.12, t[2] * 0.8 + 0.12]

function door(out: SkinSoup, at: (t: number, d: number) => P2, u: P2, c: number, w: number, z: number, seed: number): void {
  // The door: two leaves of glass in a frame, down to the pavement, to one side of the window.
  const d = c + (seed % 2 ? 1 : -1) * w * 0.24
  out.face(at(d - 0.95, 0.16), at(d + 0.95, 0.16), z + 0.02, z + 2.45, { kind: 'display', tone: MULLION, p: 1.9, seed: seed + 57 })
  for (const k of [-1, 0, 1]) out.box(at(d + k * 0.95, 0.22), u, 0.045, 0.05, z, z + 2.5, MULLION)
  out.box(at(d, 0.22), u, 0.99, 0.05, z + 2.42, z + 2.52, MULLION)
}

function entrance(out: SkinSoup, m: MallShape, s: Side): void {
  const u = { x: (s.b.x - s.a.x) / s.l, y: (s.b.y - s.a.y) / s.l }
  const w = Math.min(14, s.l * 0.4), h = Math.min(m.topM - 0.6, 9.5), deep = 1.3, mid = s.l / 2
  if (h < 3.4) return
  const at = (t: number, d: number): P2 => ({ x: s.a.x + u.x * (mid + t) + s.n.x * d, y: s.a.y + u.y * (mid + t) + s.n.y * d })
  const z0 = m.groundM(at(0, deep)) + 0.28, top = z0 + h, foot = Math.min(z0, m.groundM(at(-w / 2, deep)), m.groundM(at(w / 2, deep))) - 0.2
  const v = (p: P2, z: number): [number, number, number] => [p.x, p.y, z]
  const bays = Math.max(3, Math.round(w / 2.4)), rows = Math.max(2, Math.round(h / 2.6))
  // The glass box, darker below where one looks into the hall.
  out.quad(v(at(-w / 2, deep), z0), v(at(w / 2, deep), z0), v(at(w / 2, deep), top), v(at(-w / 2, deep), top), GLASS, GLASS_HIGH)
  for (const k of [-1, 1]) {
    const p = at((k * w) / 2, k > 0 ? deep : 0), q = at((k * w) / 2, k > 0 ? 0 : deep)
    out.quad(v(p, z0), v(q, z0), v(q, top), v(p, top), GLASS, GLASS_HIGH)
  }
  out.quad(v(at(-w / 2, 0), top), v(at(-w / 2, deep), top), v(at(w / 2, deep), top), v(at(w / 2, 0), top), CANOPY)
  out.wall(at(-w / 2 - 0.3, deep + 0.04), at(w / 2 + 0.3, deep + 0.04), foot, z0, CANOPY)
  for (let i = 0; i <= bays; i++) out.box(at(-w / 2 + (w * i) / bays, deep + 0.03), u, 0.045, 0.06, z0, top, MULLION)
  for (let r = 1; r <= rows; r++) out.box(at(0, deep + 0.03), u, w / 2, 0.05, z0 + (h * r) / rows - 0.09, z0 + (h * r) / rows, MULLION)
  // Doors in the middle bays, a canopy over them, a band of light where the name would be.
  const d = Math.min(w * 0.42, 5.2)
  // Through them one sees the hall, lit.
  out.box(at(0, deep + 0.05), u, d / 2, 0.05, z0, z0 + 2.4, DOOR)
  out.face(at(-d / 2, deep + 0.11), at(d / 2, deep + 0.11), z0, z0 + 2.4, { kind: 'display', tone: MULLION, p: 9, seed: m.seed ?? 5 })
  for (let i = 0; i <= 4; i++) out.box(at(-d / 2 + (d * i) / 4, deep + 0.12), u, 0.035, 0.035, z0, z0 + 2.4, MULLION)
  const over = z0 + Math.min(3.1, h - 0.4)
  out.box(at(0, deep + 1.2), u, w / 2 + 0.6, 1.25, over, over + 0.22, CANOPY)
  if (h > 5.4) out.box(at(0, deep + 0.16), u, Math.min(w * 0.36, 4.6), 0.1, over + 0.9, over + 1.75, SIGN)
}

/** Skylight and plant, each only where the roof under it is there. */
function roof(out: SkinSoup, m: MallShape): void {
  const u = mainAxis(m.ring), n = { x: -u.y, y: u.x }, s = m.ring.map((p) => p.x * u.x + p.y * u.y), t = m.ring.map((p) => p.x * n.x + p.y * n.y)
  const s0 = Math.min(...s), s1 = Math.max(...s), t0 = Math.min(...t), t1 = Math.max(...t)
  if (t1 - t0 < 20 || s1 - s0 < 30) return
  const at = (a: number, b: number): P2 => ({ x: u.x * a + n.x * b, y: u.y * a + n.y * b })
  const on = (a: number, b: number, r: number): boolean => [[0, 0], [-r, -r], [r, -r], [r, r], [-r, r]].every(([i, j]) => {
    const p = at(a + i, b + j)
    return within(p, m.ring) && !m.holes.some((h) => within(p, h))
  })
  const z = m.deckM, half = 2.6, rise = 1.5
  // The line down the building with the longest run of roof under it.
  let best = { t: 0, from: 0, to: 0 }
  for (let k = 1; k < 8; k++) {
    const b = t0 + ((t1 - t0) * k) / 8
    let from = NaN
    for (let a = s0; a <= s1 + 2; a += 2) {
      const good = a <= s1 && on(a, b, 4)
      if (good && Number.isNaN(from)) from = a
      if (!good && !Number.isNaN(from)) {
        const off = Math.abs(k - 4) * 3
        if (a - from - off > best.to - best.from) best = { t: b, from, to: a - 2 }
        from = NaN
      }
    }
  }
  const run = Math.min(90, (best.to - best.from) * 0.72), mid = (best.from + best.to) / 2
  if (run > 14) {
    const parts = Math.max(3, Math.round(run / 3))
    for (let i = 0; i < parts; i++) {
      const a = mid - run / 2 + (run * i) / parts, b = a + run / parts - 0.16
      for (const k of [1, -1]) {
        const e0 = at(a, best.t + k * half), e1 = at(b, best.t + k * half), r0 = at(a, best.t), r1 = at(b, best.t)
        const [p, q, x, y] = k > 0 ? [e1, e0, r0, r1] : [e0, e1, r1, r0]
        out.quad([p.x, p.y, z + 0.5], [q.x, q.y, z + 0.5], [x.x, x.y, z + 0.5 + rise], [y.x, y.y, z + 0.5 + rise], GLASS, GLASS_HIGH)
      }
    }
    out.box(at(mid, best.t), u, run / 2 + 0.2, half + 0.15, z, z + 0.5, MULLION, PLANT_DARK)
    for (const e of [-1, 1]) {
      const c = at(mid + (e * run) / 2, best.t), l = at(mid + (e * run) / 2, best.t - half * e), r = at(mid + (e * run) / 2, best.t + half * e)
      out.tri([l.x, l.y, z + 0.5], [r.x, r.y, z + 0.5], [c.x, c.y, z + 0.5 + rise], [u.x * e, u.y * e, 0], GLASS_HIGH)
    }
  }
  // Rows of coolers beside it, on the side with more room.
  const side = best.t - t0 > t1 - best.t ? -1 : 1
  let made = 0
  for (let row = 0; row < 2; row++) for (let a = mid - run / 2; a < mid + run / 2 && made < 10; a += 7.5) {
    const b = best.t + side * (half + 5 + row * 5.5)
    if ((Math.round(a / 7.5) + row) % 3 === 0 || !on(a, b, 2.6)) continue
    made++
    const c = at(a, b)
    out.box(c, u, 2.3, 1.1, z + 0.25, z + 2.1, PLANT, PLANT_DARK)
    for (const k of [-1.1, 1.1]) out.box(at(a + k, b), u, 0.7, 0.7, z + 2.1, z + 2.32, PLANT_DARK)
  }
}
