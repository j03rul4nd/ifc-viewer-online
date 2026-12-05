// ─── ski-radar ────────────────────────────────────────────────────────────────
// Precipitation radar over the Grandvalira twin: the frames of the last ~2 h
// (10-minute steps) draped on the terrain as a semi-transparent overlay, with a
// loop animation. Off by default.
//
// Sources: our server's proxy (paid path, any licensed mosaic) or RainViewer's
// public frames on our own demo scene only (free for personal/educational use,
// attribution required). The pure parsers are tested; SkiRadarLayer glues the
// frames to the viewer.

import * as THREE from 'three'
import type { GeoSystemAPI } from '../geo/geo-system'
import { buildDrapeMesh, type DrapeBounds } from './ski-snow-layer'

export const RAINVIEWER_URL = 'https://api.rainviewer.com/public/weather-maps.json'
export const RAINVIEWER_ATTRIBUTION = 'Radar: RainViewer (demo only)'
/** RainViewer's public tiles stop at this zoom. */
export const RAINVIEWER_ZOOM = 7
/** Frames older than this are dropped. */
export const RADAR_WINDOW_MS = 2 * 3600_000

export interface RadarFrame {
  time: Date
  /** 'tile': `{z}/{x}/{y}` template; 'image': one georeferenced PNG. */
  kind: 'tile' | 'image'
  url: string
  bounds?: DrapeBounds
}

export interface RadarFrames {
  frames: RadarFrame[]
  attribution: string
}

/** RainViewer weather-maps.json → past frames of the last 2 h, oldest first. */
export function parseRainViewer(json: unknown, now = Date.now()): RadarFrames {
  const o = (json ?? {}) as { host?: unknown; radar?: { past?: unknown } }
  const host = typeof o.host === 'string' ? o.host : 'https://tilecache.rainviewer.com'
  const past = Array.isArray(o.radar?.past) ? o.radar.past : []
  const frames: RadarFrame[] = []
  for (const p of past) {
    const x = p as { time?: unknown; path?: unknown }
    const t = Number(x.time)
    if (!Number.isFinite(t) || typeof x.path !== 'string') continue
    const time = new Date(t * 1000)
    if (now - time.getTime() > RADAR_WINDOW_MS) continue
    frames.push({ time, kind: 'tile', url: `${host}${x.path}/256/{z}/{x}/{y}/2/1_1.png` })
  }
  frames.sort((a, b) => a.time.getTime() - b.time.getTime())
  return { frames, attribution: RAINVIEWER_ATTRIBUTION }
}

function asBounds(b: unknown): DrapeBounds | undefined {
  if (!Array.isArray(b) || b.length !== 4) return undefined
  const n = b.map(Number)
  return n.every(Number.isFinite) && n[2] > n[0] && n[3] > n[1] ? (n as DrapeBounds) : undefined
}

/** Our server's `/ski/wx/radar/frames`: `{frames:[{t, bounds?}], bounds?, attribution?}`. */
export function parseServerFrames(json: unknown, framePrefix: string): RadarFrames {
  const o = (json ?? {}) as { frames?: unknown; bounds?: unknown; attribution?: unknown }
  const shared = asBounds(o.bounds)
  const frames: RadarFrame[] = []
  for (const f of Array.isArray(o.frames) ? o.frames : []) {
    const x = (typeof f === 'object' && f ? f : { t: f }) as { t?: unknown; bounds?: unknown }
    const t = x.t
    const time = typeof t === 'number' ? new Date(t < 1e12 ? t * 1000 : t) : new Date(String(t))
    const bounds = asBounds(x.bounds) ?? shared
    if (Number.isNaN(time.getTime()) || !bounds) continue
    frames.push({ time, kind: 'image', url: `${framePrefix}${encodeURIComponent(String(t))}.png`, bounds })
  }
  frames.sort((a, b) => a.time.getTime() - b.time.getTime())
  return { frames, attribution: typeof o.attribution === 'string' ? o.attribution : 'Radar: licensed mosaic via our server' }
}

/** The frame at or just before `time` (the oldest when all are later); null when none. */
export function frameIndexAt(frames: RadarFrame[], time: Date): number {
  if (!frames.length) return -1
  let k = 0
  for (let i = 0; i < frames.length; i++) if (frames[i].time.getTime() <= time.getTime()) k = i
  return k
}

/** The frame nearest to `time` (either side); -1 when none. */
export function nearestFrameIndex(frames: RadarFrame[], time: Date): number {
  let k = -1; let best = Infinity
  frames.forEach((f, i) => { const d = Math.abs(f.time.getTime() - time.getTime()); if (d < best) { best = d; k = i } })
  return k
}

/** A frame further than this from the timeline time is flagged as "nearest available". */
export const RADAR_STALE_MS = 30 * 60_000

/**
 * What the radar shows for a timeline time: hidden on forecast hours (radar is
 * observation only), else the nearest frame and how far it is from the time.
 */
export function radarForTime(frames: RadarFrame[], timeMs: number, phase: 'now' | 'past' | 'forecast'):
  { hidden: 'forecast' | 'none' } | { index: number; gapMs: number; stale: boolean } {
  if (phase === 'forecast') return { hidden: 'forecast' }
  const index = nearestFrameIndex(frames, new Date(timeMs))
  if (index < 0) return { hidden: 'none' }
  const gapMs = Math.abs(frames[index].time.getTime() - timeMs)
  return { index, gapMs, stale: gapMs > RADAR_STALE_MS }
}

/** Slippy tile (x, y, fractional) of a lon/lat at zoom z. */
export function lonLatToTile(lon: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z
  const r = (lat * Math.PI) / 180
  return { x: ((lon + 180) / 360) * n, y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n }
}

/** Integer tiles covering the bounds. */
export function tilesFor(b: DrapeBounds, z: number): Array<{ x: number; y: number }> {
  const a = lonLatToTile(b[0], b[3], z); const c = lonLatToTile(b[2], b[1], z)
  const out: Array<{ x: number; y: number }> = []
  for (let x = Math.floor(a.x); x <= Math.floor(c.x); x++) for (let y = Math.floor(a.y); y <= Math.floor(c.y); y++) out.push({ x, y })
  return out
}

// ── Runtime ───────────────────────────────────────────────────────────────────

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => res(img)
    img.onerror = () => rej(new Error(`radar: could not load ${url}`))
    img.src = url
  })
}

/** One frame as a canvas covering exactly `bounds` (tiles cropped, mercator rows). */
async function frameCanvas(f: RadarFrame, bounds: DrapeBounds): Promise<HTMLCanvasElement> {
  const cv = await frameImage(f, bounds)
  // A faint frame marks the radar's coverage, so a dry sky still reads as "radar on".
  const ctx = cv.getContext('2d')!
  ctx.strokeStyle = 'rgba(40, 120, 220, 0.55)'; ctx.lineWidth = 2 // theme-allow-color (data scale)
  ctx.strokeRect(1, 1, cv.width - 2, cv.height - 2)
  return cv
}

async function frameImage(f: RadarFrame, bounds: DrapeBounds): Promise<HTMLCanvasElement> {
  const W = 256; const H = 256
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const ctx = cv.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  if (f.kind === 'image' && f.bounds) {
    const img = await loadImage(f.url)
    const [w, s, e, n] = f.bounds
    const sx = ((bounds[0] - w) / (e - w)) * img.width; const sw = ((bounds[2] - bounds[0]) / (e - w)) * img.width
    const sy = ((n - bounds[3]) / (n - s)) * img.height; const sh = ((bounds[3] - bounds[1]) / (n - s)) * img.height
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H)
    return cv
  }
  const z = RAINVIEWER_ZOOM
  const tl = lonLatToTile(bounds[0], bounds[3], z); const br = lonLatToTile(bounds[2], bounds[1], z)
  const sx = W / (br.x - tl.x); const sy = H / (br.y - tl.y)
  await Promise.all(tilesFor(bounds, z).map(async (t) => {
    const img = await loadImage(f.url.replace('{z}', String(z)).replace('{x}', String(t.x)).replace('{y}', String(t.y)))
    ctx.drawImage(img, (t.x - tl.x) * sx, (t.y - tl.y) * sy, sx, sy)
  }))
  return cv
}

export interface SkiRadarHost {
  scene: THREE.Scene
  requestRender(): void
}

/** The draped radar overlay. Textures for every frame stay small (256²). */
export class SkiRadarLayer {
  private mesh: THREE.Mesh | null = null
  private mat: THREE.MeshBasicMaterial | null = null
  private textures: Array<THREE.CanvasTexture | null> = []
  private frames: RadarFrame[] = []
  private timer: ReturnType<typeof setInterval> | null = null
  private index = -1
  private disposed = false
  onFrame: ((f: RadarFrame, i: number) => void) | null = null

  constructor(private readonly host: SkiRadarHost) {}

  /** Load the frames over `bounds` and show the one at `time`. Frames that fail are skipped. */
  async load(geo: GeoSystemAPI, frames: RadarFrame[], bounds: DrapeBounds, time: Date, liftM = 0): Promise<number> {
    this.clear()
    const canvases = await Promise.all(frames.map((f) => frameCanvas(f, bounds).catch(() => null)))
    if (this.disposed) return 0
    this.frames = []; this.textures = []
    canvases.forEach((cv, i) => {
      if (!cv) return
      const tex = new THREE.CanvasTexture(cv)
      tex.colorSpace = THREE.SRGBColorSpace
      this.frames.push(frames[i]); this.textures.push(tex)
    })
    if (!this.frames.length) return 0
    this.mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })
    this.mesh = buildDrapeMesh(geo, bounds, this.mat, { segments: 128, liftM: liftM + 16 })
    this.mesh.name = 'ski-radar'
    this.mesh.renderOrder = 3
    this.host.scene.add(this.mesh)
    this.setTime(time)
    return this.frames.length
  }

  get object(): THREE.Mesh | null { return this.mesh }
  get frameCount(): number { return this.frames.length }
  get currentFrame(): RadarFrame | null { return this.frames[this.index] ?? null }
  /** True while looping, also while the tab is hidden (the loop resumes when it shows). */
  get playing(): boolean { return this.loopMs !== null }

  private show(i: number): void {
    if (!this.mat || !this.textures[i]) return
    this.index = i
    this.mat.map = this.textures[i]
    this.mat.needsUpdate = true
    this.host.requestRender()
    this.onFrame?.(this.frames[i], i)
  }

  /** Show the frame nearest to `time`. */
  setTime(time: Date): void {
    this.pause()
    const i = nearestFrameIndex(this.frames, time)
    if (i >= 0) this.show(i)
  }

  /** Step of the running loop (null = paused). */
  private loopMs: number | null = null
  private readonly onVis = () => { if (document.hidden) this.stopTimer(); else this.startTimer() }

  /** Loop through the last 2 h, one frame every `stepMs`; no timer runs while the tab is hidden. */
  play(stepMs = 600): void {
    this.pause()
    if (this.frames.length < 2 || this.disposed) return
    this.loopMs = stepMs
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVis)
    this.startTimer()
  }

  pause(): void {
    this.loopMs = null
    this.stopTimer()
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVis)
  }

  private startTimer(): void {
    if (this.timer || this.loopMs === null || (typeof document !== 'undefined' && document.hidden)) return
    this.timer = setInterval(() => this.show((this.index + 1) % this.frames.length), this.loopMs)
  }

  private stopTimer(): void { if (this.timer) clearInterval(this.timer); this.timer = null }

  private clear(): void {
    this.pause()
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose() }
    this.mat?.dispose()
    for (const t of this.textures) t?.dispose()
    this.mesh = null; this.mat = null; this.textures = []; this.frames = []; this.index = -1
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.clear()
    this.host.requestRender()
  }
}
