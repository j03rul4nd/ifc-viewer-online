// ─── port-cargo ───────────────────────────────────────────────────────────────
// What works on a quay: the cranes the survey has, and the boxes it does not.
//
// A CRANE is mapped as a point. Where it stands is data; its size and which way it
// faces are not: it takes the usual size of its class and turns to the water.
//
// CONTAINERS ARE SCENERY, like parked cars. OSM says that an area is a container
// terminal and never which box is where, so stacks are laid out the way every yard
// is (blocks of six rows with lanes between, clear of the quay, the roads, the rails
// and the buildings) and only inside areas tagged for containers. They ride the
// scenery switch and carry `userData.illustrative`.

import * as THREE from 'three'
import { variate } from './feature-variation'
import { ringTester } from './pond-carve'
import { containerShape, craneShape, type CraneKind } from './port-shapes'
import { instanced, waterfrontFrame } from './port-waterfront'
import { propCapScale } from './scene-budget'
import type { LayerMeshOptions } from './osm-scene'
import type { OsmFeature } from './osm-features'

type P = { x: number; y: number }

const BOX = { l: 12.19, w: 2.44, h: 2.59 }
/** A block: bays end to end, rows side by side, and the lanes round it, metres. */
const BLOCK = { bays: 6, rows: 6, lane: 9, cross: 16 }
/** The apron the quay cranes work over: nothing is stacked there, metres. */
const APRON_M = 42
export const MAX_BOXES = Math.round(5200 * propCapScale())

export interface Box { x: number; y: number; yaw: number; tier: number; tone: number }

/** Paint a shipping line would call its own is left alone: rust, slate, sand, moss, grey. */
const PAINTS: ReadonlyArray<readonly number[]> = [
  [0.36, 0.13, 0.09], [0.10, 0.18, 0.28], [0.50, 0.49, 0.46], [0.16, 0.25, 0.18], [0.52, 0.30, 0.11], [0.24, 0.27, 0.30], [0.62, 0.61, 0.57], [0.30, 0.10, 0.12],
]

/**
 * The stacks of one yard. Pure: `free` says whether a point is clear, `quay` whether
 * the water is within the apron.
 */
export function planYard(
  id: string, ring: ReadonlyArray<P>, free: (x: number, y: number) => boolean, quay: (x: number, y: number) => boolean, max: number,
): Box[] {
  // Laid along the longest side: the quay, or the railway behind it.
  let dir = { x: 1, y: 0 }, long = 0
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y)
    if (l > long) { long = l; dir = { x: (q.x - p.x) / l, y: (q.y - p.y) / l } }
  }
  const u = ring.map((p) => p.x * dir.x + p.y * dir.y), v = ring.map((p) => -p.x * dir.y + p.y * dir.x)
  const u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v)
  const inside = ringTester(ring as P[])
  const at = (a: number, b: number): P => ({ x: a * dir.x - b * dir.y, y: a * dir.y + b * dir.x })
  const clear = (a: number, b: number): boolean => { const p = at(a, b); return inside(p.x, p.y) && free(p.x, p.y) && !quay(p.x, p.y) }
  const slots: Array<{ a: number; b: number; tiers: number; key: string }> = []
  const U = BLOCK.bays * (BOX.l + 0.5) + BLOCK.cross, V = BLOCK.rows * (BOX.w + 0.35) + BLOCK.lane
  let boxes = 0
  for (let j = 0; v0 + j * V < v1; j++) for (let i = 0; u0 + i * U < u1; i++) {
    const block = `${id}:${i}:${j}`, full = 1.6 + 3.2 * variate(block, 1)
    if (variate(block, 2) < 0.1) continue
    for (let bay = 0; bay < BLOCK.bays; bay++) for (let row = 0; row < BLOCK.rows; row++) {
      const a = u0 + 6 + i * U + (bay + 0.5) * (BOX.l + 0.5), b = v0 + 6 + j * V + (row + 0.5) * (BOX.w + 0.35), h = BOX.l / 2, w = BOX.w / 2
      if (!clear(a - h, b - w) || !clear(a + h, b - w) || !clear(a + h, b + w) || !clear(a - h, b + w) || !clear(a, b)) continue
      const key = `${block}:${bay}:${row}`
      const tiers = Math.max(0, Math.min(5, Math.round(full + (variate(`${block}:${bay}`, 3) - 0.5) * 2 + (variate(key, 4) - 0.5) * 1.6)))
      if (tiers) { slots.push({ a, b, tiers, key }); boxes += tiers }
    }
  }
  // Too many: whole stacks stay as they are and the upper boxes go, evenly.
  const share = Math.min(1, max / Math.max(1, boxes)), out: Box[] = []
  for (const s of slots) {
    const n = share === 1 ? s.tiers : Math.floor(s.tiers * share + variate(s.key, 5))
    const p = at(s.a, s.b), yaw = Math.atan2(dir.y, dir.x)
    for (let t = 0; t < n && out.length < max; t++) out.push({ ...p, yaw, tier: t, tone: Math.floor(variate(`${s.key}:${t}`, 6) * PAINTS.length) })
  }
  return out
}

/** Stacks in the container yards, or null where none is mapped. Scenery. */
export function buildContainerYards(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions): { object: THREE.Group; count: number } | null {
  const yards = features.filter((f) => f.kind === 'pier' && f.style.pierKind === 'yard' && f.ring && f.ring.length >= 3)
  if (yards.length === 0) return null
  const at = waterfrontFrame(opts)
  // What is in the way, on a grid of three metres.
  const C = 3, taken = new Set<number>(), cell = (x: number, y: number): number => (Math.floor(x / C) + 4096) * 8192 + Math.floor(y / C) + 4096
  for (const f of features) {
    if (!f.ring) continue
    if (f.kind === 'building' && f.ring.length >= 3) {
      const r = f.ring.map(at.toLocal), on = ringTester(r)
      const xs = r.map((p) => p.x), ys = r.map((p) => p.y)
      for (let x = Math.min(...xs) - C; x <= Math.max(...xs) + C; x += C) for (let y = Math.min(...ys) - C; y <= Math.max(...ys) + C; y += C) if (on(x, y) || on(x + C, y) || on(x, y + C) || on(x - C, y) || on(x, y - C)) taken.add(cell(x, y))
    } else if ((f.kind === 'road' || f.kind === 'rail') && f.widthM !== undefined) {
      const r = f.ring.map(at.toLocal), half = f.widthM / 2 + 2
      for (let i = 1; i < r.length; i++) {
        const a = r[i - 1], b = r[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / C))
        for (let k = 0; k <= n; k++) for (let x = -half; x <= half; x += C * 0.9) for (let y = -half; y <= half; y += C * 0.9) taken.add(cell(a.x + ((b.x - a.x) * k) / n + x, a.y + ((b.y - a.y) * k) / n + y))
      }
    }
  }
  // Asked for every corner of every box: once per cell is enough.
  const apron = new Map<number, boolean>()
  const quay = (x: number, y: number): boolean => {
    const k = cell(x, y), hit = apron.get(k)
    if (hit !== undefined) return hit
    const near = nearQuay((Math.floor(x / C) + 0.5) * C, (Math.floor(y / C) + 0.5) * C)
    apron.set(k, near)
    return near
  }
  const nearQuay = (x: number, y: number): boolean => {
    for (let q = 0; q < 8; q++) { const c = Math.cos((q * Math.PI) / 4), s = Math.sin((q * Math.PI) / 4); if (at.isWater(x + c * APRON_M, y + s * APRON_M) || at.isWater(x + c * APRON_M / 2, y + s * APRON_M / 2)) return true }
    return at.isWater(x, y)
  }
  const boxes: Box[] = []
  for (const f of yards) boxes.push(...planYard(f.id, f.ring!.map(at.toLocal), (x, y) => !taken.has(cell(x, y)) && Math.abs(x) < 900 && Math.abs(y) < 900, quay, MAX_BOXES - boxes.length))
  const mesh = instanced('port-containers', containerShape(), boxes.map((b) => ({ x: b.x, y: b.y, z: at.groundZ(b.x, b.y) + 0.12 + b.tier * (BOX.h + 0.02), yaw: b.yaw, tone: PAINTS[b.tone] })),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 }))
  if (!mesh) return null
  const group = at.group('osm-container-yards')
  group.userData.illustrative = true
  mesh.renderOrder = 5
  group.add(mesh)
  return { object: group, count: boxes.length }
}

/** The mapped cranes, standing where they are mapped and turned to the water. */
export function buildCranes(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions): THREE.Group | null {
  const cranes = features.filter((f) => f.kind === 'pier' && f.style.pierKind === 'crane' && (f.point || f.ring))
  if (cranes.length === 0) return null
  const at = waterfrontFrame(opts), group = at.group('osm-cranes')
  for (const kind of ['gantry', 'portal', 'tower', 'jib'] as CraneKind[]) {
    const mine = cranes.filter((f) => (f.style.crane ?? 'portal') === kind).map((f) => {
      const r = f.point ? [at.toLocal(f.point)] : f.ring!.map(at.toLocal)
      const x = r.reduce((s, p) => s + p.x, 0) / r.length, y = r.reduce((s, p) => s + p.y, 0) / r.length
      let yaw = variate(f.id, 1) * Math.PI * 2, best = Infinity
      for (let q = 0; q < 24; q++) for (let d = 4; d < Math.min(best, 70); d += 4) {
        const a = (q * Math.PI) / 12
        if (at.isWater(x + Math.cos(a) * d, y + Math.sin(a) * d)) { best = d; yaw = a; break }
      }
      return { x, y, z: at.groundZ(x, y), yaw }
    })
    const mesh = instanced(`port-crane-${kind}`, craneShape(kind), mine, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }))
    if (mesh) { mesh.renderOrder = 5; mesh.userData.standsUp = true; group.add(mesh) }
  }
  group.userData.estimated = 'the size is the usual one of its class and it faces the nearest water'
  return group.children.length ? group : null
}
