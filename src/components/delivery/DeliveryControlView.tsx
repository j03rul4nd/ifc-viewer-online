// ─── /delivery/ — IFC delivery control ────────────────────────────────────────
// Receiver: sets a requirements package, sends the link, drops the models (or
// the reports) subcontractors send, decides accept / reject, exports CSV / PDF
// / BCF. Supplier (opened from a `#r=` link): drops its IFC files, sees what to
// fix, downloads a report whose fingerprint the receiver can re-check.
// Everything runs in this browser. The hosted parts (portal, history,
// notifications) are early access with an email, not functional billing.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IDS_EXAMPLES } from '../../lib/ids/ids-examples'
import { isoPreset } from '../../lib/requirements/iso-naming'
import type { RequirementsPayload } from '../../lib/requirements/requirements-link'
import { packageFromHash, packageId } from '../../lib/delivery/package'
import { runSubmissionCheck, type CheckPhase } from '../../lib/delivery/run-check'
import {
  buildReportHtml, buildSummaryHtml, parseReportText, shortHash, summaryToCsv, verifyReport,
  submissionId, type Decision, type ReportIntegrity, type ReportStrings, type SubmissionReport,
} from '../../lib/delivery/submission'
import { getRuleLabel, type ValidationIssue } from '../../types'
import { getRuleRemediation } from '../../i18n/rule-remediation'
import type { IdsResult } from '../../lib/ids/ids-types'
import { issuesToBcfTopics, downloadBcfBlob } from '../../lib/bcf'
import { idsResultToBcfTopics } from '../../lib/ids/ids-report'
import { sha256Hex } from '../../lib/certify/canonical'
import { trackSubmissionChecked, trackSubmissionReportDownloaded } from '../../lib/analytics'
import { toast } from '../../stores/toastStore'
import { issueText } from '../requirements/RequirementsBanner'
import NotifyMeForm from '../pricing/NotifyMeForm'
import { LocaleSuggestion } from '../LocaleSuggestion'
import PackageBuilder, { PackageSummary, payloadFromState, stateFromPayload, type BuilderState } from './PackageBuilder'
import { downloadText, printHtml, stemOf } from './download'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../theme'

type Tf = (k: string, o?: Record<string, unknown>) => string

interface Row {
  key: string
  name: string
  status: 'queued' | 'running' | 'done' | 'error'
  phase?: CheckPhase
  pct?: number
  file?: File
  report?: SubmissionReport
  issues?: ValidationIssue[]
  ids?: IdsResult | null
  fromReport?: boolean
  integrity?: ReportIntegrity
  /** An IFC and a report for the same bytes were both dropped. */
  hashMatch?: boolean
  error?: string
}

const DEMO_FILES = [
  '/models/poblenou/BCN-IVO-ZZ-XX-M3-A-0001.ifc',
  '/models/poblenou/BCN-IVO-ZZ-XX-M3-S-0001.ifc',
  '/models/poblenou/BCN-IVO-ZZ-XX-M3-M-0001.ifc',
  '/HelloWorld.ifc',
]

async function fetchDemoFile(url: string, name: string): Promise<File> {
  let last: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { cache: attempt ? 'reload' : 'default' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return new File([await res.blob()], name, { type: 'application/octet-stream' })
    } catch (err) {
      last = err
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)))
    }
  }
  throw last
}

const EMPTY_STATE: BuilderState = { title: '', issuer: '', useScore: true, minScore: 70, profile: 'basic', ids: null, naming: null }

const decisionKey = (pkg: string, sub: string): string => `ifc-delivery-decision:${pkg}:${sub}`
function readDecision(pkg: string, sub: string): Decision {
  try { const v = localStorage.getItem(decisionKey(pkg, sub)); return v === 'accepted' || v === 'rejected' ? v : 'open' } catch { return 'open' }
}
function writeDecision(pkg: string, sha: string, d: Decision): void {
  try { if (d === 'open') localStorage.removeItem(decisionKey(pkg, sha)); else localStorage.setItem(decisionKey(pkg, sha), d) } catch { /* private mode */ }
}

const scoreBucket = (v: number | null | undefined): string | null => (typeof v === 'number' ? `${Math.floor(v / 10) * 10}` : null)
const isIfc = (name: string): boolean => /\.ifc$/i.test(name)
const isReportFile = (name: string): boolean => /\.(html?|json)$/i.test(name)

export default function DeliveryControlView() {
  const { t: tt, i18n } = useTranslation('delivery' as never)
  const t = tt as unknown as Tf
  const { t: ti } = useTranslation('ids')
  const { t: tb } = useTranslation('toolbar')
  const { mode: themeMode, setMode: setThemeMode } = useTheme()
  const themeLabel = tb('theme.toggle', { mode: themeMode === 'light' ? tb('theme.light') : themeMode === 'system' ? tb('theme.system') : tb('theme.dark') })
  const lang = i18n.language

  const isDemo = useMemo(() => new URLSearchParams(window.location.search).get('demo') === '1', [])
  const [role, setRole] = useState<'receiver' | 'supplier'>('receiver')
  const [tab, setTab] = useState<'requirements' | 'check'>('requirements')
  const [builder, setBuilder] = useState<BuilderState>(EMPTY_STATE)
  const [source, setSource] = useState<'builder' | 'imported_ids' | 'imported_package'>('builder')
  const [locked, setLocked] = useState<RequirementsPayload | null>(null)
  const payload = locked ?? payloadFromState(builder)
  const [pkgId, setPkgId] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const batchSize = useRef(0)

  useEffect(() => {
    document.title = t('meta.title')
  }, [t, lang])

  // A subcontractor link (`#r=`) locks the package and opens the check.
  useEffect(() => {
    let cancelled = false
    void packageFromHash(window.location.hash).then((p) => {
      if (cancelled || !p) return
      setLocked(p)
      setRole('supplier')
      setTab('check')
    })
    return () => { cancelled = true }
  }, [])

  // Package id follows the package (decisions and report cross-checks key on it).
  useEffect(() => {
    let cancelled = false
    if (!payload) { setPkgId(''); return }
    void packageId(payload).then((id) => { if (!cancelled) setPkgId(id) })
    return () => { cancelled = true }
  }, [payload ? JSON.stringify(payload) : '']) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Queue ───────────────────────────────────────────────────────────────────
  const enqueue = useCallback(async (files: File[]): Promise<void> => {
    const ifcs: Row[] = []
    const reports: Row[] = []
    for (const f of files) {
      if (isIfc(f.name)) {
        ifcs.push({ key: `${f.name}:${f.size}:${f.lastModified}:${Math.random()}`, name: f.name, status: 'queued', file: f })
      } else if (isReportFile(f.name)) {
        const text = await f.text()
        const r = parseReportText(text)
        if (!r) { toast(t('check.notIfc', { name: f.name }), 'error'); continue }
        // Keyed by the file's own bytes: an edited copy keeps the original's fingerprint field.
        reports.push({ key: `report:${await sha256Hex(text)}`, name: r.file.name, status: 'done', report: r, fromReport: true, integrity: await verifyReport(r) })
      } else {
        toast(t('check.notIfc', { name: f.name }), 'error')
      }
    }
    batchSize.current = isDemo ? DEMO_FILES.length : ifcs.length || batchSize.current
    setRows((prev) => {
      const known = new Set(prev.map((r) => r.key))
      const fresh = reports.filter((r) => !known.has(r.key) && (known.add(r.key), true))
      return [...prev, ...fresh, ...ifcs]
    })
  }, [t, isDemo])

  const running = rows.some((r) => r.status === 'running')
  useEffect(() => {
    if (running || !payload || !pkgId) return
    const next = rows.find((r) => r.status === 'queued')
    if (!next?.file) return
    const controller = new AbortController()
    abortRef.current = controller
    const patch = (p: Partial<Row>): void => setRows((prev) => prev.map((r) => (r.key === next.key ? { ...r, ...p } : r)))
    patch({ status: 'running', phase: 'hash', pct: 0 })
    void (async () => {
      try {
        const bytes = new Uint8Array(await next.file!.arrayBuffer())
        const out = await runSubmissionCheck({ name: next.name, bytes }, payload, pkgId, {
          signal: controller.signal,
          onPhase: (phase, pct) => patch({ phase, pct: Math.round(pct) }),
        })
        patch({ status: 'done', report: out.report, issues: out.issues, ids: out.ids, file: undefined })
        trackSubmissionChecked({
          pass: out.report.verdict === 'pass', role, batch_size: batchSize.current,
          score_bucket: scoreBucket(out.report.score?.value),
          ...(out.report.ids ? { ids_pass: out.report.ids.state === 'pass' } : {}),
          ...(out.report.naming ? { naming_pass: out.report.naming.state === 'pass' } : {}),
          demo: isDemo,
        })
      } catch {
        if (controller.signal.aborted) patch({ status: 'queued', phase: undefined, pct: undefined })
        else { patch({ status: 'error', phase: undefined, pct: undefined }); toast(t('check.failedFile', { name: next.name }), 'error') }
      }
    })()
  }, [rows, running, payload, pkgId, role, isDemo, t])

  const stop = (): void => {
    abortRef.current?.abort()
    setRows((prev) => prev.filter((r) => r.status !== 'queued' && r.status !== 'running'))
  }

  // Reports and IFCs for the same bytes vouch for each other.
  const ifcHashes = useMemo(() => new Set(rows.filter((r) => !r.fromReport && r.report).map((r) => r.report!.file.sha256)), [rows])

  // Decisions: local, per package and submission.
  useEffect(() => {
    if (!pkgId) return
    const next: Record<string, Decision> = {}
    for (const r of rows) if (r.report) { const id = submissionId(r); next[id] = readDecision(pkgId, id) }
    setDecisions(next)
  }, [rows, pkgId])
  const decide = (sub: string, d: Decision): void => {
    writeDecision(pkgId, sub, d)
    setDecisions((prev) => ({ ...prev, [sub]: d }))
  }
  const retry = (key: string): void => setRows((prev) => prev.map((r) => (r.key === key && r.status === 'error' ? { ...r, status: 'queued' } : r)))

  // ── Demo ────────────────────────────────────────────────────────────────────
  const demoStarted = useRef(false)
  useEffect(() => {
    if (!isDemo || demoStarted.current || window.location.hash.startsWith('#r=')) return
    demoStarted.current = true
    const ex = IDS_EXAMPLES.find((x) => x.id === 'has-walls') ?? IDS_EXAMPLES[0]
    const naming = isoPreset([
      ti('requirements.naming.fields.project'), ti('requirements.naming.fields.originator'), ti('requirements.naming.fields.volume'),
      ti('requirements.naming.fields.level'), ti('requirements.naming.fields.type'), ti('requirements.naming.fields.role'),
      ti('requirements.naming.fields.number'),
    ])
    delete naming.st
    delete naming.rv
    setBuilder({ title: 'Poblenou · coordination stage 2', issuer: 'Demo contractor', useScore: true, minScore: 80, profile: 'quality', ids: { xml: ex.xml, name: ex.fileName }, naming })
    setTab('check')
    // One model at a time, each with a retry, queued as soon as it arrives: a
    // file that will not download is reported and skipped, never the whole demo.
    void (async () => {
      for (const url of DEMO_FILES) {
        const name = url.split('/').pop()!
        try {
          const file = await fetchDemoFile(url, name)
          await enqueue([file])
        } catch {
          toast(t('check.failedFile', { name }), 'error')
        }
      }
    })()
  }, [isDemo, enqueue, ti, t])

  // ── Strings for the downloadable files ─────────────────────────────────────
  const reportStrings = (r: SubmissionReport): ReportStrings => {
    const fixText: ReportStrings['fixText'] = {}
    for (const f of r.fixes) fixText[f.ruleId] = { label: getRuleLabel(f.ruleId, lang), summary: getRuleRemediation(f.ruleId, lang)?.summary ?? '' }
    const k = (key: string): string => t(`report.${key}`)
    return {
      docTitle: k('docTitle'), from: k('from'), verdictPass: k('verdictPass'), verdictFail: k('verdictFail'),
      requirement: k('requirement'), result: k('result'), scoreLine: k('scoreLine'), idsLine: k('idsLine'),
      idsError: k('idsError'), namingLine: k('namingLine'), namingPass: k('namingPass'), namingFail: k('namingFail'),
      failingSpecs: k('failingSpecs'), noneFound: k('noneFound'), fixHeading: k('fixHeading'), noFixes: k('noFixes'), elements: k('elements'),
      file: k('file'), fileHash: k('fileHash'), checked: k('checked'), fingerprint: k('fingerprint'),
      verifyNote: k('verifyNote'), disclaimer: k('disclaimer'),
      namingIssues: (r.naming?.issues ?? []).map((i) => issueText(ti, i)),
      fixText,
    }
  }

  const done = rows.filter((r) => r.report)
  const summaryRows = done.map((r) => ({ report: r.report!, decision: decisions[submissionId(r)] ?? 'open', integrity: r.integrity }))

  const downloadReport = (r: Row, format: 'html' | 'json'): void => {
    const rep = r.report!
    if (format === 'html') downloadText(buildReportHtml(rep, reportStrings(rep), lang), `${stemOf(rep.file.name)}.delivery-report.html`, 'text/html')
    else downloadText(JSON.stringify(rep, null, 2), `${stemOf(rep.file.name)}.delivery-report.json`, 'application/json')
    trackSubmissionReportDownloaded({ format, scope: 'single', pass: rep.verdict === 'pass' })
  }

  const bcfTopics = (r: Row) => {
    const errors = (r.issues ?? []).filter((i) => i.severity !== 'info').slice(0, 500)
    const topics = [...issuesToBcfTopics(errors), ...(r.ids ? idsResultToBcfTopics(r.ids) : [])]
    return topics.map((tp) => ({ ...tp, title: `${r.name} · ${tp.title}` }))
  }
  const downloadBcf = (r: Row): void => {
    downloadBcfBlob(bcfTopics(r), `${stemOf(r.name)}.bcfzip`)
    trackSubmissionReportDownloaded({ format: 'bcf', scope: 'single', pass: r.report?.verdict === 'pass' })
  }
  const downloadBcfAll = (): void => {
    const all = done.filter((r) => !r.fromReport && r.report!.verdict === 'fail').flatMap(bcfTopics)
    if (!all.length) return
    downloadBcfBlob(all, `${stemOf(payload?.t ?? 'delivery')}.bcfzip`)
    trackSubmissionReportDownloaded({ format: 'bcf', scope: 'summary' })
  }
  const passCount = done.filter((r) => r.report!.verdict === 'pass').length
  const summaryHtml = (): string => buildSummaryHtml(summaryRows, {
    title: t('report.summaryTitle'),
    packageLine: `${payload?.t ?? ''}${payload?.i ? ` · ${payload.i}` : ''}`,
    counts: t('check.summary', { pass: passCount, total: done.length }),
    cols: [t('check.col.file'), t('check.col.verdict'), t('check.col.score'), t('check.col.ids'), t('check.col.naming'), t('check.col.decision')],
    pass: t('check.pass'), fail: t('check.fail'),
    decisions: { accepted: t('check.accepted'), rejected: t('check.rejected'), open: '—' },
    disclaimer: t('report.disclaimer'),
  }, lang)

  // ── Render ──────────────────────────────────────────────────────────────────
  const btn = 'h-8 px-2.5 rounded-md border border-[var(--border-control)] text-[12px] text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-40'
  const tabBtn = (id: 'requirements' | 'check') => `h-9 px-3 rounded-md text-[13px] font-medium ${tab === id ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`

  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault()
    setDragging(false)
    void enqueue([...e.dataTransfer.files])
  }

  return (
    <div className="min-h-full bg-[var(--bg)] text-[var(--text)]">
      <main className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:py-10 flex flex-col gap-6">
        <LocaleSuggestion mode="switch" className="-mb-3 flex items-center gap-3 text-[13px] text-[var(--text-dim)]" />
        <header className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <p className="m-0 text-[12px] uppercase tracking-wide text-[var(--accent)]">{t('header.eyebrow')}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : themeMode === 'light' ? 'system' : 'dark')}
                title={themeLabel}
                aria-label={themeLabel}
                className="flex items-center justify-center h-8 w-8 rounded-md text-[var(--text-dim)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]"
              >
                {themeMode === 'light' ? <Sun aria-hidden size={15} /> : themeMode === 'system' ? <Monitor aria-hidden size={15} /> : <Moon aria-hidden size={15} />}
              </button>
              <a href="/" className="text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)]">{t('header.backToViewer')}</a>
            </div>
          </div>
          {role === 'supplier' && locked ? (
            <>
              <p className="m-0 text-[12px] text-[var(--text-faint)]">{locked.i ? t('supplier.label', { issuer: locked.i }) : t('supplier.labelNoIssuer')}</p>
              <h1 className="m-0 text-[22px] sm:text-[26px] font-semibold leading-tight">{locked.t}</h1>
              <p className="m-0 max-w-[720px] text-[13.5px] text-[var(--text-muted)]">{t('supplier.intro')}</p>
              <PackageSummary payload={locked} />
            </>
          ) : (
            <>
              <h1 className="m-0 text-[22px] sm:text-[28px] font-semibold leading-tight">{t('header.title')}</h1>
              <p className="m-0 max-w-[760px] text-[13.5px] text-[var(--text-muted)]">{t('header.intro')}</p>
              {isDemo && <p className="m-0 self-start px-2 py-0.5 rounded bg-[var(--surface-2)] text-[12px] text-[var(--text-dim)]">{t('header.demoBadge')}</p>}
            </>
          )}
        </header>

        {role === 'receiver' && (
          <nav className="flex gap-2" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'requirements'} className={tabBtn('requirements')} onClick={() => setTab('requirements')}>{t('tabs.requirements')}</button>
            <button type="button" role="tab" aria-selected={tab === 'check'} className={tabBtn('check')} onClick={() => setTab('check')}>{t('tabs.check')}</button>
          </nav>
        )}

        {role === 'receiver' && tab === 'requirements' && (
          <PackageBuilder
            state={builder}
            onChange={setBuilder}
            importedFrom={source}
            onImported={(p, src) => { setBuilder(stateFromPayload(p)); setSource(src) }}
            onCheck={() => setTab('check')}
          />
        )}

        {tab === 'check' && (
          <section className="flex flex-col gap-4">
            {!payload ? (
              <p className="m-0 text-[13px] text-[var(--text-dim)]">{t('check.noPackage')}</p>
            ) : (
              <>
                {role === 'receiver' && (
                  <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                    <p className="m-0 text-[13px] font-medium">{payload.t}{payload.i ? <span className="text-[var(--text-faint)] font-normal"> · {payload.i}</span> : null}</p>
                    <div className="mt-1"><PackageSummary payload={payload} /></div>
                  </div>
                )}
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={`flex flex-col items-center justify-center gap-2 px-4 py-7 rounded-xl border-2 border-dashed text-center transition-colors ${dragging ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong)]'}`}
                >
                  <p className="m-0 text-[14px] font-medium">{t('check.drop')}</p>
                  <p className="m-0 max-w-[560px] text-[12px] text-[var(--text-faint)]">{t(role === 'supplier' ? 'check.dropHintSupplier' : 'check.dropHint')}</p>
                  <button type="button" onClick={() => fileInput.current?.click()} className="mt-1 h-9 px-4 rounded-md bg-[var(--accent)] text-[var(--accent-contrast)] text-[13px] font-medium hover:brightness-110">{t('check.choose')}</button>
                  <input ref={fileInput} type="file" multiple accept=".ifc,.html,.htm,.json" className="hidden"
                    onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; void enqueue(fs) }} />
                </div>

                {rows.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="m-0 mr-auto text-[13px] font-medium">{t('check.summary', { pass: passCount, total: done.length })}</p>
                    {rows.some((r) => r.status === 'queued' || r.status === 'running') && <button type="button" className={btn} onClick={stop}>{t('check.cancel')}</button>}
                    {role === 'receiver' && done.length > 0 && (
                      <>
                        <button type="button" className={btn} onClick={() => { downloadText(summaryToCsv(summaryRows), `${stemOf(payload.t)}.summary.csv`, 'text/csv'); trackSubmissionReportDownloaded({ format: 'csv', scope: 'summary' }) }}>{t('check.export.csv')}</button>
                        <button type="button" className={btn} onClick={() => { printHtml(summaryHtml()); trackSubmissionReportDownloaded({ format: 'pdf', scope: 'summary' }) }}>{t('check.export.pdf')}</button>
                        <button type="button" className={btn} disabled={!done.some((r) => !r.fromReport && r.report!.verdict === 'fail')} onClick={downloadBcfAll}>{t('check.export.bcfAll')}</button>
                      </>
                    )}
                    <button type="button" className={btn} disabled={running} onClick={() => setRows([])}>{t('check.clear')}</button>
                  </div>
                )}

                {rows.length > 0 && (
                  <ul className="m-0 p-0 list-none flex flex-col gap-2">
                    {rows.map((r) => {
                      const rep = r.report
                      const sub = submissionId(r)
                      const decision = rep ? decisions[sub] ?? 'open' : 'open'
                      const otherPkg = rep && r.fromReport && pkgId && rep.package.id !== pkgId
                      return (
                        <li key={r.key} className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${!rep ? 'bg-[var(--text-faint)]' : rep.verdict === 'pass' ? 'bg-[var(--ok)]' : 'bg-[var(--danger)]'}`} aria-hidden />
                            <div className="min-w-0 flex-1 basis-[220px]">
                              <p className="m-0 truncate font-mono text-[12.5px]" title={r.name}>{r.name}</p>
                              <p className="m-0 text-[11.5px] text-[var(--text-faint)]">
                                {r.status === 'queued' && t('check.queued')}
                                {r.status === 'running' && t(`check.phase.${r.phase ?? 'hash'}`, { pct: r.pct ?? 0 })}
                                {r.status === 'error' && <>{t('check.failedFile', { name: r.name })} <button type="button" className="ml-1 underline text-[var(--accent)]" onClick={() => retry(r.key)}>{t('check.retry')}</button></>}
                                {rep && (
                                  <>
                                    {shortHash(rep.file.sha256)}
                                    {r.fromReport && <> · {t('check.fromReport')} · <span className={r.integrity === 'intact' ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}>{t(r.integrity === 'intact' ? 'check.intact' : 'check.edited')}</span></>}
                                    {r.fromReport && ifcHashes.has(rep.file.sha256) && <> · {t('check.hashMatch')}</>}
                                    {otherPkg && <> · <span className="text-[var(--warn)]">{t('check.otherPackage', { title: rep.package.title })}</span></>}
                                  </>
                                )}
                              </p>
                            </div>
                            {rep && (
                              <>
                                <span className={`text-[12.5px] font-semibold ${rep.verdict === 'pass' ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>{t(rep.verdict === 'pass' ? 'check.pass' : 'check.fail')}</span>
                                <span className="flex gap-3 text-[12px] text-[var(--text-dim)]">
                                  {rep.score && <span title={t('check.col.score')}>HS {rep.score.value ?? '—'}/{rep.score.min}</span>}
                                  {rep.ids && <span title={t('check.col.ids')}>IDS {rep.ids.passed}/{rep.ids.total}</span>}
                                  {rep.naming && <span title={t('check.col.naming')}>{rep.naming.state === 'pass' ? '✔' : '✘'} {t('check.col.naming')}</span>}
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {role === 'receiver' && (decision === 'open' ? (
                                    <>
                                      <button type="button" className={`${btn} text-[var(--ok)]`} onClick={() => decide(sub, 'accepted')}>{t('check.accept')}</button>
                                      <button type="button" className={`${btn} text-[var(--danger)]`} onClick={() => decide(sub, 'rejected')}>{t('check.reject')}</button>
                                    </>
                                  ) : (
                                    <button type="button" className={btn} onClick={() => decide(sub, 'open')} title={t('check.undo')}>
                                      {t(decision === 'accepted' ? 'check.accepted' : 'check.rejected')} ↺
                                    </button>
                                  ))}
                                  <button type="button" className={btn} onClick={() => setOpen(open === r.key ? null : r.key)} aria-expanded={open === r.key}>{t(open === r.key ? 'check.hide' : 'check.details')}</button>
                                </div>
                              </>
                            )}
                          </div>
                          {rep && open === r.key && (
                            <div className="border-t border-[var(--border)] p-3 flex flex-col gap-3 text-[12.5px]">
                              <div className="flex flex-col gap-1 text-[var(--text-muted)]">
                                {rep.score && <p className="m-0">{rep.score.state === 'pass' ? '✔' : '✘'} {t('check.col.score')}: {rep.score.value ?? '—'} / {rep.score.min}</p>}
                                {rep.ids && (
                                  <div>
                                    <p className="m-0">{rep.ids.state === 'pass' ? '✔' : '✘'} {rep.ids.error ? t('check.idsError') : `${rep.ids.name ?? 'IDS'}: ${rep.ids.passed}/${rep.ids.total}`}</p>
                                    {rep.ids.failing.length > 0 && (
                                      <ul className="m-0 mt-1 pl-4 text-[12px] text-[var(--text-faint)]">
                                        <li className="list-none -ml-4">{t('check.failingSpecs')}</li>
                                        {rep.ids.failing.slice(0, 10).map((f, k) => <li key={k}>{f.name} — {f.applicable === 0 ? t('check.noneFound') : `${f.failed}/${f.applicable}`}</li>)}
                                      </ul>
                                    )}
                                  </div>
                                )}
                                {rep.naming && (
                                  <div>
                                    <p className="m-0">{rep.naming.state === 'pass' ? '✔' : '✘'} <span className="font-mono">{rep.naming.stem}</span></p>
                                    {rep.naming.issues.length > 0 && (
                                      <ul className="m-0 mt-1 pl-4 text-[12px] text-[var(--text-faint)]">
                                        {rep.naming.issues.slice(0, 6).map((i, k) => <li key={k}>{issueText(ti, i)}</li>)}
                                      </ul>
                                    )}
                                  </div>
                                )}
                              </div>
                              <div>
                                <p className="m-0 mb-1 font-medium">{t('check.fixes')}</p>
                                {rep.fixes.length === 0 ? <p className="m-0 text-[var(--text-faint)]">{t('check.noFixes')}</p> : (
                                  <ol className="m-0 pl-5 flex flex-col gap-1.5">
                                    {rep.fixes.map((f) => (
                                      <li key={f.ruleId}>
                                        <span className={f.severity === 'error' ? 'text-[var(--danger)] font-medium' : 'text-[var(--warn)] font-medium'}>{getRuleLabel(f.ruleId, lang)}</span>
                                        <span className="text-[var(--text-faint)]"> · {t('check.elements', { count: f.count })}</span>
                                        {getRuleRemediation(f.ruleId, lang)?.summary && <p className="m-0 text-[12px] text-[var(--text-dim)]">{getRuleRemediation(f.ruleId, lang)!.summary}</p>}
                                      </li>
                                    ))}
                                  </ol>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <button type="button" className={btn} onClick={() => downloadReport(r, 'html')}>{t('check.export.report')}</button>
                                <button type="button" className={btn} onClick={() => downloadReport(r, 'json')}>{t('check.export.json')}</button>
                                <button type="button" className={btn} onClick={() => { printHtml(buildReportHtml(rep, reportStrings(rep), lang)); trackSubmissionReportDownloaded({ format: 'pdf', scope: 'single', pass: rep.verdict === 'pass' }) }}>{t('check.export.pdf')}</button>
                                {!r.fromReport && <button type="button" className={btn} onClick={() => downloadBcf(r)}>{t('check.export.bcf')}</button>}
                              </div>
                              {role === 'supplier' && <p className="m-0 text-[12px] text-[var(--text-faint)]">{t('check.supplierNext')}</p>}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </>
            )}
          </section>
        )}

        <EarlyAccess role={role} />
        <p className="m-0 text-[12px] text-[var(--text-faint)]">{t('early.free')}</p>
      </main>
    </div>
  )
}

function EarlyAccess({ role }: { role: 'receiver' | 'supplier' }) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as Tf
  return (
    <aside className="p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] flex flex-col gap-2">
      <span className="self-start px-2 py-0.5 rounded bg-[var(--accent)]/15 text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)]">{t('early.badge')}</span>
      <h2 className="m-0 text-[15px] font-semibold">{t('early.title')}</h2>
      <p className="m-0 text-[12.5px] text-[var(--text-dim)]">{t('early.intro')}</p>
      <ul className="m-0 pl-5 text-[12.5px] text-[var(--text-muted)] flex flex-col gap-0.5">
        <li>{t('early.portal')}</li>
        <li>{t('early.history')}</li>
        <li>{t('early.notify')}</li>
      </ul>
      <div className="max-w-[460px]">
        <NotifyMeForm
          source={`delivery_control:early_access:${role}`}
          label={t('early.label')}
          text={{ submit: t('early.submit'), thanks: t('early.thanks'), error: t('early.error') }}
          lead={{ surface: 'delivery_control', topic: 'delivery_control', category: 'early_access', role }}
        />
      </div>
    </aside>
  )
}
