// One line where the discipline is: there is something to decide, and the way to it.

import { ArrowRight } from 'lucide-react'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { openWorkspace } from '../../MyChecklist'
import { useR } from '../strings'
import { optionsPath } from './path'
import { useO } from './strings'
import { nameText } from './words'

export default function WaitingLine({ project: p, stream, tried }: { project: Project; stream: string; tried: readonly string[] }) {
  const r = useR(), o = useO()
  return <button type="button" data-testid="options-waiting" onClick={() => openWorkspace(optionsPath(p.id, stream))} className="mt-1 inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[28px] text-left text-[13.5px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="min-w-0 [overflow-wrap:anywhere]">{tried.length === 1 ? o('{{option}} is waiting for a decision', { option: nameText(r, p, tried[0]) }) : o('{{n}} options are waiting for a decision', { n: tried.length })}</span><ArrowRight aria-hidden size={14} className="shrink-0" /></button>
}
