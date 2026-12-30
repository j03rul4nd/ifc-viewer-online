// One project's tasks, inside the project: write one, tick it, or open it. The
// same tasks as in Tasks, which keeps the filters, the board and the reviews.

import { inCompany } from '../../../../lib/workspace/share/number'
import { Panel, Quiet } from '../../ui'
import { useTx } from '../../i18n'
import { isOpen, setState, type WorkItem } from '../../../../lib/workspace/work/model'
import { Avatars } from '../../work/People'
import { Due, QuickAdd, reviewText } from '../../work/parts'
import type { Work } from '../../work/useWork'
import { openWorkspace } from '../MyChecklist'
import { useRoundOn } from '../round/on'
import { useJ } from './strings'

export const tasksOf = (items: readonly WorkItem[], projectId: string): WorkItem[] =>
  items.filter((i) => i.projectId === projectId || i.links.some((l) => l.type === 'project' && l.id === projectId))

const DONE_SHOWN = 5

export default function ProjectTasks({ work, projectId, closed }: { work: Work; projectId: string; closed?: boolean }) {
  const tx = useTx(), j = useJ(), round = useRoundOn()
  const mine = tasksOf(work.items, projectId)
  const open = mine.filter(isOpen).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9') || b.n - a.n)
  const allDone = mine.filter((i) => !isOpen(i)).sort((a, b) => b.updated.localeCompare(a.updated))
  const done = allDone.slice(0, DONE_SHOWN), hiddenDone = allDone.length - done.length
  return (
    <div data-testid="project-tasks">
      {!closed && <div className="mb-4"><QuickAdd work={work} projectId={projectId} /></div>}
      {mine.length === 0 ? <p className="text-[13px] text-[var(--text-dim)]">{j('No tasks in this project yet.')}</p> : (
        <Panel>
          <ul className="divide-y divide-[var(--border)]">
            {[...open, ...done].map((i) => (
              <li key={i.n} className="flex items-center gap-3 px-4">
                {/* A review is closed by whoever approves it, never by a tick here. */}
                {i.kind === 'task' && <input type="checkbox" className="w-4 h-4 shrink-0 accent-[var(--accent)]" checked={!isOpen(i)} onChange={() => work.commit((x) => setState(x, i.n, isOpen(i) ? 'done' : 'open', work.me))} aria-label={i.title} />}
                <button type="button" onClick={() => openWorkspace(`work/${i.n}`)} className="flex-1 min-w-0 min-h-[44px] py-2 text-left rounded-[4px] hover:underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                  <span className={`block text-[13.5px] [overflow-wrap:anywhere] ${isOpen(i) ? '' : 'line-through text-[var(--text-dim)]'}`}>{i.title}</span>
                  <span className="flex flex-wrap gap-x-2.5 text-[12px] text-[var(--text-dim)]">{!inCompany(i.projectId) && <span className="tabular-nums">#{i.n}</span>}{i.kind === 'review' && <span>{reviewText(tx, i)}</span>}<Due item={i} today={work.today} /></span>
                </button>
                <Avatars ids={i.kind === 'review' ? i.reviewers.map((r) => r.who) : i.assignees} max={3} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {(mine.length > 0 || round) && <div className="mt-3 flex flex-wrap items-center gap-3"><Quiet onClick={() => openWorkspace('work')}>{j('All tasks')}</Quiet>{hiddenDone > 0 && <span className="text-[12.5px] text-[var(--text-dim)]">{j('Done, not shown here: {{n}}', { n: hiddenDone })}</span>}</div>}
    </div>
  )
}
