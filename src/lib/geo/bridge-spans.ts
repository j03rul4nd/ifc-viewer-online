// ─── bridge-spans ─────────────────────────────────────────────────────────────
// Spans that are more than a beam: an arch under the road or over it, a truss,
// cables from a tower. For a whole bridge at once, both edges of it, whichever
// of its decks is drawn as a street and whichever as a viaduct.
//
// Proportions are the textbook ones for each kind (rise a sixth of the span,
// towers a fifth, trusses a tenth), so that the outline reads from afar. They
// are ESTIMATES and copy no particular bridge.

import type { P2 } from './earthworks'
import type { GreatSpan } from './bridge-decks'
import type { RGB, StructureSink } from './road-structures'
import { chamfered, pointed, shaft, strut, sweep, type P3, type TrackPoint } from './bridge-sweep'
import { CONCRETE, PAINTED, PALE } from './bridge-viaduct'

/** A cut across the bridge at `q` from 0 to 1: its middle, half its width, road level and what is under it. */
export interface SpanLine {
  lengthM: number
  at(q: number): TrackPoint & { half: number; low: number }
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const CABLE: RGB = [0.80, 0.81, 0.82]

/** From the cuts of a plan, with the scene's own levels, metres of scene z. */
export function spanLine(g: Pick<GreatSpan, 'slices' | 'lengthM'>, levels: (c: GreatSpan['slices'][number]) => { z: number; low: number }): SpanLine {
  const pts = g.slices.map((c) => {
    const l = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) || 1
    return { x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, nx: (c.b.x - c.a.x) / l, ny: (c.b.y - c.a.y) / l, half: l / 2, ...levels(c) }
  })
  return {
    lengthM: g.lengthM,
    at(q) {
      const f = Math.max(0, Math.min(1, q)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i, a = pts[i], b = pts[i + 1]
      return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), nx: mix(a.nx, b.nx, t), ny: mix(a.ny, b.ny, t), half: mix(a.half, b.half, t), z: mix(a.z, b.z, t), low: mix(a.low, b.low, t) }
    },
  }
}

export function appendGreatSpan(sink: StructureSink, g: Pick<GreatSpan, 'kind' | 'metal' | 'lowerM' | 'through'>, line: SpanLine): void {
  const L = line.lengthM, c = g.metal ? PAINTED : CONCRETE
  /** A point `v` metres left of the middle at `q`, `h` metres over the road there. */
  const at = (q: number, v: number, h: number): P3 => { const p = line.at(q); return { x: p.x + p.nx * v, y: p.y + p.ny * v, z: p.z + h } }
  const low = Math.min(...Array.from({ length: 21 }, (_, i) => line.at(i / 20).low)), half = line.at(0.5).half
  const foot = (q: number, v: number, w: number, t: number, top: number, wet = true): void => {
    const p = line.at(q), o: P2 = { x: p.x + p.nx * v, y: p.y + p.ny * v }
    shaft(sink, o, { x: p.nx, y: p.ny }, wet ? pointed(w, t) : chamfered(w, t), Math.min(p.low, low) - 2.5, top, PALE, { top: true, foot: 0.75 })
  }

  if (g.kind === 'deck-arch') {
    const spring = low + Math.min(4, (line.at(0.5).z - low) * 0.12), crown = line.at(0.5).z - (g.metal ? 3.2 : 2.2)
    const n = Math.max(10, 2 * Math.round(L / (g.metal ? 15 : 13))), curve = (q: number): number => mix(spring, crown, 1 - (2 * q - 1) ** 2)
    // The ribs stand apart at their feet, as an arch does against the wind.
    const lean = (q: number): number => half * mix(0.62, 0.95, (2 * q - 1) ** 2)
    if (g.metal) {
      const deep = (q: number): number => Math.max(1.6, L / 62) * (1 + 1.5 * (2 * q - 1) ** 2), rib = (k: number, i: number, j: 0 | 1): P3 => {
        const q = i / n, p = at(q, lean(q) * k, 0)
        return { ...p, z: curve(q) - (j ? deep(q) : 0) }
      }
      const t = Math.max(0.36, L / 330)
      for (const k of [1, -1]) for (let i = 0; i < n; i++) {
        for (const j of [0, 1] as const) strut(sink, rib(k, i, j), rib(k, i + 1, j), t, t * 1.2, c)
        strut(sink, rib(k, i, 0), rib(k, i, 1), t * 0.6, t * 0.6, c)
        strut(sink, rib(k, i, i < n / 2 ? 0 : 1), rib(k, i + 1, i < n / 2 ? 1 : 0), t * 0.5, t * 0.5, c)
      }
      for (let i = 1; i < n; i++) {
        for (const j of [0, 1] as const) strut(sink, rib(1, i, j), rib(-1, i, j), t * 0.5, t * 0.6, c)
        strut(sink, rib(i % 2 ? 1 : -1, i, 0), rib(i % 2 ? -1 : 1, i + 1 > n - 1 ? i : i + 1, 0), t * 0.4, t * 0.4, c)
      }
    } else for (const k of half > 4 ? [1, -1] : [0]) {
      // A solid rib, flat and wide, thicker where it stands.
      const stops = Array.from({ length: n * 2 + 1 }, (_, i): TrackPoint => { const q = i / (n * 2), p = line.at(q); return { ...p, z: curve(q) } })
      const w = Math.max(1.4, half * (k ? 0.42 : 1.1)), deep = (i: number): number => L / 62 * (1 + 0.7 * (i / n - 1) ** 2)
      sweep(sink, stops, (i) => { const v = lean(i / (n * 2)) * 0.72 * k; return [[v - w / 2, 0], [v - w / 2, -deep(i)], [v + w / 2, -deep(i)], [v + w / 2, 0]] }, c)
    }
    // What stands on the arch, thinning towards the crown.
    const step = g.metal ? 2 : 1, tw = g.metal ? 0.5 : Math.max(0.7, L / 200)
    for (let i = step; i < n; i += step) {
      const q = i / n, top = line.at(q).z - (g.metal ? 1.4 : 0.8), z = curve(q)
      if (top - z < 1.4) continue
      const legs = [1, -1].map((k) => [{ ...at(q, lean(q) * (g.metal ? 1 : 0.72) * k, 0), z: z - 0.3 }, { ...at(q, half * 0.62 * k, 0), z: top }] as const)
      for (const [a, b] of legs) strut(sink, a, b, tw, tw, c)
      strut(sink, legs[0][1], legs[1][1], tw * 1.1, tw * 1.3, c)
      if (g.metal) for (let h = 8; h < top - z; h += 8) {
        const e = (l: (typeof legs)[number], d: number): P3 => { const t = Math.min(1, d / (top - z)); return { x: mix(l[0].x, l[1].x, t), y: mix(l[0].y, l[1].y, t), z: mix(l[0].z, l[1].z, t) } }
        strut(sink, e(legs[0], h), e(legs[1], h), 0.22, 0.3, c)
        strut(sink, e(legs[0], h - 8), e(legs[1], h), 0.14, 0.18, c)
      }
    }
    for (const q of [0, 1]) for (const k of [1, -1]) foot(q, lean(q) * (g.metal ? 1 : 0.72) * k, g.metal ? 5 : 4, 6, spring + 1.2, false)
    // A deck further down hangs from the ribs.
    if (g.lowerM) for (let i = 1; i < n; i++) {
      const q = i / n, d = g.lowerM[Math.round(q * (g.lowerM.length - 1))] ?? 0
      if (d <= 0) continue
      const deck = line.at(q).z - d, z = curve(q) - (g.metal ? Math.max(1.6, L / 62) * (1 + 1.5 * (2 * q - 1) ** 2) : L / 62)
      if (z - deck > 2) for (const k of [1, -1]) strut(sink, { ...at(q, half * 0.98 * k, 0), z }, { ...at(q, half * 0.98 * k, 0), z: deck - 0.6 }, 0.2, 0.2, c)
    }
    return
  }

  if (g.kind === 'bowstring') {
    const rise = Math.max(3.2, L / 6.5), n = Math.max(8, Math.round(L / 6)), w = Math.max(0.45, L / 130), v = half + 0.1 + w / 2
    const h = (q: number): number => rise * (1 - (2 * q - 1) ** 2)
    const stops = Array.from({ length: n * 2 + 1 }, (_, i): TrackPoint => { const p = line.at(i / (n * 2)); return { ...p, z: p.z + h(i / (n * 2)) } })
    const tie = Array.from({ length: n + 1 }, (_, i): TrackPoint => line.at(i / n))
    for (const k of [1, -1]) {
      sweep(sink, stops, () => [[v * k - w / 2, 0.25], [v * k - w / 2, -w * 1.2], [v * k + w / 2, -w * 1.2], [v * k + w / 2, 0.25]], c, { caps: true })
      sweep(sink, tie, () => [[v * k - w / 2, 0.12], [v * k - w / 2, -0.95], [v * k + w / 2, -0.95], [v * k + w / 2, 0.12]], c, { caps: true })
      for (let i = 1; i < n; i++) strut(sink, at(i / n, v * k, 0), at(i / n, v * k, h(i / n) - w), 0.13, 0.13, CABLE)
    }
    for (let i = 1; i < n; i++) if (h(i / n) > 6.2) {
      strut(sink, at(i / n, v, h(i / n) - w * 0.4), at(i / n, -v, h(i / n) - w * 0.4), 0.3, 0.35, c)
      if (h((i + 1) / n) > 6.2) strut(sink, at(i / n, i % 2 ? v : -v, h(i / n) - w * 0.4), at((i + 1) / n, i % 2 ? -v : v, h((i + 1) / n) - w * 0.4), 0.18, 0.2, c)
    }
    return
  }

  if (g.kind === 'truss') {
    const room = Math.min(...[0.25, 0.4, 0.5, 0.6, 0.75].map((q) => line.at(q).z - line.at(q).low))
    // Under the road where there is height for it, else either side of it. Not
    // over a street wider than two lanes: that one is shallow, and a wrong tag
    // then does not put a cage over an avenue.
    if (g.through && half > 3 && half < 13) { throughTruss(sink, L, half, at, foot, line, c); return }
    const usual = Math.max(2.6, Math.min(8, L / Math.max(1, Math.round(L / 70)) / 10)), broad = half > 5.5, below = broad || room > usual + 5
    const deep = below ? Math.min(usual, Math.max(1, (room - 0.75) * 0.4)) : usual
    const spans = Math.max(1, Math.round(L / (below ? Math.min(70, Math.max(30, deep * 17)) : 70))), each = L / spans, n = Math.max(6, 2 * Math.round(each / deep / 1.7)) * spans
    const hi = below ? -0.75 : Math.max(deep, 5.6), lo = below ? -0.75 - deep : -0.55, v = below ? half * 0.8 : half + 0.35, t = Math.max(0.32, each / 210)
    for (const k of [1, -1]) for (let i = 0; i < n; i++) {
      const q = i / n, r = (i + 1) / n, end = !below && (i === 0 || i === n - 1)
      strut(sink, at(q, v * k, lo), at(r, v * k, lo), t, t * 1.3, c)
      if (!end) strut(sink, at(q, v * k, hi), at(r, v * k, hi), t, t * 1.3, c)
      strut(sink, at(q, v * k, i % 2 ? hi : lo), at(r, v * k, i % 2 ? lo : hi), t * 0.8, t * 0.8, c)
      if (i > 0 && (below || (i > 0 && i < n))) strut(sink, at(q, v * k, lo), at(q, v * k, hi), t * 0.55, t * 0.55, c)
    }
    for (let i = below ? 0 : 1; i <= (below ? n : n - 1); i++) {
      strut(sink, at(i / n, v, hi), at(i / n, -v, hi), t * 0.7, t * 0.8, c)
      if (below) strut(sink, at(i / n, v, lo), at(i / n, -v, lo), t * 0.7, t * 0.8, c)
      if (i < n - (below ? 0 : 1)) strut(sink, at(i / n, i % 2 ? v : -v, below ? lo : hi), at((i + 1) / n, i % 2 ? -v : v, below ? lo : hi), t * 0.45, t * 0.5, c)
    }
    for (let i = 1; i < spans; i++) { const p = line.at(i / spans); foot(i / spans, 0, Math.max(3, half * 1.8), 2.6, p.z + lo - 0.35) }
    return
  }

  // ── Hung from towers ────────────────────────────────────────────────────────
  const one = g.kind === 'cable-stayed' && L < 340, towers = one ? [0.3] : [0.2, 0.8], v = half + 1.1
  const over = g.kind === 'cable-stayed' ? (one ? L * 0.34 : L * 0.17) : Math.max(5, L * 0.6 * 0.12 + 2)
  const w = Math.max(1.1, Math.min(4, over / 18)), stay = Math.max(0.11, Math.min(0.24, L / 1500))
  const top = (q: number, k: number, h: number): P3 => at(q, (g.kind === 'cable-stayed' ? mix(v, 0.9, Math.max(0, h / over)) : v) * k, h)
  for (const q of towers) {
    const p = line.at(q)
    for (const k of [1, -1]) {
      strut(sink, { ...at(q, v * k, 0), z: Math.min(p.low, low) - 2 }, at(q, v * k, 0.5), w * 1.15, w * 1.35, g.metal ? PALE : c)
      strut(sink, at(q, v * k, 0), top(q, k, over), w, w * 1.2, g.metal ? PALE : c)
    }
    strut(sink, at(q, v, -2), at(q, -v, -2), w * 1.1, w * 0.9, PALE)
    if (over > 9) strut(sink, top(q, 1, over * 0.62), top(q, -1, over * 0.62), w * 0.8, w * 0.8, PALE)
    strut(sink, top(q, 1, over * 0.97), top(q, -1, over * 0.97), w * 0.9, w * 0.9, PALE)
    foot(q, 0, v * 2 + w * 3, w * 2.2, Math.min(p.low + 1.2, p.z - 3))
  }
  if (g.kind === 'cable-stayed') {
    for (const [i, q] of towers.entries()) for (const side of [-1, 1]) {
      const end = side < 0 ? (i === 0 ? 0 : 0.5) : i === towers.length - 1 ? 1 : 0.5, n = Math.max(4, Math.round((Math.abs(end - q) * L) / 13))
      for (let j = 1; j <= n; j++) for (const k of [1, -1]) {
        strut(sink, top(q, k, over * mix(0.6, 0.95, j / n)), at(mix(q, end, (j - 0.15) / n), (half + 0.1) * k, -0.1), stay, stay, CABLE)
      }
    }
    return
  }
  const hang = (q: number): number => (q < 0.2 ? mix(0.6, over, (q / 0.2) ** 1.25) : q > 0.8 ? mix(0.6, over, ((1 - q) / 0.2) ** 1.25) : mix(1.3, over, ((q - 0.5) / 0.3) ** 2))
  const n = Math.max(20, 5 * Math.round(L / 40)), thick = Math.max(0.2, L / 900)
  for (const k of [1, -1]) for (let i = 0; i < n; i++) {
    strut(sink, at(i / n, v * k, hang(i / n)), at((i + 1) / n, v * k, hang((i + 1) / n)), thick, thick, CABLE)
    if (i > 0 && hang(i / n) > 1.2 && !towers.some((q) => Math.abs(q - i / n) < 0.4 / n)) strut(sink, at(i / n, v * k, -0.2), at(i / n, v * k, hang(i / n)), 0.09, 0.09, CABLE)
  }
}

/**
 * The old steel bridge over a creek: the road runs between two trusses whose top bends
 * from end post to end post, tied to each other overhead. People walk outside them.
 */
function throughTruss(
  sink: StructureSink, L: number, half: number, at: (q: number, v: number, h: number) => P3,
  foot: (q: number, v: number, w: number, t: number, top: number, wet?: boolean) => void, line: SpanLine, c: RGB,
): void {
  const spans = Math.max(1, Math.round(L / 52)), each = L / spans, n = Math.max(6, 2 * Math.round(each / 12)), walk = half > 6.5 ? 2.2 : 0
  const v = half - walk, t = Math.max(0.42, each / 105), side = Math.max(5.6, each / 8.5), top = Math.max(side + 1.2, each / 5.6)
  for (let s = 0; s < spans; s++) {
    const q = (i: number): number => (s + 0.012 + (i / n) * 0.976) / spans, h = (i: number): number => (i === 0 || i === n ? 0 : side + (top - side) * (1 - ((2 * i) / n - 1) ** 2) * 1.18 - 0.18 * (top - side))
    for (const k of [1, -1]) for (let i = 0; i < n; i++) {
      const lo0 = at(q(i), v * k, -0.2), lo1 = at(q(i + 1), v * k, -0.2), hi0 = at(q(i), v * k, h(i)), hi1 = at(q(i + 1), v * k, h(i + 1))
      strut(sink, lo0, lo1, t, t * 1.7, c); strut(sink, hi0, hi1, t * 1.15, t * 1.15, c)
      if (i > 0) strut(sink, lo0, hi0, t * 0.62, t * 0.62, c)
      // Pratt: the diagonals lean to the middle, crossed in the panels beside it.
      if (i > 0 && i < n - 1) {
        if (i < n / 2) strut(sink, hi0, lo1, t * 0.5, t * 0.5, c)
        if (i >= n / 2 || i === n / 2 - 1) strut(sink, lo0, hi1, t * 0.5, t * 0.5, c)
      }
    }
    for (let i = 1; i < n; i++) {
      strut(sink, at(q(i), v, h(i)), at(q(i), -v, h(i)), t * 0.7, t * 0.8, c)
      // A shallow frame under it at the ways in, where it must not lean.
      const portal = i === 1 || i === n - 1, d = Math.min(1.1, h(i) - 4.6)
      if (d > 0.4) {
        strut(sink, at(q(i), v, h(i) - d), at(q(i), -v, h(i) - d), t * 0.5, t * 0.55, c)
        const m = portal ? 6 : 4
        for (let j = 0; j < m; j++) { const a = v - (2 * v * j) / m, b = v - (2 * v * (j + 1)) / m; strut(sink, at(q(i), a, h(i) - (j % 2 ? d : 0)), at(q(i), b, h(i) - (j % 2 ? 0 : d)), t * 0.32, t * 0.32, c) }
      }
      if (i < n - 1) for (const k of [1, -1]) strut(sink, at(q(i), v * k, h(i)), at(q(i + 1), -v * k, h(i + 1)), t * 0.36, t * 0.4, c)
    }
    // The beams that carry the road from one truss to the other, seen from the water.
    for (let i = 0; i <= n; i++) strut(sink, at(q(i), half, -0.95), at(q(i), -half, -0.95), 0.4, 0.75, c)
  }
  for (let i = 1; i < spans; i++) foot(i / spans, 0, half * 1.9, 3, line.at(i / spans).z - 1.2)
}
