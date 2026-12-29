// Free, Pro, Project and Enterprise side by side, with the prices of D-370
// (lib/plans/plans.ts; Project is the internal 'reception' key, one price per company). Free leads and says plainly that it stays
// free: the paid plans add servers, records and teams, they take nothing away.

import { proConversionLive } from '../../lib/plans/conversion-limits'
import { Check, Clock } from 'lucide-react'
import { PLAN_DEFS } from '../../lib/plans/plans'
import { fmtEur } from '../../lib/pricing/checkout'
import { Panel } from './ui'
import { isRoundOn } from '../../lib/workspace/round/flag'
import { useTx } from './i18n'
import { useR } from './sections/round/strings'

type Key = 'free' | 'pro' | 'reception' | 'enterprise'
const def = (k: Key) => PLAN_DEFS.find((p) => p.key === k)!

export default function PlanComparison({ current, onPick, onContact }: { current?: Key; /** 'team' is the workspace's internal id for Project. */ onPick?: (k: 'pro' | 'team') => void; onContact?: () => void }) {
  const tx = useTx(), r = useR(), round = isRoundOn()
  const yearlyMonth = (k: Key) => Math.round((def(k).yearlyEur ?? 0) / 12)
  const cols: { key: Key; name: string; price: string; note: string; gain: string; /** `soon`: what nobody would receive today. */ items: (string | { soon: string })[] }[] = [
    { key: 'free', name: tx('Free'), price: fmtEur(0), note: tx('Forever. No card, no account needed.'),
      gain: tx('Open, check and share any IFC in your browser.'),
      items: [tx('Viewer, measure, section, multi-model'), tx('Health Score, rule checks and IDS'), tx('Requirements links, delivery report, BCF'), tx('Files are not uploaded unless you choose to')] },
    { key: 'pro', name: tx('Pro'), price: tx('{{amount}} / month', { amount: fmtEur(yearlyMonth('pro')) }), note: tx('Billed yearly · {{amount}} month to month', { amount: fmtEur(def('pro').monthlyEur ?? 0) }),
      gain: tx('Your file opens, your client sees it and there is a record.'),
      items: [tx('Clash detection with BCF, CSV and an HTML report'), tx('Verifiable certificates with your logo'), tx('Files that sort themselves into folders'), tx('3D scenes, workflows and a tender register'), proConversionLive() ? tx('Server conversion up to 600 MB, 20 a month') : { soon: tx('Server conversion up to 600 MB, 20 a month') }, { soon: tx('20 GB of cloud storage, files up to 1 GB') }, { soon: tx('Client link with password and expiry') }] },
    { key: 'reception', name: tx('Project'), price: tx('{{amount}} / month', { amount: fmtEur(yearlyMonth('reception')) }), note: tx('Billed yearly · {{amount}} month to month', { amount: fmtEur(def('reception').monthlyEur ?? 0) }),
      gain: round ? r('Each version that arrives, reviewed: what changed, who it affects and who has to fix it.') : tx('Only what complies reaches you, and you know who delivers well.'),
      // What works today, and nothing else.
      items: round ? [r('All the projects of your company, for five people'), r('Each version against the one before: fixed, new and back'), r('Clashes between disciplines, grouped to decide them once'), r('Each company gets its list, and answers without an account'), r('Photos of the site on the plan, with their date'), r('Minutes for the client, with pictures and your logo'), r('A copy of everything, whenever you want')] : [tx('Clashes with an owner and a due date'), tx('Accept or return with the reasons'), { soon: tx('Delivery inbox that checks before you look') }, { soon: tx('Supplier record and sealed register') }, { soon: tx('Close-out report for the client') }, { soon: tx('Quality gate, roles and branded client pages') }] },
    { key: 'enterprise', name: tx('Enterprise'), price: tx('from {{amount}} / year', { amount: fmtEur(def('enterprise').fromEur ?? 0) }), note: tx('Whole portfolio, by agreement'),
      gain: tx('Reception everywhere, with SSO, DPA and your own deployment.'),
      items: [tx('Reception on every project'), tx('SSO, SLA and DPA'), tx('Isolated on-premise deployment')] },
  ]
  return (
    <section aria-labelledby="plans" data-tour="plans">
      <h2 id="plans" className="text-[13px] font-medium text-[var(--text-dim)] mb-1">{tx('Plans')}</h2>
      <p className="mb-3 text-[12.5px] text-[var(--text-dim)] max-w-[680px]">{tx('What is free today stays free. Paid plans add servers, records and a team on top; they never take a free tool away.')}</p>
      {round && <p className="-mt-1.5 mb-3 text-[12.5px] text-[var(--text-dim)] max-w-[680px]">{r('If you stop paying, the workspace closes, but your projects stay in this browser and you can take them with you without a plan.')} {r('Each person works in their own browser and joins it with a copy: seeing the same project at once is not ready yet.')}</p>}
      {/* Scrolls sideways on phones instead of squeezing four columns. */}
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto snap-x snap-mandatory">
        <ol className="grid grid-flow-col auto-cols-[78%] sm:auto-cols-[44%] lg:auto-cols-fr gap-3 pb-1">
          {cols.map((c) => {
            const here = c.key === current
            return (
              <li key={c.key} className="snap-start min-w-0">
                <Panel className={`h-full p-4 flex flex-col ${here ? 'border-[var(--text-faint)]' : ''}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[13.5px] font-semibold">{c.name}</p>
                    {here && <span className="text-[12px] text-[var(--text-dim)] whitespace-nowrap">{tx('Your plan')}</span>}
                  </div>
                  <p className="mt-2 text-[17px] font-semibold tabular-nums [overflow-wrap:anywhere]">{c.price}</p>
                  <p className="mt-0.5 text-[12px] text-[var(--text-faint)] leading-[1.45]">{c.note}</p>
                  <p className="mt-3 text-[12.5px] leading-[1.45]">{c.gain}</p>
                  <ul className="mt-3 space-y-1.5 text-[12px] text-[var(--text-dim)]">
                    {c.items.map((it) => (typeof it === 'string'
                      ? <li key={it} className="flex gap-2"><Check aria-hidden size={13} className="mt-[3px] shrink-0 text-[var(--accent-2,var(--accent))]" /><span>{it}</span></li>
                      : <li key={it.soon} className="flex gap-2"><Clock aria-hidden size={13} className="mt-[3px] shrink-0 text-[var(--text-faint)]" /><span>{it.soon} · {tx('Coming soon')}</span></li>))}
                  </ul>
                  <div className="mt-auto pt-4">
                    {here || c.key === 'free' ? null
                      : (c.key === 'pro' || c.key === 'reception') && onPick
                        ? <button onClick={() => onPick(c.key === 'pro' ? 'pro' : 'team')} className="w-full h-[36px] sm:h-[32px] rounded-[8px] border border-[var(--border)] text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">{tx('Choose {{plan}}', { plan: c.name })}</button>
                        : onContact && <button onClick={onContact} className="w-full h-[36px] sm:h-[32px] rounded-[8px] border border-[var(--border)] text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">{tx('Talk to us')}</button>}
                  </div>
                </Panel>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
