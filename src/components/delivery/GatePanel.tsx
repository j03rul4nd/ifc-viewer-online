// ─── Quality Gate panel for one checked submission ───────────────────────────
// Judges the delivery report with the package's gate policy (lib/quality-gate),
// shows the outcome and every check, lets the user waive a failure with a
// reason, edit the policy (versioned) and download the fingerprinted result.
// Everything stays in this browser.

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { evaluateGate, type GateCheck, type GateOutcome, type GatePolicy, type GateResult, type GateSeverity } from '../../lib/quality-gate/gate'
import { loadPolicy, loadWaivers, savePolicy, setWaiver } from '../../lib/quality-gate/policy-store'
import type { SubmissionReport } from '../../lib/delivery/submission'
import { getRuleLabel } from '../../types'

const OUTCOME_TONE: Record<GateOutcome, string> = {
  approved: 'text-[var(--ok)] border-[color-mix(in_srgb,var(--ok)_45%,transparent)]',
  approved_with_observations: 'text-[var(--warn)] border-[color-mix(in_srgb,var(--warn)_45%,transparent)]',
  rejected: 'text-[var(--danger)] border-[color-mix(in_srgb,var(--danger)_45%,transparent)]',
  pending_review: 'text-[var(--warn)] border-[color-mix(in_srgb,var(--warn)_45%,transparent)]',
  processing_error: 'text-[var(--text-muted)] border-[var(--border)]',
}
const SEVERITIES: GateSeverity[] = ['blocking', 'observation', 'review']
const btn = 'h-7 px-2.5 rounded-md border border-[var(--border)] text-[12px] hover:bg-[var(--bg-hover)]'

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function GatePanel({ report, pkgId, lang }: { report: SubmissionReport; pkgId: string; lang: string }) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as (k: string, o?: Record<string, unknown>) => string
  const [policy, setPolicy] = useState<GatePolicy>(() => loadPolicy(pkgId, undefined, report.score?.min))
  const [waivers, setWaivers] = useState(() => loadWaivers(pkgId, report.file.sha256))
  const [result, setResult] = useState<GateResult | null>(null)
  const [editing, setEditing] = useState(false)
  const [waiving, setWaiving] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  useEffect(() => { setPolicy(loadPolicy(pkgId, undefined, report.score?.min)) }, [pkgId, report.score?.min])
  useEffect(() => { setWaivers(loadWaivers(pkgId, report.file.sha256)) }, [pkgId, report.file.sha256])
  useEffect(() => {
    let cancelled = false
    evaluateGate(policy, { report }, waivers).then((r) => { if (!cancelled) setResult(r) })
    return () => { cancelled = true }
  }, [policy, report, waivers])

  const byId = useMemo(() => new Map(policy.checks.map((c) => [c.id, c])), [policy])

  const label = (c: GateCheck): string => {
    switch (c.kind) {
      case 'min_score': return t('gate.check.min_score', { min: c.min })
      case 'rule_max': return t('gate.check.rule_max', { rule: getRuleLabel(c.ruleId, lang), max: c.max })
      case 'clash_max': return t('gate.check.clash_max', { max: c.max })
      default: return t(`gate.check.${c.kind}`)
    }
  }

  const update = (id: string, patch: Partial<GateCheck>) => {
    setPolicy(savePolicy(pkgId, { ...policy, checks: policy.checks.map((c) => (c.id === id ? ({ ...c, ...patch } as GateCheck) : c)) }))
  }

  const saveWaiver = (checkId: string, text: string) => {
    setWaivers(setWaiver(pkgId, report.file.sha256, { checkId, reason: text, by: 'local', at: new Date().toISOString() }))
    setWaiving(null); setReason('')
  }

  if (!result) return null
  return (
    <section aria-label={t('gate.heading')} className="flex flex-col gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 text-[13px] font-medium">{t('gate.heading')}</h3>
        <span data-testid="gate-outcome" className={`rounded-full border px-2 py-0.5 text-[12px] font-medium ${OUTCOME_TONE[result.outcome]}`}>{t(`gate.outcome.${result.outcome}`)}</span>
        <span className="text-[11.5px] text-[var(--text-faint)] tabular-nums">{t('gate.policyLine', { version: result.policy.version, fp: result.policy.fingerprint.slice(0, 8) })}</span>
        <span className="ml-auto flex gap-1.5">
          <button type="button" className={btn} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>{t(editing ? 'gate.editDone' : 'gate.edit')}</button>
          <button type="button" className={btn} onClick={() => download(JSON.stringify(result, null, 2), `${report.file.name.replace(/\.[^.]+$/, '')}.gate.json`)}>{t('gate.download')}</button>
        </span>
      </div>
      {result.error && <p className="m-0 text-[12px] text-[var(--text-muted)]">{result.error}</p>}
      <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
        {result.checks.map((r) => {
          const c = byId.get(r.id)
          if (!c) return null
          const tone = r.outcome === 'pass' ? 'text-[var(--ok)]' : r.outcome === 'fail' ? (r.severity === 'blocking' ? 'text-[var(--danger)]' : 'text-[var(--warn)]') : 'text-[var(--text-muted)]'
          return (
            <li key={r.id} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
                <span className={`font-medium ${tone}`}>{t(`gate.state.${r.outcome}`)}</span>
                <span>{label(c)}</span>
                {r.actual !== null && <span className="text-[var(--text-faint)] tabular-nums">· {r.actual}</span>}
                {editing ? (
                  <span className="ml-auto flex items-center gap-1.5">
                    {c.kind === 'min_score' && (
                      <input type="number" min={0} max={100} aria-label={t('gate.minScore')} value={c.min}
                        onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0 && n <= 100) update(c.id, { min: Math.round(n) }) }}
                        className="h-7 w-16 rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 text-[12px] tabular-nums" />
                    )}
                    <select aria-label={label(c)} value={c.severity} onChange={(e) => update(c.id, { severity: e.target.value as GateSeverity })}
                      className="h-7 rounded-md border border-[var(--border)] bg-[var(--bg)] px-1 text-[12px]">
                      {SEVERITIES.map((s) => <option key={s} value={s}>{t(`gate.sev.${s}`)}</option>)}
                    </select>
                  </span>
                ) : (
                  <span className="ml-auto flex items-center gap-2 text-[11.5px] text-[var(--text-faint)]">
                    {t(`gate.sev.${r.severity}`)}
                    {(r.outcome === 'fail' || r.outcome === 'waived') && (
                      <button type="button" className="underline hover:text-[var(--text)]"
                        onClick={() => (r.outcome === 'waived' ? saveWaiver(r.id, '') : (setWaiving(r.id), setReason('')))}>
                        {t(r.outcome === 'waived' ? 'gate.waiveRemove' : 'gate.waive')}
                      </button>
                    )}
                  </span>
                )}
              </div>
              {r.waiver && <p className="m-0 pl-3 text-[12px] text-[var(--text-dim)]">{t('gate.waivedBy', { reason: r.waiver.reason })}</p>}
              {waiving === r.id && (
                <form className="flex flex-wrap gap-1.5 pl-3" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) saveWaiver(r.id, reason) }}>
                  <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('gate.waiveReason')} aria-label={t('gate.waiveReason')}
                    className="h-7 min-w-[16rem] flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-[12px]" />
                  <button type="submit" className={btn} disabled={!reason.trim()}>{t('gate.waiveSave')}</button>
                </form>
              )}
            </li>
          )
        })}
      </ul>
      <p className="m-0 text-[11.5px] text-[var(--text-faint)]">{t('gate.disclaimer')}</p>
    </section>
  )
}
