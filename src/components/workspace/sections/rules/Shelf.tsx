// The other documents somebody was going through: each is one press away, as it
// was left. Taking one out can be undone.

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useW } from '../../clean/strings'
import { Quiet } from '../../ui'
import type { Reading } from './reading'
import { useR } from './rules-i18n'

const FIRST = 4

export default function Shelf({ list, onGo, onOut, onBack }: { list: readonly Reading[]; onGo: (x: Reading) => void; onOut: (x: Reading) => void; onBack: (x: Reading) => void }) {
  const r = useR(), w = useW(), [all, setAll] = useState(false), [gone, setGone] = useState<Reading | null>(null), said = useRef<HTMLDivElement>(null)
  // The button that was pressed is gone: the keyboard goes on where it can be undone.
  useEffect(() => { if (gone) said.current?.querySelector('button')?.focus() }, [gone])
  const name = (x: Reading): string => x.doc?.name ?? w('What they usually ask')
  if (!list.length && !gone) return null
  return (
    <div data-testid="shelf" className="flex flex-wrap items-center gap-2">
      {list.slice(0, all ? undefined : FIRST).map((x) => (
        <span key={x.id ?? ''} className="flex max-w-full items-center">
          <Quiet className="!h-auto min-h-[44px] sm:min-h-[34px] min-w-0 py-1.5 text-left [overflow-wrap:anywhere]" onClick={() => { setGone(null); onGo(x) }}>{r('Go on with {{name}}', { name: name(x) })}{x.ticked !== undefined && ` · ${r('{{n}} ticked', { n: x.ticked })}`}</Quiet>
          <button type="button" aria-label={r('Take out {{name}}', { name: name(x) })} onClick={() => { setGone(x); onOut(x) }} className="ws-press grid h-[44px] w-[44px] shrink-0 place-items-center rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] sm:h-[34px] sm:w-[34px]"><X size={15} aria-hidden /></button>
        </span>
      ))}
      {list.length > FIRST && !all && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setAll(true)}>{r('Show more ({{n}} left)', { n: list.length - FIRST })}</Quiet>}
      <div ref={said} role="status" className="empty:hidden flex w-full flex-wrap items-center gap-x-3 text-[13px] text-[var(--text-dim)]">{gone && <><span className="min-w-0 [overflow-wrap:anywhere]">{r('Taken out: {{name}}', { name: name(gone) })}</span><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { onBack(gone); setGone(null) }}>{r('Undo')}</Quiet></>}</div>
    </div>
  )
}
