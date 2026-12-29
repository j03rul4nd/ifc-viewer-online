// A file that was made from an older version than the one that counts. It is the
// same question as with a lower number in its name, and here what would be lost
// is known: each piece the current version changed and the file does not have.

import { useEffect, useRef } from 'react'
import { Dialog, Primary, Quiet, fmtInt } from '../../ui'
import type { GoesBack } from '../../../../lib/workspace/round/goes-back'
import type { Lacked } from '../../../../lib/workspace/round/lacks'
import type { Line } from './session'
import { useR } from './strings'
import { useRoundText } from './useRoundText'

const FEW = 8
/** Its kind first, when its name does not say it: "B-1.09" alone says nothing to who did not draw it. */
export const whatIs = (name: string, kind: string, floor: string): string => [kind && !name.toLocaleLowerCase().includes(kind.toLocaleLowerCase()) ? kind : '', name, floor].filter(Boolean).join(' · ')
export default function BackDialog({ line, onAnswer }: { line: Line & { back: GoesBack }; onAnswer: (a: 'next' | 'option' | null) => void }) {
  const r = useR(), text = useRoundText(), box = useRef<HTMLDivElement>(null), { current, from, sure, label, lost, n, moved } = line.back, tall = '!h-[44px] sm:!h-[36px]', v = { label: current.label, from: from.label }
  // The keyboard starts on leaving it out: it is nearly always the good answer.
  useEffect(() => { [...(box.current?.closest('[role="dialog"]')?.querySelectorAll('button') ?? [])].pop()?.focus() }, [])
  const did = (x: Lacked): string => (x.did === 'added' ? r('it would not be there: {{label}} added it', v) : x.did === 'removed' ? r('it would come back: {{label}} took it out', v) : r('it would be as before. In {{label}}: {{what}}', { ...v, what: x.summary ? text.phrase({ summary: x.summary } as Parameters<typeof text.phrase>[0]) : '' }))
  return (
    <Dialog title={r('It is older than {{label}}, which you already have.', { label: current.label })} onClose={() => onAnswer(null)} footer={<><Quiet className={tall} onClick={() => onAnswer('next')}>{r('Add it as {{label}} anyway', { label })}</Quiet><Primary className={tall} onClick={() => onAnswer(null)}>{r('Do not add it')}</Primary></>}>
      <div ref={box} data-testid="goes-back">
        <p className="mb-4 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{line.name}</p>
        <p className="text-[15px]">{sure ? r('It was made from {{from}}: it does not have what was changed in {{label}}.', v) : r('It is more like {{from}} than like {{label}}.', v)}</p>
        {n > 0 && <><p className="mt-3 text-[14px] font-medium">{r('It would go back to how it was: {{n}}', { n: fmtInt(n) })}</p>
          <ul className="mt-1 space-y-1 text-[14px]">{lost!.slice(0, FEW).map((x, i) => <li key={`${x.el.g}|${i}`} className="[overflow-wrap:anywhere]">{whatIs(x.el.n ?? '', text.className(x.el.c), x.el.storey ?? '') || r('Element')} <span className="text-[var(--text-dim)]">· {did(x)}</span></li>)}{n > Math.min(FEW, lost!.length) && <li className="text-[var(--text-dim)]">{r('{{n}} more', { n: fmtInt(n - Math.min(FEW, lost!.length)) })}</li>}</ul></>}
        {moved && <p className="mt-3 text-[14px]">{r('The whole model was moved in {{label}}, and here it is where it was.', v)}</p>}
        <button type="button" className="mt-3 min-h-[44px] sm:min-h-[32px] text-[13px] text-left text-[var(--accent-text)] hover:underline" onClick={() => onAnswer('option')}>{r('It is another solution: add it as an option, and {{label}} is still the current one', v)}</button>
      </div>
    </Dialog>
  )
}
