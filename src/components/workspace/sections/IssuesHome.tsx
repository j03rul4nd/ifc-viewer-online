// Issues: the user's own, or the sample team until there is something of theirs.

import { useState } from 'react'
import type { SectionProps } from '../registry'
import { Banner, Head, Quiet, Primary, Skeleton } from '../ui'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useIssues } from '../../../lib/workspace/issues/store'
import TeamIssues from './team/TeamIssues'
import { useTeamTx } from './team/i18n'
import { useJ } from './projects/strings'
import RealIssues from './issues/RealIssues'
import NewIssue from './issues/NewIssue'
import { ImportBcf } from './issues/BcfDialogs'
import { goToIssue } from './issues/shared'

export default function IssuesHome(props: SectionProps) {
  const tt = useTeamTx(), j = useJ()
  const issues = useIssues(), projects = useProjects()
  const [dialog, setDialog] = useState<'new' | 'import' | null>(null)
  if (!issues) return <><Head title={tt('Issues')} /><Skeleton rows={4} /></>
  // An empty workspace shows no samples; one with projects of its own neither.
  if (issues.length || projects.length || props.data.projects.length === 0) return <RealIssues issues={issues} projects={projects} />
  return (
    <>
      <Banner tone="info" title={j('These issues are a sample. Create your own and they go away.')} action={<span className="flex flex-wrap gap-2"><Quiet onClick={() => setDialog('import')}>{tt('Import BCF')}</Quiet><Primary onClick={() => setDialog('new')}>{j('Create my first issue')}</Primary></span>} />
      <TeamIssues {...props} />
      {dialog === 'new' && <NewIssue projects={projects} issues={issues} onClose={() => setDialog(null)} onCreated={(n) => { setDialog(null); goToIssue(n) }} />}
      {dialog === 'import' && <ImportBcf projects={projects} issues={issues} onClose={() => setDialog(null)} onDone={() => setDialog(null)} />}
    </>
  )
}
