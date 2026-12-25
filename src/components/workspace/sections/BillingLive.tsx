// The plan of a connected account, as the server and the payment company say it:
// nothing here is made up, and what could not be read is said. The card, the
// invoices and cancelling are on the payment company's own page.

import { useCallback, useEffect, useState } from 'react'
import { openPortal } from '../../../lib/billing/billing-actions'
import { getEntitlement, getSubscription, type EntitlementResponse, type SubscriptionSummary } from '../../../lib/cloud/account-client'
import { getPaidToken, paidApi, type ApiCredits } from '../../../lib/cloud/paid-client'
import { planFromStored } from '../../../lib/plans/entitlements'
import { planDef } from '../../../lib/plans/plans'
import { longDay } from '../dates'
import { useTx, wsLocale } from '../i18n'
import type { SectionProps } from '../registry'
import { Head, Primary, Quiet, Skeleton, fmtInt } from '../ui'
import { useR } from './round/strings'
import NoPlan from './BillingNone'

export interface PlanRead { plan: EntitlementResponse; /** 'unknown': it could not be read. */ sub: SubscriptionSummary | null | 'unknown'; credits: ApiCredits['balances'] | null }
/** Null when not even the plan is known: then nothing else is worth saying. */
export async function readPlan(token: string, api = { getEntitlement, getSubscription, credits: paidApi.credits }): Promise<PlanRead | null> {
  const [plan, sub, credits] = await Promise.all([api.getEntitlement(token), api.getSubscription(token).catch(() => null), api.credits().catch(() => null)])
  return plan.ok ? { plan: plan.value, sub: sub?.ok ? sub.value.subscription : 'unknown', credits: credits?.ok ? credits.value.balances : null } : null
}
/** The plan they work with: the company's own when it has one, or else the person's. Null: none. */
export function planOf(e: EntitlementResponse): { name: string; late: boolean } | null {
  const of = e.org && e.org.status !== 'canceled' && planFromStored(e.org.plan) !== 'free' ? { key: e.org.plan, status: e.org.status } : { key: e.plan, status: e.planStatus }, key = planFromStored(of.key)
  return key === 'free' ? null : { name: planDef(key).name, late: of.status === 'past_due' }
}

export default function BillingLive({ actions }: Pick<SectionProps, 'actions'>) {
  const tx = useTx(), r = useR(), lang = wsLocale(), [read, setRead] = useState<PlanRead | 'loading' | 'failed'>('loading'), [busy, setBusy] = useState(false)
  const load = useCallback(async (): Promise<void> => { setRead('loading'); const t = await getPaidToken(); setRead((t && await readPlan(t).catch(() => null)) || 'failed') }, [])
  useEffect(() => { void load() }, [load])
  const manage = async (): Promise<void> => { setBusy(true); const t = await getPaidToken(); if (t) await openPortal(t); else setRead('failed'); setBusy(false) }
  if (read === 'loading') return <><Head title={tx('Credits & billing')} /><Skeleton rows={3} /></>
  if (read === 'failed') return <><Head title={tx('Credits & billing')} /><div role="alert" className="max-w-[60ch]"><p className="text-[16px] font-medium">{r('Your plan could not be read')}</p><p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{r('Nothing has changed in it. Check your connection and try again.')}</p><div className="mt-4 flex flex-wrap gap-2"><Primary onClick={() => void load()}>{tx('Retry')}</Primary><Quiet onClick={() => actions.contact('billing')}>{tx('Contact billing')}</Quiet></div></div></>
  const { plan, sub, credits } = read, has = planOf(plan)
  if (!has) return <NoPlan actions={actions} />
  const amount = sub !== 'unknown' && sub?.amount != null && sub.currency ? new Intl.NumberFormat(lang, { style: 'currency', currency: sub.currency.toUpperCase() }).format(sub.amount / 100) : null
  const ends = sub !== 'unknown' && sub ? (sub.cancelAt ?? (sub.cancelAtPeriodEnd ? sub.currentPeriodEnd : null)) : null, renews = sub !== 'unknown' && sub && !ends ? sub.currentPeriodEnd : null
  return (
    <div data-testid="billing-live">
      <Head title={tx('Credits & billing')} />
      <div className="max-w-[68ch] text-[14px] leading-relaxed">
        <p className="text-[18px] font-semibold">{tx(has.name)}{amount && <span className="font-normal"> · {sub !== 'unknown' && sub?.interval === 'year' ? r('{{amount}} a year', { amount }) : r('{{amount}} a month', { amount })}</span>}</p>
        {has.late && <p role="alert" className="mt-1.5 text-[var(--danger)]">{r('The last payment did not go through. Check your card on the payment page.')}</p>}
        {ends ? <p className="mt-1.5">{tx('Ends {{date}}. Nothing more will be charged.', { date: longDay(ends) })}</p> : renews ? <p className="mt-1.5">{tx('Renews {{date}}.', { date: longDay(renews) })}</p> : sub === 'unknown' ? <p className="mt-1.5 text-[var(--text-dim)]">{r('When it renews and how much it costs could not be read now.')}</p> : null}
        {credits && <p className="mt-1.5 text-[var(--text-dim)]">{tx('{{n}} credits', { n: fmtInt(credits.cloud) })}</p>}
        <div className="mt-5 flex flex-wrap gap-2"><Primary disabled={busy} onClick={() => void manage()}>{r('Card, invoices and cancelling')}</Primary><Quiet onClick={() => actions.contact('billing')}>{tx('Contact billing')}</Quiet></div>
        <p className="mt-2 text-[13px] text-[var(--text-dim)]">{r('It opens the page of the company that takes the payment.')}</p>
      </div>
    </div>
  )
}
