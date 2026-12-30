// ─── cover.worker.ts ──────────────────────────────────────────────────────────
// The set of the covers, with a canvas of its own: the page does not stop while
// it draws, and it draws the same with the tab hidden. It keeps the last models
// it was given, so an element, an issue and the whole of one file are one reading.

import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeVideo } from 'mediabunny'
import { frames, type Clip } from '../lib/covers/motion'
import { bytesOf, type Model } from '../lib/covers/read'
import { shoot, type Job, type Shot } from '../lib/covers/shoot'
import { forget } from '../lib/covers/stage'
import { Studio } from '../lib/covers/studio'

export type CoverIn = { type: 'model'; id: string; key: string; /** The one that reads it puts it here. */ port: MessagePort; /** Bytes of models kept at the most. */ keep: number } | { type: 'has'; id: string; keys: string[] } | { type: 'shoot'; job: Job; maxClip: number } | { type: 'stop'; id: string }
export type CoverOut = { type: 'took'; id: string } | { type: 'has'; id: string; keys: string[] } | { type: 'done'; id: string; shot: Shot | null; gpu: string } | { type: 'failed'; id: string; message: string }

const models = new Map<string, Model>(), stopped = new Set<string>()
/** The files of the picture that is being made: they stay, whatever they weigh. */
let wanted = new Set<string>()
let studio: Studio | null = null, gpu = ''
const post = (m: CoverOut): void => (self as unknown as Worker).postMessage(m)
const breathe = (): Promise<void> => new Promise((r) => setTimeout(r))

function open(): Studio {
  if (studio) return studio
  const s = new Studio(new OffscreenCanvas(16, 16)), gl = s.gl.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info')
  gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  return (studio = s)
}
const photo = (s: Studio): Promise<Blob> => (s.canvas as OffscreenCanvas).convertToBlob({ type: 'image/webp', quality: 0.86 })

/** The clip, frame by frame and not in real time. Too heavy, it is made again with less; still too heavy, there is none. */
async function record(s: Studio, c: Clip, draw: (t: number) => void, max: number, id: string): Promise<Blob | undefined> {
  const size = { width: c.width, height: c.height }, n = frames(c)
  const codec = (await canEncodeVideo('avc', size)) ? 'avc' as const : (await canEncodeVideo('vp9', size)) ? 'vp9' as const : null
  if (!codec) return undefined
  for (const share of [0.8, 0.45]) {
    const output = new Output({ format: codec === 'avc' ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: new BufferTarget() })
    const video = new CanvasSource(s.canvas as OffscreenCanvas, { codec, bitrate: Math.round((max * 8 * share) / c.seconds), keyFrameInterval: c.seconds, latencyMode: 'quality' })
    output.addVideoTrack(video, { frameRate: c.fps }); await output.start()
    for (let i = 0; i < n; i++) {
      draw(i / n); await video.add(i / c.fps, 1 / c.fps)
      if (i % 4 === 3) { await breathe(); if (stopped.has(id)) { await output.cancel(); return undefined } }
    }
    await output.finalize()
    const b = (output.target as BufferTarget).buffer
    if (b && b.byteLength <= max) return new Blob([b], { type: codec === 'avc' ? 'video/mp4' : 'video/webm' })
  }
  return undefined
}

function keep(key: string, model: Model, most: number): void {
  models.delete(key); models.set(key, model)
  let all = [...models.values()].reduce((n, x) => n + bytesOf(x), 0)
  for (const [k, x] of models) { if (all <= most) break; if (k === key || wanted.has(k)) continue; models.delete(k); all -= bytesOf(x); forget() }
}

/** The next element of the same file finds it on the card; with nobody asking for a moment, the card gets it back. */
const REST_MS = 6000
let resting: ReturnType<typeof setTimeout> | undefined
let line: Promise<unknown> = Promise.resolve()
self.onmessage = (e: MessageEvent<CoverIn>): void => {
  const m = e.data
  if (m.type === 'stop') { stopped.add(m.id); return }
  // Its reading may take minutes, or be left half way: it does not keep the line waiting.
  if (m.type === 'model') { m.port.onmessage = (x: MessageEvent<Model>) => { m.port.close(); keep(m.key, x.data, m.keep); post({ type: 'took', id: m.id }) }; return }
  line = line.then(async () => {
    if (m.type === 'has') { wanted = new Set(m.keys); post({ type: 'has', id: m.id, keys: m.keys.filter((k) => { const x = models.get(k); if (x) { models.delete(k); models.set(k, x) } return !!x }) }) }
    else if (m.type === 'shoot') {
      // Not in the middle of a picture: what is on the card is being drawn.
      clearTimeout(resting); const { job } = m
      try {
        const shot = stopped.has(job.id) ? null : await shoot(job, { studio: open(), model: (k) => models.get(k), photo, record: (s, c, draw) => record(s, c, draw, m.maxClip, job.id), stopped: () => stopped.has(job.id), breathe })
        // The card was taken away: what was drawn is nothing, and it would be said that there is nothing to see.
        if (studio?.gl.getContext().isContextLost()) throw new Error('context lost')
        post({ type: 'done', id: job.id, shot, gpu })
      } catch (err) { post({ type: 'failed', id: job.id, message: String((err as Error)?.message ?? err) }); if (studio?.gl.getContext().isContextLost()) studio = null }
      finally { clearTimeout(resting); resting = setTimeout(() => studio?.clear(), REST_MS); stopped.delete(job.id) }
    }
  })
}
