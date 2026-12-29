// ─── To take it away: the sequence as a video, or one day as a picture ────────
// Drawn again at its own size, with the day, who says it and how far it is written
// on every frame: it is seen far from here, by somebody who has nothing else.

import type { ViewerAPI } from '../viewer'
import { createVideoWriter, even, pickCodec } from '../capture/media-codec'
import { change, posed } from './scene'
import { holdSecond } from './second'

export interface Words { /** The day of the bar. */ day: number; title: string; /** How much of it, and who says so: "by the plan". */ sub: string }
export interface Look { paper: string; ink: string; dim: string; rule: string; accent: string }
export interface Film {
  /** One: a picture. Several: a video, in this order. */
  frames: Words[]; project: string; look: Look
  /** How long all of it lasts, without the wait on the last day. */
  seconds: number
}
export interface Filmed { blob: Blob; ext: 'mp4' | 'webm' | 'png' }

export const FPS = 30, WAIT = 2
/** Which of the days is seen in each frame of the video: all of them, equally long, and a wait at the end. Pure. */
export function whichDays(days: number, seconds: number): number[] {
  const n = Math.max(days, Math.round(seconds * FPS)), out = Array.from({ length: n }, (_, i) => Math.min(days - 1, Math.floor((i * days) / n)))
  for (let i = 0; i < WAIT * FPS; i++) out.push(days - 1)
  return out
}

let stop: AbortController | null = null
export const stopFilm = (): void => stop?.abort()

/** Wide, or tall when that is how it is being looked at. */
const sizeOf = (aspect: number): [number, number] => (aspect >= 1 ? [1920, 1080] : [1080, 1350])
export async function film(v: ViewerAPI, f: Film, say: (share: number) => void): Promise<Filmed> {
  const cam = v.getCameraViewpoint(); if (!cam || !f.frames.length) throw new Error('Nothing to draw')
  stop?.abort(); const mine = stop = new AbortController(), one = f.frames.length === 1
  const [width, height] = sizeOf(cam.aspect).map(even), foot = Math.round(Math.min(width, height) * 0.16), top = height - foot
  const choice = one ? null : await pickCodec(width, height, false); if (!one && !choice) throw new Error('no-video')
  const writer = choice && await createVideoWriter({ width, height, fps: FPS, choice }), canvas = writer?.canvas ?? Object.assign(document.createElement('canvas'), { width, height }), c = writer?.ctx ?? canvas.getContext('2d')
  if (!c) throw new Error('no-canvas')
  const was = f.frames[0], pose = posed(cam, width / top), first = f.frames[0].day, last = f.frames[f.frames.length - 1].day
  const paint = async (w: Words): Promise<void> => {
    change(v, { day: w.day })
    const gl = await v.renderShotFrame(pose)
    c.fillStyle = f.look.paper; c.fillRect(0, 0, width, height); c.drawImage(gl, 0, 0, width, top)
    write(c, f, w, { width, height, foot, top, share: one ? null : (w.day - first + 1) / (last - first + 1) })
  }
  await document.fonts?.ready
  holdSecond(true); await v.beginShotRender(width, top)
  try {
    if (!writer) {
      // The first one of a new size only prepares it.
      await v.renderShotFrame(pose); await paint(was)
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png')); if (!blob) throw new Error('no-picture')
      return { blob, ext: 'png' }
    }
    await v.renderShotFrame(pose)
    const l = whichDays(f.frames.length, f.seconds); let seen = -1
    for (let i = 0; i < l.length; i++) {
      if (mine.signal.aborted) throw new DOMException('Stopped', 'AbortError')
      if (l[i] !== seen) { seen = l[i]; await paint(f.frames[seen]) }
      await writer.addFrame(i)
      if (i % 10 === 0) say(i / l.length)
    }
  } catch (e) { await writer?.cancel(); throw e } finally { await v.endShotRender(); holdSecond(false); if (stop === mine) stop = null }
  return { blob: await writer.finalize(null), ext: writer.choice.container }
}

const FONT = '"Geist Variable", Geist, system-ui, sans-serif'
interface At { width: number; height: number; foot: number; top: number; share: number | null }
function write(c: CanvasRenderingContext2D, f: Film, w: Words, a: At): void {
  const u = a.foot / 100, x = u * 28, line = (text: string, size: number, weight: number, ink: string, y: number, right = false): void => {
    c.fillStyle = ink; c.font = `${weight} ${Math.round(size * u)}px ${FONT}`; c.textAlign = right ? 'right' : 'left'; c.textBaseline = 'alphabetic'
    c.fillText(text, right ? a.width - x : x, a.top + y * u, a.width - 2 * x)
  }
  c.fillStyle = f.look.rule; c.fillRect(0, a.top, a.width, Math.max(1, u))
  if (a.share !== null) { c.fillStyle = f.look.accent; c.fillRect(0, a.top - u, a.width * a.share, u * 4) }
  line(w.title, 32, 600, f.look.ink, 46); line(w.sub, 17, 400, f.look.dim, 74)
  // On a narrow one the name of the project would fall on the day.
  if (a.width > a.height) line(f.project, 17, 500, f.look.dim, 44, true)
}
