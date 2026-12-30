// Photos on their way in, project by project. It does not live in a page: going
// to another one does not stop them, and what is dropped meanwhile waits its turn.

import { useSyncExternalStore } from 'react'
import type { Reading } from './meta'
import type { Taking } from './take'
import type { Proof } from './types'

export interface Intake { /** Null: it failed before the end. */ at: Taking | null; busy: boolean }
const now = new Map<string, Intake>(), turn = new Map<string, Promise<void>>(), subs = new Set<() => void>(), ticks = new Map<string, Set<(t: Taking) => void>>(), stops = new Map<string, AbortController>()
const put = (projectId: string, x: Intake | null): void => { if (x) now.set(projectId, x); else now.delete(projectId); if (typeof addEventListener !== 'undefined') { removeEventListener('beforeunload', ask); if ([...now.values()].some((i) => i.busy && !i.at?.mending)) addEventListener('beforeunload', ask) } for (const f of [...subs]) f() }
/** Leaving in the middle: what is kept stays, but the rest has to be dropped again. */
function ask(e: BeforeUnloadEvent): void { e.preventDefault() }

/** Each photo once while the page is open: one that cannot be read would be tried for ever. */
const tried = new Set<string>()

type Work = (tell: (t: Taking) => void, stop: AbortSignal) => Promise<unknown>
/** Of one batch after another: what was added and what went wrong is said of both, and one undo takes both away. */
function both(a: Taking, b: Taking): Taking {
  return { ...b, ids: [...a.ids, ...b.ids], fresh: [...a.fresh, ...b.fresh], not: [...a.not, ...b.not], blind: [...a.blind, ...b.blind], later: [...a.later, ...b.later], noRoom: [...a.noRoom, ...b.noRoom], lost: [...a.lost, ...b.lost], had: a.had + b.had, healed: a.healed + b.healed, unsaved: a.unsaved + b.unsaved, left: a.left + b.left, noOriginal: a.noOriginal + b.noOriginal, noPlace: a.noPlace + b.noPlace }
}
function line(projectId: string, work: Work): Promise<void> {
  const queued = !!now.get(projectId)?.busy
  const stop = stops.get(projectId) ?? new AbortController(); stops.set(projectId, stop)
  const next = (turn.get(projectId) ?? Promise.resolve()).then(async () => {
    if (stop.signal.aborted) return
    const was = queued ? now.get(projectId)?.at : null
    try { await work((t) => { if (t.done) for (const c of t.coming) tried.add(c.id); if (t.done || !now.get(projectId)?.busy) put(projectId, { at: t.done && was ? both(was, t) : t, busy: !t.done }); else for (const f of ticks.get(projectId) ?? []) f(t) }, stop.signal) } catch { put(projectId, { at: null, busy: false }) }
  })
  turn.set(projectId, next)
  return next
}
export const startTaking = (projectId: string, files: readonly File[], by: string, more?: (f: File) => Partial<Reading> | undefined): Promise<void> => line(projectId, async (tell, stop) => (await import('./take')).takePhotos(projectId, files, by, tell, stop, more))
/** What was dropped meanwhile and is waiting its turn stops too. */
export const stopTaking = (projectId: string): void => { stops.get(projectId)?.abort(); stops.delete(projectId) }

/** Photos that are here and were never seen. `again`: somebody asks for it. */
export async function startMending(projectId: string, proofs: readonly Proof[], again = false): Promise<void> {
  const list = proofs.filter((p) => p.kept.original && !p.kept.work && (p.kind === 'photo' || p.kind === 'panorama') && (again || !tried.has(p.id)))
  if (!list.length || now.get(projectId)?.busy) return
  for (const p of list) tried.add(p.id)
  await line(projectId, async (tell, stop) => (await import('./take')).mendPhotos(projectId, list, tell, stop))
}
/** It has been read: only once they are all in. */
export const forgetTaking = (projectId: string): void => { const x = now.get(projectId); if (x && !x.busy) put(projectId, null) }
/** Changes when it starts and when it ends; each step goes to `onStep`, so that the page is not drawn again. */
export const useTaking = (projectId: string): Intake | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => now.get(projectId) ?? null, () => null)
export function onStep(projectId: string, f: (t: Taking) => void): () => void { let s = ticks.get(projectId); if (!s) ticks.set(projectId, s = new Set()); s.add(f); return () => { s.delete(f) } }
