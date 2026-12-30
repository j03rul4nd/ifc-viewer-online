// What the issues ask for today, for the overview: late ones, and the ones the
// newest delivery says should change state, and the copy nobody has made. Only the user's own, never samples.

import { useMemo } from 'react'
import { ownOnly, tagOf } from '../../../../lib/workspace/share/number'
import { onlyHereText, useJ } from '../projects/strings'
import { useOwnProjects, useProjects } from '../../../../lib/workspace/projects/store'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { byUrgency, countedIn, isOpen, isOverdue, localDay, type Issue } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { backupDue, useLastBackup } from '../../../../lib/workspace/projects/last-backup'
import { wsLocale } from '../../i18n'
import { useChecks } from './shared'

const NONE: Issue[] = []
const titles = (l: readonly Issue[]): string => l.slice(0, 3).map((i) => `${tagOf(i)}${i.title}`).join(' · ') + (l.length > 3 ? '…' : '')

/** `said`: the ones a round is already asking about. */
export function useIssueAlerts(said?: ReadonlySet<string>): Array<{ id: string; title: string; why: string; to: string }> {
  const j = useJ(), all = useIssues() ?? NONE, projects = useOwnProjects(), example = useProjects().find((p) => p.example)?.id, /** Of an option that does not count nobody is warned here: these are numbers of the projects. */ issues = useMemo(() => countedIn(example ? all.filter((i) => i.projectId !== example) : all, projects).ours, [all, example, projects]), checks = useChecks(issues, projects), last = useLastBackup()
  return useMemo(() => {
    const today = localDay(), me = loadPerson().toLowerCase()
    const fixed = issues.filter((i) => isOpen(i) && checks.get(i.guid)?.state === 'fixed'), asked = (l: Issue[]) => (said?.size ? l.filter((i) => !said.has(i.guid)) : l)
    const back = issues.filter((i) => !isOpen(i) && checks.get(i.guid)?.state === 'still')
    // One that is fixed is not late, it only has to be closed.
    const late = issues.filter((i) => isOverdue(i, today) && !fixed.includes(i)).sort((a, b) => Number(b.assignee.toLowerCase() === me) - Number(a.assignee.toLowerCase() === me) || byUrgency(today)(a, b))
    const due = issues.filter((i) => isOpen(i) && i.due === today && !fixed.includes(i)).sort((a, b) => Number(b.assignee.toLowerCase() === me) - Number(a.assignee.toLowerCase() === me) || byUrgency(today)(a, b))
    const line = (id: string, title: string, l: Issue[], list = 'issues') => (l.length ? [{ id, title, why: titles(l), to: l.length === 1 ? `issues/${l[0].guid}` : list }] : [])
    return [
      ...line('issues-late', j('Overdue issues: {{n}}', { n: late.length }), late, 'issues?tab=overdue'),
      ...line('issues-today', j('Issues due today: {{n}}', { n: due.length }), due),
      ...line('issues-back', j('Marked as done but still failing in the newest delivery: {{n}}', { n: asked(back).length }), asked(back)),
      ...line('issues-fixed', j('Open issues already fixed in the newest delivery: {{n}}', { n: asked(fixed).length }), asked(fixed)),
      ...(backupDue(last, ownOnly([...projects, ...issues])) ? [{ id: 'backup', title: j('Back up your projects and issues'), why: `${onlyHereText(j)} ${last ? j('Last backup: {{date}}.', { date: new Date(last).toLocaleDateString(wsLocale()) }) : j('No backup yet.')}`, to: 'projects' }] : []),
    ]
  }, [issues, projects, last, checks, j, said])
}
