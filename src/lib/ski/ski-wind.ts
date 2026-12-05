// ─── ski-wind ─────────────────────────────────────────────────────────────────
// The 3D wind field of the Grandvalira twin.
//   Pure (tested): wind at any point and hour from a WindGrid (ski-wind-grid.ts)
//   — bilinear in space, linear in time, blended vertically by altitude between
//   the near-ground levels (10/80/120 m above the model ground) and the free
//   atmosphere (850 hPa ≈ 1500 m, 700 hPa ≈ 3000 m) — a simple terrain effect
//   (ridges speed up, lee slopes and forest shelter), the speed colour scale and
//   the per lift / run wind-exposure rating.
//   Runtime: SkiWindLayer, animated streaklines advected over the terrain
//   (a few tens of metres above the relief), coloured by speed. CPU advection on
//   a precomputed field raster, one ribbon mesh (single draw call), capped by the
//   device budget, paused while the tab is hidden; dispose() frees it all.

import * as THREE from 'three'
import type { WindGrid, WindLevelName } from './ski-wind-grid'

// ── Pure: sampling ────────────────────────────────────────────────────────────

export interface WindVec { u: number; v: number; speed: number; gust: number }

/** Index pair + fraction for t inside ascending `times` (clamped at both ends). */
export function timeBracket(times: number[], t: number): { i0: number; i1: number; f: number } {
  const n = times.length
  if (n <= 1 || t <= times[0]) return { i0: 0, i1: 0, f: 0 }
  if (t >= times[n - 1]) return { i0: n - 1, i1: n - 1, f: 0 }
  let lo = 0; let hi = n - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m }
  return { i0: lo, i1: hi, f: (t - times[lo]) / (times[hi] - times[lo]) }
}

/** Cell + fractions of a coordinate on an ascending axis (clamped). */
export function axisBracket(axis: number[], x: number): { i0: number; i1: number; f: number } {
  const n = axis.length
  if (n <= 1 || x <= axis[0]) return { i0: 0, i1: Math.min(1, n - 1), f: 0 }
  if (x >= axis[n - 1]) return { i0: Math.max(0, n - 2), i1: n - 1, f: 1 }
  let i = 0
  while (axis[i + 1] < x) i++
  return { i0: i, i1: i + 1, f: (x - axis[i]) / (axis[i + 1] - axis[i]) }
}

/** One level at (lon, lat, t): bilinear in space, linear in time. Null when the grid lacks the level. */
export function sampleLevel(grid: WindGrid, level: WindLevelName, lon: number, lat: number, t: number): WindVec | null {
  const lv = grid.levels[level]
  if (!lv) return null
  const nx = grid.lons.length; const ny = grid.lats.length
  const bx = axisBracket(grid.lons, lon); const by = axisBracket(grid.lats, lat); const bt = timeBracket(grid.times, t)
  const out = { u: 0, v: 0, speed: 0, gust: 0 }
  const corners: Array<[number, number, number]> = [
    [bx.i0, by.i0, (1 - bx.f) * (1 - by.f)], [bx.i1, by.i0, bx.f * (1 - by.f)],
    [bx.i0, by.i1, (1 - bx.f) * by.f], [bx.i1, by.i1, bx.f * by.f],
  ]
  for (const [ti, wt] of [[bt.i0, 1 - bt.f], [bt.i1, bt.f]] as const) {
    if (wt === 0) continue
    for (const [i, j, w] of corners) {
      if (w === 0) continue
      const k = (ti * ny + j) * nx + i
      const ww = w * wt
      out.u += lv.u[k] * ww; out.v += lv.v[k] * ww; out.speed += lv.speed[k] * ww; out.gust += lv.gust[k] * ww
    }
  }
  return out
}

/** Reference ground (m a.s.l.) of the grid at a point, or null when the grid carries none. */
export function gridGround(grid: WindGrid, lon: number, lat: number): number | null {
  if (!grid.elev) return null
  const nx = grid.lons.length
  const bx = axisBracket(grid.lons, lon); const by = axisBracket(grid.lats, lat)
  const e = grid.elev
  return e[by.i0 * nx + bx.i0] * (1 - bx.f) * (1 - by.f) + e[by.i0 * nx + bx.i1] * bx.f * (1 - by.f)
    + e[by.i1 * nx + bx.i0] * (1 - bx.f) * by.f + e[by.i1 * nx + bx.i1] * bx.f * by.f
}

/** Altitude of each level (m a.s.l.): near-ground levels ride on the model ground, pressure levels are fixed. */
export const PRESSURE_LEVEL_ALT_M: Partial<Record<WindLevelName, number>> = { '850hPa': 1500, '700hPa': 3000 }
const AGL_M: Partial<Record<WindLevelName, number>> = { '10m': 10, '80m': 80, '120m': 120 }

/**
 * Wind at altitude `altM` (m a.s.l.) from the levels sampled at that point.
 * The profile runs 10 m → 80 m → 120 m above `groundRefM`, then 850 / 700 hPa;
 * pressure levels below the near-ground layer are dropped (inside the
 * mountain). Linear in altitude, clamped at both ends. Gusts: the 10 m gust
 * factor is carried over the blended speed (the stations sit near the ground).
 */
export function verticalBlend(altM: number, groundRefM: number, levels: Partial<Record<WindLevelName, WindVec>>): WindVec | null {
  const pts: Array<{ z: number; w: WindVec }> = []
  for (const [name, w] of Object.entries(levels) as Array<[WindLevelName, WindVec]>) {
    if (!w) continue
    const agl = AGL_M[name]
    if (agl !== undefined) pts.push({ z: groundRefM + agl, w })
    else {
      const z = PRESSURE_LEVEL_ALT_M[name]
      if (z !== undefined && z > groundRefM + 170) pts.push({ z, w })
    }
  }
  if (!pts.length) return null
  pts.sort((a, b) => a.z - b.z)
  let lo = pts[0]; let hi = pts[0]; let f = 0
  if (altM >= pts[pts.length - 1].z) { lo = hi = pts[pts.length - 1] } else if (altM > pts[0].z) {
    let i = 0
    while (pts[i + 1].z < altM) i++
    lo = pts[i]; hi = pts[i + 1]; f = (altM - lo.z) / (hi.z - lo.z)
  }
  const lerp = (a: number, b: number) => a + (b - a) * f
  const speed = lerp(lo.w.speed, hi.w.speed)
  let u = lerp(lo.w.u, hi.w.u); let v = lerp(lo.w.v, hi.w.v)
  // Direction from the blended vector, magnitude from the blended speed (vector
  // averaging would shrink a veering wind).
  const m = Math.hypot(u, v)
  if (m > 1e-6) { u *= speed / m; v *= speed / m }
  const ten = levels['10m']
  const gf = ten && ten.speed > 1 ? Math.min(2.5, Math.max(1, ten.gust / ten.speed)) : 1.3
  return { u, v, speed, gust: Math.max(speed * gf, lerp(lo.w.gust, hi.w.gust)) }
}

/** Every level at a point and hour, blended at `altM`. */
export function windAt(grid: WindGrid, lon: number, lat: number, t: number, altM: number, terrainM?: number): WindVec | null {
  const levels: Partial<Record<WindLevelName, WindVec>> = {}
  for (const name of Object.keys(grid.levels) as WindLevelName[]) {
    const s = sampleLevel(grid, name, lon, lat, t)
    if (s) levels[name] = s
  }
  const ref = gridGround(grid, lon, lat) ?? terrainM ?? altM - 10
  return verticalBlend(altM, ref, levels)
}

export interface TerrainContext {
  /** Height above the surrounding terrain mean (m); + on ridges and peaks, − in valleys. */
  relHeightM: number
  /** Ground slope along the wind (rise / run); + windward (rising ahead), − lee. */
  downwindSlope: number
  /** Forest cover 0..1. */
  forest?: number
}

/** Simple terrain speed multiplier: ridge speed-up, valley / lee / forest sheltering. Clamped 0.3..1.8. */
export function terrainSpeedFactor(c: TerrainContext): number {
  let f = 1 + Math.max(-1, Math.min(1, c.relHeightM / 300)) * 0.35
  if (c.downwindSlope < 0) f *= 1 - Math.min(0.4, -c.downwindSlope * 0.8)
  else f *= 1 + Math.min(0.2, c.downwindSlope * 0.3)
  f *= 1 - 0.5 * Math.max(0, Math.min(1, c.forest ?? 0))
  return Math.max(0.3, Math.min(1.8, f))
}

// ── Pure: colour + exposure ───────────────────────────────────────────────────

/**
 * Speed scale (km/h). Blue → teal → yellow → orange → crimson: ordered in
 * lightness too, so it stays readable for red-green colour blindness.
 */
export const WIND_COLOR_STOPS: Array<{ kmh: number; color: string; key: 'calm' | 'light' | 'moderate' | 'strong' | 'gusty' }> = [
  { kmh: 0, color: '#4a7dff', key: 'calm' }, // theme-allow-color: 3D data scale
  { kmh: 15, color: '#1fb3c4', key: 'light' }, // theme-allow-color: 3D data scale
  { kmh: 30, color: '#f5d02e', key: 'moderate' }, // theme-allow-color: 3D data scale
  { kmh: 50, color: '#f57c1f', key: 'strong' }, // theme-allow-color: 3D data scale
  { kmh: 70, color: '#d0105a', key: 'gusty' }, // theme-allow-color: 3D data scale
]

const STOP_RGB = WIND_COLOR_STOPS.map((s) => new THREE.Color(s.color))

/** Linear RGB (0..1) of a speed on the scale. */
export function windColor(kmh: number, out: { r: number; g: number; b: number } = { r: 0, g: 0, b: 0 }): { r: number; g: number; b: number } {
  const st = WIND_COLOR_STOPS
  let i = 0
  while (i < st.length - 2 && kmh > st[i + 1].kmh) i++
  const f = Math.max(0, Math.min(1, (kmh - st[i].kmh) / (st[i + 1].kmh - st[i].kmh)))
  const a = STOP_RGB[i]; const b = STOP_RGB[i + 1]
  out.r = a.r + (b.r - a.r) * f; out.g = a.g + (b.g - a.g) * f; out.b = a.b + (b.b - a.b) * f
  return out
}

export type WindRating = 'good' | 'moderate' | 'poor'

/**
 * Gust thresholds (km/h) for the exposure rating. APPROXIMATE: chairlifts and
 * gondolas typically slow down from ~45–50 km/h gusts and close around 60–70
 * km/h, depending on the lift and its orientation; runs only become unpleasant
 * well above that. Not an operational limit.
 */
export const WIND_EXPOSURE_THRESHOLDS: Record<'lift' | 'run', { moderateGust: number; poorGust: number }> = {
  lift: { moderateGust: 45, poorGust: 65 },
  run: { moderateGust: 55, poorGust: 80 },
}

export const WIND_RATING_COLORS: Record<WindRating, string> = { good: '#2e9e4f', moderate: '#e6a700', poor: '#c0392b' } // theme-allow-color: data rating

export function rateGust(gustKmh: number, kind: 'lift' | 'run', th = WIND_EXPOSURE_THRESHOLDS): WindRating {
  const t = th[kind]
  return gustKmh >= t.poorGust ? 'poor' : gustKmh >= t.moderateGust ? 'moderate' : 'good'
}

/**
 * A lift / run's rating from the gust at its top station and along its line:
 * the worse of the top gust and the 90th percentile along the line (one gusty
 * pylon span should count, one noisy sample should not).
 */
export function rateExposure(kind: 'lift' | 'run', topGustKmh: number, lineGustsKmh: number[], th = WIND_EXPOSURE_THRESHOLDS): { rating: WindRating; gustKmh: number } {
  const xs = lineGustsKmh.filter(Number.isFinite).sort((a, b) => a - b)
  const p90 = xs.length ? xs[Math.min(xs.length - 1, Math.floor(xs.length * 0.9))] : 0
  const g = Math.max(Number.isFinite(topGustKmh) ? topGustKmh : 0, p90)
  return { rating: rateGust(g, kind, th), gustKmh: g }
}

// ── Runtime ───────────────────────────────────────────────────────────────────

export interface WindGeo {
  groundAtWorld(x: number, z: number): number | null
  sceneOfLatLon(lat: number, lon: number): THREE.Vector3 | null
  geoOfScenePoint(p: THREE.Vector3, onTerrain: boolean): { lat: number; lon: number; elevationM: number | null } | null
}

export interface WindHost { scene: THREE.Scene; requestRender(): void }

export interface SkiWindOptions {
  /** scene-budget propCapScale (1 desktop, 0.25 low memory). */
  capScale?: number
  /** Extra lift of the drape the relief sits on (ski-ground). */
  groundLiftM?: number
  /**
   * Height (scene y) of the surface actually drawn (the ski-ground drape, lift
   * included) at a scene point; null where it does not cover. The ribbons ride
   * on it so they sit just above what the eye sees, not above a coarser DEM.
   */
  surfaceAt?: ((x: number, z: number) => number | null) | null
  /** Forest cover 0..1 at a scene point (sheltering); optional. */
  forestAt?: ((x: number, z: number) => number) | null
}

/** Field raster resolution (cells) over the bbox. */
const FX = 96; const FZ = 80
/** The height raster the streaklines ride on is finer (ridges are not cut). */
const HS = 4; const HX = (FX - 1) * HS + 1; const HZ = (FZ - 1) * HS + 1
/** The streaklines float this far above the drawn surface (8–15 m band). */
export const WIND_AGL_M = 12
/** Without a drape to read, the map's tiles bulge above groundAtWorld by tens of metres: float higher. */
const WIND_AGL_NO_DRAPE_M = 40
/**
 * On-screen drift (m/s of scene) = VIS_K · √(wind m/s): compressed so a calm day
 * still moves and a storm does not blur — the colour carries the real speed.
 */
const VIS_K = 420
const TRAIL = 22
/** Ribbon width at the head (m); the tail tapers. */
const RIBBON_W = 70
const BASE_PARTICLES = 3200
/** Wind is sampled at this height above ground (lift stations, skiers). */
const SAMPLE_AGL_M = 10

export class SkiWindLayer {
  readonly group = new THREE.Group()
  private grid: WindGrid
  private x0 = 0; private z0 = 0; private dx = 1; private dz = 1
  private ground = new Float32Array(FX * FZ)
  private hgt = new Float32Array(HX * HZ)
  private elev = new Float32Array(FX * FZ)
  private rel = new Float32Array(FX * FZ)
  private forest = new Float32Array(FX * FZ)
  private lon = new Float32Array(FX * FZ)
  private lat = new Float32Array(FX * FZ)
  /** Scene-space velocity (m/s), speed and gust (km/h) per cell for the current hour. */
  private fu = new Float32Array(FX * FZ)
  private fv = new Float32Array(FX * FZ)
  private fs = new Float32Array(FX * FZ)
  private fg = new Float32Array(FX * FZ)
  private east = new THREE.Vector3(1, 0, 0)
  private north = new THREE.Vector3(0, 0, -1)
  private n: number
  private trail: Float32Array
  private age: Float32Array
  private life: Float32Array
  private geom = new THREE.BufferGeometry()
  private mat: THREE.MeshBasicMaterial
  private lines: THREE.Mesh
  private raf = 0
  private last = 0
  private disposed = false
  private timeMs = Date.now()
  private ready = false
  private readonly onVis = () => { if (document.hidden) this.stop(); else this.start() }

  constructor(private readonly geo: WindGeo, private readonly host: WindHost, grid: WindGrid, private readonly opts: SkiWindOptions = {}) {
    this.grid = grid
    this.n = Math.max(300, Math.round(BASE_PARTICLES * (opts.capScale ?? 1)))
    this.trail = new Float32Array(this.n * TRAIL * 3)
    this.age = new Float32Array(this.n)
    this.life = new Float32Array(this.n)
    // One tapered ribbon per particle: 2 vertices per trail point, a quad per segment.
    const verts = this.n * TRAIL * 2
    this.geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage))
    this.geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(verts * 4), 4).setUsage(THREE.DynamicDrawUsage))
    const idx = new Uint32Array(this.n * (TRAIL - 1) * 6)
    let q = 0
    for (let p = 0; p < this.n; p++) for (let t = 0; t < TRAIL - 1; t++) {
      const a = (p * TRAIL + t) * 2
      idx[q++] = a; idx[q++] = a + 1; idx[q++] = a + 2; idx[q++] = a + 1; idx[q++] = a + 3; idx[q++] = a + 2
    }
    this.geom.setIndex(new THREE.BufferAttribute(idx, 1))
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })
    this.lines = new THREE.Mesh(this.geom, this.mat)
    this.lines.frustumCulled = false
    this.lines.renderOrder = 5
    this.group.name = 'ski-wind'
    this.group.add(this.lines)
  }

  get particleCount(): number { return this.n }

  /** Raster the bbox (ground, elevation, lon/lat, relative height), seed particles, start animating. */
  build(): boolean {
    const g = this.grid
    const w = g.lons[0]; const e = g.lons[g.lons.length - 1]; const s = g.lats[0]; const nn = g.lats[g.lats.length - 1]
    const corners = [[s, w], [s, e], [nn, w], [nn, e]].map(([la, lo]) => this.geo.sceneOfLatLon(la, lo)).filter((p): p is THREE.Vector3 => !!p)
    if (corners.length < 4) return false
    // Axis-aligned scene box inside the projected corners (the grid covers it).
    const xs = corners.map((p) => p.x).sort((a, b) => a - b); const zs = corners.map((p) => p.z).sort((a, b) => a - b)
    this.x0 = xs[1]; this.z0 = zs[1]
    this.dx = (xs[2] - xs[1]) / (FX - 1); this.dz = (zs[2] - zs[1]) / (FZ - 1)
    const c = this.geo.sceneOfLatLon((s + nn) / 2, (w + e) / 2)!
    const pe = this.geo.sceneOfLatLon((s + nn) / 2, (w + e) / 2 + 0.01)!
    const pn = this.geo.sceneOfLatLon((s + nn) / 2 + 0.01, (w + e) / 2)!
    this.east.set(pe.x - c.x, 0, pe.z - c.z).normalize()
    this.north.set(pn.x - c.x, 0, pn.z - c.z).normalize()
    // Scene height → metres above sea level, from the terrain at the centre.
    const y0 = this.geo.groundAtWorld(c.x, c.z) ?? 0
    const e0 = this.geo.geoOfScenePoint(new THREE.Vector3(c.x, y0, c.z), true)?.elevationM ?? 2000
    const off = e0 - y0
    const v = new THREE.Vector3()
    let lastY = y0
    for (let j = 0; j < FZ; j++) for (let i = 0; i < FX; i++) {
      const k = j * FX + i
      const x = this.x0 + i * this.dx; const z = this.z0 + j * this.dz
      const y = this.geo.groundAtWorld(x, z) ?? lastY
      lastY = y
      this.ground[k] = y; this.elev[k] = y + off
      const ll = this.geo.geoOfScenePoint(v.set(x, y, z), false)
      this.lon[k] = ll?.lon ?? w; this.lat[k] = ll?.lat ?? s
      this.forest[k] = this.opts.forestAt ? this.opts.forestAt(x, z) : 0
    }
    // Fine drape heights (max of the cell's corners would float; the exact sample is enough at this pitch).
    let lh = y0
    for (let j = 0; j < HZ; j++) for (let i = 0; i < HX; i++) {
      const y = this.surfaceY(this.x0 + (i * this.dx) / HS, this.z0 + (j * this.dz) / HS) ?? lh
      lh = y
      this.hgt[j * HX + i] = y
    }
    // Height above the mean of a ~±650 m window (ridge / valley).
    const R = Math.max(1, Math.round(650 / Math.max(1, Math.abs(this.dx))))
    for (let j = 0; j < FZ; j++) for (let i = 0; i < FX; i++) {
      let sum = 0; let cnt = 0
      for (let b = Math.max(0, j - R); b <= Math.min(FZ - 1, j + R); b++) for (let a = Math.max(0, i - R); a <= Math.min(FX - 1, i + R); a++) { sum += this.elev[b * FX + a]; cnt++ }
      this.rel[j * FX + i] = this.elev[j * FX + i] - sum / cnt
    }
    this.ready = true
    this.computeField()
    for (let p = 0; p < this.n; p++) this.respawn(p, true)
    this.host.scene.add(this.group)
    document.addEventListener('visibilitychange', this.onVis)
    this.start()
    return true
  }

  /** Move to another hour (the timeline). */
  setTime(ms: number): void {
    if (Math.abs(ms - this.timeMs) < 1000) return
    this.timeMs = ms
    if (this.ready) this.computeField()
  }

  setGrid(grid: WindGrid): void { this.grid = grid; if (this.ready) this.computeField() }

  setVisible(v: boolean): void {
    this.group.visible = v
    if (v) this.start(); else this.stop()
    this.host.requestRender()
  }

  private computeField(): void {
    const g = this.grid
    for (let j = 0; j < FZ; j++) for (let i = 0; i < FX; i++) {
      const k = j * FX + i
      const wv = windAt(g, this.lon[k], this.lat[k], this.timeMs, this.elev[k] + SAMPLE_AGL_M, this.elev[k])
      if (!wv) { this.fu[k] = this.fv[k] = this.fs[k] = this.fg[k] = 0; continue }
      // Slope along the wind from the elevation raster (central differences).
      const sp = Math.hypot(wv.u, wv.v) || 1
      const dirX = (wv.u * this.east.x + wv.v * this.north.x) / sp
      const dirZ = (wv.u * this.east.z + wv.v * this.north.z) / sp
      const ex = (this.elev[j * FX + Math.min(FX - 1, i + 1)] - this.elev[j * FX + Math.max(0, i - 1)]) / (2 * this.dx)
      const ez = (this.elev[Math.min(FZ - 1, j + 1) * FX + i] - this.elev[Math.max(0, j - 1) * FX + i]) / (2 * this.dz)
      const f = terrainSpeedFactor({ relHeightM: this.rel[k], downwindSlope: ex * dirX + ez * dirZ, forest: this.forest[k] })
      const s = wv.speed * f
      this.fs[k] = s; this.fg[k] = wv.gust * f
      this.fu[k] = dirX * s / 3.6; this.fv[k] = dirZ * s / 3.6
    }
    this.host.requestRender()
  }

  /** Bilinear lookup of a field array at a scene point (clamped). */
  private look(a: Float32Array, x: number, z: number): number {
    const fx = Math.max(0, Math.min(FX - 1.001, (x - this.x0) / this.dx))
    const fz = Math.max(0, Math.min(FZ - 1.001, (z - this.z0) / this.dz))
    const i = Math.floor(fx); const j = Math.floor(fz); const tx = fx - i; const tz = fz - j
    const k = j * FX + i
    return a[k] * (1 - tx) * (1 - tz) + a[k + 1] * tx * (1 - tz) + a[k + FX] * (1 - tx) * tz + a[k + FX + 1] * tx * tz
  }

  /** Drape height (scene y of the relief) at a scene point, from the fine raster. */
  private groundY(x: number, z: number): number {
    const fx = Math.max(0, Math.min(HX - 1.001, ((x - this.x0) / this.dx) * HS))
    const fz = Math.max(0, Math.min(HZ - 1.001, ((z - this.z0) / this.dz) * HS))
    const i = Math.floor(fx); const j = Math.floor(fz); const tx = fx - i; const tz = fz - j
    const k = j * HX + i; const a = this.hgt
    return a[k] * (1 - tx) * (1 - tz) + a[k + 1] * tx * (1 - tz) + a[k + HX] * (1 - tx) * tz + a[k + HX + 1] * tx * tz
  }

  /** The drawn surface height, or the terrain plus the drape's lift. */
  private surfaceY(x: number, z: number): number | null {
    const d = this.opts.surfaceAt?.(x, z)
    if (d != null && Number.isFinite(d)) return d
    const g = this.geo.groundAtWorld(x, z)
    return g == null ? null : g + (this.opts.groundLiftM ?? 0) + (this.opts.surfaceAt ? 0 : WIND_AGL_NO_DRAPE_M - WIND_AGL_M)
  }

  /** Re-read the surface the ribbons ride on (finer terrain arrived under the drape). */
  refreshHeights(): void {
    if (!this.ready) return
    let lh = this.hgt[0]
    for (let j = 0; j < HZ; j++) for (let i = 0; i < HX; i++) {
      const y = this.surfaceY(this.x0 + (i * this.dx) / HS, this.z0 + (j * this.dz) / HS) ?? lh
      lh = y
      this.hgt[j * HX + i] = y
    }
  }

  /** Speed and gust (km/h, terrain-adjusted) at a lon/lat for the current hour. */
  sampleLonLat(lon: number, lat: number): { speed: number; gust: number; elevM: number } | null {
    if (!this.ready) return null
    const p = this.geo.sceneOfLatLon(lat, lon)
    if (!p) return null
    return { speed: this.look(this.fs, p.x, p.z), gust: this.look(this.fg, p.x, p.z), elevM: this.look(this.elev, p.x, p.z) }
  }

  private inside(x: number, z: number): boolean {
    return x >= this.x0 && z >= this.z0 && x <= this.x0 + this.dx * (FX - 1) && z <= this.z0 + this.dz * (FZ - 1)
  }

  private respawn(p: number, initial: boolean): void {
    const x = this.x0 + Math.random() * this.dx * (FX - 1)
    const z = this.z0 + Math.random() * this.dz * (FZ - 1)
    const y = this.groundY(x, z) + WIND_AGL_M
    const o = p * TRAIL * 3
    for (let t = 0; t < TRAIL; t++) { this.trail[o + t * 3] = x; this.trail[o + t * 3 + 1] = y; this.trail[o + t * 3 + 2] = z }
    this.life[p] = 2.5 + Math.random() * 3.5
    this.age[p] = initial ? Math.random() * this.life[p] : 0
  }

  private start(): void {
    if (this.raf || this.disposed || !this.ready || !this.group.visible || (typeof document !== 'undefined' && document.hidden)) return
    this.last = performance.now()
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      this.step(dt)
      this.host.requestRender()
    }
    this.raf = requestAnimationFrame(loop)
  }

  private stop(): void { cancelAnimationFrame(this.raf); this.raf = 0 }

  private step(dt: number): void {
    const pos = this.geom.getAttribute('position') as THREE.BufferAttribute
    const col = this.geom.getAttribute('color') as THREE.BufferAttribute
    const P = pos.array as Float32Array; const C = col.array as Float32Array
    const lift = WIND_AGL_M
    const rgb = { r: 0, g: 0, b: 0 }
    for (let p = 0; p < this.n; p++) {
      const o = p * TRAIL * 3
      this.age[p] += dt
      let x = this.trail[o]; let z = this.trail[o + 2]
      if (this.age[p] > this.life[p] || !this.inside(x, z)) { this.respawn(p, false); x = this.trail[o]; z = this.trail[o + 2] }
      // Shift the trail one slot back and advance the head.
      this.trail.copyWithin(o + 3, o, o + (TRAIL - 1) * 3)
      const u = this.look(this.fu, x, z); const v = this.look(this.fv, x, z)
      const ms = Math.hypot(u, v)
      const k = ms > 1e-3 ? (VIS_K * Math.sqrt(ms)) / ms : 0
      x += u * dt * k; z += v * dt * k
      this.trail[o] = x; this.trail[o + 2] = z
      this.trail[o + 1] = this.groundY(x, z) + lift
      const kmh = Math.max(this.look(this.fs, x, z), this.look(this.fg, x, z) * 0.75)
      windColor(kmh, rgb)
      // Fade in / out over the particle's life, and along the trail (bright head).
      const a = this.age[p]; const L = this.life[p]
      const fade = Math.min(1, a / 0.4, (L - a) / 0.6)
      for (let t = 0; t < TRAIL; t++) {
        const src = o + t * 3
        // Perpendicular in the ground plane from the neighbouring trail points.
        const a0 = o + Math.max(0, t - 1) * 3; const a1 = o + Math.min(TRAIL - 1, t + 1) * 3
        let px = -(this.trail[a1 + 2] - this.trail[a0 + 2]); let pz = this.trail[a1] - this.trail[a0]
        const pl = Math.hypot(px, pz)
        const hw = (RIBBON_W / 2) * (1 - 0.75 * (t / (TRAIL - 1)))
        if (pl > 1e-6) { px = (px / pl) * hw; pz = (pz / pl) * hw } else { px = 0; pz = 0 }
        const alpha = Math.max(0, fade) * Math.pow(1 - t / TRAIL, 0.9)
        const vi = (p * TRAIL + t) * 2
        for (let side = 0; side < 2; side++) {
          const sg = side ? -1 : 1
          const w3 = (vi + side) * 3; const w4 = (vi + side) * 4
          P[w3] = this.trail[src] + px * sg; P[w3 + 1] = this.trail[src + 1]; P[w3 + 2] = this.trail[src + 2] + pz * sg
          C[w4] = rgb.r; C[w4 + 1] = rgb.g; C[w4 + 2] = rgb.b; C[w4 + 3] = alpha
        }
      }
    }
    pos.needsUpdate = true; col.needsUpdate = true
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.stop()
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVis)
    this.group.removeFromParent()
    this.geom.dispose(); this.mat.dispose()
    this.host.requestRender()
  }
}
