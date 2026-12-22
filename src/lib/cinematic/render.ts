// ─── Deterministic sequence rendering ─────────────────────────────────────────
// Frame i is rendered at t = i / fps — a fixed timestep, never the wall clock —
// through the viewer's shot pipeline (beginShotRender / renderShotFrame), then
// composited with cross-fades, the vignette and the title card into a sink:
// the video encoder for a recording, an on-screen canvas for a preview.

import { createVideoWriter, even, pickCodec, type ShotRenderer } from '../capture/media-codec'
import type { Bounds } from './path'
import { drawTitle, drawVignette, type Ctx2D } from './overlay'
import { frameTimes, sequencePosesAt, titleAlpha, type Sequence } from './sequence'
import { applyTracks, valueAt, type LayerRegistry } from './tracks'

export interface FrameSink {
  ctx: CanvasRenderingContext2D
  addFrame(index: number, time: number): Promise<void>
}

export interface SequenceRenderOptions {
  width: number
  height: number
  fps: number
  bounds: Bounds
  layers: LayerRegistry
  signal?: AbortSignal
  onProgress?: (fraction: number) => void
  /** Frames rendered and dropped at t=0 so streaming geometry settles. */
  warmupFrames?: number
}

/** Composite one frame at time t into ctx. Exposed for tests / previews. */
export async function renderSequenceFrame(
  viewer: ShotRenderer, seq: Sequence, o: Pick<SequenceRenderOptions, 'bounds' | 'layers'>, ctx: CanvasRenderingContext2D, t: number,
): Promise<void> {
  const { width: w, height: h } = ctx.canvas
  applyTracks(seq.tracks, o.layers, t)
  const poses = sequencePosesAt(seq, o.bounds, w / h, t)
  // Render first, then paint in the same task: the 2D canvas is never left
  // black across an await (an on-screen preview showed empty frames). Each
  // WebGL frame is read in the task it was rendered (the buffer clears).
  const a = await viewer.renderShotFrame(poses.a)
  ctx.globalAlpha = 1
  ctx.fillStyle = '#000' // theme-allow-color: letterbox of the video frame
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(a, 0, 0, w, h)
  if (poses.b && poses.alpha > 0) {
    const gl = await viewer.renderShotFrame(poses.b)
    ctx.globalAlpha = poses.alpha
    ctx.drawImage(gl, 0, 0, w, h)
    ctx.globalAlpha = 1
  }
  if (seq.vignette?.length) drawVignette(ctx as unknown as Ctx2D, valueAt(seq.vignette, t))
  if (seq.title) drawTitle(ctx as unknown as Ctx2D, seq.title.text, titleAlpha(seq.title, t), seq.title.y)
}

/** Drive the whole sequence into a sink. Always restores layers and the viewer. */
export async function runSequence(viewer: ShotRenderer, seq: Sequence, o: SequenceRenderOptions, sink: FrameSink): Promise<void> {
  const times = frameTimes(seq, o.fps)
  await viewer.beginShotRender(even(o.width), even(o.height))
  try {
    await layersReady(o.layers)
    for (let w = 0; w < (o.warmupFrames ?? 2); w++) {
      checkAbort(o.signal)
      await renderSequenceFrame(viewer, seq, o, sink.ctx, 0)
    }
    for (let i = 0; i < times.length; i++) {
      checkAbort(o.signal)
      await renderSequenceFrame(viewer, seq, o, sink.ctx, times[i])
      await sink.addFrame(i, times[i])
      o.onProgress?.((i + 1) / times.length)
    }
  } finally {
    restoreLayers(o.layers)
    await viewer.endShotRender()
  }
}

/** Render to a video file: MP4 (H.264) where the browser encodes it, else WebM (VP9). */
export async function recordSequence(viewer: ShotRenderer, seq: Sequence, o: SequenceRenderOptions): Promise<Blob> {
  const choice = await pickCodec(o.width, o.height, false)
  if (!choice) return recordWithMediaRecorder(viewer, seq, o)
  const writer = await createVideoWriter({ width: o.width, height: o.height, fps: o.fps, choice })
  try {
    await runSequence(viewer, seq, o, { ctx: writer.ctx, addFrame: (i) => writer.addFrame(i) })
  } catch (e) {
    await writer.cancel()
    throw e
  }
  return writer.finalize(null)
}

/**
 * Preview into an on-screen canvas at its own (small) size, paced to roughly
 * real time — the frames are still computed at fixed t, so they match the file.
 */
export async function previewSequence(viewer: ShotRenderer, seq: Sequence, o: SequenceRenderOptions, target: HTMLCanvasElement): Promise<void> {
  const ctx = target.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  const start = performance.now()
  await runSequence(viewer, seq, { ...o, width: target.width, height: target.height, warmupFrames: 1 }, {
    ctx,
    async addFrame(_i, t) {
      const ahead = t * 1000 - (performance.now() - start)
      if (ahead > 4) await new Promise((r) => setTimeout(r, ahead))
    },
  })
}

/**
 * Fallback where WebCodecs cannot encode (older Safari/iOS): MediaRecorder on
 * a captureStream(0), each frame pushed with requestFrame and held for its
 * real duration. Frames are still computed at fixed t; only the container
 * timing follows the wall clock, so it is best effort.
 */
async function recordWithMediaRecorder(viewer: ShotRenderer, seq: Sequence, o: SequenceRenderOptions): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') throw new Error('This browser cannot encode video')
  const canvas = document.createElement('canvas')
  canvas.width = even(o.width); canvas.height = even(o.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  const stream = canvas.captureStream(0)
  const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void }
  const mime = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 12_000_000 } : undefined)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  const stopped = new Promise<void>((r) => { rec.onstop = () => r() })
  rec.start()
  let next = performance.now()
  try {
    await runSequence(viewer, seq, o, {
      ctx,
      async addFrame() {
        track.requestFrame?.()
        next += 1000 / o.fps
        const wait = next - performance.now()
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
      },
    })
  } finally {
    rec.stop()
    await stopped
  }
  return new Blob(chunks, { type: (mime || 'video/webm').split(';')[0] })
}

/** Wait (bounded) for every layer's lazy assets before the first frame. */
export async function layersReady(layers: LayerRegistry, timeoutMs = 20_000): Promise<void> {
  const waits: Promise<void>[] = []
  for (const list of Object.values(layers)) for (const l of list ?? []) if (l.ready) waits.push(l.ready().catch(() => undefined))
  if (!waits.length) return
  let timer: ReturnType<typeof setTimeout> | undefined
  await Promise.race([Promise.all(waits), new Promise<void>((r) => { timer = setTimeout(r, timeoutMs) })])
  if (timer) clearTimeout(timer)
}

export function restoreLayers(layers: LayerRegistry): void {
  for (const list of Object.values(layers)) for (const l of list ?? []) l.restore?.()
}

function checkAbort(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
}
