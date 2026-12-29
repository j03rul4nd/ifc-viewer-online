// Overview, with projects of one's own: what happened lately, each line a way
// to the place where it happened.

import { Suspense, useMemo } from 'react'
import { page } from '../page'
import { isSiteOn } from '../../../lib/evidence/flag'
import { Panel, SectionLabel } from '../ui'
import { useTx, wsLocale } from '../i18n'
import { actorName } from '../work/roster'
import { useWork } from '../work/useWork'
import { openWorkspace } from './MyChecklist'
import { useRoundOn } from './round/on'
import { useO, type Ot } from './round/options/strings'
import { useR, type Rt } from './round/strings'
import { useJ, type Jt } from './projects/strings'
import { tasksOf } from './projects/ProjectTasks'
import { recentActivity, type Activity } from '../../../lib/workspace/projects/activity'
import { useGateLog } from '../../../lib/workspace/projects/gate'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useIssues } from '../../../lib/workspace/issues/store'

function words(j: Jt, o: Ot, r: Rt, a: Activity): string {
  const v = { label: a.label, n: a.count, s: a.score ?? 0 }
  switch (a.kind) {
    case 'delivery': return `${j('{{label}} checked: score {{s}}', v)}${a.change ? ` (${a.change > 0 ? '+' : '−'}${Math.abs(a.change)})` : ''}`
    case 'published': return j('{{label}} published', v)
    case 'withdrawn': return j('{{label}} withdrawn', v)
    case 'issue': return a.count > 1 ? j('{{n}} new issues', v) : j('New issue: {{label}}', v)
    case 'issue-resolved': return a.count > 1 ? j('{{n}} issues resolved', v) : j('Issue resolved: {{label}}', v)
    case 'issue-closed': return a.count > 1 ? j('{{n}} issues closed', v) : j('Issue closed: {{label}}', v)
    case 'issue-back': return a.count > 1 ? j('{{n}} issues opened again', v) : j('Opened again: {{label}}', v)
    case 'task-back': return j('Opened again: {{label}}', v)
    case 'reply': return j('Answer in: {{label}}', v)
    case 'version-deleted': return j('Version deleted: {{label}}', v)
    case 'issue-deleted': return j('Issue deleted: {{label}}', v)
    case 'task-deleted': return j('Task deleted: {{label}}', v)
    case 'issue-returned': return j('Issue brought back: {{label}}', v)
    case 'task-returned': return j('Task brought back: {{label}}', v)
    case 'option-chosen': case 'option-kept': case 'option-again': case 'option-replaced': case 'option-named': { const option = [r('Option {{letter}}', { letter: a.option!.tag }), a.option!.name && `«${a.option!.name}»`].filter(Boolean).join(' '); return a.kind === 'option-named' ? (a.label ? o('{{name}} is called {{now}} now', { name: option, now: `«${a.label}»` }) : o('{{name}} has no name now', { name: option })) : a.kind === 'option-replaced' ? o('{{option}}: what was decided in another copy was replaced', { option }) : a.kind === 'option-again' ? o('{{option}} is studied again: what was decided was undone', { option }) : a.kind === 'option-kept' ? o('{{option}} was put away', { option }) : a.label ? o('{{option}} was chosen: it is {{label}}', { option, label: a.label }) : o('{{option}} was chosen', { option }) }
    // Already in words, with what was said and of which day.
    case 'built': return a.label
    case 'photos': return a.count > 1 ? j('{{n}} photos brought', v) : j('1 photo brought', v)
    case 'heap': return a.label && a.count === 1 ? j('{{label}} came in. Look at it, or undo it', v) : a.label ? j('{{label}}: {{n}} things came in. Look at them, or undo it', v) : j('{{n}} things came in together. Look at them, or undo it', v)
    case 'documents': return a.count > 1 ? j('{{n}} documents brought', v) : j('Document brought: {{label}}', v)
    case 'scan': return j('Scan or document brought: {{label}}', v)
    case 'task': return j('New task: {{label}}', v)
    case 'asked': return j('New question: {{label}}', v)
    case 'asked-answered': return j('Question answered: {{label}}', v)
    case 'asked-silent': return j('Question closed, and nobody answered it: {{label}}', v)
    case 'asked-part': return j('Question closed, and not all of them answered it: {{label}}', v)
    case 'task-done': return j('Task done: {{label}}', v)
    case 'approved': return j('Approved: {{label}}', v)
    case 'changes': return j('Changes requested: {{label}}', v)
  }
}

/** Of everything, or of one project with room for more. */
/** What the building site says of a project is only read where that is on. */
const SiteActivity = page(() => import('./SiteActivity'), true)
export default function RealActivity({ project }: { project?: string } = {}) {
  return project && isSiteOn() ? <Suspense fallback={null}><SiteActivity project={project} /></Suspense> : <Lately project={project} />
}

export function Lately({ project, more }: { project?: string; more?: readonly Activity[] }) {
  const tx = useTx(), j = useJ(), o = useO(), r = useR(), round = useRoundOn()
  const all = useProjects(), log = useGateLog(), issues = useIssues(), { items } = useWork({ sample: false })
  const rows = useMemo(() => recentActivity(project
    ? { projects: all.filter((p) => p.id === project), log, issues: (issues ?? []).filter((i) => i.projectId === project), work: tasksOf(items, project), more }
    : { projects: all, log, issues: issues ?? [], work: items }, project ? 30 : undefined), [all, log, issues, items, project, more])
  if (!rows.length) return project ? <p className="text-[13px] text-[var(--text-dim)]">{j('Nothing has happened in this project yet.')}</p> : null
  const when = (at: string) => new Date(at).toLocaleString(wsLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return (
    <section aria-labelledby="lately" className={project ? '' : 'mt-8'} data-tour="activity" data-testid="real-activity">
      <SectionLabel id="lately">{tx('Recent activity')}</SectionLabel>
      <Panel>
        <ol className="divide-y divide-[var(--border)]">
          {rows.map((a, i) => (
            <li key={i}>
              <button type="button" onClick={() => openWorkspace(a.to)} className="w-full text-left px-4 py-2.5 min-h-[44px] flex flex-col sm:flex-row sm:items-baseline gap-x-4 gap-y-0.5 hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]">
                <span className="flex-1 min-w-0 text-[13.5px] [overflow-wrap:anywhere]">{words(j, o, r, a)}</span>
                <span className={`text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere] ${round ? 'sm:max-w-[45%]' : ''}`}>{[!project && a.project, a.by && actorName(a.by, a.at)].filter(Boolean).join(' · ')}</span>
                <time dateTime={a.at} className="shrink-0 sm:w-[112px] sm:text-right text-[12.5px] tabular-nums text-[var(--text-faint)]">{when(a.at)}</time>
              </button>
            </li>
          ))}
        </ol>
      </Panel>
    </section>
  )
}
