// Overview, with projects of one's own: what happened lately, each line a way
// to the place where it happened.

import { useMemo } from 'react'
import { Panel, SectionLabel } from '../ui'
import { useTx, wsLocale } from '../i18n'
import { actorName } from '../work/roster'
import { useWork } from '../work/useWork'
import { openWorkspace } from './MyChecklist'
import { useRoundOn } from './round/on'
import { useJ, type Jt } from './projects/strings'
import { tasksOf } from './projects/ProjectTasks'
import { recentActivity, type Activity } from '../../../lib/workspace/projects/activity'
import { useGateLog } from '../../../lib/workspace/projects/gate'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useIssues } from '../../../lib/workspace/issues/store'

function words(j: Jt, a: Activity): string {
  const v = { label: a.label, n: a.count, s: a.score ?? 0 }
  switch (a.kind) {
    case 'delivery': return `${j('{{label}} checked: score {{s}}', v)}${a.change ? ` (${a.change > 0 ? '+' : '−'}${Math.abs(a.change)})` : ''}`
    case 'published': return j('{{label}} published', v)
    case 'withdrawn': return j('{{label}} withdrawn', v)
    case 'issue': return a.count > 1 ? j('{{n}} new issues', v) : j('New issue: {{label}}', v)
    case 'issue-resolved': return a.count > 1 ? j('{{n}} issues resolved', v) : j('Issue resolved: {{label}}', v)
    case 'task': return j('New task: {{label}}', v)
    case 'task-done': return j('Task done: {{label}}', v)
    case 'approved': return j('Approved: {{label}}', v)
    case 'changes': return j('Changes requested: {{label}}', v)
  }
}

/** Of everything, or of one project with room for more. */
export default function RealActivity({ project }: { project?: string } = {}) {
  const tx = useTx(), j = useJ(), round = useRoundOn()
  const all = useProjects(), log = useGateLog(), issues = useIssues(), { items } = useWork({ sample: false })
  const rows = useMemo(() => recentActivity(project
    ? { projects: all.filter((p) => p.id === project), log, issues: (issues ?? []).filter((i) => i.projectId === project), work: tasksOf(items, project) }
    : { projects: all, log, issues: issues ?? [], work: items }, project ? 30 : undefined), [all, log, issues, items, project])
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
                <span className="flex-1 min-w-0 text-[13.5px] [overflow-wrap:anywhere]">{words(j, a)}</span>
                <span className={`text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere] ${round ? 'sm:max-w-[45%]' : ''}`}>{[!project && a.project, a.by && actorName(a.by)].filter(Boolean).join(' · ')}</span>
                <time dateTime={a.at} className="shrink-0 sm:w-[112px] sm:text-right text-[12.5px] tabular-nums text-[var(--text-faint)]">{when(a.at)}</time>
              </button>
            </li>
          ))}
        </ol>
      </Panel>
    </section>
  )
}
