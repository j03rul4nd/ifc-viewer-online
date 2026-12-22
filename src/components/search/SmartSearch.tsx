// ─── Smart search ─────────────────────────────────────────────────────────────
// Ctrl/Cmd+K. One box for somebody who does not know where a thing is, or what
// it is called: tools in plain words, elements and issues of the loaded models,
// and questions that carry their own data ("hide the doors on level 2"). Rows
// run the tool, fill it in, or start its fix with the usual preview and undo.
//
// All matching is local (lib/command-search). Keyboard: ↑/↓, Enter, Esc; ARIA
// combobox with a listbox, as in the workspace palette.

import React, { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Box, ChevronRight, CornerDownLeft, Eye, FolderOpen, HelpCircle, Layers, Map as MapIcon, MapPinned, Ruler, Search, Share2, ShieldCheck,
  Sparkles, TriangleAlert, Wrench, ArrowLeft, type LucideIcon,
} from 'lucide-react'
import { Modal } from '../Modal'
import { useEditorStore } from '../../stores/editorStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useSearchStore } from '../../stores/searchStore'
import { useValidationStore } from '../../stores/validationStore'
import { useVectorLayerStore } from '../../stores/vectorLayerStore'
import { BUILTIN_PROVIDERS } from '../../lib/geo/providers'
import { NATIONAL_PROVIDERS } from '../../lib/geo/national-providers'
import { trackSmartSearch } from '../../lib/analytics'
import type { SelectedInfo } from '../../types'
import { buildRows, type FormKind, type Row, type RowIcon, type SearchAction } from './rows'

const ICONS: Record<RowIcon, LucideIcon> = {
  data: FolderOpen, check: ShieldCheck, fix: Wrench, view: Eye, tools: Ruler, map: MapIcon, share: Share2, help: HelpCircle,
  element: Box, issue: TriangleAlert, answer: Sparkles, layer: Layers, basemap: MapPinned,
}

export interface SmartSearchProps {
  selected: SelectedInfo | null
  run: (action: SearchAction) => void
}

function Field({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="block mb-1 text-[11.5px] text-[var(--text-dim)]">{label}</span>
      <input {...input} autoComplete="off" className="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] text-[14px] max-sm:text-[16px] text-[var(--text)] outline-none focus:border-[var(--accent)]" />
    </label>
  )
}

function ValueForm({ kind, selected, onBack, onRun }: { kind: FormKind; selected: SelectedInfo | null; onBack: () => void; onRun: (a: SearchAction) => void }) {
  const { t } = useTranslation('search')
  const [a, setA] = useState(kind === 'rename' ? selected?.name ?? '' : '')
  const [b, setB] = useState('')
  const lat = Number(a.replace(',', '.')), lon = Number(b.replace(',', '.'))
  const ok = kind === 'rename'
    ? !!a.trim() && a.trim() !== selected?.name
    : !!a.trim() && !!b.trim() && Math.abs(lat) <= 85 && Math.abs(lon) <= 180
  return (
    <form
      className="p-4 space-y-3"
      onSubmit={(e) => { e.preventDefault(); if (ok) onRun(kind === 'rename' ? { type: 'rename', name: a.trim() } : { type: 'place', lat, lon }) }}
    >
      <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text)]">
        <button type="button" onClick={onBack} aria-label={t('back')} className="grid place-items-center w-8 h-8 -ml-1.5 rounded-md text-[var(--text-dim)] hover:bg-[var(--surface-2)]"><ArrowLeft aria-hidden size={15} /></button>
        {t(kind === 'rename' ? 'commands.rename.label' : 'commands.placeAt.label')}
      </div>
      {kind === 'rename'
        ? <Field label={t('form.name')} autoFocus value={a} onChange={(e) => setA(e.target.value)} onFocus={(e) => e.target.select()} />
        : (
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('form.lat')} autoFocus inputMode="decimal" placeholder="41.3870" value={a} onChange={(e) => setA(e.target.value)} />
            <Field label={t('form.lon')} inputMode="decimal" placeholder="2.1700" value={b} onChange={(e) => setB(e.target.value)} />
          </div>
        )}
      <button type="submit" disabled={!ok} className="h-9 px-4 rounded-lg text-[13px] font-medium bg-[var(--accent)] text-[var(--on-accent)] disabled:opacity-40">{t('apply')}</button>
    </form>
  )
}

export default function SmartSearch({ selected, run }: SmartSearchProps) {
  const { t, i18n, ready } = useTranslation('search')
  const { t: tGeo } = useTranslation('geo')
  const uid = useId()
  const close = (): void => useSearchStore.getState().setOpen(false)
  const [query, setQuery] = useState(() => useSearchStore.getState().initial)
  const asked = useDeferredValue(query)
  const [active, setActive] = useState(0)
  const [form, setForm] = useState<FormKind | null>(null)
  const list = useRef<HTMLDivElement>(null)

  const trees = useValidationStore((s) => s.spatialTrees)
  const result = useValidationStore((s) => s.result)
  const sceneModels = useSceneStore((s) => s.models)
  const activeModelId = useSceneStore((s) => s.activeModelId)
  const layers = useVectorLayerStore((s) => s.layers)
  const canUndo = useEditorStore((s) => s.canUndo)
  const recent = useSearchStore((s) => s.recent)

  const basemaps = useMemo(() => {
    // Countries in the reader's language, so "Suiza" and "Switzerland" both work.
    const names = [i18n.language, 'en'].map((l) => new Intl.DisplayNames([l], { type: 'region' }))
    return [
      ...NATIONAL_PROVIDERS.map((p) => ({ id: p.id, name: p.name, words: `${names.map((n) => n.of(p.country.slice(0, 2)) ?? '').join(' ')} ${p.kind === 'satellite' ? 'orthophoto aerial satellite ortofoto luftbild' : 'topographic topo'}` })),
      // Sources with terms to accept are chosen in the panel, where the terms are.
      ...BUILTIN_PROVIDERS.filter((p) => !p.requiresTermsNotice && !p.vector).map((p) => ({ id: p.id, name: ({ osm: `OpenStreetMap · ${tGeo('layers.streets')}`, opentopomap: `OpenTopoMap · ${tGeo('layers.topo')}`, gibs: 'NASA GIBS' } as Record<string, string>)[p.id] ?? p.id, words: p.id })),
    ]
  }, [i18n.language, tGeo])

  const { rows, more } = useMemo(() => buildRows(asked, {
    t, lang: i18n.language, trees, activeModelId, selected, canUndo, recent, basemaps,
    models: sceneModels.map((m) => ({ id: m.id, name: m.fileName })),
    issues: result ? result.issues : null,
    layers: layers.map((l) => ({ id: l.id, name: l.name })),
  // `ready`: the strings arrive after the first render of a lazy namespace.
  }), [asked, t, ready, i18n.language, trees, activeModelId, selected, canUndo, recent, basemaps, sceneModels, result, layers]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setActive(0); list.current?.scrollTo({ top: 0 }) }, [asked])
  const optId = (i: number): string => `${uid}-o${i}`
  const at = Math.min(active, Math.max(0, rows.length - 1))

  const finish = (action: SearchAction, rank: number): void => {
    trackSmartSearch({ outcome: action.type, command: action.type === 'command' ? action.id : undefined, rank, typed: !!query.trim() })
    if (action.type === 'command') useSearchStore.getState().used(action.id)
    close()
    // After the dialog is gone: what opens next may want the focus.
    setTimeout(() => run(action))
  }
  const choose = (row: Row | undefined, rank: number): void => {
    if (!row || row.blocked) return
    if (row.form) { setForm(row.form); return }
    finish(row.action, rank)
  }

  const onKey = (e: React.KeyboardEvent): void => {
    // Enter that confirms a Japanese or Chinese word is not a choice.
    if (e.nativeEvent.isComposing) return
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (step && rows.length) {
      e.preventDefault()
      const next = (at + step + rows.length) % rows.length
      setActive(next)
      document.getElementById(optId(next))?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') { e.preventDefault(); choose(rows[at], at) }
  }

  const close_ = (): void => {
    // Left without choosing after typing: the one sign that an answer is missing.
    if (query.trim() && !form) trackSmartSearch({ outcome: rows.length ? 'abandoned' : 'no_results', typed: true })
    close()
  }

  return (
    <Modal open onClose={close_} title={t('title')} bare className="sm:!top-[12vh] sm:!translate-y-0 !w-[640px]">
      {form
        ? <ValueForm kind={form} selected={selected} onBack={() => setForm(null)} onRun={(a) => finish(a, at)} />
        : (
          <>
            <div className="flex items-center gap-2.5 px-4 h-[52px] shrink-0 border-b border-[var(--border)]">
              <Search aria-hidden size={17} className="shrink-0 text-[var(--text-faint)]" />
              <input
                autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} data-testid="smart-search-input"
                role="combobox" aria-expanded aria-controls={`${uid}-list`} aria-autocomplete="list" aria-activedescendant={rows.length ? optId(at) : undefined}
                aria-label={t('title')} placeholder={t('placeholder')} autoComplete="off" spellCheck={false} enterKeyHint="go"
                className="flex-1 min-w-0 bg-transparent outline-none text-[15px] max-sm:text-[16px] text-[var(--text)] placeholder:text-[var(--text-faint)]"
              />
              <button type="button" onClick={close_} aria-label={t('close')} className="shrink-0 text-[11px] px-1.5 h-6 max-sm:h-9 max-sm:px-2.5 rounded border border-[var(--border)] text-[var(--text-faint)] hover:text-[var(--text)]">Esc</button>
            </div>
            <div ref={list} id={`${uid}-list`} role="listbox" aria-label={t('title')} data-testid="smart-search-list" className="flex-1 min-h-0 max-h-[min(58vh,460px)] max-sm:max-h-none overflow-y-auto overscroll-contain py-1.5">
              {rows.length === 0 && <p role="status" className="px-5 py-8 text-center text-[13px] text-[var(--text-dim)]">{t('empty', { query: asked.trim() })}</p>}
              {rows.map((row, i) => {
                const Icon = ICONS[row.icon]
                const on = i === at
                return (
                  <div key={row.key} role="presentation">
                    {rows[i - 1]?.group !== row.group && <p role="presentation" className="px-4 pt-2.5 pb-1 text-[11px] font-medium text-[var(--text-faint)]">{t(`groups.${row.group}`)}</p>}
                    <div
                      id={optId(i)} role="option" aria-selected={on} aria-disabled={!!row.blocked}
                      onMouseMove={() => { if (!on) setActive(i) }} onClick={() => choose(row, i)}
                      className={`mx-1.5 px-2.5 py-1.5 min-h-[44px] flex items-center gap-3 rounded-lg ${on ? 'bg-[var(--surface-2)]' : ''} ${row.blocked ? 'opacity-55 cursor-default' : 'cursor-pointer'}`}
                    >
                      <Icon aria-hidden size={16} className={`shrink-0 ${row.group === 'answer' ? 'text-[var(--accent-2)]' : 'text-[var(--text-faint)]'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] text-[var(--text)]">{row.label}</span>
                        {(row.blocked?.trim() || row.hint) && <span className="block truncate text-[11.5px] text-[var(--text-dim)]">{row.blocked?.trim() || row.hint}</span>}
                      </span>
                      {row.form && !row.blocked ? <ChevronRight aria-hidden size={14} className="shrink-0 text-[var(--text-faint)]" />
                        : on && !row.blocked && <CornerDownLeft aria-hidden size={13} className="shrink-0 text-[var(--text-faint)] max-sm:hidden" />}
                    </div>
                  </div>
                )
              })}
              {more > 0 && <p className="px-4 py-1.5 text-[11.5px] text-[var(--text-faint)]">{t('row.more', { total: more.toLocaleString(i18n.language) })}</p>}
            </div>
            <div className="flex items-center gap-4 px-4 min-h-[34px] shrink-0 border-t border-[var(--border)] text-[11.5px] text-[var(--text-faint)]">
              <span className="max-sm:hidden">↑↓ {t('move')}</span><span className="max-sm:hidden">↵ {t('choose')}</span><span className="sm:ml-auto">{t('private')}</span>
            </div>
          </>
        )}
    </Modal>
  )
}
