// ─── TourRecorder (Tour Mode — D-24) ───────────────────────────────────────────
// Builds a tour: auto-generation from validation issues (one grouped step per
// rule, worst first) and manual stop recording (current camera via the shared
// getCameraViewpoint primitive — same one BCF viewpoint capture uses).
//
// Environment-aware: mounts INSIDE the viewer container using the same
// floating-panel convention as ScenePanel (absolute top-right, glass surface),
// so it never covers the sidebar/tree chrome. On mobile it becomes a bottom
// sheet raised above the pill nav, dropping drag in favour of ↑/↓ buttons
// (touch drag on a scrollable list isn't worth a dependency — see D-24).
// Each stop row offers a fly-to preview so the presenter can check what the
// audience will see before playing. Lazy-loaded.

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'framer-motion'
import * as Icons from './Icons'
import { ViewportPanel } from './ViewportPanel'
import TemplateSelector from './TemplateSelector'
import { usePresentationStore } from '../stores/presentationStore'
import { useSceneStore } from '../stores/sceneStore'
import { useIsMobile } from '../hooks/useIsMobile'
import { getRuleLabel, type TourStep } from '../types'
import type { ViewerAPI } from '../lib/viewer'
import SavedPresentations from './meeting/SavedPresentations'
import { useMeetingStore, startAutosave } from '../stores/meetingStore'
import { clippingPlanesFromCuts, cutsFromClippingPlanes } from '../lib/bcf-viewpoint'

const MinutesModal = React.lazy(() => import('./meeting/MinutesModal'))

const SEVERITY_COLOR = { error: 'var(--danger)', warning: 'var(--warning)', info: '#3B82F6' } as const

interface TourRecorderProps {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
}

export default function TourRecorder({ viewerApiRef }: TourRecorderProps) {
  const { t, i18n } = useTranslation('tour')
  const { t: tm } = useTranslation('meeting')
  const isMobile = useIsMobile()

  const tour = usePresentationStore((s) => s.tour)
  const addStep = usePresentationStore((s) => s.addStep)
  const removeStep = usePresentationStore((s) => s.removeStep)
  const moveStep = usePresentationStore((s) => s.moveStep)
  const updateCaption = usePresentationStore((s) => s.updateCaption)
  const play = usePresentationStore((s) => s.play)
  const updateStepText = usePresentationStore((s) => s.updateStepText)
  const setTitle = usePresentationStore((s) => s.setTitle)
  const itemCount = useMeetingStore((s) => s.items.length)
  const minutesOpen = useMeetingStore((s) => s.minutesOpen)
  const setMinutesOpen = useMeetingStore((s) => s.setMinutesOpen)
  /** The stop whose narration and notes are open for editing. */
  const [editing, setEditing] = useState<string | null>(null)
  useEffect(() => startAutosave(), [])
  const setRecording = usePresentationStore((s) => s.setRecording)

  const activeModelId = useSceneStore((s) => s.activeModelId)

  const [justAdded, setJustAdded] = useState<string | null>(null)
  const dragId = useRef<string | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  const steps = tour?.steps ?? []

  // ── Manual stop: current camera via the shared BCF/tour primitive ──────────
  const handleAddStop = useCallback(() => {
    const viewer = viewerApiRef.current
    const cam = viewer?.getCameraViewpoint()
    if (!viewer || !cam) return
    const step: TourStep = {
      id: crypto.randomUUID(),
      camera: { position: cam.position, target: cam.target },
      aspect: cam.aspect,
      modelId: activeModelId ?? undefined,
      // The cut on screen is part of what the audience should see here.
      clippingPlanes: clippingPlanesFromCuts(viewer.getSections().getActivePlanes()),
    }
    addStep(step)
    // Brief pulse on the new row so the presenter sees where it landed.
    setJustAdded(step.id)
    window.setTimeout(() => setJustAdded((v) => (v === step.id ? null : v)), 900)
  }, [viewerApiRef, addStep, activeModelId])

  // ── Fly-to preview: check what the audience will see, without playing ──────
  const handlePreview = useCallback((step: TourStep) => {
    const viewer = viewerApiRef.current
    viewer?.setCameraLookAt(step.camera.position, step.camera.target)
    if (step.clippingPlanes) viewer?.getSections().applyPlanes(cutsFromClippingPlanes(step.clippingPlanes))
  }, [viewerApiRef])

  const stepTitle = useCallback((step: TourStep, index: number): string => {
    if (step.caption) return step.caption
    if (step.issueRuleId) return getRuleLabel(step.issueRuleId, i18n.language)
    return t('recorder.stop', { n: index + 1 })
  }, [i18n.language, t])

  const iconBtn = 'w-6 h-6 max-md:w-10 max-md:h-10 max-md:rounded-[10px] max-md:bg-[color-mix(in_srgb,var(--text-primary)_5%,transparent)] flex items-center justify-center rounded-md text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-90 disabled:opacity-25 disabled:cursor-not-allowed transition-all duration-150'

  return (
    // A ViewportPanel like every other tool, rather than a panel that placed
    // itself. It used to hard-code `bottom-[76px]` for the mobile nav — a copy
    // of a number that has its own token — and `max-h-[55%]` of a container it
    // was not measured against, which is why it sat tight under the nav with the
    // cache badge across its primary button. Being in the system also brings
    // one-at-a-time, Escape, and the sheet with detents on mobile, none of which
    // it had. See docs/MOBILE_TOOLS.md.
    <ViewportPanel
      id="tour"
      open
      onClose={() => setRecording(false)}
      label={t('recorder.title')}
      mobile="sheet"
      // Phone: recording a tour IS framing the camera, so the sheet must get
      // out of the way. It has a peek detent showing the header and the two
      // actions, and drops to it after every stop so the next one is framed
      // in full view.
      peek
      collapseKey={steps.length > 0 ? steps.length : null}
      widthPx={302}
      anchor="top"
    >
      <div className="flex flex-col min-h-0 max-h-full overflow-hidden">

        {/* ── Header ── */}
        <div className="order-0 flex items-center gap-2 px-3 h-9 max-md:h-12 max-md:pr-1.5 border-b border-[var(--border)] shrink-0">
          <span className="text-[12px] max-md:text-[14px] font-semibold text-[var(--text)]">{t('recorder.title')}</span>
          {steps.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[var(--surface-2)] text-[9px] font-mono text-[var(--text-dim)] leading-none tabular-nums">
              {steps.length}
            </span>
          )}
          <div className="flex-1" />
          <button onClick={() => setRecording(false)} title={t('recorder.close')} className={iconBtn}>
            <Icons.X size={13} />
          </button>
        </div>

        {/* ── Goal-driven templates (D-26): what is this presentation for? ── */}
        <div className="order-2 shrink-0">
          {steps.length > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-2 border-b border-[var(--border)]">
              <input
                value={tour?.title ?? ''} onChange={(e) => setTitle(e.target.value)} maxLength={200}
                placeholder={tm('editor.title')} aria-label={tm('editor.title')}
                className="flex-1 min-w-0 h-8 max-md:h-11 px-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[12px] max-md:text-[16px] text-[var(--text)] placeholder-[var(--text-faint)] outline-none focus:border-[var(--accent)]"
              />
              {itemCount > 0 && (
                <button onClick={() => setMinutesOpen(true)} className="h-8 max-md:h-11 px-2.5 shrink-0 rounded-lg border border-[var(--border-strong)] text-[12px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]">
                  {tm('tools.minutes', { count: itemCount })}
                </button>
              )}
            </div>
          )}
          <SavedPresentations />
          <TemplateSelector viewerApiRef={viewerApiRef} />
        </div>

        {/* ── Stops list ── */}
        <div className="order-3 flex-1 overflow-y-auto px-1.5 py-1.5 min-h-[56px]" onDragLeave={() => setDragOverIndex(null)}>
          {steps.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-4 text-center">
              <Icons.Replay size={20} className="text-[var(--text-faint)] opacity-50" />
              <p className="text-[11px] text-[var(--text-faint)] leading-relaxed">{t('recorder.empty')}</p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {steps.map((step, i) => (
                <motion.div
                  key={step.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12, transition: { duration: 0.12 } }}
                  transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  draggable={!isMobile && editing !== step.id}
                  onDragStart={() => { dragId.current = step.id }}
                  onDragEnd={() => { dragId.current = null; setDragOverIndex(null) }}
                  onDragOver={(e) => { e.preventDefault(); if (dragId.current && dragId.current !== step.id) setDragOverIndex(i) }}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (dragId.current && dragId.current !== step.id) moveStep(dragId.current, i)
                    dragId.current = null
                    setDragOverIndex(null)
                  }}
                  className={`group relative flex flex-wrap items-center gap-1 px-1.5 py-1 max-md:py-1.5 max-md:gap-1.5 rounded-lg transition-colors duration-150 hover:bg-[var(--surface-2)] ${justAdded === step.id ? 'bg-[var(--surface-2)] ring-1 ring-[var(--accent)]' : ''}`}
                >
                  {/* Drop indicator line */}
                  {dragOverIndex === i && (
                    <span className="absolute -top-[2px] left-1 right-1 h-[2px] rounded-full bg-[var(--accent)]" />
                  )}

                  {!isMobile && (
                    <span className="cursor-grab active:cursor-grabbing text-[var(--text-faint)] opacity-0 group-hover:opacity-60 transition-opacity select-none text-[10px] leading-none" aria-hidden>
                      ⠿
                    </span>
                  )}
                  <span
                    className="w-[18px] h-[18px] max-md:w-7 max-md:h-7 max-md:text-[12px] flex items-center justify-center rounded-full text-[9px] font-mono tabular-nums shrink-0"
                    style={{
                      background: step.issueSeverity ? `color-mix(in srgb, ${SEVERITY_COLOR[step.issueSeverity]} 18%, transparent)` : 'var(--surface-2)',
                      color: step.issueSeverity ? SEVERITY_COLOR[step.issueSeverity] : 'var(--text-dim)',
                    }}
                  >
                    {i + 1}
                  </span>
                  <input
                    value={step.caption ?? ''}
                    placeholder={stepTitle(step, i)}
                    onChange={(e) => updateCaption(step.id, e.target.value)}
                    className="flex-1 min-w-0 bg-transparent text-[11px] max-md:text-[16px] max-md:h-10 text-[var(--text)] placeholder-[var(--text-dim)] outline-none border-b border-transparent focus:border-[var(--border-strong)] transition-colors"
                  />

                  {/* Row actions — appear on hover (always visible on touch) */}
                  <div className={`flex items-center shrink-0 ${isMobile ? 'gap-1' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity'}`}>
                    <button
                      onClick={() => setEditing((v) => (v === step.id ? null : step.id))} aria-expanded={editing === step.id}
                      title={tm('editor.text')} aria-label={tm('editor.text')}
                      className={`${iconBtn} ${step.notes || step.body ? '!text-[var(--accent-2)]' : ''}`}
                    >
                      <Icons.Comment size={12} />
                    </button>
                    <button onClick={() => handlePreview(step)} title={t('recorder.preview')} className={iconBtn}>
                      <Icons.Eye size={12} />
                    </button>
                    <button onClick={() => moveStep(step.id, i - 1)} disabled={i === 0} title={t('recorder.moveUp')} className={iconBtn}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 15l6-6 6 6" /></svg>
                    </button>
                    <button onClick={() => moveStep(step.id, i + 1)} disabled={i === steps.length - 1} title={t('recorder.moveDown')} className={iconBtn}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                    </button>
                    <button onClick={() => removeStep(step.id)} title={t('recorder.delete')} className={`${iconBtn} hover:!text-[var(--danger)]`}>
                      <Icons.X size={11} />
                    </button>
                  </div>
                  {editing === step.id && (
                    <div className="basis-full flex flex-col gap-2 px-1 pt-1 pb-2">
                      {(['body', 'notes'] as const).map((k) => (
                        <label key={k} className="flex flex-col gap-1 text-[11px] text-[var(--text-dim)]">
                          {tm(`editor.${k}`)}
                          <textarea
                            value={step[k] ?? ''} rows={3} maxLength={4000} placeholder={tm(`editor.${k}Hint`)}
                            onChange={(e) => updateStepText(step.id, { [k]: e.target.value })}
                            className="w-full resize-y p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-[12px] max-md:text-[16px] leading-relaxed text-[var(--text)] placeholder-[var(--text-faint)] outline-none focus:border-[var(--accent)]"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* ── Footer actions ── */}
        {/* Footer on desktop; on a phone, right under the header — the only
            part the peek detent shows, and where the thumb already is. */}
        <div className="order-4 max-md:order-1 flex items-center gap-1.5 px-3 py-2 border-t max-md:border-t-0 max-md:border-b border-[var(--border)] shrink-0">
          <button
            onClick={handleAddStop}
            className="flex-1 h-[32px] max-md:h-12 max-md:text-[14px] max-md:rounded-[12px] rounded-lg bg-[var(--surface-2)] border border-[var(--border-strong)] text-[12px] font-medium text-[var(--text)] hover:brightness-110 active:scale-[0.99] transition-all whitespace-nowrap"
          >
            + {t('recorder.addStop')}
          </button>
          <button
            onClick={() => play(0)}
            disabled={steps.length === 0}
            className="flex-1 h-[32px] max-md:h-12 max-md:text-[14px] max-md:rounded-[12px] flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] text-[12px] font-medium text-[var(--accent-contrast)] hover:brightness-110 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>
            {t('recorder.play')}
          </button>
        </div>
      </div>
      {minutesOpen && <React.Suspense fallback={null}><MinutesModal /></React.Suspense>}
    </ViewportPanel>
  )
}
