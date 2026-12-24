// The models that come from the viewer (lib/workspace/from-viewer): they go in
// as any other file, all to one project, and then where each one was is written.

import { useCallback, useEffect, useRef } from 'react'
import { land, takeBrought, type Brought, type Landed } from '../../../../lib/workspace/from-viewer'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { streamOf } from '../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { session, type Line } from './session'

type At = { projectId: string; deliveryId: string }
export interface ViewerSet {
  came(name: string, r: At): void
  /** Writes where they were. Null when there is no set: nothing to wait for. Resolves to the project it went to. */
  settle(): Promise<string | null> | null
}

export function useViewerSet(lines: readonly Line[]): ViewerSet {
  const now = useRef<{ b: Brought; got: Map<string, Landed> } | null>(null)
  const start = useCallback((): void => { const b = takeBrought(); if (b) { now.current = { b, got: new Map() }; session.take(b.files.map((f) => f.file), { one: true }) } }, [])
  const came = useCallback((name: string, at: At): void => {
    const x = now.current; if (!x || [...x.got.values()].some((l) => l.deliveryId === at.deliveryId)) return
    const f = x.b.files.find((y) => y.file.name === name && !x.got.has(y.ref)), d = loadProjects().find((p) => p.id === at.projectId)?.deliveries.find((y) => y.id === at.deliveryId)
    if (f && d) x.got.set(f.ref, { projectId: at.projectId, deliveryId: at.deliveryId, stream: streamOf(d) })
  }, [])
  const settle = useCallback((): Promise<string | null> | null => {
    const x = now.current; if (!x) return null
    // The ones that were in the project already ended without a new version, and they were in the set too.
    for (const l of session.get()) if (l.result) came(l.name, l.result)
    now.current = null
    const first = [...x.got.values()][0]
    return first ? land(x.b, x.got, loadPerson()).then(() => first.projectId, () => first.projectId) : Promise.resolve(null)
  }, [came])
  useEffect(() => { start(); addEventListener('workspace:navigate', start); return () => removeEventListener('workspace:navigate', start) }, [start])
  // None of them made a version, or the last one could not be read: nobody says that it ended.
  useEffect(() => {
    const x = now.current; if (!x) return
    const names = new Set(x.b.files.map((f) => f.file.name)); if (!session.get().some((l) => names.has(l.name) && l.state !== 'done' && l.state !== 'failed')) void settle()
  }, [lines, settle])
  return useRef<ViewerSet>({ came, settle }).current
}
