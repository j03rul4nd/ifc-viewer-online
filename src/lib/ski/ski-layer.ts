// ─── ski-layer ────────────────────────────────────────────────────────────────
// The ski area in the 3D scene: pistes as ribbons draped on the terrain and
// coloured by difficulty (European convention), lifts as cables that sag
// between their pylons, and peak labels with their elevation.
//
// Two halves:
//   • style / legend / provenance — pure data the vector-layer system, the
//     legend and the provenance panel already understand. The live scene
//     (`?scene=grandvalira`) uses these, so the pistes are drawn, picked and
//     explained by the same machinery as every other data layer.
//   • buildSkiLayer — a self-contained three.js group (ribbons, catenaries,
//     pylons, labels) for callers that own a terrain sampler, with a single
//     dispose() that frees every geometry, material and texture it made.
//
// Scene convention (repo-wide): x = east, y = up, z = −north, metres.

import * as THREE from 'three'
import type { LayerStyle, StyleGroup } from '../layers/style-groups'
import { defaultGroupStyle, defaultLayerStyle } from '../layers/style-groups'
import type { ProvenanceSource } from '../geo/provenance'
import { SKI_ATTRIBUTION, type LonLat, type SkiArea, type SkiDifficulty, type SkiLift, type SkiOffPisteKind, type SkiRun } from './ski-data'
import { buildLifts3d, liftFamily, FAMILY, offsetTrack, type BuiltLifts3d } from './ski-lifts3d'
import { buildSkiPois, elevationDatum, iconLabelSprite, POI_STYLES, type BuiltPois } from './ski-pois'
import { propCapScale } from '../geo/scene-budget'

// ── Colours ───────────────────────────────────────────────────────────────────

/**
 * European piste colours. OSM maps European signage as novice = green,
 * easy = blue, intermediate = red, advanced/expert = black; freeride routes
 * (itinéraires) are orange and drawn dashed.
 */
export const SKI_COLORS: Record<SkiDifficulty, string> = {
  novice: '#2e9b43', // theme-allow-color: 3D scene material
  easy: '#1f6fd1', // theme-allow-color: 3D scene material
  intermediate: '#d7263d', // theme-allow-color: 3D scene material
  advanced: '#111111', // theme-allow-color: 3D scene material
  expert: '#111111', // theme-allow-color: 3D scene material
  freeride: '#f28c18', // theme-allow-color: 3D scene material
  extreme: '#f28c18', // theme-allow-color: 3D scene material
  unknown: '#8a8f98', // theme-allow-color: 3D scene material
}

export const LIFT_COLOR = '#3b3b3b' // theme-allow-color: 3D scene material

/**
 * Off-piste and special pistes. Freeride itineraries orange and ski touring
 * yellow, both dashed lines with no ribbon (not groomed, not patrolled);
 * nordic tracks teal; sled runs violet; snow parks a highlighted pink area.
 */
export const OFFPISTE_COLORS: Record<SkiOffPisteKind, string> = {
  freeride: '#f28c18', // theme-allow-color: 3D scene material
  skitour: '#e3c214', // theme-allow-color: 3D scene material
  nordic: '#1b9aa0', // theme-allow-color: 3D scene material
  sled: '#8a5cc7', // theme-allow-color: 3D scene material
  snow_park: '#e0368a', // theme-allow-color: 3D scene material
}

/** Drawn as dashed lines (no ribbon). */
export function isOffPisteDashed(k: SkiOffPisteKind): boolean {
  return k === 'freeride' || k === 'skitour' || k === 'sled'
}
export const PEAK_COLOR = '#5a4632' // theme-allow-color: 3D scene material

/** Drawn dashed: off-piste / itinerary routes. */
export function isDashed(d: SkiDifficulty): boolean {
  return d === 'freeride' || d === 'extreme'
}

/** Ribbon width, metres — wide enough to read from a mountain-scale view. */
export const RUN_WIDTH_M = 18

/** Ribbon fill opacity: the slope stays readable through the piste. */
export const RUN_OPACITY = 0.55

/**
 * Longest triangle edge of a draped area piste, metres. The fill is a faint wash
 * under the ribbons, so a coarse drape (about 4× fewer triangles than 45 m)
 * reads the same; the ground drape's eye nudge keeps it above the terrain.
 */
export const AREA_MAX_EDGE_M = 90

/** Fill opacity of pistes mapped as areas: a wash, so overlapping areas and the snow stay readable. */
export const AREA_OPACITY = 0.18

interface DifficultyGroup { key: string; label: string; values: SkiDifficulty[]; color: string }

/** The legend rows, in reading order (one row per colour). */
export const SKI_LEGEND: readonly DifficultyGroup[] = [
  { key: 'green', label: 'Green (beginner)', values: ['novice'], color: SKI_COLORS.novice },
  { key: 'blue', label: 'Blue (easy)', values: ['easy'], color: SKI_COLORS.easy },
  { key: 'red', label: 'Red (intermediate)', values: ['intermediate'], color: SKI_COLORS.intermediate },
  { key: 'black', label: 'Black (advanced)', values: ['advanced', 'expert'], color: SKI_COLORS.advanced },
  { key: 'freeride', label: 'Freeride (itinerary)', values: ['freeride', 'extreme'], color: SKI_COLORS.freeride },
]

export interface SkiLegendRow { key: string; color: string; dashed?: boolean; area?: boolean }

/** Legend rows for the other classes the 3D layer draws (labels come from the `ski` locale: `legend.<key>`). */
export const SKI_EXTRA_LEGEND: readonly SkiLegendRow[] = [
  { key: 'skitour', color: OFFPISTE_COLORS.skitour, dashed: true },
  { key: 'nordic', color: OFFPISTE_COLORS.nordic },
  { key: 'sled', color: OFFPISTE_COLORS.sled, dashed: true },
  { key: 'snow_park', color: OFFPISTE_COLORS.snow_park, area: true },
  { key: 'restaurant', color: POI_STYLES.restaurant.color },
  { key: 'cafe', color: POI_STYLES.cafe.color },
  { key: 'parking', color: POI_STYLES.parking.color },
  { key: 'lake', color: POI_STYLES.lake.color, area: true },
]

/** Every legend key (each needs `legend.<key>` in the ski locales). */
export const SKI_LEGEND_KEYS: readonly string[] = ['green', 'blue', 'red', 'black', 'freeride', ...SKI_EXTRA_LEGEND.map((r) => r.key)]

/** Group style for the vector-layer system: one group per piste colour, keyed on `difficulty`. */
export function skiRunsLayerStyle(): LayerStyle {
  const base = defaultLayerStyle(SKI_COLORS.unknown)
  const groups: StyleGroup[] = SKI_LEGEND.map((g) => {
    const style = defaultGroupStyle(g.color)
    style.line = { color: g.color, widthM: RUN_WIDTH_M, opacity: isDashed(g.values[0]) ? 0.75 : 1 }
    return {
      id: `ski-${g.key}`, name: g.label, match: 'any' as const, visible: true, style,
      filters: [{ field: 'difficulty', op: 'in' as const, value: [...g.values] }],
    }
  })
  base.fallback.line = { color: SKI_COLORS.unknown, widthM: RUN_WIDTH_M * 0.6, opacity: 0.8 }
  return { ...base, groups }
}

export function skiLiftsLayerStyle(): LayerStyle {
  const base = defaultLayerStyle(LIFT_COLOR)
  base.fallback.line = { color: LIFT_COLOR, widthM: 3, opacity: 1 }
  return base
}

export function skiPeaksLayerStyle(): LayerStyle {
  const base = defaultLayerStyle(PEAK_COLOR)
  base.fallback.point = { symbol: { kind: 'primitive', shape: 'cone' }, color: PEAK_COLOR, size: 30, labelField: 'name' }
  return base
}

/** ODbL provenance record for the provenance panel and exports. */
export function skiProvenanceSource(retrievedAt: string, snapshotDate?: string): ProvenanceSource {
  return {
    id: 'openskidata',
    label: 'OpenSkiMap / OpenStreetMap ski data (snapshot)',
    licence: 'ODbL-1.0',
    attribution: SKI_ATTRIBUTION,
    sourceDate: snapshotDate,
    retrievedAt,
    method: 'overpass-snapshot',
    limitations: ['static snapshot: piste opening, grooming and snow are not live', 'cabin, chair and building colours are generic, not the real liveries'],
  }
}

/** Layer entries for a scene document (`layers[]`), reading the static snapshot. */
export function skiSceneLayers(files: { runs: string; lifts: string; peaks: string }): Array<Record<string, unknown>> {
  const entry = (name: string, url: string, layerStyle: LayerStyle, color: string): Record<string, unknown> => ({
    name,
    source: { type: 'url', url, format: 'geojson' },
    fetchUrl: url,
    style: { color, opacity: 1, widthM: RUN_WIDTH_M, fill: false, extrudeM: 0, pointRadiusM: 12 },
    heightMode: 'ignore',
    layerStyle,
    visible: true,
    attribution: SKI_ATTRIBUTION,
  })
  return [
    entry('Pistes (Grandvalira)', files.runs, skiRunsLayerStyle(), SKI_COLORS.unknown),
    entry('Lifts (Grandvalira)', files.lifts, skiLiftsLayerStyle(), LIFT_COLOR),
    entry('Peaks (Grandvalira)', files.peaks, skiPeaksLayerStyle(), PEAK_COLOR),
  ]
}

// ── Geometry ──────────────────────────────────────────────────────────────────

export interface SkiProjection {
  /** WGS84 → scene plane (x east, z −north), metres. */
  project(lon: number, lat: number): { x: number; z: number }
  /** Ground height at a scene point, or null when unknown (drawn at 0). */
  groundAt(x: number, z: number): number | null
}

export interface SkiLayerOptions {
  /** Ribbon width, metres. */
  runWidthM?: number
  /** Ribbon lift above the ground, metres (avoids z-fighting with the terrain). */
  liftM?: number
  /** Densify ribbons so they follow the relief between mapped vertices. */
  stepM?: number
  /** Cable height above the ground at a pylon / at a station, metres. */
  pylonHeightM?: number
  stationHeightM?: number
  /** Mid-span sag as a fraction of span length. */
  sagRatio?: number
  /** Build text labels (needs a 2D canvas; off in workers/tests without one). */
  labels?: boolean
  /** Lift types that get a name label (null = every lift). Keeps the overview readable. */
  labelLiftKinds?: readonly string[] | null
  /** Only peaks at or above this elevation get a label, metres. */
  peakLabelMinEleM?: number
  /** Colour override per run (e.g. open/closed status); null keeps the difficulty colour. */
  runColor?: ((run: SkiRun) => string | null) | null
  /** Colour override per lift cable; null keeps LIFT_COLOR. */
  liftColor?: ((lift: SkiLift) => string | null) | null
  /** Lifts as 3D pylons, cabins, chairs, hangers and stations (ski-lifts3d.ts). */
  lifts3d?: boolean
  /** Restaurants, huts, car parks, lakes and snow cannons (ski-pois.ts). */
  pois?: boolean
  /** The groomed runs are painted on the ground itself (ski-ground-shader): no ribbons for them here. */
  paintedRuns?: boolean
  /** Instance cap multiplier; default scene-budget propCapScale() (×0.25 on low-memory phones). */
  capScale?: number | null
}

export interface SkiLabel { text: string; position: THREE.Vector3; kind: 'lift' | 'peak' | 'snowpark' }

export interface BuiltSkiLayer {
  group: THREE.Group
  labels: SkiLabel[]
  stats: { runs: number; lifts: number; peaks: number; triangles: number; offPiste: number; vehicles: number; pylons: number; pois: number }
  dispose(): void
}

const DEFAULTS: Required<SkiLayerOptions> = {
  runWidthM: RUN_WIDTH_M, liftM: 1.5, stepM: 15, pylonHeightM: 12, stationHeightM: 5, sagRatio: 0.025, labels: true,
  labelLiftKinds: null, peakLabelMinEleM: 0, runColor: null, liftColor: null, lifts3d: true, pois: true, paintedRuns: false, capScale: null,
}

type P3 = { x: number; y: number; z: number }

function ground(proj: SkiProjection, x: number, z: number): number {
  const g = proj.groundAt(x, z)
  return g !== null && Number.isFinite(g) ? g : 0
}

/** Scene polyline resampled every `stepM`, each vertex on the ground + lift. */
export function drapeLine(line: readonly LonLat[], proj: SkiProjection, stepM: number, liftM: number): P3[] {
  const flat = line.map(([lon, lat]) => proj.project(lon, lat))
  const out: P3[] = []
  for (let i = 0; i < flat.length; i++) {
    const a = flat[i]
    if (i === 0) { out.push({ x: a.x, y: ground(proj, a.x, a.z) + liftM, z: a.z }); continue }
    const b = flat[i - 1]
    const d = Math.hypot(a.x - b.x, a.z - b.z)
    const n = Math.max(1, Math.ceil(d / Math.max(1, stepM)))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const x = b.x + (a.x - b.x) * t; const z = b.z + (a.z - b.z) * t
      out.push({ x, y: ground(proj, x, z) + liftM, z })
    }
  }
  return out
}

/**
 * Both edges and the centre of a ribbon as line-segment pairs: the darker
 * outline, and a 1-px centre line that keeps a run visible from afar where
 * an 18 m ribbon is thinner than a pixel.
 */
export function ribbonLines(pts: readonly P3[], widthM: number): { edges: number[]; centre: number[] } {
  const edges: number[] = []; const centre: number[] = []
  const half = widthM / 2
  const side = (i: number) => {
    const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b.x - a.x; const dz = b.z - a.z; const len = Math.hypot(dx, dz) || 1
    return { sx: -dz / len * half, sz: dx / len * half }
  }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]; const b = pts[i]; const sa = side(i - 1); const sb = side(i)
    edges.push(a.x + sa.sx, a.y, a.z + sa.sz, b.x + sb.sx, b.y, b.z + sb.sz, a.x - sa.sx, a.y, a.z - sa.sz, b.x - sb.sx, b.y, b.z - sb.sz)
    centre.push(a.x, a.y, a.z, b.x, b.y, b.z)
  }
  return { edges, centre }
}

/**
 * Flat ribbon along a draped polyline: two vertices per point, offset
 * sideways in the horizontal plane. `dashed` keeps every other ~3-step
 * stretch only.
 */
export function ribbonPositions(pts: readonly P3[], widthM: number, dashed = false): Float32Array {
  const tris: number[] = []
  const half = widthM / 2
  const side = (i: number): { sx: number; sz: number } => {
    const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b.x - a.x; const dz = b.z - a.z
    const len = Math.hypot(dx, dz) || 1
    return { sx: -dz / len * half, sz: dx / len * half }
  }
  for (let i = 1; i < pts.length; i++) {
    if (dashed && Math.floor((i - 1) / 3) % 2 === 1) continue
    const a = pts[i - 1]; const b = pts[i]
    const sa = side(i - 1); const sb = side(i)
    const l0 = [a.x + sa.sx, a.y, a.z + sa.sz]; const r0 = [a.x - sa.sx, a.y, a.z - sa.sz]
    const l1 = [b.x + sb.sx, b.y, b.z + sb.sz]; const r1 = [b.x - sb.sx, b.y, b.z - sb.sz]
    tris.push(...l0, ...r0, ...l1, ...r0, ...r1, ...l1)
  }
  return new Float32Array(tris)
}

/**
 * Cable between two support tops: a parabola sagging `sagRatio × span` at
 * mid-span (a catenary at these ratios is indistinguishable). `segments`
 * pieces, endpoints included.
 */
export function catenarySpan(a: P3, b: P3, sagRatio: number, segments = 12): P3[] {
  const span = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
  const sag = span * sagRatio
  const out: P3[] = []
  for (let k = 0; k <= segments; k++) {
    const t = k / segments
    out.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t),
      z: a.z + (b.z - a.z) * t,
    })
  }
  return out
}

/** Cable support tops for a lift: stations at both ends, pylons in between. */
export function liftSupports(line: readonly LonLat[], proj: SkiProjection, pylonM: number, stationM: number): Array<P3 & { base: number }> {
  return line.map(([lon, lat], i) => {
    const { x, z } = proj.project(lon, lat)
    const base = ground(proj, x, z)
    const end = i === 0 || i === line.length - 1
    return { x, y: base + (end ? stationM : pylonM), z, base }
  })
}

/**
 * A flat polygon draped on the terrain: triangulated in plan, every triangle
 * split until no edge is longer than `maxEdgeM`, each vertex on the ground +
 * lift. Returns triangle positions.
 */
export function drapePolygon(ring: readonly LonLat[], proj: SkiProjection, liftM: number, maxEdgeM = 30, maxDepth = 5): Float32Array {
  const pts = ring.map(([lon, lat]) => proj.project(lon, lat))
  if (pts.length > 2 && pts[0].x === pts[pts.length - 1].x && pts[0].z === pts[pts.length - 1].z) pts.pop()
  if (pts.length < 3) return new Float32Array(0)
  const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p.x, p.z)), [])
  const out: number[] = []
  type V = { x: number; z: number }
  const mid = (a: V, b: V): V => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })
  const emit = (a: V, b: V, c: V, depth: number) => {
    const longest = Math.max(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(b.x - c.x, b.z - c.z), Math.hypot(c.x - a.x, c.z - a.z))
    if (longest > maxEdgeM && depth < maxDepth) {
      const ab = mid(a, b); const bc = mid(b, c); const ca = mid(c, a)
      emit(a, ab, ca, depth + 1); emit(ab, b, bc, depth + 1); emit(ca, bc, c, depth + 1); emit(ab, bc, ca, depth + 1)
      return
    }
    for (const v of [a, b, c]) out.push(v.x, ground(proj, v.x, v.z) + liftM, v.z)
  }
  for (const [i, j, k] of tris) emit(pts[i], pts[j], pts[k], 0)
  return new Float32Array(out)
}

/** Every other `dashM` stretch of a draped polyline as line-segment pairs. */
export function dashedSegments(pts: readonly P3[], dashM: number): number[] {
  const out: number[] = []
  let walked = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]; const b = pts[i]
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    const on = Math.floor((walked + d / 2) / dashM) % 2 === 0
    if (on) out.push(a.x, a.y, a.z, b.x, b.y, b.z)
    walked += d
  }
  return out
}

/** Label height as a fraction of the viewport (sprite with sizeAttenuation off). */
const LABEL_SCREEN_H = 0.024

function labelSprite(text: string, color: string): THREE.Sprite | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return null
  const font = '600 28px system-ui, sans-serif'
  ctx.font = font
  const w = Math.ceil(ctx.measureText(text).width) + 20
  canvas.width = w; canvas.height = 40
  ctx.font = font
  ctx.fillStyle = 'rgba(255,255,255,0.88)' // theme-allow-color: 3D scene material
  ctx.fillRect(0, 0, w, 40)
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 10, 21)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  // Constant on-screen size (a 64 m label vanishes in the resort overview).
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false, fog: false })
  const s = new THREE.Sprite(mat)
  s.scale.set(LABEL_SCREEN_H * (w / 40), LABEL_SCREEN_H, 1)
  s.renderOrder = 10
  return s
}

/** Peak label text: "Pic Blanc 2617 m" (name optional). */
export function peakLabel(name: string | null, ele: number): string {
  return `${name ? `${name} ` : ''}${Math.round(ele)} m`
}

/** Runs with a groomed surface; an itinerary is only marked, never groomed. */
export function isPaintedRun(run: Pick<SkiRun, 'difficulty'>): boolean {
  return run.difficulty !== 'freeride' && run.difficulty !== 'extreme'
}

export function buildSkiLayer(area: SkiArea, proj: SkiProjection, options: SkiLayerOptions = {}): BuiltSkiLayer {
  const o = { ...DEFAULTS, ...options }
  const group = new THREE.Group()
  group.name = 'ski-layer'
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const labels: SkiLabel[] = []
  let triangles = 0

  // Runs: one merged mesh per colour (5 draw calls for the whole resort).
  const byColor = new Map<string, number[][]>()
  const linesByColor = new Map<string, { edges: number[]; centre: number[] }>()
  for (const run of area.runs) {
    if (o.paintedRuns && isPaintedRun(run)) continue
    const color = o.runColor?.(run) ?? SKI_COLORS[run.difficulty]
    const list = byColor.get(color) ?? []
    const ln = linesByColor.get(color) ?? { edges: [], centre: [] }
    if (run.area) {
      // Area pistes (their mapped width) get a light wash, apart from the ribbons.
      const key = `${color}|area`
      const fills = byColor.get(key) ?? []
      fills.push(Array.from(drapePolygon(run.area, proj, o.liftM, AREA_MAX_EDGE_M, 4)))
      byColor.set(key, fills)
      const pts = drapeLine(run.area, proj, o.stepM, o.liftM)
      for (let i = 1; i < pts.length; i++) ln.edges.push(pts[i - 1].x, pts[i - 1].y, pts[i - 1].z, pts[i].x, pts[i].y, pts[i].z)
      byColor.set(color, list); linesByColor.set(color, ln)
      continue
    }
    for (const line of run.lines) {
      const pts = drapeLine(line, proj, o.stepM, o.liftM)
      list.push(Array.from(ribbonPositions(pts, o.runWidthM, isDashed(run.difficulty))))
      const r = ribbonLines(pts, o.runWidthM)
      for (const v of r.edges) ln.edges.push(v)
      for (const v of r.centre) ln.centre.push(v)
    }
    byColor.set(color, list)
    linesByColor.set(color, ln)
  }
  // Darker outline + 1-px centre line (visible from afar), one draw call each per colour.
  for (const [color, ln] of linesByColor) {
    const dark = '#' + new THREE.Color(color).multiplyScalar(0.55).getHexString()
    for (const [kind, arr, c] of [['edge', ln.edges, dark], ['centre', ln.centre, color]] as const) {
      if (!arr.length) continue
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3))
      const mat = new THREE.LineBasicMaterial({ color: c })
      geometries.push(geo); materials.push(mat)
      const seg = new THREE.LineSegments(geo, mat); seg.name = `ski-runs-${kind}-${color}`; seg.renderOrder = 2; group.add(seg)
    }
  }
  for (const [key, parts] of byColor) {
    const [color, kind] = key.split('|')
    const flat = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
    let off = 0
    for (const p of parts) { flat.set(p, off); off += p.length }
    if (!flat.length) continue
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(flat, 3))
    const mat = new THREE.MeshBasicMaterial({
      color, side: THREE.DoubleSide, transparent: true, opacity: kind === 'area' ? AREA_OPACITY : RUN_OPACITY, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
    geometries.push(geo); materials.push(mat)
    triangles += flat.length / 9
    const mesh = new THREE.Mesh(geo, mat)
    mesh.name = kind ? `ski-run-areas-${color}` : `ski-runs-${color}`
    mesh.renderOrder = 1
    group.add(mesh)
  }

  // Off-piste: dashed lines (freeride, touring, sled), a solid line (nordic),
  // a highlighted area or wide ribbon with a label (snow parks). No piste ribbon.
  const offLines = new Map<string, number[]>()
  const parkFill: number[] = []
  for (const r of area.offPiste ?? []) {
    const color = OFFPISTE_COLORS[r.kind]
    const arr = offLines.get(color) ?? []
    offLines.set(color, arr)
    if (r.kind === 'snow_park') {
      if (r.area) for (const v of drapePolygon(r.area, proj, o.liftM + 0.3)) parkFill.push(v)
      else for (const l of r.lines) for (const v of ribbonPositions(drapeLine(l, proj, o.stepM, o.liftM + 0.3), 26)) parkFill.push(v)
      const ring = r.area ?? r.lines[0]
      const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0])
      const { x, z } = proj.project(c[0], c[1])
      if (!labels.some((l) => l.kind === 'snowpark' && Math.hypot(l.position.x - x, l.position.z - z) < 400)) {
        labels.push({ text: r.name && !/snow ?park/i.test(r.name) ? `Snowpark · ${r.name}` : 'Snowpark', position: new THREE.Vector3(x, ground(proj, x, z) + 20, z), kind: 'snowpark' })
      }
    }
    for (const l of r.lines) {
      const pts = drapeLine(l, proj, 8, o.liftM + 0.5)
      const seg = isOffPisteDashed(r.kind) ? dashedSegments(pts, r.kind === 'sled' ? 10 : 24) : (() => {
        const a: number[] = []
        for (let i = 1; i < pts.length; i++) a.push(pts[i - 1].x, pts[i - 1].y, pts[i - 1].z, pts[i].x, pts[i].y, pts[i].z)
        return a
      })()
      for (const v of seg) arr.push(v)
      // Second, slightly offset pass so a dashed line reads at 2 px wide.
      if (isOffPisteDashed(r.kind)) for (let i = 0; i < seg.length; i += 3) arr.push(seg[i] + 1.2, seg[i + 1] + 0.3, seg[i + 2])
    }
  }
  for (const [color, arr] of offLines) {
    if (!arr.length) continue
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3))
    const mat = new THREE.LineBasicMaterial({ color })
    geometries.push(geo); materials.push(mat)
    const seg = new THREE.LineSegments(geo, mat); seg.name = `ski-offpiste-${color}`; seg.renderOrder = 2; group.add(seg)
  }
  if (parkFill.length) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(parkFill, 3))
    const mat = new THREE.MeshBasicMaterial({
      color: OFFPISTE_COLORS.snow_park, side: THREE.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    })
    geometries.push(geo); materials.push(mat)
    triangles += parkFill.length / 9
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'ski-snowparks'; mesh.renderOrder = 1; group.add(mesh)
  }

  // Lifts in 3D (pylons, vehicles, stations); the cables below follow the same supports.
  const capScale = o.capScale ?? propCapScale()
  let lifts3d: BuiltLifts3d | null = null
  if (o.lifts3d) {
    lifts3d = buildLifts3d(area.lifts, area.stations ?? [], proj, { capScale, sagRatio: o.sagRatio })
    group.add(lifts3d.group)
  }

  // Lifts: cables (sagging spans, an up and a down cable) + pylon masts when not in 3D.
  const cables = new Map<string, number[]>()
  const masts: number[] = []
  for (const lift of area.lifts) {
    const fam = liftFamily(lift.kind)
    const sup = lifts3d?.supports.get(lift.id) ?? liftSupports(lift.line, proj, o.pylonHeightM, o.stationHeightM)
    if (lifts3d && fam === 'carpet') continue
    const liftColor = o.liftColor?.(lift) ?? LIFT_COLOR
    const cable = cables.get(liftColor) ?? []
    cables.set(liftColor, cable)
    const track = lifts3d ? FAMILY[fam].trackM / 2 : 0
    for (const t of track ? [offsetTrack(sup, track), offsetTrack(sup, -track)] : [sup]) {
      for (let i = 1; i < t.length; i++) {
        const span = catenarySpan(t[i - 1], t[i], o.sagRatio)
        for (let k = 1; k < span.length; k++) cable.push(span[k - 1].x, span[k - 1].y, span[k - 1].z, span[k].x, span[k].y, span[k].z)
      }
    }
    if (!lifts3d) for (const s of sup) masts.push(s.x, s.base, s.z, s.x, s.y, s.z)
    if (lift.name && sup.length && (!o.labelLiftKinds || o.labelLiftKinds.includes(lift.kind))) {
      const top = sup[sup.length - 1]
      labels.push({ text: lift.name, position: new THREE.Vector3(top.x, top.y + 25, top.z), kind: 'lift' })
    }
  }
  for (const [color, cable] of cables) {
    if (!cable.length) continue
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(cable, 3))
    const mat = new THREE.LineBasicMaterial({ color })
    geometries.push(geo); materials.push(mat)
    const seg = new THREE.LineSegments(geo, mat); seg.name = color === LIFT_COLOR ? 'ski-lift-cables' : `ski-lift-cables-${color}`; group.add(seg)
  }
  if (masts.length) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(masts, 3))
    const mat = new THREE.LineBasicMaterial({ color: '#6b6b6b' }) // theme-allow-color: 3D scene material
    geometries.push(geo); materials.push(mat)
    const seg = new THREE.LineSegments(geo, mat); seg.name = 'ski-lift-pylons'; group.add(seg)
  }

  // Peaks: the label stands on the displayed relief (scene heights are relative
  // to the map anchor, so the surveyed elevation is shown in the text only).
  for (const p of area.peaks) {
    if (p.ele < o.peakLabelMinEleM) continue
    const { x, z } = proj.project(p.at[0], p.at[1])
    labels.push({ text: peakLabel(p.name, p.ele), position: new THREE.Vector3(x, ground(proj, x, z) + 30, z), kind: 'peak' })
  }

  // Restaurants, huts, car parks, lakes, snow cannons. Elevations not mapped in
  // OSM come from the terrain, offset to surveyed heights with the peaks.
  let pois: BuiltPois | null = null
  if (o.pois && area.pois?.length) {
    const datumM = elevationDatum(area.peaks.map((p) => {
      const { x, z } = proj.project(p.at[0], p.at[1])
      return { ele: p.ele, groundY: proj.groundAt(x, z) }
    }))
    pois = buildSkiPois(area.pois, proj, { capScale, labels: o.labels, datumM })
    group.add(pois.group)
  }

  if (o.labels) {
    for (const l of labels) {
      const s = l.kind === 'snowpark' ? iconLabelSprite(l.text, 'snow_park', OFFPISTE_COLORS.snow_park) : labelSprite(l.text, l.kind === 'peak' ? PEAK_COLOR : LIFT_COLOR)
      if (!s) continue
      s.position.copy(l.position)
      materials.push(s.material)
      group.add(s)
    }
  }

  let disposed = false
  return {
    group,
    labels,
    stats: {
      runs: area.runs.length, lifts: area.lifts.length, peaks: area.peaks.length, triangles,
      offPiste: area.offPiste?.length ?? 0, vehicles: lifts3d?.stats.vehicles ?? 0, pylons: lifts3d?.stats.pylons ?? 0,
      pois: area.pois?.length ?? 0,
    },
    dispose() {
      if (disposed) return
      disposed = true
      lifts3d?.dispose()
      pois?.dispose()
      group.removeFromParent()
      for (const g of geometries) g.dispose()
      for (const m of materials) {
        const map = (m as THREE.SpriteMaterial).map
        if (map) map.dispose()
        m.dispose()
      }
      group.clear()
    },
  }
}
