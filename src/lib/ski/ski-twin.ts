// ─── ski-twin ─────────────────────────────────────────────────────────────────
// The live Grandvalira twin (`?scene=grandvalira`): builds the 3D ski layer
// (ski-layer.ts) on the running map's terrain, recolours it from a lift/run
// status snapshot, drapes an optional NDSI snow overlay and flies the camera
// along a run or a lift (ski-tour.ts). One dispose() frees every GPU resource.
//
// The pure helpers (status colours, item list, NDSI bounds) are exported and
// tested; the SkiTwin class only glues them to the viewer.

import * as THREE from 'three'
import type { GeoSystemAPI } from '../geo/geo-system'
import type { SceneAnchor } from '../geo/scene-anchor'
import { placePresetById } from '../geo/scene-presets'
import { nudgeOnDrape, SkiScenery, type SceneryStats } from './ski-ground'
import { isLowMemoryDevice, propCapScale } from '../geo/scene-budget'
import { GRANDVALIRA_FILES, lineLengthM, type LonLat, type SkiArea, type SkiDifficulty, type SkiLift, type SkiRun } from './ski-data'
import { buildSkiLayer, drapeLine, SKI_COLORS, type BuiltSkiLayer, type SkiProjection } from './ski-layer'
import { SkiPistes } from './ski-pistes'
import { flythroughPath } from './ski-tour'
import { rateExposure, SkiWindLayer, WIND_RATING_COLORS, type WindRating } from './ski-wind'
import type { WindGrid } from './ski-wind-grid'
import { areaBounds, SkiSnowLayer, type SnowLayerInput } from './ski-snow-layer'
import { SkiRadarLayer, type RadarFrame } from './ski-radar'
import { matchStatusToOsm, type LiftRunState, type LiftStatus } from '../layers/connectors/lift-status'

// ── Pure ──────────────────────────────────────────────────────────────────────

/** Demo status snapshot (scripts/ski/demo-status-snapshot.mjs, one fetch, saved). */
export const GRANDVALIRA_STATUS_URL = '/models/ski/grandvalira-status-2026-12-04.json'
/** Optional NDSI snow overlay (scripts/ski/ndsi.py --out …/grandvalira-ndsi): bounds JSON + PNG beside it. */
export const GRANDVALIRA_NDSI_URL = '/models/ski/grandvalira-ndsi.json'

export const STATUS_COLORS: Record<LiftRunState, string> = {
  open: '#2e9e4f',
  closed: '#c0392b',
  hold: '#e6a700',
  scheduled: '#7f8c8d',
}

/** The anchor the scene claims when no model anchors it: the place's centre at the origin, north up. */
export function grandvaliraAnchor(): SceneAnchor {
  const p = placePresetById('grandvalira')!
  return {
    lat: p.lat, lon: p.lon, elevationM: null,
    scene: { x: 0, y: 0, z: 0 }, rotationDeg: 0, grid: null, source: 'vector', label: p.name,
  }
}

export interface SkiStatusMaps {
  runs: Map<string, LiftRunState>
  lifts: Map<string, LiftRunState>
  matched: { lifts: number; runs: number }
}

/** Status per run / lift id, matched by OSM ref then by name. */
export function statusMaps(area: SkiArea, status: LiftStatus): SkiStatusMaps {
  const toFeatures = (xs: Array<SkiRun | SkiLift>) => xs.map((x) => ({ id: x.id, properties: { name: x.name, ref: x.ref } }))
  const lifts = new Map<string, LiftRunState>()
  const runs = new Map<string, LiftRunState>()
  for (const m of matchStatusToOsm(status.lifts, toFeatures(area.lifts))) lifts.set(String(m.featureId), m.entry.status)
  for (const m of matchStatusToOsm(status.runs, toFeatures(area.runs))) runs.set(String(m.featureId), m.entry.status)
  return { runs, lifts, matched: { lifts: lifts.size, runs: runs.size } }
}

/** `2026-12-04` from the snapshot's ISO timestamp (the label says "snapshot <date>"). */
export function snapshotDate(status: Pick<LiftStatus, 'updatedAt'>): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(status.updatedAt ?? '')
  return m ? m[1] : '—'
}

export interface SkiItem {
  kind: 'run' | 'lift'
  id: string
  name: string
  /** Run difficulty or lift type (OSM aerialway). */
  detail: SkiDifficulty | string
  lengthM: number
}

/** Named runs and lifts, longest line per item, sorted by name. */
export function skiItems(area: SkiArea): SkiItem[] {
  const out: SkiItem[] = []
  for (const r of area.runs) {
    if (!r.name) continue
    out.push({ kind: 'run', id: r.id, name: r.name, detail: r.difficulty, lengthM: Math.round(r.lines.reduce((n, l) => n + lineLengthM(l), 0)) })
  }
  for (const l of area.lifts) {
    if (!l.name) continue
    out.push({ kind: 'lift', id: l.id, name: l.name, detail: l.kind, lengthM: Math.round(lineLengthM(l.line)) })
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

/** The path a fly-through follows: a lift's line, or a run's longest part. */
export function itemLine(area: SkiArea, kind: 'run' | 'lift', id: string): LonLat[] | null {
  if (kind === 'lift') return area.lifts.find((l) => l.id === id)?.line ?? null
  const run = area.runs.find((r) => r.id === id)
  if (!run || !run.lines.length) return null
  return run.lines.reduce((a, b) => (lineLengthM(b) > lineLengthM(a) ? b : a))
}

export interface NdsiOverlay {
  imageUrl: string
  bounds: [number, number, number, number]
  date: string | null
  attribution: string
}

/** Bounds JSON written by scripts/ski/ndsi.py; the PNG sits beside it with the same stem. */
export function parseNdsiBounds(json: unknown, jsonUrl: string): NdsiOverlay | null {
  if (!json || typeof json !== 'object') return null
  const o = json as Record<string, unknown>
  const b = o.bounds
  if (!Array.isArray(b) || b.length !== 4 || !b.every((v) => Number.isFinite(Number(v)))) return null
  const [w, s, e, n] = b.map(Number)
  if (!(e > w && n > s)) return null
  if (o.crs !== undefined && o.crs !== 'EPSG:4326') return null
  const imageUrl = typeof o.image === 'string' ? new URL(o.image, new URL(jsonUrl, 'http://x/')).pathname : jsonUrl.replace(/\.json$/i, '.png')
  return {
    imageUrl,
    bounds: [w, s, e, n],
    date: typeof o.date === 'string' ? o.date : null,
    attribution: typeof o.attribution === 'string' ? o.attribution : 'Contains modified Copernicus Sentinel data',
  }
}

// ── Runtime ───────────────────────────────────────────────────────────────────

/** The slice of the viewer the twin needs. */
export interface SkiTwinHost {
  getGeo(): Promise<GeoSystemAPI>
  splatHost(): {
    scene: THREE.Scene
    requestRender(): void
    getView(): { position: THREE.Vector3; target: THREE.Vector3 }
    setView(position: THREE.Vector3, target: THREE.Vector3): void
  } | null
}

function projectionOf(geo: GeoSystemAPI): SkiProjection {
  return {
    project(lon, lat) {
      const v = geo.sceneOfLatLon(lat, lon)
      return v ? { x: v.x, z: v.z } : { x: 0, z: 0 }
    },
    groundAt: (x, z) => geo.groundAtWorld(x, z),
  }
}

export class SkiTwin {
  private layer: BuiltSkiLayer | null = null
  private status: SkiStatusMaps | null = null
  private ndsi: { mesh: THREE.Mesh; dispose(): void } | null = null
  private scenery: SkiScenery | null = null
  /** The runs, painted on the drape; null without a drape to paint on. */
  private pistes: SkiPistes | null = null
  private flight: { raf: number; stop(): void } | null = null
  private wind: SkiWindLayer | null = null
  /** Wind-exposure colours replace the status colours while set (ski-wind.ts). */
  private exposureColors: Map<string, WindRating> | null = null
  private snow: { layer: SkiSnowLayer; input: SnowLayerInput } | null = null
  private radar: SkiRadarLayer | null = null
  private disposed = false

  constructor(private readonly host: SkiTwinHost, readonly area: SkiArea) {
    if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__ifcSkiTwin = { twin: this, host }
  }

  /** (Re)build the 3D layer on the current terrain. False when the map is off. */
  async build(): Promise<boolean> {
    const geo = await this.host.getGeo()
    const h = this.host.splatHost()
    if (this.disposed || !h || !geo.isActive()) return false
    // Ground drape + vegetation (ski-ground.ts), built once; the ski layer rides on the drape's lift.
    if (!this.scenery) {
      const lowMemory = isLowMemoryDevice()
      this.scenery = new SkiScenery({
        lowMemory, capScale: propCapScale(lowMemory),
        // The runs are draped at build time: re-drape them when finer terrain arrives.
        onGroundChanged: () => { void this.build() },
      })
      await this.scenery.build(geo, h, GRANDVALIRA_FILES.runs, GRANDVALIRA_FILES.lifts).catch((e) => { console.warn('[ski] scenery:', e); return false })
      if (this.disposed) return false
    }
    const st = this.status
    const ex = this.exposureColors
    const runColor = ex ? (r: SkiRun) => { const v = ex.get(`run:${r.id}`); return v ? WIND_RATING_COLORS[v] : STATUS_COLORS.scheduled } : st ? (r: SkiRun) => { const s = st.runs.get(r.id); return s ? STATUS_COLORS[s] : null } : null
    const paint = (r: SkiRun): string => runColor?.(r) ?? SKI_COLORS[r.difficulty]
    if (this.scenery?.groundLiftM && !this.pistes?.recolor(paint)) {
      const pistes = new SkiPistes(this.area, isLowMemoryDevice())
      // Without the paint the ribbons stay: a run is never missing.
      const ok = await pistes.build(geo, paint).catch((e) => { console.warn('[ski] pistes:', e); return false })
      if (this.disposed) { pistes.dispose(); return false }
      if (ok) this.pistes = pistes
    }
    const next = buildSkiLayer(this.area, projectionOf(geo), {
      paintedRuns: !!this.pistes?.ready,
      // The overview names the main lifts and the high summits only.
      labelLiftKinds: ['gondola', 'chair_lift', 'cable_car', 'mixed_lift', 'funicular'],
      peakLabelMinEleM: 2750,
      runColor,
      liftColor: ex ? (l) => { const v = ex.get(`lift:${l.id}`); return v ? WIND_RATING_COLORS[v] : STATUS_COLORS.scheduled } : st ? (l) => { const s = st.lifts.get(l.id); return s ? STATUS_COLORS[s] : null } : null,
    })
    this.layer?.dispose()
    this.layer = next
    if (this.scenery?.groundLiftM) { next.group.position.y += this.scenery.groundLiftM; nudgeOnDrape(next.group) }
    h.scene.add(next.group)
    // The wind ribbons ride on the drape too.
    this.wind?.refreshHeights()
    // Snow zones follow the relief: re-drape them on the (possibly finer) terrain.
    if (this.snow) { this.snow.layer.build(geo, areaBounds(this.area), this.scenery?.groundLiftM ?? 0); this.nudge(this.snow.layer.object); this.snow.layer.update(this.snow.input) }
    h.requestRender()
    return true
  }

  get stats(): BuiltSkiLayer['stats'] | null { return this.layer?.stats ?? null }

  /** Vegetation instance counts and ground state (null before the first build). */
  get sceneryStats(): SceneryStats | null { return this.scenery?.stats ?? null }

  /** Credits for the land-cover / imagery data the scenery uses (shown in the Ski panel). */
  get sceneryAttribution(): string[] { return this.scenery?.attribution ?? [] }

  /** Aerial view of the whole area, looking north from above the south slopes. */
  async frameArea(): Promise<boolean> {
    const geo = await this.host.getGeo()
    const h = this.host.splatHost()
    const p = placePresetById('grandvalira')
    if (!h || !p || !geo.isActive()) return false
    const c = geo.sceneOfLatLon(p.lat, p.lon)
    if (!c) return false
    const y = geo.groundAtWorld(c.x, c.z) ?? c.y
    const target = new THREE.Vector3(c.x, y, c.z)
    h.setView(new THREE.Vector3(c.x, y + 6500, c.z + 9000), target)
    return true
  }

  /** Colour runs/lifts from a status snapshot (null = by difficulty again). */
  async setStatus(status: LiftStatus | null): Promise<SkiStatusMaps | null> {
    this.status = status ? statusMaps(this.area, status) : null
    await this.build()
    return this.status
  }

  /** Show the animated wind field for a grid (null removes it). */
  async setWind(grid: WindGrid | null, timeMs = Date.now()): Promise<boolean> {
    if (!grid) { this.wind?.dispose(); this.wind = null; return false }
    if (this.wind) { this.wind.setGrid(grid); this.wind.setTime(timeMs); return true }
    const h = this.host.splatHost()
    const geo = await this.host.getGeo()
    if (!h || !geo.isActive() || this.disposed) return false
    const scenery = this.scenery
    const w = new SkiWindLayer(geo, h, grid, {
      capScale: propCapScale(isLowMemoryDevice()), groundLiftM: scenery?.groundLiftM ?? 0,
      // Ride on the drawn drape (ski-ground.ts), the surface the eye sees.
      surfaceAt: scenery?.groundLiftM ? (x, z) => scenery.heightAt(x, z) : null,
    })
    w.setTime(timeMs)
    if (!w.build()) { w.dispose(); return false }
    this.nudge(w.group)
    this.wind = w
    return true
  }

  setWindTime(ms: number): void { this.wind?.setTime(ms) }

  /** Wind-exposure rating per `lift:<id>` / `run:<id>` for the wind layer's current hour. */
  windExposure(): Map<string, { rating: WindRating; gustKmh: number }> {
    const out = new Map<string, { rating: WindRating; gustKmh: number }>()
    const w = this.wind
    if (!w) return out
    const rate = (kind: 'lift' | 'run', id: string, line: LonLat[]) => {
      if (line.length < 2) return
      const step = Math.max(1, Math.floor(line.length / 12))
      const gusts: number[] = []
      for (let i = 0; i < line.length; i += step) { const s = w.sampleLonLat(line[i][0], line[i][1]); if (s) gusts.push(s.gust) }
      // The top station: the higher end of the line.
      const a = w.sampleLonLat(line[0][0], line[0][1]); const b = w.sampleLonLat(line[line.length - 1][0], line[line.length - 1][1])
      const top = a && b ? (a.elevM > b.elevM ? a : b) : a ?? b
      if (top) out.set(`${kind}:${id}`, rateExposure(kind, top.gust, gusts))
    }
    for (const l of this.area.lifts) rate('lift', l.id, l.line)
    for (const r of this.area.runs) { const line = itemLine(this.area, 'run', r.id); if (line) rate('run', r.id, line) }
    return out
  }

  /** Colour runs and lifts by wind exposure (null restores the status / difficulty colours). */
  async setExposureOverlay(ratings: Map<string, WindRating> | null): Promise<void> {
    this.exposureColors = ratings
    await this.build()
  }

  /** Drape an NDSI PNG on the terrain over its bounds. Null overlay removes it. */
  async setNdsi(overlay: NdsiOverlay | null): Promise<boolean> {
    this.ndsi?.dispose(); this.ndsi = null
    const h = this.host.splatHost()
    if (!overlay || !h) { h?.requestRender(); return false }
    const geo = await this.host.getGeo()
    if (!geo.isActive() || this.disposed) return false
    const tex = await new THREE.TextureLoader().loadAsync(overlay.imageUrl)
    tex.colorSpace = THREE.SRGBColorSpace
    const [w, s, e, n] = overlay.bounds
    const N = 96
    const pos = new Float32Array((N + 1) * (N + 1) * 3)
    const uv = new Float32Array((N + 1) * (N + 1) * 2)
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const lon = w + (e - w) * (i / N); const lat = n - (n - s) * (j / N)
      const v = geo.sceneOfLatLon(lat, lon)
      const k = j * (N + 1) + i
      const x = v?.x ?? 0; const z = v?.z ?? 0
      pos[k * 3] = x; pos[k * 3 + 1] = (geo.groundAtWorld(x, z) ?? 0) + 3; pos[k * 3 + 2] = z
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
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })
    const mesh = new THREE.Mesh(geom, mat)
    mesh.name = 'ski-ndsi'
    mesh.renderOrder = 1
    h.scene.add(mesh)
    h.requestRender()
    this.ndsi = { mesh, dispose: () => { mesh.removeFromParent(); geom.dispose(); mat.dispose(); tex.dispose() } }
    return true
  }

  /** Snow zones / avalanche bands draped on the terrain (ski-snow-layer.ts). Null removes them. */
  async setSnow(input: SnowLayerInput | null): Promise<boolean> {
    const h = this.host.splatHost()
    if (!input || !h) { this.snow?.layer.dispose(); this.snow = null; return false }
    const geo = await this.host.getGeo()
    if (!geo.isActive() || this.disposed) return false
    if (!this.snow) {
      const layer = new SkiSnowLayer(h)
      layer.build(geo, areaBounds(this.area), this.scenery?.groundLiftM ?? 0)
      this.nudge(layer.object)
      this.snow = { layer, input }
    }
    this.snow.input = input
    this.snow.layer.update(input)
    return true
  }

  /** Radar frames draped on the terrain, showing the frame at `time`. Null removes it. */
  async setRadar(frames: RadarFrame[] | null, time: Date = new Date()): Promise<SkiRadarLayer | null> {
    this.radar?.dispose(); this.radar = null
    const h = this.host.splatHost()
    if (!frames || !frames.length || !h) return null
    const geo = await this.host.getGeo()
    if (!geo.isActive() || this.disposed) return null
    const r = new SkiRadarLayer(h)
    this.radar = r
    const n = await r.load(geo, frames, areaBounds(this.area, 0.03), time, this.scenery?.groundLiftM ?? 0)
    if (this.radar !== r) return null
    this.nudge(r.object)
    return n ? r : null
  }

  /** Overlays on the ground drape take its depth nudge, or the drape hides them. */
  private nudge(o: THREE.Object3D | null): void {
    if (o && this.scenery?.groundLiftM) nudgeOnDrape(o)
  }

  /** Fly the camera along a run or lift. Resolves when it ends or is stopped. */
  async fly(kind: 'run' | 'lift', id: string, opts: { speedMps?: number; maxS?: number } = {}): Promise<boolean> {
    this.stopFlight()
    const line = itemLine(this.area, kind, id)
    const h = this.host.splatHost()
    if (!line || line.length < 2 || !h) return false
    const geo = await this.host.getGeo()
    if (!geo.isActive()) return false
    const pts = drapeLine(line, projectionOf(geo), 20, 0)
    if (pts.length < 2) return false
    // A lift is flown bottom → top; a run top → bottom (OSM ways run downhill already).
    const path = flythroughPath(pts, { heightM: kind === 'lift' ? 40 : 60, speedMps: opts.speedMps ?? 60 })
    const durationMs = Math.min(opts.maxS ?? 45, Math.max(6, path.durationS)) * 1000
    return new Promise<boolean>((resolve) => {
      const t0 = performance.now()
      const p = new THREE.Vector3(); const t = new THREE.Vector3()
      let done = false
      const finish = (ok: boolean) => { if (done) return; done = true; cancelAnimationFrame(this.flight?.raf ?? 0); this.flight = null; resolve(ok) }
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / durationMs)
        const cam = path.sample(k)
        h.setView(p.set(cam.position.x, cam.position.y, cam.position.z), t.set(cam.target.x, cam.target.y, cam.target.z))
        if (k >= 1) { finish(true); return }
        if (this.flight) this.flight.raf = requestAnimationFrame(step)
      }
      this.flight = { raf: requestAnimationFrame(step), stop: () => finish(false) }
    })
  }

  get flying(): boolean { return this.flight !== null }

  stopFlight(): void { this.flight?.stop() }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.stopFlight()
    this.wind?.dispose(); this.wind = null
    this.layer?.dispose(); this.layer = null
    this.ndsi?.dispose(); this.ndsi = null
    this.snow?.layer.dispose(); this.snow = null
    this.radar?.dispose(); this.radar = null
    this.pistes?.dispose(); this.pistes = null
    this.scenery?.dispose(); this.scenery = null
    const g = globalThis as Record<string, unknown>
    if ((g.__ifcSkiTwin as { twin?: unknown } | undefined)?.twin === this) delete g.__ifcSkiTwin
    this.host.splatHost()?.requestRender()
  }
}
