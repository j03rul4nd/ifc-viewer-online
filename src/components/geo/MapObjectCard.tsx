// ─── MapObjectCard ────────────────────────────────────────────────────────────
// What the pressed thing of the map is, in plain words, and its measures — each
// one with where it comes from, because most heights and widths of a map are
// not data, and somebody is about to place a building by them.
//
// A small card over the canvas: beside the view on a desk, a low sheet on a
// phone, so that what was pressed stays in sight under it.

import React, { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGeoStore } from '../../stores/geoStore'
import { useMapObjectStore } from '../../stores/mapObjectStore'
import { useInspectorStore, clearInspectorTarget } from '../../lib/inspector'
import { isEstimate, wholeId, type ObjectFact } from '../../lib/geo/map-object-info'
import type { ModelGap, ObjectSelection, StackEntry } from '../../lib/geo/map-object-system'
import type { ViewerAPI } from '../../lib/viewer'
import { shareOrDownload } from '../../lib/share-file'
import { frameSelected } from './map-object-frame'
import { IconClose } from './icons'

const SkiStateRow = lazy(() => import('./SkiOnMap').then((m) => ({ default: m.SkiStateRow })))

type Viewer = React.RefObject<ViewerAPI | null>
/** Metres around the selection the export offers; 0 is everything in memory. */
const REACHES = [100, 250, 0] as const

/** A number as its basis lets it be read: an estimate is never given decimals it does not have. */
export function formatFact(f: Pick<ObjectFact, 'value' | 'unit' | 'basis'>, lang: string): string {
  const rough = isEstimate(f.basis)
  const digits = f.unit === 'm' ? (Math.abs(f.value) >= 100 ? 0 : 1) : f.unit === '%' ? 1 : 0
  const n = new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(f.value)
  const unit = f.unit === 'm2' ? ' m²' : f.unit === '%' ? ' %' : f.unit ? ` ${f.unit}` : ''
  return `${rough ? '≈ ' : ''}${n}${unit}`
}

export function factsAsText(s: ObjectSelection, say: { type: string; fact: (f: ObjectFact) => string; basis: (f: ObjectFact) => string; drawn?: string; gap: string[]; guess?: string }, lang: string): string {
  const { info } = s
  return [
    info.name ? `${info.name} (${say.type})` : say.type,
    ...info.facts.map((f) => `${say.fact(f)}: ${formatFact(f, lang)} (${say.basis(f)})`),
    ...(say.drawn ? [say.drawn] : []),
    ...(say.guess ? [say.guess] : []),
    ...say.gap,
    info.url ? `${info.url}\n© OpenStreetMap contributors` : info.source,
  ].join('\n')
}

export function MapObjectCard({ viewerApiRef, canEdit }: { viewerApiRef: Viewer; canEdit: boolean }) {
  const { t } = useTranslation('geo')
  const selection = useMapObjectStore((s) => s.selection)
  const last = useMapObjectStore((s) => s.hidden)
  // Shown again from the panel's own list: there is nothing left to offer back.
  const still = useGeoStore((s) => !!last && s.hiddenFeatures.some((h) => h.id === last.id))
  const hidden = still ? last : null
  const hosted = useMapObjectStore((s) => s.hosted)
  if (hosted || (!selection && !hidden)) return null
  return (
    <section
      aria-label={t('object.card')}
      data-testid="map-object-card"
      // A guest's view has its own buttons in that corner.
      className={`absolute z-[23] left-2 ${canEdit ? 'bottom-10 max-h-[min(560px,calc(100%-5rem))]' : 'bottom-[max(112px,var(--corner-tools))] max-h-[min(560px,calc(100%-13rem))]'} w-[312px] max-md:left-2 max-md:right-2 max-md:w-auto max-md:bottom-[calc(var(--mobile-nav-clearance)+8px)] max-md:max-h-[38%] flex flex-col overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--bg-surface)_96%,transparent)] backdrop-blur-[10px] shadow-2xl text-[var(--text)] pointer-events-auto`}
    >
      {selection
        ? <MapObjectBody key={selection.info.id} selection={selection} viewerApiRef={viewerApiRef} canEdit={canEdit} onClose={() => { void close(viewerApiRef) }} />
        : hidden && <HiddenNote name={hidden.info.name ?? t(typeKey(hidden.info.type))} onBack={() => { useGeoStore.getState().showFeature(hidden.id); useMapObjectStore.getState().setHidden(null) }} onClose={() => useMapObjectStore.getState().setHidden(null)} />}
    </section>
  )
}

const typeKey = (type: string): 'object.type.building' => `object.type.${type}` as 'object.type.building'

async function close(viewerApiRef: Viewer): Promise<void> {
  useMapObjectStore.getState().set(null)
  if (useInspectorStore.getState().target?.kind === 'map-feature') clearInspectorTarget()
  const geo = await viewerApiRef.current?.getGeo()
  geo?.objects().clear()
  viewerApiRef.current?.getCanvas()?.focus?.()
}

function HiddenNote({ name, onBack, onClose }: { name: string; onBack: () => void; onClose: () => void }) {
  const { t } = useTranslation('geo')
  return (
    <div className="flex items-center gap-2 px-3 py-2.5" role="status">
      <span className="min-w-0 flex-1 text-[12px]">{t('object.hiddenNow', { name })}</span>
      <button type="button" onClick={onBack} className={`${ACTION} text-[var(--accent-2)]`}>{t('object.showAgain')}</button>
      <button type="button" onClick={onClose} aria-label={t('object.close')} className={ICON_BUTTON}><IconClose size={11} /></button>
    </div>
  )
}

const ACTION = 'px-2 h-7 max-md:h-11 max-md:px-3 rounded-[7px] text-[11.5px] max-md:text-[13px] font-medium border border-[var(--border)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-colors whitespace-nowrap'
const ICON_BUTTON = 'shrink-0 grid place-items-center w-7 h-7 max-md:w-11 max-md:h-11 rounded-[7px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-colors'

export function MapObjectBody({ selection, viewerApiRef, canEdit, onClose }: {
  selection: ObjectSelection
  viewerApiRef: Viewer
  /** Hiding and exporting belong to whoever works on the project, not to its guests. */
  canEdit: boolean
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('geo')
  const { info, stack, gap } = selection
  const focus = useMapObjectStore((s) => s.focus)
  const gapShown = useMapObjectStore((s) => s.gapShown)
  const title = useRef<HTMLHeadingElement>(null)
  const [copied, setCopied] = useState(false)
  const [exporting, setExporting] = useState(false)
  const id = useId()
  useEffect(() => { if (focus) title.current?.focus() }, [focus])

  const type = t(typeKey(info.type))
  const basisOf = (f: ObjectFact): string => (f.basis === 'dataset' ? f.source ?? info.source : t(`object.basis.${f.basis}`))
  const drawn = info.drawnAs ? { label: t('object.drawnAs.label'), value: t(`object.drawnAs.${info.drawnAs}`), basis: t('object.basis.typical') } : null
  const factOf = (f: ObjectFact): string => (f.to && (f.key === 'clearance' || f.key === 'headroom') ? t(`object.factTo.${f.key}`, { name: f.to }) : t(`object.fact.${f.key}`))
  const lang = i18n.language
  const metres = (m: number, basis: ModelGap['basis'] = 'shape'): string => formatFact({ value: Math.abs(m), unit: 'm', basis }, lang)
  const gapLines = gap ? [
    { key: 'flat', label: t('object.gap.flat'), value: gap.horizontalM > 0.05 ? metres(gap.horizontalM, gap.flatBasis) : t('object.gap.touching'), basis: gap.flatBasis, said: t(isEstimate(gap.flatBasis) ? 'object.gap.edgeTypical' : 'object.gap.edge') },
    { key: 'low', label: t('object.gap.low'), value: level(gap.lowM, metres(gap.lowM, gap.basis)), basis: gap.basis },
    ...(gap.highM === undefined ? [] : [{ key: 'high', label: t('object.gap.high'), value: level(gap.highM, metres(gap.highM, info.facts.find((f) => f.key === 'height')?.basis)), basis: info.facts.find((f) => f.key === 'height')?.basis ?? gap.basis }]),
  ] : []
  function level(m: number, said: string): string { return t(m >= 0 ? 'object.gap.above' : 'object.gap.below', { m: said }) }

  const withObjects = async (run: (o: ReturnType<NonNullable<Awaited<ReturnType<ViewerAPI['getGeo']>>>['objects']>) => void): Promise<void> => {
    const geo = await viewerApiRef.current?.getGeo()
    if (geo) run(geo.objects())
  }
  const other = (entry: StackEntry): void => { void withObjects((o) => { void o.select(entry.id).then((s) => { if (s) useMapObjectStore.getState().set(s, true) }) }) }
  const copy = (): void => {
    const text = factsAsText(selection, { type, fact: factOf, basis: basisOf, drawn: drawn ? `${drawn.label}: ${drawn.value} (${drawn.basis})` : undefined, gap: gapLines.map((g) => `${g.label}: ${g.value}`), guess: info.guess && t(`object.guess.${info.guess}`) }, lang)
    void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => { /* clipboard blocked: the card still says it */ })
  }
  const save = (radiusM: number): void => {
    void withObjects((o) => {
      const data = o.geojson(radiusM || 1e6, info.id)
      if (!data) return
      void shareOrDownload(new Blob([JSON.stringify(data, null, 1)], { type: 'application/geo+json' }), `surroundings-${info.id.replace(/[^a-z0-9]/gi, '-')}${radiusM ? `-${radiusM}m` : ''}.geojson`)
      setExporting(false)
    })
  }
  const hide = (): void => {
    const whole = wholeId(info.id)
    useGeoStore.getState().hideFeature({ id: whole, kind: info.kind, name: info.name, label: type })
    void withObjects((o) => o.clear())
    if (useInspectorStore.getState().target?.kind === 'map-feature') clearInspectorTarget()
    useMapObjectStore.getState().setHidden({ id: whole, info })
  }

  return (
    <>
      <header className="flex items-start gap-1 pl-3 pr-1.5 pt-2 pb-1.5 border-b border-[var(--border)]">
        <div className="min-w-0 flex-1">
          <h2 ref={title} tabIndex={-1} className="text-[14px] max-md:text-[16px] font-semibold leading-snug break-words outline-none">{info.name ?? type}</h2>
          <p className="text-[11px] max-md:text-[12.5px] text-[var(--text-dim)] leading-snug">
            {[info.name ? type : null, info.carried ? t(`object.carried.${info.carried}`) : null, info.invented ? t('object.invented') : null].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label={t('object.close')} className={ICON_BUTTON}><IconClose size={12} /></button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-1.5">
        {(info.type === 'skiLift' || info.type === 'piste') && <Suspense fallback={null}><SkiStateRow id={info.id} type={info.type} /></Suspense>}
        <dl className={FACTS}>
          {info.facts.map((f) => <FactRow key={f.key} label={factOf(f)} value={formatFact(f, lang)} basis={basisOf(f)} rough={isEstimate(f.basis)} />)}
          {drawn && <FactRow label={drawn.label} value={drawn.value} basis={drawn.basis} rough />}
        </dl>
        {info.guess && <p className="mt-1 text-[10.5px] max-md:text-[12px] text-[var(--text-dim)] leading-snug" data-testid="map-object-guess">{t(`object.guess.${info.guess}`)}</p>}

        {gapLines.length > 0 && (
          <div className="mt-1.5 pt-1.5 border-t border-[var(--border)]" data-testid="map-object-gap">
            <div className="flex items-center gap-2">
              <h3 className={CAPTION}>{t('object.gap.title')}</h3>
              {gap!.horizontalM > 0.05 && (
                <label className="ml-auto flex items-center gap-1.5 text-[10.5px] max-md:text-[12px] max-md:min-h-[44px] text-[var(--text-dim)] cursor-pointer">
                  <input type="checkbox" checked={gapShown} className="accent-[var(--accent)]"
                    onChange={(e) => { useMapObjectStore.getState().setGapShown(e.target.checked); void withObjects((o) => o.showGap(e.target.checked)) }} />
                  {t('object.gap.draw')}
                </label>
              )}
            </div>
            <dl className={FACTS}>
              {gapLines.map((g) => <FactRow key={g.key} label={g.label} value={g.value} basis={g.said ?? t(`object.basis.${g.basis === 'dataset' ? 'shape' : g.basis}`)} rough={isEstimate(g.basis)} />)}
            </dl>
          </div>
        )}

        {stack.length > 0 && (
          <div className="mt-1.5 pt-1.5 border-t border-[var(--border)]">
            <h3 className={CAPTION}>{t('object.alsoHere')}</h3>
            <ul className="mt-1 flex flex-wrap gap-1">
              {stack.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => other(s)} className="px-2 py-1 max-md:min-h-[44px] rounded-[7px] text-left text-[11px] max-md:text-[13px] border border-[var(--border)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                    {s.name && s.name !== info.name ? s.name : t(typeKey(s.type))}
                    {s.carried && <span className="text-[var(--text-faint)]"> · {t(`object.carried.${s.carried as 'bridge'}`)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <footer className="px-3 pt-1.5 pb-2 border-t border-[var(--border)]">
        {exporting ? (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-labelledby={`${id}-x`}>
            <span id={`${id}-x`} className="w-full text-[10.5px] max-md:text-[12px] text-[var(--text-dim)]">{t('object.exportHow')}</span>
            {REACHES.map((r) => <button key={r} type="button" className={ACTION} onClick={() => save(r)}>{r ? `${r} m` : t('object.exportAll')}</button>)}
            <button type="button" className={`${ICON_BUTTON} ml-auto`} aria-label={t('object.back')} onClick={() => setExporting(false)}><IconClose size={11} /></button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1">
            <button type="button" className={ACTION} onClick={() => { void frameSelected(viewerApiRef.current) }}>{t('object.frame')}</button>
            <button type="button" className={ACTION} onClick={copy} aria-live="polite">{copied ? t('object.copied') : t('object.copy')}</button>
            {canEdit && !info.invented && <button type="button" className={ACTION} onClick={hide}>{t('object.hide')}</button>}
            {canEdit && <button type="button" className={ACTION} onClick={() => setExporting(true)} title={t('object.exportHint')}>GeoJSON</button>}
          </div>
        )}
        <p className="mt-1.5 text-[10px] max-md:text-[11.5px] text-[var(--text-faint)]">
          {info.url
            ? <a href={info.url} target="_blank" rel="noopener noreferrer" aria-label={t('object.openOsm', { id: info.id })} className="underline underline-offset-2 hover:text-[var(--text)] max-md:inline-block max-md:py-2">© OpenStreetMap · {osmWords(info.url)}</a>
            : info.invented ? t('object.inventedLong') : info.source}
        </p>
      </footer>
    </>
  )
}

/** Two to a row on a phone: the sheet stays under the middle of the view, where the thing was pressed. */
const FACTS = 'max-md:grid max-md:grid-cols-2 max-md:gap-x-4'
const CAPTION = 'text-[9.5px] max-md:text-[11px] font-mono text-[var(--text-faint)] tracking-[0.1em] uppercase'
const osmWords = (url: string): string => url.split('/').slice(-2).join(' ')

function FactRow({ label, value, basis, rough }: { label: string; value: string; basis: string; rough: boolean }) {
  return (
    <div className="grid grid-cols-[1fr_auto] max-md:block gap-x-3 py-[3px] max-md:py-1 text-[12px] max-md:text-[13px] leading-snug">
      <dt className="text-[var(--text-dim)] min-w-0 break-words">{label}</dt>
      <dd className="text-right max-md:text-left tabular-nums">
        <span className={rough ? 'text-[var(--text-dim)]' : 'font-medium'}>{value}</span>
        {basis && <span className="block text-[10px] max-md:text-[11.5px] text-[var(--text-faint)] leading-tight">{basis}</span>}
      </dd>
    </div>
  )
}
