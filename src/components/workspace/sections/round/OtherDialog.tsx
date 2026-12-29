// Its name says that it is the next version, and what is inside says that it is
// another building. Asked before it is the current one: afterwards, everything
// that is written about the project speaks of it.

import { useEffect, useRef } from 'react'
import { Dialog, Primary, Quiet } from '../../ui'
import type { OtherModel } from '../../../../lib/workspace/round/prepare'
import type { Line, OnBack } from './session'
import { useR } from './strings'

export default function OtherDialog({ line, onAnswer }: { line: Line & { other: OtherModel }; onAnswer: (a: OnBack | null) => void }) {
  const r = useR(), box = useRef<HTMLDivElement>(null), { current, label } = line.other, tall = '!h-[44px] sm:!h-[36px]'
  // The keyboard starts on leaving it out: with one press too many nothing is different.
  useEffect(() => { [...(box.current?.closest('[role="dialog"]')?.querySelectorAll('button') ?? [])].pop()?.focus() }, [])
  return (
    <Dialog title={r('It looks like another building')} onClose={() => onAnswer(null)} footer={<><Quiet className={tall} onClick={() => onAnswer('next')}>{r('Add it as {{label}} anyway', { label })}</Quiet><Primary className={tall} onClick={() => onAnswer(null)}>{r('Do not add it')}</Primary></>}>
      <div ref={box} data-testid="other-building-asks">
        <p className="mb-4 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{line.name}</p>
        <p className="text-[15px]">{r('Its name fits, but almost none of its elements are in {{label}}.', { label: current.label })}</p>
        <p className="mt-2 text-[14px]">{r('If you add it, it is the current version, and there is nothing to compare it with.')}</p>
        <button type="button" className="mt-3 min-h-[44px] sm:min-h-[32px] text-[13px] text-left text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]" onClick={() => onAnswer('own')}>{r('It is another building: put it in a project of its own')}</button>
      </div>
    </Dialog>
  )
}
