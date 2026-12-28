// ─── Quality Gate panel for one checked submission ───────────────────────────
// Judges the delivery report with the package's gate policy (lib/quality-gate),
// shows the outcome and every check, lets the user waive a failure with a
// reason, edit the policy (versioned) and download the fingerprinted result.
// Everything stays in this browser.

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { evaluateGate, type GateCheck, type GateOutcome, type GatePolicy, type GateResult, type GateSeverity } from '../../lib/quality-gate/gate'
import { loadClashEvidence, type ClashEvidence } from '../../lib/quality-gate/clash-scan'
import { parsePolicyJson, policyToJson } from '../../lib/quality-gate/portable'
import { loadBrand, loadPolicy, loadWaivers, saveBrand, savePolicy, setWaiver } from '../../lib/quality-gate/policy-store'
import { buildGateReportHtml, gateBcfTopics, type GateBrand, type GateReportStrings } from '../../lib/quality-gate/report'
import { downloadBcfBlob } from '../../lib/bcf'
import { brandHtml } from '../../lib/brand/company-brand'
import { useCompanyBrand } from '../../hooks/useCompanyBrand'
import { clearHistory, compareGate, modelKey, recordGate, type GateHistoryEntry } from '../../lib/quality-gate/history'
import { downloadText, printHtml, stemOf } from './download'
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

const MAX_LOGO_BYTES = 200_000

function readLogo(file: File): Promise<string | null> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > MAX_LOGO_BYTES) return Promise.resolve(null)
  return new Promise((resolve) => {
    const fr = new FileReader()
    fr.onload = () => resolve(typeof fr.result === 'string' ? fr.result : null)
    fr.onerror = () => resolve(null)
    fr.readAsDataURL(file)
  })
}

const GATE_EVENT = 'ifc-gate-outcome'

const clashFeed = (pkgId: string, sha: string): { open: number } | null => {
  const e = loadClashEvidence(pkgId, sha)
  return e ? { open: e.open } : null
}

const CLASH_CHECK: GateCheck = { id: 'clashes', kind: 'clash_max', max: 0, severity: 'observation' }

/** Gate outcome for the Result column: same policy and waivers as the panel, kept in step when the panel re-evaluates. */
export function GateBadge({ report, pkgId }: { report: SubmissionReport; pkgId: string }) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as (k: string) => string
  const [outcome, setOutcome] = useState<GateOutcome | null>(null)
  useEffect(() => {
    let cancelled = false
    evaluateGate(loadPolicy(pkgId, undefined, report.score?.min), { report, clashes: clashFeed(pkgId, report.file.sha256) }, loadWaivers(pkgId, report.file.sha256))
      .then((r) => { if (!cancelled) setOutcome(r.outcome) })
    const on = (e: Event): void => {
      const d = (e as CustomEvent<{ pkgId: string; sha256: string; outcome: GateOutcome }>).detail
      if (d.pkgId === pkgId && d.sha256 === report.file.sha256) setOutcome(d.outcome)
    }
    window.addEventListener(GATE_EVENT, on)
    return () => { cancelled = true; window.removeEventListener(GATE_EVENT, on) }
  }, [pkgId, report])
  if (!outcome) return null
  return <span data-testid="gate-badge" className={`max-w-full rounded-[11px] border px-2 py-0.5 text-[11.5px] font-medium leading-[1.35] [overflow-wrap:anywhere] ${OUTCOME_TONE[outcome]}`} title={t('gate.heading')}>{t(`gate.outcome.${outcome}`)}</span>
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
  const [brand, setBrand] = useState<GateBrand>(() => loadBrand())
  const [branding, setBranding] = useState(false)
  // W7: the workspace brand replaces this panel's own name/logo when the plan includes it.
  const company = useCompanyBrand()
  const [logoError, setLogoError] = useState(false)
  const [history, setHistory] = useState<GateHistoryEntry[]>([])
  const [clashEv, setClashEv] = useState<ClashEvidence | null>(() => loadClashEvidence(pkgId, report.file.sha256))
  const model = modelKey(report)

  useEffect(() => { setPolicy(loadPolicy(pkgId, undefined, report.score?.min)) }, [pkgId, report.score?.min])
  useEffect(() => { setWaivers(loadWaivers(pkgId, report.file.sha256)) }, [pkgId, report.file.sha256])
  useEffect(() => { setClashEv(loadClashEvidence(pkgId, report.file.sha256)) }, [pkgId, report.file.sha256])
  useEffect(() => {
    let cancelled = false
    evaluateGate(policy, { report, clashes: clashEv ? { open: clashEv.open } : null }, waivers).then((r) => {
      if (cancelled) return
      setResult(r)
      setHistory(recordGate(pkgId, model, r))
      window.dispatchEvent(new CustomEvent(GATE_EVENT, { detail: { pkgId, sha256: report.file.sha256, outcome: r.outcome } }))
    })
    return () => { cancelled = true }
  }, [policy, report, waivers, pkgId, model, clashEv])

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

  const [importError, setImportError] = useState(false)
  const exportPolicy = () => {
    const blob = new Blob([policyToJson(policy)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(policy.name || 'gate').replace(/[^\w.-]+/g, '-').toLowerCase()}.gate.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const importPolicy = async (f: File | undefined) => {
    if (!f) return
    const g = f.size < 200_000 ? parsePolicyJson(await f.text()) : null
    setImportError(!g)
    if (g) setPolicy(savePolicy(pkgId, { ...policy, name: g.nm ?? policy.name, checks: g.c }))
  }

  const hasClash = policy.checks.some((c) => c.kind === 'clash_max')
  const toggleClash = () => {
    setPolicy(savePolicy(pkgId, { ...policy, checks: hasClash ? policy.checks.filter((c) => c.kind !== 'clash_max') : [...policy.checks, CLASH_CHECK] }))
  }

  const saveWaiver = (checkId: string, text: string) => {
    setWaivers(setWaiver(pkgId, report.file.sha256, { checkId, reason: text, by: 'local', at: new Date().toISOString() }))
    setWaiving(null); setReason('')
  }

  const reportStrings = (): GateReportStrings => ({
    title: t('gate.heading'), outcome: result ? t(`gate.outcome.${result.outcome}`) : '',
    file: t('gate.report.file'), sha: t('gate.report.sha'), policy: t('gate.report.policy'), evaluated: t('gate.report.evaluated'),
    check: t('gate.report.check'), result: t('gate.report.result'), measured: t('gate.report.measured'), severity: t('gate.report.severity'),
    fingerprint: t('gate.report.fingerprint'), disclaimer: t('gate.disclaimer'),
    checkLabel: Object.fromEntries(policy.checks.map((c) => [c.id, label(c)])),
    state: { pass: t('gate.state.pass'), fail: t('gate.state.fail'), waived: t('gate.state.waived'), missing: t('gate.state.missing') },
    sev: { blocking: t('gate.sev.blocking'), observation: t('gate.sev.observation'), review: t('gate.sev.review') },
    waived: t('gate.waivedBy', { reason: '{{reason}}', interpolation: { escapeValue: false } }),
  })
  const stem = stemOf(report.file.name)
  const html = () => brandHtml(buildGateReportHtml(result!, reportStrings(), company ? {} : brand, lang), company)
  const bcf = result ? gateBcfTopics(result, reportStrings()) : []

  const updateBrand = (b: GateBrand) => setBrand(saveBrand(b))
  const onLogo = async (f: File | undefined) => {
    if (!f) return
    const url = await readLogo(f)
    setLogoError(!url)
    if (url) updateBrand({ ...brand, logo: url })
  }

  const current = history.find((h) => h.sha256 === report.file.sha256)
  const cmp = current ? compareGate(current, history) : null
  const date = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(lang) }

  if (!result) return null
  return (
    <section aria-label={t('gate.heading')} className="flex flex-col gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 text-[13px] font-medium">{t('gate.heading')}</h3>
        <span data-testid="gate-outcome" className={`rounded-full border px-2 py-0.5 text-[12px] font-medium ${OUTCOME_TONE[result.outcome]}`}>{t(`gate.outcome.${result.outcome}`)}</span>
        <span className="text-[11.5px] text-[var(--text-faint)] tabular-nums">{t('gate.policyLine', { version: result.policy.version, fp: result.policy.fingerprint.slice(0, 8) })}</span>
        <span className="ml-auto flex gap-1.5">
          <button type="button" className={btn} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>{t(editing ? 'gate.editDone' : 'gate.edit')}</button>
          <button type="button" className={btn} onClick={() => setBranding((v) => !v)} aria-expanded={branding}>{t('gate.brand')}</button>
        </span>
      </div>
      {branding && (
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <input value={brand.org ?? ''} onChange={(e) => updateBrand({ ...brand, org: e.target.value })} placeholder={t('gate.brandOrg')} aria-label={t('gate.brandOrg')}
            className="h-7 min-w-[14rem] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2" />
          <label className={`${btn} inline-flex items-center cursor-pointer`}>
            {t('gate.brandLogo')}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { void onLogo(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {brand.logo && <img src={brand.logo} alt="" className="h-7 max-w-[120px] object-contain" />}
          {brand.logo && <button type="button" className="underline text-[var(--text-dim)]" onClick={() => updateBrand({ ...brand, logo: undefined })}>{t('gate.brandRemove')}</button>}
          {logoError && <span role="alert" className="text-[var(--danger)]">{t('gate.brandLogoTooBig')}</span>}
        </div>
      )}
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
                    {c.kind === 'clash_max' && (
                      <input type="number" min={0} aria-label={t('gate.clash.max')} value={c.max}
                        onChange={(e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 0) update(c.id, { max: n }) }}
                        className="h-7 w-16 rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 text-[12px] tabular-nums" />
                    )}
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
      {editing && (
        <div className="flex flex-wrap items-center gap-2 text-[12px]" data-testid="gate-policy-file">
          <button type="button" className={btn} onClick={exportPolicy}>{t('gate.policyFile.export')}</button>
          <label className={`${btn} inline-flex items-center cursor-pointer`}>
            {t('gate.policyFile.import')}
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importPolicy(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <span className="text-[11px] text-[var(--text-faint)]">{t('gate.policyFile.hint')}</span>
          {importError && <span role="alert" className="text-[var(--danger)]">{t('gate.policyFile.invalid')}</span>}
        </div>
      )}
      {editing && (
        <label className="flex items-center gap-2 text-[12px] text-[var(--text-dim)]">
          <input type="checkbox" checked={hasClash} onChange={toggleClash} data-testid="gate-clash-toggle" />
          {t('gate.clash.toggle')}
        </label>
      )}
      {hasClash && (
        <div className="flex flex-col gap-1 text-[12px] text-[var(--text-dim)]" data-testid="gate-clash">
          {clashEv ? (
            <>
              <p className="m-0">{t('gate.clash.summary', { elements: clashEv.elements, duplicates: clashEv.duplicates, hard: clashEv.hard })}</p>
              {clashEv.top.length > 0 && (
                <ul className="m-0 pl-4">
                  {clashEv.top.map((f, i) => (
                    <li key={i}>
                      {t(`gate.clash.kind.${f.kind}`)}: {f.a.name || f.a.ifcClass} × {f.b.name || f.b.ifcClass}
                      {f.kind === 'hard' && <span className="tabular-nums"> · {Math.round(f.depth * 1000)} mm</span>}
                      {f.a.globalId && <span className="font-mono text-[var(--text-faint)]"> · {f.a.globalId}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : <p className="m-0">{t('gate.clash.missing')}</p>}
          <p className="m-0 text-[11px] text-[var(--text-faint)]">{t('gate.clash.scope')}</p>
        </div>
      )}
      <div className="flex flex-col gap-1 border-t border-[var(--border)] pt-2 text-[12.5px]" data-testid="gate-history">
        <p className="m-0 font-medium">{t('gate.history.heading')}</p>
        {cmp ? (
          <>
            <p className="m-0 text-[var(--text-muted)]">
              {t('gate.history.since', { file: cmp.previous.file, date: date(cmp.previous.evaluatedAt) })}{' '}
              <span className={cmp.direction < 0 ? 'text-[var(--danger)] font-medium' : cmp.direction > 0 ? 'text-[var(--ok)] font-medium' : ''}>
                {t(`gate.outcome.${cmp.outcomeFrom}`)} → {t(`gate.outcome.${cmp.outcomeTo}`)}
              </span>
            </p>
            {cmp.changes.length === 0 ? <p className="m-0 text-[var(--text-faint)]">{t('gate.history.noChange')}</p> : (
              <ul className="m-0 pl-4">
                {cmp.changes.map((ch) => {
                  const c = byId.get(ch.id)
                  const bad = ch.change === 'worse' || ch.change === 'new_fail'
                  return (
                    <li key={ch.id} className={bad ? 'text-[var(--danger)]' : 'text-[var(--ok)]'}>
                      {t(`gate.history.change.${ch.change}`, { label: c ? label(c) : ch.id, from: ch.from ?? '—', to: ch.to ?? '—' })}
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        ) : <p className="m-0 text-[var(--text-faint)]">{t('gate.history.first')}</p>}
        {history.length > 1 && (
          <details className="text-[12px] text-[var(--text-dim)]">
            <summary className="cursor-pointer">{t('gate.history.revisions', { count: history.length })}</summary>
            <ol className="m-0 mt-1 pl-4 flex flex-col gap-0.5">
              {history.map((h) => (
                <li key={h.sha256} className={h.sha256 === report.file.sha256 ? 'font-medium text-[var(--text)]' : ''}>
                  {date(h.evaluatedAt)} · {h.file} · {t(`gate.outcome.${h.outcome}`)} · <span className="font-mono">{h.sha256.slice(0, 8)}</span>
                </li>
              ))}
            </ol>
            <button type="button" className="mt-1 underline" onClick={() => { clearHistory(pkgId, model); setHistory([]) }}>{t('gate.history.clear')}</button>
          </details>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btn} onClick={() => downloadText(html(), `${stem}.gate-report.html`, 'text/html')}>{t('gate.exportHtml')}</button>
        <button type="button" className={btn} onClick={() => printHtml(html())}>{t('gate.exportPdf')}</button>
        <button type="button" className={btn} disabled={bcf.length === 0} onClick={() => downloadBcfBlob(bcf, `${stem}.gate.bcfzip`)}>{t('gate.exportBcf', { count: bcf.length })}</button>
        <button type="button" className={btn} onClick={() => downloadText(JSON.stringify(result, null, 2), `${stem}.gate.json`, 'application/json')}>{t('gate.download')}</button>
      </div>
      <p className="m-0 text-[11.5px] text-[var(--text-faint)]">{t('gate.disclaimer')}</p>
    </section>
  )
}
