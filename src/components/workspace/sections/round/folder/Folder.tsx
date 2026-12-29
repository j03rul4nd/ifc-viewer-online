// The watched folder, in a project: its entry under "More", which says what it
// watches and since when, and the one line that asks for something.

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Quiet, fmtInt } from '../../../ui'
import { useProjects } from '../../../../../lib/workspace/projects/store'
import type { Project } from '../../../../../lib/workspace/projects/model'
import type { Entry } from '../../../../../lib/workspace/round/folder'
import { useLines } from '../session'
import { useF, type Ft } from './strings'
import { add, canWatch, goOn, notThese, pendingOf, stop, useFolders, watchFolder, type Watched } from './watch'

const tap = '!h-[44px] sm:!h-[34px]'
/** More than these are not a delivery: it is a folder where everything is kept. */
export const MANY = 50

export function FolderItem({ project }: { project: Project }) {
  const { f, lang } = useF(), w = useFolders().get(project.id), [open, setOpen] = useState(false), [said, setSaid] = useState('')
  const press = async (): Promise<void> => {
    if (w || !canWatch()) { setSaid(w ? '' : f('This browser cannot do it: drop the files here.')); setOpen(!open); return }
    const r = await watchFolder(project.id)
    setSaid(r === 'failed' ? f('The folder could not be opened. Choose it again.') : ''); setOpen(r !== 'no')
  }
  return <>
    <button type="button" aria-expanded={open} onClick={() => void press()} data-testid="folder-item" className="w-full min-h-[44px] sm:min-h-[34px] px-3 py-1.5 flex items-center gap-2.5 text-left text-[13px] hover:bg-[var(--surface-2)] focus-visible:bg-[var(--surface-2)] focus-visible:[box-shadow:inset_0_0_0_2px_var(--menu-ring,transparent)] focus-visible:outline-none">
      <span className="flex-1 min-w-0">{f('Watch a folder')}</span>{w && <ChevronDown aria-hidden size={14} className={`shrink-0 text-[var(--text-dim)] ${open ? 'rotate-180' : ''}`} />}
    </button>
    {open && <div role="status" className="px-3 pt-1 pb-3 text-[13px] [overflow-wrap:anywhere]" data-testid="folder-panel">
      {said ? <p>{said}</p> : w && <>
        <p>{w.state === 'off' ? f('The folder “{{folder}}” is not being watched', { folder: w.folder }) : w.state === 'gone' ? f('The folder “{{folder}}” is not where it was: it was moved, renamed or deleted', { folder: w.folder }) : f('Watching “{{folder}}” while this page or Today is open. Nothing goes in by itself.', { folder: w.folder })}</p>
        {w.at && <p className="mt-1 text-[var(--text-dim)] tabular-nums">{f('Last look: {{time}}', { time: new Date(w.at).toLocaleTimeString(lang) })}</p>}
        <Quiet className={`mt-2.5 ${tap}`} onClick={() => { setOpen(false); void stop(project.id) }}>{f('Stop watching')}</Quiet>
      </>}
    </div>}
  </>
}

/** What has arrived, in one line: here and in Today. */
export const arrivedText = (f: Ft, w: Pick<Watched, 'folder'>, l: readonly Entry[]): string => (l.length === 1 ? f('{{name}} has arrived in “{{folder}}”', { name: l[0].name, folder: w.folder }) : f('{{n}} files have arrived in “{{folder}}”', { n: fmtInt(l.length), folder: w.folder }))
export const namesText = (l: readonly Entry[]): string => l.slice(0, 3).map((e) => e.name).join(' · ') + (l.length > 3 ? ` +${fmtInt(l.length - 3)}` : '')

function Line({ title, more, children }: { title: string; more?: string; children: React.ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3" data-testid="folder-line">
    <div className="flex-1 basis-[260px] min-w-0 text-[14px] [overflow-wrap:anywhere]"><p className="font-medium">{title}</p>{more && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{more}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
}

export function FolderLine({ project }: { project: Project }) {
  const { f } = useF(), w = useFolders().get(project.id), projects = useProjects(), queue = useLines(), [failed, setFailed] = useState(false)
  if (!w) return null
  const { id, folder } = w, news = pendingOf(w, projects, queue), one = news.length === 1
  if (w.state === 'off') return <Line title={f('The folder “{{folder}}” is not being watched', { folder })}><Quiet className={tap} onClick={() => void goOn(id)}>{f('Go on')}</Quiet><Quiet className={tap} onClick={() => void stop(id)}>{f('Stop watching')}</Quiet></Line>
  if (w.state === 'gone') return <Line title={f('The folder “{{folder}}” is not where it was: it was moved, renamed or deleted', { folder })} more={failed ? f('The folder could not be opened. Choose it again.') : undefined}><Quiet className={tap} onClick={() => void watchFolder(id).then((r) => setFailed(r === 'failed'))}>{f('Choose it again')}</Quiet><Quiet className={tap} onClick={() => void stop(id)}>{f('Stop watching')}</Quiet></Line>
  return <div role="status" className="empty:hidden">
    {news.length > 0 && <Line title={arrivedText(f, w, news)} more={news.length > MANY ? f('They are too many to add at once: drop here the ones you want.') : one ? undefined : namesText(news)}>
      {news.length <= MANY && <Quiet className={tap} onClick={() => void add(id, news)}>{one ? f('Add it') : f('Add them')}</Quiet>}
      <Quiet className={tap} onClick={() => void notThese(id, news)}>{one ? f('Not this one') : f('Not these')}</Quiet>
    </Line>}
    {w.odd.length > 0 && <Line title={f('{{name}}, in “{{folder}}”, is not a complete IFC. Export it or copy it again.', { name: namesText(w.odd), folder })}><Quiet className={tap} onClick={() => void notThese(id, w.odd)}>{w.odd.length === 1 ? f('Not this one') : f('Not these')}</Quiet></Line>}
  </div>
}
