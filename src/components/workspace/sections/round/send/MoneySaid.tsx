// The reason of what was chosen may say an amount, and a client reads the paper.
// It stays out until the person says otherwise, and here it is said that it does.

import { Toggle } from '../../../ui'
import { moneyIn, type OptionSaid } from '../../../../../lib/workspace/round-send/options-said'
import { useS } from './strings'

export default function MoneySaid({ of, on, onChange }: { of: readonly OptionSaid[]; on: boolean; onChange: (on: boolean) => void }) {
  const { s } = useS(), n = moneyIn(of)
  if (!n) return null
  const label = n === 1 ? s('Include the reason that says an amount of money') : s('Include the reasons that say an amount of money')
  return (
    <label data-testid="money-said" className="flex items-start gap-3 py-[11px] sm:py-2 cursor-pointer">
      <Toggle checked={on} onChange={onChange} label={label} />
      <span className="min-w-0"><span aria-hidden className="block text-[13.5px]">{label}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{on ? s('The client will read the amount as it was written when the option was chosen.') : s('Why an option was chosen names an amount. It is left out, and the paper does not say it.')}</span></span>
    </label>
  )
}
