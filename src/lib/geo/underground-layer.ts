// ─── Underground OSM layer ────────────────────────────────────────────────────
// Road tunnels, rail tunnels, metro lines and underground platforms, drawn AT
// DEPTH for the subsurface view (subsurface.ts).
//
// On the surface map these are a muted trace (roads) or nothing at all (rail
// in tunnel is skipped). That is right there: a tunnel drawn on the surface
// runs through the houses above it. Underground it is the context the user came
// for — the metro line their station IFC hangs off, the tunnel their road IFC
// continues.
//
// ★ THE DEPTH IS ESTIMATED, AND SAYS SO. OSM does not map depth: `layer` is an
// ORDER, not metres (see vertical.ts — `layer × 5 m` was rejected for the
// surface solver). Here the estimate is only ever context drawn in the
// x-ray/cut view, never something a measurement is taken from, so it uses
// typical depths per system with `layer` deepening the order, and every mesh
// carries `userData.approximate = true`. Where an IFC exists, the IFC wins: the
// caller skips everything inside its footprint.
//
// STATIONS and their lines are solved first (station-levels): which levels there
// are, how deep each one is, what joins them. station-xray draws that. What is
// below here draws roads, and lines of a reply that carries no station parts.
//
// Portals: a road or mainline tunnel whose end does not continue into another
// tunnel way surfaces there, ramping at a grade the system could actually
// drive. Metro ends are NOT ramped: a metro way usually ends at the edge of the
// query box or at the next tunnel segment, not at a portal, and ramping those
// put a ramp in the middle of every line that crossed the box edge.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import type { GroundFrame } from './ground-frame'
import { latLonToNormalized } from './geo-math'
import { solveStationLevels, stationLevelSteps, stationPartsOf, type StationModel } from './station-levels'
import { levelTone, stationXraySteps, type DepthTag } from './station-xray'
import { runToEnd, type Steps } from './steps'
import { runSliced, type SliceOptions } from './render-scheduler'
import { sampleProfile, type SolvedProfile } from './vertical-network'
import { VAULT_COVER_M, VAULT_FROM_M, vaultCrownM } from './earthworks'
import { vaultLine } from './tunnel-portal'

export type UndergroundSystem = 'road' | 'metro' | 'rail' | 'platform'

export interface UndergroundWay {
  id: string
  system: UndergroundSystem
  /** Centreline (ways) or outline (platforms), as mapped. */
  points: Array<{ lat: number; lon: number }>
  widthM: number
  layer: number
  name?: string
}

/** Typical depth to the running surface, metres below ground. */
export const TYPICAL_DEPTH_M: Record<UndergroundSystem, number> = {
  road: 10,
  rail: 14,
  metro: 18,
  platform: 18,
}
/** Each step of `layer` below −1 goes this much deeper — an order, made visible. */
export const LAYER_STEP_M = 6
/** Steepest a portal ramp may be, per system. */
const PORTAL_GRADE: Record<UndergroundSystem, number> = { road: 0.06, rail: 0.03, metro: 0.04, platform: 0 }
/** Clear height of the tube drawn around the running surface. */
const TUBE_HEIGHT_M: Record<UndergroundSystem, number> = { road: 6, rail: 6.5, metro: 5.5, platform: 4 }
/**
 * Depth at a mouth: the headroom and the roof that the surface digs down to
 * there (sunk-ways). From zero, the tube came up through the street.
 */
export const PORTAL_DEPTH_M: Record<UndergroundSystem, number> = { road: 5.9, rail: 6.9, metro: 6.9, platform: 0 }
/** Between two ribs of a vault, metres. */
const RIB_M = 18
/** Kerb-high walls: with a lid on, a tunnel hides whatever runs under it. */
const ROAD_WALL_M = 1.2

const TONE: Record<UndergroundSystem, THREE.Color> = {
  road: new THREE.Color(0xd9a441),
  rail: new THREE.Color(0x9aa1ad),
  metro: new THREE.Color(0x3f7fd9),
  platform: new THREE.Color(0xe6dfc8),
}

const LINE_WHITE = new THREE.Color(0xf4f1e6)

function isMetro(f: OsmFeature): boolean {
  return f.style?.railSystem === 'subway' || f.style?.railSystem === 'light_rail'
}

/**
 * The OSM features that run underground and are worth drawing there.
 * Arcades (`covered`) and trenches are at or open to the surface and are
 * already drawn by the surface builders.
 */
export function selectUnderground(features: ReadonlyArray<OsmFeature>): UndergroundWay[] {
  const out: UndergroundWay[] = []
  for (const f of features) {
    if (f.kind !== 'road' && f.kind !== 'rail') continue
    if (!f.ring || f.ring.length < 2) continue
    const v = f.vertical
    const platform = f.style?.railKind === 'platform'
    const below = v?.structure === 'tunnel' || (platform && (v?.layer ?? 0) < 0)
    if (!below) continue
    const system: UndergroundSystem = platform ? 'platform'
      : f.kind === 'road' ? 'road'
      : isMetro(f) ? 'metro' : 'rail'
    // Footways and cycleways in tunnel are pedestrian passages, not context.
    if (system === 'road' && f.functional === 'pedestrian') continue
    out.push({
      id: f.id,
      system,
      points: f.ring,
      widthM: Math.max(system === 'road' ? 7 : 4.5, f.widthM ?? 0),
      layer: v?.layer ?? 0,
      name: f.name,
    })
  }
  return out
}

/** Depth below ground of a way's running surface away from any portal. */
export function fullDepthM(w: Pick<UndergroundWay, 'system' | 'layer'>): number {
  return TYPICAL_DEPTH_M[w.system] + LAYER_STEP_M * Math.max(0, -w.layer - 1)
}

const endKey = (p: { lat: number; lon: number }): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

/**
 * Ends of tunnel ways that are PORTALS: not shared with any other underground
 * way. Only roads and mainline rail are offered portals (see the file header).
 */
export function portalEnds(ways: ReadonlyArray<UndergroundWay>): Set<string> {
  const count = new Map<string, number>()
  for (const w of ways) {
    if (w.system === 'platform') continue
    for (const p of [w.points[0], w.points[w.points.length - 1]]) {
      const k = endKey(p)
      count.set(k, (count.get(k) ?? 0) + 1)
    }
  }
  const portals = new Set<string>()
  for (const w of ways) {
    if (w.system !== 'road' && w.system !== 'rail') continue
    for (const p of [w.points[0], w.points[w.points.length - 1]]) {
      if (count.get(endKey(p)) === 1) portals.add(endKey(p))
    }
  }
  return portals
}

/**
 * Depth at each station along a way, in metres below ground.
 *
 * Full depth in the middle; at a portal end, a straight ramp at the system's
 * grade, never longer than 40 % of the way so a short tunnel still dips.
 */
export function depthProfile(
  w: UndergroundWay,
  stationsM: ReadonlyArray<number>,
  portals: ReadonlySet<string>,
): number[] {
  const full = fullDepthM(w)
  const total = stationsM[stationsM.length - 1] ?? 0
  const grade = PORTAL_GRADE[w.system]
  const mouth = Math.min(full, PORTAL_DEPTH_M[w.system])
  const ramp = grade > 0 ? Math.min((full - mouth) / grade, 0.4 * total) : 0
  const startPortal = ramp > 0 && portals.has(endKey(w.points[0]))
  const endPortal = ramp > 0 && portals.has(endKey(w.points[w.points.length - 1]))
  return stationsM.map((s) => {
    let k = 1
    if (startPortal) k = Math.min(k, s / ramp)
    if (endPortal) k = Math.min(k, (total - s) / ramp)
    return mouth + (full - mouth) * Math.max(0, Math.min(1, k))
  })
}

export interface UndergroundLayerOptions {
  frame: GroundFrame
  /** True where an IFC model stands: the model is the truth there. */
  skip?: (nx: number, ny: number) => boolean
  /** Where the project is: the stations nearest to it get their depths written. */
  focus?: { nx: number; ny: number }
  /**
   * The levels the streets were given (vertical-network). A road or a railway into a hill runs
   * from mouth to mouth: so many metres under the ground, it went up the mountain and down again.
   */
  vertical?: ReadonlyMap<string, SolvedProfile> | null
}

export interface UndergroundLayer {
  object: THREE.Group
  counts: Record<UndergroundSystem, number>
  /** The solved stations drawn, for whoever needs their levels. */
  stations: StationModel | null
}

const solvedFor = new WeakMap<ReadonlyArray<OsmFeature>, StationModel>()

/** The stations of a set of features, solved once per set. */
export function stationsOf(features: ReadonlyArray<OsmFeature>): StationModel {
  let model = solvedFor.get(features)
  if (!model) { model = solveStationLevels(stationPartsOf(features)); solvedFor.set(features, model) }
  return model
}

/** One storey of the stations drawn, for a legend. */
export interface LevelKey { level: number; floor?: string; color: string; fromM: number; toM: number }

/** What the view drew, for the panel. */
export interface UndergroundCounts extends Record<UndergroundSystem, number> { levels?: LevelKey[] }

/** The storeys that the stations with platforms have, with the depths they were given. */
export function levelKeys(model: StationModel | null): LevelKey[] {
  const out = new Map<number, LevelKey & { names: Set<string> }>()
  for (const s of model?.stations ?? []) if (s.levels.some((l) => l.platform)) for (const l of s.levels) {
    // Between two storeys: drawn with the one below it.
    const level = Math.floor(l.level)
    const k = out.get(level) ?? { level, color: `#${new THREE.Color(...levelTone(level)).getHexString()}`, fromM: l.depthM, toM: l.depthM, names: new Set<string>() }
    k.fromM = Math.min(k.fromM, l.depthM); k.toM = Math.max(k.toM, l.depthM)
    if (l.floor) k.names.add(l.floor)
    out.set(level, k)
  }
  return [...out.values()].sort((a, b) => b.level - a.level)
    .map(({ names, ...k }) => ({ ...k, ...(names.size === 1 ? { floor: [...names][0] } : {}) }))
}

/** Depth tags drawn at most: each is a picture of its own. */
const MAX_TAGS = 16

/** `−2  ≈ 11 m` on a plate. Numbers only: it reads the same in every language. */
function tagSprite(t: DepthTag): THREE.Sprite | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512; canvas.height = 144
  const g = canvas.getContext('2d')
  if (!g) return null
  g.scale(2, 2)
  g.fillStyle = 'rgba(18,26,34,0.88)'
  g.beginPath(); g.roundRect(2, 2, 252, 68, 16); g.fill()
  // A guess has a broken frame, like the walls of its level.
  g.strokeStyle = `#${new THREE.Color(...levelTone(t.level)).lerp(new THREE.Color(1, 1, 1), 0.25).getHexString()}`; g.lineWidth = 4; g.setLineDash(t.guess ? [12, 9] : [])
  g.stroke()
  g.textBaseline = 'middle'
  g.fillStyle = '#7fe3a8'; g.font = '700 40px system-ui, sans-serif'; g.textAlign = 'left'
  g.fillText(t.floor ?? String(t.level).replace('-', '\u2212'), 20, 38)
  g.fillStyle = '#ffffff'; g.font = '600 36px system-ui, sans-serif'; g.textAlign = 'right'
  g.fillText(`\u2248 ${Math.round(t.depthM)} m`, 236, 38)
  const map = new THREE.CanvasTexture(canvas)
  map.anisotropy = 4
  map.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true })
  material.userData.subsurfaceOwned = true
  return new THREE.Sprite(material)
}

/** Free what `buildUndergroundLayer` made. */
export function disposeUndergroundLayer(object: THREE.Object3D): void {
  object.removeFromParent()
  object.traverse((o) => {
    const m = o as THREE.Mesh | THREE.Sprite
    const material = m.material as (THREE.Material & { map?: THREE.Texture | null }) | undefined
    if (!material) return
    material.map?.dispose()
    material.dispose()
    // Every sprite shares three's own geometry.
    if (!(m as THREE.Sprite).isSprite) m.geometry.dispose()
  })
}

/**
 * Build the layer: a rectangular tube per way segment around the running
 * surface, and a slab plus a ghost box per underground platform.
 */
export function buildUndergroundLayer(
  features: ReadonlyArray<OsmFeature>,
  opts: UndergroundLayerOptions,
): UndergroundLayer | null {
  return runToEnd(undergroundSteps(features, opts))
}

/** `buildUndergroundLayer` a slice at a time; `undefined` means cancelled. */
export function buildUndergroundLayerSliced(
  features: ReadonlyArray<OsmFeature>, opts: UndergroundLayerOptions, slice: SliceOptions = {},
): Promise<UndergroundLayer | null | undefined> {
  return runSliced(undergroundSteps(features, opts), slice)
}

function* undergroundSteps(features: ReadonlyArray<OsmFeature>, opts: UndergroundLayerOptions): Steps<UndergroundLayer | null> {
  let stations = solvedFor.get(features)
  if (!stations) { stations = yield* stationLevelSteps(stationPartsOf(features)); solvedFor.set(features, stations) }
  yield
  const drawn = new Set(stations.parts.map((p) => p.part.id))
  const ways = selectUnderground(features).filter((w) => !drawn.has(w.id))
  const counts: Record<UndergroundSystem, number> = { road: 0, rail: 0, metro: 0, platform: 0 }
  const anchor = ways[0]?.points[0] ?? stations.parts[0]?.line[0]
  if (!anchor) return null
  const { frame } = opts
  const mToN = frame.mToN
  const first = latLonToNormalized(anchor.lat, anchor.lon)
  const ox = first.nx, oy = first.ny
  const portals = portalEnds(ways)

  const positions: number[] = []
  const colors: number[] = []
  const tri = (a: number[], b: number[], c: number[], col: THREE.Color): void => {
    for (const p of [a, b, c]) {
      positions.push(p[0] - ox, p[1] - oy, p[2])
      colors.push(col.r, col.g, col.b)
    }
  }
  const quad = (a: number[], b: number[], c: number[], d: number[], col: THREE.Color): void => {
    tri(a, b, c, col); tri(a, c, d, col)
  }

  for (const w of ways) {
    const pts = w.points.map((p) => latLonToNormalized(p.lat, p.lon))
    if (w.system === 'platform') {
      if (pts.length < 3) continue
      if (opts.skip && pts.some((p) => opts.skip!(p.nx, p.ny))) continue
      // Level slab at the mean ground of its outline: a platform is flat.
      let g = 0
      for (const p of pts) g += frame.groundZ(p.nx, p.ny)
      const top = g / pts.length - fullDepthM(w) * mToN + 1 * mToN
      const bottom = top - 1 * mToN
      const roof = top + TUBE_HEIGHT_M.platform * mToN
      const col = TONE.platform
      const ring = pts[0].nx === pts[pts.length - 1].nx && pts[0].ny === pts[pts.length - 1].ny ? pts.slice(0, -1) : pts
      const c = ring.reduce((s, p) => ({ x: s.x + p.nx / ring.length, y: s.y + p.ny / ring.length }), { x: 0, y: 0 })
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length]
        // Fan from the centroid: platforms are long thin convex-ish polygons.
        tri([c.x, c.y, top], [a.nx, a.ny, top], [b.nx, b.ny, top], col)
        quad([a.nx, a.ny, top], [a.nx, a.ny, bottom], [b.nx, b.ny, bottom], [b.nx, b.ny, top], col)
        // The station box above it, as a lighter outline wall.
        quad([a.nx, a.ny, roof], [a.nx, a.ny, top], [b.nx, b.ny, top], [b.nx, b.ny, roof], col.clone().multiplyScalar(0.8))
      }
      counts.platform++
      continue
    }

    // Stations along the line, in metres.
    const stations = [0]
    for (let i = 1; i < pts.length; i++) {
      stations.push(stations[i - 1] + Math.hypot(pts[i].nx - pts[i - 1].nx, pts[i].ny - pts[i - 1].ny) / mToN)
    }
    // Metres under the ground at each point: as the streets were solved, or the usual of its kind.
    const solved = w.system === 'road' || w.system === 'rail' ? opts.vertical?.get(w.id) : undefined
    const sampler = solved?.structure === 'tunnel' ? sampleProfile(solved) : null
    const level = sampler ? pts.map((p) => { const s = sampler.sample(p.nx, p.ny); return s.groundM - s.elevationM }) : null
    const depth = level?.every(Number.isFinite) ? level : depthProfile(w, stations, portals)
    const total = stations[stations.length - 1], deepest = Math.max(...depth), vault = level && total >= VAULT_FROM_M && deepest >= VAULT_COVER_M + 6
    const half = (w.widthM / 2) * mToN
    const h = TUBE_HEIGHT_M[w.system] * mToN
    const col = TONE[w.system]
    const dark = col.clone().multiplyScalar(0.7)
    let drawn = false
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]
      const mx = (a.nx + b.nx) / 2, my = (a.ny + b.ny) / 2
      if (opts.skip?.(mx, my)) continue
      const dx = b.nx - a.nx, dy = b.ny - a.ny
      const len = Math.hypot(dx, dy)
      if (len < 1e-12) continue
      const px = (-dy / len) * half, py = (dx / len) * half
      const za = frame.groundZ(a.nx, a.ny) - depth[i - 1] * mToN
      const zb = frame.groundZ(b.nx, b.ny) - depth[i] * mToN
      const aL = [a.nx + px, a.ny + py], aR = [a.nx - px, a.ny - py]
      const bL = [b.nx + px, b.ny + py], bR = [b.nx - px, b.ny - py]
      if (w.system === 'road') {
        // Open above, like the stations: floor, low walls, a dashed line along the middle.
        const low = ROAD_WALL_M * mToN, up = 0.06 * mToN, steps = Math.max(1, Math.round(len / (12 * mToN)))
        const [lo, hi] = [col.clone().multiplyScalar(0.55), col]
        quad([...aL, za], [...aR, za], [...bR, zb], [...bL, zb], lo)
        quad([...aL, za], [...bL, zb], [...bL, zb + low], [...aL, za + low], hi)
        quad([...aR, za], [...aR, za + low], [...bR, zb + low], [...bR, zb], hi)
        for (let k = 0; k < steps; k++) {
          const at = (t: number, side: number): number[] => [a.nx + dx * t + px * 0.03 * side, a.ny + dy * t + py * 0.03 * side, za + (zb - za) * t + up]
          const t0 = (k + 0.2) / steps, t1 = (k + 0.6) / steps
          quad(at(t0, 1), at(t0, -1), at(t1, -1), at(t1, 1), LINE_WHITE)
        }
        // Through a hill, the ribs of its vault: a tube, and what is in it still seen.
        if (vault) {
          const line = vaultLine(w.widthM / 2 + 0.6, vaultCrownM(w.widthM / 2 + 0.6, 'road'), 8), ribs = Math.max(1, Math.round(len / (RIB_M * mToN)))
          for (let k = 0; k < ribs; k++) for (let j = 0; j + 1 < line.length; j++) {
            const at = (t: number, [v, up]: readonly [number, number]): number[] => [a.nx + dx * t + (-dy / len) * v * mToN, a.ny + dy * t + (dx / len) * v * mToN, za + (zb - za) * t + up * mToN], t0 = (k + 0.5) / ribs, t1 = t0 + (0.7 * mToN) / len
            quad(at(t0, line[j]), at(t0, line[j + 1]), at(t1, line[j + 1]), at(t1, line[j]), hi)
          }
        }
        drawn = true
        continue
      }
      // Floor, roof, both walls.
      quad([...aL, za], [...aR, za], [...bR, zb], [...bL, zb], col)
      quad([...aL, za + h], [...bL, zb + h], [...bR, zb + h], [...aR, za + h], dark)
      quad([...aL, za], [...bL, zb], [...bL, zb + h], [...aL, za + h], dark)
      quad([...aR, za], [...aR, za + h], [...bR, zb + h], [...bR, zb], dark)
      drawn = true
    }
    if (drawn) counts[w.system]++
  }

  yield
  const xray = yield* stationXraySteps(stations, {
    toLocal: (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - ox) / mToN, y: (n.ny - oy) / mToN } },
    groundM: (x, y) => frame.groundZ(ox + x * mToN, oy + y * mToN) / mToN,
    skip: opts.skip && ((x, y) => opts.skip!(ox + x * mToN, oy + y * mToN)),
  })
  for (const v of xray.positions) positions.push(v * mToN)
  for (const v of xray.colors) colors.push(v)
  for (const k of ['platform', 'metro', 'rail'] as const) counts[k] += xray.counts[k]

  if (positions.length === 0) return null
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeBoundingSphere()
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: true,
  })
  // Owned by the subsurface view: the x-ray/cut sweep must leave it alone.
  material.userData.subsurfaceOwned = true
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(ox, oy, 0)
  mesh.name = 'osm-underground'
  mesh.userData.approximate = true
  mesh.renderOrder = 6
  const group = new THREE.Group()
  group.name = 'osm-underground'
  group.userData.approximate = true
  group.add(mesh)
  // The stations nearest the project first.
  const fx = opts.focus ? (opts.focus.nx - ox) / mToN : 0, fy = opts.focus ? (opts.focus.ny - oy) / mToN : 0
  // A station a model draws needs no sign of guessed levels in the middle of it.
  const near = xray.tags.filter((t) => !opts.skip?.(ox + t.at[0] * mToN, oy + t.at[1] * mToN)).sort((a, b) => Math.hypot(a.at[0] - fx, a.at[1] - fy) - Math.hypot(b.at[0] - fx, b.at[1] - fy))
  for (const t of near.slice(0, MAX_TAGS)) {
    const sprite = tagSprite(t)
    if (!sprite) break
    sprite.position.set(ox + t.at[0] * mToN, oy + t.at[1] * mToN, t.at[2] * mToN)
    sprite.scale.set(17.6 * mToN, 5 * mToN, 1)
    sprite.renderOrder = 22
    group.add(sprite)
  }
  return { object: group, counts, stations }
}

/**
 * The same ways as TRACES ON THE GROUND: where the metro runs under the
 * street, seen from above. The "show from above" half of the subsurface view —
 * on the surface map nothing said a metro line was there at all.
 *
 * Lines a little above the ground, in each system's colour. Same skip rule as
 * the layer: inside an IFC's plan, the IFC's own outline says it better.
 */
/** Longest trace segment, metres: short enough to follow the ground under it. */
const TRACE_STEP_M = 10

export function buildUndergroundTraces(
  features: ReadonlyArray<OsmFeature>,
  opts: UndergroundLayerOptions,
): THREE.LineSegments | null {
  const ways = selectUnderground(features)
  if (ways.length === 0) return null
  const { frame } = opts
  const lift = 0.4 * frame.mToN
  const first = latLonToNormalized(ways[0].points[0].lat, ways[0].points[0].lon)
  const ox = first.nx, oy = first.ny
  const positions: number[] = []
  const colors: number[] = []
  for (const w of ways) {
    const pts = w.points.map((p) => latLonToNormalized(p.lat, p.lon))
    const col = TONE[w.system]
    const closed = w.system === 'platform'
    const n = closed ? pts.length : pts.length - 1
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]
      if (opts.skip?.((a.nx + b.nx) / 2, (a.ny + b.ny) / 2)) continue
      // Split to the ground's grain: a mapped tunnel can run a kilometre between
      // two vertices, and a straight chord that long floats over the river it
      // passes under and over every dip and deck on the way.
      const steps = Math.min(400, Math.max(1, Math.ceil(Math.hypot(b.nx - a.nx, b.ny - a.ny) / (TRACE_STEP_M * frame.mToN))))
      for (let k = 0; k < steps; k++) {
        const x0 = a.nx + (b.nx - a.nx) * (k / steps), y0 = a.ny + (b.ny - a.ny) * (k / steps)
        const x1 = a.nx + (b.nx - a.nx) * ((k + 1) / steps), y1 = a.ny + (b.ny - a.ny) * ((k + 1) / steps)
        positions.push(x0 - ox, y0 - oy, frame.groundZ(x0, y0) + lift)
        positions.push(x1 - ox, y1 - oy, frame.groundZ(x1, y1) + lift)
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b)
      }
    }
  }
  if (positions.length === 0) return null
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  // Depth-tested: drawn over everything, a line on the street read as a cable in
  // the air across the rooftops. 0.4 m above the ground still clears the paving.
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })
  material.userData.subsurfaceOwned = true
  const lines = new THREE.LineSegments(geometry, material)
  lines.position.set(ox, oy, 0)
  lines.name = 'osm-underground-traces'
  lines.renderOrder = 20
  return lines
}
