// ─── IdsAuthor.tsx ──────────────────────────────────────────────────────────
// Visual IDS 1.0 editor for the delivery requirements step: specifications with
// applicability + requirements for every facet, cardinality, value restrictions
// and IFC versions; starter templates; "learn from model" suggestions; a live
// pass/fail preview against a reference IFC (IDS worker, debounced, cancelled
// on every edit); export as .ids or straight into the package. All local.

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { parseIds } from '../../lib/ids/ids-parser'
import { writeIds } from '../../lib/ids/ids-writer'
import { runIds } from '../../lib/ids/ids-runner'
import {
  blankFacet, blankSpec, buildTemplate, facetCount, IDS_CARDINALITIES, IDS_FACET_KINDS, IDS_IFC_VERSIONS,
  IDS_PARTOF_RELATIONS, IDS_TEMPLATE_IDS, learnProbeDoc, moveItem, RANGE_BASES, rangeBaseFor, specsFromSuggestions, suggestFromProfile,
  suggestionKey, validateDraft, type IdsFacetKind, type RangeBase, type IdsTemplateId, type Suggestion,
} from '../../lib/ids/ids-author'
import type { IdsCardinality, IdsDocument, IdsFacet, IdsResult, IdsSpecification, IdsValue } from '../../lib/ids/ids-types'
import { trackIdsAuthoredSpec, trackIdsExported, trackIdsTemplateUsed } from '../../lib/analytics'
import { toast } from '../../stores/toastStore'
import { downloadText, stemOf } from './download'

const schemaVersion = (s?: string): string => (/2X3/i.test(s ?? '') ? 'IFC2X3' : /4X3/i.test(s ?? '') ? 'IFC4X3_ADD2' : 'IFC4')

type T = (k: string, o?: Record<string, unknown>) => string

const field = 'h-8 px-2 rounded-md bg-[var(--surface-2)] border border-[var(--border-control)] text-[12.5px] text-[var(--text)] outline-none focus:border-[var(--accent)] min-w-0'
const btn = 'h-8 px-3 rounded-md border border-[var(--border-control)] text-[12.5px] text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-40 whitespace-nowrap'
const small = 'text-[11.5px] text-[var(--text-faint)]'

// ── Value editor ──────────────────────────────────────────────────────────

type ValueMode = 'any' | 'exact' | 'enum' | 'pattern' | 'bounds' | 'length'

function modeOf(v: IdsValue | undefined): ValueMode {
  if (!v) return 'any'
  if ('simpleValue' in v) return 'exact'
  const r = v.restriction
  if (r.enumeration) return 'enum'
  if (r.pattern != null) return 'pattern'
  if (r.minLength != null || r.maxLength != null || r.length != null) return 'length'
  return 'bounds'
}

const num = (s: string): number | undefined => (s.trim() === '' ? undefined : Number(s))

function ValueEditor({ value, onChange, t, label, allowAny, modes, dataType }: {
  value: IdsValue | undefined; onChange: (v: IdsValue | undefined) => void; t: T; label: string; allowAny: boolean; modes?: ValueMode[]
  /** Property data type, when known: picks xs:integer vs xs:double for a new range. */
  dataType?: string
}) {
  const mode = modeOf(value)
  const all: ValueMode[] = modes ?? ['exact', 'enum', 'pattern', 'bounds', 'length']
  const list = allowAny ? (['any', ...all] as ValueMode[]) : all
  const r = value && 'restriction' in value ? value.restriction : {}
  const setMode = (m: ValueMode): void => {
    if (m === 'any') onChange(undefined)
    else if (m === 'exact') onChange({ simpleValue: value && 'simpleValue' in value ? value.simpleValue : '' })
    else if (m === 'enum') onChange({ restriction: { enumeration: [''] } })
    else if (m === 'pattern') onChange({ restriction: { pattern: '.*' } })
    else if (m === 'bounds') onChange({ restriction: { base: rangeBaseFor(dataType), minInclusive: 0 } })
    else onChange({ restriction: { minLength: 1 } })
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`${small} w-24 shrink-0`}>{label}</span>
      <select aria-label={label} className={field} value={mode} onChange={(e) => setMode(e.target.value as ValueMode)}>
        {list.map((m) => <option key={m} value={m}>{t(`author.mode.${m}`)}</option>)}
      </select>
      {mode === 'exact' && value && 'simpleValue' in value && (
        <input aria-label={label} className={`${field} flex-1 min-w-[8rem] font-mono`} value={value.simpleValue} onChange={(e) => onChange({ simpleValue: e.target.value })} />
      )}
      {mode === 'enum' && (
        <input aria-label={label} className={`${field} flex-1 min-w-[8rem] font-mono`} placeholder={t('author.enumHint')}
          value={(r.enumeration ?? []).join(', ')}
          onChange={(e) => onChange({ restriction: { ...r, enumeration: e.target.value.split(',').map((s) => s.trim()) } })} />
      )}
      {mode === 'pattern' && (
        <input aria-label={label} className={`${field} flex-1 min-w-[8rem] font-mono`} value={r.pattern ?? ''} onChange={(e) => onChange({ restriction: { ...r, pattern: e.target.value } })} />
      )}
      {mode === 'bounds' && (<>
        <select aria-label={t('author.rangeBase')} className={field} value={r.base === 'xs:integer' ? 'xs:integer' : 'xs:double'}
          onChange={(e) => onChange({ restriction: { ...r, base: e.target.value as RangeBase } })}>
          {RANGE_BASES.map((b) => <option key={b} value={b}>{t(`author.base.${b === 'xs:integer' ? 'integer' : 'double'}`)}</option>)}
        </select>
        <input aria-label={t('author.min')} placeholder={t('author.min')} inputMode={r.base === 'xs:integer' ? 'numeric' : 'decimal'} className={`${field} w-20`} value={r.minInclusive ?? ''} onChange={(e) => onChange({ restriction: { ...r, minInclusive: num(e.target.value) } })} />
        <input aria-label={t('author.max')} placeholder={t('author.max')} inputMode={r.base === 'xs:integer' ? 'numeric' : 'decimal'} className={`${field} w-20`} value={r.maxInclusive ?? ''} onChange={(e) => onChange({ restriction: { ...r, maxInclusive: num(e.target.value) } })} />
      </>)}
      {mode === 'length' && (<>
        <input aria-label={t('author.minLength')} placeholder={t('author.minLength')} inputMode="numeric" className={`${field} w-20`} value={r.minLength ?? ''} onChange={(e) => onChange({ restriction: { ...r, minLength: num(e.target.value) } })} />
        <input aria-label={t('author.maxLength')} placeholder={t('author.maxLength')} inputMode="numeric" className={`${field} w-20`} value={r.maxLength ?? ''} onChange={(e) => onChange({ restriction: { ...r, maxLength: num(e.target.value) } })} />
      </>)}
    </div>
  )
}

// ── Facet editor ──────────────────────────────────────────────────────────

function FacetEditor({ facet, onChange, t }: { facet: IdsFacet; onChange: (f: IdsFacet) => void; t: T }) {
  switch (facet.kind) {
    case 'entity': return (<>
      <ValueEditor t={t} label={t('author.f.entityName')} value={facet.name} allowAny={false} modes={['exact', 'enum', 'pattern']}
        onChange={(v) => onChange({ ...facet, name: v ?? { simpleValue: '' } })} />
      <ValueEditor t={t} label={t('author.f.predefinedType')} value={facet.predefinedType} allowAny modes={['exact', 'enum', 'pattern']}
        onChange={(v) => onChange({ ...facet, predefinedType: v })} />
    </>)
    case 'attribute': return (<>
      <ValueEditor t={t} label={t('author.f.attributeName')} value={facet.name} allowAny={false} modes={['exact', 'enum', 'pattern']} onChange={(v) => onChange({ ...facet, name: v ?? { simpleValue: '' } })} />
      <ValueEditor t={t} label={t('author.f.value')} value={facet.value} allowAny onChange={(v) => onChange({ ...facet, value: v })} />
    </>)
    case 'property': return (<>
      <ValueEditor t={t} label={t('author.f.pset')} value={facet.propertySet} allowAny={false} modes={['exact', 'enum', 'pattern']} onChange={(v) => onChange({ ...facet, propertySet: v ?? { simpleValue: '' } })} />
      <ValueEditor t={t} label={t('author.f.property')} value={facet.baseName} allowAny={false} modes={['exact', 'enum', 'pattern']} onChange={(v) => onChange({ ...facet, baseName: v ?? { simpleValue: '' } })} />
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`${small} w-24 shrink-0`}>{t('author.f.dataType')}</span>
        <input aria-label={t('author.f.dataType')} className={`${field} w-40 font-mono`} placeholder="IFCLABEL" value={facet.dataType ?? ''}
          onChange={(e) => onChange({ ...facet, dataType: e.target.value.trim() ? e.target.value.toUpperCase() : undefined })} />
      </div>
      <ValueEditor t={t} label={t('author.f.value')} value={facet.value} allowAny dataType={facet.dataType} onChange={(v) => onChange({ ...facet, value: v })} />
    </>)
    case 'classification': return (<>
      <ValueEditor t={t} label={t('author.f.system')} value={facet.system} allowAny modes={['exact', 'enum', 'pattern']} onChange={(v) => onChange({ ...facet, system: v })} />
      <ValueEditor t={t} label={t('author.f.code')} value={facet.value} allowAny modes={['exact', 'enum', 'pattern']} onChange={(v) => onChange({ ...facet, value: v })} />
    </>)
    case 'material': return (
      <ValueEditor t={t} label={t('author.f.material')} value={facet.value} allowAny modes={['exact', 'enum', 'pattern']} onChange={(v) => onChange({ ...facet, value: v })} />
    )
    case 'partOf': return (<>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`${small} w-24 shrink-0`}>{t('author.f.relation')}</span>
        <select aria-label={t('author.f.relation')} className={field} value={facet.relation ?? ''} onChange={(e) => onChange({ ...facet, relation: e.target.value || undefined })}>
          <option value="">{t('author.mode.any')}</option>
          {IDS_PARTOF_RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <ValueEditor t={t} label={t('author.f.parent')} value={facet.entity?.name} allowAny={false} modes={['exact', 'enum', 'pattern']}
        onChange={(v) => onChange({ ...facet, entity: { kind: 'entity', name: v ?? { simpleValue: '' } } })} />
    </>)
  }
}

/** Up/down buttons; disabled at the ends so keyboard focus order stays predictable. */
function MoveButtons({ t, onMove, first, last, label }: { t: T; onMove: (d: -1 | 1) => void; first: boolean; last: boolean; label: string }) {
  const cls = `w-7 h-7 rounded-md border border-[var(--border-control)] text-[12px] text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-30`
  return (
    <span className="flex gap-1 shrink-0">
      <button type="button" className={cls} disabled={first} aria-label={t('author.moveUp', { name: label })} title={t('author.moveUp', { name: label })} onClick={() => onMove(-1)}>↑</button>
      <button type="button" className={cls} disabled={last} aria-label={t('author.moveDown', { name: label })} title={t('author.moveDown', { name: label })} onClick={() => onMove(1)}>↓</button>
    </span>
  )
}

function FacetRow({ facet, cardinality, onFacet, onCardinality, onRemove, onMove, first, last, t, issue }: {
  facet: IdsFacet; cardinality?: IdsCardinality; onFacet: (f: IdsFacet) => void; onCardinality?: (c: IdsCardinality) => void; onRemove: () => void
  onMove: (d: -1 | 1) => void; first: boolean; last: boolean; t: T; issue?: string
}) {
  return (
    <div className={`flex flex-col gap-1.5 p-2 rounded-md border ${issue ? 'border-[var(--danger)]' : 'border-[var(--border)]'} bg-transparent`}>
      <div className="flex items-center gap-2">
        <span className="text-[12px] font-semibold text-[var(--text)]">{t(`author.kind.${facet.kind}`)}</span>
        {onCardinality && cardinality && (
          <select aria-label={t('author.cardinality')} className={field} value={cardinality} onChange={(e) => onCardinality(e.target.value as IdsCardinality)}>
            {IDS_CARDINALITIES.map((c) => <option key={c} value={c}>{t(`author.card.${c}`)}</option>)}
          </select>
        )}
        <span className="ml-auto" />
        <MoveButtons t={t} onMove={onMove} first={first} last={last} label={t(`author.kind.${facet.kind}`)} />
        <button type="button" onClick={onRemove} className={`${small} hover:text-[var(--text)]`}>{t('author.remove')}</button>
      </div>
      <FacetEditor facet={facet} onChange={onFacet} t={t} />
      {issue && <p className="m-0 text-[11.5px] text-[var(--danger)]">{issue}</p>}
    </div>
  )
}

// ── Main editor ───────────────────────────────────────────────────────────

interface Preview { state: 'idle' | 'running' | 'done' | 'error'; result?: IdsResult }

export default function IdsAuthor({ initialXml, initialName, onApply, onClose }: {
  initialXml?: string | null
  initialName?: string
  onApply: (xml: string, name: string) => void
  onClose: () => void
}) {
  const { t: tt } = useTranslation('delivery' as never)
  const t = tt as unknown as T
  const [initial] = useState<IdsDocument | null>(() => {
    if (!initialXml) return null
    try { return parseIds(initialXml) } catch { return null }
  })
  const [title, setTitle] = useState<string>(() => initial?.title || t('author.defaultTitle'))
  const [doc, setDoc] = useState<IdsDocument>(() => (initial
    ? { specifications: initial.specifications }
    : { specifications: [blankSpec(t('author.newSpec', { n: 1 }))] }))
  const [open, setOpen] = useState(0)
  const [model, setModel] = useState<{ name: string; bytes: ArrayBuffer } | null>(null)
  const [preview, setPreview] = useState<Preview>({ state: 'idle' })
  const [learn, setLearn] = useState<{ state: 'running' | 'done'; suggestions: Suggestion[]; picked: Set<string>; schema?: string } | null>(null)
  const idsInput = useRef<HTMLInputElement>(null)
  const ifcInput = useRef<HTMLInputElement>(null)
  const learnMode = useRef(false)

  const issues = useMemo(() => validateDraft(doc), [doc])
  const issueText = (code: string): string => t(`author.issue.${code}`)
  const full: IdsDocument = useMemo(() => ({ ...doc, title }), [doc, title])

  const updateSpec = (i: number, patch: Partial<IdsSpecification>): void =>
    setDoc((d) => ({ ...d, specifications: d.specifications.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))

  const addSpecs = (specs: IdsSpecification[], source: 'blank' | 'model' | 'template' | 'imported'): void => {
    const count = doc.specifications.length + specs.length
    setDoc((d) => ({ ...d, specifications: [...d.specifications, ...specs] }))
    setOpen(count - specs.length)
    trackIdsAuthoredSpec({ source, facet_count: specs.reduce((n, s) => n + s.applicability.length + s.requirements.length, 0), spec_count: count })
  }

  // Live preview: debounce, then run the draft in the IDS worker; every edit aborts the previous run.
  useEffect(() => {
    if (!model || issues.length) { setPreview({ state: 'idle' }); return }
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setPreview((p) => ({ state: 'running', result: p.result }))
      runIds(full, model.bytes, { signal: ctrl.signal })
        .then((o) => { if (!ctrl.signal.aborted) setPreview({ state: 'done', result: o.result }) })
        .catch(() => { if (!ctrl.signal.aborted) setPreview({ state: 'error' }) })
    }, 700)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [full, model, issues.length])

  const readModel = async (file: File): Promise<void> => {
    const bytes = await file.arrayBuffer()
    setModel({ name: file.name, bytes })
    if (!learnMode.current) return
    setLearn({ state: 'running', suggestions: [], picked: new Set() })
    try {
      // The worker aggregates and returns only the per-class summary.
      const out = await runIds(learnProbeDoc(), bytes, { profile: true })
      const suggestions = suggestFromProfile(out.profile ?? { classes: [], classificationSystems: [] })
      setLearn({ state: 'done', schema: out.result.modelSchema, suggestions, picked: new Set(suggestions.filter((s) => s.kind !== 'property' && s.coverage >= 0.95).map(suggestionKey)) })
    } catch {
      setLearn(null)
      toast(t('author.learnFailed'), 'error')
    }
  }

  const importIds = async (file: File): Promise<void> => {
    try {
      const d = parseIds(await file.text())
      setDoc({ specifications: d.specifications })
      if (d.title) setTitle(d.title)
      setOpen(0)
      trackIdsAuthoredSpec({ source: 'imported', facet_count: facetCount(d), spec_count: d.specifications.length })
    } catch {
      toast(t('author.importFailed'), 'error')
    }
  }

  const applyTemplate = (id: IdsTemplateId): void => {
    const tpl = buildTemplate(id, (k) => t(`author.tpl.${k}`))
    addSpecs(tpl.specifications, 'template')
    if (doc.specifications.length <= 1 && title === t('author.defaultTitle') && tpl.title) setTitle(tpl.title)
    trackIdsTemplateUsed({ template: id })
  }

  const exportXml = (): string => writeIds(full, { title, date: new Date().toISOString().slice(0, 10) })
  const fileName = `${stemOf(title) || 'requirements'}.ids`

  const doDownload = (): void => {
    downloadText(exportXml(), fileName, 'application/xml')
    trackIdsExported({ target: 'file', spec_count: doc.specifications.length, facet_count: facetCount(doc) })
  }
  const doApply = (): void => {
    onApply(exportXml(), fileName)
    trackIdsExported({ target: 'package', spec_count: doc.specifications.length, facet_count: facetCount(doc) })
  }

  const specResult = (i: number) => preview.result?.specs[i]

  const moveSpec = (i: number, d: -1 | 1): void => {
    setDoc((x) => ({ ...x, specifications: moveItem(x.specifications, i, i + d) }))
    setOpen((o) => (o === i ? i + d : o === i + d ? i : o))
  }

  return (
    <div className="flex flex-col gap-3" data-testid="ids-author">
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label={t('author.title')} className={`${field} flex-1 min-w-[12rem]`} value={title} onChange={(e) => setTitle(e.target.value)} />
        <select aria-label={t('author.template')} className={field} value="" onChange={(e) => { if (e.target.value) applyTemplate(e.target.value as IdsTemplateId) }}>
          <option value="">{t('author.template')}</option>
          {IDS_TEMPLATE_IDS.map((id) => <option key={id} value={id}>{t(`author.tpl.${id}.title`)}</option>)}
        </select>
        <button type="button" className={btn} onClick={() => { learnMode.current = true; ifcInput.current?.click() }}>{t('author.learn')}</button>
        <button type="button" className={btn} onClick={() => idsInput.current?.click()}>{t('author.import')}</button>
        <input ref={idsInput} type="file" accept=".ids,.xml" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importIds(f) }} />
        <input ref={ifcInput} type="file" accept=".ifc" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readModel(f) }} />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-dim)]">
        <span>{model ? t('author.previewModel', { name: model.name }) : t('author.previewNone')}</span>
        <button type="button" className={btn} onClick={() => { learnMode.current = false; ifcInput.current?.click() }}>{model ? t('author.previewChange') : t('author.previewPick')}</button>
        {preview.state === 'running' && <span>{t('author.previewRunning')}</span>}
        {preview.state === 'error' && <span className="text-[var(--danger)]">{t('author.previewError')}</span>}
        {preview.result && preview.state !== 'error' && (
          <span data-testid="ids-author-score">{t('author.previewSummary', { pass: preview.result.passedSpecs, fail: preview.result.failedSpecs, na: preview.result.naSpecs })}</span>
        )}
        {model && issues.length > 0 && <span>{t('author.previewBlocked')}</span>}
      </div>

      {learn && (
        <div className="flex flex-col gap-2 p-3 rounded-lg border border-[var(--accent)]/50">
          <p className="m-0 text-[13px] font-semibold text-[var(--text)]">{t('author.learnTitle')}</p>
          {learn.state === 'running' ? <p className={small}>{t('author.learnRunning')}</p> : learn.suggestions.length === 0 ? <p className={small}>{t('author.learnEmpty')}</p> : (
            <>
              <p className={`m-0 ${small}`}>{t('author.learnHint')}</p>
              <div className="max-h-72 overflow-auto flex flex-col gap-0.5">
                {learn.suggestions.map((s, idx) => {
                  const k = suggestionKey(s)
                  const prev = learn.suggestions[idx - 1]
                  const label = s.kind === 'property' ? `${s.pset}.${s.name}` : t(`author.sugg.${s.kind}`, { system: s.kind === 'classification' ? s.system ?? '' : '' })
                  return (
                    <React.Fragment key={k}>
                      {(!prev || prev.ifcClass !== s.ifcClass) && <p className="m-0 mt-1.5 text-[12px] font-semibold font-mono text-[var(--text)]">{s.ifcClass}</p>}
                      <label className="flex items-center gap-2 text-[12px] text-[var(--text-dim)]">
                        <input type="checkbox" checked={learn.picked.has(k)} onChange={(e) => {
                          const picked = new Set(learn.picked); if (e.target.checked) picked.add(k); else picked.delete(k)
                          setLearn({ ...learn, picked })
                        }} />
                        <span className="font-mono truncate">{label}</span>
                        <span className="ml-auto shrink-0">{Math.round(s.coverage * 100)}%</span>
                      </label>
                    </React.Fragment>
                  )
                })}
              </div>
              <div className="flex gap-2">
                <button type="button" className={btn} disabled={!learn.picked.size} onClick={() => {
                  const picked = learn.suggestions.filter((s) => learn.picked.has(suggestionKey(s)))
                  addSpecs(specsFromSuggestions(picked, schemaVersion(learn.schema), (c) => t('author.learnSpecName', { cls: c })), 'model')
                  setLearn(null)
                }}>{t('author.learnAdd', { n: learn.picked.size })}</button>
                <button type="button" className={btn} onClick={() => setLearn(null)}>{t('author.cancel')}</button>
              </div>
            </>
          )}
        </div>
      )}

      <ol className="m-0 p-0 list-none flex flex-col gap-2">
        {doc.specifications.map((s, i) => {
          const r = specResult(i)
          const specIssues = issues.filter((x) => x.spec === i)
          const isOpen = open === i
          return (
            <li key={i} className="rounded-lg border border-[var(--border)]">
              <div className="flex items-center gap-1 pr-2">
              <button type="button" onClick={() => setOpen(isOpen ? -1 : i)} aria-expanded={isOpen} className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 text-left">
                <span className="text-[13px] font-medium text-[var(--text)] truncate">{s.name || t('author.unnamed')}</span>
                {specIssues.length > 0 && <span className="text-[11px] text-[var(--danger)] shrink-0">{t('author.issueCount', { n: specIssues.length })}</span>}
                {r && preview.state !== 'error' && (
                  <span className="ml-auto shrink-0 text-[11.5px] font-mono text-[var(--text-dim)]" data-testid="ids-author-spec-result">
                    {r.status === 'na' ? t('author.na') : t('author.counts', { pass: r.passedCount, fail: r.failedCount, total: r.applicableCount })}
                  </span>
                )}
              </button>
              <MoveButtons t={t} first={i === 0} last={i === doc.specifications.length - 1} label={s.name || t('author.unnamed')} onMove={(d) => moveSpec(i, d)} />
              </div>
              {isOpen && (
                <div className="flex flex-col gap-2 px-3 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input aria-label={t('author.specName')} className={`${field} flex-1 min-w-[10rem]`} value={s.name} onChange={(e) => updateSpec(i, { name: e.target.value })} />
                    <select aria-label={t('author.specCardinality')} className={field} value={s.cardinality ?? 'required'} onChange={(e) => updateSpec(i, { cardinality: e.target.value as IdsCardinality })}>
                      {IDS_CARDINALITIES.map((c) => <option key={c} value={c}>{t(`author.specCard.${c}`)}</option>)}
                    </select>
                  </div>
                  <input aria-label={t('author.description')} placeholder={t('author.description')} className={field} value={s.description ?? ''} onChange={(e) => updateSpec(i, { description: e.target.value || undefined })} />
                  <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--text-dim)]">
                    <span>{t('author.ifcVersion')}</span>
                    {IDS_IFC_VERSIONS.map((v) => (
                      <label key={v} className="flex items-center gap-1">
                        <input type="checkbox" checked={(s.ifcVersions ?? IDS_IFC_VERSIONS).includes(v)} onChange={(e) => {
                          const cur = new Set(s.ifcVersions ?? IDS_IFC_VERSIONS)
                          if (e.target.checked) cur.add(v); else cur.delete(v)
                          updateSpec(i, { ifcVersions: IDS_IFC_VERSIONS.filter((x) => cur.has(x)) })
                        }} />
                        <span className="font-mono">{v}</span>
                      </label>
                    ))}
                  </div>

                  <p className="m-0 mt-1 text-[12px] font-semibold text-[var(--text)]">{t('author.applicability')}</p>
                  <p className={`m-0 ${small}`}>{t('author.applicabilityHint')}</p>
                  {s.applicability.map((f, j) => (
                    <FacetRow key={`a${j}`} facet={f} t={t}
                      issue={specIssues.filter((x) => x.facet === `a${j}`).map((x) => issueText(x.code)).join(' · ') || undefined}
                      onFacet={(nf) => updateSpec(i, { applicability: s.applicability.map((x, k) => (k === j ? nf : x)) })}
                      first={j === 0} last={j === s.applicability.length - 1}
                      onMove={(d) => updateSpec(i, { applicability: moveItem(s.applicability, j, j + d) })}
                      onRemove={() => updateSpec(i, { applicability: s.applicability.filter((_, k) => k !== j) })} />
                  ))}
                  <AddFacet t={t} label={t('author.addApplicability')} onAdd={(k) => updateSpec(i, { applicability: [...s.applicability, blankFacet(k)] })} />

                  <p className="m-0 mt-1 text-[12px] font-semibold text-[var(--text)]">{t('author.requirements')}</p>
                  {s.requirements.map((rq, j) => (
                    <FacetRow key={`r${j}`} facet={rq.facet} cardinality={rq.cardinality} t={t}
                      issue={specIssues.filter((x) => x.facet === `r${j}`).map((x) => issueText(x.code)).join(' · ') || undefined}
                      onFacet={(nf) => updateSpec(i, { requirements: s.requirements.map((x, k) => (k === j ? { ...x, facet: nf } : x)) })}
                      onCardinality={(c) => updateSpec(i, { requirements: s.requirements.map((x, k) => (k === j ? { ...x, cardinality: c } : x)) })}
                      first={j === 0} last={j === s.requirements.length - 1}
                      onMove={(d) => updateSpec(i, { requirements: moveItem(s.requirements, j, j + d) })}
                      onRemove={() => updateSpec(i, { requirements: s.requirements.filter((_, k) => k !== j) })} />
                  ))}
                  <AddFacet t={t} label={t('author.addRequirement')} onAdd={(k) => updateSpec(i, { requirements: [...s.requirements, { facet: blankFacet(k), cardinality: 'required' }] })} />

                  {specIssues.filter((x) => !x.facet).map((x, k) => <p key={k} className="m-0 text-[11.5px] text-[var(--danger)]">{issueText(x.code)}</p>)}
                  {r && r.failures.length > 0 && (
                    <p className={`m-0 ${small}`}>{t('author.firstFailures', { names: r.failures.slice(0, 3).map((f) => f.name || `#${f.expressId}`).join(', ') })}</p>
                  )}
                  <div className="flex gap-2">
                    <button type="button" className={btn} onClick={() => addSpecs([structuredClone(s)], 'blank')}>{t('author.duplicate')}</button>
                    <button type="button" className={btn} onClick={() => { setDoc((d) => ({ ...d, specifications: d.specifications.filter((_, k) => k !== i) })); setOpen(-1) }}>{t('author.removeSpec')}</button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => addSpecs([blankSpec(t('author.newSpec', { n: doc.specifications.length + 1 }))], 'blank')}>{t('author.addSpec')}</button>
        <span className="flex-1" />
        {issues.length > 0 && <span className="text-[12px] text-[var(--danger)]">{t('author.fixFirst', { n: issues.length })}</span>}
        <button type="button" className={btn} onClick={onClose}>{t('author.cancel')}</button>
        <button type="button" className={btn} disabled={issues.length > 0} onClick={doDownload}>{t('author.download')}</button>
        <button type="button" className={`${btn} bg-[var(--accent)] text-[var(--accent-contrast)] border-transparent`} disabled={issues.length > 0} onClick={doApply}>{t('author.apply')}</button>
      </div>
      {initialName && <p className={`m-0 ${small}`}>{t('author.editing', { name: initialName })}</p>}
    </div>
  )
}

function AddFacet({ t, label, onAdd }: { t: T; label: string; onAdd: (k: IdsFacetKind) => void }) {
  return (
    <select aria-label={label} className={`${field} self-start`} value="" onChange={(e) => { if (e.target.value) onAdd(e.target.value as IdsFacetKind) }}>
      <option value="">{label}</option>
      {IDS_FACET_KINDS.map((k) => <option key={k} value={k}>{t(`author.kind.${k}`)}</option>)}
    </select>
  )
}
