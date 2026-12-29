// "Its story", beside the element that is being looked at. It opens in a panel
// at the side, over nothing that moves: the camera stays where it is.

import { Suspense, useState } from 'react'
import { page } from '../../../page'
import { History } from 'lucide-react'
import { streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import type { Look } from '../view'
import What from '../../../what/What'
import { useQ } from '../../../what/strings'
import { useH } from './strings'

const StoryPanel = page(() => import('./StoryPanel'))

/** For one element, by the version it is pressed in. */
export function StoryButton({ project, d, g, unseen, className = '' }: { project: Project; d: Delivery; g: string; /** Nobody says that it is in that version. */ unseen?: true; className?: string }) {
  const h = useH(), [open, setOpen] = useState(false)
  return <>
    <button type="button" aria-expanded={open} data-testid="story-open" onClick={() => setOpen(!open)} className={`self-start inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[32px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${className}`}><History aria-hidden size={14} />{h('Its story')}</button>
    {open && <Suspense fallback={null}><StoryPanel project={project} stream={streamOf(d)} at={d.id} g={g} unseen={unseen} onClose={() => setOpen(false)} /></Suspense>}
  </>
}

/** Of what the 3D shows: only when it is one element. */
export default function StoryLink({ project, look, now, before }: { project: Project; look: Look | null; now: Delivery | undefined; before: Delivery | undefined }) {
  const one = !look ? null : look.now.length === 1 && now ? { g: look.now[0], d: now } : !look.now.length && look.before.length === 1 && before ? { g: look.before[0], d: before } : null
  const q = useQ()
  return one && one.g ? <div className="mt-1 flex flex-wrap items-center gap-x-4"><What key={one.g} of={{ kind: 'element', project, delivery: one.d, el: { g: one.g, n: '', c: '' } }} className="min-h-[44px] lg:min-h-[32px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]">{q('What is this?')}</What><StoryButton project={project} d={one.d} g={one.g} /></div> : null
}
