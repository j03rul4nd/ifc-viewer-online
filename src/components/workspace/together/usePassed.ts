// What is done with something that was passed to me: its files come down, and
// go to the place where that kind of thing goes in this app.

import { useCallback, useEffect, useState } from 'react'
import { attachFiles, undoBrought, type Brought } from '../../../lib/evidence/attach'
import { evidenceOf, onEvidence } from '../../../lib/evidence/store'
import { paidApi } from '../../../lib/cloud/paid-client'
import type { ApiPassed } from '../../../lib/cloud/together-api'
import { linkTo, type Thing } from '../../../lib/workspace/links/link'
import { switchesNow } from '../../../lib/workspace/links/now'
import { TALK } from '../../../lib/workspace/live/talk'
import { bringNow, onSharing, sharingNow } from '../../../lib/workspace/share/live'
import { togetherNow } from '../../../lib/workspace/live/together'
import { noteCame } from '../../../lib/workspace/pass/came'
import { download, filesOf, isIfc, nextOf, showable, type Next, type Trouble } from '../../../lib/workspace/pass/arrive'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { loadProjects } from '../../../lib/workspace/projects/store'
import { openWorkspace } from '../sections/MyChecklist'
import { bringLoose } from '../attach/heap/loose'
import { siteFiles, giveStrays } from '../sections/site/intake'
import { session } from '../sections/round/session'

/** By its address, as a link in a mail: what is not in this browser yet is brought. */
export function openThing(t: Thing): boolean {
  if (t.kind === 'project' && t.id === TALK && loadProjects().some((p) => p.id === t.project)) { openWorkspace(`projects/${encodeURIComponent(t.project)}?tab=activity`); return true }
  // The rules are of the company, and of no project.
  if (t.kind === 'rules' && t.id && !t.project) { openWorkspace(`rules/library?set=${encodeURIComponent(t.id)}`); return true }
  const path = linkTo(t, togetherNow().company, switchesNow()) ?? linkTo(t, '', switchesNow()); if (!path) return false
  openWorkspace(path.replace(/^\/?workspace\//, '')); return true
}
/** Whoever presses Open has asked for it: a project of the company that is not here yet comes down, without a page that asks it again. */
export async function bringFor(t: Thing | undefined, told: (pct: number) => void = () => undefined): Promise<void> {
  const s = sharingNow(); if (!t?.project || loadProjects().some((p) => p.id === t.project) || !s.list?.some((p) => p.id === t.project)) return
  told(0); const off = onSharing(() => told(sharingNow().how[t.project]?.pct ?? 0))
  await bringNow(t.project).catch(() => undefined).finally(off)
}
/** An issue has no file to come down, so nothing else would tell whoever passed it that it was opened. */
export async function openPassed(p: ApiPassed, t: Thing, told?: (pct: number) => void): Promise<boolean> {
  await bringFor(t, told); if (!openThing(t)) return false
  if (p.from !== togetherNow().me) void paidApi.passOpen(p.id)
  return true
}
/** All of it is in that project already: its files are known by what they hold, not by their name. */
function useThere(p: ApiPassed | undefined, project: string | undefined): boolean {
  const [there, setThere] = useState(false), all = p?.files.map((f) => f.h).join() ?? ''
  useEffect(() => {
    setThere(false); if (!project || !all) return
    let on = true
    const look = (): void => { void evidenceOf(project).then((e) => { const have = new Set([...e.papers, ...e.proofs].map((x) => x.id)); if (on) setThere(all.split(',').every((h) => have.has(h))) }).catch(() => undefined) }, off = onEvidence(project, look)
    look(); return () => { on = false; off() }
  }, [project, all])
  return there
}
export type Busy = { is: 'down'; pct: number } | { is: 'bad'; why: Trouble | 'no-room' } | null

export function usePassed(p: ApiPassed | undefined, of?: Thing): { next: Next; /** Kept already in the project where it would be kept. */ there: boolean; busy: Busy; run: () => Promise<{ undo?: () => Promise<void> } | null>; open: ((hash?: string) => Promise<void>) | null; /** Absent: there is nothing to tell. */ seen?: () => void; save: () => Promise<boolean> } {
  const [busy, setBusy] = useState<Busy>(null), next: Next = p ? nextOf(p, loadProjects()) : { do: 'open' }, there = useThere(p, next.do === 'keep' ? next.project.id : undefined)
  /** They have a copy now: taken back, it stays, and whoever passed it is told so. */
  const copied = (): void => { if (p && p.from !== togetherNow().me) { noteCame(p.files.map((f) => f.h), { at: p.at, from: p.from, id: p.id }); void paidApi.passKept(p.id) } }
  const down = useCallback(async (only?: string): Promise<File[] | null> => {
    if (!p) return null
    setBusy({ is: 'down', pct: 0 }); const r = await filesOf(p.id, (pct) => setBusy({ is: 'down', pct }), only)
    setBusy(r.ok ? null : { is: 'bad', why: r.why }); return r.ok ? r.files : null
  }, [p])
  const run = async (): Promise<{ undo?: () => Promise<void> } | null> => {
    if (next.do === 'open') { const t = of ?? p?.things.find((x) => x.title)?.thing; const told = (pct: number): void => setBusy({ is: 'down', pct }); if (!t) return null; if (p) { const ok = await openPassed(p, t, told); setBusy(null); return ok ? {} : null }
      await bringFor(t, told); setBusy(null); return openThing(t) ? {} : null }
    const files = await down(); if (!files) return null
    if (next.do === 'version') { session.take(files, { into: next.project.id }); return {} }
    if (next.do === 'keep') {
      setBusy({ is: 'down', pct: 100 }); const id = next.project.id, b: Brought = await attachFiles(id, files, null, loadPerson())
      const bad = b.noRoom.length > 0 || b.broken.length > 0; setBusy(bad ? { is: 'bad', why: b.noRoom.length ? 'no-room' : 'failed' } : null)
      if (!bad) copied()
      return bad ? null : { undo: async () => { if (await undoBrought(id, b) && p) void paidApi.passKept(p.id, true) } }
    }
    const ifc = files.filter((f) => isIfc(f.name)), its = siteFiles(files)
    if (ifc.length === files.length) session.take(files, {}); else if (its.length === files.length) giveStrays(files); else bringLoose({ plain: files, entries: [] }, (l) => session.take(l, {}))
    return {}
  }
  // The window is opened in the press itself: later, the browser would stop it.
  const open = p?.files.some((f) => showable(f.n)) ? async (hash = p.files.find((f) => showable(f.n))!.h): Promise<void> => {
    const w = window.open('about:blank', '_blank'), files = await down(hash)
    if (files?.[0] && w) { const u = URL.createObjectURL(files[0]); w.location.href = u; setTimeout(() => URL.revokeObjectURL(u), 10 * 60_000) } else w?.close()
  } : null
  // Told once: whoever passed it reads that it was opened.
  const seen = !p || p.from === togetherNow().me || p.to.some((t) => t.id === togetherNow().me && t.opened_at) ? undefined : (): void => { void paidApi.passOpen(p.id) }
  return { next, there, busy, run, open, seen, save: async () => { const f = await down(); if (f) { download(f); copied() } return !!f } }
}
