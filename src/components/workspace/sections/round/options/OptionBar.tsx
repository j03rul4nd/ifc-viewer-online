// On the page of a version of an option: that it does not count, and the way to
// decide. A file can come in as an option and be the next version: it says how.

import { Suspense, useState } from 'react'
import { Quiet } from '../../../ui'
import { page } from '../../../page'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { isOption, officialOf } from '../../../../../lib/workspace/projects/lines'
import { openWorkspace } from '../../MyChecklist'
import { useR } from '../strings'
import BackOut from './BackOut'
import { Link } from './Cell'
import { laneOf } from './lanes'
import { optionsPath } from './path'
import { useO } from './strings'
import { isChosen, versionState } from './undone'
import { cap, endText, fromText, letterText } from './words'

const ChooseDialog = page(() => import('./ChooseDialog'), true)
export default function OptionBar({ project, d, onOffer }: { project: Project; d: Delivery; onOffer?: (open: (() => void) | null) => void }) {
  const o = useO(), r = useR(), [open, setOpen] = useState(false), stream = streamOf(d)
  if (!isOption(stream)) return <BackOut project={project} d={d} onOffer={onOffer} />
  const l = laneOf(project, stream), base = officialOf(stream), last = l.last?.id === d.id
  return (
    <div data-testid="option-bar" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="flex-1 min-w-[220px] [overflow-wrap:anywhere]">
        <p className="text-[15px] font-medium">{l.state === 'open' ? o('{{option}} is being studied: it does not count for the project.', { option: letterText(r, l) }) : `${letterText(r, l)}: ${versionState(o, l, d)}`}</p>
        <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{l.state === 'open' || (l.state === 'chosen' && !isChosen(l, d)) ? cap([l.line?.name && `«${l.line.name}»`, l.line?.who, fromText(o, l)].filter(Boolean).join(' · ')) : endText(o, l, project, r)}</p>
        {l.state === 'open' && last && l.versions.length === 1 && latestIn(project, base) && <Link onClick={() => setOpen(true)}>{o('It was the next version, and not an option')}</Link>}
      </div>
      {l.state === 'open' && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(optionsPath(project.id, base))}>{o('Compare it and decide')}</Quiet>}
      {open && <Suspense fallback={null}><ChooseDialog project={project} stream={stream} onClose={() => setOpen(false)} /></Suspense>}
    </div>
  )
}
