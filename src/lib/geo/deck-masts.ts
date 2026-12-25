// ─── deck-masts ───────────────────────────────────────────────────────────────
// What holds the wire where there is no ground beside the track to stand a mast
// on: a post on the free edge of a viaduct, and over tracks that lie side by side
// a beam from edge to edge with an arm for each of them. Where a real one stands
// nobody maps; every forty-five metres is what such lines typically have.
//
// Metres round the anchor (x east, y north, z up).

import * as THREE from 'three'
import { Solid, type Tone, type V3 } from '../trains/solid'
import { CARRIER_M, CONTACT_M } from './mast-form'
import { JOIN_M, TrackField, trackSides, type DeckSection, type ViaductPoint } from './rail-viaduct'

export interface DeckMast { x: number; y: number; z: number; /** Towards its track. */ yaw: number; reach: number }
export interface Gantry { x: number; y: number; z: number; /** Across the tracks, to the left. */ yaw: number; /** Its posts, and the tracks it serves, from its middle track. */ from: number; to: number; tracks: number[] }

/** A post stands inside the parapet, its foot on the deck. */
const SPACING_M = 45, POST_M = 2.02
/** A beam longer than this would need a post among the tracks. */
const WIDEST_M = 34
/** Room for a train and the sway of it, from the middle of a track to a post. */
const CLEAR_M = 2.1

export function planDeckMasts(
  tracks: ReadonlyArray<{ id: string; pts: ReadonlyArray<ViaductPoint> }>, wired: ReadonlySet<string>,
  inStation: (p: { x: number; y: number }) => boolean,
  /** Posts on free edges as well; at street level those stand by themselves already. */
  edges = true,
): { masts: DeckMast[]; gantries: Gantry[] } {
  const field = new TrackField(tracks), masts: DeckMast[] = [], gantries: Gantry[] = []
  const all = tracks.filter((t) => wired.has(t.id)).map((t) => ({ t, secs: trackSides(t, field) }))
  const places = function* (secs: DeckSection[]): Generator<DeckSection> { let next = SPACING_M / 2; for (const p of secs) if (p.s >= next) { next = p.s + SPACING_M; if (!inStation(p)) yield p } }
  for (const { t, secs } of all) for (const p of places(secs)) {
    if (p.freeLeft || p.freeRight || gantries.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < SPACING_M * 0.7)) continue
    const o = [...field.across(p, p.ux, p.uy, t.id, 40), 0].sort((a, b) => a - b), k = o.indexOf(0)
    let lo = k, hi = k
    while (lo > 0 && o[lo] - o[lo - 1] <= JOIN_M) lo--
    while (hi < o.length - 1 && o[hi + 1] - o[hi] <= JOIN_M) hi++
    const from = o[lo] - POST_M, to = o[hi] + POST_M
    // The next group of tracks may come too near for a post between them.
    if (to - from > WIDEST_M || (lo > 0 && from - o[lo - 1] < CLEAR_M) || (hi < o.length - 1 && o[hi + 1] - to < CLEAR_M)) continue
    gantries.push({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(p.ux, -p.uy), from, to, tracks: o.slice(lo, hi + 1).filter((d, i, l) => i === 0 || d - l[i - 1] > 1.5) })
  }
  if (edges) for (const { t, secs } of all) for (const p of places(secs)) {
    const side = p.freeRight ? -1 : p.freeLeft ? 1 : 0
    if (!side || gantries.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < SPACING_M * 0.55)) continue
    const nx = -p.uy * side, ny = p.ux * side
    if (field.across(p, p.ux, p.uy, t.id, 8).some((d) => Math.abs(d - side * POST_M) < CLEAR_M - 0.2)) continue
    masts.push({ x: p.x + nx * POST_M, y: p.y + ny * POST_M, z: p.z, yaw: Math.atan2(-ny, -nx), reach: POST_M })
  }
  return { masts, gantries }
}

const STEEL: Tone = [0.22, 0.23, 0.235], TUBE: Tone = [0.3, 0.31, 0.32], CLAY: Tone = [0.3, 0.17, 0.11]

/** All the beams of a map as one mesh, in metres. */
export function gantryForm(list: ReadonlyArray<Gantry>): THREE.BufferGeometry | null {
  if (list.length === 0) return null
  const o = new Solid(), Z0 = 7.0, Z1 = 7.62, w = 0.24
  for (const g of list) o.at(new THREE.Matrix4().makeRotationZ(g.yaw).setPosition(g.x, g.y, g.z), () => {
    const n = Math.max(3, Math.round((g.to - g.from) / 1.3)), at = (i: number): number => g.from + ((g.to - g.from) * i) / n
    o.paint(STEEL)
    for (const x of [g.from, g.to]) {
      // A post of four angles and the laces between them.
      for (const a of [-w, w]) for (const b of [-w, w]) o.box(x + a * 0.6 - 0.03, x + a * 0.6 + 0.03, b - 0.03, b + 0.03, -0.3, Z1)
      for (let k = 0; k < 9; k++) { const z = 0.25 + k * 0.75, s = k % 2 ? 1 : -1; for (const b of [-w, w]) o.bar([x - w * 0.6 * s, b, z], [x + w * 0.6 * s, b, z + 0.75], 0.014, 4) }
      o.box(x - 0.3, x + 0.3, -0.36, 0.36, -0.5, 0.12)
    }
    for (const b of [-w, w]) for (const z of [Z0, Z1]) o.box(g.from, g.to, b - 0.032, b + 0.032, z - 0.032, z + 0.032)
    for (let i = 0; i < n; i++) { const s = i % 2; for (const b of [-w, w]) o.bar([at(i), b, s ? Z0 : Z1], [at(i + 1), b, s ? Z1 : Z0], 0.018, 4); o.bar([at(i), -w, Z0], [at(i + 1), w, Z0], 0.012, 4); o.bar([at(i), -w, Z1], [at(i), w, Z1], 0.012, 4) }
    for (const d of g.tracks) {
      // A tube down from the beam, the carrier on its insulator, the light arm to the contact wire.
      const s = d > (g.from + g.to) / 2 ? -1 : 1, x = d + s * 0.95, top: V3 = [d, 0, CARRIER_M + 0.03]
      o.paint(STEEL); o.box(d - 0.05, d + 0.05, -w, w, Z0 - 0.09, Z0 - 0.032); o.bar([x, 0, Z0], [x, 0, CONTACT_M + 0.12], 0.032, 8)
      o.paint(CLAY); for (let k = 0; k < 4; k++) o.bar([d, 0, Z0 - 0.1 - k * 0.12], [d, 0, Z0 - 0.18 - k * 0.12], 0.075, 8, 0.03)
      o.paint(TUBE); o.bar([d, 0, Z0 - 0.56], top, 0.014, 5)
      o.paint(CLAY); for (let k = 0; k < 3; k++) o.bar([x - s * (0.03 + k * 0.07), 0, CONTACT_M + 0.24], [x - s * (0.08 + k * 0.07), 0, CONTACT_M + 0.24], 0.055, 7, 0.025)
      o.paint(TUBE); o.pipe([[x - s * 0.24, 0, CONTACT_M + 0.24], [d + s * 0.2, 0, CONTACT_M + 0.13], [d, 0, CONTACT_M + 0.03]], 0.014, 5)
    }
  })
  return o.done()
}
