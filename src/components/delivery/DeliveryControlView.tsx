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
import { readDeliveryPrefill } from '../../lib/delivery/prefill'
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
import PackageBuilder, { PackageSummary, payloadFromState, requirementCount, stateFromPayload, type BuilderState } from './PackageBuilder'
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
  // The demo opens on the check and stays there; only a click opens the requirements.
  const [tab, setTab] = useState<'requirements' | 'check'>(() => (isDemo ? 'check' : 'requirements'))
  const [builder, setBuilder] = useState<BuilderState>(EMPTY_STATE)
  const [source, setSource] = useState<'builder' | 'imported_ids' | 'imported_package'>('builder')
  const [locked, setLocked] = useState<RequirementsPayload | null>(null)
  const payload = locked ?? payloadFromState(builder)
  const [pkgId, setPkgId] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  /** Demo models still downloading: counted in the totals before they are queued. */
  const [demoPending, setDemoPending] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const batchSize = useRef(0)

  useEffect(() => {
    document.title = t('meta.title')
  }, [t, lang])

  // From the viewer's pain card: `?score=&prefill=` seeds the builder with the
  // minimum score and the IDS the model just failed.
  useEffect(() => {
    if (window.location.hash.startsWith('#r=')) return
    const p = readDeliveryPrefill(window.location.search)
    if (!p) return
    setBuilder((b) => ({
      ...b,
      ...(p.minScore !== undefined ? { useScore: true, minScore: p.minScore } : {}),
      ...(p.ids ? { ids: p.ids, title: b.title || p.ids.name.replace(/\.(ids|xml)$/i, '') } : {}),
    }))
  }, [])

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
    setDemoPending(0)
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
    setDemoPending(DEMO_FILES.length)
    // One model at a time, each with a retry, queued as soon as it arrives: a
    // file that will not download is reported and skipped, never the whole demo.
    void (async () => {
      for (const url of DEMO_FILES) {
        const name = url.split('/').pop()!
        try {
          const file = await fetchDemoFile(url, name)
          // Same tick as enqueue's setRows: the total never flickers.
          setDemoPending((n) => Math.max(0, n - 1))
          await enqueue([file])
        } catch {
          setDemoPending((n) => Math.max(0, n - 1))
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
  const btn = 'h-8 px-2.5 rounded-md border border-[var(--border-control)] text-[12px] text-[var(--text)] hover:border-[var(--text-faint)] disabled:opacity-40'
  const link = 'p-0 text-[12.5px] text-[var(--text-dim)] underline-offset-2 hover:underline hover:text-[var(--text)]'
  const tabBtn = (id: 'requirements' | 'check') => `-mb-px h-10 px-0.5 border-b-2 text-[13px] tabular-nums ${tab === id ? 'border-[var(--text)] text-[var(--text)] font-medium' : 'border-transparent text-[var(--text-dim)] hover:text-[var(--text)]'}`

  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault()
    setDragging(false)
    void enqueue([...e.dataTransfer.files])
  }

  // Counts in the list header and the tab: queued files count from the start.
  const unfinished = rows.filter((r) => r.status === 'queued' || r.status === 'running').length + demoPending
  const totalCount = rows.length + demoPending
  const progressLine = unfinished > 0
    ? `${t('check.progress', { done: done.length, total: totalCount })} · ${t('check.queuedCount', { count: unfinished })}`
    : t('check.summary', { pass: passCount, total: done.length })

  /** One line that says why a submission fails, with numbers from the check. */
  const verdictText = (rep: SubmissionReport): string => {
    if (rep.verdict === 'pass') return t('check.pass')
    let why = ''
    if (rep.score && rep.score.state !== 'pass') why = `${t('check.col.score')} ${rep.score.value ?? '—'} < ${rep.score.min}`
    else if (rep.ids && rep.ids.state !== 'pass') {
      const f = rep.ids.failing[0]
      why = rep.ids.error ? t('check.idsError') : f ? `IDS: ${f.name} (${f.applicable === 0 ? t('check.noneFound') : `${f.failed}/${f.applicable}`})` : `IDS ${rep.ids.passed}/${rep.ids.total}`
    } else if (rep.naming && rep.naming.state !== 'pass' && rep.naming.issues[0]) why = `${t('check.col.naming')}: ${issueText(ti, rep.naming.issues[0])}`
    return why ? `${t('check.fail')} · ${why}` : t('check.fail')
  }

  // Desktop: File · Score · IDS · Name · Verdict · actions. Phone: file on top, the three numbers, then the verdict.
  const grid = 'grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1.4fr)_96px_52px_48px_minmax(0,2fr)_196px] sm:items-center'
  const num = 'flex items-baseline justify-between sm:justify-end tabular-nums text-[12.5px] sm:text-[13px]'
  const mLabel = 'sm:hidden mr-1 whitespace-nowrap text-[11px] text-[var(--text-faint)]'

  return (
    <div className="min-h-full bg-[var(--bg)] text-[var(--text)]">
      <main className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:py-10 flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <nav aria-label="Breadcrumb" className="text-[12.5px] text-[var(--text-dim)]">
              <a href="/" className="hover:text-[var(--text)]">IFC Viewer</a>
              <span className="mx-1.5 text-[var(--text-faint)]" aria-hidden>/</span>
              <span className="text-[var(--text)]" aria-current="page">{t('header.eyebrow')}</span>
            </nav>
            <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
              <LocaleSuggestion mode="switch" className="flex items-center gap-2 text-[12.5px] text-[var(--text-dim)]" />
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
              <p className="m-0 mt-2 text-[12px] text-[var(--text-faint)]">{locked.i ? t('supplier.label', { issuer: locked.i }) : t('supplier.labelNoIssuer')}</p>
              <h1 className="m-0 text-[22px] sm:text-[26px] font-semibold leading-tight">{locked.t}</h1>
              <p className="m-0 max-w-[720px] text-[13.5px] text-[var(--text-muted)]">{t('supplier.intro')}</p>
            </>
          ) : (
            <>
              <h1 className="m-0 mt-2 text-[22px] sm:text-[28px] font-semibold leading-tight">{t('header.title')}</h1>
              <p className="m-0 max-w-[760px] text-[13.5px] text-[var(--text-muted)]">{t('header.intro')}</p>
              {isDemo && <p className="m-0 text-[12.5px] text-[var(--text-faint)]">{t('header.demoBadge')}.</p>}
            </>
          )}
        </header>

        {role === 'receiver' && (
          <nav className="sticky top-0 z-10 -mx-4 px-4 flex gap-6 border-b border-[var(--border)] bg-[var(--bg)]" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'requirements'} className={tabBtn('requirements')} onClick={() => setTab('requirements')}>
              {t('tabs.requirementsShort')} <span className="text-[var(--text-faint)]">· {requirementCount(payload)}</span>
            </button>
            <button type="button" role="tab" aria-selected={tab === 'check'} className={tabBtn('check')} onClick={() => setTab('check')}>
              {t('tabs.submissionsShort')} <span className="text-[var(--text-faint)]">· {done.length}/{totalCount}</span>
            </button>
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
                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,320px)] md:items-start">
                  <div
                    onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                    className={`flex min-h-[64px] items-center gap-3 px-4 py-3 rounded-md border border-dashed transition-colors ${dragging ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong)]'}`}
                  >
                    <p className="m-0 min-w-0 flex-1 text-[13px] text-[var(--text-muted)]">{t(role === 'supplier' ? 'check.dropStripSupplier' : 'check.dropStrip')}</p>
                    <button type="button" onClick={() => fileInput.current?.click()} className="shrink-0 h-8 px-3 rounded-md border border-[var(--border-control)] bg-[var(--surface)] text-[12.5px] font-medium text-[var(--text)] hover:border-[var(--text-faint)]">{t('check.choose')}</button>
                    <input ref={fileInput} type="file" multiple accept=".ifc,.html,.htm,.json" className="hidden"
                      onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; void enqueue(fs) }} />
                  </div>
                  <div className="min-w-0">
                    {role === 'receiver' && <p className="m-0 mb-1 truncate text-[13px] font-medium">{payload.t}{payload.i ? <span className="text-[var(--text-faint)] font-normal"> · {payload.i}</span> : null}</p>}
                    <PackageSummary payload={payload} onEdit={role === 'receiver' ? () => setTab('requirements') : undefined} />
                  </div>
                </div>

                {totalCount > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="m-0 mr-auto text-[13px] font-medium tabular-nums" aria-live="polite">{progressLine}</p>
                    {unfinished > 0 && rows.length > 0 && <button type="button" className={btn} onClick={stop}>{t('check.cancel')}</button>}
                    {role === 'receiver' && done.length > 0 && (
                      <>
                        <button type="button" className={btn} onClick={() => { downloadText(summaryToCsv(summaryRows), `${stemOf(payload.t)}.summary.csv`, 'text/csv'); trackSubmissionReportDownloaded({ format: 'csv', scope: 'summary' }) }}>{t('check.export.csv')}</button>
                        <button type="button" className={btn} onClick={() => { printHtml(summaryHtml()); trackSubmissionReportDownloaded({ format: 'pdf', scope: 'summary' }) }}>{t('check.export.pdf')}</button>
                        <button type="button" className={btn} disabled={!done.some((r) => !r.fromReport && r.report!.verdict === 'fail')} onClick={downloadBcfAll}>{t('check.export.bcfAll')}</button>
                      </>
                    )}
                    {rows.length > 0 && <button type="button" className={btn} disabled={running} onClick={() => setRows([])}>{t('check.clear')}</button>}
                  </div>
                )}

                {rows.length > 0 && (
                  <div role="table" className="rounded-md border border-[var(--border)] bg-[var(--surface)]">
                    <div role="row" className={`${grid} hidden sm:grid px-3 py-2 border-b border-[var(--border)] text-[11.5px] text-[var(--text-faint)]`}>
                      <span role="columnheader">{t('check.col.file')}</span>
                      <span role="columnheader" className="text-right">{t('check.col.score')}</span>
                      <span role="columnheader" className="text-right">IDS</span>
                      <span role="columnheader" className="text-right">{t('check.col.naming')}</span>
                      <span role="columnheader">{t('check.col.verdict')}</span>
                      <span role="columnheader" className="sr-only">{t('check.col.decision')}</span>
                    </div>
                    {rows.map((r, idx) => {
                      const rep = r.report
                      const sub = submissionId(r)
                      const decision = rep ? decisions[sub] ?? 'open' : 'open'
                      const otherPkg = rep && r.fromReport && pkgId && rep.package.id !== pkgId
                      const pct = r.status === 'running' ? (r.phase === 'report' ? 100 : r.pct ?? 0) : 0
                      return (
                        <div key={r.key} role="rowgroup" className={idx > 0 ? 'border-t border-[var(--border)]' : ''}>
                          <div role="row" className={`${grid} px-3 py-2.5`}>
                            <div role="cell" className="col-span-3 sm:col-span-1 min-w-0">
                              <p className="m-0 truncate font-mono text-[12.5px]" title={r.name}>{r.name}</p>
                              {rep && (
                                <p className="m-0 truncate text-[11.5px] text-[var(--text-faint)] tabular-nums">
                                  {shortHash(rep.file.sha256)}
                                  {r.fromReport && <> · {t('check.fromReport')} · <span className={r.integrity === 'intact' ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}>{t(r.integrity === 'intact' ? 'check.intact' : 'check.edited')}</span></>}
                                  {r.fromReport && ifcHashes.has(rep.file.sha256) && <> · {t('check.hashMatch')}</>}
                                  {otherPkg && <> · <span className="text-[var(--warn)]">{t('check.otherPackage', { title: rep.package.title })}</span></>}
                                </p>
                              )}
                            </div>
                            <span role="cell" className={`${num} ${rep?.score?.state === 'fail' ? 'text-[var(--danger)]' : ''}`}>
                              <span className={mLabel}>{t('check.col.score')}</span>
                              {rep?.score ? <span>{rep.score.value ?? '—'}<span className="text-[var(--text-faint)]">/{rep.score.min}</span></span> : <span className="text-[var(--text-faint)]">—</span>}
                            </span>
                            <span role="cell" className={`${num} ${rep?.ids?.state === 'fail' ? 'text-[var(--danger)]' : ''}`}>
                              <span className={mLabel}>IDS</span>
                              {rep?.ids ? <span>{rep.ids.error ? '!' : `${rep.ids.passed}/${rep.ids.total}`}</span> : <span className="text-[var(--text-faint)]">—</span>}
                            </span>
                            <span role="cell" className={`${num} ${rep?.naming?.state === 'fail' ? 'text-[var(--danger)]' : ''}`}>
                              <span className={mLabel}>{t('check.col.naming')}</span>
                              {rep?.naming ? <span>{rep.naming.state === 'pass' ? '✓' : '✕'}</span> : <span className="text-[var(--text-faint)]">—</span>}
                            </span>
                            <div role="cell" className="col-span-3 sm:col-span-1 min-w-0 text-[12.5px]">
                              {r.status === 'queued' && <span className="text-[var(--text-faint)]">{t('check.queued')}</span>}
                              {r.status === 'running' && (
                                <div className="flex items-center gap-2">
                                  <span className="shrink-0 tabular-nums text-[var(--text-dim)]">{t(`check.phase.${r.phase && (pct > 0 || r.phase === 'report') ? r.phase : 'hash'}`, { pct })}</span>
                                  <span className="h-1 min-w-[40px] flex-1 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                                    <span className="block h-full bg-[var(--text-dim)] transition-[width]" style={{ width: `${pct}%` }} />
                                  </span>
                                </div>
                              )}
                              {r.status === 'error' && <span className="text-[var(--danger)]">{t('check.failedFile', { name: r.name })} <button type="button" className={`${link} underline`} onClick={() => retry(r.key)}>{t('check.retry')}</button></span>}
                              {rep && <span className={`block truncate ${rep.verdict === 'pass' ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`} title={verdictText(rep)}>{verdictText(rep)}</span>}
                            </div>
                            <div role="cell" className="col-span-3 sm:col-span-1 flex flex-wrap items-center gap-x-3 gap-y-1 sm:justify-end">
                              {rep && role === 'receiver' && (decision === 'open' ? (
                                <>
                                  <button type="button" className={link} onClick={() => decide(sub, 'accepted')}>{t('check.accept')}</button>
                                  <button type="button" className={link} onClick={() => decide(sub, 'rejected')}>{t('check.reject')}</button>
                                </>
                              ) : (
                                <button type="button" className={`${link} ${decision === 'accepted' ? '!text-[var(--ok)]' : '!text-[var(--danger)]'}`} onClick={() => decide(sub, 'open')} title={t('check.undo')}>
                                  {t(decision === 'accepted' ? 'check.accepted' : 'check.rejected')} ↺
                                </button>
                              ))}
                              {rep && <button type="button" className={link} onClick={() => setOpen(open === r.key ? null : r.key)} aria-expanded={open === r.key}>{t(open === r.key ? 'check.hide' : 'check.details')}</button>}
                            </div>
                          </div>
                          {rep && open === r.key && (
                            <div className="border-t border-[var(--border)] bg-[var(--bg)] px-3 py-3 flex flex-col gap-3 text-[12.5px]">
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
                        </div>
                      )
                    })}
                  </div>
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
    <aside className="p-4 rounded-md border border-[var(--border)] bg-[var(--surface)] flex flex-col gap-2">
      <span className="text-[12px] text-[var(--text-faint)]">{t('early.badge')}</span>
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
