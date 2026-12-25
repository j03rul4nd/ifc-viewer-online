// ─── mast-form ────────────────────────────────────────────────────────────────
// What holds the wire over a track: a steel post on its footing, two tubes on
// insulators that make a triangle, and the light arm that keeps the contact wire
// in place. Now and then a signal hangs from one. Its lamps are dark: nobody
// tells the map what it shows.
//
// Metres. The foot is at the origin, the track lies along y at +x `reach`.

import type { BufferGeometry } from 'three'
import { Solid, type Tone, type V3 } from '../trains/solid'

const STEEL: Tone = [0.2, 0.21, 0.215], TUBE: Tone = [0.3, 0.31, 0.32], FOOT: Tone = [0.3, 0.29, 0.27], CLAY: Tone = [0.3, 0.17, 0.11], DARK: Tone = [0.03, 0.031, 0.034]

/** Heights of the wires in rail-detail, over the bed. */
export const CONTACT_M = 5.6, CARRIER_M = 6.15

function insulator(o: Solid, p: V3, q: V3): void {
  o.paint(CLAY)
  const n = 4, at = (t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]
  for (let i = 0; i < n; i++) o.bar(at(i / n), at((i + 0.7) / n), 0.075, 8, 0.03)
}

export function mastForm(reach: number): BufferGeometry {
  const o = new Solid(), H = 7.5, w = 0.11
  o.paint(FOOT); o.box(-0.34, 0.34, -0.34, 0.34, -0.5, 0.22, 0.03)
  // A post of two channels with the plates between them.
  o.paint(STEEL)
  o.box(-w, w, -w, -w + 0.028, 0.2, H); o.box(-w, w, w - 0.028, w, 0.2, H); o.box(-0.012, 0.012, -w + 0.028, w - 0.028, 0.2, H)
  o.box(-0.2, 0.2, -0.2, 0.2, 0.22, 0.25); for (const x of [-0.15, 0.15]) for (const y of [-0.15, 0.15]) o.box(x - 0.018, x + 0.018, y - 0.018, y + 0.018, 0.25, 0.32)
  o.box(-w - 0.01, w + 0.01, -w - 0.01, w + 0.01, H, H + 0.03)
  // The triangle: a stay above, a strut below, meeting at the carrier wire.
  const top: V3 = [0.12, 0, CARRIER_M + 0.5], low: V3 = [0.12, 0, CONTACT_M - 0.28], tip: V3 = [reach, 0, CARRIER_M + 0.03], mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  for (const a of [top, low]) { const p = mix(a, tip, 0.05), q = mix(a, tip, 0.17); o.paint(STEEL); o.bar(a, p, 0.03, 6); insulator(o, p, q); o.paint(TUBE); o.bar(q, tip, a === low ? 0.032 : 0.02, 7) }
  o.paint(STEEL); o.box(reach - 0.05, reach + 0.05, -0.04, 0.04, CARRIER_M - 0.02, CARRIER_M + 0.09)
  // From the strut a tube goes over the track, and the light arm comes back to the wire.
  const from = mix(low, tip, 0.52), far: V3 = [reach + 0.55, 0, CONTACT_M + 0.3]
  o.paint(TUBE); o.bar(from, far, 0.02, 6); o.pipe([[reach + 0.5, 0, CONTACT_M + 0.29], [reach + 0.42, 0, CONTACT_M + 0.12], [reach + 0.02, 0, CONTACT_M + 0.03]], 0.014, 5)
  o.paint(STEEL); o.bar(mix(from, far, 0.55), mix(low, tip, 0.82), 0.008, 4)
  // Number plate, earth wire down the post.
  o.paint([0.6, 0.6, 0.58]); o.box(-0.09, 0.09, -w - 0.018, -w - 0.002, 2.3, 2.62)
  o.paint(DARK); o.bar([-w - 0.012, 0.03, 0.1], [-w - 0.012, 0.03, H - 0.3], 0.008, 4)
  return o.done()
}

/** A colour-light signal on brackets from the post, with its hoods, ladder rungs and box. */
export function mastSignal(): BufferGeometry {
  const o = new Solid(), x = 0.78, z = 3.1, y = -0.12
  o.paint(STEEL); for (const h of [z + 0.1, z + 0.95]) { o.bar([0.1, 0, h], [x, 0, h], 0.025, 6) }
  o.paint(DARK); o.box(x - 0.2, x + 0.2, y - 0.02, y + 0.012, z - 0.12, z + 1.24, 0.03); o.box(x - 0.13, x + 0.13, y + 0.01, y + 0.16, z - 0.04, z + 1.16, 0.02)
  const glass: Tone[] = [[0.03, 0.09, 0.05], [0.13, 0.085, 0.02], [0.13, 0.02, 0.018], [0.13, 0.085, 0.02]]
  for (let i = 0; i < 4; i++) {
    const c = z + 0.1 + i * 0.31
    o.paint(glass[i]); o.bar([x, y - 0.02, c], [x, y - 0.035, c], 0.085, 14, 0.085, true)
    // A hood over each lamp, open below.
    o.paint([0.02, 0.02, 0.022]); const n = 8, p = (a: number, d: number): V3 => [x + Math.cos(a) * 0.105, y - 0.02 - d, c + Math.sin(a) * 0.105]
    for (let k = 0; k < n; k++) { const a = -0.35 + (k / n) * (Math.PI + 0.7), b = -0.35 + ((k + 1) / n) * (Math.PI + 0.7); o.quad(p(a, 0), p(a, 0.24), p(b, 0.24), p(b, 0)); o.quad(p(b, 0), p(b, 0.24), p(a, 0.24), p(a, 0)) }
  }
  o.paint([0.36, 0.37, 0.37]); o.box(-0.62, -0.2, -0.28, 0.28, 0.12, 1.2, 0.02); o.paint(STEEL); o.box(-0.64, -0.18, -0.3, 0.3, 1.2, 1.24); o.paint(FOOT); o.box(-0.66, -0.16, -0.32, 0.32, -0.4, 0.12)
  o.paint(DARK); o.pipe([[-0.4, 0, 1.1], [-0.13, 0.05, 1.5], [-0.12, 0.05, z + 0.5], [x - 0.1, 0.04, z + 0.6]], 0.014, 5)
  return o.done()
}
