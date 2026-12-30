// ─── ExportBar ────────────────────────────────────────────────────────────────
// One button that gives what most people want from a list of measurements: the
// report, with its totals and plans already drawn. Every other format is one
// tap behind it. While a file is being made the same button shows how far it
// is and stops it.

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../../lib/viewer'
import type { MeasureItem, MeasureSettings } from '../../lib/measure/measure-types'
import { shareOrDownload } from '../../lib/share-file'
import { haptic } from '../../lib/haptics'
import { trackFeatureUsed } from '../../lib/analytics'
import type { ExportKind } from './measure-export'
import { useCompanyBrand } from '../../hooks/useCompanyBrand'
import type { PaidNotice } from '../honey/usePaidNotice'
import { ReportOffer, useReportOffer } from './ReportOffer'
import { ChevronIcon, DownloadIcon } from './icons'

export interface ExportJob {
  running: { kind: ExportKind; fraction: number } | null
  start(kind: ExportKind): void
  stop(): void
  /** A report was just made: the one moment to mention the branded one. */
  offer: PaidNotice
}

export function useMeasureExport(o: {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  items: readonly MeasureItem[]
  settings: MeasureSettings | undefined
  models: readonly string[]
  nameOf(i: MeasureItem): string
  onFlash(message: string): void
}): ExportJob {
  const { t } = useTranslation('measurement')
  const [running, setRunning] = useState<ExportJob['running']>(null)
  const ctl = useRef<AbortController | null>(null)
  useEffect(() => () => ctl.current?.abort(), [])
  const brand = useCompanyBrand()
  const offer = useReportOffer()
  const last = useRef({ ...o, brand, offer })
  last.current = { ...o, brand, offer }

  const start = useCallback((kind: ExportKind) => {
    const { viewerApiRef, items, settings, models, nameOf, onFlash, brand, offer } = last.current
    const api = viewerApiRef.current
    if (!api || !settings || !items.length || ctl.current) return
    const c = new AbortController()
    ctl.current = c
    setRunning({ kind, fraction: 0 })
    void (async () => {
      try {
        const { runExport } = await import('./measure-export')
        const files = await runExport(kind, {
          api, items, settings, models, nameOf, t, signal: c.signal, brand,
          onProgress: (fraction) => { if (!c.signal.aborted) setRunning({ kind, fraction }) },
        })
        if (c.signal.aborted) return
        for (const f of files) await shareOrDownload(f.blob, f.name)
        if (kind === 'report') {
          trackFeatureUsed({ feature: 'measure_report' })
          if (!offer.show()) onFlash(t('export.reportReady'))
        }
      } catch (err) {
        if (c.signal.aborted) return
        console.error('[measure] export failed:', err)
        onFlash(t('export.failed'))
      } finally {
        ctl.current = null
        setRunning(null)
      }
    })()
  }, [t])
  return { running, start, stop: useCallback(() => ctl.current?.abort(), []), offer }
}

export function ExportBar({ job, onCopy, onSave, onOpen, drawings, touch, children }: {
  job: ExportJob
  onCopy(): void
  onSave(): void
  onOpen(): void
  /** There is a drawings pane to open the plans in. */
  drawings: boolean
  touch?: boolean
  /** What sits beside the button (hide all, clear). */
  children?: React.ReactNode
}) {
  const { t } = useTranslation('measurement')
  const [more, setMore] = useState(false)
  const r = job.running
  const pct = r ? Math.round(r.fraction * 100) : 0
  const h = touch ? 'h-11 text-[13px] rounded-[12px]' : 'h-8 text-[11.5px] rounded-[8px]'
  const formats: { id: string; label: string; hint?: string; run(): void }[] = [
    { id: 'copy', label: t('actions.copyAll'), hint: t('actions.copyAllHint'), run: onCopy },
    { id: 'xlsx', label: t('export.xlsx'), run: () => job.start('xlsx') },
    { id: 'csv', label: t('actions.export'), hint: t('actions.exportHint'), run: () => job.start('csv') },
    { id: 'dxf', label: t('export.dxf'), hint: t('export.dxfHint'), run: () => job.start('dxf') },
    ...(drawings ? [{ id: 'drawing', label: t('export.drawing'), hint: t('export.drawingHint'), run: () => job.start('drawing') }] : []),
    { id: 'save', label: t('session.save'), hint: t('session.saveHint'), run: onSave },
    { id: 'open', label: t('session.open'), hint: t('session.openHint'), run: onOpen },
  ]
  return (
    <div className={['relative shrink-0 border-t border-[var(--border)]', touch ? 'px-3 pt-2' : 'p-1.5'].join(' ')}>
      {job.offer.open && !r && !more && <ReportOffer notice={job.offer} touch={touch} />}
      {more && !r && (
        <div className={['grid grid-cols-2 gap-1', touch ? 'pb-2'
          // Over the list: a short window has no room to push it up.
          : 'absolute z-10 left-1.5 right-1.5 bottom-full mb-1 p-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[0_-6px_24px_rgba(0,0,0,0.22)]'].join(' ')}>
          {formats.map((f) => (
            <button key={f.id} type="button" title={f.hint} onClick={() => { haptic('tick'); setMore(false); f.run() }}
              className={[h, 'px-3 text-left truncate text-[var(--text-dim)] bg-[color-mix(in_srgb,var(--text-primary)_4%,transparent)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors'].join(' ')}>
              {f.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <div className={['flex-1 min-w-0 flex overflow-hidden bg-[var(--accent)] text-[var(--accent-contrast)] relative', h].join(' ')}>
          {r ? (
            <button type="button" onClick={job.stop} className="relative flex-1 min-w-0 px-3 font-semibold flex items-center justify-between gap-2" aria-label={`${t('export.working')} ${pct} %. ${t('actions.cancel')}`}>
              <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-[color-mix(in_srgb,var(--accent-contrast)_22%,transparent)] transition-[width] duration-300" style={{ width: `${pct}%` }} />
              <span className="relative truncate">{t('export.working')} <span className="tabular-nums">{pct} %</span></span>
              <span className="relative font-normal opacity-85">{t('actions.cancel')}</span>
            </button>
          ) : (
            <>
              <button type="button" data-testid="measure-report" title={t('export.reportHint')} onClick={() => { haptic('select'); setMore(false); job.start('report') }}
                className="flex-1 min-w-0 px-3 font-semibold flex items-center justify-center gap-1.5 hover:brightness-110">
                <DownloadIcon size={touch ? 15 : 13} /><span className="truncate">{t('export.report')}</span>
              </button>
              <button type="button" aria-expanded={more} aria-label={t('export.more')} title={t('export.more')} onClick={() => { haptic('tick'); setMore((v) => !v) }}
                className={['shrink-0 flex items-center justify-center border-l border-[color-mix(in_srgb,var(--accent-contrast)_25%,transparent)] hover:brightness-110', touch ? 'w-11' : 'w-8'].join(' ')}>
                <ChevronIcon size={touch ? 14 : 12} open={more} />
              </button>
            </>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}
