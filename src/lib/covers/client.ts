// ─── The page's side of the set ───────────────────────────────────────────────
// Two workers: one reads a file and is closed, the other keeps the canvas and is
// closed when nobody asks for anything in a while. They talk to each other
// through a port: the page never holds the triangles.

import type { CoverReadIn, CoverReadOut } from '../../workers/cover-read.worker'
import type { CoverIn, CoverOut } from '../../workers/cover.worker'
import { refill } from './refill'
import type { Job, Shot } from './shoot'

/** With nothing to do for this long, the graphics card gets its memory back. */
const IDLE_MS = 45_000
/** No answer for this long: a big file on a slow machine says nothing for minutes, a dead one never. A small one does not keep the others waiting as much. */
const silence = (bytes: number): number => 45_000 + Math.min(195_000, (bytes / 1e6) * 1500)
/** Of a drawing. A clip is a hundred of them. */
const DRAWN_MS = 60_000, CLIP_MS = 180_000
/** All the models of one picture. More than this and the machine of anybody would feel it. */
const MOST = 900e6
export class TooHeavy extends Error { constructor() { super('too heavy'); this.name = 'TooHeavy' } }
/** Its own reading says that it cannot: a second time would say the same. */
export class Unreadable extends Error { constructor(why: string) { super(why); this.name = 'Unreadable' } }
export const aborted = (): DOMException => new DOMException('aborted', 'AbortError')

/** Everything it needs is there. Without it there are only photos of the hidden viewer. */
export const canShoot = (): boolean => typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof OffscreenCanvas.prototype.convertToBlob === 'function'

/** The bytes of what was put in the port. */
export function readForCover(i: CoverReadIn, o: { signal?: AbortSignal; onProgress?: (f: number) => void } = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    if (o.signal?.aborted) { reject(aborted()); return }
    const w = new Worker(new URL('../../workers/cover-read.worker.ts', import.meta.url), { type: 'module', name: 'cover-read' })
    let timer: ReturnType<typeof setTimeout>
    const end = (f: () => void): void => { clearTimeout(timer); o.signal?.removeEventListener('abort', stop); w.terminate(); f() }
    const stop = (): void => end(() => reject(aborted())), wait = (): void => { clearTimeout(timer); timer = setTimeout(() => end(() => reject(new Error('no answer'))), silence(i.blob.size)) }
    o.signal?.addEventListener('abort', stop, { once: true })
    w.onmessage = (e: MessageEvent<CoverReadOut>) => { const m = e.data; wait(); if (m.type === 'sent') end(() => resolve(m.bytes)); else if (m.type === 'error') end(() => reject(m.message === 'too heavy' ? new TooHeavy() : new Unreadable(m.message))); else o.onProgress?.(m.f) }
    w.onerror = (e) => { e.preventDefault(); end(() => reject(new Error(e.message || 'worker'))) }
    wait(); w.postMessage(i, [i.port])
  })
}

/** The files of a picture: each one is asked for only if the set does not have it. */
export interface Source { key: string; blob: () => Promise<Blob | null>; only?: string[]; maxVertices?: number }
export interface Asked { job: Omit<Job, 'id'>; sources: Source[]; /** Bytes of the clip at the most. */ maxClip?: number; signal?: AbortSignal; /** Bytes of models kept for the next picture. */ keep?: number }

class SetRoom {
  private w: Worker | null = null
  private idle: ReturnType<typeof setTimeout> | undefined
  private n = 0
  private readonly waiting = new Map<string, { got: (m: CoverOut) => void; fail: (e: Error) => void }>()
  gpu = ''

  private worker(): Worker {
    clearTimeout(this.idle)
    if (this.w) return this.w
    const w = new Worker(new URL('../../workers/cover.worker.ts', import.meta.url), { type: 'module', name: 'cover' })
    w.onmessage = (e: MessageEvent<CoverOut>) => { const m = e.data; if (m.type === 'done') this.gpu = m.gpu; this.waiting.get(m.id)?.got(m) }
    w.onerror = (e) => { e.preventDefault(); this.close(new Error(e.message || 'worker')) }
    return (this.w = w)
  }
  close(why = new Error('closed')): void { clearTimeout(this.idle); this.w?.terminate(); this.w = null; for (const x of [...this.waiting.values()]) x.fail(why); this.waiting.clear() }
  private rest(): void { clearTimeout(this.idle); this.idle = setTimeout(() => this.close(), IDLE_MS) }
  private ask(id: string, m: CoverIn, move: Transferable[] = [], most = CLIP_MS): Promise<CoverOut> {
    return new Promise((resolve, reject) => {
      // A model is as long as its reading, that has a watch of its own.
      const timer = m.type === 'model' ? undefined : setTimeout(() => this.close(new Error('no answer')), most), end = (): void => { clearTimeout(timer); this.waiting.delete(id) }
      this.waiting.set(id, { got: (x) => { end(); resolve(x) }, fail: (e) => { end(); reject(e) } })
      this.worker().postMessage(m, move)
    })
  }

  async take(o: Asked): Promise<Shot | null> {
    const shot = await this.draw(o)
    // The piece that was asked for is one of the small ones that a heavy file goes without: it is read alone, and drawn with the rest.
    const more = shot?.missing && refill(o.job, o.sources, shot.missing)
    return more ? this.draw({ ...o, ...more }) : shot
  }

  private async draw({ job, sources, maxClip = 700_000, signal, keep = 160e6 }: Asked): Promise<Shot | null> {
    const id = `c${++this.n}`, stop = (): void => { this.w?.postMessage({ type: 'stop', id } satisfies CoverIn) }
    if (signal?.aborted) throw aborted()
    try {
      const has = await this.ask(id, { type: 'has', id, keys: sources.map((s) => s.key) }), there = new Set(has.type === 'has' ? has.keys : [])
      let all = 0
      for (const s of sources) {
        if (there.has(s.key)) continue
        const blob = await s.blob()
        if (!blob) return null
        const { port1, port2 } = new MessageChannel(), it = `${id}:${s.key}`, took = this.ask(it, { type: 'model', id: it, key: s.key, port: port1, keep: Math.max(keep, 1) }, [port1])
        took.catch(() => undefined)
        try { all += await readForCover({ blob, port: port2, most: MOST - all, ...(s.only ? { only: s.only } : {}), ...(s.maxVertices ? { maxVertices: s.maxVertices } : {}) }, { signal }) } catch (e) { this.waiting.get(it)?.fail(e as Error); throw e }
        // It was read and sent: if the set does not have it soon, the set is not there.
        const late = setTimeout(() => this.close(new Error('no answer')), DRAWN_MS); try { await took } finally { clearTimeout(late) }
      }
      if (signal?.aborted) throw aborted()
      signal?.addEventListener('abort', stop, { once: true })
      const r = await this.ask(id, { type: 'shoot', job: { ...job, id }, maxClip }, [], job.clip ? CLIP_MS : DRAWN_MS)
      if (signal?.aborted) throw aborted()
      if (r.type === 'failed') throw new Error(r.message)
      return r.type === 'done' ? r.shot : null
    } finally { signal?.removeEventListener('abort', stop); this.rest() }
  }
}
export const setRoom = new SetRoom()
