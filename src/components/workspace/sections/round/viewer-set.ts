// The models that come from the viewer (lib/workspace/from-viewer): they go in
// as any other file, all to one project, and then where each one was is written.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { parseManifest, type FederationManifestV1 } from '../../../../lib/federation-manifest'
import { broughtOf, isSetName, land, takeBrought, whoIsHere, type Brought, type Landed } from '../../../../lib/workspace/from-viewer'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { streamOf } from '../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import type { SetAsked } from '../site/SetDialog'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { openWorkspace } from '../MyChecklist'
import { searchPlaced } from './clash/alone'
import { session, type Line } from './session'

type At = { projectId: string; deliveryId: string }
export interface ViewerSet {
  came(name: string, r: At): void
  /** Writes where they were. Null when there is no set: nothing to wait for. Resolves to the project it went to. */
  settle(): Promise<string | null> | null
  /** Files that are dropped: with the file of a set among them, they go in as that set. */
  drop(files: readonly File[], into?: string): void
  asked: SetAsked | null
  more(files: File[]): void
  go(): void
  close(): void
}

const printOf = async (f: File): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('')

export function useViewerSet(lines: readonly Line[]): ViewerSet {
  const now = useRef<{ b: Brought; got: Map<string, Landed>; /** What there was before it came. */ had: ReadonlySet<string> } | null>(null)
  const [asked, setAsked] = useState<SetAsked | null>(null), open = useRef<SetAsked | null>(null)
  open.current = asked
  const begin = useCallback((b: Brought, into?: string): void => { now.current = { b, got: new Map(), had: new Set(loadProjects().flatMap((p) => p.deliveries.map((d) => `${p.id}|${streamOf(d)}`))) }; session.take(b.files.map((f) => f.file), { one: true, ...(into ? { into } : {}) }) }, [])
  const start = useCallback((): void => { const b = takeBrought(); if (b) begin(b) }, [begin])
  const see = useCallback(async (set: FederationManifestV1, name: string, had: SetAsked['files'], news: readonly File[], into?: string): Promise<void> => {
    const files = [...had]
    // The print is only asked to the sets that have one: it reads the whole file.
    for (const file of news) if (!files.some((f) => f.file.name === file.name && f.file.size === file.size)) files.push({ file, ...(set.models.some((m) => m.sha256) ? { sha256: await printOf(file).catch(() => '') } : {}) })
    if (files.length && whoIsHere(set, files).every((r) => r.fileIndex !== undefined)) { setAsked(null); begin(broughtOf(set, files), into) } else setAsked({ set, name, files, into })
  }, [begin])
  const drop = useCallback((files: readonly File[], into?: string): void => {
    const one = isSiteOn() ? files.find((f) => isSetName(f.name)) : undefined
    if (!one) { session.take(files, { into }); return }
    const ifc = files.filter((f) => /\.ifc$/i.test(f.name)), rest = files.filter((f) => !isSetName(f.name) && !ifc.includes(f))
    if (rest.length) session.take(rest, { into })
    void one.text().then((x) => { const r = parseManifest(x); if (r.ok) return see(r.value, one.name, [], ifc, into); if (ifc.length) session.take(ifc, { into }); setAsked({ set: null, name: one.name, files: [] }) }).catch(() => setAsked({ set: null, name: one.name, files: [] }))
  }, [see])
  const more = useCallback((l: File[]): void => { const a = open.current; if (a?.set) void see(a.set, a.name, a.files, l, a.into) }, [see])
  const go = useCallback((): void => { const a = open.current; if (a?.set && a.files.length) { setAsked(null); begin(broughtOf(a.set, a.files), a.into) } }, [begin])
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
    return first ? land(x.b, x.got, loadPerson(), x.had).then(() => { for (const l of new Map([...x.got.values()].map((y) => [y.projectId, y])).values()) searchPlaced(l.projectId, l.deliveryId); return first.projectId }, () => first.projectId) : Promise.resolve(null)
  }, [came])
  useEffect(() => { start(); addEventListener('workspace:navigate', start); return () => removeEventListener('workspace:navigate', start) }, [start])
  // None of them made a version, or the last one could not be read: nobody says that it ended.
  useEffect(() => {
    const x = now.current; if (!x) return
    const names = new Set(x.b.files.map((f) => f.file.name)); if (!session.get().some((l) => names.has(l.name) && l.state !== 'done' && l.state !== 'failed')) {
      const mine = session.get().filter((l) => names.has(l.name) && l.trouble === 'twin' && l.result), at = location.pathname
      // All of them were there already: what changed is where they go, and that is seen in the project.
      void settle()?.then((pid) => { if (!pid || location.pathname !== at) return; for (const l of mine) if (l.result!.projectId === pid) session.close(l.id); openWorkspace(`projects/${pid}`) })
    }
  }, [lines, settle])
  const close = useCallback((): void => setAsked(null), [])
  return useMemo(() => ({ came, settle, drop, asked, more, go, close }), [came, settle, drop, asked, more, go, close])
}
