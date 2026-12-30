// What the building site adds to what happened lately in a project: what was said
// to be built, and the photos, scans and documents that came.

import { useEffect, useMemo, useState } from 'react'
import { usePlaces } from '../../../lib/evidence/rows'
import { useEvidence } from '../../../lib/evidence/store'
import type { Activity } from '../../../lib/workspace/projects/activity'
import { builtLines } from '../../../lib/workspace/round-built/said'
import { localDayOf } from '../../../lib/site/local-date'
import type { KeptHeap } from '../attach/heap/kept'
import { useHeap } from '../attach/heap/state'
import { wsLocale } from '../i18n'
import { fmtInt, Skeleton } from '../ui'
import { Lately } from './RealActivity'
import { dayText } from './round/review/say'
import { donePath, sitePath } from './site/path'
import { useS } from './site/strings'

/** Photos that come one after another came together. */
const TOGETHER_MS = 10 * 60_000

export default function SiteActivity({ project }: { project: string }) {
  const { t, many } = useS(), places = usePlaces(project), evidence = useEvidence(project)
  const [heaps, setHeaps] = useState<KeptHeap[] | null>(null), now = useHeap(project)
  // Undone, or put right: its line goes with it.
  useEffect(() => { let live = true; void import('../attach/heap/kept').then(async (m) => { await m.settled(); return m.keptOf(project) }).then((l) => { if (live) setHeaps(l) }, () => { if (live) setHeaps([]) }); return () => { live = false } }, [project, now])
  const more = useMemo<Activity[] | null>(() => {
    if (places === 'loading' || evidence === 'loading' || !heaps) return null
    const word = { done: t('Built'), part: t('Half done'), none: t('Not built') }, out: Activity[] = builtLines(places.rows).map((l) => ({ kind: 'built', at: l.at, by: l.by, label: `${word[l.state]}: ${many('{{n}} piece/{{n}} pieces', l.ids.length, { n: fmtInt(l.ids.length) })}${l.day === localDayOf(l.at) ? '' : ` · ${dayText(l.day, wsLocale())}`}`, count: 1, to: donePath(project) }))
    // What came in one go is one line, and the ones that came with it are told by it.
    const inHeap = new Set(heaps.flatMap((h) => h.heap.rows.flatMap((r) => (r.put?.fresh ? [r.put.id] : []))))
    for (const h of heaps) out.push({ kind: 'heap', at: h.since, by: '', label: h.name, count: h.n, to: `projects/${project}?tab=activity&came=${encodeURIComponent(h.since)}` })
    let docs: Activity | null = null
    for (const p of [...evidence.papers].filter((x) => !inHeap.has(x.id)).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1))) {
      if (p.kind === 'scan') { out.push({ kind: 'scan', at: p.addedAt, by: '', label: p.name, count: 1, to: sitePath(project) }); continue }
      if (docs && Date.parse(docs.at) - Date.parse(p.addedAt) < TOGETHER_MS) { docs.count++; docs.to = `projects/${project}?tab=documents` } else out.push(docs = { kind: 'documents', at: p.addedAt, by: '', label: p.name, count: 1, to: `projects/${project}?tab=documents&doc=${p.id}` })
    }
    let last: Activity | null = null
    for (const p of evidence.proofs.filter((x) => !inHeap.has(x.id)).sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1))) {
      if (last && Date.parse(last.at) - Date.parse(p.addedAt) < TOGETHER_MS) last.count++
      else out.push(last = { kind: 'photos', at: p.addedAt, by: '', label: '', count: 1, to: sitePath(project) })
    }
    return out
  }, [places, evidence, heaps, project, t, many])
  return more ? <Lately project={project} more={more} /> : <Skeleton rows={4} />
}
