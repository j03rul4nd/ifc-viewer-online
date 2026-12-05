// ─── ski-snow-layer ───────────────────────────────────────────────────────────
// Snow zones draped on the Grandvalira terrain: a vertex-coloured grid that
// follows the relief, coloured either by estimated snow depth (elevation band ×
// aspect, blended from the resort report and the model profile, fresh 24 h
// snow highlighted) or by avalanche danger band (BPA 1–5). Also exports the
// drape helper the radar overlay reuses.
//
// The colours are an approximation from a few point values; the panel says so.

import * as THREE from 'three'
import type { GeoSystemAPI } from '../geo/geo-system'
import type { LonLat, SkiArea } from './ski-data'
import {
  aspectFromGradient, aspectOf, blendSnowDepth, bpaLevelAt, bpaRgb, profileFreshAt, scaledDepth, snowCellRgb,
  type BpaBulletin, type SnowScaleFit, type SnowProfilePoint, type StationSnow,
} from './ski-snow'

/** [west, south, east, north] in degrees. */
export type DrapeBounds = [number, number, number, number]

/** Bounding box of every run and lift, padded by `padDeg`. */
export function areaBounds(area: Pick<SkiArea, 'runs' | 'lifts'>, padDeg = 0.01): DrapeBounds {
  let w = Infinity; let s = Infinity; let e = -Infinity; let n = -Infinity
  const add = (p: LonLat) => { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]) }
  for (const r of area.runs) for (const l of r.lines) l.forEach(add)
  for (const l of area.lifts) l.line.forEach(add)
  if (!Number.isFinite(w)) return [1.55, 42.5, 1.76, 42.6]
  return [w - padDeg, s - padDeg, e + padDeg, n + padDeg]
}

export interface DrapeOptions { segments?: number; liftM?: number }

/** A (segments+1)² grid over `bounds` on the terrain, uv 0..1 (north up). */
export function buildDrapeGeometry(geo: GeoSystemAPI, bounds: DrapeBounds, opts: DrapeOptions = {}): { geom: THREE.BufferGeometry; ground: Float32Array; N: number } {
  const N = opts.segments ?? 96
  const lift = opts.liftM ?? 3
  const [w, s, e, n] = bounds
  const pos = new Float32Array((N + 1) * (N + 1) * 3)
  const uv = new Float32Array((N + 1) * (N + 1) * 2)
  const ground = new Float32Array((N + 1) * (N + 1))
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const lon = w + (e - w) * (i / N); const lat = n - (n - s) * (j / N)
    const v = geo.sceneOfLatLon(lat, lon)
    const k = j * (N + 1) + i
    const x = v?.x ?? 0; const z = v?.z ?? 0
    const g = geo.groundAtWorld(x, z) ?? 0
    ground[k] = g
    pos[k * 3] = x; pos[k * 3 + 1] = g + lift; pos[k * 3 + 2] = z
    uv[k * 2] = i / N; uv[k * 2 + 1] = 1 - j / N
  }
  const idx: number[] = []
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i; const b = a + 1; const c = a + N + 1; const d = c + 1
    idx.push(a, c, b, b, c, d)
  }
  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geom.setIndex(idx)
  return { geom, ground, N }
}

export function buildDrapeMesh(geo: GeoSystemAPI, bounds: DrapeBounds, mat: THREE.Material, opts: DrapeOptions = {}): THREE.Mesh {
  return new THREE.Mesh(buildDrapeGeometry(geo, bounds, opts).geom, mat)
}

export type SnowLayerMode = 'depth' | 'avalanche'

export interface SnowLayerInput {
  mode: SnowLayerMode
  station: StationSnow | null
  profile: SnowProfilePoint[] | null
  /** Resort-wide fresh snow (24 h) when there is no profile value. */
  fresh24hCm?: number | null
  bpa?: BpaBulletin | null
  /** Stretch the colour scale over this range (model-only estimate); null = the fixed 0–300 cm scale. */
  fit?: SnowScaleFit | null
  /** The timeline time the data refers to (kept for the caller; data is already sampled). */
  time?: Date
}

/** Alpha of the overlay (0–255): readable over the winter ground, not hiding it. */
export const SNOW_ALPHA = 145

/** RGBA of one cell. Null depth (no data) = transparent. Pure, tested. */
export function snowCellRgba(elevM: number, aspectDeg: number | null, input: SnowLayerInput): [number, number, number, number] {
  if (input.mode === 'avalanche') {
    if (!input.bpa) return [0, 0, 0, 0]
    const [r, g, b] = bpaRgb(bpaLevelAt(input.bpa, elevM, aspectDeg === null ? undefined : aspectOf(aspectDeg)))
    return [r, g, b, SNOW_ALPHA]
  }
  const d = blendSnowDepth(elevM, aspectDeg, input.station, input.profile)
  if (d === null) return [0, 0, 0, 0]
  const fresh = input.profile?.length ? profileFreshAt(elevM, input.profile) : (input.fresh24hCm ?? null)
  const [r, g, b] = snowCellRgb(scaledDepth(d, input.fit), fresh)
  return [r, g, b, SNOW_ALPHA]
}

/** Vertex colours are linear; the scales are sRGB. */
const lin = (c: number) => { const x = c / 255; return x < 0.04045 ? x * 0.0773993808 : Math.pow(x * 0.9478672986 + 0.0521327014, 2.4) }

export interface SnowLayerHost { scene: THREE.Scene; requestRender(): void }

export class SkiSnowLayer {
  private mesh: THREE.Mesh | null = null
  private geom: THREE.BufferGeometry | null = null
  private mat: THREE.MeshBasicMaterial | null = null
  private elev: Float32Array | null = null
  private aspect: Float32Array | null = null

  constructor(private readonly host: SnowLayerHost) {}

  get built(): boolean { return this.mesh !== null }
  get object(): THREE.Mesh | null { return this.mesh }

  /** Build the grid over `bounds` (once; call again after the terrain changes). */
  build(geo: GeoSystemAPI, bounds: DrapeBounds, liftM = 0): void {
    this.disposeMesh()
    const { geom, ground, N } = buildDrapeGeometry(geo, bounds, { segments: 160, liftM: liftM + 12 })
    // Absolute elevation = scene height + one offset read at the centre.
    const c = (N / 2) * (N + 1) + N / 2
    const pos = geom.getAttribute('position') as THREE.BufferAttribute
    const ref = geo.geoOfScenePoint(new THREE.Vector3(pos.getX(c), ground[c], pos.getZ(c)), true)
    const offset = ref?.elevationM != null ? ref.elevationM - ground[c] : 0
    const M = N + 1
    this.elev = new Float32Array(M * M)
    this.aspect = new Float32Array(M * M)
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const k = j * M + i
      this.elev[k] = ground[k] + offset
      const iw = Math.max(0, i - 1); const ie = Math.min(N, i + 1); const jn = Math.max(0, j - 1); const js = Math.min(N, j + 1)
      const dx = pos.getX(j * M + ie) - pos.getX(j * M + iw) || 1
      const dz = pos.getZ(js * M + i) - pos.getZ(jn * M + i) || 1
      // Rows run north → south (scene +z is south).
      const a = aspectFromGradient((ground[j * M + ie] - ground[j * M + iw]) / Math.abs(dx), (ground[jn * M + i] - ground[js * M + i]) / Math.abs(dz))
      this.aspect[k] = a === null ? NaN : a
    }
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(M * M * 4), 4))
    this.geom = geom
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })
    this.mesh = new THREE.Mesh(geom, this.mat)
    this.mesh.name = 'ski-snow'
    this.mesh.renderOrder = 2
    this.host.scene.add(this.mesh)
  }

  /** Recolour from new data. */
  update(input: SnowLayerInput): void {
    if (!this.geom || !this.elev || !this.aspect) return
    const col = this.geom.getAttribute('color') as THREE.BufferAttribute
    const arr = col.array as Float32Array
    for (let k = 0; k < this.elev.length; k++) {
      const a = this.aspect[k]
      const [r, g, b, al] = snowCellRgba(this.elev[k], Number.isNaN(a) ? null : a, input)
      arr[k * 4] = lin(r); arr[k * 4 + 1] = lin(g); arr[k * 4 + 2] = lin(b); arr[k * 4 + 3] = al / 255
    }
    col.needsUpdate = true
    this.host.requestRender()
  }

  private disposeMesh(): void {
    this.mesh?.removeFromParent()
    this.geom?.dispose(); this.mat?.dispose()
    this.mesh = null; this.geom = null; this.mat = null; this.elev = null; this.aspect = null
  }

  dispose(): void {
    this.disposeMesh()
    this.host.requestRender()
  }
}
