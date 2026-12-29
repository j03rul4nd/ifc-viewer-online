// The projects by what they ask for. The ones where something waits have a line
// each: how it is, since when, and how it goes. The quiet ones are small and
// together: they are there to be opened, and not to be read.

import { useEffect, useMemo, useState } from 'react'
import { isSiteOn } from '../../../lib/evidence/flag'
import { ask } from '../../../lib/workspace/figures/ask'
import { streamId } from '../../../lib/workspace/figures/from/of'
import { writeFigure } from '../../../lib/workspace/figures/place'
import { inStream, streamOf, type Delivery, type Project } from '../../../lib/workspace/projects/model'
import { pointOf, sameRules, type Point } from '../../../lib/workspace/round/points'
import { getRound } from '../../../lib/workspace/round/store'
import { officialStreams } from '../../../lib/workspace/projects/lines'
import Cover from '../../covers/Cover'
import { shortDay } from '../dates'
import { useSeen } from '../kit/seen/strings'
import Trend from '../kit/seen/Trend'
import { OnlyMine } from '../together/ShareAsk'
import { openWorkspace } from '../sections/MyChecklist'
import type { VersionRead } from '../sections/round/reads'
import { useR } from '../sections/round/strings'
import { whyOf } from '../sections/round/today'
import { changedPath } from '../sections/round/view'
import { chainText } from '../sections/round/words'
import { StandingText, type Standing } from './ProjectCards'

interface One { p: Project; s: Standing | null }
/** Nothing late, nothing to decide and nothing open. While it is read it is not said to be quiet. */
export const isQuiet = ({ s }: One): boolean => !!s && !s.late && !s.left && !s.open && !s.look && !s.tasks
/** The version that has waited the longest for somebody. */
export const sinceOf = (p: Project, versions: readonly VersionRead[]): string => versions.filter((v) => v.project.id === p.id && whyOf(v)).map((v) => v.d.at).sort()[0] ?? ''
/** Of the discipline with the most versions checked with the same rules, when they are three or more: the newest ones. */
const MOST = 12
export function goesOf(p: Project): Delivery[] {
  return officialStreams(p).map((stream) => sameRules(inStream(p, stream)).slice(-MOST)).filter((l) => l.length > 2).sort((a, b) => b.length - a.length || b[b.length - 1].at.localeCompare(a[a.length - 1].at))[0] ?? []
}
/** The same line, large: with the version that was pressed open. */
const goesPath = (project: string, stream: string, version: string): string => { const q = ask('versions', 'problems', 'version', { where: { project: [project], stream: [streamId(project, stream)] } }); return writeFigure({ ask: q, beside: [], at: `${version}~` }) }
function Goes({ p, className }: { p: Project; className: string }) {
  const r = useR(), list = useMemo(() => goesOf(p), [p]), [points, setPoints] = useState<Point[]>([])
  useEffect(() => {
    let live = true; if (!list.length) return
    void Promise.all(list.map((d) => getRound(d.id).then((x) => pointOf(d, x), () => pointOf(d, null)))).then((x) => { if (live) setPoints(x) })
    return () => { live = false }
  }, [list])
  // Its place is kept, so that nothing moves when it comes.
  return !list.length ? null : <div className={`min-h-[58px] ${className}`}><Trend part={chainText(r, p, list[0]) || p.name} points={points} onOpen={(x) => openWorkspace(isSiteOn() ? goesPath(p.id, streamOf(list[0]), x.key) : changedPath(p.id, x.key, { problems: true }))} /></div>
}
const go = (p: Project) => (e: React.MouseEvent): void => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); openWorkspace(`projects/${p.id}`) }
const href = (p: Project): string => `${import.meta.env.BASE_URL ?? '/'}workspace/projects/${p.id}`

export default function ProjectList({ list, versions }: { list: readonly One[]; versions: readonly VersionRead[] }) {
  const { t } = useSeen(), busy = list.filter((x) => !isQuiet(x)), calm = list.filter(isQuiet)
  return <>
    {busy.length > 0 && <ul className="k-rows" data-testid="project-cards">{busy.map(({ p, s }) => {
      const since = s?.left ? sinceOf(p, versions) : ''
      return <li key={p.id} data-cover-card className="relative grid gap-x-6 gap-y-3 py-5 grid-cols-[112px_minmax(0,1fr)] sm:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[200px_minmax(0,1fr)_280px] items-center">
        <Cover of={{ kind: 'project', project: p }} />
        <span className="min-w-0"><a href={href(p)} onClick={go(p)} className="text-[15px] font-semibold no-underline hover:underline underline-offset-4 text-[var(--text)] [overflow-wrap:anywhere] after:absolute after:inset-0 after:content-[''] after:rounded-[8px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-[var(--focus-ring)]">{p.name}</a>
          <OnlyMine project={p} />
          <span className="mt-1 flex items-start gap-2"><Shape s={s} /><StandingText s={s} /></span>
          {since && <span className="block mt-0.5 text-[13px] text-[var(--text-dim)]">{t('Waiting since {{date}}', { date: shortDay(since) })}</span>}</span>
        <Goes p={p} className="relative z-[1] col-span-2 lg:col-span-1" />
      </li> })}</ul>}
    {calm.length > 0 && <section className={busy.length ? 'mt-8' : ''}>
      {busy.length > 0 && <h2 className="mb-3 text-[13px] text-[var(--text-dim)]">{t('With nothing pending')}</h2>}
      <ul data-testid="quiet-projects" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-5">{calm.map(({ p, s }) => <li key={p.id}><a href={href(p)} onClick={go(p)} data-cover-card className="block rounded-[8px] no-underline text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]"><Cover of={{ kind: 'project', project: p }} /><span className="block mt-1.5 text-[13px] [overflow-wrap:anywhere]">{p.name}</span><OnlyMine project={p} />{/* That there is nothing to do is said once, over them all. */ (s?.empty || !busy.length) && <StandingText s={s} />}</a></li>)}</ul>
    </section>}
  </>
}
/** Late, something to decide or finish, and not known: a full square, a full dot and an outline. */
function Shape({ s }: { s: Standing | null }) { return s ? <span aria-hidden className={`mt-[6px] w-[9px] h-[9px] shrink-0 ${s.late ? 'bg-[var(--danger)]' : s.look && !s.left ? 'rounded-full border-2 border-[var(--border-control)]' : 'rounded-full bg-[var(--text)]'}`} /> : null }
