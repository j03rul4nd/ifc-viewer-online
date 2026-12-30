// Issues: the user's own, or the sample team until there is something of theirs.

import { useEffect, useRef, useState } from 'react'
import type { SectionProps } from '../registry'
import { Banner, NAV_EVENT, Head, Quiet, Primary, Skeleton } from '../ui'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useIssues } from '../../../lib/workspace/issues/store'
import { issueKeyOf } from '../../../lib/workspace/work/work-all'
import TeamIssues from './team/TeamIssues'
import { useTeamTx } from './team/i18n'
import { useJ } from './projects/strings'
import RealIssues from './issues/RealIssues'
import NewIssue from './issues/NewIssue'
import { ImportBcf } from './issues/BcfDialogs'
import { goToIssue, issueInUrl } from './issues/shared'
import { workOfIssues } from './all-work/address'
import { openWorkspace } from './MyChecklist'
import { useRoundOn } from './round/on'
import { isIt } from '../../../lib/workspace/share/number'

/** With the round on there is one list, Work, and this address opens it. The page of one issue, with its model, stays here; to close it is to be back in the list, with it open. */
function OneIssue() {
  const tt = useTeamTx(), issues = useIssues(), projects = useProjects(), [n, setN] = useState(issueInUrl), [was, setWas] = useState(n), there = issues?.some((i) => isIt(i, n)), had = useRef(false)
  if (there) had.current = true
  useEffect(() => {
    const on = (): void => { if (/\/workspace\/issues(\/|$)/.test(location.pathname)) setN((x) => { if (x) setWas(x); return issueInUrl() }) }
    addEventListener('popstate', on); addEventListener(NAV_EVENT, on)
    return () => { removeEventListener('popstate', on); removeEventListener(NAV_EVENT, on) }
  }, [])
  useEffect(() => { if (issues && !there) { const i = issues.find((x) => isIt(x, was)); openWorkspace(workOfIssues(location.search, i ? issueKeyOf(i) : n && !had.current && !/^\d+$/.test(n) ? issueKeyOf({ guid: n }) : undefined), true) } }, [issues, there, was, n])
  return issues && there ? <RealIssues alone issues={issues} projects={projects} /> : <><Head title={tt('Issues')} /><Skeleton rows={4} /></>
}

export default function IssuesHome(props: SectionProps) { return useRoundOn() ? <OneIssue /> : <Before {...props} /> }

function Before(props: SectionProps) {
  const tt = useTeamTx(), j = useJ()
  const issues = useIssues(), projects = useProjects()
  const [dialog, setDialog] = useState<'new' | 'import' | null>(null)
  if (!issues) return <><Head title={tt('Issues')} help="issues" /><Skeleton rows={4} /></>
  // An empty workspace shows no samples; one with projects of its own neither.
  if (issues.length || projects.length || props.data.projects.length === 0) return <RealIssues issues={issues} projects={projects} />
  return (
    <>
      <Banner tone="info" title={j('These issues are a sample. Create your own and they go away.')} action={<span className="flex flex-wrap gap-2"><Quiet onClick={() => setDialog('import')}>{tt('Import BCF')}</Quiet><Primary onClick={() => setDialog('new')}>{j('Create my first issue')}</Primary></span>} />
      <TeamIssues {...props} />
      {dialog === 'new' && <NewIssue projects={projects} issues={issues} onClose={() => setDialog(null)} onCreated={(n) => { setDialog(null); goToIssue(String(n)) }} />}
      {dialog === 'import' && <ImportBcf projects={projects} onClose={() => setDialog(null)} onDone={() => setDialog(null)} />}
    </>
  )
}
