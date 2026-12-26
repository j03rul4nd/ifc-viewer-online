// ─── facade runs ──────────────────────────────────────────────────────────────
// ONE FACADE IS ONE FACE, however many segments somebody drew it with.
//
// A rounded corner arrives as ten chords of two metres. Taken edge by edge each
// is too short for a window, so a whole curved front came out blank, or with a
// window squeezed into every chord. Here consecutive edges that turn gently are
// joined into a run: they share one measure along the wall, one window grid
// and, where they are the chords of a curve, one smooth shading.
//
// PURE: a ring in, one record per edge out.

import * as THREE from 'three'

export interface P2 { x: number; y: number }

export interface FacadeEdge {
  /** Metres from the start of the run to the start of this edge. */
  u0: number
  /** Length of the whole run, metres. */
  lengthM: number
  /** Outward normals at the two ends; alike except along a curve. */
  n0: P2
  n1: P2
  party: boolean
}

/** Chords shorter than this belong to a curve; longer ones are walls. */
const CHORD_M = 7
const CURVE_COS = Math.cos((33 * Math.PI) / 180)
/** Two long walls this close to straight are one front drawn with a kink. */
const KINK_COS = Math.cos((9 * Math.PI) / 180)

export function facadeRuns(
  ring: ReadonlyArray<P2>, mToN: number, isParty: (edge: number) => boolean,
): FacadeEdge[] {
  const n = ring.length
  const len: number[] = [], nor: P2[] = [], party: boolean[] = []
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n]
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy)
    len.push(l / mToN)
    // A repeated point has no direction: it takes its neighbour's.
    nor.push(l > 0 ? { x: dy / l, y: -dx / l } : nor[i - 1] ?? { x: 1, y: 0 })
    party.push(isParty(i))
  }
  /** Whether edge i goes on into edge i + 1, and whether as a curve. */
  const joint = nor.map((a, i) => {
    const j = (i + 1) % n, cos = a.x * nor[j].x + a.y * nor[j].y
    const chord = Math.min(len[i], len[j]) < CHORD_M
    const on = party[i] === party[j] && cos > (chord ? CURVE_COS : KINK_COS)
    return { on, smooth: on && chord }
  })
  const out: FacadeEdge[] = nor.map((nn, i) => ({ u0: 0, lengthM: len[i], n0: nn, n1: nn, party: party[i] }))
  // Start behind a real corner; a round tower has none and starts anywhere.
  const corner = joint.findIndex((j) => !j.on)
  const start = corner < 0 ? 0 : (corner + 1) % n
  for (let k = 0; k < n;) {
    let total = 0, m = k
    for (; m < n; m++) {
      const i = (start + m) % n
      out[i].u0 = total; total += len[i]
      if (!joint[i].on || m === n - 1) { m++; break }
    }
    for (let q = k; q < m; q++) out[(start + q) % n].lengthM = total
    k = m
  }
  for (let i = 0; i < n; i++) {
    if (!joint[i].smooth) continue
    const j = (i + 1) % n
    const x = nor[i].x + nor[j].x, y = nor[i].y + nor[j].y, l = Math.hypot(x, y) || 1
    out[i].n1 = out[j].n0 = { x: x / l, y: y / l }
  }
  return out
}

/**
 * For every edge, the corners the straight piece of its run goes between: a wall
 * with an entrance mapped on it is two edges of the ring and one wall to look at.
 */
export function straightSpans(ring: ReadonlyArray<P2>, runs: ReadonlyArray<FacadeEdge>): Array<{ from: number; to: number }> {
  const n = ring.length, dir = ring.map((a, i) => { const b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l } })
  const on = dir.map((d, i) => { const q = dir[(i + n - 1) % n]; return runs[i].u0 > 0 && d.x * q.x + d.y * q.y > 0.9998 })
  const out = ring.map((_, i) => ({ from: i, to: (i + 1) % n }))
  for (let i = 0; i < n; i++) {
    if (on[i]) continue
    let end = i
    while (on[(end + 1) % n] && (end + 1) % n !== i) end = (end + 1) % n
    for (let q = i; ; q = (q + 1) % n) { out[q] = { from: i, to: (end + 1) % n }; if (q === end) break }
  }
  return out
}

/**
 * The ring moved `d` towards the building (left of travel, for the outer ring
 * and for a courtyard alike). A sharp corner is not chased past twice the
 * distance, nor past half its shorter side.
 */
export function insetRing(ring: ReadonlyArray<P2>, d: number): THREE.Vector2[] {
  const n = ring.length
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n]
    const l0 = Math.hypot(p.x - a.x, p.y - a.y) || 1e-30, l1 = Math.hypot(b.x - p.x, b.y - p.y) || 1e-30
    const n0 = { x: -(p.y - a.y) / l0, y: (p.x - a.x) / l0 }, n1 = { x: -(b.y - p.y) / l1, y: (b.x - p.x) / l1 }
    const mx = n0.x + n1.x, my = n0.y + n1.y, m2 = mx * mx + my * my
    if (m2 < 1e-6) return new THREE.Vector2(p.x, p.y)
    let k = (2 * d) / m2
    const reach = k * Math.sqrt(m2), most = Math.max(d, Math.min(2 * d, Math.max(l0, l1) * 0.5))
    if (reach > most) k *= most / reach
    return new THREE.Vector2(p.x + mx * k, p.y + my * k)
  })
}
