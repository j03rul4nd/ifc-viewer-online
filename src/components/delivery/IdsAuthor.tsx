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

/** Reference model loaded by default on `?demo=1`, so the editor shows real counts. */
const DEMO_REFERENCE = '/models/poblenou/BCN-IVO-ZZ-XX-M3-A-0001.ifc'

type T = (k: string, o?: Record<string, unknown>) => string

// Tokens: one control height, one radius (4px), one accent reserved for the primary action.
const field = 'h-8 w-full px-2 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border-control)] text-[12.5px] text-[var(--text)] outline-none focus:border-[var(--accent)] min-w-0'
const btn = 'h-8 px-3 rounded-[4px] border border-[var(--border-control)] text-[12.5px] text-[var(--text)] hover:bg-[var(--bg-hover)] disabled:opacity-40 whitespace-nowrap'
const quiet = 'h-7 px-0 text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)] whitespace-nowrap'
const small = 'text-[11.5px] text-[var(--text-faint)]'
const section = 'm-0 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]'
const iconBtn = 'w-6 h-6 [@media(pointer:coarse)]:w-10 [@media(pointer:coarse)]:h-10 inline-flex items-center justify-center rounded-[4px] text-[12px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]'
// Desktop with a mouse: row tools appear on hover/focus. Touch: always visible.
const revealOnHover = '[@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity'
// One grid for every facet line: label 120 | operator 110 | value. Mobile: label on top, operator + value below.
const facetGrid = 'grid grid-cols-[136px_minmax(0,1fr)] sm:grid-cols-[120px_128px_minmax(0,1fr)] gap-x-2 gap-y-1 items-center'
const facetLabel = `${small} col-span-2 sm:col-span-1 truncate`

// ── Menu ──────────────────────────────────────────────────────────────────

interface MenuItem { key: string; label: string; onSelect: () => void; heading?: boolean }

/** Small popover menu; closes on outside click, Escape or selection. */
function Menu({ label, trigger, items, triggerClass }: { label: string; trigger: React.ReactNode; items: MenuItem[]; triggerClass: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent): void => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={root} className="relative shrink-0">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} className={triggerClass} onClick={() => setOpen((o) => !o)}>{trigger}</button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 z-30 min-w-[13rem] max-w-[min(18rem,calc(100vw-2rem))] py-1 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          {items.map((it) => it.heading
            ? <p key={it.key} className={`${section} px-3 pt-2 pb-1`}>{it.label}</p>
            : (
              <button key={it.key} type="button" role="menuitem" className="block w-full text-left px-3 py-1.5 text-[12.5px] text-[var(--text)] hover:bg-[var(--bg-hover)] truncate"
                onClick={() => { setOpen(false); it.onSelect() }}>{it.label}</button>
            ))}
        </div>
      )}
    </div>
  )
}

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
  const mono = `${field} font-mono`
  return (
    <div className={facetGrid}>
      <span className={facetLabel}>{label}</span>
      <select aria-label={label} className={field} value={mode} onChange={(e) => setMode(e.target.value as ValueMode)}>
        {list.map((m) => <option key={m} value={m}>{t(`author.mode.${m}`)}</option>)}
      </select>
      <div className="flex gap-1.5 min-w-0">
        {mode === 'exact' && value && 'simpleValue' in value && (
          <input aria-label={label} className={mono} value={value.simpleValue} onChange={(e) => onChange({ simpleValue: e.target.value })} />
        )}
        {mode === 'enum' && (
          <input aria-label={label} className={mono} placeholder={t('author.enumHint')}
            value={(r.enumeration ?? []).join(', ')}
            onChange={(e) => onChange({ restriction: { ...r, enumeration: e.target.value.split(',').map((s) => s.trim()) } })} />
        )}
        {mode === 'pattern' && (
          <input aria-label={label} className={mono} value={r.pattern ?? ''} onChange={(e) => onChange({ restriction: { ...r, pattern: e.target.value } })} />
        )}
        {mode === 'bounds' && (<>
          <select aria-label={t('author.rangeBase')} className={`${field} !w-auto shrink-0`} value={r.base === 'xs:integer' ? 'xs:integer' : 'xs:double'}
            onChange={(e) => onChange({ restriction: { ...r, base: e.target.value as RangeBase } })}>
            {RANGE_BASES.map((b) => <option key={b} value={b}>{t(`author.base.${b === 'xs:integer' ? 'integer' : 'double'}`)}</option>)}
          </select>
          <input aria-label={t('author.min')} placeholder={t('author.min')} inputMode={r.base === 'xs:integer' ? 'numeric' : 'decimal'} className={`${mono} tabular-nums`} value={r.minInclusive ?? ''} onChange={(e) => onChange({ restriction: { ...r, minInclusive: num(e.target.value) } })} />
          <input aria-label={t('author.max')} placeholder={t('author.max')} inputMode={r.base === 'xs:integer' ? 'numeric' : 'decimal'} className={`${mono} tabular-nums`} value={r.maxInclusive ?? ''} onChange={(e) => onChange({ restriction: { ...r, maxInclusive: num(e.target.value) } })} />
        </>)}
        {mode === 'length' && (<>
          <input aria-label={t('author.minLength')} placeholder={t('author.minLength')} inputMode="numeric" className={`${mono} tabular-nums`} value={r.minLength ?? ''} onChange={(e) => onChange({ restriction: { ...r, minLength: num(e.target.value) } })} />
          <input aria-label={t('author.maxLength')} placeholder={t('author.maxLength')} inputMode="numeric" className={`${mono} tabular-nums`} value={r.maxLength ?? ''} onChange={(e) => onChange({ restriction: { ...r, maxLength: num(e.target.value) } })} />
        </>)}
      </div>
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
      <div className={facetGrid}>
        <span className={facetLabel}>{t('author.f.dataType')}</span>
        <input aria-label={t('author.f.dataType')} className={`${field} font-mono col-span-2`} placeholder="IFCLABEL" value={facet.dataType ?? ''}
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
      <div className={facetGrid}>
        <span className={facetLabel}>{t('author.f.relation')}</span>
        <select aria-label={t('author.f.relation')} className={`${field} col-span-2 font-mono`} value={facet.relation ?? ''} onChange={(e) => onChange({ ...facet, relation: e.target.value || undefined })}>
          <option value="">{t('author.mode.any')}</option>
          {IDS_PARTOF_RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <ValueEditor t={t} label={t('author.f.parent')} value={facet.entity?.name} allowAny={false} modes={['exact', 'enum', 'pattern']}
        onChange={(v) => onChange({ ...facet, entity: { kind: 'entity', name: v ?? { simpleValue: '' } } })} />
    </>)
  }
}

/** Up/down buttons; an end that cannot move is hidden instead of greyed out. */
function MoveButtons({ t, onMove, first, last, label }: { t: T; onMove: (d: -1 | 1) => void; first: boolean; last: boolean; label: string }) {
  return (<>
    {!first && <button type="button" className={iconBtn} aria-label={t('author.moveUp', { name: label })} title={t('author.moveUp', { name: label })} onClick={() => onMove(-1)}>↑</button>}
    {!last && <button type="button" className={iconBtn} aria-label={t('author.moveDown', { name: label })} title={t('author.moveDown', { name: label })} onClick={() => onMove(1)}>↓</button>}
  </>)
}

function FacetRow({ facet, cardinality, onFacet, onCardinality, onRemove, onMove, first, last, t, issue }: {
  facet: IdsFacet; cardinality?: IdsCardinality; onFacet: (f: IdsFacet) => void; onCardinality?: (c: IdsCardinality) => void; onRemove: () => void
  onMove: (d: -1 | 1) => void; first: boolean; last: boolean; t: T; issue?: string
}) {
  const kind = t(`author.kind.${facet.kind}`)
  return (
    <div className={`group flex flex-col gap-1.5 py-2.5 ${issue ? 'pl-2 -ml-2 border-l-2 border-[var(--danger)]' : ''}`}>
      <div className="flex items-center gap-2 sm:grid sm:grid-cols-[120px_128px_minmax(0,1fr)]">
        <span className="flex-1 min-w-0 text-[12.5px] font-semibold text-[var(--text)] truncate">{kind}</span>
        {onCardinality && cardinality ? (
          <select aria-label={t('author.cardinality')} className={`${field} !w-[136px] sm:!w-full shrink-0`} value={cardinality} onChange={(e) => onCardinality(e.target.value as IdsCardinality)}>
            {IDS_CARDINALITIES.map((c) => <option key={c} value={c}>{t(`author.card.${c}`)}</option>)}
          </select>
        ) : <span className="hidden sm:block" />}
        <span className={`flex items-center justify-end gap-0.5 min-w-0 ${revealOnHover}`}>
          <MoveButtons t={t} onMove={onMove} first={first} last={last} label={kind} />
          <button type="button" onClick={onRemove} className={iconBtn} aria-label={`${t('author.remove')}: ${kind}`} title={t('author.remove')}>×</button>
        </span>
      </div>
      <FacetEditor facet={facet} onChange={onFacet} t={t} />
      {issue && <p className="m-0 text-[11.5px] text-[var(--danger)]">{issue}</p>}
    </div>
  )
}

function AddFacet({ t, label, onAdd }: { t: T; label: string; onAdd: (k: IdsFacetKind) => void }) {
  // A native select keeps the keyboard/touch picker; styled as a quiet text action.
  return (
    <div className="pt-1.5">
      <select aria-label={label} className={`${quiet} bg-transparent border-0 outline-none cursor-pointer appearance-none focus-visible:underline`} value="" onChange={(e) => { if (e.target.value) onAdd(e.target.value as IdsFacetKind) }}>
        <option value="">{label}</option>
        {IDS_FACET_KINDS.map((k) => <option key={k} value={k}>{t(`author.kind.${k}`)}</option>)}
      </select>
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
  const [baseline] = useState(() => JSON.stringify({ title, specs: doc.specifications }))

  const issues = useMemo(() => validateDraft(doc), [doc])
  const issueText = (code: string): string => t(`author.issue.${code}`)
  const full: IdsDocument = useMemo(() => ({ ...doc, title }), [doc, title])
  const dirty = useMemo(() => JSON.stringify({ title, specs: doc.specifications }) !== baseline, [title, doc, baseline])

  const updateSpec = (i: number, patch: Partial<IdsSpecification>): void =>
    setDoc((d) => ({ ...d, specifications: d.specifications.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))

  const addSpecs = (specs: IdsSpecification[], source: 'blank' | 'model' | 'template' | 'imported'): void => {
    const count = doc.specifications.length + specs.length
    setDoc((d) => ({ ...d, specifications: [...d.specifications, ...specs] }))
    setOpen(count - specs.length)
    trackIdsAuthoredSpec({ source, facet_count: specs.reduce((n, s) => n + s.applicability.length + s.requirements.length, 0), spec_count: count })
  }

  // ?demo=1: a real reference model, so the counts show product data instead of an empty state.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('demo') !== '1') return
    let cancelled = false
    void fetch(DEMO_REFERENCE).then((r) => (r.ok ? r.arrayBuffer() : null)).then((bytes) => {
      if (!cancelled && bytes) setModel((m) => m ?? { name: DEMO_REFERENCE.split('/').pop()!, bytes })
    }).catch(() => { /* demo only: the editor works without it */ })
    return () => { cancelled = true }
  }, [])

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

  const moreItems: MenuItem[] = [
    { key: 'h-tpl', label: t('author.template'), heading: true, onSelect: () => undefined },
    ...IDS_TEMPLATE_IDS.map((id) => ({ key: `tpl-${id}`, label: t(`author.tpl.${id}.title`), onSelect: () => applyTemplate(id) })),
    { key: 'h-src', label: t('author.sources'), heading: true, onSelect: () => undefined },
    { key: 'learn', label: t('author.learn'), onSelect: () => { learnMode.current = true; ifcInput.current?.click() } },
    { key: 'import', label: t('author.import'), onSelect: () => idsInput.current?.click() },
  ]

  const nSpecs = doc.specifications.length

  return (
    <div className="flex flex-col gap-3 min-w-0" data-testid="ids-author">
      {/* Header: editable IDS title + one menu for every way to fill it. */}
      <div className="flex items-center gap-2 min-w-0">
        <input aria-label={t('author.title')} value={title} onChange={(e) => setTitle(e.target.value)}
          className="flex-1 min-w-0 h-9 px-1 -mx-1 rounded-[4px] bg-transparent border border-transparent text-[16px] font-semibold text-[var(--text)] outline-none hover:border-[var(--border)] focus:border-[var(--accent)]" />
        <Menu label={t('author.more')} trigger={<>{t('author.more')} <span aria-hidden className="text-[var(--text-faint)]">▾</span></>} items={moreItems} triggerClass={btn} />
        <input ref={idsInput} type="file" accept=".ids,.xml" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importIds(f) }} />
        <input ref={ifcInput} type="file" accept=".ifc" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readModel(f) }} />
      </div>

      {/* Reference model: the counts live on each spec; this line only says what they are measured on. */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px] text-[var(--text-dim)] min-w-0">
        {model ? (
          <span className="min-w-0 truncate">{t('author.previewModel', { name: model.name })}</span>
        ) : <span className="min-w-0">{t('author.previewNone')}</span>}
        <button type="button" className={`${quiet} underline underline-offset-2 decoration-[var(--border-strong)]`} onClick={() => { learnMode.current = false; ifcInput.current?.click() }}>{model ? t('author.previewChange') : t('author.previewPick')}</button>
        {preview.state === 'running' && <span className="text-[var(--text-faint)]">{t('author.previewRunning')}</span>}
        {preview.state === 'error' && <span className="text-[var(--danger)]">{t('author.previewError')}</span>}
        {preview.result && preview.state !== 'error' && (
          <span data-testid="ids-author-score" className="sm:ml-auto tabular-nums">{t('author.previewSummary', { pass: preview.result.passedSpecs, count: preview.result.passedSpecs + preview.result.failedSpecs + preview.result.naSpecs })}{preview.result.naSpecs > 0 && <> · {t('author.previewNa', { count: preview.result.naSpecs })}</>}</span>
        )}
        {model && issues.length > 0 && <span>{t('author.previewBlocked')}</span>}
      </div>

      {learn && (
        <div className="flex flex-col gap-2 p-3 rounded-[4px] border border-[var(--border)] bg-[var(--surface)]">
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
                      <label className="flex items-center gap-2 text-[12px] text-[var(--text-dim)] min-w-0">
                        <input type="checkbox" className="w-3.5 h-3.5 shrink-0 accent-[var(--accent)]" checked={learn.picked.has(k)} onChange={(e) => {
                          const picked = new Set(learn.picked); if (e.target.checked) picked.add(k); else picked.delete(k)
                          setLearn({ ...learn, picked })
                        }} />
                        <span className="font-mono truncate">{label}</span>
                        <span className="ml-auto shrink-0 tabular-nums">{Math.round(s.coverage * 100)}%</span>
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
          const name = s.name || t('author.unnamed')
          const versions = s.ifcVersions ?? IDS_IFC_VERSIONS
          const cardItems: MenuItem[] = [
            ...(i > 0 ? [{ key: 'up', label: t('author.moveUp', { name }), onSelect: () => moveSpec(i, -1) }] : []),
            ...(i < nSpecs - 1 ? [{ key: 'down', label: t('author.moveDown', { name }), onSelect: () => moveSpec(i, 1) }] : []),
            { key: 'dup', label: t('author.duplicate'), onSelect: () => addSpecs([structuredClone(s)], 'blank') },
            { key: 'del', label: t('author.removeSpec'), onSelect: () => { setDoc((d) => ({ ...d, specifications: d.specifications.filter((_, k) => k !== i) })); setOpen(-1) } },
          ]
          return (
            <li key={i} className={`group rounded-[4px] border bg-[var(--surface)] min-w-0 ${specIssues.length ? 'border-[var(--danger)]' : 'border-[var(--border)]'}`}>
              <div className="flex items-center gap-1.5 pl-1.5 pr-2 py-1.5 min-w-0">
                <button type="button" onClick={() => setOpen(isOpen ? -1 : i)} aria-expanded={isOpen} aria-label={name}
                  className={`${iconBtn} shrink-0`}><span aria-hidden className={`inline-block transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span></button>
                <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-x-2">
                {isOpen ? (
                  <input aria-label={t('author.specName')} value={s.name} onChange={(e) => updateSpec(i, { name: e.target.value })}
                    className="flex-1 min-w-0 h-8 px-1 rounded-[4px] bg-transparent border border-transparent text-[15px] font-semibold text-[var(--text)] outline-none hover:border-[var(--border)] focus:border-[var(--accent)]" />
                ) : (
                  <button type="button" onClick={() => setOpen(i)} title={name} className="flex-1 min-w-0 min-h-8 py-1 px-1 text-left text-[15px] leading-snug font-semibold text-[var(--text)] [overflow-wrap:anywhere]">{name}</button>
                )}
                {specIssues.length > 0 && <span className="text-[11.5px] text-[var(--danger)] shrink-0">{t('author.issueCount', { n: specIssues.length })}</span>}
                {r && preview.state !== 'error' && (
                  <span className="shrink-0 text-[12px] tabular-nums whitespace-nowrap" data-testid="ids-author-spec-result"
                    title={r.status === 'na' ? undefined : t('author.counts', { pass: r.passedCount, fail: r.failedCount, total: r.applicableCount })}>
                    {r.status === 'na' ? <span className="text-[var(--text-faint)]">{t('author.na')}</span> : (<>
                      <span className="text-[var(--ok)]">{t('author.passN', { count: r.passedCount })}</span>
                      <span className="text-[var(--text-faint)]"> · </span>
                      <span className={r.failedCount ? 'text-[var(--danger)]' : 'text-[var(--text-faint)]'}>{t('author.failN', { count: r.failedCount })}</span>
                    </>)}
                  </span>
                )}
                </div>
                {isOpen && (
                  <select aria-label={t('author.specCardinality')} className={`${field} !w-auto max-w-[9.5rem] shrink-0 hidden sm:block`} value={s.cardinality ?? 'required'} onChange={(e) => updateSpec(i, { cardinality: e.target.value as IdsCardinality })}>
                    {IDS_CARDINALITIES.map((c) => <option key={c} value={c}>{t(`author.specCard.${c}`)}</option>)}
                  </select>
                )}
                <Menu label={t('author.actions', { name })} trigger="⋯" items={cardItems} triggerClass={`${iconBtn} ${revealOnHover}`} />
              </div>
              {isOpen && (
                <div className="flex flex-col gap-2 px-3 sm:px-4 pb-3 min-w-0">
                  {/* On phones the cardinality moves under the title so the name keeps its width. */}
                  <select aria-label={t('author.specCardinality')} className={`${field} sm:hidden`} value={s.cardinality ?? 'required'} onChange={(e) => updateSpec(i, { cardinality: e.target.value as IdsCardinality })}>
                    {IDS_CARDINALITIES.map((c) => <option key={c} value={c}>{t(`author.specCard.${c}`)}</option>)}
                  </select>
                  <input aria-label={t('author.description')} placeholder={t('author.description')} className={field} value={s.description ?? ''} onChange={(e) => updateSpec(i, { description: e.target.value || undefined })} />
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={small}>{t('author.ifcVersion')}</span>
                    <div role="group" aria-label={t('author.ifcVersion')} className="inline-flex rounded-[4px] border border-[var(--border-control)] overflow-hidden">
                      {IDS_IFC_VERSIONS.map((v, k) => {
                        const on = versions.includes(v)
                        return (
                          <button key={v} type="button" aria-pressed={on} onClick={() => {
                            const cur = new Set(versions)
                            if (on) cur.delete(v); else cur.add(v)
                            updateSpec(i, { ifcVersions: IDS_IFC_VERSIONS.filter((x) => cur.has(x)) })
                          }} className={`h-7 px-2 font-mono text-[11.5px] ${k ? 'border-l border-[var(--border-control)]' : ''} ${on ? 'bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-[var(--accent-text)] font-semibold shadow-[inset_0_-2px_0_var(--accent)]' : 'text-[var(--text-faint)] hover:text-[var(--text)]'}`}>{on && <span aria-hidden className="mr-1">✓</span>}{v}</button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="mt-2 border-t border-[var(--border)] pt-2.5">
                    <p className={section}>{t('author.applicability')}</p>
                    <p className={`m-0 mt-0.5 ${small}`}>{t('author.applicabilityHint')}</p>
                    <div className="divide-y divide-[var(--border)]">
                      {s.applicability.map((f, j) => (
                        <FacetRow key={`a${j}`} facet={f} t={t}
                          issue={specIssues.filter((x) => x.facet === `a${j}`).map((x) => issueText(x.code)).join(' · ') || undefined}
                          onFacet={(nf) => updateSpec(i, { applicability: s.applicability.map((x, k) => (k === j ? nf : x)) })}
                          first={j === 0} last={j === s.applicability.length - 1}
                          onMove={(d) => updateSpec(i, { applicability: moveItem(s.applicability, j, j + d) })}
                          onRemove={() => updateSpec(i, { applicability: s.applicability.filter((_, k) => k !== j) })} />
                      ))}
                    </div>
                    <AddFacet t={t} label={t('author.addApplicability')} onAdd={(k) => updateSpec(i, { applicability: [...s.applicability, blankFacet(k)] })} />
                  </div>

                  <div className="border-t border-[var(--border)] pt-2.5">
                    <p className={section}>{t('author.requirements')}</p>
                    <div className="divide-y divide-[var(--border)]">
                      {s.requirements.map((rq, j) => (
                        <FacetRow key={`r${j}`} facet={rq.facet} cardinality={rq.cardinality} t={t}
                          issue={specIssues.filter((x) => x.facet === `r${j}`).map((x) => issueText(x.code)).join(' · ') || undefined}
                          onFacet={(nf) => updateSpec(i, { requirements: s.requirements.map((x, k) => (k === j ? { ...x, facet: nf } : x)) })}
                          onCardinality={(c) => updateSpec(i, { requirements: s.requirements.map((x, k) => (k === j ? { ...x, cardinality: c } : x)) })}
                          first={j === 0} last={j === s.requirements.length - 1}
                          onMove={(d) => updateSpec(i, { requirements: moveItem(s.requirements, j, j + d) })}
                          onRemove={() => updateSpec(i, { requirements: s.requirements.filter((_, k) => k !== j) })} />
                      ))}
                    </div>
                    <AddFacet t={t} label={t('author.addRequirement')} onAdd={(k) => updateSpec(i, { requirements: [...s.requirements, { facet: blankFacet(k), cardinality: 'required' }] })} />
                  </div>

                  {specIssues.filter((x) => !x.facet).map((x, k) => <p key={k} className="m-0 text-[11.5px] text-[var(--danger)]">{issueText(x.code)}</p>)}
                  {r && r.failures.length > 0 && (
                    <p className={`m-0 ${small} font-mono truncate`}>{t('author.firstFailures', { names: r.failures.slice(0, 3).map((f) => f.name || `#${f.expressId}`).join(', ') })}</p>
                  )}
                </div>
              )}
            </li>
          )
        })}
        <li className="pl-3 sm:pl-4">
          <button type="button" className={quiet} onClick={() => addSpecs([blankSpec(t('author.newSpec', { n: nSpecs + 1 }))], 'blank')}>{t('author.addSpec')}</button>
        </li>
      </ol>

      {/* Sticky commit bar: always reachable in a long IDS. */}
      <div className="sticky bottom-0 z-20 -mx-3 px-3 py-2.5 border-t border-[var(--border)] bg-[var(--bg)] flex flex-col-reverse sm:flex-row sm:items-center gap-2">
        <div className="min-w-0 sm:flex-1 pl-3 sm:pl-4 text-[12px] text-[var(--text-dim)]">
          <p className="m-0 font-mono text-[var(--text)] truncate">{initialName ? t('author.editing', { name: initialName }) : fileName}</p>
          <p className="m-0 tabular-nums">
            {t('author.specCount', { count: nSpecs })}
            {dirty && <> · <span className="text-[var(--text)]">{t('author.unsaved')}</span></>}
            {issues.length > 0 && <> · <span className="text-[var(--danger)]">{t('author.fixFirst', { n: issues.length })}</span></>}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button type="button" className={`${btn} sm:order-1`} onClick={onClose}>{t('author.cancel')}</button>
          <button type="button" className={`${btn} sm:order-2`} disabled={issues.length > 0} onClick={doDownload}>{t('author.download')}</button>
          <button type="button" className={`${btn} col-span-2 -order-1 sm:order-3 bg-[var(--accent)] text-[var(--accent-contrast)] border-transparent hover:bg-[var(--accent-strong)]`} disabled={issues.length > 0} onClick={doApply}>{t('author.apply')}</button>
        </div>
      </div>
    </div>
  )
}
