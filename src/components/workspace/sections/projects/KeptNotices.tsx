// What this browser lost or could not read, said over any page, with the way
// out. Nothing is ever put right or left behind in silence.

import { useEffect, useState } from 'react'
import { Banner, Quiet } from '../../ui'
import { apart, apartText, dropApart, onApart, type Apart } from '../../../../lib/workspace/keep/keep'
import { forgetCut, useComing } from '../../../../lib/workspace/keep/coming'
import { isCleared, useRestored } from '../../../../lib/workspace/keep/state'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { isRoundOn } from '../../../../lib/workspace/round/flag'
import { useRoundOn } from '../round/on'
import { openWorkspace } from '../MyChecklist'
import { useTx } from '../../i18n'
import { useJ } from './strings'

/** As each page is called in the menu. */
const WHAT: Record<string, string> = {
  'ifc:workspace-projects:v1': 'Projects', 'ifc:workspace-cde:v1': 'Files', 'ifc:workspace-work:v1': 'Tasks',
  'ifc:workspace-file-scenes:v1': 'Scenes', 'ifc:workspace-rules:v1': 'Rules',
}
const tall = '!h-[44px] sm:!h-[32px]'

function download(x: Apart): void {
  const url = URL.createObjectURL(new Blob([apartText(x.id)], { type: 'text/plain' })), a = document.createElement('a')
  a.href = url; a.download = `${x.key.replace(/[^\w-]+/g, '-')}-${x.at.slice(0, 10)}.txt`; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
/** The button of the projects page, from anywhere. */
const restore = (): void => { const input = document.getElementById('projects-backup'); if (input) input.click(); else openWorkspace(isRoundOn() ? 'projects?backup=1' : 'projects') }

export default function KeptNotices() {
  const j = useJ(), tx = useTx(), rounds = useRoundOn(), [list, setList] = useState(apart), projects = useProjects(), issues = useIssues(), back = useRestored(), [cleared, setCleared] = useState(false), coming = useComing()
  useEffect(() => onApart(() => setList((was) => { const now = apart(); return now.map((x) => x.id).join() === was.map((x) => x.id).join() ? was : now })), [])
  useEffect(() => {
    if (!rounds) return
    let live = true
    void isCleared(projects).then((x) => { if (live) setCleared(x) })
    return () => { live = false }
  }, [rounds, projects, issues, back])
  return (
    <>
      {coming.now !== null && <Banner tone="info" title={j('Restoring the copy: {{n}} %', { n: coming.now })}>{j('Do not close this page yet. The projects are on the list already, and their files and photos are still coming.')}</Banner>}
      {coming.cut && <Banner tone="danger" title={j('A copy was left half restored')} action={<><Quiet className={tall} onClick={restore}>{j('Restore a backup')}</Quiet><Quiet className={tall} onClick={forgetCut}>{j('Leave it so')}</Quiet></>}>{coming.cut === '-' ? j('The page was closed before it ended. Restore the same copy again: what is missing comes, and what is here does not change.') : j('The page was closed before {{name}} ended. Restore it again: what is missing comes, and what is here does not change.', { name: coming.cut })}</Banner>}
      {list.map((x) => (
        <Banner key={x.id} tone={x.what === 'back' ? 'info' : 'danger'}
          title={j(x.what === 'back' ? 'A list was damaged and is whole again: {{what}}' : x.what === 'part' ? 'Part of a list could not be read: {{what}}' : 'A list could not be read: {{what}}', { what: WHAT[x.key] ? tx(WHAT[x.key]) : j('What was published') })}
          action={<>{x.what === 'bad' && x.key === 'ifc:workspace-projects:v1' && <Quiet className={tall} onClick={restore}>{j('Restore a backup')}</Quiet>}<Quiet className={tall} onClick={() => download(x)}>{j('Download the damaged list')}</Quiet><Quiet className={tall} onClick={() => dropApart(x.id)}>{j(x.what === 'back' ? 'Got it' : 'Delete the damaged list')}</Quiet></>}>
          {j(x.what === 'back' ? 'It came back from the copy this browser keeps.' : 'It is kept apart as it was, and nothing was written over it.')}
        </Banner>
      ))}
      {rounds && cleared && (
        <Banner tone="danger" title={j('What this browser kept of your projects was deleted')} action={<Quiet className={tall} onClick={restore}>{j('Restore a backup')}</Quiet>}>
          {j('The list of projects and versions is here. Their files, problems, issues and decisions are not. A backup brings back what it has; the file of a version, dropped again, brings back its problems.')}
        </Banner>
      )}
    </>
  )
}
