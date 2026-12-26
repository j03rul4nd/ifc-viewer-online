// ─── platform-layer ───────────────────────────────────────────────────────────
// All the platforms of a district as four things to draw: the floors, what is
// built on them, the words on their signs, and what stands about (round the eye).

import * as THREE from 'three'
import { Plates } from '../entrance-plates'
import type { P3, RGB } from '../street-solids'
import type { Steps } from '../steps'
import { bar, drawFloor, drawHall, drawOpen, drawPier, drawRoof } from './platform-body'
import { planFit, type Fit, type SignAt } from './platform-fit'
import { KIND, platformMaterial, PlatformSoup } from './platform-material'
import type { PlatformStrip, StripAt } from './platform-strip'
import { drawBand } from './over-tracks'
import { drawLifts, drawStairs, type Openings } from './platform-stairs'
import { createStairwellMaterial } from '../metro-entrance-mesh'
import { geometryOf } from '../street-solids'
import { platformThings } from './platform-things'
import { drawRoofCell, type RoofCell } from './station-roof'
import { drawFront, type FrontAt } from './station-front'

export interface PlatformLayer {
  objects: THREE.Object3D[]
  triangles: number
  /** Vertices of the floors that belong to each platform, for picking. */
  ranges: Array<{ start: number; end: number; id: string }>
}

const BOX: RGB = [0.055, 0.062, 0.075], ROD: RGB = [0.3, 0.31, 0.32]
/** A sign: a box on two rods, its words on both sides. */
function drawSign(at: SignAt, p: PlatformStrip, out: PlatformSoup, plates: Plates): void {
  const u = { x: Math.cos(at.yaw), y: Math.sin(at.yaw) }, w = at.widthM / 2, q: StripAt = { s: 0, x: at.x, y: at.y, ux: u.x, uy: u.y, z: at.z, foot: 0, right: 0, left: 0, onRight: false, onLeft: false }
  const on = (e: number): StripAt => ({ ...q, s: e, x: q.x + u.x * e, y: q.y + u.y * e })
  bar(out, on(-w - 0.03), on(w + 0.03), -0.055, 0.055, -0.055, 0.055, -0.03, at.heightM + 0.03, -0.03, at.heightM + 0.03, BOX, at.cover)
  for (const e of [-w * 0.72, w * 0.72]) bar(out, on(e - 0.012), on(e + 0.012), -0.012, 0.012, -0.012, 0.012, at.heightM + 0.03, at.heightM + at.hangM, at.heightM + 0.03, at.heightM + at.hangM, ROD, at.cover, KIND.steel, 'rlse')
  const f = p.facts
  for (const s of [-1, 1] as const) {
    const foot = (up: number): P3 => [at.x + s * u.x * w - u.y * s * 0.058, at.y + s * u.y * w + u.x * s * 0.058, at.z + up]
    const along: P3 = [-s * u.x * at.widthM, -s * u.y * at.widthM, 0]
    if (at.kind === 'number') { plates.add({ ref: f.numbers.slice(0, 2).join(' · ') }, true, foot(0), along, [0, 0, at.heightM]); continue }
    plates.add({ name: f.name, sub: f.latin, centred: true }, false, foot(0), along, [0, 0, at.heightM])
  }
}

export function* platformLayerSteps(strips: ReadonlyArray<PlatformStrip>, piers: ReadonlyArray<{ x: number; y: number; yaw: number; lo: number; hi: number }> = [], fronts: ReadonlyArray<FrontAt & { z: number }> = [], roofs: ReadonlyArray<{ z: number; cells: ReadonlyArray<RoofCell> }> = [],
  ceilings: ReadonlyArray<{ ring: ReadonlyArray<{ x: number; y: number }>; holes: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>; z: number; /** Of a station: how high its wall is. */ bandM?: number }> = []): Steps<PlatformLayer | null> {
  if (!strips.length && !piers.length && !fronts.length && !roofs.length) return null
  const floor = new PlatformSoup(), body = new PlatformSoup(), fine = new PlatformSoup(), plates = new Plates(), fits: Fit[] = [], ranges: PlatformLayer['ranges'] = [], holes: Openings = { pos: [], hole: [], dim: [], axis: [] }
  for (const p of strips) {
    yield
    const start = floor.vertices
    drawFloor(p, floor)
    ranges.push({ start, end: floor.vertices, id: p.id })
    drawRoof(p, body, fine); drawHall(p, body); drawOpen(p, body, fine); drawStairs(p, body, fine, holes); drawLifts(p, body, fine)
    const plan = planFit(p)
    fits.push(...plan.fits)
    for (const s of plan.signs) drawSign(s, p, body, plates)
  }
  for (const c of piers) drawPier(c.x, c.y, c.yaw, c.lo, c.hi, body)
  // The underside of what stands over the tracks: panels, in the light of the lamps under it.
  for (const c of ceilings) if (c.bandM) drawBand(c.ring, c.z, c.bandM, body, fine)
  for (const c of ceilings) body.ceiling(c.ring, c.holes, c.z - 0.06, [0.36, 0.355, 0.335], KIND.wall, 0.8)
  for (const r of roofs) for (const c of r.cells) drawRoofCell(c, r.z, body, fine)
  for (const f of fronts) {
    const sign = drawFront(f, f.z, body)
    if (!sign) continue
    plates.add({ name: f.name, sub: f.latin, centred: true }, false, sign.foot, [-Math.sin(f.out) * sign.widthM, Math.cos(f.out) * sign.widthM, 0], [0, 0, sign.heightM])
  }
  yield
  const material = platformMaterial(), objects: THREE.Object3D[] = []
  const add = (soup: PlatformSoup, name: string): THREE.Mesh | null => {
    if (!soup.triangles) return null
    const m = new THREE.Mesh(soup.geometry(), material)
    m.name = name
    objects.push(m)
    return m
  }
  const ground = add(floor, 'osm-platform-floor'), built = add(body, 'osm-platform-body'), thin = add(fine, 'osm-platform-fine')
  if (ground) { ground.userData.receiveOnly = true; ground.userData.pickRanges = ranges }
  if (holes.pos.length) {
    const m = new THREE.Mesh(geometryOf({ position: [holes.pos, 3], normal: [holes.pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3], aHole: [holes.hole, 3], aDim: [holes.dim, 4], aAxis: [holes.axis, 3] }), createStairwellMaterial())
    m.name = 'osm-platform-stairwell'
    // On the floor, and before the buildings and whatever is clear.
    m.renderOrder = 4.6
    m.userData.receiveOnly = true
    objects.push(m)
  }
  // Shade under a roof is most of what makes it one.
  if (built) built.userData.standsUp = true
  if (thin) { thin.userData.receiveOnly = true; thin.raycast = () => {} }
  yield
  const words = plates.mesh(), things = platformThings(fits, thin, [...strips.flatMap((p) => p.at.filter((_, i) => i % 6 === 0)), ...roofs.flatMap((r) => r.cells.filter((_, i) => i % 6 === 0).map((c) => ({ x: c.x, y: c.y, z: r.z })))])
  if (words) { words.name = 'osm-platform-signs'; objects.push(words) }
  if (things) objects.push(things)
  return { objects, triangles: floor.triangles + body.triangles + fine.triangles + plates.triangles, ranges }
}
