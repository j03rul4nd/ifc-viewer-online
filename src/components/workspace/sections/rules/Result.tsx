// What a rule found in the model that is open, in a few words. When some do not
// meet it, the words lead to them.

import { Suspense, useState } from 'react'
import type { IdsSpecification } from '../../../../lib/ids/ids-types'
import { page } from '../../page'
import type { Outcome } from './ask-results'
import type { ModelElements } from './model-elements'
import type { useR } from './rules-i18n'

const Pieces = page(() => import('./Pieces'))

type R = ReturnType<typeof useR>
export default function Result({ o, r, specs, model, title }: { o: Outcome; r: R; specs: readonly IdsSpecification[]; model: ModelElements | null; /** What the rule is called. */ title: string }) {
  const [open, setOpen] = useState(false)
  // Asked of every model of the project, of structure too: a tender does not say which discipline brings the rooms, and
  // leaving one out by ourselves would hide a failure. Who knows it is not for them says it in the rule: "if there are any".
  const [color, text] = o.unread ? ['var(--warn)', r('Not checked: there is a part we cannot read')]
    : o.absent ? ['var(--danger)', r('At least one is required, and your model has none')]
      : o.none ? (o.missing ? ['var(--danger)', r('There are {{n}}', { n: o.missing })] : ['var(--ok)', r('There are none')])
        : !o.looked ? ['var(--text-faint)', r('Your model has none of these')]
          : o.missing ? ['var(--danger)', r('{{a}} of {{b}} do not have it', { a: o.missing, b: o.looked })] : ['var(--ok)', r('All {{n}} have it', { n: o.looked })]
  if (!model || o.unread || o.absent || !o.missing) return <span className="text-[12.5px] tabular-nums" style={{ color }}>{text}</span>
  return <>
    <button type="button" data-testid="see-pieces" aria-label={`${text}. ${r('See which')}`} onClick={() => setOpen(true)} className="inline-flex min-h-[44px] items-center rounded-[4px] text-left text-[12.5px] tabular-nums underline underline-offset-2 sm:min-h-[24px]" style={{ color }}>{text}</button>
    {open && <Suspense fallback={null}><Pieces title={title} specs={specs} model={model} onClose={() => setOpen(false)} /></Suspense>}
  </>
}
