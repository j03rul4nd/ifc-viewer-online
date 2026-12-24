// Photos on their way in, project by project. It does not live in a page: going
// to another one does not stop them, and what is dropped meanwhile waits its turn.

import { useSyncExternalStore } from 'react'
import type { Taking } from './take'

export interface Intake { /** Null: it failed before the end. */ at: Taking | null; busy: boolean }
const now = new Map<string, Intake>(), turn = new Map<string, Promise<void>>(), subs = new Set<() => void>(), ticks = new Map<string, Set<(t: Taking) => void>>()
const put = (projectId: string, x: Intake | null): void => { if (x) now.set(projectId, x); else now.delete(projectId); if (typeof addEventListener !== 'undefined') { removeEventListener('beforeunload', ask); if ([...now.values()].some((i) => i.busy)) addEventListener('beforeunload', ask) } for (const f of [...subs]) f() }
/** Leaving in the middle: what is kept stays, but the rest has to be dropped again. */
function ask(e: BeforeUnloadEvent): void { e.preventDefault() }

export function startTaking(projectId: string, files: readonly File[], by: string): Promise<void> {
  const next = (turn.get(projectId) ?? Promise.resolve()).then(async () => {
    try {
      const { takePhotos } = await import('./take')
      await takePhotos(projectId, files, by, (t) => { if (t.done || !now.get(projectId)?.busy) put(projectId, { at: t, busy: !t.done }); else for (const f of ticks.get(projectId) ?? []) f(t) })
    } catch { put(projectId, { at: null, busy: false }) }
  })
  turn.set(projectId, next)
  return next
}
/** It has been read: only once they are all in. */
export const forgetTaking = (projectId: string): void => { const x = now.get(projectId); if (x && !x.busy) put(projectId, null) }
/** Changes when it starts and when it ends; each step goes to `onStep`, so that the page is not drawn again. */
export const useTaking = (projectId: string): Intake | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => now.get(projectId) ?? null, () => null)
export function onStep(projectId: string, f: (t: Taking) => void): () => void { let s = ticks.get(projectId); if (!s) ticks.set(projectId, s = new Set()); s.add(f); return () => { s.delete(f) } }
