// ─── Projects, at a glance ────────────────────────────────────────────────────
// Its picture, its name and how it is, in words: late, something to decide, or
// nothing. A score says nothing to who runs the company, so it is not here: it
// is in the history of each project. The same in Today and in Projects.

import { useIssues } from '../../../lib/workspace/issues/store'
import { countedIn, isOpen, isOverdue } from '../../../lib/workspace/issues/model'
import type { Project } from '../../../lib/workspace/projects/model'
import { isLate, isOpen as openTask } from '../../../lib/workspace/work/model'
import Cover from '../../covers/Cover'
import { openWorkspace } from '../sections/MyChecklist'
import { tasksOf } from '../sections/projects/ProjectTasks'
import type { Reads, VersionRead } from '../sections/round/reads'
import { many } from '../sections/round/strings'
import { togetherOf, whyOf } from '../sections/round/today'
import { wsLocale } from '../i18n'
import { useWork } from '../work/useWork'
import { useW } from './strings'

export interface Standing { /** Overdue: problems and tasks. */ late: number; /** Decisions of its versions, each one once. */ left: number; /** Problems that are open and in time. */ open: number; /** A version that nobody has compared or that has to be put right: how it is, is not known. */ look: boolean; empty: boolean; /** Open tasks of one without a model: it is what there is to know of it. */ tasks?: number; /** It had some, and none is left. */ did?: boolean }
/** Null while its versions are being read: nothing is said that may be false in a second. */
export function standingOf(p: Project, o: { versions: readonly VersionRead[]; reading: boolean; late: number; open: number; tasks?: number; did?: boolean }): Standing | null {
  if (!p.deliveries.length) return { late: o.late, left: 0, open: o.open, look: false, empty: true, tasks: o.tasks ?? 0, did: !!o.did }
  const mine = o.versions.filter((v) => v.project.id === p.id)
  if (!mine.length) return o.reading ? null : { late: o.late, left: 0, open: o.open, look: true, empty: false }
  const why = mine.map(whyOf)
  return { late: o.late, left: togetherOf(mine).left, open: o.open, look: why.some((x) => x === 'wrong' || x === 'compare') || mine.some((v) => v.state === 'unread'), empty: false }
}
/** Who needs somebody goes first; then, the last that moved. */
export const byNeed = (a: { p: Project; s: Standing | null }, b: { p: Project; s: Standing | null }): number => Number(!!b.s?.late) - Number(!!a.s?.late) || b.p.updated.localeCompare(a.p.updated)

export function useStandings(projects: readonly Project[], reads: Pick<Reads, 'versions' | 'left'>): Array<{ p: Project; s: Standing | null }> {
  const issues = useIssues() ?? [], work = useWork({ sample: false })
  return projects.map((p) => {
    const mine = countedIn(issues.filter((i) => i.projectId === p.id && isOpen(i)), [p]).ours, late = mine.filter((i) => isOverdue(i, work.today)).length
    const tasks = tasksOf(work.items, p.id).filter(openTask), lateTasks = tasks.filter((i) => isLate(i, work.today)).length
    return { p, s: standingOf(p, { versions: reads.versions, reading: reads.left > 0, late: late + lateTasks, open: mine.length - late, tasks: tasks.length - lateTasks, did: tasksOf(work.items, p.id).length > 0 }) }
  })
}

export function StandingText({ s }: { s: Standing | null }) {
  const w = useW(), lang = wsLocale()
  if (!s) return <span className="block min-h-[20px]" />
  const todo = [s.look && w('To be looked at'), s.left > 0 && many(w('{{n}} thing to decide/{{n}} things to decide'), s.left, lang), !s.left && s.open > 0 && many(w('{{n}} open problem/{{n}} open problems'), s.open, lang), !!s.tasks && many(w('{{n}} task to finish/{{n}} tasks to finish'), s.tasks, lang)].filter(Boolean).slice(0, s.late ? 1 : 2).join(' · ')
  return <span className="block text-[13.5px] text-[var(--text-dim)]">{s.late > 0 && <span className="font-medium text-[var(--danger)]">{many(w('{{n}} thing late/{{n}} things late'), s.late, lang)}</span>}{s.late > 0 && todo ? ' · ' : ''}{todo || (s.late ? '' : s.empty && !s.did ? w('No model yet') : w('Nothing pending'))}</span>
}

export default function ProjectCards({ list }: { list: ReadonlyArray<{ p: Project; s: Standing | null }> }) {
  return (
    <ul className="grid grid-cols-1 min-[560px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-4 min-[560px]:gap-y-7" data-testid="project-cards">{list.map(({ p, s }) => (
      <li key={p.id}><a href={`${import.meta.env.BASE_URL ?? '/'}workspace/projects/${p.id}`} data-cover-card onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); openWorkspace(`projects/${p.id}`) }}
        className="flex min-[560px]:block items-center gap-3.5 rounded-[10px] no-underline text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]">
        <Cover of={{ kind: 'project', project: p }} className="!w-[112px] min-[560px]:!w-full shrink-0" />
        <span className="min-w-0 block min-[560px]:mt-2.5"><span className="block text-[15px] font-medium [overflow-wrap:anywhere]">{p.name}</span><StandingText s={s} /></span>
      </a></li>))}</ul>
  )
}
