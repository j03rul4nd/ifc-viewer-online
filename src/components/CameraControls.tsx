// ─── CameraControls ───────────────────────────────────────────────────────────
// Floating overlay in the bottom-right of the 3D viewport: one-click camera
// presets.
//
// A popover, not a panel. Picking a view is a one-shot command — you press it
// and you are done — so it is closed at rest and dismisses itself once you
// choose. Left open it was 245x171 sitting in the corner that floating panels
// open into, so every panel covered it: present, but showing nothing. That is
// worse than closed, because closed at least tells the truth about the space.
// docs/RIGHT_EDGE.md has the rule this follows.
//
// The numpad shortcuts work whether it is open or not; they never needed it.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI, CameraPresetOptions } from '../lib/viewer'
import { resolveFraming, type FramingResult, type FramingScope } from '../lib/camera-framing'
import { useModelGroups } from '../hooks/useModelGroups'
import { usePointCloudStore } from '../stores/pointCloudStore'
import { useSceneStore } from '../stores/sceneStore'
import type { CameraPreset } from '../types'
import NavStyleSelect from './NavStyleSelect'
import { useRailReserve } from '../hooks/useRailReserve'
import { useLaneStore, selectOverlayReservePx } from '../stores/laneStore'

const SCOPES: FramingScope[] = ['auto', 'active', 'group', 'all']
const LS_SCOPE = 'ifcv.camera.scope'

function readScope(): FramingScope {
  try {
    const v = localStorage.getItem(LS_SCOPE)
    return SCOPES.includes(v as FramingScope) ? (v as FramingScope) : 'auto'
  } catch { return 'auto' }
}

interface CameraControlsProps {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  visible: boolean
  onToggle: () => void
}

// SVG icons drawn inline to avoid extra deps
const Icon = {
  Iso: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M8 2L14 5.5V10.5L8 14L2 10.5V5.5L8 2Z" />
      <path d="M8 2V14M2 5.5L14 5.5M8 2L14 10.5M8 2L2 10.5" strokeWidth="0.8" strokeDasharray="2 1" />
    </svg>
  ),
  Top: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="10" height="10" rx="1" />
      <line x1="8" y1="3" x2="8" y2="13" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <line x1="3" y1="8" x2="13" y2="8" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <path d="M8 3l-2 2M8 3l2 2" strokeWidth="1.2" />
    </svg>
  ),
  Front: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="10" height="10" rx="1" />
      <line x1="8" y1="3" x2="8" y2="13" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <line x1="3" y1="8" x2="13" y2="8" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <path d="M8 4v3M8 4l-1.5 2M8 4l1.5 2" strokeWidth="1.2" />
    </svg>
  ),
  Right: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="10" height="10" rx="1" />
      <line x1="8" y1="3" x2="8" y2="13" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <line x1="3" y1="8" x2="13" y2="8" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <path d="M7 8h3M10 8l-2-1.5M10 8l-2 1.5" strokeWidth="1.2" />
    </svg>
  ),
  Left: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="10" height="10" rx="1" />
      <line x1="8" y1="3" x2="8" y2="13" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <line x1="3" y1="8" x2="13" y2="8" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <path d="M9 8H6M6 8l2-1.5M6 8l2 1.5" strokeWidth="1.2" />
    </svg>
  ),
  Bottom: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="10" height="10" rx="1" />
      <line x1="8" y1="3" x2="8" y2="13" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <line x1="3" y1="8" x2="13" y2="8" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <path d="M8 13l-2-2M8 13l2-2" strokeWidth="1.2" />
    </svg>
  ),
  Back: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="10" height="10" rx="1" />
      <line x1="8" y1="3" x2="8" y2="13" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <line x1="3" y1="8" x2="13" y2="8" strokeDasharray="2 1.5" strokeWidth="0.8" />
      <path d="M8 12V9M8 12l-1.5-2M8 12l1.5-2" strokeWidth="1.2" />
    </svg>
  ),
  Collapse: () => (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M2 6h8M6 2l4 4-4 4" />
    </svg>
  ),
  Walk: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="2.6" r="1.4" />
      <path d="M9 5.2 7 7.4v3l1.6 1.4.9 3M7 7.4 5 9.2M9 5.2l2 1.6.8 2.4M8.6 11.8 6.4 14" />
    </svg>
  ),
  Eye: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="1.9" />
    </svg>
  ),
  Behind: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5a5 5 0 1 1 10 0" />
      <path d="M1 8.5l2 2.3 2.3-2" />
    </svg>
  ),
  Camera: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 5h2l1-2h6l1 2h2v8H2V5Z" />
      <circle cx="8" cy="9" r="2.5" />
    </svg>
  ),
}

export default function CameraControls({ viewerApiRef, visible, onToggle }: CameraControlsProps) {
  const { t } = useTranslation('viewer')

  const PRESETS: { label: string; key: CameraPreset; shortcut: string; Icon: React.FC }[] = [
    { label: '3D',                         key: 'iso',    shortcut: 'Num5', Icon: Icon.Iso    },
    { label: t('camera.top'),              key: 'top',    shortcut: 'Num7', Icon: Icon.Top    },
    { label: t('camera.front'),            key: 'front',  shortcut: 'Num1', Icon: Icon.Front  },
    { label: t('camera.right'),            key: 'right',  shortcut: 'Num3', Icon: Icon.Right  },
    { label: t('camera.left'),             key: 'left',   shortcut: '',     Icon: Icon.Left   },
    { label: t('camera.back'),             key: 'back',   shortcut: '',     Icon: Icon.Back   },
    { label: t('camera.bottom'),           key: 'bottom', shortcut: '',     Icon: Icon.Bottom },
  ]

  const rootRef = useRef<HTMLDivElement>(null)

  // Walk mode lives in the viewer; this mirrors it so the button can show state.
  const [walking, setWalking] = useState(false)

  const toggleWalk = useCallback(() => {
    const active = viewerApiRef.current?.toggleWalkMode() ?? false
    setWalking(active)
    // Walking with the popover open means navigating around a menu. Starting
    // the mode IS the errand, so it ends the popover the same way picking a
    // view does; leaving the mode keeps it open, because you are back to
    // choosing.
    if (active && visible) onToggle()
  }, [viewerApiRef, visible, onToggle])

  // Looking around in place: a mode for hands that cannot hold Ctrl.
  const [looking, setLooking] = useState(false)
  useEffect(() => {
    const look = viewerApiRef.current?.getLookAround()
    if (!look) return
    setLooking(look.isOn())
    return look.onChange(setLooking)
  }, [viewerApiRef])
  useRailReserve('eye', visible || walking ? null : 88)
  // Centred in the width an open panel leaves free, like the time bar.
  const reserve = useLaneStore(selectOverlayReservePx)
  const toggleLook = useCallback(() => {
    const look = viewerApiRef.current?.getLookAround()
    if (!look) return
    look.setOn(!look.isOn())
    if (look.isOn() && visible) onToggle()
  }, [viewerApiRef, visible, onToggle])
  const lookBehind = useCallback(() => { viewerApiRef.current?.getLookAround().turnAround() }, [viewerApiRef])

  // The mode can also be left from the HUD's own exit button, so this button's
  // lit state follows the viewer rather than its own last click.
  useEffect(() => {
    const api = viewerApiRef.current
    if (!api) return
    setWalking(api.isWalkMode())
    return api.onWalkStateChange((s) => setWalking(s.active))
  }, [viewerApiRef])

  // ── Scope: what a view frames when there is more than one thing ─────────
  // The presets used to look at the active model only. With a federated set,
  // several buildings or a scan on top, the scope decides: see camera-framing.
  const [scope, setScopeState] = useState<FramingScope>(readScope)
  const setScope = useCallback((next: FramingScope) => {
    setScopeState(next)
    try { localStorage.setItem(LS_SCOPE, next) } catch { /* private mode */ }
  }, [])

  const { groupIdOf, hasGroups } = useModelGroups()
  const clouds = usePointCloudStore((s) => s.clouds)
  const models = useSceneStore((s) => s.models)
  const activeModelId = useSceneStore((s) => s.activeModelId)
  const visibleCloudIds = useMemo(() => clouds.filter((c) => c.visible).map((c) => c.id), [clouds])

  const presetOpts = useCallback((s: FramingScope = scope): CameraPresetOptions => (
    { scope: s, groupIdOf, visibleCloudIds }
  ), [scope, groupIdOf, visibleCloudIds])

  // Preview of what the current scope will frame — recomputed while open so
  // the popover can say "narrowed to this site" and disable itself when empty.
  const [preview, setPreview] = useState<FramingResult | null | undefined>(undefined)
  useEffect(() => {
    if (!visible) return
    const api = viewerApiRef.current
    if (!api) return
    setPreview(resolveFraming({
      items: api.getFramingItems(presetOpts()),
      activeModelId: activeModelId ?? null,
      scope,
    }))
  }, [visible, viewerApiRef, presetOpts, scope, activeModelId, models])

  const multi = models.length + visibleCloudIds.length > 1
  const empty = preview === null

  const go = useCallback((preset: CameraPreset) => {
    viewerApiRef.current?.setCameraPreset(preset, presetOpts())
  }, [viewerApiRef, presetOpts])

  /** Choosing a view is the whole errand, so it also ends it. */
  const choose = useCallback((preset: CameraPreset) => {
    go(preset)
    onToggle()
  }, [go, onToggle])

  // Dismiss on Escape or on a click anywhere else — what every popover does,
  // and what stops this one from becoming a panel again by accident.
  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') onToggle() }
    const onDown = (e: PointerEvent): void => {
      if (!rootRef.current?.contains(e.target as Node)) onToggle()
    }
    window.addEventListener('keydown', onKey)
    // Capture: the viewport swallows pointer events on the canvas below.
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [visible, onToggle])

  // Numpad keyboard shortcuts (non-intrusive — only fire when not typing in an input)
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable) return
      const api = viewerApiRef.current
      const map: Record<string, CameraPreset> = {
        Numpad5: 'iso', Numpad7: 'top', Numpad1: 'front', Numpad3: 'right',
        Digit5: 'iso',
      }
      const preset = map[e.code]
      if (preset) { e.preventDefault(); go(preset) }

      // Blender's numpad: 4 8 6 2 step around, 9 goes to the other side.
      const steps: Record<string, [number, number]> = {
        Numpad4: [-15, 0], Numpad6: [15, 0], Numpad8: [0, 15], Numpad2: [0, -15], Numpad9: [180, 0],
      }
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey
      const inDialog = document.querySelector('[role="dialog"][aria-modal="true"]') !== null
      if (api && plain && !inDialog) {
        const look = api.getLookAround()
        if (steps[e.code]) { e.preventDefault(); api.orbitStep(...steps[e.code]) }
        // Everything in view: Blender's Home, SketchUp's Shift + Z.
        else if (e.code === 'Home' || (e.shiftKey && e.key.toLowerCase() === 'z')) { e.preventDefault(); api.frameAllFromHere() }
        else if (e.repeat) { /* the rest are switches */ }
        else if (!e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); look.setOn(!look.isOn()) }
        else if (!e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); look.turnAround() }
        // Blender's way into its walk navigation.
        else if (e.shiftKey && e.code === 'Backquote') { e.preventDefault(); setWalking(api.toggleWalkMode()) }
        else if (e.key === 'Escape' && look.isOn()) look.setOn(false)
      }

      // G walks in and out. Escape is the way out that needs no learning —
      // and only when walking, so it does not steal Escape from every panel.
      if (e.code === 'KeyG' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        setWalking(viewerApiRef.current?.toggleWalkMode() ?? false)
      }
      // Escape leaves walk mode — but the browser spends the FIRST Escape
      // releasing the captured cursor, and taking it as "exit" too would drop
      // people out of the mode every time they let go of the mouse.
      if (e.code === 'Escape' && viewerApiRef.current?.isWalkMode() && !document.pointerLockElement) {
        viewerApiRef.current.setWalkMode(false)
        setWalking(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [go, viewerApiRef])

  return (
    <>
    <div
      ref={rootRef}
      // At rest this is a 32px button and must not fight anything, so it sits
      // below the panels. Open, it is a popover the user just asked for and it
      // goes on top: at z-[8] it opened BEHIND the properties panel, which is
      // the same "present but showing nothing" failure in a new place.
      className={`absolute bottom-[76px] sm:bottom-[calc(16px+var(--corner-credit))] right-4 select-none ${visible ? 'z-[21]' : 'z-[8]'}`}
      style={{ pointerEvents: 'auto' }}
    >
      {visible ? (
        <div className="flex flex-col items-end gap-1">
          {/* Header */}
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] backdrop-blur-[14px] border border-[var(--border)]">
            <Icon.Camera />
            <span className="text-[11px] text-[var(--text-dim)] font-medium tracking-wide uppercase">
              {t('cameraControls.title')}
            </span>
            <button
              onClick={onToggle}
              title={t('cameraControls.hide')}
              className="ml-1 text-[var(--text-dim)] hover:text-[var(--text)] transition-colors"
            >
              <Icon.Collapse />
            </button>
          </div>

          {/* Walk mode — the one control here that is a MODE, not a jump, so it
              gets its own row and its own lit state instead of hiding in the
              grid of one-shot views. */}
          <button
            onClick={toggleWalk}
            title={`${t('walk.title')} (G)`}
            aria-pressed={walking}
            className={`flex items-center gap-1.5 w-full px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
              walking
                ? 'bg-[rgba(90,140,255,0.18)] border-[rgba(120,160,255,0.45)] text-[var(--text)]'
                : 'bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] backdrop-blur-[14px] border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'
            }`}
          >
            <span className="opacity-80"><Icon.Walk /></span>
            <span>{walking ? t('walk.exit') : t('walk.enter')}</span>
            <span className="text-[9px] text-[var(--text-muted)] opacity-60 ml-auto">G</span>
          </button>

          <div className="flex gap-1 w-full">
            <button
              onClick={toggleLook}
              title={`${t('look.enter')} (L)`}
              aria-pressed={looking}
              className={`flex flex-1 items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                looking
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] backdrop-blur-[14px] border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'
              }`}
            >
              <span className="opacity-80"><Icon.Eye /></span>
              <span>{t('look.enter')}</span>
              <span className="text-[9px] text-[var(--text-muted)] opacity-60 ml-auto">L</span>
            </button>
            <button
              onClick={lookBehind}
              title={`${t('look.behind')} (B)`}
              aria-label={t('look.behind')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] backdrop-blur-[14px] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors"
            >
              <Icon.Behind />
              <span className="text-[9px] text-[var(--text-muted)] opacity-60">B</span>
            </button>
          </div>

          {/* Scope — only worth showing when there is more than one thing to frame */}
          {multi && (
            <div className="flex flex-col gap-1 w-full p-1.5 rounded-lg bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] backdrop-blur-[14px] border border-[var(--border)]">
              <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] px-1">{t('cameraControls.scope.label')}</span>
              <div role="radiogroup" aria-label={t('cameraControls.scope.label')} className="grid grid-cols-4 gap-0.5">
                {SCOPES.map((s) => (
                  <button
                    key={s}
                    role="radio"
                    aria-checked={scope === s}
                    onClick={() => setScope(s)}
                    disabled={s === 'group' && !hasGroups}
                    title={t(`cameraControls.scope.${s}Hint`)}
                    className={`px-1.5 py-1 rounded-md text-[10px] font-medium transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                      scope === s
                        ? 'bg-[rgba(90,140,255,0.22)] text-[var(--text)]'
                        : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[color-mix(in_srgb,var(--text-primary)_6%,transparent)]'
                    }`}
                  >
                    {t(`cameraControls.scope.${s}`)}
                  </button>
                ))}
              </div>
              {preview?.narrowed && (
                <div className="flex items-center gap-1 px-1 text-[10px] text-[var(--text-dim)]">
                  <span className="flex-1">{t('cameraControls.narrowed')}</span>
                  <button onClick={() => setScope('all')} className="text-[var(--accent-text)] hover:underline">
                    {t('cameraControls.showAll')}
                  </button>
                </div>
              )}
            </div>
          )}

          {empty && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] border border-[var(--border)] text-[10px] text-[var(--text-dim)] max-w-[220px]">
              {t('cameraControls.empty')}
            </div>
          )}

          {/* Preset grid — 2 columns */}
          <div
            className="grid gap-1 p-1.5 rounded-lg bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] backdrop-blur-[14px] border border-[var(--border)]"
            style={{ gridTemplateColumns: 'repeat(2, auto)' }}
          >
            {PRESETS.map(({ label, key, shortcut, Icon: Ic }) => (
              <button
                key={key}
                onClick={() => choose(key)}
                disabled={empty}
                title={shortcut ? `${label} (${shortcut})` : label}
                className="disabled:opacity-35 disabled:pointer-events-none flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[color-mix(in_srgb,var(--text-primary)_6%,transparent)] active:bg-[color-mix(in_srgb,var(--text-primary)_10%,transparent)] transition-colors text-[11px] font-medium"
              >
                <span className="opacity-75"><Ic /></span>
                <span>{label}</span>
                {shortcut && (
                  <span className="text-[9px] text-[var(--text-muted)] opacity-60 ml-0.5">{shortcut}</span>
                )}
              </button>
            ))}
          </div>

          <div className="w-full px-2.5 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--bg-app)_88%,transparent)] backdrop-blur-[14px] border border-[var(--border)]">
            <NavStyleSelect />
          </div>
        </div>
      ) : (
        /* Collapsed: just a small camera icon button */
        <button
          onClick={onToggle}
          title={t('cameraControls.show')}
          aria-label={t('cameraControls.show')}
          aria-expanded={false}
          aria-haspopup="true"
          className="flex items-center justify-center w-8 h-8 rounded-lg bg-[color-mix(in_srgb,var(--bg-app)_82%,transparent)] backdrop-blur-[14px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors"
        >
          <Icon.Camera />
        </button>
      )}
    </div>
    {/* The eye stands on the camera button, in the strip no panel covers. It is
        out here and not only in the popover because it is a mode: its lit state
        is the way back out of it. */}
    {!visible && !walking && (
      <button
        data-testid="look-around"
        onClick={(e) => { toggleLook(); if (e.detail > 0) e.currentTarget.blur() }}
        title={`${t(looking ? 'look.exit' : 'look.enter')} (L)`}
        aria-label={t('look.enter')}
        aria-pressed={looking}
        className={`absolute bottom-[142px] sm:bottom-[calc(52px+var(--corner-credit))] right-4 z-[8] flex items-center justify-center w-8 h-8 max-md:w-10 max-md:h-10 rounded-lg backdrop-blur-[14px] border transition-colors pointer-events-auto ${
          looking
            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]'
            : 'bg-[color-mix(in_srgb,var(--bg-app)_82%,transparent)] border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'
        }`}
      >
        <Icon.Eye />
      </button>
    )}
    {looking && (
      <div style={{ left: `calc((100% - ${reserve}px) / 2)` }} className="absolute -translate-x-1/2 bottom-[190px] sm:bottom-[60px] z-[22] flex items-center gap-2 pointer-events-none whitespace-nowrap text-[11px] text-[var(--text-dim)]">
        <span className="px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--bg-surface)_88%,transparent)] backdrop-blur-[14px] border border-[var(--border)]">{t('look.hint')}</span>
        {([[lookBehind, 'look.behind'], [toggleLook, 'look.exit']] as const).map(([act, label]) => (
          <button
            key={label}
            onClick={(e) => { act(); if (e.detail > 0) e.currentTarget.blur() }}
            title={t(label)} aria-label={t(label)}
            className="flex items-center justify-center w-8 h-8 max-md:w-10 max-md:h-10 rounded-lg bg-[color-mix(in_srgb,var(--bg-surface)_88%,transparent)] backdrop-blur-[14px] border border-[var(--border)] hover:text-[var(--text)] transition-colors pointer-events-auto"
          >
            {label === 'look.behind' ? <Icon.Behind /> : <span aria-hidden>✕</span>}
          </button>
        ))}
      </div>
    )}
    </>
  )
}
