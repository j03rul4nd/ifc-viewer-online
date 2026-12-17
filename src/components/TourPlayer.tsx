// ─── TourPlayer (Tour Mode — D-24) ─────────────────────────────────────────────
// Presentation bar for the guided validation walkthrough. Deliberately
// "show-only": no technical panels, no editing — the presenter steps through
// issues while the camera flies to each one (native camera-controls easing)
// and non-technical viewers read the D-22 remediation text.
//
// Environment-aware by design: mounts INSIDE the viewer container (absolute,
// not fixed) so it never overlaps the tree/sidebar chrome, collapses the
// docked validation panel while presenting (and restores it on exit), and the
// mobile bottom nav yields while a tour is playing (gated in App.tsx).
// Lazy-loaded; works in normal mode and embed kiosk alike.

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'framer-motion'
import * as Icons from './Icons'
import { CaptureToolbar } from './CaptureToolbar'
import { usePresentationStore } from '../stores/presentationStore'
import { useValidationStore } from '../stores/validationStore'
import { useCaptureStore } from '../stores/captureStore'
import { useUIStore } from '../stores/uiStore'
import { useSolarAnalysisStore } from '../stores/solarAnalysisStore'
import { toast } from '../stores/toastStore'
import { appBus } from '../lib/event-bus'
import { buildTourShareUrl } from '../lib/share/tourShareLink'
import { parseAppUrlParams } from '../lib/url-params'
import { replayController } from '../lib/capture/replay-controller'
import { PRESENTATION_TEMPLATES } from '../lib/templates/presentationTemplates'
import { tourVideoRecipe, type OutputFormat } from '../lib/director/recipe'
import { useClipStudioStore } from '../stores/clipStudioStore'
import { computeTrimToLastSeconds } from '../lib/capture/replay-buffer-core'
import { exportGif, readClipDuration } from '../lib/capture/gif-export'
import { createTimeline } from '../lib/capture/timeline'
import { downloadBlob } from '../lib/diffStore'
import { createLogger } from '../lib/logger'
import { getRuleLabel, type ValidationIssue, type TourStep } from '../types'
import { SOLAR_METRICS, type SolarMetric } from '../lib/solar-analysis/results'
import { fitStopToScreen } from '../lib/tour/fit-stop'
import { getRuleRemediation, AUTHORING_TOOLS, type AuthoringTool } from '../i18n/rule-remediation'
import type { ViewerAPI } from '../lib/viewer'
import { useMeetingStore, startAutosave } from '../stores/meetingStore'
import { planesForStop } from '../lib/meeting/meeting'
import { commandFor } from '../lib/meeting/keys'
import { clippingPlanesFromCuts, cutsFromClippingPlanes } from '../lib/bcf-viewpoint'
import { trackFeatureUsed } from '../lib/analytics'
import MeetingItemForm, { type ItemDraft } from './meeting/MeetingItemForm'
import { BlankScreen, PointerDot } from './meeting/StageOverlays'

const PresenterWindow = React.lazy(() => import('./meeting/PresenterWindow'))
const MinutesModal = React.lazy(() => import('./meeting/MinutesModal'))

const log = createLogger('TourPlayer')

const TOOL_LABELS: Record<AuthoringTool, string> = {
  revit: 'Revit', archicad: 'ArchiCAD', tekla: 'Tekla', allplan: 'Allplan', civil3d: 'Civil 3D',
}
const LS_TOOL = 'ifc-tour-tool:v1'

function readTool(): AuthoringTool {
  try {
    const raw = localStorage.getItem(LS_TOOL)
    return (AUTHORING_TOOLS as readonly string[]).includes(raw ?? '') ? raw as AuthoringTool : 'revit'
  } catch {
    return 'revit'
  }
}

/** Minimal synthetic issues so a tour step can reuse the validation overlay
 *  channel without depending on the live validation result being present. */
function stepHighlightIssues(step: TourStep): ValidationIssue[] {
  return (step.highlightedExpressIds ?? []).map((expressId) => ({
    id: `tour-${step.id}-${expressId}`,
    ruleId: step.issueRuleId ?? 'TOUR_STEP',
    severity: step.issueSeverity ?? 'info',
    expressId,
    globalId: null,
    ifcClass: '',
    elementName: '',
    message: step.caption ?? '',
    path: [],
    autoFixable: false,
    modelId: step.modelId,
  }))
}

const SEVERITY_COLOR = { error: 'var(--danger)', warning: '#E9A23B', info: '#3B82F6' } as const

/** Accent for manual (camera-only) stops; severity colour for issue steps. */
function stepColor(step: TourStep): string {
  return step.issueSeverity ? SEVERITY_COLOR[step.issueSeverity] : 'var(--accent)'
}

/** Output formats offered for "turn into a video", with a tiny shape glyph. */
const VIDEO_FORMATS: readonly { id: Exclude<OutputFormat, 'tiktok'>; ratio: string; w: number; h: number }[] = [
  { id: 'wide', ratio: '16:9', w: 16, h: 9 },
  { id: 'linkedin', ratio: '4:5', w: 10, h: 12.5 },
  { id: 'square', ratio: '1:1', w: 12, h: 12 },
  { id: 'reel', ratio: '9:16', w: 9, h: 16 },
]

/** How long each stop is shown when the tour plays itself. */
const AUTOPLAY_STEP_MS = 6000

/** Above this many steps the dot rail becomes a slim progress bar. */
const MAX_DOTS = 14

interface TourPlayerProps {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  /**
   * True when the main toolbar chrome is hidden (embed kiosk) — this bar then
   * owns the replay buffer instead of the Toolbar's CaptureToolbar instance.
   */
  ownsCaptureReplay?: boolean
  /**
   * Public URLs of the loaded models (?model= deep link). Empty for models
   * loaded from disk — the share link is then honestly unavailable (D-26).
   */
  shareModelUrls?: string[]
  /**
   * The person playing this is presenting it: notes, presenter window, pointer
   * and minutes. Off in embeds and shared links, where the player is the audience.
   */
  presenting?: boolean
}

export default function TourPlayer({ viewerApiRef, ownsCaptureReplay = false, shareModelUrls = [], presenting = false }: TourPlayerProps) {
  const { t, i18n } = useTranslation('tour')
  const { t: tm } = useTranslation('meeting')

  const tour = usePresentationStore((s) => s.tour)
  const stepIndex = usePresentationStore((s) => s.stepIndex)
  const isolateActive = usePresentationStore((s) => s.isolateActive)
  const setStepIndex = usePresentationStore((s) => s.setStepIndex)
  const setIsolateActive = usePresentationStore((s) => s.setIsolateActive)
  const exitPlayback = usePresentationStore((s) => s.exitPlayback)
  const templateId = usePresentationStore((s) => s.templateId)
  const clientMode = useUIStore((s) => s.clientMode)
  const watermark = useCaptureStore((s) => s.watermark)
  const aspectPreset = useCaptureStore((s) => s.aspectPreset)
  const exporting = useCaptureStore((s) => s.exporting)
  const exportProgress = useCaptureStore((s) => s.exportProgress)

  const [tool, setTool] = useState<AuthoringTool>(readTool)
  const selectTool = useCallback((v: AuthoringTool) => {
    setTool(v)
    try { localStorage.setItem(LS_TOOL, v) } catch { /* quota */ }
  }, [])

  // "How to fix" starts open on desktop (audience reads along) and collapsed
  // on mobile/tablet, where the model needs the room to breathe.
  const [fixOpen, setFixOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768)

  const total = tour?.steps.length ?? 0
  const step = tour?.steps[stepIndex] ?? null

  // A stop's narration shows three lines; a tap opens the rest (a scrolling
  // box, like the remediation) — a `title` tooltip never shows on a phone.
  // The element by state, not a ref: each stop's text mounts anew after the
  // previous one's exit animation, and the measure must follow it.
  const [bodyEl, setBodyEl] = useState<HTMLParagraphElement | null>(null)
  const [bodyOpen, setBodyOpen] = useState(false)
  const [bodyClamped, setBodyClamped] = useState(false)
  const stepBody = step?.body
  useEffect(() => { setBodyOpen(false) }, [step?.id])
  useLayoutEffect(() => {
    if (!bodyEl || bodyOpen) return
    const measure = (): void => setBodyClamped(bodyEl.scrollHeight > bodyEl.clientHeight + 1)
    measure()
    // The bar's width follows the window: a rotated phone may need no clamp.
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(bodyEl)
    return () => ro.disconnect()
  }, [bodyEl, stepBody, bodyOpen])
  const bodyToggles = bodyClamped || bodyOpen

  // ── Give the stage to the tour: collapse the docked validation panel and
  //    the solar analysis panel while presenting (on a phone the analysis is
  //    a bottom sheet over this bar); put them back exactly as they were on
  //    exit. The analysis heatmap stays on the model either way. ───────────
  useEffect(() => {
    const ui = useUIStore.getState()
    const wasOpen = ui.validationPanelOpen
    ui.setValidationPanelOpen(false)
    const sa = useSolarAnalysisStore.getState()
    const analysisWasOpen = sa.panelOpen
    sa.setPanelOpen(false)
    return () => {
      useUIStore.getState().setValidationPanelOpen(wasOpen)
      if (analysisWasOpen) useSolarAnalysisStore.getState().setPanelOpen(true)
    }
  }, [])

  // ── Lifecycle events (D-13) ────────────────────────────────────────────────
  useEffect(() => {
    if (!tour) return
    appBus.emit('tour:started', { tourId: tour.id, createdFrom: tour.createdFrom, steps: tour.steps.length })
  // Intentionally once per mounted playback session.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!tour) return
    appBus.emit('tour:step-changed', { tourId: tour.id, index: stepIndex, total })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex])

  // ── Apply the step to the viewer: camera + highlight overlay ──────────────
  // On a phone the stop is re-framed for the screen (fit-stop): backed off a
  // little and lifted clear of this bar, which covers the bottom of the view.
  const barRef = useRef<HTMLDivElement | null>(null)
  const flyToStop = useRef<() => void>(() => {})
  useEffect(() => {
    const viewer = viewerApiRef.current
    if (!viewer || !step) return
    flyToStop.current = () => flyTo(viewer, step)
    flyTo(viewer, step)
    const issues = stepHighlightIssues(step)
    if (issues.length > 0) viewer.setValidationHighlights(issues, true)
    else viewer.setValidationHighlights([], false)
  }, [viewerApiRef, step]) // eslint-disable-line react-hooks/exhaustive-deps

  // The solar analysis pauses the viewer while its GPU passes run, and a
  // camera flight under way when it started (a stop shown, then "Load the
  // climate and run" pressed at once) stays frozen half-way. A run that ends
  // on this stop finishes the flight.
  useEffect(() => useSolarAnalysisStore.subscribe((sa, prev) => {
    if (prev.status === 'running' && sa.status === 'done') flyToStop.current()
  }), [])

  function flyTo(viewer: ViewerAPI, step: TourStep): void {
    const bar = barRef.current?.getBoundingClientRect()
    const stage = barRef.current?.parentElement?.offsetParent?.getBoundingClientRect()
    const cam = stage && bar
      ? fitStopToScreen({
        position: step.camera.position, target: step.camera.target,
        fovDeg: viewer.getCameraViewpoint()?.fovDeg ?? 60,
        viewW: stage.width, viewH: stage.height,
        coverBottomPx: Math.max(0, stage.bottom - bar.top),
        authoredAspect: step.aspect,
      })
      : step.camera
    viewer.setCameraLookAt(cam.position, cam.target)
  }

  // ── A stop that names an analysis metric switches the heatmap to it ────────
  // Only the metric: the analysis panel's own effect recolours what already
  // ran (cheap), and nothing recomputes. A stop without one leaves the metric
  // where the previous stop put it, like a keyframe.
  const stepId = step?.id
  const stepMetric = step?.analysisMetric
  useEffect(() => {
    if (!stepMetric || !(SOLAR_METRICS as readonly string[]).includes(stepMetric)) return
    const sa = useSolarAnalysisStore.getState()
    if (sa.metric !== stepMetric) sa.setMetric(stepMetric as SolarMetric)
  }, [stepId, stepMetric])

  // ── Isolate toggle (re-applied per step while active) ──────────────────────
  useEffect(() => {
    const viewer = viewerApiRef.current
    if (!viewer) return
    const targets = (step?.highlightedExpressIds ?? []).map((expressId) => ({ expressId, modelId: step?.modelId }))
    if (isolateActive && targets.length > 0) viewer.isolateElements(targets, true)
    else viewer.isolateElements([], false)
  }, [viewerApiRef, step, isolateActive])

  // ── Restore viewer state when leaving the tour ─────────────────────────────
  useEffect(() => {
    const viewer = viewerApiRef.current
    return () => {
      if (!viewer) return
      viewer.isolateElements([], false)
      // Hand the shared overlay channel back to the validation panel's state.
      const { validationMode, result } = useValidationStore.getState()
      if (validationMode && result) viewer.setValidationHighlights(result.issues, true)
      else viewer.setValidationHighlights([], false)
    }
  }, [viewerApiRef])

  // ── Section cuts: a stop shows the cut it was recorded with ───────────────
  const entryCuts = useRef<ReturnType<ReturnType<ViewerAPI['getSections']>['getActivePlanes']> | null>(null)
  useEffect(() => {
    const viewer = viewerApiRef.current
    const planes = tour && step ? planesForStop(tour, step) : undefined
    if (!viewer || !planes) return
    const sections = viewer.getSections()
    // What the user had on screen comes back when the presentation ends.
    entryCuts.current ??= sections.getActivePlanes()
    sections.applyPlanes(cutsFromClippingPlanes(planes))
  // Per stop: editing notes or captions must not touch the cuts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerApiRef, step?.id])
  useEffect(() => {
    const viewer = viewerApiRef.current
    return () => { if (viewer && entryCuts.current) viewer.getSections().applyPlanes(entryCuts.current) }
  }, [viewerApiRef])

  // ── Meeting: what the room decides, and the presenter's tools ─────────────
  const items = useMeetingStore((s) => s.items)
  const pointer = useMeetingStore((s) => s.pointer)
  const blank = useMeetingStore((s) => s.blank)
  const presenterOpen = useMeetingStore((s) => s.presenterOpen)
  const minutesOpen = useMeetingStore((s) => s.minutesOpen)
  const { start, addItem, setPointer, setBlank, setPresenterOpen, setMinutesOpen } = useMeetingStore.getState()
  const [noteOpen, setNoteOpen] = useState(false)
  const owners = useMemo(() => [...new Set(items.map((i) => i.owner).filter((o): o is string => !!o))], [items])

  useEffect(() => {
    if (!presenting) return
    start()
    const stop = startAutosave()
    return () => { stop(); setPointer(false); setBlank(false); setPresenterOpen(false); setMinutesOpen(false) }
  }, [presenting, start, setPointer, setBlank, setPresenterOpen, setMinutesOpen])

  const titleOf = useCallback((s: TourStep, i: number): string => s.caption
    || (s.issueRuleId ? getRuleLabel(s.issueRuleId, i18n.language) : t('recorder.stop', { n: i + 1 })), [i18n.language, t])

  const saveItem = useCallback((draft: ItemDraft) => {
    const viewer = viewerApiRef.current
    const cam = viewer?.getCameraViewpoint()
    addItem({
      ...draft,
      stepId: step?.id,
      stepTitle: step ? titleOf(step, stepIndex) : undefined,
      topicGuid: step?.topicGuid,
      ...(viewer && cam ? {
        viewpoint: {
          guid: crypto.randomUUID(), snapshotBase64: viewer.takeSnapshot() || undefined,
          cameraPosition: cam.position, cameraDirection: cam.direction, ...(cam.up ? { cameraUp: cam.up } : {}),
          fieldOfView: cam.fovDeg, aspectRatio: cam.aspect,
          clippingPlanes: clippingPlanesFromCuts(viewer.getSections().getActivePlanes()),
        },
      } : {}),
    })
    trackFeatureUsed({ feature: 'meeting_item' })
    toast(tm('item.saved'), 'success', { duration: 1500 })
  }, [viewerApiRef, addItem, step, stepIndex, titleOf, tm])

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.().catch((e: unknown) => log.warn('fullscreen refused:', e))
  }, [])

  const closePresenter = useCallback((blocked: boolean) => {
    setPresenterOpen(false)
    if (blocked) toast(tm('presenter.blocked'), 'warning', { duration: 6000 })
  }, [setPresenterOpen, tm])

  const finish = useCallback(() => {
    if (tour) appBus.emit('tour:completed', { tourId: tour.id })
    // The meeting wrote something down: show it before leaving.
    if (presenting && useMeetingStore.getState().items.length > 0) { setMinutesOpen(true); return }
    exitPlayback()
  }, [tour, exitPlayback, presenting, setMinutesOpen])

  const next = useCallback(() => {
    if (stepIndex >= total - 1) finish()
    else setStepIndex(stepIndex + 1)
  }, [stepIndex, total, finish, setStepIndex])

  const prev = useCallback(() => {
    if (stepIndex > 0) setStepIndex(stepIndex - 1)
  }, [stepIndex, setStepIndex])

  // ── Share link (D-26 — extends the D-21 mechanism, #tour= hash fragment) ────
  const handleCopyLink = useCallback(async () => {
    if (!tour) return
    // The solar analysis this walkthrough plays over travels with it: without
    // the link's `?analysis=` the receiver runs nothing and every stop's
    // metric recolours nothing; without its `?site=` it studies elsewhere.
    const live = parseAppUrlParams()
    const r = buildTourShareUrl(tour, { modelUrls: shareModelUrls, clientMode, templateId, analysis: live.analysis, site: live.site })
    if (!r.ok) {
      // Honest limit: a disk-loaded model cannot travel in a link (D-26).
      toast(r.reason === 'no-model-url' ? t('share.noModelUrl') : t('share.tooLong'), 'warning', { duration: 6000 })
      return
    }
    try {
      await navigator.clipboard.writeText(r.url)
      toast(t('share.copied'), 'success')
    } catch (e) {
      log.warn('clipboard write failed:', e)
      toast(t('share.copyFailed'), 'error')
    }
  }, [tour, shareModelUrls, clientMode, templateId, t])

  // ── One-click social export: replay capture + GIF with the template's
  //    defaults (aspect/watermark/duration) — zero reconfiguration (D-26) ─────
  const handleSocialExport = useCallback(async () => {
    if (exporting) return
    const capture = replayController.capture
    if (!capture) { toast(t('share.noBuffer'), 'warning'); return }
    const tpl = templateId && templateId in PRESENTATION_TEMPLATES
      ? PRESENTATION_TEMPLATES[templateId as keyof typeof PRESENTATION_TEMPLATES]
      : undefined
    const seconds = tpl?.gifSeconds ?? 8
    const store = useCaptureStore.getState()
    store.startExport()
    try {
      const blob = await capture(seconds)
      const duration = (await readClipDuration(blob)) || seconds
      const result = await exportGif(blob, {
        fps: 10,
        targetHeight: 480,
        // One-click export: the template's framing, no text and no transitions.
        timeline: createTimeline(computeTrimToLastSeconds(duration, seconds)),
        watermark,
        aspect: aspectPreset,
        fit: store.fit,
        padStyle: store.padStyle,
        onProgress: store.setExportProgress,
      })
      if (result.ok) {
        const stamp = new Date().toISOString().slice(0, 10)
        await downloadBlob(result.value, `ifc-tour-${stamp}.gif`)
        appBus.emit('capture:exported', { format: 'gif', target: 'download' })
        toast(t('share.exported'), 'success')
      } else {
        toast(result.error.message, 'error')
      }
    } catch (e) {
      log.error('social export failed:', e)
      toast(e instanceof Error ? e.message : String(e), 'error')
    } finally {
      store.finishExport()
    }
  }, [exporting, templateId, watermark, aspectPreset, t])

  // ── Tour → video: the stops rendered as a presentation clip in Clip Studio,
  //    at the output size, flying between stops — not a screen recording. ─────
  const [videoMenu, setVideoMenu] = useState(false)
  const handleVideo = useCallback((format: OutputFormat) => {
    if (!tour) return
    setVideoMenu(false)
    const recipe = tourVideoRecipe(templateId, tour.steps.length, format)
    exitPlayback()
    useClipStudioStore.getState().requestGenerate({ ...recipe, captions: { ...recipe.captions, title: tour.title } })
  }, [tour, templateId, exitPlayback])

  // ── Auto-advance: the tour plays itself (meeting screen, kiosk, booth).
  //    Stops at the last step instead of leaving the tour. ──────────────────
  const [autoplay, setAutoplay] = useState(false)
  useEffect(() => {
    if (!autoplay) return
    if (stepIndex >= total - 1) { setAutoplay(false); return }
    const id = window.setTimeout(() => setStepIndex(stepIndex + 1), AUTOPLAY_STEP_MS)
    return () => window.clearTimeout(id)
  }, [autoplay, stepIndex, total, setStepIndex])

  // ── Keyboard and wireless presenters (lib/meeting/keys) ───────────────────
  const onKey = useCallback((e: KeyboardEvent): void => {
    const command = commandFor(e, presenting)
    // An open dialog (the minutes) owns the keyboard.
    if (!command || e.defaultPrevented || minutesOpen) return
    e.preventDefault()
    // Any key brings the picture back, as in slides; it does nothing else.
    if (blank) { setBlank(false); return }
    switch (command) {
      case 'next': next(); break
      case 'advance': if (stepIndex < total - 1) setStepIndex(stepIndex + 1); break
      case 'prev': prev(); break
      case 'first': setStepIndex(0); break
      case 'last': setStepIndex(total - 1); break
      case 'recenter': flyToStop.current(); break
      case 'blank': setBlank(true); break
      case 'pointer': setPointer(!pointer); break
      case 'fullscreen': toggleFullscreen(); break
      case 'note': setNoteOpen((v) => !v); break
      case 'presenter': setPresenterOpen(!presenterOpen); break
      case 'escape':
        if (videoMenu) setVideoMenu(false)
        else if (noteOpen) setNoteOpen(false)
        else if (pointer) setPointer(false)
        else exitPlayback()
        break
    }
  }, [presenting, minutesOpen, blank, next, prev, stepIndex, total, setStepIndex, pointer, presenterOpen, noteOpen, videoMenu, exitPlayback, toggleFullscreen, setBlank, setPointer, setPresenterOpen])
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onKey])

  if (!tour || !step) return null

  const remediation = step.issueRuleId ? getRuleRemediation(step.issueRuleId, i18n.language) : undefined
  const title = step.caption
    || (step.issueRuleId ? getRuleLabel(step.issueRuleId, i18n.language) : t('recorder.stop', { n: stepIndex + 1 }))
  const fixText = remediation ? (remediation.tools[tool] ?? remediation.summary) : null
  const canIsolate = (step.highlightedExpressIds?.length ?? 0) > 0
  const accent = stepColor(step)

  const navBtn = 'w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150'

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, x: '-50%' }}
      animate={{ opacity: 1, y: 0, x: '-50%' }}
      exit={{ opacity: 0, y: 28, x: '-50%' }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className="absolute bottom-2 md:bottom-3 left-1/2 z-[30] w-[calc(100%-12px)] md:w-[calc(100%-32px)] max-w-[720px] pointer-events-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div ref={barRef} className="pointer-events-auto bg-[color-mix(in_srgb,var(--bg-surface)_94%,transparent)] backdrop-blur-[18px] border border-[var(--border-strong)] rounded-2xl shadow-[var(--shadow)] overflow-hidden">

        {/* ── Step content — crossfades between steps ── */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="px-4 pt-3 pb-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: accent }} />
              <span className="text-[13px] font-semibold text-[var(--text)] truncate">{title}</span>
              {typeof step.issueCount === 'number' && step.issueCount > 0 && (
                <span className="text-[11px] text-[var(--text-faint)] whitespace-nowrap shrink-0">
                  · {t('player.affected', { count: step.issueCount })}
                </span>
              )}
              <div className="flex-1" />
              {fixText && (
                <button
                  onClick={() => setFixOpen((v) => !v)}
                  className="flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
                  aria-expanded={fixOpen}
                >
                  {t('player.howToFix')}
                  <motion.svg
                    animate={{ rotate: fixOpen ? 180 : 0 }} transition={{ duration: 0.18 }}
                    width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </motion.svg>
                </button>
              )}
            </div>

            {/* The stop's narration (a shared link's `b`): three lines, so the
                bar never climbs over the model on a phone; a tap (or Enter)
                opens the rest in a small scrolling box and closes it again. */}
            {step.body && (
              <p
                ref={setBodyEl}
                role={bodyToggles ? 'button' : undefined}
                tabIndex={bodyToggles ? 0 : undefined}
                aria-expanded={bodyToggles ? bodyOpen : undefined}
                onClick={bodyToggles ? () => setBodyOpen((v) => !v) : undefined}
                onKeyDown={bodyToggles ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBodyOpen((v) => !v) } } : undefined}
                className={`mt-1 pl-4 text-[12px] leading-[1.45] text-[var(--text-dim)] break-words ${bodyOpen ? 'max-h-[96px] md:max-h-[120px] overflow-y-auto pr-1' : 'line-clamp-3'} ${bodyToggles ? 'cursor-pointer' : ''}`}
                title={bodyClamped && !bodyOpen ? step.body : undefined}
              >
                {step.body}
              </p>
            )}

            {/* Collapsible remediation — the model gets room to breathe when closed */}
            <AnimatePresence initial={false}>
              {fixText && fixOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="pt-1.5">
                    <div className="flex items-center gap-1 flex-wrap">
                      {AUTHORING_TOOLS.map((tl) => (
                        <button
                          key={tl}
                          onClick={() => selectTool(tl)}
                          className={`px-2 py-1 md:py-0.5 rounded-md text-[10px] font-medium transition-all duration-150 ${
                            tl === tool
                              ? 'bg-[var(--accent)] text-white shadow-sm'
                              : 'text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
                          }`}
                        >
                          {TOOL_LABELS[tl]}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-dim)] max-h-[64px] md:max-h-[84px] overflow-y-auto pr-1">
                      {fixText}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>

        {/* ── Step rail: severity-coloured dots (clickable) or slim progress ── */}
        <div className="px-4 pb-1.5">
          {total <= MAX_DOTS ? (
            <div className="flex items-center justify-center gap-[7px]" role="tablist" aria-label={t('player.stepOf', { current: stepIndex + 1, total })}>
              {tour.steps.map((s, i) => (
                <button
                  key={s.id}
                  role="tab"
                  aria-selected={i === stepIndex}
                  onClick={() => setStepIndex(i)}
                  title={s.caption || (s.issueRuleId ? getRuleLabel(s.issueRuleId, i18n.language) : t('player.goToStep', { n: i + 1 }))}
                  className="rounded-full transition-all duration-250 ease-out hover:scale-125"
                  style={{
                    width: i === stepIndex ? 20 : 6,
                    height: 6,
                    background: i === stepIndex ? stepColor(s) : 'var(--border-strong)',
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="h-[3px] rounded-full bg-[var(--surface-2)] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-300 ease-out"
                style={{ width: `${((stepIndex + 1) / total) * 100}%`, background: accent }}
              />
            </div>
          )}
        </div>

        {/* ── Meeting row: only for whoever presents ── */}
        {presenting && (
          <div className="px-3 py-1.5 border-t border-[var(--border)]">
            {noteOpen ? (
              <div className="flex items-start gap-1">
                <div className="flex-1 min-w-0"><MeetingItemForm owners={owners} onSave={saveItem} onClose={() => setNoteOpen(false)} /></div>
                <button onClick={() => setNoteOpen(false)} title={tm('item.close')} aria-label={tm('item.close')} className={navBtn}><Icons.X size={13} /></button>
              </div>
            ) : (
              <div className="flex items-center gap-1 overflow-x-auto md:flex-wrap md:overflow-visible" role="toolbar" aria-label={tm('tools.label')}>
                <MeetingTool icon={<Icons.Plus size={13} />} label={tm('tools.note')} hint="N" onClick={() => setNoteOpen(true)} />
                {items.length > 0 && (
                  <MeetingTool icon={<Icons.Sheet size={13} />} label={tm('tools.minutes', { count: items.length })} onClick={() => setMinutesOpen(true)} />
                )}
                <MeetingTool icon={<Icons.Devices size={13} />} label={tm('tools.presenter')} hint="P" active={presenterOpen} desktop
                  onClick={() => { if (!presenterOpen) trackFeatureUsed({ feature: 'meeting_presenter' }); setPresenterOpen(!presenterOpen) }} />
                <MeetingTool icon={<span className="w-2.5 h-2.5 rounded-full bg-[var(--danger)]" />} label={tm('tools.pointer')} hint="L" active={pointer} desktop onClick={() => setPointer(!pointer)} />
                <MeetingTool icon={<span className="w-3 h-2.5 rounded-[2px] bg-current" />} label={tm('tools.blank')} hint="B" onClick={() => setBlank(true)} />
                <MeetingTool icon={<Icons.Reset size={13} />} label={tm('tools.recenter')} hint="R" onClick={() => flyToStop.current()} />
              </div>
            )}
          </div>
        )}

        {/* ── Controls row ── */}
        <div className="flex items-center gap-0.5 px-2 py-1.5 border-t border-[var(--border)]">
          <button onClick={exitPlayback} title={`${t('player.exit')} (Esc)`} className={navBtn}>
            <Icons.X size={14} />
          </button>

          {/* Keyboard hint — desktop only, invisible to a projected audience */}
          <div className="hidden lg:flex items-center gap-1 ml-1 text-[var(--text-faint)] select-none" aria-hidden>
            {['←', '→'].map((k) => (
              <kbd key={k} className="px-1 py-0.5 rounded border border-[var(--border)] text-[9px] font-mono leading-none">{k}</kbd>
            ))}
          </div>

          <div className="flex-1" />

          <button onClick={prev} disabled={stepIndex === 0} title={t('player.prev')} className={navBtn}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <span className="px-2 min-w-[86px] text-center text-[12px] font-medium text-[var(--text-dim)] tabular-nums whitespace-nowrap">
            {t('player.stepOf', { current: stepIndex + 1, total })}
          </span>
          <button
            onClick={next}
            title={stepIndex >= total - 1 ? t('player.finish') : t('player.next')}
            className={`${navBtn} !text-white rounded-lg`}
            style={{ background: stepIndex >= total - 1 ? 'var(--ok, #3fa866)' : 'var(--accent)' }}
          >
            {stepIndex >= total - 1
              ? <Icons.Check size={14} />
              : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>}
          </button>

          <button
            onClick={() => setAutoplay((v) => !v)}
            disabled={stepIndex >= total - 1 && !autoplay}
            title={t('player.autoplay')}
            aria-pressed={autoplay}
            className={`${navBtn} ${autoplay ? '!text-[var(--accent-text)] bg-[var(--surface-2)]' : ''}`}
          >
            {autoplay ? <Icons.Pause size={14} /> : <Icons.Play size={14} />}
          </button>

          <div className="flex-1" />

          {/* Share link — honest limit surfaced via toast for disk-loaded models */}
          <button onClick={() => void handleCopyLink()} title={t('share.copy')} className={navBtn}>
            <Icons.Link size={14} />
          </button>

          {/* One-click social GIF — only for the social template (D-26) */}
          {templateId === 'social' && (
            <button
              onClick={() => void handleSocialExport()}
              disabled={exporting}
              title={t('share.linkedin')}
              className={`${navBtn} ${exporting ? '!w-auto px-1.5' : ''}`}
            >
              {exporting
                ? <span className="text-[10px] font-mono tabular-nums">{exportProgress}%</span>
                : <Icons.Share size={14} />}
            </button>
          )}

          {/* The tour as a presentation video, edited in Clip Studio */}
          <div className="relative">
            <button onClick={() => setVideoMenu((v) => !v)} title={t('player.video')} aria-haspopup="menu" aria-expanded={videoMenu} className={`${navBtn} ${videoMenu ? 'bg-[var(--surface-2)] !text-[var(--text)]' : ''}`}>
              <Icons.Film size={14} />
            </button>
            {videoMenu && (
              <div role="menu" aria-label={t('player.video')} className="absolute bottom-full right-0 mb-2 w-44 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow)]">
                <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-faint)]">{t('player.video')}</p>
                {VIDEO_FORMATS.map((f) => (
                  <button key={f.id} role="menuitem" onClick={() => handleVideo(f.id)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[12.5px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]">
                    <span className="inline-block shrink-0 rounded-[3px] border border-current" style={{ width: f.w, height: f.h }} aria-hidden />
                    <span className="flex-1">{t(`player.formats.${f.id}`)}</span>
                    <span className="font-mono text-[10px] text-[var(--text-faint)]">{f.ratio}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setIsolateActive(!isolateActive)}
            disabled={!canIsolate}
            title={t('player.isolate')}
            className={`${navBtn} ${isolateActive && canIsolate ? '!text-[var(--accent-text)] bg-[var(--surface-2)]' : ''}`}
          >
            <Icons.Isolate size={14} />
          </button>

          {/* Capture Toolkit at hand during the tour (screenshot always;
              replay here only in kiosk — else the Toolbar instance owns it) */}
          <CaptureToolbar viewerApiRef={viewerApiRef} replay={ownsCaptureReplay} />
        </div>
      </div>

      {presenting && pointer && <PointerDot />}
      {presenting && blank && <BlankScreen onClose={() => setBlank(false)} />}
      <React.Suspense fallback={null}>
        {presenting && presenterOpen && (
          <PresenterWindow
            steps={tour.steps} stepIndex={stepIndex} titleOf={titleOf} items={items} owners={owners} blank={blank}
            onGo={setStepIndex} onBlank={() => setBlank(!blank)} onSaveItem={saveItem} onKey={onKey} onClose={closePresenter}
          />
        )}
        {presenting && minutesOpen && <MinutesModal onFinish={() => { setMinutesOpen(false); exitPlayback() }} />}
      </React.Suspense>
    </motion.div>
  )
}

function MeetingTool({ icon, label, hint, active = false, desktop = false, onClick }: {
  icon: React.ReactNode; label: string; hint?: string; active?: boolean
  /** Needs a mouse or a second screen: not offered on a phone. */
  desktop?: boolean
  onClick: () => void
}) {
  return (
    <button
      // Off the focus order of Space: the next press must advance, not repeat this.
      onClick={(e) => { e.currentTarget.blur(); onClick() }}
      aria-pressed={active} title={hint ? `${label} (${hint})` : label}
      className={`${desktop ? 'hidden md:flex' : 'flex'} items-center gap-1.5 h-9 md:h-8 px-2.5 shrink-0 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
        active ? 'bg-[var(--surface-2)] text-[var(--accent-2)]' : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'}`}
    >
      {icon}{label}
    </button>
  )
}
