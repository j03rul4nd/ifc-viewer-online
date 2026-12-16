// ─── 3D render covers: what to render, one job at a time ─────────────────────
// An IFC gets a real cover (a render of the model) and a short orbit clip made
// by a hidden embedded viewer. Each job loads a whole model into WASM memory,
// so jobs run strictly one after another and big files are never rendered.
// Pure: the job runner is injected (render-frame.ts in the browser, a fake in
// tests).

import type { CdeFile } from './model'

/** Above this a file keeps its facts cover: loading it just for a thumbnail costs too much. */
export const RENDER_MAX_BYTES = 150 * 1024 * 1024
/** A clip bigger than this is dropped (the cover image stays). */
export const CLIP_MAX_BYTES = 1.5 * 1024 * 1024
/** A job that has not answered by then is abandoned. */
export const RENDER_TIMEOUT_MS = 60_000
/** Devices with this much memory or less (GB, navigator.deviceMemory) get a cover but no clip. */
export const LOW_MEMORY_GB = 4

export interface ClipOptions { seconds: number; size: number; fps: number }
export const CLIP: ClipOptions = { seconds: 4, size: 480, fps: 24 }

export type RenderPlan = 'none' | 'cover' | 'clip'

/** What a file gets: nothing (not a model, or too big), a still cover, or a cover and a clip. */
export function renderPlan(f: Pick<CdeFile, 'type' | 'name' | 'size'>, deviceMemory?: number): RenderPlan {
  if (f.type !== 'ifc' || !/\.(ifc|frag)$/i.test(f.name)) return 'none'
  if (!(f.size > 0) || f.size > RENDER_MAX_BYTES) return 'none'
  if (deviceMemory !== undefined && deviceMemory <= LOW_MEMORY_GB) return 'cover'
  return 'clip'
}

/** Keeps the clip only when it is small enough to cache. */
export function keepClip(clip: Blob | undefined | null): Blob | undefined {
  return clip && clip.size > 0 && clip.size <= CLIP_MAX_BYTES ? clip : undefined
}

export interface RenderResult { image: Blob; clip?: Blob }
export type RenderRunner = (id: string, plan: Exclude<RenderPlan, 'none'>) => Promise<RenderResult | null>

export interface RenderQueue {
  /** Adds a job; a file already queued or running shares that job's promise. */
  enqueue(id: string, plan: Exclude<RenderPlan, 'none'>): Promise<RenderResult | null>
  /** True while the file is queued or rendering. */
  pending(id: string): boolean
  /** Called with the file id whenever a job starts or ends. */
  subscribe(fn: (id: string) => void): () => void
}

/**
 * True when an RGBA frame is blank (one flat colour, e.g. the black frame a
 * background tab renders): too few distinct colours or almost no luminance
 * variance across the sampled pixels.
 */
export function isBlankPixels(rgba: ArrayLike<number>, step = 4): boolean {
  const n = Math.floor(rgba.length / 4)
  if (n === 0) return true
  const colours = new Set<number>()
  let sum = 0, sum2 = 0, k = 0
  for (let i = 0; i < n; i += step) {
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2]
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    sum += y; sum2 += y * y; k++
    colours.add(((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3))
  }
  const mean = sum / k, variance = sum2 / k - mean * mean
  return colours.size < 8 || variance < 4
}

/**
 * A serial queue: one job at a time, a failure or timeout resolves null and the
 * next one starts. `gate` is awaited before each job starts (the browser queue
 * waits for a visible tab: a hidden one renders black frames).
 */
export function createRenderQueue(run: RenderRunner, timeoutMs = RENDER_TIMEOUT_MS, gate: () => Promise<void> = () => Promise.resolve()): RenderQueue {
  const jobs = new Map<string, Promise<RenderResult | null>>()
  const subs = new Set<(id: string) => void>()
  let tail: Promise<unknown> = Promise.resolve()
  const notify = (id: string) => subs.forEach((s) => { try { s(id) } catch { /* a listener's problem */ } })
  return {
    enqueue(id, plan) {
      const known = jobs.get(id)
      if (known) return known
      const job = tail.then(async () => {
        await gate()
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          return await Promise.race([
            run(id, plan),
            new Promise<null>((res) => { timer = setTimeout(() => res(null), timeoutMs) }),
          ])
        } catch { return null } finally {
          if (timer) clearTimeout(timer)
          jobs.delete(id)
          notify(id)
        }
      })
      tail = job
      jobs.set(id, job)
      notify(id)
      return job
    },
    pending: (id) => jobs.has(id),
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn) } },
  }
}
