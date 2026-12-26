// ─── masonry-front ────────────────────────────────────────────────────────────
// THE STONE BANKS OF A TREATY PORT. A row of offices put up between 1890 and 1940, in
// granite or in cement made to look like it: a heavy base, a giant order of columns or
// pilasters over three or four floors, a cornice one can see from across the river, an
// attic storey over it, and something in the middle of the roof line. The windows are
// the shader's; what is built here is what throws a shadow.
//
// Which building it is comes from the map (listed or dated, its floors counted). The
// order, the cornice and the crown are the usual ones of the type, an ESTIMATE, picked
// by the building's own number so that no two neighbours need agree.
//
// PURE: metres round the building's centre in, triangles out.

import { Soup, insetRing, type P2, type RGB } from './building-soup'
import { facadeRuns } from './facade-runs'
import type { FacadeTypology } from './building-mesh'

export interface MasonryForm {
  /** Where it looks: the side with the most air before it, unit vector east and north. */
  front?: P2
  /** A corner turret or the clock tower of a bigger one, mapped on its own. */
  turret?: boolean
  clock?: boolean
  /** From the thirties, or taller than an order of columns can carry: piers and steps. */
  deco?: boolean
}

export const MASONRY_TYPOLOGY: FacadeTypology = {
  palette: [[0.72, 0.68, 0.60], [0.66, 0.63, 0.57], [0.77, 0.72, 0.62], [0.62, 0.60, 0.56], [0.74, 0.66, 0.55]],
  roofTones: [[0.44, 0.43, 0.42], [0.40, 0.39, 0.38], [0.48, 0.45, 0.41]],
  shutterTone: [0.20, 0.19, 0.17],
  groundFloorM: 5.6, storeyM: 4.1, bayM: 3.9, windowWidthM: 1.75, balconyProbability: 0, rhythms: [1],
}
/** Floor to floor, metres: a banking hall below, tall offices above. */
export const MASONRY_STOREY_M = 4.15

export interface MasonryShape {
  ring: ReadonlyArray<P2>
  topM: number
  /** The storeys the windows were fitted to. */
  groundFloorM: number
  storeyM: number
  bayM: number
  tone: RGB
  /** Seeds what the map does not say. */
  seed: number
  /** Something stands against this side. */
  blocked(a: P2, b: P2): boolean
}

const k3 = (t: RGB, k: number): RGB => [Math.min(1, t[0] * k), Math.min(1, t[1] * k), Math.min(1, t[2] * k)]
const DARK: RGB = [0.030, 0.028, 0.027]
const COPPER: RGB = [0.20, 0.335, 0.27]
const LEAD: RGB = [0.24, 0.25, 0.26]
const DIAL: RGB = [0.80, 0.78, 0.70]

/** One front drawn in ten pieces is one front: a point the wall goes straight through is dropped. */
export function straightened(ring: ReadonlyArray<P2>, within = 0.05): ReadonlyArray<P2> {
  const out = ring.filter((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], ux = p.x - a.x, uy = p.y - a.y, vx = b.x - p.x, vy = b.y - p.y
    return Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) > within
  })
  return out.length >= 3 ? out : ring
}

export function masonryFront(shape: MasonryShape, f: MasonryForm): Soup {
  const m = { ...shape, ring: straightened(shape.ring) }
  const s = new Soup(), n = m.ring.length, blocked = m.ring.map((p, i) => m.blocked(p, m.ring[(i + 1) % n]))
  const runs = facadeRuns(m.ring, 1, (i) => blocked[i]), free = (i: number): boolean => !runs[i].party && runs[i].lengthM > 2
  const storeys = Math.max(0, Math.round((m.topM - 0.9 - m.groundFloorM) / Math.max(1, m.storeyM)))
  const lines = (k: number): number => m.groundFloorM + k * m.storeyM
  // An attic storey over the cornice, where there are floors enough.
  const cornice = f.deco || storeys < 3 ? m.topM - 0.5 : lines(storeys - 1)
  const stone = k3(m.tone, 1.04), pale = k3(m.tone, 1.12), under = k3(m.tone, 0.62)

  /** A moulding along every free side, its corners mitred: `[out, z]` from the bottom up. */
  const band = (profile: ReadonlyArray<readonly [number, number]>): void => {
    const rings = profile.map(([d]) => (d ? insetRing(m.ring, -d) : m.ring))
    for (let i = 0; i < n; i++) {
      if (!free(i)) continue
      const j = (i + 1) % n, p0 = m.ring[i], p1 = m.ring[j], l = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1, nx = (p1.y - p0.y) / l, ny = -(p1.x - p0.x) / l
      // Mitred with the next side, cut square where that one belongs to a neighbour.
      const A = (k: number): P2 => (free((i + n - 1) % n) ? rings[k][i] : { x: p0.x + nx * profile[k][0], y: p0.y + ny * profile[k][0] })
      const B = (k: number): P2 => (free(j) ? rings[k][j] : { x: p1.x + nx * profile[k][0], y: p1.y + ny * profile[k][0] })
      for (let k = 0; k + 1 < profile.length; k++) {
        const a = A(k), b = B(k), c = B(k + 1), d = A(k + 1), z0 = profile[k][1], z1 = profile[k + 1][1]
        const t = profile[k + 1][0] > profile[k][0] + 0.1 && z1 - z0 < 0.35 ? under : z1 - z0 < 0.02 ? pale : stone
        s.quad([a.x, a.y, z0], [b.x, b.y, z0], [c.x, c.y, z1], [d.x, d.y, z1], t)
      }
      // Where the moulding stops at a neighbour it has an end.
      for (const [at, next, sign] of [[i, (i + n - 1) % n, 1], [j, j, -1]] as const) if (!free(next)) for (let k = 0; k + 1 < profile.length; k++) {
        const o = m.ring[at], a = sign > 0 ? A(k) : B(k), b = sign > 0 ? A(k + 1) : B(k + 1), p: [number, number, number] = [o.x, o.y, profile[k][1]], q: [number, number, number] = [a.x, a.y, profile[k][1]], r: [number, number, number] = [b.x, b.y, profile[k + 1][1]], t: [number, number, number] = [o.x, o.y, profile[k + 1][1]]
        if (sign > 0) s.quad(p, q, r, t, stone); else s.quad(q, p, t, r, stone)
      }
    }
  }

  band([[0.02, -0.4], [0.2, -0.4], [0.2, 1.15], [0.02, 1.25]])
  if (f.deco) band([[0.02, m.topM - 0.75], [0.3, m.topM - 0.55], [0.3, m.topM + 0.1], [0.02, m.topM + 0.11]])
  else {
    band([[0.02, m.groundFloorM - 0.42], [0.3, m.groundFloorM - 0.3], [0.38, m.groundFloorM - 0.02], [0.02, m.groundFloorM]])
    const out = Math.min(1.15, 0.55 + m.topM * 0.018)
    band([[0.02, cornice - 1.0], [0.16, cornice - 0.95], [0.16, cornice - 0.45], [out * 0.55, cornice - 0.36], [out, cornice - 0.2], [out, cornice + 0.04], [0.02, cornice + 0.06]])
    if (cornice < m.topM - 1.5) band([[0.02, m.topM - 0.7], [0.36, m.topM - 0.5], [0.42, m.topM - 0.28], [0.02, m.topM - 0.27]])
  }

  // ── Piers between the windows, and the order of the front ─────────────────────
  const order = f.deco || f.turret ? -1 : m.seed % 3
  let best: { i: number; l: number; score: number } | null = null
  for (let i = 0; i < n; i++) {
    const a = m.ring[i], b = m.ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (!free(i) || l < 9) continue
    const nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l, score = Math.min(l, 40) * (f.front ? 0.15 + Math.max(0, nx * f.front.x + ny * f.front.y) ** 2 : 1)
    if (!best || score > best.score) best = { i, l, score }
  }
  for (let i = 0; i < n; i++) {
    if (!free(i)) continue
    const a = m.ring[i], b = m.ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y), run = runs[i]
    if (l < 0.6) continue
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, nn = { x: u.y, y: -u.x }
    const P = (x: number, d: number): P2 => ({ x: a.x + u.x * x + nn.x * d, y: a.y + u.y * x + nn.y * d })
    const bays = Math.max(1, Math.floor(run.lengthM / m.bayM + 0.35)), bay = run.lengthM / bays, half = Math.max(0.3, Math.min(0.72, (bay - 1.9) * 0.36))
    const z0 = f.deco ? 1.2 : m.groundFloorM, z1 = f.deco ? m.topM - 0.7 : cornice - 1
    if (z1 - z0 < 3) continue
    const isFront = best?.i === i, central = isFront && order < 2 ? Math.min(bays - 2, bays > 8 ? 7 : bays - 2) : 0, from = (bays - central) / 2
    for (let k = 0; k <= bays; k++) {
      const x = k * bay - run.u0
      if (x < -0.01 || x > l + 0.01) continue
      const px = Math.max(half + 0.02, Math.min(l - half - 0.02, x)), column = central >= 3 && k >= Math.floor(from) && k <= Math.ceil(from + central)
      if (column) { orderColumn(s, P(px, 0.52), u, Math.min(0.55, 0.3 + (z1 - z0) * 0.022), z0, z1, pale); continue }
      s.box(P(px, 0.09), u, half, 0.11, z0, z1, stone)
      if (!f.deco) { s.box(P(px, 0.13), u, half + 0.1, 0.17, z1 - 0.55, z1, pale); s.box(P(px, 0.05), u, half + 0.08, 0.09, 1.2, z0 - 0.42, k3(stone, 0.95)) }
    }
    // Under the columns the floor of the order steps out, and over them the cornice does.
    if (central >= 3) {
      const x0 = Math.floor(from) * bay - run.u0 - 0.9, x1 = Math.ceil(from + central) * bay - run.u0 + 0.9, c = P((x0 + x1) / 2, 0.5), hu = Math.min(l, x1 - x0) / 2
      s.box(c, u, hu, 0.62, m.groundFloorM - 0.55, m.groundFloorM + 0.02, pale)
      s.box(c, u, hu, 0.66, z1 - 0.02, cornice + 0.3, stone, pale)
      if (order === 0) pediment(s, c, u, hu, 0.72, cornice + 0.3, Math.min(3.6, hu * 0.3), stone, pale)
    }
    if (isFront && !f.turret) {
      const hu = Math.min(l * 0.24, 7), w = Math.min(2, bay * 0.42), mid = P((Math.round(bays / 2 - 0.5) + 0.5) * bay - run.u0, 0)
      portal(s, mid, u, nn, w, Math.min(m.groundFloorM - 0.6, 4.7), pale)
      if (f.deco) {
        // The crown goes up in steps, on the front only.
        for (const [q, h] of [[1, 1.6], [0.66, 3], [0.34, 4.6]] as const) s.box(P(l / 2, -1.2), u, hu * 1.25 * q, 1.35, m.topM - 0.4, m.topM + h, stone, pale)
      } else if (order === 1) {
        s.box(P(l / 2, -1.3), u, hu, 1.45, m.topM - 0.4, m.topM + 2.6, stone, pale); s.box(P(l / 2, -1.3), u, hu + 0.3, 1.7, m.topM + 2.6, m.topM + 2.95, pale)
        pediment(s, P(l / 2, -1.3), u, hu * 0.5, 1.5, m.topM + 2.95, 1.5, stone, pale)
      } else if (order === 2) for (const x of [Math.min(3.4, l / 5), l - Math.min(3.4, l / 5)]) cupola(s, P(x, -3), 2.1, m.topM - 0.6, stone, pale, m.seed % 2 ? COPPER : LEAD)
    }
    if (f.clock && l > 4) clock(s, P(l / 2, 0.06), u, nn, Math.min(1.5, l * 0.24), m.topM - Math.min(3.4, l * 0.5))
  }
  if (f.turret) turretTop(s, m.ring, m.topM, stone, pale)
  // The parapet over the cornice, between short posts: seen against the sky.
  if (!f.turret && !f.deco) for (let i = 0; i < n; i++) {
    if (!free(i)) continue
    const a = m.ring[i], b = m.ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
    if (l < 3) continue
    const posts = Math.max(1, Math.round(l / (m.bayM * 1.5)))
    for (let k = 0; k <= posts; k++) { const x = Math.max(0.35, Math.min(l - 0.35, (l * k) / posts)); s.box({ x: a.x + u.x * x - u.y * 0.35, y: a.y + u.y * x + u.x * 0.35 }, u, 0.34, 0.33, m.topM - 0.3, m.topM + 0.85, pale) }
  }
  return s
}

/** One column of a giant order: base, a shaft that thins, capital. */
function orderColumn(s: Soup, c: P2, u: P2, r: number, z0: number, z1: number, t: RGB): void {
  const sides = 10, h0 = z0 + 0.55, h1 = z1 - r * 1.7
  s.box(c, u, r * 1.35, r * 1.35, z0, z0 + 0.3, t); s.box(c, u, r * 1.18, r * 1.18, z0 + 0.3, h0, t)
  const ring = (q: number): P2[] => Array.from({ length: sides }, (_, i) => ({ x: c.x + Math.cos((i / sides) * 6.28319) * q, y: c.y + Math.sin((i / sides) * 6.28319) * q }))
  const a = ring(r), b = ring(r * 0.84), d = ring(r * 1.3)
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, q = (p: P2, z: number): [number, number, number] => [p.x, p.y, z]
    s.quad(q(a[i], h0), q(a[j], h0), q(b[j], h1), q(b[i], h1), i % 2 ? t : k3(t, 0.94)); s.quad(q(b[i], h1), q(b[j], h1), q(d[j], z1 - r * 0.5), q(d[i], z1 - r * 0.5), k3(t, 0.9))
  }
  s.box(c, u, r * 1.4, r * 1.4, z1 - r * 0.5, z1, t)
}

function pediment(s: Soup, c: P2, u: P2, hu: number, hv: number, z: number, h: number, t: RGB, edge: RGB): void {
  const at = (i: number, j: number, q: number): [number, number, number] => [c.x + u.x * hu * i - u.y * hv * j, c.y + u.y * hu * i + u.x * hv * j, q]
  for (const j of [-1, 1]) {
    const a = at(-1, j * 0.82, z), b = at(1, j * 0.82, z), top = at(0, j * 0.82, z + h * 0.86)
    if (j < 0) s.tri(a, b, top, [u.y, -u.x, 0], k3(t, 0.84)); else s.tri(b, a, top, [-u.y, u.x, 0], k3(t, 0.84))
  }
  for (const i of [-1, 1]) {
    const lo0 = at(i * 1.06, -1.15, z - 0.05), lo1 = at(i * 1.06, 1.15, z - 0.05), hi0 = at(0, -1.15, z + h), hi1 = at(0, 1.15, z + h), dn = (p: [number, number, number]): [number, number, number] => [p[0], p[1], p[2] - 0.42]
    if (i > 0) { s.quad(lo0, lo1, hi1, hi0, edge); s.quad(dn(lo0), lo0, hi0, dn(hi0), edge); s.quad(lo1, dn(lo1), dn(hi1), hi1, edge) }
    else { s.quad(lo1, lo0, hi0, hi1, edge); s.quad(lo0, dn(lo0), dn(hi0), hi0, edge); s.quad(dn(lo1), lo1, hi1, dn(hi1), edge) }
  }
}

/** The way in: an arch in a frame that stands out of the wall, dark inside. */
function portal(s: Soup, c: P2, u: P2, n: P2, half: number, h: number, t: RGB): void {
  const P = (x: number, z: number, d: number): [number, number, number] => [c.x + u.x * x + n.x * d, c.y + u.y * x + n.y * d, z]
  const flat = (x: number, d: number): P2 => ({ x: c.x + u.x * x + n.x * d, y: c.y + u.y * x + n.y * d })
  for (const k of [-1, 1]) s.box(flat(k * (half + 0.45), 0.3), u, 0.4, 0.32, -0.3, h + 0.3, t)
  s.box(flat(0, 0.36), u, half + 1.05, 0.42, h + 0.3, h + 0.85, t)
  const spring = h - half, m = P(0, 0, 0.12), arc = Array.from({ length: 9 }, (_, i) => { const w = Math.PI * (1 - i / 8); return [Math.cos(w) * half, spring + Math.sin(w) * half] as const })
  const pts = [[-half, 0] as const, ...arc, [half, 0] as const]
  for (let i = 0; i + 1 < pts.length; i++) s.tri(m, P(pts[i + 1][0], pts[i + 1][1], 0.12), P(pts[i][0], pts[i][1], 0.12), [n.x, n.y, 0], DARK)
  // The spandrels over the arch, in the plane of the frame.
  for (let i = 0; i + 1 < arc.length; i++) s.quad(P(arc[i][0], arc[i][1], 0.2), P(arc[i + 1][0], arc[i + 1][1], 0.2), P(arc[i + 1][0], h + 0.3, 0.2), P(arc[i][0], h + 0.3, 0.2), t)
}

function domeOver(s: Soup, c: P2, r: number, z: number, h: number, t: RGB, sides = 10): void {
  const P = (k: number, i: number): [number, number, number] => { const w = (i / sides) * 6.28319, q = (k / 4) * (Math.PI / 2); return [c.x + Math.cos(w) * r * Math.cos(q), c.y + Math.sin(w) * r * Math.cos(q), z + Math.sin(q) * h] }
  for (let k = 0; k < 4; k++) for (let i = 0; i < sides; i++) s.quad(P(k, i), P(k, i + 1), P(k + 1, i + 1), P(k + 1, i), i % 2 ? t : k3(t, 0.9))
  s.box(c, { x: 1, y: 0 }, r * 0.09, r * 0.09, z + h - 0.1, z + h + r * 0.9, k3(t, 0.7))
}

function cupola(s: Soup, c: P2, r: number, z: number, t: RGB, pale: RGB, roof: RGB): void {
  const u = { x: 1, y: 0 }
  const ring = (q: number): P2[] => Array.from({ length: 8 }, (_, i) => ({ x: c.x + Math.cos((i / 8) * 6.28319) * q, y: c.y + Math.sin((i / 8) * 6.28319) * q }))
  const drum = ring(r * 0.72), lip = ring(r)
  s.box(c, u, r * 1.05, r * 1.05, z, z + 1.7, t, pale)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    s.wall(drum[i], drum[j], z + 1.7, z + 4.2, DARK)
    s.box(ring(r * 0.86)[i], u, 0.18, 0.18, z + 1.7, z + 4.2, pale)
    s.wall(lip[i], lip[j], z + 4.2, z + 4.6, pale)
  }
  s.flat(lip, lip.slice(2).map((_, i) => [0, i + 1, i + 2]), z + 4.6, pale); s.flat(lip, lip.slice(2).map((_, i) => [0, i + 1, i + 2]), z + 4.2, t, true)
  domeOver(s, c, r * 0.86, z + 4.6, r * 1.02, roof)
}

function clock(s: Soup, c: P2, u: P2, n: P2, r: number, z: number): void {
  const disc = (q: number, d: number, t: RGB): void => {
    const P = (i: number): [number, number, number] => { const w = (i / 16) * 6.28319; return [c.x + u.x * Math.cos(w) * q + n.x * d, c.y + u.y * Math.cos(w) * q + n.y * d, z + Math.sin(w) * q] }
    for (let i = 0; i < 16; i++) s.tri([c.x + n.x * d, c.y + n.y * d, z], P(i), P(i + 1), [n.x, n.y, 0], t)
  }
  disc(r * 1.16, 0.05, DARK); disc(r, 0.09, DIAL)
  for (const [w, l, t] of [[2.2, 0.55, 0.075], [0.55, 0.8, 0.05]] as const) {
    const e = { x: Math.cos(w), z: Math.sin(w) }, P = (a: number, b: number): [number, number, number] => { const x = e.x * a - e.z * b; return [c.x + u.x * x + n.x * 0.13, c.y + u.y * x + n.y * 0.13, z + e.z * a + e.x * b] }
    s.quad(P(0, -t * r), P(l * r, -t * r), P(l * r, t * r), P(0, t * r), DARK)
  }
}

/** Over a turret: a cornice's worth of steps, a lantern with a small dome. */
function turretTop(s: Soup, ring: ReadonlyArray<P2>, z: number, t: RGB, pale: RGB): void {
  const c = { x: ring.reduce((q, p) => q + p.x, 0) / ring.length, y: ring.reduce((q, p) => q + p.y, 0) / ring.length }
  const r = Math.sqrt(Math.abs(ring.reduce((q, p, i) => { const b = ring[(i + 1) % ring.length]; return q + p.x * b.y - b.x * p.y }, 0) / 2)) / 2
  let l = 0, u = { x: 1, y: 0 }
  ring.forEach((p, i) => { const b = ring[(i + 1) % ring.length], d = Math.hypot(b.x - p.x, b.y - p.y); if (d > l) { l = d; u = { x: (b.x - p.x) / d, y: (b.y - p.y) / d } } })
  s.box(c, u, r * 0.82, r * 0.82, z - 0.4, z + 1.7, t, pale); s.box(c, u, r * 0.6, r * 0.6, z + 1.7, z + 4.2, DARK, pale)
  for (const i of [-1, 1]) for (const j of [-1, 1]) s.box({ x: c.x + (u.x * i - u.y * j) * r * 0.55, y: c.y + (u.y * i + u.x * j) * r * 0.55 }, u, r * 0.13, r * 0.13, z + 1.7, z + 4.2, pale)
  s.box(c, u, r * 0.74, r * 0.74, z + 4.2, z + 4.6, pale)
  domeOver(s, c, r * 0.62, z + 4.6, r * 0.62, LEAD, 8)
}
