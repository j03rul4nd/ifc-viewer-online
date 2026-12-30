import PlanComparison from '../PlanComparison'
import { useTx } from '../i18n'
import type { SectionProps } from '../registry'
import { Head } from '../ui'
import { useR } from './round/strings'

/** Their own projects and no account: there is nothing to bill, and a made-up card or invoice would read as theirs. */
export default function NoPlan({ actions }: Pick<SectionProps, 'actions'>) {
  const tx = useTx(), r = useR()
  return (
    <>
      <Head title={tx("Credits & billing")} />
      <div className="mb-8 max-w-[68ch] text-[14px] leading-relaxed">
        <p className="text-[16px] font-medium">{r('You have no plan yet, and nothing is charged')}</p>
        <p className="mt-1.5 text-[var(--text-dim)]">{r('Your projects are kept in this browser. When you have a plan, your card, your invoices and your credits will be here.')}</p>
      </div>
      <PlanComparison onPick={(p) => actions.buy({ kind: 'plan', plan: p, period: 'monthly' })} onContact={() => actions.contact('question')} />
      <p className="mt-6 text-[14px]"><button type="button" onClick={() => actions.contact('billing')} className="min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{r('Ask about prices or an invoice')}</button></p>
    </>
  )
}
