// The page of the graphs (/workspace/work/figures). Without a question: the ones
// that are kept, and eight already made for a project. With one: the large view.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { marksOf } from '../../../lib/workspace/figures/from/of'
import { projectsIn, sayFigure, unsayFigure, type Kept } from '../../../lib/workspace/figures/keep'
import { asked, readFigure, writeFigure, type FigurePlace } from '../../../lib/workspace/figures/place'
import { MOST_READY, readyAsks } from '../../../lib/workspace/figures/ready'
import { isTime, type Ask } from '../../../lib/workspace/figures/types'
import { today as localToday } from '../../../lib/workspace/work/work-all'
import { useProjects } from '../../../lib/workspace/projects/store'
import { MenuItem } from '../Pop'
import { Banner, Empty, Head, NAV_EVENT, notifyNav, Primary, Quiet, Skeleton } from '../ui'
import { openWorkspace } from '../sections/MyChecklist'
import { byText, Piece } from './AskBar'
import { askName } from './beside-asks'
import { useFigures, type Figures } from './facts'
import Large from './Large'
import Small from './Small'
import { useFig } from './strings'
import { useKeptFigures } from './useKeptFigures'
import { titleOf } from './words'

const here = (): FigurePlace => readFigure(location.search)
function useFigurePlace(): [FigurePlace, (p: Partial<FigurePlace>, step?: boolean) => void] {
  const [at, setAt] = useState(here)
  useEffect(() => { const on = (): void => { if (/\/workspace\/work\/figures$/.test(location.pathname)) setAt(here()) }; addEventListener('popstate', on); addEventListener(NAV_EVENT, on); return () => { removeEventListener('popstate', on); removeEventListener(NAV_EVENT, on) } }, [])
  /** `step`: the way back stops here. */
  const go = useCallback((p: Partial<FigurePlace>, step = false): void => { history[step ? 'pushState' : 'replaceState'](null, '', `${import.meta.env.BASE_URL ?? '/'}workspace/${writeFigure(p, location.search)}`); setAt(here()); notifyNav() }, [])
  return [at, go]
}
const NONE: FigurePlace = { ask: null, beside: [], start: false, together: false, at: '', project: '' }

export default function FiguresPage() {
  const [place, go] = useFigurePlace(), { t } = useFig(), projects = useProjects(), kept = useKeptFigures(), own = projects.filter((p) => !p.archived && !p.example), usual = own.length === 1 ? own[0].id : '', pid = place.project || usual
  const ready = useMemo(() => readyAsks(pid, [...new Set(marksOf(projects.filter((p) => p.id === pid)).map((m) => m.stream))]), [pid, projects])
  const today = localToday(), asks = useMemo((): Ask[] => (place.ask ? asked(place, today) : [...ready, ...(kept?.list ?? []).flatMap((k) => asked(k.place, today).slice(0, 1))]), [place, ready, kept, today])
  const x = useFigures(asks, place.ask ? place.ask.where.project?.[0] ?? '' : pid, true)
  const back = 'inline-flex items-center min-h-[44px] sm:min-h-[28px] mb-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
  if (!x.ready) return <><Head title={t('Graphs')} /><Skeleton rows={6} /></>
  if (place.ask) {
    const lost = projectsIn(place).filter((id) => !x.all.projects.some((p) => p.id === id))
    return <>
      <button type="button" onClick={() => go({ ...NONE, project: place.ask!.where.project?.[0] ?? '' }, true)} className={back}>← {t('Graphs')}</button>
      {x.failed && <Banner tone="warn" title={t('The hours could not be read in this browser.')} />}
      {x.lost && <Banner tone="warn" title={t('What comes from the site could not be read in this browser.')} />}
      {lost.length ? <><Head title={titleOf(x.f, `${place.ask.of}.${place.ask.what}`)} /><Empty title={t('Its project is not here any more.')} body={t('It was deleted, or it is in another browser. The question is kept as it was.')} action={<Primary onClick={() => go(NONE, true)}>{t('See the other graphs')}</Primary>} /></> : <Large place={place as FigurePlace & { ask: Ask }} x={x} go={go} />}
    </>
  }
  return <Home x={x} pid={pid} ready={ready} kept={kept} go={go} projects={own} />
}

function Home({ x, pid, ready, kept, go, projects }: { x: Figures; pid: string; ready: readonly Ask[]; kept: ReturnType<typeof useKeptFigures>; go: (p: Partial<FigurePlace>, step?: boolean) => void; projects: ReadonlyArray<{ id: string; name: string }> }) {
  const { t } = useFig(), [out, setOut] = useState<{ k: Kept; id: string } | null>(null), something = ready.filter((q) => { const one = x.of(q); return !one || one.a.all.into.some((l) => l.length) }).slice(0, MOST_READY)
  const drop = async (k: Kept): Promise<void> => { const id = await sayFigure(x.all.me, k.id, { gone: true }); if (id) setOut({ k, id }) }
  const grid = 'grid gap-x-10 gap-y-8 grid-cols-1 lg:grid-cols-2'
  return (
    <div data-testid="fig-home">
      <Head title={t('Graphs')} action={projects.length > 1 ? <Piece label={t('Project')} text={projects.find((p) => p.id === pid)?.name ?? t('Every project')}>{(close) => <><MenuItem checked={!pid} onClick={() => { close(); go({ project: '' }) }}>{t('Every project')}</MenuItem>{projects.map((p) => <MenuItem key={p.id} checked={p.id === pid} onClick={() => { close(); go({ project: p.id }) }}>{p.name}</MenuItem>)}</>}</Piece> : undefined} />
      {new URLSearchParams(location.search).has('ask') && <Banner tone="warn" title={t('The graph of this link could not be read: it is cut, or it is of a later version.')} />}
      {x.failed && <Banner tone="warn" title={t('The hours could not be read in this browser.')} />}
      {x.lost && <Banner tone="warn" title={t('What comes from the site could not be read in this browser.')} />}
      {kept && !kept.ok && <Banner tone="warn" title={t('The kept graphs could not be read in this browser.')} />}
      {out && <p role="status" className="mb-4 flex items-center gap-3 text-[13px]"><span>{t('“{{name}}” is not kept any more.', { name: out.k.name })}</span><Quiet className="!h-[44px] sm:!h-[28px]" onClick={() => void unsayFigure(out.id).then(() => setOut(null))}>{t('Undo')}</Quiet></p>}
      {!!kept?.list.length && <section className="mb-10"><h2 className="mb-4 text-[15px] font-semibold">{t('Kept graphs')}</h2><div className={grid}>{kept.list.map((k) => <Small key={k.id} place={k.place} name={k.name} x={x} tools={<button type="button" aria-label={t('Do not keep {{name}}', { name: k.name })} onClick={() => void drop(k)} className="grid place-items-center w-[44px] h-[44px] sm:w-[28px] sm:h-[28px] rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><X size={14} /></button>} />)}</div></section>}
      {something.length ? <section>{!!kept?.list.length && <h2 className="mb-4 text-[15px] font-semibold">{t('Already made')}</h2>}<div className={grid}>{something.map((q) => <Small key={`${q.of}.${q.what}.${q.by}`} place={{ ...NONE, ask: q }} name={[askName(x.f, x.name, { ...q, where: { ...q.where, project: undefined } }), !isTime(q.by) && q.by !== 'version' && byText(x.f, q.by)].filter(Boolean).join(' · ')} x={x} />)}</div></section>
        : <Empty title={t('There is nothing to draw yet')} body={t('When there are issues, tasks, hours or versions, here you will see how they go.')} action={<Primary onClick={() => openWorkspace('projects')}>{t('Go to the projects')}</Primary>} />}
    </div>
  )
}
