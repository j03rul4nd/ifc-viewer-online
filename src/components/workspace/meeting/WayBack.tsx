// While a meeting of this project goes on, its pages say so: something was opened
// from it, and there is a way back to the point where it was.

import { useEffect, useState } from 'react'
import { AGENDA_KEY, keptOf } from '../../../lib/workspace/meeting/kept'
import { isStale } from '../../../lib/workspace/meeting/past'
import { openWorkspace } from '../sections/MyChecklist'
import { Quiet } from '../ui'
import { meetingPath } from './path'
import { useM } from './strings'

const goes = (id: string): boolean => { const g = keptOf(id).going; return !!g && !isStale(g) && g.seen.length > 0 }
export default function WayBack({ project }: { project: string }) {
  const m = useM(), [on, setOn] = useState(() => goes(project))
  // Ended in another tab, or left for hours with this page open.
  useEffect(() => { const look = (): void => setOn(goes(project)), of = (e: StorageEvent): void => { if (e.key === AGENDA_KEY) look() }; look(); addEventListener('storage', of); addEventListener('focus', look); return () => { removeEventListener('storage', of); removeEventListener('focus', look) } }, [project])
  if (!on) return null
  return <div role="status" data-testid="meeting-goes" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-[var(--surface-2)] px-4 py-2 text-[13.5px]"><span className="min-w-0 flex-1">{m('The meeting goes on.')}</span><Quiet onClick={() => openWorkspace(meetingPath(project, true))}>{m('Back to the meeting')}</Quiet></div>
}
