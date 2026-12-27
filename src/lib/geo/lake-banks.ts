// ─── lake-banks ───────────────────────────────────────────────────────────────
// Reeds where a lake, a pond or a slow river has a bank of its own, and over the
// wetlands the map has.
//
// PRESENTATION, like the shrubs under the trees: OSM says "wood", "meadow" or
// "wetland" behind a shore and never where a reed grows. They stand in patches with
// open water between, more of them behind a marsh or a wood than along a lawn, none
// by the sea, before a path, at a jetty or where the edge is built.
//
// Pure planning in metres; one instanced draw.

import * as THREE from 'three'
import { variate } from './feature-variation'
import { ringTester } from './pond-carve'
import { reedShape } from './port-shapes'
import { instanced, overWater, waterfrontFrame } from './port-waterfront'
import { propCapScale } from './scene-budget'
import { latLonToNormalized } from './geo-math'
import { groundFrameFor, type LayerMeshOptions } from './osm-scene'
import { bedDressing, dryCourses, type Loose } from './stream-bed'
import type { GreenCover, OsmFeature } from './osm-features'

type P = { x: number; y: number }

export const MAX_REEDS = Math.round(2600 * propCapScale())
/** Nothing is planted past this from the model: smaller than a pixel. */
const REACH_M = 520

export interface Reed { x: number; y: number; size: number; turn: number }

/** How much of a shore has reeds, by what grows behind it. */
const MARSH = 0.95, SHARE: Record<GreenCover, number> = { forest: 0.5, shrub: 0.6, orchard: 0.3, bare: 0.36, park: 0.18 }

/** Along one piece of natural shore, the water on the left of a → b. */
export function shoreReeds(a: P, b: P, share: number, key: string): Reed[] {
  const l = Math.hypot(b.x - a.x, b.y - a.y), out: Reed[] = []
  if (l < 0.3 || share <= 0) return out
  const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
  const n = Math.round(l / 0.55)
  for (let i = 0; i < n; i++) {
    const s = ((i + variate(`${key}:${i}`, 1)) / n) * l, x = a.x + ux * s, y = a.y + uy * s
    // Patches ten to twenty metres long, by the place itself: neighbours along the shore agree.
    const patch = 0.5 + 0.28 * Math.sin(x * 0.31 + y * 0.17) + 0.22 * Math.sin(x * 0.11 - y * 0.23 + 1.7)
    if (patch > share) continue
    const off = -0.35 + 2.3 * variate(`${key}:${i}`, 2) ** 1.4
    out.push({ x: x - uy * off, y: y + ux * off, size: 0.75 + 0.65 * variate(`${key}:${i}`, 3), turn: variate(`${key}:${i}`, 4) * Math.PI * 2 })
  }
  return out
}

/** The stretch of a → b inside the square of side 2 · reach round the model, as fractions of it. */
function withinReach(a: P, b: P, reach: number): [number, number] {
  let from = 0, to = 1
  for (const [p, d] of [[a.x, b.x - a.x], [a.y, b.y - a.y]]) {
    if (d === 0) { if (Math.abs(p) > reach) return [1, 0]; continue }
    const s = (-reach - p) / d, t = (reach - p) / d
    from = Math.max(from, Math.min(s, t)); to = Math.min(to, Math.max(s, t))
  }
  return [from, to]
}

export function buildLakeBanks(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions): THREE.Group | null {
  if (!opts.shoreLine) return null
  const at = waterfrontFrame(opts)
  const o = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0), mToN = groundFrameFor(opts).mToN
  const dx = (opts.shoreLine.ox - o.nx) / mToN, dy = (opts.shoreLine.oy - o.ny) / mToN
  const greens = features.filter((f) => f.kind === 'green' && f.ring && f.ring.length >= 3 && !f.style.court).map((f) => {
    const r = f.ring!.map(at.toLocal), xs = r.map((p) => p.x), ys = r.map((p) => p.y)
    return { r, on: ringTester(r), share: SHARE[f.style.cover ?? 'park'], wet: f.style.wetland === true, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  })
  if (greens.length === 0) return null
  const over = (x: number, y: number) => greens.filter((g) => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1 && g.on(x, y))
  const reeds: Reed[] = []
  opts.shoreLine.edges.forEach((e, i) => {
    if (e.sea) return
    const a = { x: e.a.x + dx, y: e.a.y + dy }, b = { x: e.b.x + dx, y: e.b.y + dy }, l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    if (Math.hypot(m.x, m.y) > REACH_M) return
    const behind = over(m.x + ((b.y - a.y) / l) * 3, m.y - ((b.x - a.x) / l) * 3)
    if (behind.length === 0) return
    reeds.push(...shoreReeds(a, b, Math.max(...behind.map((g) => (g.wet ? MARSH : g.share))), `reed${i}`))
  })
  // Marsh: clumps all over it, thinning with nothing.
  for (const g of greens) if (g.wet) {
    const step = Math.max(1.6, Math.sqrt(((g.x1 - g.x0) * (g.y1 - g.y0)) / 1500))
    for (let x = g.x0; x < g.x1; x += step) for (let y = g.y0; y < g.y1; y += step) {
      const key = `marsh${Math.round(x * 10)}:${Math.round(y * 10)}`, p = { x: x + variate(key, 1) * step, y: y + variate(key, 2) * step }
      if (variate(key, 3) < 0.6 && Math.hypot(p.x, p.y) < REACH_M && g.on(p.x, p.y)) reeds.push({ ...p, size: 0.6 + 0.6 * variate(key, 4), turn: variate(key, 5) * 6.28 })
    }
  }
  if (reeds.length === 0) return null
  // Ways and decks, as points every two metres: nobody wades to a jetty. Only where a reed can
  // be: a way with a corner on the far side of the world filled a set with its cells, and the
  // error took every lawn of the scene with it.
  const kept = new Set<number>(), cell = (x: number, y: number): number => (Math.floor(x / 3) + 4096) * 8192 + Math.floor(y / 3) + 4096
  for (const f of features) {
    if (!f.ring || (f.kind !== 'road' && f.kind !== 'pier' && f.kind !== 'bridge')) continue
    const r = f.ring.map(at.toLocal), half = Math.min(60, Math.max(1.5, (f.widthM ?? 2) / 2 + 1)), reach = REACH_M + half + 6
    for (let i = 1; i < r.length; i++) {
      const [from, to] = withinReach(r[i - 1], r[i], reach)
      if (!(from < to)) continue
      const a = r[i - 1], b = r[i], n = Math.max(1, Math.ceil((Math.hypot(b.x - a.x, b.y - a.y) * (to - from)) / 2))
      for (let k = 0; k <= n; k++) {
        const t = from + ((to - from) * k) / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t
        for (let u = -half; u <= half; u += 2) for (let v = -half; v <= half; v += 2) kept.add(cell(x + u, y + v))
      }
    }
  }
  const free = reeds.filter((r) => !kept.has(cell(r.x, r.y))), keep = Math.min(1, MAX_REEDS / Math.max(1, free.length))
  const used = keep === 1 ? free : free.filter((_, i) => Math.floor(i * keep) !== Math.floor((i + 1) * keep))
  const material = overWater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }))
  const mesh = instanced('lake-reeds', reedShape(), used.map((r) => {
    const z = at.isWater(r.x, r.y) ? at.waterZ(r.x, r.y) - 0.15 : at.groundZ(r.x, r.y) - 0.05, t = 0.85 + 0.3 * variate(`${r.x}`, 6)
    return { x: r.x, y: r.y, z, yaw: r.turn, sx: r.size, sz: r.size * (keep < 1 ? 1.1 : 1), tone: [t * 1.02, t, t * 0.9] }
  }), material)
  if (!mesh) return null
  const group = at.group('osm-lake-banks')
  mesh.renderOrder = 5
  group.add(mesh)
  group.userData.illustrative = true
  return group
}

/** Most stones in the dry beds of a district. */
export const MAX_BED_STONES = Math.round(2400 * propCapScale())

/** Every how many-th of a list to keep so that it fits: thinned all over, never cut at an end. */
const thinned = <T>(all: T[], most: number): T[] => all.length <= most ? all : all.filter((_, i) => Math.floor((i * most) / all.length) !== Math.floor(((i + 1) * most) / all.length))

/** A tuft of cane or rush, a metre high: blades from one foot, green below and straw at the tips. */
export function caneShape(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], nor: number[] = []
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996, c = Math.cos(a), s = Math.sin(a), foot = 0.05 + 0.11 * ((i * 7) % 5) / 4, lean = 0.16 + 0.26 * ((i * 3) % 7) / 6, h = 0.62 + 0.38 * ((i * 5) % 6) / 5, w = 0.022
    const at = (t: number, side: number): void => {
      const out = foot + lean * t * t, k = 0.75 + 0.35 * t
      pos.push(c * out - s * side * w * (1 - t * 0.6), s * out + c * side * w * (1 - t * 0.6), h * t * (1 - 0.12 * t))
      col.push((0.115 + 0.25 * t) * k, (0.150 + 0.17 * t) * k, (0.060 + 0.08 * t) * k)
      nor.push(c * 0.4, s * 0.4, 0.82)
    }
    at(0, -1); at(0, 1); at(0.6, 1); at(0, -1); at(0.6, 1); at(0.6, -1); at(0.6, -1); at(0.6, 1); at(1, 0)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

/** The stones and the cane of the streams that are dry most days (stream-bed). */
export function buildStreamBeds(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions): THREE.Group | null {
  const beds = dryCourses(features)
  if (!beds.length) return null
  const at = waterfrontFrame(opts), stones: Loose[] = [], cane: Loose[] = []
  const ways = features.filter((f) => (f.kind === 'road' || f.kind === 'rail') && f.ring && f.ring.length >= 2 && (f.vertical?.structure ?? 'ground') === 'ground')
    .map((f) => ({ line: f.ring!.map(at.toLocal), half: (f.widthM ?? 0) / 2 + 0.8 }))
  const cells = new Set<number>(), cell = (x: number, y: number): number => (Math.floor(x / 2) + 4096) * 8192 + Math.floor(y / 2) + 4096
  for (const { line, half } of ways) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 1.5))
    if (Math.min(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)) > REACH_M + 200) continue
    for (let k = 0; k <= n; k++) for (let u = -half; u <= half; u += 1.5) for (let v = -half; v <= half; v += 1.5) cells.add(cell(a.x + ((b.x - a.x) * k) / n + u, a.y + ((b.y - a.y) * k) / n + v))
  }
  const free = (p: Loose): boolean => Math.hypot(p.x, p.y) < REACH_M && !cells.has(cell(p.x, p.y))
  for (const f of beds) {
    const d = bedDressing(f.waterCourse!.line.map(at.toLocal), f.waterCourse!.widthM, f.id)
    stones.push(...d.stones.filter(free))
    cane.push(...d.cane.filter(free))
  }
  const shape = new THREE.IcosahedronGeometry(1, 0)
  shape.scale(1, 0.72, 0.62)
  const group = at.group('osm-stream-beds')
  const add = (mesh: THREE.InstancedMesh | null, shadow: boolean): void => { if (mesh) { mesh.renderOrder = 5; mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh) } }
  add(instanced('stream-stones', shape, thinned(stones, MAX_BED_STONES).map((r) => {
    const t = 0.72 + 0.5 * variate(`${r.x}`, 6)
    return { x: r.x, y: r.y, z: at.groundZ(r.x, r.y) + r.size * 0.3 + 0.12, yaw: r.turn, sx: r.size, sz: r.size, tone: [0.52 * t, 0.475 * t, 0.40 * t] }
  }), overWater(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true }))), false)
  add(instanced('stream-cane', caneShape(), thinned(cane, MAX_REEDS).map((r) => {
    const t = 0.85 + 0.35 * variate(`${r.x}`, 6)
    return { x: r.x, y: r.y, z: at.groundZ(r.x, r.y) - 0.05, yaw: r.turn, sx: r.size, sz: r.size * 1.3, tone: [t * 1.06, t, t * 0.9] }
  }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide })), false)
  if (!group.children.length) return null
  group.userData.illustrative = true
  return group
}
