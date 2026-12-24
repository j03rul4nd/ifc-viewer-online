// One project in one file, for somebody else: its versions with their IFC, what
// was decided, its issues and its photos. There is no server in the middle: who
// opens it has their own from then on, and opening the other's joins both.

import { useState } from 'react'
import { makeFullBackup } from '../../../../lib/workspace/projects/full-backup'
import type { Project } from '../../../../lib/workspace/projects/model'
import { localDayOf } from '../../../../lib/site/local-date'
import { useTx } from '../../i18n'
import { Dialog, Primary, Quiet } from '../../ui'
import { lacksText, save } from '../projects/RealProjects'
import { useJ } from '../projects/strings'
import { useR } from './strings'

type State = 'ready' | 'busy' | { ok: boolean; text: string }

export default function GiveCopy({ project, onClose }: { project: Project; onClose: () => void }) {
  const r = useR(), j = useJ(), tx = useTx(), [state, setState] = useState<State>('ready')
  const make = async (): Promise<void> => {
    setState('busy')
    try {
      const b = await makeFullBackup(undefined, project.id)
      if (!b) { setState({ ok: false, text: r('It does not fit in one file: it is more than 3.9 GB.') }); return }
      const name = `${project.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').slice(0, 80)} ${localDayOf(b.at)}.zip`
      save(name, b.blob, 'application/zip')
      // What could not go in is said: they will count on it being whole.
      const lost = [b.missing && r('This browser did not let us read {{list}}: they are not in it.', { list: lacksText(j, b.missing) }), b.hollow && r('Without these IFC files, that are no longer in this browser: {{list}}.', { list: b.hollow.slice(0, 3).join(', ') + (b.hollow.length > 3 ? ` +${b.hollow.length - 3}` : '') }), !!b.photosLeft && r('{{n}} photos go without their original: there was no room.', { n: b.photosLeft }), !!b.left && r('{{n}} clash pictures or comparisons did not fit. They are made again when it is opened.', { n: b.left })].filter(Boolean)
      setState({ ok: true, text: [r('Saved in your downloads: {{name}}.', { name }), ...lost].join(' ') })
    } catch { setState({ ok: false, text: j('The copy could not be made. Nothing changed.') }) }
  }
  const done = typeof state === 'object' ? state : null
  return (
    <Dialog title={r('Give this project to somebody')} onClose={onClose} footer={done?.ok
      ? <><Quiet onClick={() => void make()}>{r('Make it again')}</Quiet><Primary onClick={onClose}>{r('Close')}</Primary></>
      : <><Quiet onClick={onClose}>{tx('Cancel')}</Quiet><Primary disabled={state === 'busy'} onClick={() => void make()}>{state === 'busy' ? j('Preparing the copy…') : r('Make the file')}</Primary></>}>
      <p className="text-[14px] leading-relaxed">{r('One file with everything of this project: its versions with their IFC, what was decided, the issues, the photos and the plans. Nothing of your other projects.')}</p>
      <p className="mt-3 text-[14px] leading-relaxed">{r('Whoever receives it opens it in “{{page}}”, with “{{button}}”. From then on each one has their own: to join the work of both, open the file of the other one the same way. What is here stays.', { page: tx('Projects'), button: j('Restore a backup') })}</p>
      <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-dim)]">{r('The photos go with the place where they were taken. Give it only to somebody who may see it all.')}</p>
      {done && <p role={done.ok ? 'status' : 'alert'} className={`mt-4 text-[14px] ${done.ok ? '' : 'text-[var(--danger)]'}`}>{done.text}</p>}
    </Dialog>
  )
}
