// ─── Delivery & QA ────────────────────────────────────────────────────────────
// The tools that are live today, in one place: delivery control with the
// quality gate, the tender requirement register (compliance matrix, BCF for
// what is not met) and revision compare. Figures are read from this browser
// (the register and gate policies live in localStorage), never sample data.

import { useMemo } from 'react'
import { ClipboardCheck, GitCompareArrows, ListChecks, ShieldHalf, type LucideIcon } from 'lucide-react'
import type { SectionProps } from '../registry'
import { Head, Panel, SectionLabel } from '../ui'
import { useTx } from '../i18n'
import { loadRegister } from '../../../lib/tender/register-store'
import { registerTotals } from '../../../lib/tender/status'
import { HOUSE } from '../../../lib/workspace/projects/gate'

/** Delivery packages with their own policy; the house rules are not one. */
function gatePolicyCount(): number {
  try { return Object.keys(localStorage).filter((k) => k.startsWith('ifc-gate-policy:') && k !== `ifc-gate-policy:${HOUSE}`).length } catch { return 0 }
}

interface Tool { icon: LucideIcon; title: string; body: string; href: string; cta: string }

export default function DeliveryQa(_: SectionProps) {
  const tx = useTx()
  const reg = useMemo(() => loadRegister(), [])
  const totals = useMemo(() => (reg ? registerTotals(reg) : null), [reg])
  const policies = useMemo(gatePolicyCount, [])

  const tools: Tool[] = [
    { icon: ClipboardCheck, title: tx('Delivery control'), href: '/delivery/', cta: tx('Open delivery control'),
      body: tx('Set what each model must meet (IDS, minimum Health Score, ISO 19650 file name) and check every submission against it, in the browser.') },
    { icon: ListChecks, title: tx('Requirement register'), href: '/delivery/', cta: tx('Open the register'),
      body: tx('Each clause of the tender or contract with its source, how it is verified and the evidence. Import from PDF, Excel or IDS; export the compliance matrix and BCF for what is not met.') },
    { icon: ShieldHalf, title: tx('Quality gate'), href: '/delivery/?demo=1', cta: tx('See it on the demo'),
      body: tx('Blocking checks, observations and waivers per package, with clash limits, a printable gate report and BCF.') },
    { icon: GitCompareArrows, title: tx('Revision compare'), href: '/?compare=demo', cta: tx('Compare revisions'),
      body: tx('What changed between two revisions: elements, properties and quantities, with an Excel and PDF report.') },
  ]

  return (
    <div>
      <Head title={tx('Delivery & QA')} sub={tx('The checks that run before a model reaches you. Everything here runs in your browser: models and contracts are not uploaded.')} />

      <SectionLabel>{tx('In this browser')}</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8" data-tour="kpis" data-testid="ws-delivery-stats">
        <Stat label={tx('Requirements')} value={totals ? String(totals.total) : '—'} note={totals ? tx('{{met}} met · {{notMet}} not met', { met: totals.byStatus.met, notMet: totals.byStatus.not_met }) : tx('No register yet')} />
        <Stat label={tx('Proposed, to review')} value={totals ? String(totals.proposed) : '—'} note={tx('From PDF, Excel or IDS imports')} />
        <Stat label={tx('Gate policies')} value={String(policies)} note={tx('One per delivery package')} />
      </div>

      <SectionLabel>{tx('Tools')}</SectionLabel>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-tour="delivery-tools">
        {tools.map((t) => (
          <Panel key={t.title} className="p-4 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[14px] font-medium"><t.icon size={16} aria-hidden className="text-[var(--text-dim)]" />{t.title}</div>
            <p className="m-0 text-[13px] text-[var(--text-dim)] flex-1">{t.body}</p>
            <a href={t.href} className="self-start inline-flex items-center min-h-[40px] sm:min-h-0 text-[13px] font-medium text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t.cta} →</a>
          </Panel>
        ))}
      </div>
    </div>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Panel className="p-4">
      <div className="text-[12px] text-[var(--text-dim)]">{label}</div>
      <div className="text-[24px] font-semibold tabular-nums mt-1">{value}</div>
      <div className="text-[12px] text-[var(--text-faint)] mt-0.5">{note}</div>
    </Panel>
  )
}
