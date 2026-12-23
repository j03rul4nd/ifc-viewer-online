import { useState } from 'react'
import type { SectionProps } from '../registry'
import { quoteApiChecks } from '../../../lib/plans/api-cost'
import { PRICES } from '../../../lib/pricing/plans'
import { fmtEur } from '../../../lib/pricing/checkout'
import { Banner, Head, Panel, Field, inputClass, CopyField, fmtInt, SectionLabel } from '../ui'
import { SoonBanner } from '../Soon'
import { paidApi } from '../../../lib/cloud/paid-client'
import { usePaidLive, usePaidQuery } from '../../../hooks/usePaidQuery'
import { SAMPLE_CREDITS } from '../api-samples'
import { useTx } from '../i18n'
import ApiChecks from './ApiChecks'
import ApiConnect from './ApiConnect'
import ApiKeys from './ApiKeys'
import ConnectedApps from './ConnectedApps'
import { isConnectOpen } from '../../../stores/cloudAccountStore'

/** Pro and up: the customer's own systems validate files on our servers. */
export default function Api(_: SectionProps) {
  const tx = useTx()
  const credits = usePaidQuery(() => paidApi.credits(), SAMPLE_CREDITS)
  const live = usePaidLive()
  const { monthly, balances, plan } = credits.data
  const included = monthly.api || 5000
  // Returned credits can leave more than the month's: the bar never goes below zero.
  const used = Math.max(0, included - balances.api)
  return (
    <>
      <Head title={tx('API')} sub={tx('The client SDK is free and has no limits. Hosted calls — validating on our servers, storing, comparing — use credits.')} />
      {!live && <SoonBanner section="api" />}
      {credits.error && <Banner tone="warn" title={tx('Not connected')}>{credits.error.code === 'plan_required' ? tx('Your workspace plan does not include this yet.') : credits.error.message ?? credits.error.code}</Banner>}
      {live && plan === 'developer' && (
        // The API plan is billed per check on Stripe's meter, never in credits.
        <Panel className="p-5 mb-8">
          <p className="text-[13.5px]">{tx('The API plan includes {{included}} checks a month, then {{perCheck}} per check. One file is one check, whatever its size.', { included: fmtInt(PRICES.api.includedChecks), perCheck: fmtEur(PRICES.api.perCheck) })}</p>
        </Panel>
      )}
      {(!live || credits.source === 'live') && !(live && plan === 'developer') && (
        <Panel className="p-5 mb-8">
          <p className="text-[12px] text-[var(--text-faint)]">{tx('This month')}</p>
          <p className="text-[22px] font-semibold tabular-nums mt-1">{fmtInt(used)} <span className="text-[13px] font-normal text-[var(--text-dim)]">/ {fmtInt(included)} {tx('credits')}</span></p>
          <div className="h-1.5 rounded-full bg-[var(--surface-2)] mt-3 overflow-hidden"><div className="h-full bg-[var(--accent)]" style={{ width: `${Math.min(100, (used / included) * 100)}%` }} /></div>
          <p className="text-[12px] text-[var(--text-dim)] mt-3">{tx('One credit for every 50 MB of a file. At zero, files wait until next month: there are no extra charges.')}</p>
        </Panel>
      )}
      {live
        ? <><ApiKeys />{isConnectOpen() && <ConnectedApps />}<ApiConnect first="api" /><ApiChecks /></>
        : (
          <Panel className="p-5 space-y-3 mb-8">
            <CopyField label={tx('Live key')} value="ifck_3f9a…c21e" secret />
            <p className="text-[12px] text-[var(--text-dim)]">POST /v1/validations · GET /v1/validations/:id</p>
          </Panel>
        )}
      {(!live || plan === 'developer') && <CostEstimate />}
    </>
  )
}

function CostEstimate() {
  const tx = useTx()
  const [files, setFiles] = useState(1200)
  const q = quoteApiChecks(files)
  return (
    <>
      <SectionLabel>{tx('Estimate your cost')}</SectionLabel>
      <Panel className="p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={tx('Files a month')}><input type="number" min={0} value={files} onChange={(e) => setFiles(Number(e.target.value))} className={inputClass} /></Field>
        </div>
        <p className="mt-4 text-[13.5px]" aria-live="polite">
          {tx('{{checks}} checks → {{total}} a month on the API plan ({{perFile}} per file).', { checks: fmtInt(q.checks), total: fmtEur(q.totalEur), perFile: fmtEur(q.perFileEur) })}
        </p>
      </Panel>
    </>
  )
}
