// ─── MeasureSession ───────────────────────────────────────────────────────────
// Measurements that outlive the tab:
//
//   SAVE / OPEN  The list as a .json file (lib/measure/measure-file) — with its
//                requirements, heights and notes — to reopen tomorrow or hand
//                to someone who has the same models. Opening adds to the list;
//                models in the file that are not loaded are named in a warning.
//   LAST SESSION Kept in this browser per set of loaded models. When the panel
//                opens on those models with an empty list, a bar offers them
//                back; nothing is restored without the click.
//
// Browser storage only, never sent anywhere (lib/measure/session-store has the
// order of fallbacks). Three things this owes the person:
//
//   • What was offered and not yet answered is kept with whatever is measured
//     next. Measuring one wall must not erase yesterday's forty.
//   • Closing the tab, switching app or a phone freezing the page saves first.
//   • When the browser refuses to keep anything, it says so and hands over a file.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MeasureSystem } from '../../lib/measure/measure-system'
import type { MeasureItem } from '../../lib/measure/measure-types'
import { missingModels, modelSetKey, parseMeasurements, sameShape, serializeMeasurements, serializeSaved, toSaved, type SavedMeasurement } from '../../lib/measure/measure-file'
import { eraseSession, loadSession, saveSession, saveSessionNow } from '../../lib/measure/session-store'
import { shareOrDownload } from '../../lib/share-file'
import { useModelStore } from '../../stores/modelStore'

export function useLoadedModelNames(): string[] {
  const models = useModelStore((s) => s.models)
  return useMemo(() => Object.values(models).map((m) => m.modelInfo.fileName).filter(Boolean), [models])
}

export interface MeasureSessionState {
  /** The last session of these models, waiting for an answer. */
  offer: readonly SavedMeasurement[] | null
  /** Put it back. Returns how many. */
  restore(): number
  dismiss(): void
  /** The browser would not keep the list: only a file will. */
  unsaved: boolean
}

export function useMeasureSession(system: MeasureSystem | null, items: readonly MeasureItem[] | undefined, modelNames: readonly string[]): MeasureSessionState {
  const key = modelSetKey(modelNames)
  const [offer, setOffer] = useState<readonly SavedMeasurement[] | null>(null)
  const [unsaved, setUnsaved] = useState(false)
  // Nothing is written for a set of models until its last session has been read.
  const [readyKey, setReadyKey] = useState<string | null>(null)
  const latest = useRef(items)
  latest.current = items

  useEffect(() => {
    setOffer(null)
    setReadyKey(null)
    if (!key) return
    let live = true
    void loadSession(key).then((copies) => {
      if (!live) return
      for (const raw of copies) {
        const r = parseMeasurements(raw)
        if (!r.ok || !r.file.measurements.length) continue // a damaged copy: try the older one
        const here = (latest.current ?? []).map(toSaved)
        const missing = r.file.measurements.filter((m) => !here.some((h) => sameShape(h, m)))
        if (missing.length) setOffer(missing)
        break
      }
      setReadyKey(key)
    })
    return () => { live = false }
  }, [key])

  // The text still to be written, so leaving the page can write it at once.
  const pending = useRef<{ key: string; text: string } | null>(null)
  const hadItems = useRef(false)
  useEffect(() => { hadItems.current = false }, [key])
  useEffect(() => {
    if (!items || !key || readyKey !== key) return
    if (items.length === 0) {
      pending.current = null
      // A fresh load starts empty: that must not erase the session it offers.
      if (hadItems.current && !offer) void eraseSession(key)
      hadItems.current = false
      setUnsaved(false)
      return
    }
    hadItems.current = true
    pending.current = { key, text: serializeSaved([...(offer ?? []), ...items.map(toSaved)], modelNames) }
    const id = setTimeout(() => {
      const p = pending.current
      if (!p) return
      pending.current = null
      void saveSession(p.key, p.text).then((r) => setUnsaved(r === 'failed'))
    }, 600)
    return () => clearTimeout(id)
  }, [items, key, readyKey, offer, modelNames])

  useEffect(() => {
    const flush = (): void => {
      const p = pending.current
      if (!p) return
      if (saveSessionNow(p.key, p.text)) pending.current = null
      else void saveSession(p.key, p.text)
    }
    const onHide = (): void => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      flush()
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [])

  const restore = useCallback((): number => {
    if (!system || !offer) return 0
    setOffer(null)
    return system.restore(offer)
  }, [system, offer])
  const dismiss = useCallback(() => setOffer(null), [])
  return { offer, restore, dismiss, unsaved }
}

/** The question itself: on the phone it sits in the dock, where it is seen without opening the list. */
export function SessionOffer({ session, onFlash, touch }: { session: MeasureSessionState; onFlash(message: string): void; touch?: boolean }) {
  const { t } = useTranslation('measurement')
  if (!session.offer) return null
  return (
    <div className={['shrink-0 mx-2 mb-2 rounded-[10px] border border-[color-mix(in_srgb,var(--accent)_40%,transparent)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] flex items-center gap-2', touch ? 'pl-3 pr-1 py-1' : 'mt-1.5 px-2.5 py-2'].join(' ')} role="status">
      <span className={['flex-1 text-[var(--text)]', touch ? 'text-[12.5px]' : 'text-[11px]'].join(' ')}>{t('session.offer', { count: session.offer.length })}</span>
      <button type="button" onClick={() => onFlash(t('session.restored', { count: session.restore() }))}
        className={['rounded-[8px] font-semibold text-[var(--accent-contrast)] bg-[var(--accent)] hover:brightness-110', touch ? 'h-9 px-3 text-[12.5px]' : 'px-2 py-1 text-[11px]'].join(' ')}>
        {t('session.restore')}
      </button>
      <button type="button" onClick={session.dismiss} aria-label={t('session.dismiss')} title={t('session.dismiss')}
        className={['text-[var(--text-faint)] hover:text-[var(--text)]', touch ? 'w-9 h-9 text-[16px]' : 'px-1'].join(' ')}>×</button>
    </div>
  )
}

export interface MeasureFiles {
  /** The list as a .json file, to reopen or hand over. */
  save(): void
  /** Open the file picker; what is in the file is added to the list. */
  pick(): void
  warning: string | null
  clearWarning(): void
  input: React.ReactNode
}

export function useMeasureFiles(system: MeasureSystem | null, items: readonly MeasureItem[], modelNames: readonly string[], onFlash: (message: string) => void): MeasureFiles {
  const { t } = useTranslation('measurement')
  const [warning, setWarning] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const save = useCallback(() => {
    if (!items.length) return
    const blob = new Blob([serializeMeasurements(items, modelNames)], { type: 'application/json' })
    const stamp = new Date().toISOString().slice(0, 16).replace(/\D/g, '')
    void shareOrDownload(blob, `${t('export.filename')}-${stamp}.json`)
  }, [items, modelNames, t])

  const open = async (file: File) => {
    if (!system) return
    let raw = ''
    try { raw = await file.text() } catch { setWarning(t('session.error.not-json')); return }
    const r = parseMeasurements(raw)
    if (!r.ok) { setWarning(t(`session.error.${r.error}`)); return }
    const n = system.restore(r.file.measurements)
    const missing = missingModels(r.file.models, modelNames)
    setWarning(missing.length ? t('session.missing', { models: missing.join(', ') }) : r.skipped ? t('session.skipped', { count: r.skipped }) : null)
    onFlash(t('session.opened', { count: n }))
  }

  return {
    save, warning,
    pick: () => fileRef.current?.click(),
    clearWarning: () => setWarning(null),
    input: <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" aria-label={t('session.openHint')}
      onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void open(f) }} />,
  }
}

/** What the person has to know or answer about saving. Nothing at all when all is well. */
export function SessionNotices({ session, files, count, onFlash, touch }: {
  session: MeasureSessionState
  files: MeasureFiles
  count: number
  onFlash(message: string): void
  touch?: boolean
}) {
  const { t } = useTranslation('measurement')
  const size = touch ? 'text-[12.5px]' : 'text-[11px]'
  return (
    <>
      {files.input}
      {!touch && <SessionOffer session={session} onFlash={onFlash} />}
      {session.unsaved && count > 0 && (
        <div className={['mx-2 my-1.5 rounded-[10px] bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] px-2.5 py-2 flex items-center gap-2 text-[var(--text)]', size].join(' ')} role="alert">
          <span className="flex-1 leading-snug">{t('session.unsaved')}</span>
          <button type="button" onClick={files.save} className={['shrink-0 rounded-[8px] font-semibold text-[var(--accent-contrast)] bg-[var(--accent)]', touch ? 'h-9 px-3' : 'px-2 py-1'].join(' ')}>{t('session.save')}</button>
        </div>
      )}
      {files.warning && (
        <div className={['mx-2 my-1.5 leading-snug text-[var(--warn)] flex items-start gap-1.5', size].join(' ')} role="alert">
          <span className="flex-1">{files.warning}</span>
          <button type="button" onClick={files.clearWarning} aria-label={t('session.dismiss')} className="px-1 text-[var(--text-faint)] hover:text-[var(--text)]">×</button>
        </div>
      )}
    </>
  )
}
