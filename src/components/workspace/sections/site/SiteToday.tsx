// The site in Today: who works with photos of a place finds the last visit and
// what is out of service there, and not only what the models have between them.

import { useCallback, useEffect, useMemo, useState } from 'react'
import What from '../../what/What'
import { whenOf } from '../../../../lib/evidence/facts'
import type { Connector } from '../../../../lib/evidence/connectors'
import { usePlaces, valueOf, type Row } from '../../../../lib/evidence/rows'
import { useEvidence } from '../../../../lib/evidence/store'
import { visitsOf } from '../../../../lib/evidence/visits'
import { official } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { Quiet } from '../../ui'
import { localDate } from '../../../../lib/site/local-date'
import { listText } from '../round/clash/strings'
import { openWorkspace } from '../MyChecklist'
import { sitePath } from './path'
import { useS } from './strings'
import { visitText } from './words'

/** Of the projects that were worked on last. The rest are one press away, in Projects. */
const MOST = 6
/** What does not work now, by its code. */
export const outNow = (rows: readonly Row[]): string[] => rows.flatMap((r) => { if (r.kind !== 'connector') return []; const v = valueOf(r as Row<'connector'>) as Connector | null; return v && !v.off && v.out ? [v.code] : [] }).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
/** The photos of the site came after the last model: that is what they are working on. */
export const siteFirst = (photos: string, project: Pick<Project, 'deliveries'>): boolean => official(project).every((d) => d.at < photos)

function Line({ project, onNews }: { project: Project; onNews: (id: string, at: string | null) => void }) {
  const { t, many } = useS(), lang = wsLocale(), e = useEvidence(project.id), places = usePlaces(project.id)
  const last = useMemo(() => (e === 'loading' ? undefined : visitsOf(e.proofs.map((p) => ({ id: p.id, at: whenOf(p)?.value ?? null, place: p.read.place }))).visits.filter((v) => v.day <= localDate()).slice(-1)[0]), [e]), out = useMemo(() => (places === 'loading' ? [] : outNow(places.rows)), [places])
  const at = e === 'loading' ? undefined : e.proofs.reduce((a, p) => (p.addedAt > a ? p.addedAt : a), '') || null, there = at !== undefined && places !== 'loading' && (at !== null || out.length > 0)
  useEffect(() => { if (at !== undefined && places !== 'loading') onNews(project.id, there ? at ?? '' : null) }, [at, places, there, project.id, onNews])
  if (!there) return null
  return (
    <li data-testid="today-site" className="grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] items-center py-3.5 border-b border-[var(--border)] last:border-b-0">
      <div className="min-w-0 [overflow-wrap:anywhere]"><h3 className="text-[14.5px] font-medium"><What of={{ kind: 'project', project }}>{project.name}</What></h3>
        {out.length > 0 && <p className="mt-0.5 text-[13.5px] font-medium text-[var(--danger)]">{t('Out of service')}: {listText(lang, out)}</p>}
        {last && <p className="mt-0.5 text-[13.5px] text-[var(--text-dim)]">{t('Last visit')}: {[visitText(last, t, lang), many('{{n}} photo/{{n}} photos', last.ids.length)].join(' · ')}</p>}</div>
      <div className="mt-1 sm:mt-0 flex flex-wrap gap-2">{last && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(`${sitePath(project.id)}?report=${encodeURIComponent(last.id)}`)}>{t('Its report')}</Quiet>}<Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(sitePath(project.id))}>{t('See the site')}</Quiet></div>
    </li>
  )
}

/** `onFirst`: the last thing that came in was from the site, so it goes before the rest; when it was a model, after it. */
export default function SiteToday({ projects, className = '', onFirst }: { projects: readonly Project[]; className?: string; onFirst: (first: boolean) => void }) {
  const { t } = useS(), [news, setNews] = useState<ReadonlyMap<string, string | null>>(new Map())
  const some = useMemo(() => [...projects].sort((a, b) => (last(a) < last(b) ? 1 : -1)).slice(0, MOST), [projects])
  const onNews = useCallback((id: string, when: string | null): void => setNews((m) => (m.get(id) === when && m.has(id) ? m : new Map(m).set(id, when))), [])
  const known = some.every((p) => news.has(p.id)), first = known && some.some((p) => { const at = news.get(p.id); return !!at && some.every((q) => siteFirst(at, q)) })
  useEffect(() => { if (known) onFirst(first) }, [known, first, onFirst])
  return <section hidden={!known || !some.some((p) => news.get(p.id) !== null)} aria-label={t('On the site')} className={className}><h2 className="text-[13px] text-[var(--text-dim)]">{t('On the site')}</h2><ul>{some.map((p) => <Line key={p.id} project={p} onNews={onNews} />)}</ul></section>
}
/** One without models is only of the site: it comes first. */
const last = (p: Project): string => official(p).reduce((a, d) => (d.at > a ? d.at : a), '') || '9'
