// ─── snow-trees ───────────────────────────────────────────────────────────────
// A fir under the snow of a deep winter: every bough bends under a rounded cushion, and the
// needles show at its rim and from below. For the few trees nearest the eye.
// Pure geometry; the colours are the wood's own (forest-shader).

import * as THREE from 'three'

/** Along a bough: how far out, how wide, how thick the cushion. */
const RUN = [[0.10, 0.34, 0.5], [0.46, 1, 1], [0.80, 0.80, 0.85], [1.03, 0.16, 0.25]] as const

/** Base at y = 0, one tall, one wide, 12 triangles a bough. Front faces look up. */
export function treeCushions(whorls = 7, boughs = 7): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = []
  // As much narrower than tall as a fir is: what looks up here must look up once it is stretched.
  const TALL = 4.5
  type V = { p: number[]; n: number[] }
  const tri = (a: V, b: V, c: V): void => { for (const v of [a, b, c]) { const y = v.n[1] * TALL, l = Math.hypot(v.n[0], y, v.n[2]) || 1; pos.push(v.p[0], v.p[1], v.p[2]); nor.push(v.n[0] / l, y / l, v.n[2] / l) } }
  for (let w = 0; w < whorls; w++) {
    const t = w / whorls, y = 0.07 + t * 0.84, r = Math.pow(1 - t, 0.8) * (0.94 + 0.08 * ((w * 7) % 3 - 1)), droop = 0.13 * (1 - t) + 0.035
    for (let b = 0; b < boughs; b++) {
      const a = ((b + (w % 2) * 0.5 + 0.22 * Math.sin(w * 5 + b * 3)) / boughs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
      const len = r * (0.84 + 0.18 * Math.sin(b * 12.9 + w * 4.1)), half = len * 0.40
      // Three points across at each step out: left rim, crest, right rim.
      const rows = RUN.map(([u, wide, thick]) => {
        const at = u * len, low = y - droop * u ** 1.6, crest = 0.036 * thick * (0.5 + 0.7 * r)
        const slope = 0.35 + 0.75 * u
        const v = (side: number): V => ({
          p: [c * at - s * half * wide * side, low + (side === 0 ? crest : -0.012 - 0.02 * r * wide), s * at + c * half * wide * side],
          n: side === 0 ? [c * slope * 0.6, 1, s * slope * 0.6] : [c * slope * 0.6 - s * 1.35 * side, 0.55, s * slope * 0.6 + c * 1.35 * side],
        })
        return [v(-1), v(0), v(1)]
      })
      for (let k = 1; k < rows.length; k++) for (const j of [0, 1]) {
        const A = rows[k - 1][j], B = rows[k - 1][j + 1], C = rows[k][j + 1], D = rows[k][j]
        tri(A, B, C); tri(A, C, D)
      }
    }
  }
  // The dark heart of the crown, and its tip.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, b = ((k + 1) / 6) * Math.PI * 2, R = 0.24, n = (q: number): number[] => [Math.cos(q), 0.12, Math.sin(q)]
    tri({ p: [Math.cos(a) * R, 0.05, Math.sin(a) * R], n: n(a) }, { p: [0, 1, 0], n: n((a + b) / 2) }, { p: [Math.cos(b) * R, 0.05, Math.sin(b) * R], n: n(b) })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return g
}
