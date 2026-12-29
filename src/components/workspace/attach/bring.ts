// The files that are being brought to one place: how far they are, what came of
// them, and the way back. It is of the place and not of the screen: closing the
// window of an issue does not stop what was dropped on it.

import { useCallback, useSyncExternalStore } from 'react'
import type { Brought } from '../../../lib/evidence/attach'
import type { Spot } from '../../../lib/evidence/spots'
import { loadPerson } from '../../../lib/workspace/projects/gate'

export interface Bringing { busy: boolean; done: number; of: number; got: Brought | null; /** It broke before the end. */ failed?: true }
const now = new Map<string, Bringing>(), turn = new Map<string, Promise<void>>(), subs = new Set<() => void>()
const put = (k: string, x: Bringing | null): void => { if (x) now.set(k, x); else now.delete(k); leaving(); subs.forEach((f) => f()) }
/** Leaving in the middle would lose what has not been kept yet, and nothing would say so afterwards. */
function ask(e: BeforeUnloadEvent): void { e.preventDefault() }
function leaving(): void { if (typeof addEventListener === 'undefined') return; removeEventListener('beforeunload', ask); if ([...now.values()].some((x) => x.busy)) addEventListener('beforeunload', ask) }
const keyOf = (projectId: string, s: Spot | null): string => `${projectId}|${s ? `${s.to}|${s.id}` : ''}`
const join = (a: Brought | null, b: Brought): Brought => (a ? { ...b, ids: [...new Set([...a.ids, ...b.ids])], fresh: [...a.fresh, ...b.fresh], photos: a.photos + b.photos, documents: a.documents + b.documents, big: [...a.big, ...b.big], noRoom: [...a.noRoom, ...b.noRoom], broken: [...a.broken, ...b.broken], empty: [...a.empty, ...b.empty], loose: a.loose || b.loose } : b)

/** One batch after another: what is dropped meanwhile waits its turn. */
export function bring(projectId: string, spot: Spot | null, files: readonly File[]): void {
  if (!files.length) return
  const k = keyOf(projectId, spot), was = now.get(k)
  put(k, { busy: true, done: was?.busy ? was.done : 0, of: (was?.busy ? was.of : 0) + files.length, got: was?.busy ? was.got : null })
  turn.set(k, (turn.get(k) ?? Promise.resolve()).then(async () => {
    const base = now.get(k)?.done ?? 0, left = (): number => now.get(k)?.of ?? 0
    try {
      const { attachFiles } = await import('../../../lib/evidence/attach')
      const got = await attachFiles(projectId, files, spot, loadPerson(), (n) => put(k, { ...now.get(k)!, done: base + n }))
      const done = base + files.length; put(k, { busy: done < left(), done, of: left(), got: join(now.get(k)?.got ?? null, got) })
    } catch { const done = base + files.length; put(k, { busy: done < left(), done, of: left(), got: now.get(k)?.got ?? null, failed: true }) }
  }))
}
export const forget = (projectId: string, spot: Spot | null): void => { const k = keyOf(projectId, spot); if (!now.get(k)?.busy) put(k, null) }
export function useBringing(projectId: string, spot: Spot | null): Bringing | null {
  const k = keyOf(projectId, spot)
  return useSyncExternalStore(useCallback((f: () => void) => { subs.add(f); return () => { subs.delete(f) } }, []), () => now.get(k) ?? null, () => null)
}
