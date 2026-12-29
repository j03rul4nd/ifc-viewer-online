// The people of the company, while files are being dragged over any page: let
// them go on somebody and they are theirs. It listens before the page does,
// because many pages take files of their own, and stands over none of them.

import { useEffect, useState } from 'react'
import { togetherNow, useTogether } from '../../../lib/workspace/live/together'
import { lastOnes, likely, passedTo } from '../../../lib/workspace/pass/likely'
import { pass } from '../../../lib/workspace/pass/outbox'
import { grab, hasFiles, type Grabbed } from '../sections/round/grab'
import Face, { firstName } from './Face'
import { useG } from './strings'

/** No dragover for this long: they left the window, or were let go. */
const GONE_MS = 250
export default function Faces({ projectOpen, filesOf }: { projectOpen: () => string | undefined; filesOf: (g: Grabbed, photos?: boolean) => Promise<File[]> }) {
  const g = useG(), { on, people, me, who } = useTogether(), [over, setOver] = useState(false), [at, setAt] = useState(''), ready = on && people.length > 1
  useEffect(() => {
    if (!ready) return
    let last: ReturnType<typeof setTimeout> | undefined
    const end = (): void => { clearTimeout(last); setOver(false); setAt('') }
    const drag = (e: DragEvent): void => { if (!hasFiles(e.dataTransfer)) return; clearTimeout(last); last = setTimeout(end, GONE_MS); setOver(true); setAt((e.target as Element | null)?.closest?.<HTMLElement>('[data-pass-to]')?.dataset.passTo ?? '') }
    addEventListener('dragover', drag, true); addEventListener('drop', end, true)
    return () => { clearTimeout(last); removeEventListener('dragover', drag, true); removeEventListener('drop', end, true) }
  }, [ready])
  if (!ready || !over) return null
  const project = projectOpen(), give = async (to: string, dt: DataTransfer): Promise<void> => {
    const files = await filesOf(grab(dt), true); if (!files.length || !togetherNow().on) return
    passedTo([to]); await pass({ to: [to], files, things: project ? [{ thing: { kind: 'project', project }, title: '' }] : [] })
  }
  return (
    <div className="fixed z-[61] inset-x-4 bottom-6 flex justify-center pointer-events-none" data-testid="faces">
      <div className="flex items-center gap-2 rounded-[12px] border border-[var(--border-control)] bg-[var(--surface)] p-2.5 pl-4 shadow-lg">
        <p className="text-[15px] font-medium mr-1">{g('Pass it to')}</p>
        <ul className="flex gap-2">{likely(people, me, { project, who, last: lastOnes() }).slice(0, 6).map((p) => (
          <li key={p.id}><div data-pass-to={p.id} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }} onDrop={(e) => { e.preventDefault(); void give(p.id, e.dataTransfer) }}
            className={`pointer-events-auto w-[104px] rounded-[12px] border-2 px-2 py-2.5 text-center [&_*]:pointer-events-none transition-colors ${at === p.id ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))]' : 'border-transparent bg-[var(--surface-2)]'}`}>
            <Face name={p.name} size={44} /><span className="mt-1 block truncate text-[13px] font-medium">{firstName(p.name)}</span></div></li>))}</ul>
      </div>
    </div>
  )
}
