// ─── ski-vegetation ───────────────────────────────────────────────────────────
// Trees, scrub and rocks for the Grandvalira twin, seeded from a land-cover
// raster (scripts/ski/landcover.py: ESA WorldCover 2021 + OSM land cover).
//
//   forest  = OSM wood/forest ∩ WorldCover tree class (or WorldCover tree alone
//             where OSM is silent but the tree share is high)
//   density = WorldCover tree share in a ~50 m window (the HRL Tree Cover
//             Density product needs an account, so it is not used)
//   species = by elevation and aspect (VEGETATION_CONFIG)
//   pistes and lift lines are cleared (corridors)
//
// Seeding is Poisson-disk (Bridson) per square tile with a seed from the tile
// index, so the same tile always gives the same points. Level-of-detail: tiles
// near the camera focus use a small radius; every further ring doubles it, so
// the instance count stays near the cap whatever the view. Everything here up to
// the "Runtime" section is pure and tested.

import * as THREE from 'three'
import { canopyGeometry, trunkGeometry } from '../geo/tree-geometry'
import type { LonLat } from './ski-data'

// ── Config ────────────────────────────────────────────────────────────────────

/**
 * Every ecological threshold in one place.
 *
 * APPROXIMATE AND UNVERIFIED: the elevation bands (P. sylvestris below ~1700 m,
 * P. uncinata up to a 2200–2400 m treeline, krummholz just below it, scrub band
 * of Rhododendron ferrugineum / Juniperus communis nana, alpine grassland above)
 * are general knowledge for the eastern Pyrenees, not measured for Grandvalira
 * (see .orchestra/tasks/T-387). The +100 m on south-facing slopes follows the
 * same source family. Tune here only.
 */
export const VEGETATION_CONFIG = {
  /** Upper limit of Pinus sylvestris (m). */
  sylvestrisMaxM: 1700,
  /** Closed-forest limit on a north-facing slope (m). */
  forestLineM: 2250,
  /** Scattered krummholz above the forest line up to this (m). */
  treeLineM: 2400,
  /** Extra metres for both lines on a fully south-facing slope (scaled by southness). */
  southBonusM: 100,
  /** Scrub band reaches this far above the tree line (m). */
  scrubAboveTreeLineM: 250,
  /** Clearing each side of a piste / lift centre line (m). */
  corridorM: 25,
  /** Slope above which rock shows through and no tree grows (deg). */
  rockSlopeDeg: 35,
  /** Trees do not stand on slopes steeper than this (deg). */
  treeMaxSlopeDeg: 42,
  /** Minimum tree spacing at full detail (m). */
  treeRadiusM: 5,
  /** Probability a krummholz candidate is kept (sparse). */
  krummholzKeep: 0.18,
  /** Tree share (0..1) above which WorldCover alone counts as forest. */
  worldCoverAloneShare: 0.55,
} as const

export type VegetationConfig = typeof VEGETATION_CONFIG

/** Instance caps before the device scale (propCapScale): ~12k desktop, ~3k iOS. */
export const VEGETATION_CAPS = { trees: 9000, scrub: 1800, rocks: 1200 } as const

export const WC = { tree: 10, shrub: 20, grass: 30, bare: 60, snow: 70, water: 80 } as const
export const OSM_COVER = { none: 0, wood: 1, scrub: 2, heath: 3, grassland: 4, bareRock: 5, scree: 6 } as const

// ── Land-cover raster ─────────────────────────────────────────────────────────

export interface LandcoverGrid {
  width: number
  height: number
  /** [west, south, east, north] in degrees. */
  bounds: readonly [number, number, number, number]
  /** Interleaved pixels, `stride` bytes each: R WorldCover class, G OSM cover, B tree share ×255. */
  data: Uint8Array | Uint8ClampedArray
  stride: number
}

export interface CoverSample { wc: number; osm: number; tree: number }

const NONE: CoverSample = { wc: 0, osm: 0, tree: 0 }

/** Nearest cell; outside the raster → all zero. */
export function sampleCover(g: LandcoverGrid, lon: number, lat: number): CoverSample {
  const [w, s, e, n] = g.bounds
  const i = Math.floor(((lon - w) / (e - w)) * g.width)
  const j = Math.floor(((n - lat) / (n - s)) * g.height)
  if (i < 0 || j < 0 || i >= g.width || j >= g.height) return NONE
  const k = (j * g.width + i) * g.stride
  return { wc: g.data[k], osm: g.data[k + 1], tree: g.data[k + 2] / 255 }
}

export function isForest(c: CoverSample, cfg: VegetationConfig = VEGETATION_CONFIG): boolean {
  if (c.wc !== WC.tree) return false
  return c.osm === OSM_COVER.wood || c.tree >= cfg.worldCoverAloneShare
}

export function isScrub(c: CoverSample): boolean {
  return c.osm === OSM_COVER.scrub || c.osm === OSM_COVER.heath || c.wc === WC.shrub
}

export function isRockCover(c: CoverSample): boolean {
  return c.osm === OSM_COVER.bareRock || c.osm === OSM_COVER.scree || c.wc === WC.bare
}

// ── Species ───────────────────────────────────────────────────────────────────

export type Species = 'sylvestris' | 'uncinata' | 'krummholz'

/** 1 on a south-facing slope, −1 north, 0 east/west or flat. `aspectDeg` = downslope compass bearing. */
export function southness(aspectDeg: number, slopeDeg: number): number {
  if (slopeDeg < 3) return 0
  return -Math.cos((aspectDeg * Math.PI) / 180)
}

/** Species at an elevation, or null above the tree line. `u` ∈ [0,1) is the candidate's own random draw. */
export function speciesAt(eleM: number, south: number, u: number, cfg: VegetationConfig = VEGETATION_CONFIG): Species | null {
  const bonus = Math.max(0, south) * cfg.southBonusM
  if (eleM >= cfg.treeLineM + bonus) return null
  if (eleM >= cfg.forestLineM + bonus) return u < cfg.krummholzKeep ? 'krummholz' : null
  // A soft 100 m blend between the two pines rather than a hard contour.
  const t = (eleM - (cfg.sylvestrisMaxM - 50)) / 100
  if (t <= 0) return 'sylvestris'
  if (t >= 1) return 'uncinata'
  return u < t ? 'uncinata' : 'sylvestris'
}

// ── Local metric frame ────────────────────────────────────────────────────────

export interface LocalFrame { lon0: number; lat0: number; mx: number; my: number }

export function localFrame(lon0: number, lat0: number): LocalFrame {
  return { lon0, lat0, mx: 111320 * Math.cos((lat0 * Math.PI) / 180), my: 110574 }
}
export const toLocal = (f: LocalFrame, lon: number, lat: number): [number, number] => [(lon - f.lon0) * f.mx, (lat - f.lat0) * f.my]
export const toLonLat = (f: LocalFrame, x: number, y: number): LonLat => [f.lon0 + x / f.mx, f.lat0 + y / f.my]

// ── Random ────────────────────────────────────────────────────────────────────

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash3(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

// ── Poisson-disk ──────────────────────────────────────────────────────────────

/** Bridson's Poisson-disk sampling in a size×size square; same seed → same points. */
export function poissonDisk(size: number, radius: number, seed: number, k = 20): Array<[number, number]> {
  const rnd = mulberry32(seed)
  const cell = radius / Math.SQRT2
  const n = Math.ceil(size / cell)
  const grid = new Int32Array(n * n).fill(-1)
  const pts: Array<[number, number]> = []
  const active: number[] = []
  const add = (x: number, y: number) => {
    pts.push([x, y]); active.push(pts.length - 1)
    grid[Math.floor(y / cell) * n + Math.floor(x / cell)] = pts.length - 1
  }
  add(rnd() * size, rnd() * size)
  const r2 = radius * radius
  while (active.length) {
    const ai = Math.floor(rnd() * active.length)
    const [px, py] = pts[active[ai]]
    let found = false
    for (let t = 0; t < k; t++) {
      const a = rnd() * Math.PI * 2
      const d = radius * (1 + rnd())
      const x = px + Math.cos(a) * d; const y = py + Math.sin(a) * d
      if (x < 0 || y < 0 || x >= size || y >= size) continue
      const gx = Math.floor(x / cell); const gy = Math.floor(y / cell)
      let ok = true
      for (let yy = Math.max(0, gy - 2); ok && yy <= Math.min(n - 1, gy + 2); yy++) {
        for (let xx = Math.max(0, gx - 2); xx <= Math.min(n - 1, gx + 2); xx++) {
          const q = grid[yy * n + xx]
          if (q >= 0) { const dx = pts[q][0] - x; const dy = pts[q][1] - y; if (dx * dx + dy * dy < r2) { ok = false; break } }
        }
      }
      if (ok) { add(x, y); found = true; break }
    }
    if (!found) { active[ai] = active[active.length - 1]; active.pop() }
  }
  return pts
}

/** Tile patterns are the same for every tile of a level apart from the seed; keep the last few. */
const tileCache = new Map<string, Array<[number, number]>>()
function tilePoints(level: number, tx: number, ty: number, tileM: number, radius: number, salt: number): Array<[number, number]> {
  const key = `${salt}/${level}/${tx}/${ty}`
  let p = tileCache.get(key)
  if (!p) {
    p = poissonDisk(tileM, radius, hash3(tx, ty, level * 7919 + salt))
    if (tileCache.size > 600) tileCache.delete(tileCache.keys().next().value as string)
    tileCache.set(key, p)
  }
  return p
}

// ── Corridors ─────────────────────────────────────────────────────────────────

/** Spatial hash of segments; `blocked(x, y)` is true within `clearM` of any of them (local metres). */
export interface Corridors { blocked(x: number, y: number): boolean }

export function buildCorridors(lines: ReadonlyArray<ReadonlyArray<LonLat>>, frame: LocalFrame, clearM: number): Corridors {
  const cell = Math.max(50, clearM * 2)
  const buckets = new Map<number, number[]>()
  const segs: number[] = []
  const key = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = toLocal(frame, line[i - 1][0], line[i - 1][1])
      const [bx, by] = toLocal(frame, line[i][0], line[i][1])
      const s = segs.length / 4
      segs.push(ax, ay, bx, by)
      const i0 = Math.floor((Math.min(ax, bx) - clearM) / cell); const i1 = Math.floor((Math.max(ax, bx) + clearM) / cell)
      const j0 = Math.floor((Math.min(ay, by) - clearM) / cell); const j1 = Math.floor((Math.max(ay, by) + clearM) / cell)
      for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) {
        const k = key(a, b); const arr = buckets.get(k); if (arr) arr.push(s); else buckets.set(k, [s])
      }
    }
  }
  const c2 = clearM * clearM
  return {
    blocked(x, y) {
      const arr = buckets.get(key(Math.floor(x / cell), Math.floor(y / cell)))
      if (!arr) return false
      for (const s of arr) {
        const ax = segs[s * 4]; const ay = segs[s * 4 + 1]; const bx = segs[s * 4 + 2]; const by = segs[s * 4 + 3]
        const dx = bx - ax; const dy = by - ay
        const l2 = dx * dx + dy * dy
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0
        const ex = ax + t * dx - x; const ey = ay + t * dy - y
        if (ex * ex + ey * ey < c2) return true
      }
      return false
    },
  }
}

/** Run and lift centre lines from the snapshot GeoJSON files (LineString / MultiLineString). */
export function linesOfGeoJson(fc: unknown): LonLat[][] {
  const out: LonLat[][] = []
  const feats = (fc as { features?: Array<{ geometry?: { type?: string; coordinates?: unknown } }> })?.features ?? []
  for (const f of feats) {
    const g = f.geometry
    if (g?.type === 'LineString') out.push(g.coordinates as LonLat[])
    else if (g?.type === 'MultiLineString') out.push(...(g.coordinates as LonLat[][]))
    else if (g?.type === 'Polygon') out.push(...(g.coordinates as LonLat[][]))
  }
  return out
}

// ── Planner ───────────────────────────────────────────────────────────────────

export interface TerrainProbe {
  /** Elevation above sea level (m) at a point, or null off the terrain. */
  elevationM(lon: number, lat: number): number | null
}

export interface PlanInput {
  grid: LandcoverGrid
  corridors: Corridors
  frame: LocalFrame
  terrain: TerrainProbe
  /** Camera focus in local metres and the radius of the full-detail ring. */
  focus: { x: number; y: number }
  nearM: number
  caps: { trees: number; scrub: number; rocks: number }
  cfg?: VegetationConfig
}

export interface PlantedTree { lon: number; lat: number; species: Species; heightM: number; u: number }
export interface PlantedProp { lon: number; lat: number; sizeM: number; u: number }
export interface VegetationPlan { trees: PlantedTree[]; scrub: PlantedProp[]; rocks: PlantedProp[]; candidates: number }

const LEVELS = 6
/** Near-ring radius in units of the level's Poisson radius. */
const RING_SPACINGS = 90
/** Share of the tree cap per ring, nearest first (sums to 1). */
const RING_QUOTA = [0.45, 0.22, 0.13, 0.09, 0.06, 0.05]
const BASE_TILE_M = 256

/** Slope (deg) and downslope bearing (deg, 0 = north) from three elevation probes `d` metres apart. */
export function slopeAspect(terrain: TerrainProbe, frame: LocalFrame, lon: number, lat: number, z0: number, d = 15): { slope: number; aspect: number } {
  const ze = terrain.elevationM(lon + d / frame.mx, lat) ?? z0
  const zn = terrain.elevationM(lon, lat + d / frame.my) ?? z0
  const gx = (ze - z0) / d; const gy = (zn - z0) / d
  const slope = (Math.atan(Math.hypot(gx, gy)) * 180) / Math.PI
  // Downslope direction is −gradient; bearing measured clockwise from north.
  const aspect = ((Math.atan2(-gx, -gy) * 180) / Math.PI + 360) % 360
  return { slope, aspect }
}

/**
 * Deterministic plan around a focus: level L tiles are BASE_TILE_M·2^L wide with
 * radius r·2^L, used in the ring [nearM·2^(L−1), nearM·2^L). Candidates are kept
 * by land cover, density and corridors, then the caps keep the nearest.
 */
export function planVegetation(input: PlanInput): VegetationPlan {
  const cfg = input.cfg ?? VEGETATION_CONFIG
  const { grid, frame, focus, nearM, corridors, terrain } = input
  const [w, s, e, n] = grid.bounds
  const [minX, minY] = toLocal(frame, w, s)
  const [maxX, maxY] = toLocal(frame, e, n)
  type C = { d: number; lon: number; lat: number; c: CoverSample; u: number; level: number }
  const tc: C[] = []; const sc: C[] = []; const rc: C[] = []; const steep: C[] = []
  let candidates = 0
  // A wide near ring (high camera) starts at a coarser level, so every ring
  // holds about the same number of candidates (~4k) whatever the view.
  const base = Math.max(0, Math.round(Math.log2(nearM / (RING_SPACINGS * cfg.treeRadiusM))))
  for (let L = base; L < base + LEVELS; L++) {
    const tileM = BASE_TILE_M * 2 ** L
    const r = cfg.treeRadiusM * 2 ** L
    const inner = L === base ? 0 : nearM * 2 ** (L - base - 1)
    const outer = L === base + LEVELS - 1 ? Infinity : nearM * 2 ** (L - base)
    const reach = Math.min(outer, 1e6)
    const tx0 = Math.floor(Math.max(minX, focus.x - reach) / tileM); const tx1 = Math.floor(Math.min(maxX, focus.x + reach) / tileM)
    const ty0 = Math.floor(Math.max(minY, focus.y - reach) / tileM); const ty1 = Math.floor(Math.min(maxY, focus.y + reach) / tileM)
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      for (const [px, py] of tilePoints(L, tx, ty, tileM, r, 1)) {
        const x = tx * tileM + px; const y = ty * tileM + py
        if (x < minX || y < minY || x > maxX || y > maxY) continue
        const d = Math.hypot(x - focus.x, y - focus.y)
        if (d < inner || d >= outer) continue
        candidates++
        const [lon, lat] = toLonLat(frame, x, y)
        const c = sampleCover(grid, lon, lat)
        const u = hash3(Math.round(x), Math.round(y), 17) / 4294967296
        const cand = { d, lon, lat, c, u, level: L }
        if (isForest(c, cfg)) { if (u < 0.45 + 0.55 * c.tree) tc.push(cand) }
        else if (isRockCover(c)) { if (u < 0.5) rc.push(cand) }
        else if (isScrub(c)) { if (u < 0.6) sc.push(cand) }
        else {
          if (c.wc === WC.grass && u < 0.04) sc.push(cand)
          // Open ground: a rock if the slope turns out steep (checked later, it needs the terrain).
          if (u > 0.7) steep.push(cand)
        }
      }
    }
  }
  const byD = (a: C, b: C) => a.d - b.d
  tc.sort(byD); sc.sort(byD); rc.sort(byD); steep.sort(byD)

  const trees: PlantedTree[] = []
  // Per-ring quota (share of the cap, unused share rolls outward) so the near
  // ring cannot eat the whole budget and leave the middle distance bare.
  const plant = (k: C): boolean => {
    const [x, y] = toLocal(frame, k.lon, k.lat)
    if (corridors.blocked(x, y)) return false
    const z = terrain.elevationM(k.lon, k.lat)
    if (z == null) return false
    const sa = slopeAspect(terrain, frame, k.lon, k.lat, z)
    if (sa.slope > cfg.treeMaxSlopeDeg) return false
    const sp = speciesAt(z, southness(sa.aspect, sa.slope), (k.u * 7.31) % 1, cfg)
    if (!sp) return false
    const v = (k.u * 13.7) % 1
    const h = sp === 'krummholz' ? 1.5 + v * 2 : sp === 'uncinata' ? 9 + v * 9 : 14 + v * 10
    // Far rings stand in for several trees each: slightly larger so the canopy still reads as closed.
    trees.push({ lon: k.lon, lat: k.lat, species: sp, heightM: h * (1 + 0.15 * (k.level - base)), u: k.u })
    return true
  }
  let ringLevel = base; let ringUsed = 0; let ringAllow = input.caps.trees * RING_QUOTA[0]; let spent = 0
  const overflow: C[] = []
  for (const k of tc) {
    if (trees.length >= input.caps.trees) break
    while (k.level > ringLevel) {
      ringLevel++
      spent += ringUsed; ringUsed = 0
      const share = RING_QUOTA.slice(0, ringLevel - base + 1).reduce((a, b) => a + b, 0)
      ringAllow = input.caps.trees * share - spent
    }
    if (ringUsed >= ringAllow) { overflow.push(k); continue }
    if (plant(k)) ringUsed++
  }
  // Budget left over (outer rings empty or off the raster): back to the nearest skipped ones.
  for (const k of overflow) { if (trees.length >= input.caps.trees) break; plant(k) }

  const props = (list: C[], cap: number, rock: boolean, needSteep = false): PlantedProp[] => {
    const out: PlantedProp[] = []
    for (const k of list) {
      if (out.length >= cap) break
      const [x, y] = toLocal(frame, k.lon, k.lat)
      if (corridors.blocked(x, y)) continue
      const z = terrain.elevationM(k.lon, k.lat)
      if (z == null) continue
      if (needSteep) {
        if (slopeAspect(terrain, frame, k.lon, k.lat, z).slope < cfg.rockSlopeDeg) continue
      } else if (!rock) {
        const sa = slopeAspect(terrain, frame, k.lon, k.lat, z)
        if (sa.slope > cfg.rockSlopeDeg) continue
        if (z > cfg.treeLineM + cfg.scrubAboveTreeLineM + Math.max(0, southness(sa.aspect, sa.slope)) * cfg.southBonusM) continue
      }
      const v = (k.u * 11.3) % 1
      out.push({ lon: k.lon, lat: k.lat, sizeM: (rock ? 2 + v * 4 : 1 + v * 1.6) * (1 + 0.3 * k.level), u: k.u })
    }
    return out
  }
  // Mapped rock first, then steep open slopes (> rockSlopeDeg) where the raster says grass or snow.
  const mapped = props(rc, input.caps.rocks, true)
  const rocks = mapped.concat(props(steep, input.caps.rocks - mapped.length, true, true))
  const scrub = props(sc, input.caps.scrub, false)
  return { trees, scrub, rocks, candidates }
}

// ── Runtime ───────────────────────────────────────────────────────────────────

export const LANDCOVER_URL = '/models/ski/grandvalira-landcover.json'
export const VEGETATION_ATTRIBUTION = '© ESA WorldCover project 2021 (CC BY 4.0, contains modified Copernicus Sentinel data)'

export interface LandcoverMeta {
  bounds: [number, number, number, number]
  imageUrl: string
  groundUrl: string | null
  attribution: string
  groundAttribution: string | null
}

export function parseLandcoverMeta(json: unknown, jsonUrl: string): LandcoverMeta | null {
  if (!json || typeof json !== 'object') return null
  const o = json as Record<string, unknown>
  const b = o.bounds
  if (!Array.isArray(b) || b.length !== 4 || !b.every((v) => Number.isFinite(Number(v)))) return null
  const rel = (p: unknown) => (typeof p === 'string' ? new URL(p, new URL(jsonUrl, 'http://x/')).pathname : null)
  return {
    bounds: b.map(Number) as [number, number, number, number],
    imageUrl: rel(o.image) ?? jsonUrl.replace(/\.json$/i, '.png'),
    groundUrl: rel(o.ground),
    attribution: typeof o.attribution === 'string' ? o.attribution : VEGETATION_ATTRIBUTION,
    groundAttribution: typeof o.groundAttribution === 'string' ? o.groundAttribution : null,
  }
}

/** Decode the class PNG through a canvas (browser only). */
export async function loadLandcoverGrid(meta: LandcoverMeta): Promise<LandcoverGrid> {
  const res = await fetch(meta.imageUrl)
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const canvas = document.createElement('canvas')
  canvas.width = bmp.width; canvas.height = bmp.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0)
  const data = ctx.getImageData(0, 0, bmp.width, bmp.height).data
  bmp.close()
  return { width: canvas.width, height: canvas.height, bounds: meta.bounds, data, stride: 4 }
}

/** Projection the layer places instances with (scene metres, Y up). */
export interface VegetationProjection {
  project(lon: number, lat: number): { x: number; z: number } | null
  groundAt(x: number, z: number): number | null
}

const SPECIES_SHAPE: Record<Species, { trunk: number; crownR: number; tint: [number, number, number] }> = {
  // Scots pine: long bare reddish trunk, crown in the upper third.
  sylvestris: { trunk: 0.45, crownR: 0.22, tint: [0.95, 1.0, 0.92] },
  // Mountain pine: dense narrow crown nearly to the ground.
  uncinata: { trunk: 0.10, crownR: 0.175, tint: [0.85, 0.95, 0.9] },
  // Krummholz: low, wide, wind-shaped.
  krummholz: { trunk: 0.05, crownR: 0.6, tint: [0.9, 0.95, 0.92] },
}

/** Snow on whatever faces up: white where the normal points up, needle green elsewhere. */
function paintSnow(geo: THREE.BufferGeometry, base: THREE.Color, snow: THREE.Color, threshold: number): void {
  const nrm = geo.getAttribute('normal')
  const pos = geo.getAttribute('position')
  const col = new Float32Array(nrm.count * 3)
  const box = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute)
  const c = new THREE.Color()
  for (let i = 0; i < nrm.count; i++) {
    const up = nrm.getY(i)
    const hgt = (pos.getY(i) - box.min.y) / Math.max(1e-6, box.max.y - box.min.y)
    // More snow on the upper tiers, a rim of green under each one.
    const k = THREE.MathUtils.smoothstep(up + hgt * 0.1, threshold, threshold + 0.15)
    c.copy(base).lerp(snow, k)
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
}

function yUp(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.rotateX(-Math.PI / 2)
  return geo
}

export interface BuiltVegetation {
  group: THREE.Group
  update(plan: VegetationPlan, proj: VegetationProjection): void
  stats: { trees: number; scrub: number; rocks: number; bySpecies: Record<Species, number> }
  dispose(): void
}

/** Fixed-capacity instanced meshes (canopy, trunk, scrub, rocks: 4 draw calls); `update` refills them. */
export function createVegetationLayer(caps: { trees: number; scrub: number; rocks: number }): BuiltVegetation {
  const group = new THREE.Group()
  group.name = 'ski-vegetation'
  const canopyGeo = yUp(canopyGeometry('needleleaf'))
  paintSnow(canopyGeo, new THREE.Color('#183024'), new THREE.Color('#dfe7ee'), 0.8) // theme-allow-color: 3D scene material
  const trunkGeo = yUp(trunkGeometry('needleleaf'))
  const scrubGeo = new THREE.IcosahedronGeometry(1, 1)
  scrubGeo.scale(1, 0.45, 1); scrubGeo.translate(0, 0.15, 0)
  paintSnow(scrubGeo, new THREE.Color('#2f4632'), new THREE.Color('#f2f5f8'), 0.15) // theme-allow-color: 3D scene material
  const rockGeo = new THREE.DodecahedronGeometry(1, 0)
  rockGeo.scale(1, 0.6, 0.8)
  const rockFlat = rockGeo.toNonIndexed(); rockGeo.dispose(); rockFlat.computeVertexNormals()
  paintSnow(rockFlat, new THREE.Color('#5d5a56'), new THREE.Color('#e9edf1'), 0.6) // theme-allow-color: 3D scene material

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5a3e2b', roughness: 1, metalness: 0 }) // theme-allow-color: 3D scene material
  const canopy = new THREE.InstancedMesh(canopyGeo, mat, Math.max(1, caps.trees))
  const trunk = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, caps.trees))
  const scrub = new THREE.InstancedMesh(scrubGeo, mat, Math.max(1, caps.scrub))
  const rocks = new THREE.InstancedMesh(rockFlat, mat, Math.max(1, caps.rocks))
  for (const m of [canopy, trunk, scrub, rocks]) { m.count = 0; m.frustumCulled = false; group.add(m) }
  canopy.name = 'ski-tree-canopy'; trunk.name = 'ski-tree-trunk'; scrub.name = 'ski-scrub'; rocks.name = 'ski-rocks'

  const stats: BuiltVegetation['stats'] = { trees: 0, scrub: 0, rocks: 0, bySpecies: { sylvestris: 0, uncinata: 0, krummholz: 0 } }
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const p = new THREE.Vector3(); const sc = new THREE.Vector3()
  const yAxis = new THREE.Vector3(0, 1, 0); const col = new THREE.Color()

  return {
    group,
    stats,
    update(plan, proj) {
      let t = 0
      stats.bySpecies = { sylvestris: 0, uncinata: 0, krummholz: 0 }
      for (const tr of plan.trees) {
        if (t >= caps.trees) break
        const v = proj.project(tr.lon, tr.lat); if (!v) continue
        const g = proj.groundAt(v.x, v.z); if (g == null) continue
        const sh = SPECIES_SHAPE[tr.species]
        const h = tr.heightM
        const trunkH = h * sh.trunk
        const crownH = h - trunkH * 0.85
        const crownR = h * sh.crownR * (0.85 + 0.3 * ((tr.u * 5.3) % 1))
        q.setFromAxisAngle(yAxis, tr.u * Math.PI * 2)
        m4.compose(p.set(v.x, g + trunkH * 0.85, v.z), q, sc.set(crownR, crownH, crownR))
        canopy.setMatrixAt(t, m4)
        const b = 0.82 + 0.18 * ((tr.u * 3.7) % 1)
        col.setRGB(sh.tint[0] * b, sh.tint[1] * b, sh.tint[2] * b)
        canopy.setColorAt(t, col)
        m4.compose(p.set(v.x, g - 0.5, v.z), q, sc.set(Math.max(0.12, h * 0.022), trunkH + 0.5, Math.max(0.12, h * 0.022)))
        trunk.setMatrixAt(t, m4)
        stats.bySpecies[tr.species]++
        t++
      }
      canopy.count = t; trunk.count = t; stats.trees = t
      const fill = (mesh: THREE.InstancedMesh, list: PlantedProp[], cap: number, rock: boolean): number => {
        let i = 0
        for (const pr of list) {
          if (i >= cap) break
          const v = proj.project(pr.lon, pr.lat); if (!v) continue
          const g = proj.groundAt(v.x, v.z); if (g == null) continue
          q.setFromAxisAngle(yAxis, pr.u * Math.PI * 2)
          const s = pr.sizeM
          m4.compose(p.set(v.x, g - (rock ? s * 0.25 : 0.1), v.z), q, sc.set(s * (0.8 + ((pr.u * 9.1) % 1) * 0.5), s, s))
          mesh.setMatrixAt(i, m4)
          const b = 0.85 + 0.15 * ((pr.u * 4.1) % 1)
          mesh.setColorAt(i, col.setRGB(b, b, b))
          i++
        }
        mesh.count = i
        return i
      }
      stats.scrub = fill(scrub, plan.scrub, caps.scrub, false)
      stats.rocks = fill(rocks, plan.rocks, caps.rocks, true)
      for (const m of [canopy, trunk, scrub, rocks]) {
        m.instanceMatrix.needsUpdate = true
        if (m.instanceColor) m.instanceColor.needsUpdate = true
      }
    },
    dispose() {
      group.removeFromParent()
      for (const m of [canopy, trunk, scrub, rocks]) m.dispose()
      canopyGeo.dispose(); trunkGeo.dispose(); scrubGeo.dispose(); rockFlat.dispose()
      mat.dispose(); trunkMat.dispose()
    },
  }
}
