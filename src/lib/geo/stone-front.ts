// ─── stone-front ──────────────────────────────────────────────────────────────
// Churches and palaces of stone. A cathedral took its quarter's street front: balconies
// with washing all round it, and bell towers of office glass. Its walls are blank stone
// here, with what makes them a church standing on them: buttresses, pointed windows, the
// openings of a belfry, a doorway where a main entrance is mapped, with a rose over it.
//
// The map says what a building IS and how high each part of it stands. The number and the
// shape of its windows are an estimate, like every window of the city.
//
// PURE: tags and metres in, triangles out.

import type { FacadeTypology } from './building-mesh'
import type { BuildingRegion } from './feature-variation'
import { Soup, type P2, type RGB } from './building-soup'
import { straightened } from './masonry-front'

export interface StoneStyle {
  form: 'church' | 'palace'
  /** Pointed arches, unless the map names a style that has round ones. */
  round?: boolean
  /** Main entrances mapped on its outline. */
  doors?: Array<{ lat: number; lon: number }>
}

type Tags = Record<string, string>
const CHURCHES = /^(church|cathedral|chapel|basilica|monastery|convent)$/
const PALACES = /^(palace|castle|townhall)$/
const ROUND = /roman|baroque|renaiss|neoclass|classic|byzant|barroc/

/** What the tags of a building, or of a part of one, say of its stone. */
export function stoneStyle(t: Tags): StoneStyle | undefined {
  const own = (t['building'] && t['building'] !== 'no' ? t['building'] : t['building:part'] ?? '').toLowerCase()
  if (!own || own === 'no' || own === 'roof') return undefined
  const faith = (t['religion'] ?? '').toLowerCase()
  if (CHURCHES.test(own) ? !faith || faith === 'christian' : t['amenity'] === 'place_of_worship' && faith === 'christian' && !/^(apartments|residential|house|retail|office|commercial)$/.test(own)) {
    return { form: 'church', ...(ROUND.test((t['building:architecture'] ?? t['architecture'] ?? '').toLowerCase()) ? { round: true } : {}) }
  }
  // A flat in an old palace is still a flat.
  if (PALACES.test(own) || (t['amenity'] === 'townhall' && t['historic'])) return { form: 'palace' }
  return undefined
}

const WARM: RGB[] = [[0.64, 0.56, 0.44], [0.60, 0.53, 0.43], [0.67, 0.60, 0.48], [0.57, 0.51, 0.43]]
const COOL: RGB[] = [[0.62, 0.60, 0.55], [0.56, 0.54, 0.50], [0.68, 0.65, 0.58], [0.52, 0.40, 0.33]]
const TILES: RGB[] = [[0.60, 0.40, 0.30], [0.56, 0.42, 0.34]], SLATE: RGB[] = [[0.38, 0.40, 0.43], [0.42, 0.43, 0.45]]
const base = { shutterTone: [0.22, 0.16, 0.11] as RGB, balconyProbability: 0 }
const south = (r: BuildingRegion): boolean => r === 'mediterranean'

/** What the walls are for the shader: blank, for their windows stand on them. */
export function stoneTypology(region: BuildingRegion): FacadeTypology {
  const tones = { palette: south(region) ? WARM : COOL, roofTones: south(region) ? TILES : SLATE }
  return { ...base, ...tones, groundFloorM: 4, storeyM: 5, bayM: 0, windowWidthM: 1 }
}

export interface StoneShape {
  /** Counter-clockwise, metres round the building's centre. */
  ring: ReadonlyArray<P2>
  holes?: ReadonlyArray<ReadonlyArray<P2>>
  /** Where the walls begin and end, metres over its ground. */
  footM: number
  topM: number
  tone: RGB
  /** How high something stands against the wall at this point outside it: windows start over that. */
  hiddenTo(p: P2): number
  doors: ReadonlyArray<P2>
  /** Near enough for mouldings. */
  fine: boolean
}

const k3 = (t: RGB, k: number): RGB => [Math.min(1, t[0] * k), Math.min(1, t[1] * k), Math.min(1, t[2] * k)]
const GLASS: RGB = [0.040, 0.050, 0.070], WOOD: RGB = [0.115, 0.065, 0.038], VOID: RGB = [0.030, 0.027, 0.024]

/** The outline of an arched opening `w` wide and `h` high, foot at the origin, counter-clockwise. */
export function archOutline(w: number, h: number, round = false, steps = 5): Array<[number, number]> {
  const r = w / 2, rise = round ? r : Math.min(h * 0.6, w * 0.866), spring = h - rise, out: Array<[number, number]> = [[-r, 0], [r, 0]]
  // Pointed: each side is struck from the foot of the other. Stretched where there is no height for it.
  for (let i = 0; i <= steps; i++) {
    const a = round ? (i / steps) * Math.PI * 0.5 : (i / steps) * (Math.PI / 3)
    out.push(round ? [r * Math.cos(a), spring + r * Math.sin(a)] : [-r + w * Math.cos(a), spring + (w * Math.sin(a) * rise) / (w * 0.866)])
  }
  for (let i = out.length - 2; i >= 2; i--) out.push([-out[i][0], out[i][1]])
  return out
}

export function stoneFront(m: StoneShape, style: StoneStyle): Soup {
  const s = new Soup(), pale = k3(m.tone, 1.13), shade = k3(m.tone, 0.72)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const p of m.ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  const across = Math.max(x1 - x0, y1 - y0), tower = across < 17 && m.topM - m.footM > across * 1.5 && m.topM > 16
  // A mapped door is a corner of the outline: the wall it stands in is still one wall.
  for (const [k, drawn] of [m.ring, ...(m.holes ?? [])].entries()) { const ring = straightened(drawn, 0.09); for (let i = 0; i < ring.length; i++) wall(ring[i], ring[(i + 1) % ring.length], k === 0) }
  return s

  function wall(a: P2, b: P2, outer: boolean): void {
    const l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 1.6) return
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: u.y, y: -u.x }
    const P = (x: number, d: number): P2 => ({ x: a.x + u.x * x + n.x * d, y: a.y + u.y * x + n.y * d })
    const hidden = Math.max(m.footM, ...[0.2, 0.5, 0.8].map((k) => m.hiddenTo(P(l * k, 0.6)))), H = m.topM - hidden
    if (H < 1.2) return
    const band = (z: number, high: number, deep: number, t = pale): void => { s.box(P(l / 2, deep / 2), u, l / 2 + (outer ? deep * 0.5 : 0), deep / 2, z, z + high, t) }
    // A moulding under the eaves, a foot where the wall meets the ground.
    band(m.topM - 0.55, 0.4, 0.32); if (m.fine) band(m.topM - 0.8, 0.25, 0.16)
    if (hidden < 0.5 && m.footM < 0.5) band(-1, 1.9, 0.16, k3(m.tone, 0.92))

    let door = outer && hidden < 1 ? m.doors.map((d) => ({ x: (d.x - a.x) * u.x + (d.y - a.y) * u.y, off: Math.abs((d.x - a.x) * n.x + (d.y - a.y) * n.y) })).find((d) => d.off < 1.5 && d.x > 0.8 && d.x < l - 0.8) : undefined
    if (style.form === 'palace') {
      if (door) door = { ...door, x: Math.max(1.6, Math.min(l - 1.6, door.x)) }
      if (H > 6 && hidden < 0.5 && m.footM < 0.5) band(4.3, 0.26, 0.18)
      // A low ground floor behind its grilles, the great floor over it, and lower ones to the eaves.
      const ground = m.footM < 0.5 && m.topM > 7 ? 4.5 : m.footM, floors = Math.max(1, Math.round((m.topM - 1 - ground) / 4.9)), storey = (m.topM - 1 - ground) / floors
      const bays = Math.max(1, Math.floor(l / 4.4 + 0.3)), bay = l / bays
      if (l > 2.6) for (let k = 0; k < bays; k++) {
        const x = (k + 0.5) * bay, byDoor = door !== undefined && Math.abs(x - door.x) < 2.6
        if (ground > m.footM && hidden < 1 && !byDoor) square(x, 1.5, 1.0, 1.35, false)
        for (let f = 0; f < floors; f++) {
          const z = ground + f * storey, high = Math.min(storey * 0.62, f === 0 ? 3 : 2.3)
          if (z + 0.5 < hidden || high < 1.2) continue
          square(x, z + (storey - high) * 0.42, Math.min(1.5, bay * 0.42), high, f === 0)
        }
      }
      if (door) portal(door.x, Math.min(2.6, l - 1.2), Math.min(3.9, H - 1), true)
      return
    }
    if (tower) {
      // String courses cut the shaft; the bells ring out near the top.
      for (let z = m.footM + Math.ceil((hidden - m.footM) / 11 + 0.2) * 11; z < m.topM - 9; z += 11) band(z, 0.3, 0.2)
      const two = l > 6.4, w = Math.min(1.7, l * (two ? 0.2 : 0.34)), high = Math.min(8, H * 0.36, w * 5.2)
      if (high > 2.2 && w > 0.5) for (const x of two ? [l * 0.3, l * 0.7] : [l / 2]) opening(x, m.topM - 1.7 - high, w, high, VOID, true)
      const slit = m.topM - 1.7 - high * 2.3
      if (slit - 1.6 > hidden + 2) opening(l / 2, slit - 1.6, 0.42, 1.7, VOID, false)
      if (door) portal(door.x, Math.min(3, l * 0.5), Math.min(5.5, H * 0.3), style.round === true)
      return
    }
    const rose = door && l > 8.5 && H > 15
    if (door) {
      const w = Math.min(3.4, l * 0.42), high = Math.min(7.5, H * 0.46)
      door = { ...door, x: Math.max(w * 0.9, Math.min(l - w * 0.9, door.x)) }
      portal(door.x, w, high, style.round === true)
      if (rose) roseWindow(door.x, high + (H - high) * 0.52, Math.min(3.1, l * 0.16, (H - high) * 0.3))
    }
    const bays = Math.max(1, Math.round(l / 6)), bay = l / bays
    if (H > 3.4 && l > 2.6) for (let k = 0; k < bays; k++) {
      const x = (k + 0.5) * bay, w = Math.min(2.3, bay * 0.34), high = Math.min(H * 0.66, w * 4.6)
      if (door && Math.abs(x - door.x) < w + (rose ? Math.min(3.1, l * 0.16) + 0.6 : 2.6)) continue
      if (high > 1.6 && w > 0.5) opening(x, hidden + (H - high) * 0.56, w, high, GLASS, true)
    }
    // Buttresses between the windows, in two steps and sloped off under the eaves.
    if (H > 7 && l > 7) for (let k = 0; k <= bays; k++) {
      const x = Math.max(0.5, Math.min(l - 0.5, k * bay)), deep = hidden > 1 ? 0.45 : 0.95
      if (door && Math.abs(x - door.x) < 3) continue
      buttress(x, 0.45, deep, hidden > 0.5 ? hidden - 0.5 : m.footM > 0.5 ? m.footM : -1, m.topM - Math.max(1.4, H * 0.12))
    }

    function buttress(x: number, half: number, deep: number, z0: number, z1: number): void {
      const step = z0 + (z1 - z0) * 0.62
      for (const [d, lo, hi] of [[deep, z0, step], [deep * 0.6, step, z1]] as const) {
        const [A, B, C, D] = [P(x - half, 0), P(x - half, d), P(x + half, d), P(x + half, 0)], slope = d * 1.15
        s.wall(A, B, lo, hi, shade, m.tone); s.wall(B, C, lo, hi, m.tone, pale); s.wall(C, D, lo, hi, shade, m.tone)
        s.quad([B.x, B.y, hi], [C.x, C.y, hi], [D.x, D.y, hi + slope], [A.x, A.y, hi + slope], pale)
        s.tri([A.x, A.y, hi], [B.x, B.y, hi], [A.x, A.y, hi + slope], [-u.x, -u.y, 0], shade)
        s.tri([C.x, C.y, hi], [D.x, D.y, hi], [D.x, D.y, hi + slope], [u.x, u.y, 0], shade)
      }
    }
    /** A flat shape on the wall, `d` out of it. */
    function panel(x: number, z: number, pts: ReadonlyArray<readonly [number, number]>, d: number, t: RGB, top = t): void {
      let hi = 0
      for (const p of pts) hi = Math.max(hi, p[1])
      const tone = (h: number): RGB => { const k = Math.max(0, Math.min(1, h / (hi || 1))); return [t[0] + (top[0] - t[0]) * k, t[1] + (top[1] - t[1]) * k, t[2] + (top[2] - t[2]) * k] }
      const at = (p: readonly [number, number]): [number, number, number] => { const q = P(x + p[0], d); return [q.x, q.y, z + p[1]] }
      for (let k = 1; k + 1 < pts.length; k++) s.tri(at(pts[0]), at(pts[k]), at(pts[k + 1]), [n.x, n.y, 0], tone(pts[0][1]), tone(pts[k][1]), tone(pts[k + 1][1]))
    }
    /** The stone round an opening: its face, the side one looks in at, and the outside. From the sill round to the sill. */
    function surround(x: number, z: number, pts: ReadonlyArray<readonly [number, number]>, wide: number, d: number, t: RGB): void {
      const grown = pts.map(([px, pz], i): [number, number] => {
        const a0 = pts[(i + pts.length - 1) % pts.length], b0 = pts[(i + 1) % pts.length], tx = b0[0] - a0[0], tz = b0[1] - a0[1], q = Math.hypot(tx, tz) || 1
        return i < 2 ? [px + Math.sign(px) * wide, pz] : [px + (tz / q) * wide, pz - (tx / q) * wide]
      })
      const at = (p: readonly [number, number], o: number): [number, number, number] => { const q = P(x + p[0], o); return [q.x, q.y, z + p[1]] }
      for (let i = 1; i < pts.length; i++) {
        const j = (i + 1) % pts.length, p = pts[i], q = pts[j], g = grown[i], h = grown[j]
        s.quad(at(p, d), at(g, d), at(h, d), at(q, d), t)
        s.quad(at(p, 0), at(p, d), at(q, d), at(q, 0), shade)
        if (m.fine) s.quad(at(g, d), at(g, 0), at(h, 0), at(h, d), t)
      }
    }
    /** A window of a palace: a stone frame, a cross in it, and over the great ones a ledge. */
    function square(x: number, z: number, w: number, h: number, great: boolean): void {
      const pts: Array<[number, number]> = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]
      panel(x, z, pts, 0.04, GLASS, k3(GLASS, 1.9))
      for (const q of [-1, 1]) s.box(P(x + q * (w / 2 + 0.11), 0.08), u, 0.11, 0.08, z, z + h, pale)
      s.box(P(x, 0.09), u, w / 2 + 0.22, 0.09, z + h, z + h + 0.24, pale)
      s.box(P(x, 0.13), u, w / 2 + 0.3, 0.13, z - 0.2, z, pale)
      if (great) s.box(P(x, 0.2), u, w / 2 + 0.42, 0.2, z + h + 0.38, z + h + 0.52, pale)
      if (!m.fine) return
      s.box(P(x, 0.07), u, 0.05, 0.03, z, z + h, great ? pale : WOOD); s.box(P(x, 0.07), u, w / 2, 0.03, z + h * 0.62, z + h * 0.62 + 0.1, great ? pale : WOOD)
    }
    function opening(x: number, z: number, w: number, h: number, t: RGB, framed: boolean): void {
      const pts = archOutline(w, h, style.round, m.fine ? 5 : 2)
      panel(x, z, pts, 0.04, t, k3(t, 1.7))
      if (!framed) return
      surround(x, z, pts, Math.min(0.34, w * 0.2), 0.24, pale)
      if (!m.fine) return
      s.box(P(x, 0.17), u, w / 2 + 0.4, 0.17, z - 0.24, z, pale)
      if (w < 0.9) return
      // One post or two up to the springing, and a ring of stone in the head.
      const spring = h - (style.round ? w / 2 : w * 0.866), posts = w > 1.7 ? [-w / 6, w / 6] : [0]
      for (const p of posts) s.box(P(x + p, 0.09), u, 0.055, 0.05, z, z + spring + w * 0.12, pale)
      ringOf(x, z + spring + w * 0.3, w * 0.2, 0.09, 0.14, 8)
    }
    function ringOf(x: number, z: number, r: number, wide: number, d: number, sides: number): void {
      const at = (k: number, q: number, o: number): [number, number, number] => { const g = (k / sides) * Math.PI * 2, c = P(x + Math.cos(g) * q, o); return [c.x, c.y, z + Math.sin(g) * q] }
      for (let k = 0; k < sides; k++) {
        s.quad(at(k, r, d), at(k, r + wide, d), at(k + 1, r + wide, d), at(k + 1, r, d), pale)
        s.quad(at(k, r, 0), at(k, r, d), at(k + 1, r, d), at(k + 1, r, 0), shade)
        s.quad(at(k, r + wide, d), at(k, r + wide, 0), at(k + 1, r + wide, 0), at(k + 1, r + wide, d), pale)
      }
    }
    function roseWindow(x: number, z: number, r: number): void {
      if (r < 0.8) return
      const pts = Array.from({ length: 20 }, (_, k): [number, number] => [Math.cos((k / 20) * Math.PI * 2) * r, r + Math.sin((k / 20) * Math.PI * 2) * r])
      panel(x, z - r, pts, 0.04, GLASS, k3(GLASS, 1.8))
      ringOf(x, z, r, 0.4, 0.34, 20); ringOf(x, z, r * 0.24, 0.12, 0.2, 10)
      if (m.fine) for (let k = 0; k < 12; k++) {
        const g = (k / 12) * Math.PI * 2, c = Math.cos(g), e = Math.sin(g), at = (q: number, side: number): [number, number, number] => { const p = P(x + c * q - e * side, 0.16); return [p.x, p.y, z + e * q + c * side] }
        s.quad(at(r * 0.3, -0.06), at(r, -0.06), at(r, 0.06), at(r * 0.3, 0.06), pale)
      }
    }
    function portal(x: number, w: number, h: number, round: boolean): void {
      if (w < 1 || h < 2) return
      // Arch within arch, each a step further out.
      for (const [grow, d] of m.fine ? [[0, 0.16], [0.42, 0.36], [0.84, 0.58]] : [[0, 0.4]]) surround(x, 0, archOutline(w + grow * 2, h + grow, round, 6), 0.42, d, k3(pale, 1 - grow * 0.1))
      panel(x, 0, archOutline(w, h, round, 6), 0.05, VOID, k3(m.tone, 0.55))
      const leaf = Math.min(h * 0.62, 4.4)
      s.box(P(x, 0.07), u, w / 2, 0.04, 0, leaf, WOOD)
      if (m.fine) { s.box(P(x, 0.12), u, 0.05, 0.03, 0, leaf, k3(WOOD, 0.5)); s.box(P(x, 0.12), u, w / 2, 0.06, leaf, leaf + 0.28, pale) }
      s.box(P(x, 0.7), u, w / 2 + 1.1, 0.7, -0.6, 0.12, k3(m.tone, 0.95))
    }
  }
}
