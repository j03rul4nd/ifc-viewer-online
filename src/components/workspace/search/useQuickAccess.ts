// React side of lib/workspace/quick-access: live lists, plus the visit recorder.

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  QUICK_EVENT, QUICK_PREFIX, favourites, mostUsed, recents, recordVisit, toggleFavourite,
  type QuickEntry, type QuickRef,
} from '../../../lib/workspace/quick-access'
import type { SectionId } from '../registry'
import type { WorkspaceData } from '../sample-data'

export interface QuickState {
  recents: QuickEntry[]
  mostUsed: QuickEntry[]
  favourites: QuickEntry[]
  favKeys: ReadonlySet<string>
  toggle: (ref: QuickRef) => void
}

const snapshot = () => ({ recents: recents(), mostUsed: mostUsed(), favourites: favourites() })

export function useQuickAccess(): QuickState {
  const [state, setState] = useState(snapshot)
  useEffect(() => {
    const sync = () => setState(snapshot())
    const onStorage = (e: StorageEvent) => { if (!e.key || e.key.startsWith(QUICK_PREFIX)) sync() }
    addEventListener(QUICK_EVENT, sync)
    addEventListener('storage', onStorage)
    return () => { removeEventListener(QUICK_EVENT, sync); removeEventListener('storage', onStorage) }
  }, [])
  const favKeys = useMemo(() => new Set(state.favourites.map((f) => f.key)), [state.favourites])
  const toggle = useCallback((ref: QuickRef) => { toggleFavourite(ref) }, [])
  return { ...state, favKeys, toggle }
}

/** The project id in /workspace/projects/<id>, if the path is a project page. */
export const projectIdFromPath = (path: string): string | null => path.split('/workspace/projects/')[1]?.split('/')[0] || null

/** What the current page is, for the star and the visit log. */
export function currentRef(section: SectionId, path: string, data: WorkspaceData): QuickRef {
  const pid = section === 'projects' ? projectIdFromPath(path) : null
  const p = pid ? data.projects.find((x) => x.id === pid) : undefined
  return p ? { kind: 'project', id: p.id, label: p.name } : { kind: 'section', id: section, label: section }
}

/** Logs each page the person lands on (section, or project page). */
export function useRecordVisits(section: SectionId, path: string, data: WorkspaceData): void {
  const ref = currentRef(section, path, data)
  const key = `${ref.kind}:${ref.id}`
  useEffect(() => {
    recordVisit(ref)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
