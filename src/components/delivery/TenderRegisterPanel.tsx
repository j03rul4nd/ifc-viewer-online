// ─── Requirement register (Tender Compliance TC-2) ────────────────────────────
// The receiver writes down what the tender asks for, with where it says so
// (document, page, clause, quote) and how it is verified. "Use in package"
// compiles the verifiable records into the package below (IDS, naming, score,
// gate); manual and document records stay here with their sign-offs.
// Statuses come from evidence only (src/lib/tender/status.ts, D-39).

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { EirRule, EirRuleType, EirSeverity } from '../../lib/eir'
import type { GateCheck, GateSeverity } from '../../lib/quality-gate/gate'
import type { NamingRule } from '../../lib/requirements/iso-naming'
import type { RequirementsPayload } from '../../lib/requirements/requirements-link'
import {
  acceptRecord, buildMatrixHtml, registerBcfTopics, extractClauses, parseDelimited, recordsFromClauses, recordsFromSheet, xlsxRows, buildMatrixXlsx, compileRegister, deriveStatus, recordsFromIds, type MatrixStrings, isMachineVerified, newRegister, nextRecordId, parseRegisterJson, registerToJson,
  registerTotals, setOverride, signOff,
  type MethodKind, type RequirementCategory, type RequirementRecord, type RequirementRegister, type RequirementStatus,
  type VerificationMethod,
} from '../../lib/tender'
import { clearRegister, loadRegister, REGISTER_EVENT, saveCompiled, saveRegister } from '../../lib/tender/register-store'
import { printHtml } from './download'
import { downloadBcfBlob } from '../../lib/bcf'
import { bcfAuthorDefault, brandHtml } from '../../lib/brand/company-brand'
import { useCompanyBrand } from '../../hooks/useCompanyBrand'
import { EirDatalists, RULE_TYPES, SEVERITIES, defaultsForType, inputCls, RuleFields, RuleScope } from '../eir/EirRuleFields'

const CATEGORIES: RequirementCategory[] = ['model_data', 'naming', 'quality', 'coordination', 'delivery', 'document', 'other']
const METHODS: MethodKind[] = ['ids', 'naming', 'gate', 'manual', 'document']
const GATE_SEVERITIES: GateSeverity[] = ['blocking', 'observation', 'review']
const TONE: Record<RequirementStatus, string> = {
  open: 'text-[var(--text-muted)] border-[var(--border)]',
  in_progress: 'text-[var(--warn)] border-[color-mix(in_srgb,var(--warn)_45%,transparent)]',
  met: 'text-[var(--ok)] border-[color-mix(in_srgb,var(--ok)_45%,transparent)]',
  not_met: 'text-[var(--danger)] border-[color-mix(in_srgb,var(--danger)_45%,transparent)]',
  waived: 'text-[var(--text-faint)] border-[var(--border)]',
  not_applicable: 'text-[var(--text-faint)] border-[var(--border)]',
}
const btn = 'h-8 px-2.5 rounded-md border border-[var(--border-control)] text-[12px] text-[var(--text)] hover:border-[var(--text-faint)] disabled:opacity-40'
const field = 'h-8 px-2 rounded-md bg-[var(--surface-2)] border border-[var(--border-control)] text-[12.5px] text-[var(--text)] outline-none focus:border-[var(--accent)]'

function defaultMethod(kind: MethodKind): VerificationMethod {
  switch (kind) {
    case 'ids': return { kind, rule: { id: 'r', type: 'requiredProperty', entity: 'IfcDoor', pset: 'Pset_DoorCommon', property: 'FireRating', severity: 'error' } }
    case 'gate': return { kind, check: { id: 'g', kind: 'min_score', min: 70, severity: 'blocking' } }
    default: return { kind }
  }
}

function download(text: string, name: string): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export default function TenderRegisterPanel({ naming, title, issuer, onUse }: {
  /** The package's naming rule: what `naming` records compile to. */
  naming: NamingRule | null
  title: string
  issuer: string
  onUse: (payload: RequirementsPayload) => void
}) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as (k: string, o?: Record<string, unknown>) => string
  const company = useCompanyBrand()
  const [reg, setReg] = useState<RequirementRegister | null>(() => loadRegister())
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    const on = () => setReg(loadRegister())
    window.addEventListener(REGISTER_EVENT, on)
    return () => window.removeEventListener(REGISTER_EVENT, on)
  }, [])
  const commit = (next: RequirementRegister) => setReg(saveRegister(next))
  const patch = (id: string, fn: (r: RequirementRecord) => RequirementRecord) => {
    if (!reg) return
    commit({ ...reg, records: reg.records.map((r) => (r.id === id ? fn(r) : r)) })
  }
  const totals = useMemo(() => (reg ? registerTotals(reg) : null), [reg])

  const create = () => { const r = newRegister(title || t('tender.defaultTitle')); commit(r); setOpen(null) }
  const add = () => {
    if (!reg) return
    const id = nextRecordId(reg)
    commit({ ...reg, records: [...reg.records, { id, text: '', category: 'model_data', method: defaultMethod('manual'), status: 'open', evidence: [], origin: 'manual' }] })
    setOpen(id)
  }
  const importFile = async (f: File | undefined) => {
    if (!f) return
    const out = f.size < 5_000_000 ? parseRegisterJson(await f.text()) : null
    if (!out) { setError(t('tender.importInvalid')); return }
    setError(null)
    setNotice(out.dropped.length ? t('tender.importDropped', { count: out.dropped.length }) : null)
    commit(out.register)
  }
  const use = () => {
    if (!reg) return
    const { payload, compiled, skipped } = compileRegister(reg, { naming: naming ?? undefined, title: title || reg.title, issuer })
    if (!payload) { setError(t('tender.nothingToCompile')); return }
    setError(null)
    const noRule = skipped.filter((s) => s.reason === 'no_naming_rule').length
    setNotice(t('tender.used', { count: compiled.size }) + (noRule ? ` ${t('tender.noNamingRule', { count: noRule })}` : ''))
    saveCompiled(compiled)
    onUse(payload)
  }

  const importIds = async (f: File | undefined) => {
    if (!reg || !f) return
    const out = f.size < 5_000_000 ? recordsFromIds(reg, await f.text()) : null
    if (!out) { setError(t('tender.idsInvalid')); return }
    setError(null)
    setNotice(t('tender.idsProposed', { count: out.added }) + (out.warnings.length ? ` ${t('tender.idsSkipped', { count: out.warnings.length })}` : ''))
    commit(out.register)
  }
  const [reading, setReading] = useState(false)
  const importPdf = async (f: File | undefined) => {
    if (!reg || !f) return
    if (f.size > 50_000_000) { setError(t('tender.pdfTooBig')); return }
    setReading(true); setError(null); setNotice(null)
    try {
      const { pdfPagesText } = await import('../../lib/tender/pdf-text')
      const pages = await pdfPagesText(new Uint8Array(await f.arrayBuffer()))
      const cands = extractClauses(pages)
      if (!cands.length) { setNotice(t(pages.join('').trim() ? 'tender.pdfNone' : 'tender.pdfNoText')); return }
      const doc = reg.sources.find((d) => d.name === f.name) ?? { id: `doc-${reg.sources.length + 1}-${Date.now().toString(36)}`, name: f.name.slice(0, 260) }
      const withDoc = reg.sources.some((d) => d.id === doc.id) ? reg : { ...reg, sources: [...reg.sources, doc] }
      commit(recordsFromClauses(withDoc, cands, doc.id))
      setNotice(t('tender.pdfProposed', { count: cands.length, pages: pages.length }))
    } catch { setError(t('tender.pdfInvalid')) } finally { setReading(false) }
  }
  const importSheet = async (f: File | undefined) => {
    if (!reg || !f) return
    if (f.size > 20_000_000) { setError(t('tender.sheetInvalid')); return }
    setError(null); setNotice(null)
    try {
      const rows = /\.xlsx$/i.test(f.name) ? await xlsxRows(new Uint8Array(await f.arrayBuffer())) : parseDelimited(await f.text())
      const doc = reg.sources.find((d) => d.name === f.name) ?? { id: `doc-${reg.sources.length + 1}-${Date.now().toString(36)}`, name: f.name.slice(0, 260) }
      const withDoc = reg.sources.some((d) => d.id === doc.id) ? reg : { ...reg, sources: [...reg.sources, doc] }
      const out = recordsFromSheet(withDoc, rows, doc.id)
      if (!out) { setError(t('tender.sheetNoColumn')); return }
      commit(out.register)
      setNotice(t('tender.sheetProposed', { count: out.added }))
    } catch { setError(t('tender.sheetInvalid')) }
  }
  const strings = (): MatrixStrings => ({
    sheet: t('tender.matrix.sheet'), title: t('tender.matrix.title'), generated: t('tender.matrix.generated'),
    columns: {
      id: 'ID', ref: t('tender.f.ref'), text: t('tender.f.text'), source: t('tender.f.source'), category: t('tender.f.category'), method: t('tender.f.method'),
      owner: t('tender.f.owner'), due: t('tender.f.due'), status: t('tender.matrix.status'), evidence: t('tender.matrix.evidence'), sha: 'SHA-256',
      date: t('tender.matrix.date'), note: t('tender.matrix.note'),
    },
    status: Object.fromEntries((['open', 'in_progress', 'met', 'not_met', 'waived', 'not_applicable'] as const).map((k) => [k, t(`tender.status.${k}`)])) as MatrixStrings['status'],
    method: Object.fromEntries(METHODS.map((k) => [k, t(`tender.method.${k}`)])) as MatrixStrings['method'],
    category: Object.fromEntries(CATEGORIES.map((k) => [k, t(`tender.cat.${k}`)])) as MatrixStrings['category'],
    totals: t('tender.totals', { total: '{{total}}', met: '{{met}}', notMet: '{{notMet}}', open: '{{open}}' }),
    footer: t('tender.matrix.footer'),
  })
  const stem = () => reg?.title.replace(/[^\w.-]+/g, '-').toLowerCase() || 'register'
  const matrixXlsx = async () => {
    if (!reg) return
    const bytes = await buildMatrixXlsx(reg, strings())
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    a.download = `${stem()}-compliance-matrix.xlsx`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  }

  if (!reg) {
    return (
      <section className="flex flex-col gap-2 rounded-lg border border-[var(--border)] p-3" data-testid="tender-register">
        <h3 className="m-0 text-[14px] font-semibold">{t('tender.heading')}</h3>
        <p className="m-0 text-[12.5px] text-[var(--text-dim)]">{t('tender.intro')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={create}>{t('tender.create')}</button>
          <label className={`${btn} inline-flex items-center cursor-pointer`}>
            {t('tender.import')}
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>
        {error && <p role="alert" className="m-0 text-[12px] text-[var(--danger)]">{error}</p>}
      </section>
    )
  }

  const accepted = reg.records.filter((r) => r.origin !== 'proposed')
  const proposed = reg.records.filter((r) => r.origin === 'proposed')
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-[var(--border)] p-3" data-testid="tender-register">
      <EirDatalists />
      <div className="flex flex-wrap items-center gap-2">
        <input value={reg.title} onChange={(e) => commit({ ...reg, title: e.target.value })} aria-label={t('tender.title')}
          className={`${field} min-w-[14rem] flex-1 font-medium`} />
        <button type="button" className={btn} onClick={() => download(registerToJson(reg), `${reg.title.replace(/[^\w.-]+/g, '-').toLowerCase() || 'register'}.register.json`)}>{t('tender.export')}</button>
        <label className={`${btn} inline-flex items-center cursor-pointer`}>
          {t('tender.import')}
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button type="button" className={btn} onClick={() => void matrixXlsx()} data-testid="tender-matrix-xlsx">{t('tender.matrix.xlsx')}</button>
        <button type="button" className={btn} onClick={() => printHtml(brandHtml(buildMatrixHtml(reg, strings()), company))}>{t('tender.matrix.print')}</button>
        <button type="button" className={btn} data-testid="tender-bcf" disabled={!totals?.byStatus.not_met} title={t('tender.bcfHint')}
          onClick={() => downloadBcfBlob(registerBcfTopics(reg, { author: bcfAuthorDefault(null, company, t('tender.bcfAuthor')), clause: t('tender.f.ref'), page: t('tender.f.page'), failedOn: t('tender.bcfFailedOn') }), `${stem()}-not-met.bcfzip`)}>
          {t('tender.bcf', { count: totals?.byStatus.not_met ?? 0 })}
        </button>
        <label className={`${btn} inline-flex items-center cursor-pointer ${reading ? 'opacity-50 pointer-events-none' : ''}`} title={t('tender.pdfHint')}>
          {reading ? t('tender.pdfReading') : t('tender.importPdf')}
          <input type="file" accept="application/pdf,.pdf" className="sr-only" data-testid="tender-import-pdf" disabled={reading} onChange={(e) => { void importPdf(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <label className={`${btn} inline-flex items-center cursor-pointer`} title={t('tender.sheetHint')}>
          {t('tender.importSheet')}
          <input type="file" accept=".xlsx,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" data-testid="tender-import-sheet" onChange={(e) => { void importSheet(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <label className={`${btn} inline-flex items-center cursor-pointer`}>
          {t('tender.importIds')}
          <input type="file" accept=".ids,.xml" className="sr-only" data-testid="tender-import-ids" onChange={(e) => { void importIds(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button type="button" className={btn} onClick={() => { if (window.confirm(t('tender.closeConfirm'))) { clearRegister(); setReg(null) } }}>{t('tender.close')}</button>
      </div>

      <Sources reg={reg} commit={commit} t={t} />

      {totals && (
        <p className="m-0 text-[12px] text-[var(--text-dim)] tabular-nums" data-testid="tender-totals">
          {t('tender.totals', { total: totals.total, met: totals.byStatus.met, notMet: totals.byStatus.not_met, open: totals.byStatus.open + totals.byStatus.in_progress })}
          {totals.byStatus.waived + totals.byStatus.not_applicable > 0 && ` · ${t('tender.excluded', { count: totals.byStatus.waived + totals.byStatus.not_applicable })}`}
        </p>
      )}

      <ul className="m-0 p-0 list-none flex flex-col border-t border-[var(--border)]">
        {accepted.map((r) => (
          <li key={r.id} className="border-b border-[var(--border)]">
            <button type="button" className="w-full flex items-center gap-2 py-2 text-left text-[12.5px]" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
              <span className="font-mono text-[11.5px] text-[var(--text-faint)] w-14 shrink-0">{r.id}</span>
              {r.ref && <span className="text-[var(--text-faint)] shrink-0">§{r.ref}</span>}
              <span className="flex-1 min-w-0 truncate text-[var(--text)]">{r.text || <em className="text-[var(--text-faint)]">{t('tender.untitled')}</em>}</span>
              <span className="text-[11px] text-[var(--text-faint)] shrink-0">{t(`tender.method.${r.method.kind}`)}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium shrink-0 ${TONE[deriveStatus(r)]}`}>{t(`tender.status.${deriveStatus(r)}`)}</span>
            </button>
            {open === r.id && <RecordEditor r={r} reg={reg} patch={(fn) => patch(r.id, fn)}
              remove={() => { commit({ ...reg, records: reg.records.filter((x) => x.id !== r.id) }); setOpen(null) }} t={t} />}
          </li>
        ))}
      </ul>

      {proposed.length > 0 && (
        <div className="flex flex-col gap-1 rounded-md border border-dashed border-[var(--border)] p-2" data-testid="tender-proposed">
          <div className="flex items-center gap-2 text-[12px] text-[var(--text-dim)]">
            <span className="flex-1">{t('tender.proposed', { count: proposed.length })}</span>
            <button type="button" className={btn} onClick={() => commit(proposed.reduce((g, r) => acceptRecord(g, r.id), reg))}>{t('tender.acceptAll')}</button>
          </div>
          {proposed.map((r) => (
            <div key={r.id} className="flex items-center gap-2 text-[12.5px]">
              <span className="font-mono text-[11.5px] text-[var(--text-faint)] w-14 shrink-0">{r.id}</span>
              {(r.ref || r.source?.page) && <span className="text-[11.5px] text-[var(--text-faint)] shrink-0">{[r.ref && `§${r.ref}`, r.source?.page && `p. ${r.source.page}`].filter(Boolean).join(' · ')}</span>}
              <span className="flex-1 min-w-0 truncate" title={r.text}>{r.text}</span>
              <button type="button" className={btn} onClick={() => commit(acceptRecord(reg, r.id))}>{t('tender.accept')}</button>
              <button type="button" className={btn} onClick={() => commit({ ...reg, records: reg.records.filter((x) => x.id !== r.id) })}>{t('tender.discard')}</button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={add}>{t('tender.add')}</button>
        <button type="button" className={`${btn} border-[var(--accent)] text-[var(--accent-text)]`} onClick={use} data-testid="tender-use">{t('tender.use')}</button>
        <span className="text-[11.5px] text-[var(--text-faint)]">{t('tender.useHint')}</span>
      </div>
      {notice && <p role="status" className="m-0 text-[12px] text-[var(--text-dim)]">{notice}</p>}
      {error && <p role="alert" className="m-0 text-[12px] text-[var(--danger)]">{error}</p>}
    </section>
  )
}

type T = (k: string, o?: Record<string, unknown>) => string

function Sources({ reg, commit, t }: { reg: RequirementRegister; commit: (r: RequirementRegister) => void; t: T }) {
  const [name, setName] = useState('')
  const add = () => {
    const n = name.trim()
    if (!n) return
    const id = `doc-${reg.sources.length + 1}-${Date.now().toString(36)}`
    commit({ ...reg, sources: [...reg.sources, { id, name: n.slice(0, 260) }] })
    setName('')
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-[12px]">
      <span className="text-[var(--text-faint)]">{t('tender.sources')}</span>
      {reg.sources.map((s) => <span key={s.id} className="rounded-md border border-[var(--border)] px-2 py-0.5 text-[var(--text-dim)]">{s.name}</span>)}
      <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); add() }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('tender.sourcePlaceholder')} aria-label={t('tender.sourceAdd')} className={`${field} w-56`} />
        <button type="submit" className={btn} disabled={!name.trim()}>{t('tender.sourceAdd')}</button>
      </form>
    </div>
  )
}

function RecordEditor({ r, reg, patch, remove, t }: {
  r: RequirementRecord; reg: RequirementRegister; patch: (fn: (r: RequirementRecord) => RequirementRecord) => void; remove: () => void; t: T
}) {
  const [reason, setReason] = useState('')
  const [by, setBy] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const set = (p: Partial<RequirementRecord>) => patch((x) => ({ ...x, ...p }))
  const label = 'flex flex-col gap-1 text-[11.5px] text-[var(--text-faint)]'
  const m = r.method

  const override = (status: 'waived' | 'not_applicable' | null) => {
    const out = setOverride(r, status ? { status, reason } : null)
    if (typeof out === 'string') { setErr(t(`tender.err.${out}`)); return }
    setErr(null); setReason(''); patch(() => out)
  }
  const sign = (passed: boolean) => {
    const out = signOff(r, { passed, by })
    if (typeof out === 'string') { setErr(t(`tender.err.${out === 'reason_required' ? 'by_required' : out}`)); return }
    setErr(null); patch(() => out)
  }

  return (
    <div className="flex flex-col gap-3 pb-3 pl-16 text-[12.5px]" data-testid={`tender-record-${r.id}`}>
      <label className={label}>{t('tender.f.text')}
        <textarea value={r.text} onChange={(e) => set({ text: e.target.value.slice(0, 2000) })} rows={2}
          className="px-2 py-1.5 rounded-md bg-[var(--surface-2)] border border-[var(--border-control)] text-[12.5px] text-[var(--text)] outline-none focus:border-[var(--accent)]" />
      </label>
      <div className="flex flex-wrap gap-2">
        <label className={label}>{t('tender.f.ref')}<input value={r.ref ?? ''} onChange={(e) => set({ ref: e.target.value.slice(0, 40) || undefined })} placeholder="4.3.2" className={`${field} w-24`} /></label>
        <label className={label}>{t('tender.f.source')}
          <select value={r.source?.doc ?? ''} onChange={(e) => set({ source: e.target.value ? { ...r.source, doc: e.target.value } : undefined })} className={`${field} w-48`}>
            <option value="">—</option>
            {reg.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        {r.source && (
          <label className={label}>{t('tender.f.page')}<input type="number" min={1} value={r.source.page ?? ''}
            onChange={(e) => { const n = Number(e.target.value); set({ source: { ...r.source!, page: Number.isInteger(n) && n > 0 ? n : undefined } }) }} className={`${field} w-20`} /></label>
        )}
        <label className={label}>{t('tender.f.category')}
          <select value={r.category} onChange={(e) => set({ category: e.target.value as RequirementCategory })} className={`${field} w-40`}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`tender.cat.${c}`)}</option>)}
          </select>
        </label>
        <label className={label}>{t('tender.f.owner')}<input value={r.owner ?? ''} onChange={(e) => set({ owner: e.target.value.slice(0, 80) || undefined })} className={`${field} w-36`} /></label>
        <label className={label}>{t('tender.f.due')}<input value={r.due ?? ''} onChange={(e) => set({ due: e.target.value.slice(0, 40) || undefined })} placeholder="2027-03-01" className={`${field} w-32`} /></label>
      </div>
      {r.source && (
        <label className={label}>{t('tender.f.quote')}
          <input value={r.source.quote ?? ''} onChange={(e) => set({ source: { ...r.source!, quote: e.target.value.slice(0, 400) || undefined } })} className={field} />
        </label>
      )}

      <div className="flex flex-col gap-2 rounded-md border border-[var(--border)] p-2">
        <label className={`${label} flex-row items-center gap-2`}>{t('tender.f.method')}
          <select value={m.kind} onChange={(e) => set({ method: defaultMethod(e.target.value as MethodKind), evidence: [] })} className={`${field} w-56`} data-testid="tender-method">
            {METHODS.map((k) => <option key={k} value={k}>{t(`tender.method.${k}`)}</option>)}
          </select>
        </label>
        {m.kind === 'ids' && <IdsRule rule={m.rule} onChange={(rule) => set({ method: { kind: 'ids', rule } })} />}
        {m.kind === 'gate' && <GateRule check={m.check} onChange={(check) => set({ method: { kind: 'gate', check } })} t={t} />}
        {m.kind === 'naming' && <p className="m-0 text-[12px] text-[var(--text-dim)]">{t('tender.namingHint')}</p>}
        {(m.kind === 'manual' || m.kind === 'document') && <p className="m-0 text-[12px] text-[var(--text-dim)]">{t('tender.manualHint')}</p>}
      </div>

      {r.evidence.length > 0 && (
        <ul className="m-0 pl-4 text-[12px] text-[var(--text-dim)]">
          {r.evidence.slice(-5).map((e, i) => (
            <li key={i}>
              {new Date(e.at).toLocaleDateString()} · {e.kind === 'signoff' ? e.by : e.fileName}
              {' · '}<span className={e.passed === true ? 'text-[var(--ok)]' : e.passed === false ? 'text-[var(--danger)]' : ''}>{t(e.passed === true ? 'tender.ev.pass' : e.passed === false ? 'tender.ev.fail' : 'tender.ev.unknown')}</span>
              {e.detail && ` · ${e.detail}`}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!isMachineVerified(r) && (
          <>
            <input value={by} onChange={(e) => setBy(e.target.value)} placeholder={t('tender.by')} aria-label={t('tender.by')} className={`${field} w-36`} />
            <button type="button" className={btn} onClick={() => sign(true)}>{t('tender.signMet')}</button>
            <button type="button" className={btn} onClick={() => sign(false)}>{t('tender.signNotMet')}</button>
          </>
        )}
        {r.override ? (
          <>
            <span className="text-[12px] text-[var(--text-dim)]">{t(`tender.status.${r.override.status}`)}: {r.override.reason}</span>
            <button type="button" className={btn} onClick={() => override(null)}>{t('tender.clearOverride')}</button>
          </>
        ) : (
          <>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('tender.reason')} aria-label={t('tender.reason')} className={`${field} min-w-[12rem] flex-1`} />
            <button type="button" className={btn} onClick={() => override('waived')}>{t('tender.waive')}</button>
            <button type="button" className={btn} onClick={() => override('not_applicable')}>{t('tender.na')}</button>
          </>
        )}
        <button type="button" className={`${btn} ml-auto text-[var(--danger)]`} onClick={remove}>{t('tender.delete')}</button>
      </div>
      {err && <p role="alert" className="m-0 text-[12px] text-[var(--danger)]">{err}</p>}
    </div>
  )
}

function IdsRule({ rule, onChange }: { rule: EirRule; onChange: (r: EirRule) => void }) {
  const { t } = useTranslation('eir')
  const set = (p: Partial<EirRule>) => onChange({ ...rule, ...p } as EirRule)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <select value={rule.type} onChange={(e) => onChange(defaultsForType(e.target.value as EirRuleType, rule))} className={`${inputCls} w-[160px]`} aria-label="rule type">
          {RULE_TYPES.map((rt) => <option key={rt} value={rt}>{t(`ruleTypes.${rt}`)}</option>)}
        </select>
        <input value={rule.entity} list="eir-entities" onChange={(e) => set({ entity: e.target.value })} placeholder="IfcEntity" className={`${inputCls} w-[130px]`} aria-label="entity" />
        <select value={rule.severity} onChange={(e) => set({ severity: e.target.value as EirSeverity })} className={`${inputCls} w-[110px]`} aria-label="severity">
          {SEVERITIES.filter((s) => s !== 'ignored').map((s) => <option key={s} value={s}>{t(`severity.${s}`)}</option>)}
        </select>
      </div>
      <RuleFields rule={rule} set={set} />
      <RuleScope rule={rule} set={set} />
    </div>
  )
}

function GateRule({ check, onChange, t }: { check: GateCheck; onChange: (c: GateCheck) => void; t: T }) {
  const kinds: Array<GateCheck['kind']> = ['min_score', 'clash_max', 'rule_max']
  const retype = (kind: GateCheck['kind']): GateCheck => {
    const base = { id: check.id, severity: check.severity }
    if (kind === 'min_score') return { ...base, kind, min: 70 }
    if (kind === 'rule_max') return { ...base, kind, ruleId: 'RULE_DUPLICATE_GUID', max: 0 }
    return { ...base, kind: 'clash_max', max: 0 }
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
      <select value={check.kind} onChange={(e) => onChange(retype(e.target.value as GateCheck['kind']))} className={`${field} w-48`} aria-label={t('tender.f.method')}>
        {kinds.map((k) => <option key={k} value={k}>{t(`tender.gate.${k}`)}</option>)}
      </select>
      {check.kind === 'min_score' && <input type="number" min={0} max={100} value={check.min} aria-label={t('tender.gate.min_score')}
        onChange={(e) => { const n = Math.round(Number(e.target.value)); if (n >= 0 && n <= 100) onChange({ ...check, min: n }) }} className={`${field} w-20`} />}
      {check.kind === 'rule_max' && <input value={check.ruleId} aria-label="rule" onChange={(e) => onChange({ ...check, ruleId: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} className={`${field} w-56 font-mono`} />}
      {(check.kind === 'rule_max' || check.kind === 'clash_max') && <input type="number" min={0} value={check.max} aria-label="max"
        onChange={(e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 0) onChange({ ...check, max: n }) }} className={`${field} w-20`} />}
      <select value={check.severity} onChange={(e) => onChange({ ...check, severity: e.target.value as GateSeverity })} className={`${field} w-36`} aria-label="severity">
        {GATE_SEVERITIES.map((s) => <option key={s} value={s}>{t(`gate.sev.${s}`)}</option>)}
      </select>
    </div>
  )
}
