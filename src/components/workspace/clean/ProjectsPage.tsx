// The projects, to be recognised at a glance: picture, name and how each one is.
// The table with the score, the backup and the archived ones are in "More". Only
// a copy that is missing is said on the page: without it something can be lost.

import { Suspense, useMemo, useState } from 'react'
import { backupDue, FIRST_COPY_DAYS, useLastBackup } from '../../../lib/workspace/projects/last-backup'
import { useIssues } from '../../../lib/workspace/issues/store'
import type { Project } from '../../../lib/workspace/projects/model'
import { wsLocale, useTx } from '../i18n'
import { page } from '../page'
import { MenuItem } from '../Pop'
import { useAccess } from '../roles'
import type { Note } from '../sections/projects/RealProjects'
import { onlyHereText, useJ } from '../sections/projects/strings'
import { ownOnly } from '../../../lib/workspace/share/number'
import { useReads } from '../sections/round/reads'
import { Primary, Banner, Empty, Head, Quiet, inputClass } from '../ui'
import { useBackupDialog } from './backup'
import More from './More'
import { byNeed, useStandings } from './ProjectCards'
import ProjectList from './ProjectList'
import { useW } from './strings'

const FromCompany = page(() => import('../sections/company/FromCompany')), NewVersion = page(() => import('../sections/round/NewVersion')), PhotosOnMap = page(() => import('../sections/site/photo-map/MapButton'))
/** With less, they are all in sight and nobody has to search. */
const MANY = 8
export default function ProjectsPage({ projects, onNew, onTable, ...note }: Note & { projects: Project[]; onNew: () => void; /** The same in a table, with the score of each one. */ onTable: () => void }) {
  const tx = useTx(), j = useJ(), w = useW(), adds = useAccess().can('version.upload'), [q, setQ] = useState(''), [old, setOld] = useState(false)
  const archived = projects.filter((p) => p.archived), live = useMemo(() => projects.filter((p) => !p.archived), [projects]), reads = useReads(live)
  const showOld = old && archived.length > 0, all = useStandings(showOld ? archived : live, reads), words = q.toLowerCase().trim()
  const list = all.filter(({ p }) => !words || `${p.name} ${p.client} ${p.discipline}`.toLowerCase().includes(words)).sort(byNeed)
  const last = useLastBackup(), issues = useIssues() ?? [], { ask, dialog } = useBackupDialog(note), mine = projects.filter((p) => !p.example), example = projects.find((p) => p.example)?.id
  const bare = mine.length > 0 && mine.every((p) => !p.deliveries.length)
  const due = backupDue(last, ownOnly([...mine, ...issues.filter((i) => i.projectId !== example)]), Date.now(), FIRST_COPY_DAYS)
  return (
    <div data-testid="projects-page">
      <Head title={tx('Projects')} help="projects" action={<>
        {/* Jobs of tasks and photos: "New version" says nothing to who has never had a first one. */}
        {adds && bare && <Primary className="!h-[44px] sm:!h-[34px] order-first sm:order-none" onClick={onNew}>{tx('New project')}</Primary>}
        {adds && <Suspense fallback={null}><NewVersion mine={bare} quiet={bare} /></Suspense>}
        <More>{(close) => <>
          {adds && !bare && <MenuItem onClick={() => { close(); onNew() }}>{tx('New project')}</MenuItem>}
          <Suspense fallback={null}><PhotosOnMap menu={close} /></Suspense>
          <MenuItem onClick={() => { close(); ask() }}>{w('Backup copies')}</MenuItem>
          <MenuItem onClick={() => { close(); onTable() }}>{w('See as a table, with the score')}</MenuItem>
          {archived.length > 0 && <MenuItem onClick={() => { close(); setOld(!showOld) }}>{showOld ? j('Show active') : j('Show archived ({{n}})', { n: archived.length })}</MenuItem>}
        </>}</More>
      </>} />
      <Suspense fallback={null}><FromCompany /></Suspense>
      {note.note && !dialog && <Banner tone="info" title={note.note} action={<Quiet onClick={() => note.onNote(null)}>{tx('Close')}</Quiet>} />}
      {due && !dialog && <Banner tone="warn" title={onlyHereText(j)} action={<Quiet onClick={ask}>{w('Make a copy')}</Quiet>}>{last ? j('Last backup: {{date}}.', { date: new Date(last).toLocaleDateString(wsLocale()) }) : j('No backup yet.')}</Banner>}
      {all.length > MANY && <input data-tour="project-search" type="search" aria-label={tx('Search projects')} placeholder={tx('Search by project or client')} className={`${inputClass} !h-[44px] sm:!h-[38px] mb-5 sm:max-w-[320px]`} value={q} onChange={(e) => setQ(e.target.value)} />}
      {showOld && <p className="mb-3 text-[14px] text-[var(--text-dim)]">{w('Archived')}</p>}
      <div data-tour="project-list">{list.length ? <ProjectList list={list} versions={reads.versions} /> : words ? <Empty title={tx('No project matches')} body={tx('Nothing called “{{q}}”. Check the spelling or search by client.', { q })} /> : <p className="text-[15px]">{w('They are all archived.')}</p>}</div>
      {dialog}
    </div>
  )
}
