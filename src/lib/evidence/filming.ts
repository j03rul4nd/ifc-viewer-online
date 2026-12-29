// ─── Taking the pictures out of a video ──────────────────────────────────────
// It does not live in a page: going to another one does not stop it. The walk is
// there from the first pictures on, with both its ends, and it fills up. Closed
// in the middle, what is there stays; the same video dropped again goes on.

import { useSyncExternalStore } from 'react'
import { later } from './facts'
import type { Video } from './frames'
import { begun, type Route, type Walked } from './route'
import { tellRows } from './rows'
import { missingOf, shotName, sizeFor, stamped, stepOf, wantedOf } from './video'

export interface Filming { name: string; walk: string; done: number; total: number; bytes: number; state: 'going' | 'stopped' | 'done' | 'no-room' | 'failed' }
const now = new Map<string, Filming>(), stops = new Map<string, { now: boolean }>(), subs = new Set<() => void>()
function ask(e: BeforeUnloadEvent): void { e.preventDefault() }
const put = (projectId: string, x: Filming | null): void => {
  if (x) now.set(projectId, x); else now.delete(projectId)
  if (typeof addEventListener !== 'undefined') { removeEventListener('beforeunload', ask); if ([...now.values()].some((f) => f.state === 'going')) addEventListener('beforeunload', ask) }
  subs.forEach((f) => f())
}
export const useFilming = (projectId: string): Filming | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => now.get(projectId) ?? null, () => null)
export const isFilming = (projectId: string): boolean => now.get(projectId)?.state === 'going'
export const stopFilming = (projectId: string): void => { const s = stops.get(projectId); if (s) s.now = true }
export const forgetFilming = (projectId: string): void => { if (!isFilming(projectId)) put(projectId, null) }

/** The first ones are few, so that there is something to look at soon. */
const FIRST = 8, EACH = 24
const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')

/** `began`: the hour of the first picture, on the clock of the camera. `had`: the walk that was made of it before. Gives back its walk, once it is there. */
export async function film(o: { projectId: string; by: string; name: string; id: string; video: Video; began: string; set: string | null; had: Walked | null; stops: (shots: Route['shots']) => Promise<Route['still']>; onWalk: (id: string, first: string) => void }): Promise<void> {
  const { takePhotos } = await import('./take'), { jpegOf } = await import('./frames')
  const step = stepOf(o.video.seconds), wanted = wantedOf(o.video.seconds), began = o.had?.video?.began ?? o.began, walk = o.had?.id ?? `rt${crypto.randomUUID()}`, size = sizeFor(o.video.w, o.video.h), stop = { now: false }
  let shots = [...(o.had?.shots ?? [])], made = !!o.had, bytes = 0
  const todo = missingOf(wanted, shots.map((s) => s.t), step), tell = (state: Filming['state']): void => put(o.projectId, { name: o.name, walk, done: shots.length, total: shots.length + (state === 'going' ? left : 0), bytes, state })
  let left = todo.length
  stops.set(o.projectId, stop); tell('going')
  try {
    for (let i = 0; i < todo.length && !stop.now;) {
      const files = new Map<string, { f: File; t: number }>(), most = i ? EACH : FIRST
      for (; i < todo.length && files.size < most && !stop.now; i++) {
        const got = await o.video.shot(todo[i], step / 2); left--
        if (!got || shots.some((s) => Math.abs(s.t - got.at) < 0.05) || [...files.values()].some((x) => Math.abs(x.t - got.at) < 0.05)) continue
        const j = await jpegOf(got.canvas); if (!j) continue
        const b = stamped(j, later(began, Math.round(got.at)), size); bytes += b.length
        files.set(hex(await crypto.subtle.digest('SHA-256', b)), { f: new File([b], shotName(o.name, got.at), { type: 'image/jpeg' }), t: got.at })
      }
      if (!files.size) continue
      const r = await takePhotos(o.projectId, [...files.values()].map((x) => x.f), o.by, () => undefined), here = new Set(r.ids)
      shots = [...shots, ...[...files].flatMap(([proof, x]) => (here.has(proof) ? [{ proof, t: x.t }] : []))].sort((a, b) => a.t - b.t)
      if (!shots.length) { tell(r.unsaved || r.noRoom.length ? 'no-room' : 'failed'); return }
      const set: Partial<Route> = made ? { shots } : { ...begun(began.slice(0, 10), o.set, shots), video: { id: o.id, name: o.name, seconds: o.video.seconds, began } }
      if (!(await tellRows(o.projectId, o.by, 'person', [{ id: walk, kind: 'route', set }]))) { tell('no-room'); return }
      if (!made) { made = true; o.onWalk(walk, shots[0].proof) }
      if (r.unsaved || r.noRoom.length) { tell('no-room'); return }
      tell('going')
    }
    if (!stop.now && todo.length) { const still = await o.stops(shots); if (still) await tellRows(o.projectId, '', 'deduced', [{ id: walk, kind: 'route', set: { still } }]) }
    tell(stop.now ? 'stopped' : shots.length ? 'done' : 'failed')
  } catch { tell(shots.length ? 'stopped' : 'failed') } finally { stops.delete(o.projectId); o.video.close() }
}
