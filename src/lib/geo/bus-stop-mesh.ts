// ─── bus-stop-mesh ────────────────────────────────────────────────────────────
// Bus stop plans → meshes. One instanced mesh per model (and one for its glass),
// one for the platforms of terminals, one for what lies on the pavement, one for
// the words. The instanced ones are shared out in squares with the rest of the
// furniture (city-levels), which drops them when they are too small to see.

import * as THREE from 'three'
import { latLonToNormalized } from './geo-math'
import type { OsmFeature } from './osm-features'
import { drivesOnLeft } from './driving-side'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { drawnGroundM } from './ground-conform'
import type { PatchSamples } from './ground-samples'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { Plates, STRIP_ASPECT, CHIP_ASPECT } from './entrance-plates'
import { busGlassMaterial, busSolidMaterial, busStopModel, Shape } from './bus-stop-models'
import { drawIsland, islandRoofM } from './bus-island-mesh'
import { busStopConvention } from './bus-stop-style'
import { sceneBusStopSteps, type BusItem, type BusPlanOptions, type BusSlot, type BusStopPlan, type V } from './bus-stop-plan'
import type { P3, RGB } from './street-solids'
import type { Steps } from './steps'
import { runToEnd } from './steps'
import { runSliced, type SliceOptions } from './render-scheduler'

export interface BusLayerOptions extends StreetFurnitureOptions { groundGrid?: PatchSamples | null }
export interface BusLayer { object: THREE.Group; count: number; counts: Record<string, number>; triangles: number; plans: BusStopPlan[] }

/** Top of the pavement over the ground (as in metro-entrance-mesh). */
const PAVEMENT_M = 0.31
/** Stops whose words are drawn, the nearest to the project first. */
const NAMED = 90
const YELLOW: RGB = [0.72, 0.47, 0.035], YELLOW_UP: RGB = [0.85, 0.58, 0.07], GREY: RGB = [0.5, 0.485, 0.45], GREY_UP: RGB = [0.63, 0.615, 0.57]

/** The country's ways and the side it drives on: what every plan starts from. */
export function busPlanOptions(lat: number, lon: number): BusPlanOptions & { key: string } {
  const drivesLeft = drivesOnLeft(lat, lon), style = busStopConvention(lat, lon)
  return { drivesLeft, style, key: `${lat},${lon}` }
}

/** The plans of these features, in the local metres of `localFrame`. */
export function* busPlansFor(features: ReadonlyArray<OsmFeature>, lat: number, lon: number, mToN: number): Steps<BusStopPlan[]> {
  const o = latLonToNormalized(lat, lon), how = busPlanOptions(lat, lon)
  return yield* sceneBusStopSteps(features, (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN } }, how, how.key)
}

export function buildBusStops(features: ReadonlyArray<OsmFeature>, opts: BusLayerOptions): BusLayer | null {
  return runToEnd(busLayerSteps(features, opts))
}
/** `buildBusStops` a slice at a time; `undefined` means cancelled. */
export function buildBusStopsSliced(features: ReadonlyArray<OsmFeature>, opts: BusLayerOptions, slice: SliceOptions = {}): Promise<BusLayer | null | undefined> {
  return runSliced(busLayerSteps(features, opts), slice)
}

function* busLayerSteps(features: ReadonlyArray<OsmFeature>, opts: BusLayerOptions): Steps<BusLayer | null> {
  const islands = features.filter((f) => f.style.busIsland && f.ring)
  if (!islands.length && !features.some((f) => f.style.busStop)) return null
  const L = localFrame(opts), lat = opts.anchorLat, lon = opts.anchorLon ?? 0
  const plans = (yield* busPlansFor(features, lat, lon, L.mToN)).filter((p) => !L.excluded(p))
  const { style } = busPlanOptions(lat, lon)
  const ground = (p: V): number => {
    if (!opts.groundGrid || L.onBridge(p)) return L.groundM(p)
    return L.frame.zAtElevationM(drawnGroundM(opts.groundGrid, L.origin.nx + p.x * L.mToN, L.origin.ny + p.y * L.mToN)) / L.mToN
  }
  const spots = new Map<BusSlot, Array<BusItem & { z: number }>>()
  const solid = new Shape(), floor = new Shape(), flat = new Shape(), plates = new Plates(), counts: Record<string, number> = {}
  const roofs = new Map<string, number>()
  const boards = plans.filter((p) => p.island)
  for (const f of islands) {
    yield
    const ring = f.ring!.map(L.toLocal)
    if (L.excluded(ring[0])) continue
    drawIsland(f, ring, { solid, floor, flat, ground, liftM: PAVEMENT_M + 0.03, taken: (q) => boards.some((b) => Math.hypot(b.x - q.x, b.y - q.y) < 1) })
    roofs.set(f.id, islandRoofM(f))
    counts.island = (counts.island ?? 0) + 1
  }
  let named = 0
  for (const p of [...plans].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))) {
    yield
    for (const it of p.items) {
      const z = ground(it) + PAVEMENT_M
      const list = spots.get(it.slot)
      if (list) list.push({ ...it, z }); else spots.set(it.slot, [{ ...it, z }])
      counts[it.slot] = (counts[it.slot] ?? 0) + 1
    }
    if (named < NAMED && (p.name || p.number)) { named++; words(p, plates, solid, ground, roofs.get(p.island ?? '') ?? 0) }
    if (p.tactile && !p.island) tactile(p, flat, ground, style.tactile === 'yellow')
  }

  const group = L.group('osm-bus-stops')
  // Where each stands is worked out from a point near the kerb: see `estimated` in the plans.
  group.userData.approximate = true
  group.userData.plans = plans
  let triangles = 0
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 0, 1)
  for (const [slot, list] of spots) {
    yield
    const model = busStopModel(slot)
    for (const [geo, glass] of [[model.solid, false], [model.glass, true]] as const) {
      if (!geo) continue
      const mesh = new THREE.InstancedMesh(geo, glass ? busGlassMaterial(!!model.milky) : busSolidMaterial(), list.length)
      mesh.name = `osm-furniture-bus-${slot}${glass ? '-glass' : ''}`
      list.forEach((s, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.yaw), one)))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
      if (glass) { mesh.renderOrder = 5.5; mesh.userData.noShadow = true }
      triangles += (geo.getAttribute('position').count / 3) * list.length
      group.add(mesh)
    }
  }
  for (const [s, name] of [[solid, 'osm-bus-platforms'], [floor, 'osm-bus-floors'], [flat, 'osm-bus-tactile']] as const) {
    if (!s.pos.length) continue
    const material = busSolidMaterial(), mesh = new THREE.Mesh(s.geometry(), material)
    mesh.name = name
    if (s !== solid) {
      // In the transparent pass and after the streets (4), which write no depth and
      // lean towards the eye: seen from afar they were painted over the platforms.
      applyGroundDepthNudge(material)
      material.transparent = true; material.forceSinglePass = true; material.roughness = 0.8
      mesh.renderOrder = s === floor ? 4.6 : 4.7
      if (s === flat) { material.depthWrite = false; material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -4; mesh.userData.receiveOnly = true }
    }
    triangles += s.pos.length / 9
    group.add(mesh)
  }
  const text = plates.mesh()
  if (text) { text.name = 'osm-bus-stop-plates'; triangles += plates.triangles; group.add(text) }
  return { object: group, count: plans.length, counts, triangles, plans }
}

/** The number and the name, as mapped, on whatever the stop has for them. */
function words(p: BusStopPlan, plates: Plates, solid: Shape, ground: (p: V) => number, roofM: number): void {
  const strip = (it: V, yaw: number, z: number, at: P3, wide: number, side: 'road' | 'along', both: boolean): void => {
    const c = Math.cos(yaw), s = Math.sin(yaw), high = wide / STRIP_ASPECT
    const W = (x: number, y: number, h: number): P3 => [it.x + x * c - y * s, it.y + x * s + y * c, z + h]
    const t = { ref: p.number, name: p.name }
    if (side === 'road') { plates.add(t, false, W(at[0], at[1] - wide / 2, at[2]), [-s * wide, c * wide, 0], [0, 0, high]); return }
    // Along the street: read by those who come from either end.
    plates.add(t, false, W(at[0] - wide / 2, at[1] - 0.026, at[2]), [c * wide, s * wide, 0], [0, 0, high])
    if (both) plates.add(t, false, W(at[0] + wide / 2, at[1] + 0.026, at[2]), [-c * wide, -s * wide, 0], [0, 0, high])
  }
  for (const it of p.items) {
    const z = ground(it) + PAVEMENT_M
    if (it.slot === 'shelter') strip(it, it.yaw, z, [0.998, -0.7, 2.5], 1.7, 'road', false)
    else if (it.slot === 'shelter-narrow') strip(it, it.yaw, z, [0.675, -0.5, 2.5], 1.4, 'road', false)
    else if (it.slot === 'shelter-jp') strip(it, it.yaw, z, [0.86, 0, 2.5], 1.5, 'road', false)
    else if (it.slot === 'shelter-jp-short') strip(it, it.yaw, z, [0.61, 0, 2.5], 1.3, 'road', false)
    else if (it.slot === 'pole-jp') strip(it, it.yaw, z, [0, 0, 1.86], 0.63, 'along', true)
    else if (it.slot === 'flag' && p.number) {
      const c = Math.cos(it.yaw), s = Math.sin(it.yaw), w = 0.48, h = w / CHIP_ASPECT
      const W = (x: number, y: number, k: number): P3 => [it.x + x * c - y * s, it.y + x * s + y * c, z + k]
      solid.at(it.x, it.y, it.yaw); solid.box(0.05, -0.015, z + 2.05, 0.55, 0.015, z + 2.31, [0.46, 0.475, 0.49])
      plates.add({ ref: p.number }, true, W(0.06, -0.018, 2.06), [c * w, s * w, 0], [0, 0, h])
      plates.add({ ref: p.number }, true, W(0.54, 0.018, 2.06), [-c * w, -s * w, 0], [0, 0, h])
    } else if (it.slot === 'bay-board' && roofM > 0) {
      // Hung from the roof, across the platform, over the head of the queue.
      const yaw = it.yaw, hang = roofM - 0.62
      strip(it, yaw, z, [-0.1, 0.75, hang], 1.9, 'along', true)
      solid.at(it.x, it.y, yaw)
      solid.box(-1.08, 0.727, z + hang - 0.03, 0.88, 0.773, z + hang + 0.35, [0.3, 0.32, 0.335])
      for (const x of [-0.9, 0.7]) solid.box(x - 0.015, 0.735, z + hang + 0.35, x + 0.015, 0.765, z + roofM + 0.05, [0.3, 0.32, 0.335])
    } else if (it.slot === 'bay-board') strip(it, it.yaw, z, [0.05, 0, 1.96], 1, 'road', false)
  }
  solid.at(0, 0, 0)
}

/** What a stick or a foot finds at the boarding point. */
function tactile(p: BusStopPlan, flat: Shape, ground: (p: V) => number, yellow: boolean): void {
  const n = p.out, t = p.travel, head = p.items[p.items.length - 1]
  const lead = p.items.find((i) => i.slot === 'pole-jp' || i.slot === 'flag') ?? null
  const s0 = lead ? (lead.x - p.kerb.x) * t.x + (lead.y - p.kerb.y) * t.y - 0.9 : 1.4
  const P = (across: number, along: number, up: number): P3 => {
    const q = { x: p.kerb.x + n.x * across + t.x * along, y: p.kerb.y + n.y * across + t.y * along }
    return [q.x, q.y, ground(q) + PAVEMENT_M + 0.015 + up]
  }
  const pad = (a0: number, a1: number, b0: number, b1: number, up: number, tone: RGB): void => flat.quad(P(a0, b0, up), P(a1, b0, up), P(a1, b1, up), P(a0, b1, up), tone)
  flat.at(0, 0, 0)
  const back = Math.max(1.6, Math.min(3.6, (head.x - p.kerb.x) * n.x + (head.y - p.kerb.y) * n.y + 0.9))
  if (yellow) {
    // Dots along the kerb where one gets on, and the bars that lead there.
    for (let k = -4; k < 4; k++) {
      pad(0.4, 0.7, s0 + k * 0.3 + 0.006, s0 + k * 0.3 + 0.294, 0, YELLOW)
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) pad(0.425 + i * 0.07, 0.465 + i * 0.07, s0 + k * 0.3 + 0.03 + j * 0.07, s0 + k * 0.3 + 0.07 + j * 0.07, 0.006, YELLOW_UP)
    }
    for (let a = 0.7; a < back; a += 0.3) {
      pad(a + 0.006, a + 0.294, s0 - 0.15, s0 + 0.15, 0, YELLOW)
      for (let i = 0; i < 4; i++) pad(a + 0.02, a + 0.28, s0 - 0.12 + i * 0.07, s0 - 0.085 + i * 0.07, 0.006, YELLOW_UP)
    }
  } else {
    // A ribbed band straight across the pavement to the doors.
    for (let a = 0.35; a < back - 0.05; a += 0.4) {
      const e = Math.min(back, a + 0.392)
      for (const k of [-0.4, 0]) { pad(a, e, s0 + k + 0.004, s0 + k + 0.396, 0, GREY); for (let i = 0; i < 4; i++) pad(a + 0.02, e - 0.02, s0 + k + 0.04 + i * 0.09, s0 + k + 0.09 + i * 0.09, 0.006, GREY_UP) }
    }
  }
}
