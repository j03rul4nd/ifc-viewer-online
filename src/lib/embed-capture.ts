// `ifcviewer:capture` (workspace covers, D-930): frame the model, take a still
// and, when asked, record the canvas while the camera makes one turn around the
// model. The camera is put back where it was. Runs only when a host sends the
// command, so a visitor's viewer is never touched.

import type { ViewerAPI } from './viewer'
import type { Vec3Like } from '../types'

export interface CaptureRequest { cover: boolean; clip: false | { seconds: number; size: number; fps: number } }
export interface CaptureResult { cover?: Blob; clip?: Blob }

type CaptureApi = Pick<ViewerAPI, 'frameActiveModel' | 'getCameraViewpoint' | 'setCameraLookAt' | 'takeSnapshot' | 'getCanvas'>

/** The camera position after turning `angle` radians around the vertical (Y) axis through `target`. */
export function orbitPosition(start: Vec3Like, target: Vec3Like, angle: number): Vec3Like {
  const dx = start.x - target.x, dz = start.z - target.z
  const c = Math.cos(angle), s = Math.sin(angle)
  return { x: target.x + dx * c - dz * s, y: start.y, z: target.z + dx * s + dz * c }
}

/** Parses the command's options; anything odd falls back to a still only. */
export function parseCaptureRequest(msg: Record<string, unknown>): CaptureRequest {
  const c = msg.clip as Record<string, unknown> | undefined
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d)
  return {
    cover: msg.cover !== false,
    clip: c && typeof c === 'object' ? { seconds: num(c.seconds, 1, 10, 4), size: num(c.size, 160, 960, 480), fps: num(c.fps, 8, 30, 24) } : false,
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise<number>((r) => requestAnimationFrame(r))

async function stillFrom(dataUrl: string, width = 640): Promise<Blob | undefined> {
  if (!dataUrl) return undefined
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const k = Math.min(1, width / Math.max(1, img.naturalWidth))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k))
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((r) => c.toBlob((b) => r(b ?? undefined), 'image/webp', 0.82))
}

function clipType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  for (const t of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported(t)) return t
  return null
}

async function recordOrbit(api: CaptureApi, start: Vec3Like, target: Vec3Like, opts: { seconds: number; fps: number }): Promise<Blob | undefined> {
  const canvas = api.getCanvas()
  const type = clipType()
  if (!canvas || !type || typeof canvas.captureStream !== 'function') return undefined
  const stream = canvas.captureStream(opts.fps)
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 600_000 })
  const parts: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
  const stopped = new Promise<void>((r) => { rec.onstop = () => r() })
  rec.start()
  const t0 = performance.now(), total = opts.seconds * 1000
  for (;;) {
    const now = await frame()
    const t = Math.min(1, (now - t0) / total)
    api.setCameraLookAt(orbitPosition(start, target, t * Math.PI * 2), target, false)
    if (t >= 1) break
  }
  rec.stop()
  await stopped
  stream.getTracks().forEach((tr) => tr.stop())
  return parts.length ? new Blob(parts, { type: 'video/webm' }) : undefined
}

export async function captureModel(api: CaptureApi, req: CaptureRequest): Promise<CaptureResult> {
  const before = api.getCameraViewpoint()
  try {
    api.frameActiveModel()
    await wait(900)
    const vp = api.getCameraViewpoint()
    const out: CaptureResult = {}
    if (req.cover) out.cover = await stillFrom(api.takeSnapshot(1, { annotations: false }))
    if (req.clip && vp) {
      try { out.clip = await recordOrbit(api, vp.position, vp.target, req.clip) } catch { /* no clip, the still stays */ }
    }
    return out
  } finally {
    if (before) api.setCameraLookAt(before.position, before.target, false)
  }
}
