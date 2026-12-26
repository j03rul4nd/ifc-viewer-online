// "Its story", beside the element that is being looked at. It opens in a panel
// at the side, over nothing that moves: the camera stays where it is.

import { Suspense, useState } from 'react'
import { page } from '../../../page'
import { History } from 'lucide-react'
import { originStream, type Issue } from '../../../../../lib/workspace/issues/model'
import { officialStreams } from '../../../../../lib/workspace/projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { idsIn, streamsOf } from '../../../../../lib/workspace/round-clash/pairs'
import type { Look } from '../view'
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

/** An element of an issue, from the version the issue was made in. Without a discipline nobody can say which model it is of: nothing is offered. */
export function StoryOfIssue({ project: p, issue: i, g }: { project: Project; issue: Issue; g: string }) {
  const s = i.origin ? originStream(i.origin, p) : i.clash ? streamsOf(i.clash.pairs).find((x) => idsIn(i.clash!.pairs, x).includes(g)) : officialStreams(p).length === 1 ? officialStreams(p)[0] : undefined
  const id = i.origin?.deliveryId ?? (s === undefined ? undefined : i.clash?.versions?.[s]), d = s === undefined ? undefined : p.deliveries.find((x) => x.id === id && streamOf(x) === s) ?? latestIn(p, s)
  return d && g ? <StoryButton project={p} d={d} g={g} unseen /> : null
}

/** Of what the 3D shows: only when it is one element. */
export default function StoryLink({ project, look, now, before }: { project: Project; look: Look | null; now: Delivery | undefined; before: Delivery | undefined }) {
  const one = !look ? null : look.now.length === 1 && now ? { g: look.now[0], d: now } : !look.now.length && look.before.length === 1 && before ? { g: look.before[0], d: before } : null
  return one && one.g ? <StoryButton project={project} d={one.d} g={one.g} className="mt-1" /> : null
}
