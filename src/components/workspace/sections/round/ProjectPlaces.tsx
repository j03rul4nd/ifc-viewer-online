// The ways into a project, with what is inside of each: its last photos, the
// faces of what is open, the first page of its last paper, its days. All of them
// go where they went when they were words.

import { useEffect, useMemo, useState } from 'react'
import { buildKept, hasDays } from '../../../../lib/workspace/build/run'
import { dateOf, todayDay } from '../../../../lib/workspace/build/days'
import { saidOf, shownOf } from '../../../../lib/workspace/build/said'
import { weeksOf, type Week } from '../../../../lib/workspace/build/state'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { placesOf } from '../../../../lib/evidence/rows'
import type { Evidence } from '../../../../lib/evidence/store'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { useFaces } from '../../../../lib/workspace/papers/faces'
import { newest } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import Cover from '../../../covers/Cover'
import { olderSaid } from '../../../../lib/evidence/spots'
import type { Place } from '../../kit/seen/Places'
import { useSeen } from '../../kit/seen/strings'
import Face from '../../papers/Face'
import { openWorkspace } from '../MyChecklist'
import { daysPath, sitePath } from '../site/path'
import Thumb from '../site/Thumb'

/** The last three photos. */
export function usePhotosPlace(project: Project, kept: Evidence | 'loading', name: string): Place | null {
  const { t, many } = useSeen(); if (!isSiteOn()) return null
  const l = kept === 'loading' ? [] : [...kept.proofs].sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  return { id: 'photos', name, onOpen: () => openWorkspace(sitePath(project.id)), ...(l.length ? { at: l[0].addedAt, figure: l.length, says: many(t('{{n}} photo/{{n}} photos'), l.length), piece: l.slice(0, 3).map((p) => <span key={p.id} className="block w-[74px] h-[56px] rounded-[6px] overflow-hidden"><Thumb id={p.id} alt="" turn={0} /></span>) } : {}) }
}
/** The first page of the last one; `most`: of several, when there is little else in the project. */
export function usePapersPlace(kept: Evidence | 'loading', name: string, onOpen: () => void, most = 1): Place | null {
  const { t, many } = useSeen(), l = useMemo(() => (kept === 'loading' ? [] : /* The older ones are under the one that is valid, as in their page. */ kept.papers.filter((p) => !kept.papers.some((q) => q.id !== p.id && olderSaid(q) === p.id)).sort((a, b) => b.addedAt.localeCompare(a.addedAt))), [kept]), faces = useFaces(useMemo(() => l.slice(0, most).map((p) => ({ id: p.id, name: p.name })), [l, most]))
  if (!isSiteOn() || !l.length) return null
  return { id: 'documents', name, testId: 'project-documents', onOpen, at: l[0].addedAt, figure: l.length, says: many(t('{{n}} document/{{n}} documents'), l.length), piece: l.slice(0, most).map((p) => <span key={p.id} className="block w-[44px] h-[56px] rounded-[6px] overflow-hidden border border-[var(--border)]"><Face p={p} k={faces.of(p)} small /></span>) }
}
/** The faces of the last ones that moved. */
export function useIssuesPlace(project: Project, issues: readonly Issue[], name: string): Omit<Place, 'more'> {
  const { t, many } = useSeen(), l = [...issues].sort((a, b) => b.updated.localeCompare(a.updated))
  return { id: 'issues', name, onOpen: () => openWorkspace(`issues?project=${encodeURIComponent(project.id)}`), at: l[0]?.updated, figure: l.length, says: many(t('{{n}} open/{{n}} open'), l.length), piece: l.slice(0, 3).map((i) => <Cover key={i.guid} of={{ kind: 'issue', project, issue: i }} size="sm" className="!w-[74px] !h-[56px]" />) }
}

interface Job { weeks: Week[]; first: number; last: number; at: string }
/** Of the first model whose days are already read: nothing is read only to draw this. */
function useDays(project: Project): Job | null {
  const [job, set] = useState<Job | null>(null), l = newest(project), id = l.map((d) => d.sha256).join()
  useEffect(() => {
    let live = true
    void (async () => {
      const { rows } = await placesOf(project.id)
      for (const d of l) { const f = await buildKept(d.sha256), s = f && hasDays(f) ? shownOf(f, saidOf(rows, streamOf(d))) : null; if (!s || s === 'ask' || s.names) continue; const weeks = weeksOf(s.build); if (weeks.length) { if (live) set({ weeks, first: weeks[0].at, last: weeks[weeks.length - 1].at + 6, at: d.at }); return } }
      if (live) set(null)
    })().catch(() => undefined)
    return () => { live = false }
  }, [project.id, id]) // eslint-disable-line react-hooks/exhaustive-deps
  return job
}
/** The bar of the job, small: how much is being built each week, and today when it falls in it. */
export function useDaysPlace(project: Project, name: string): Place | null {
  const { t, lang } = useSeen(), job = useDays(project); if (!isSiteOn() || !project.deliveries.length) return null
  const base = { id: 'days', name, testId: 'project-days', onOpen: () => openWorkspace(daysPath(project.id)) }; if (!job) return base
  const span = job.last - job.first + 1, most = Math.max(1, ...job.weeks.map((w) => w.going)), now = todayDay(), day = (d: number): string => dateOf(d).toLocaleDateString(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return { ...base, at: job.at, says: t('From {{a}} to {{b}}', { a: day(job.first), b: day(job.last) }), piece: <svg width={200} height={56} viewBox="0 0 200 56" preserveAspectRatio="none">{job.weeks.map((w) => { const h = w.going ? Math.max(4, (w.going / most) * 50) : 0; return <rect key={w.at} x={((w.at - job.first) / span) * 200} width={Math.max(1, (7 / span) * 200 - 1)} y={55 - h} height={h} fill={w.at + 6 < now ? 'var(--text-faint)' : 'var(--border-strong)'} /> })}<rect y={55} width={200} height={1} fill="var(--border)" />{now >= job.first && now <= job.last && <rect x={((now - job.first) / span) * 200} width={2} height={56} fill="var(--accent)" />}</svg> }
}
