// ─── Overview: delivery status from this browser ─────────────────────────────
// Real figures, not sample data: the requirement register the user keeps in
// /delivery/ (localStorage). What is not met, what is overdue, what waits for
// review, each with the way forward.

import { useEffect, useState } from 'react'
import { Panel, SectionLabel } from '../ui'
import { useTx } from '../i18n'
import { loadRegister, REGISTER_EVENT } from '../../../lib/tender/register-store'
import { deriveStatus, registerTotals } from '../../../lib/tender/status'
import type { RequirementRegister } from '../../../lib/tender/types'

const CLOSED = new Set(['met', 'waived', 'not_applicable'])

export function deliverySummary(reg: RequirementRegister, today = new Date().toISOString().slice(0, 10)) {
  const accepted = reg.records.filter((r) => r.origin !== 'proposed')
  const notMet = accepted.filter((r) => deriveStatus(r) === 'not_met')
  const overdue = accepted.filter((r) => r.due && r.due < today && !CLOSED.has(deriveStatus(r)))
  return { totals: registerTotals(reg), notMet, overdue }
}

export default function DeliveryStatus() {
  const tx = useTx()
  const [reg, setReg] = useState(() => loadRegister())
  useEffect(() => {
    const on = () => setReg(loadRegister())
    window.addEventListener(REGISTER_EVENT, on); window.addEventListener('storage', on)
    return () => { window.removeEventListener(REGISTER_EVENT, on); window.removeEventListener('storage', on) }
  }, [])

  if (!reg || reg.records.length === 0) {
    return (
      <section aria-labelledby="dstatus" className="mb-6" data-testid="ws-delivery-status">
        <SectionLabel id="dstatus">{tx('Delivery status')}</SectionLabel>
        <Panel className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <p className="flex-1 m-0 text-[13px] text-[var(--text-dim)]">{tx('No requirement register in this browser yet. Bring in the tender or EIR (PDF, Excel or IDS) and every checked model fills in the evidence.')}</p>
          <a href="/delivery/" className="shrink-0 text-[13px] font-medium text-[var(--accent)] hover:underline">{tx('Start a register')} →</a>
        </Panel>
      </section>
    )
  }

  const { totals, notMet, overdue } = deliverySummary(reg)
  const pct = totals.total ? Math.round((totals.byStatus.met / totals.total) * 100) : 0
  return (
    <section aria-labelledby="dstatus" className="mb-6" data-testid="ws-delivery-status">
      <SectionLabel id="dstatus">{tx('Delivery status')}</SectionLabel>
      <Panel className="p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="m-0 text-[14px] font-medium [overflow-wrap:anywhere]">{reg.title || tx('Requirement register')}</p>
          <a href="/delivery/" className="text-[13px] font-medium text-[var(--accent)] hover:underline">{tx('Open the register')} →</a>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={tx('Requirements met')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-[var(--ok)]" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 text-[12px] text-[var(--text-dim)]">
          {tx('{{met}} of {{total}} met · {{notMet}} not met · {{open}} open', { met: totals.byStatus.met, total: totals.total, notMet: totals.byStatus.not_met, open: totals.byStatus.open + totals.byStatus.in_progress })}
          {overdue.length > 0 && <> · <span className="text-[var(--warn)]">{tx('{{n}} overdue', { n: overdue.length })}</span></>}
          {totals.proposed > 0 && <> · {tx('{{n}} proposed to review', { n: totals.proposed })}</>}
        </p>
        {notMet.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5">
            {notMet.slice(0, 3).map((r) => (
              <li key={r.id} className="flex gap-2 text-[13px] min-w-0">
                <span aria-hidden className="w-1 rounded-full shrink-0 bg-[var(--danger)]" />
                <span className="shrink-0 text-[var(--text-faint)] tabular-nums">{r.ref ? `§${r.ref}` : r.id}</span>
                <span className="min-w-0 truncate">{r.text}</span>
              </li>
            ))}
            {notMet.length > 3 && <li className="text-[12px] text-[var(--text-faint)]">{tx('and {{n}} more', { n: notMet.length - 3 })}</li>}
          </ul>
        )}
      </Panel>
    </section>
  )
}
