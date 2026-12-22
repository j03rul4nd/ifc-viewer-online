// ─── Add sheet (mobile) ──────────────────────────────────────────────────────
// One "Add" button → an iOS-style sheet with detents listing what can be
// added. Every row works on an empty scene: the files go through the app's
// normal drop routing (addMediaStore → App.routeDroppedFiles), so a photo,
// a video, a scan or a splat opens exactly as if it had been dropped.
//
// iPhone notes: inputs carry accept (mime + extensions, so Photos/Files offer
// the right items) and `capture` for the camera rows; HEIC/MOV are checked up
// front with a plain explanation instead of a silent failure; rows are ≥ 52 px;
// nothing depends on hover; the sheet never covers the left screen edge with a
// drag handler (MobileSheet drags vertically from its grip only), so Safari's
// swipe-back keeps working. Haptics go through lib/haptics, which uses the
// iOS 18 switch tick and otherwise does nothing (no fake vibration).

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MobileSheet } from './MobileSheet'
import { haptic } from '../../lib/haptics'
import { ADD_KINDS, ADD_OPTIONS, CAMERA_OPTIONS, matchSidecar, planAdd, probeMediaSupport, type AddKind, type AddOption } from '../../lib/addmedia/add-kinds'
import { parseDjiSrt, readXmpFromVideo, trackSummary, type TrackPoint } from '../../lib/addmedia/dji-track'
import { addSheetReducer } from '../../lib/addmedia/add-sheet-state'
import { useAddMediaStore } from '../../stores/addMediaStore'
import { useGeoStore } from '../../stores/geoStore'
import { useSceneStore } from '../../stores/sceneStore'
import { subscribeEmail } from '../../lib/subscribe'

const ICONS: Record<AddKind, string> = {
  photo: 'M4 7h3l2-2h6l2 2h3v12H4z M12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7',
  video: 'M3 6h12v12H3z M15 10l6-3v10l-6-3',
  drone: 'M5 5h4M15 5h4M7 5v3M17 5v3M7 8h10v4H7z M10 12l-2 4M14 12l2 4',
  pointcloud: 'M5 15h.01M8 11h.01M11 14h.01M14 9h.01M17 13h.01M9 17h.01M13 18h.01M16 16h.01M19 10h.01M12 6h.01',
  splat: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16 M8 12a4 4 0 0 1 8 0',
  colmap: 'M4 8l4-3 4 3v6l-4 3-4-3z M14 9l3-2 3 2v4l-3 2-3-2z',
  ifc: 'M4 20V9l8-5 8 5v11z M9 20v-6h6v6',
}

function KindIcon({ kind }: { kind: AddKind }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[kind]} />
    </svg>
  )
}

/** The floating Add button (mobile). Sits above the bottom nav and the home indicator. */
export function AddButton({ raised }: { raised: boolean }) {
  const { t } = useTranslation('addmedia')
  const open = useAddMediaStore((s) => s.setSheetOpen)
  return (
    <button
      type="button"
      data-testid="add-button"
      onClick={() => { haptic('light'); open(true) }}
      aria-label={t('addTitle')}
      className="md:hidden fixed z-[45] right-4 flex items-center gap-1.5 rounded-full px-4 min-h-[48px] bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold text-[15px] shadow-lg active:scale-[0.96] transition-transform motion-reduce:transition-none"
      style={{ bottom: `calc(env(safe-area-inset-bottom, 0px) + ${raised ? 84 : 20}px)` }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      {t('add')}
    </button>
  )
}

export default function AddSheet() {
  const { t, i18n } = useTranslation('addmedia')
  const sheetOpen = useAddMediaStore((s) => s.sheetOpen)
  const setSheetOpen = useAddMediaStore((s) => s.setSheetOpen)
  const request = useAddMediaStore((s) => s.request)
  const setTrack = useAddMediaStore((s) => s.setTrack)
  const [state, dispatch] = useReducer(addSheetReducer, { step: 'closed' })
  const inputRef = useRef<HTMLInputElement>(null)
  const [option, setOption] = useState<AddOption>(ADD_OPTIONS.photo)
  const pickKind = useRef<AddKind>('photo')
  const support = useMemo(() => probeMediaSupport(), [])

  useEffect(() => { dispatch({ type: sheetOpen ? 'open' : 'close' }) }, [sheetOpen])
  // Safari 16.4+/Chrome 113+ fire `cancel` when the picker is dismissed.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    const onCancel = (): void => dispatch({ type: 'cancelPick' })
    el.addEventListener('cancel', onCancel)
    return () => el.removeEventListener('cancel', onCancel)
  }, [])
  const heldVideos = useRef<File[]>([])
  const close = useCallback(() => {
    setSheetOpen(false)
    const held = heldVideos.current
    heldVideos.current = []
    if (held.length > 0) request(held)
  }, [setSheetOpen, request])

  const openPicker = (kind: AddKind, opt: AddOption): void => {
    haptic('tick')
    pickKind.current = kind
    setOption(opt)
    dispatch({ type: 'pick', kind })
    // The input's attributes must be in the DOM before click(): iOS reads them on open.
    requestAnimationFrame(() => inputRef.current?.click())
  }

  const handleDrone = async (videos: File[], sidecars: File[]): Promise<void> => {
    const video = videos[0]
    let track: TrackPoint[] | null = null
    const srt = video ? matchSidecar(video.name, sidecars) : sidecars[0] ?? null
    if (srt) { try { track = parseDjiSrt(await srt.text()) } catch { track = null } }
    if ((!track || track.length === 0) && video) {
      const xmp = await readXmpFromVideo(video)
      if (xmp) track = [{ t: 0, ...xmp }]
    }
    if (track && track.length === 0) track = null
    let placed = false
    const name = video?.name ?? srt?.name ?? ''
    if (track) {
      setTrack(name, track)
      // Centre the map on the flight only when nothing else decides where the scene is.
      const geo = useGeoStore.getState()
      if (!geo.placement && useSceneStore.getState().models.length === 0) {
        const s = trackSummary(track)
        if (s) {
          geo.setPlacement({ lat: s.start.lat, lon: s.start.lon, rotationDeg: 0, heightOffsetM: 0, source: 'manual', confidence: 'approximate' })
          placed = true
        }
      }
    }
    // Handed over when the review closes: the video panel opens its own sheet,
    // and two sheets stacked on a phone hide each other's buttons.
    heldVideos.current = [...heldVideos.current, ...videos]
    dispatch({ type: 'drone', video: name, track, placed })
  }

  const onFiles = (list: FileList | null): void => {
    const files = Array.from(list ?? [])
    if (files.length === 0) { dispatch({ type: 'cancelPick' }); return }
    const kind = pickKind.current
    const plan = planAdd(kind, files, support)
    if (plan.route.length > 0) request(plan.route)
    if (plan.droneVideos.length > 0 || plan.sidecars.length > 0 || kind === 'drone') {
      haptic('success')
      void handleDrone(plan.droneVideos, plan.sidecars)
      return
    }
    if (plan.issues.length > 0) { haptic('warning'); dispatch({ type: 'problem', kind, issues: plan.issues }); return }
    haptic('success')
    dispatch({ type: 'added' })
    close()
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        data-testid="add-input"
        accept={option.accept}
        multiple={option.multiple}
        {...(option.capture ? { capture: option.capture } : {})}
        onChange={(e) => { onFiles(e.target.files); e.target.value = '' }}
      />
      <MobileSheet open={sheetOpen} onClose={close} snapPoints={[0.62, 0.92]} label={t('addTitle')}>
        <div className="flex flex-col px-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]" data-testid="add-sheet">
          {(state.step === 'menu' || state.step === 'picking') && (
            <>
              <h2 className="text-[19px] font-semibold text-[var(--text)] mt-1">{t('addTitle')}</h2>
              <p className="text-[13.5px] text-[var(--text-dim)] mt-1 mb-3">{t('addHint')}</p>
              <ul className="flex flex-col rounded-[14px] overflow-hidden border border-[var(--border)] divide-y divide-[var(--border)]">
                {ADD_KINDS.map((kind) => {
                  const camera = CAMERA_OPTIONS[kind]
                  return (
                    <li key={kind} className="flex items-stretch bg-[var(--surface)]">
                      <button
                        type="button"
                        data-testid={`add-kind-${kind}`}
                        onClick={() => openPicker(kind, ADD_OPTIONS[kind])}
                        className="flex-1 flex items-center gap-3 text-left px-3 py-2.5 min-h-[56px] active:bg-[var(--surface-2)] motion-reduce:transition-none"
                      >
                        <span className="shrink-0 w-9 h-9 rounded-[10px] grid place-items-center bg-[var(--surface-2)] text-[var(--accent-text)]"><KindIcon kind={kind} /></span>
                        <span className="flex flex-col min-w-0">
                          <span className="text-[15.5px] font-medium text-[var(--text)]">{t(`kinds.${kind}`)}</span>
                          <span className="text-[12.5px] text-[var(--text-dim)] leading-snug">{t(`hints.${kind}`)}</span>
                        </span>
                      </button>
                      {camera && (
                        <button
                          type="button"
                          data-testid={`add-camera-${kind}`}
                          onClick={() => openPicker(kind, camera)}
                          className="shrink-0 px-3 min-w-[64px] min-h-[44px] text-[13px] font-medium text-[var(--accent-text)] border-l border-[var(--border)] active:bg-[var(--surface-2)]"
                        >
                          {t(`camera.${kind as 'photo' | 'video'}`)}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {state.step === 'problem' && (
            <div className="flex flex-col gap-3 mt-1" role="alert">
              <h2 className="text-[17px] font-semibold text-[var(--text)]">{t('problem.title')}</h2>
              {state.issues.map((p) => (
                <p key={p.file} className="text-[14px] text-[var(--text-dim)] leading-snug">{t(`problem.${p.issue}`, { file: p.file })}</p>
              ))}
              <div className="flex gap-2">
                <button type="button" onClick={() => dispatch({ type: 'back' })} className="flex-1 min-h-[44px] rounded-[12px] border border-[var(--border)] text-[15px]">{t('back')}</button>
                <button type="button" onClick={close} className="flex-1 min-h-[44px] rounded-[12px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[15px] font-medium">{t('drone.done')}</button>
              </div>
            </div>
          )}

          {state.step === 'drone' && (
            <DroneReview
              track={state.track}
              placed={state.placed}
              lang={i18n.language}
              onAddSrt={() => openPicker('drone', { ...ADD_OPTIONS.drone, accept: '.srt,.SRT', multiple: false })}
              onDone={close}
            />
          )}
        </div>
      </MobileSheet>
    </>
  )
}

function DroneReview({ track, placed, lang, onAddSrt, onDone }: {
  track: TrackPoint[] | null; placed: boolean; lang: string; onAddSrt: () => void; onDone: () => void
}) {
  const { t } = useTranslation('addmedia')
  const [wait, setWait] = useState<'idle' | 'open' | 'sending' | 'sent' | 'failed'>('idle')
  const [email, setEmail] = useState('')
  const summary = track ? trackSummary(track) : null
  return (
    <div className="flex flex-col gap-3 mt-1" data-testid="add-drone-review">
      <h2 className="text-[17px] font-semibold text-[var(--text)]">{t('drone.title')}</h2>
      <p className="text-[14px] text-[var(--text-dim)] leading-snug">
        {summary
          ? t(placed ? 'drone.placed' : 'drone.found', { points: track!.length, seconds: Math.round(summary.durationS) })
          : t('drone.noTrack')}
      </p>
      {!summary && (
        <button type="button" onClick={onAddSrt} className="min-h-[44px] rounded-[12px] border border-[var(--border)] text-[15px] text-[var(--accent-text)]">{t('drone.addSrt')}</button>
      )}
      <div className="rounded-[14px] border border-[var(--border)] p-3 flex flex-col gap-2">
        <button
          type="button"
          data-testid="add-drone-to3d"
          onClick={() => setWait((w) => (w === 'idle' ? 'open' : w))}
          className="text-left text-[15px] font-medium text-[var(--text)] min-h-[44px]"
        >
          {t('drone.to3d')}
        </button>
        {wait !== 'idle' && (
          <>
            <p className="text-[13px] text-[var(--text-dim)] leading-snug">{t('drone.to3dBody')}</p>
            {wait === 'sent' ? null : (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!/^\S+@\S+\.\S+$/.test(email)) return
                  setWait('sending')
                  void subscribeEmail(email, 'waitlist:drone-to-3d', lang.slice(0, 2), { surface: 'add-sheet', interest: 'drone-to-3d' })
                    .then(() => setWait('sent'), () => setWait('failed'))
                }}
              >
                <input
                  type="email" inputMode="email" autoComplete="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  // 16 px: below that iOS zooms the page on focus.
                  className="flex-1 min-w-0 min-h-[44px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[16px]"
                  placeholder={t('drone.emailPlaceholder')}
                  aria-label={t('drone.emailPlaceholder')}
                />
                <button type="submit" disabled={wait === 'sending'} className="min-h-[44px] px-4 rounded-[10px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[15px] font-medium disabled:opacity-50">{t('drone.notify')}</button>
              </form>
            )}
            {wait === 'sent' && <p className="text-[13px] text-[var(--accent-text)]">{t('drone.sent')}</p>}
            {wait === 'failed' && <p className="text-[13px] text-[var(--danger)]">{t('drone.failed')}</p>}
          </>
        )}
      </div>
      <button type="button" onClick={onDone} className="min-h-[48px] rounded-[12px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[15.5px] font-semibold">{t('drone.done')}</button>
    </div>
  )
}
