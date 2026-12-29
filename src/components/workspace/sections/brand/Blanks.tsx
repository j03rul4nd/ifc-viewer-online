// A blank of the company's texts that has nothing to be filled with: said before
// the paper goes, with a place to write it. Its line does not go while it is empty.

import { useState } from 'react'
import { typedKey } from '../../../../lib/brand/texts'
import { Field, inputClass } from '../../ui'
import { useB } from './strings'

export default function Blanks({ all, left, typed, onType }: { all: readonly string[]; left: readonly string[]; typed: Readonly<Record<string, string>>; onType: (t: Record<string, string>) => void }) {
  const { t, many } = useB(), [open, setOpen] = useState(false)
  return (
    <div data-testid="brand-blanks" className="my-2 text-[13px]">
      <p role="status">{left.length ? many('Your texts have a blank with nothing to put in it: {{names}}. Its line will not be in the paper./Your texts have {{n}} blanks with nothing to put in them: {{names}}. Their lines will not be in the paper.', left.length, { names: left.join(', ') }) : t('The blanks of your texts are filled.')}{' '}
        {!open && <button type="button" onClick={() => setOpen(true)} className="min-h-[44px] sm:min-h-[28px] rounded-[6px] text-[var(--accent-text)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Write it now')}</button>}</p>
      {open && <div className="mt-2 flex flex-wrap gap-3">{all.map((w, i) => <Field key={w} label={w} className="w-full sm:w-[240px]"><input autoFocus={!i} className={inputClass} maxLength={200} value={typed[typedKey(w)] ?? ''} onChange={(e) => onType({ ...typed, [typedKey(w)]: e.target.value })} /></Field>)}</div>}
    </div>
  )
}
