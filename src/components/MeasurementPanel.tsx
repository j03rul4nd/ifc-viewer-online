// ─── MeasurementPanel ─────────────────────────────────────────────────────────
// The Measure palette. The engine (lib/measure) does the measuring; this panel
// is how a person drives it and reads it back:
//
//   TOOLS      Distance · Path · Area · Angle · Point, on 1–5. Opening the
//              panel arms the last tool used, so "open Measure, click, click"
//              is the whole gesture.
//   MODES      Distance point-to-point or perpendicular to a face; area by
//              points or a whole face in one click.
//   STEP       What the tool is waiting for, in words, with what finishes,
//              undoes and cancels — also shown at the top of the viewport.
//   LIST       Every measurement with its value; select one for its
//              breakdown (X/Y/Z legs, slope, perimeter, coordinates), zoom to
//              it, rename it, hide it, copy it, delete it.
//   RULES      A requirement per measurement (≥ 1,20 m, ≤ 8 %…) with
//              pass/fail in the row, on the 3D label and in the export; a
//              height that turns an area into a volume; a note.
//   TAKEOFF    Qto quantities of the selection, grouped by class/type/storey.
//   TOTALS     Lengths, areas, volumes and requirements, added up as you go.
//   FILES      One button makes the report (PDF: view, totals, table, a floor
//              plan per storey with the measurements on it); Excel, CSV, DXF and
//              the .json that reopens tomorrow are one tap behind it.
//   UNDO       Every change to the list can be taken back, deleting included.
//
// Keyboard (while open, not typing): 1–5 tools, Shift axis lock, Enter finish,
// Backspace / Ctrl+Z undo, Esc cancel → stop, Delete removes the selection.
// M opens and closes the panel from anywhere in the viewer.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ViewportPanel } from './ViewportPanel'
import { MobileSheet } from './mobile/MobileSheet'
import { haptic } from '../lib/haptics'
import { useUIStore } from '../stores/uiStore'
import { useEditorStore } from '../stores/editorStore'
import type { ViewerAPI } from '../lib/viewer'
import { trackFeatureUsed } from '../lib/analytics'
import { useIsMobile } from '../hooks/useIsMobile'
import { anyModalOpen } from '../lib/ui/modal-stack'
import type {
  LengthUnit, MeasureItem, MeasureKind, MeasureSettings, MeasureToolId, RouteMode,
  DimensionMode,
} from '../lib/measure/measure-types'
import {
  angleAt, formatAngle, formatCoordinate, formatItemValue, formatLength, pathProfile, slopePercent, toDelimited,
} from '../lib/measure/measure-math'
import { checkItem } from '../lib/measure/checks'
import { CheckBadge, MeasureRules, formatRequirement } from './measure/MeasureRules'
import { TakeoffSection } from './measure/TakeoffSection'
import { anchorsLine, crossKind, formatLatLon } from './measure/anchors'
import { RouteDetails, RouteModeChips } from './measure/RouteDetails'
import { SessionNotices, SessionOffer, useLoadedModelNames, useMeasureFiles, useMeasureSession } from './measure/MeasureSession'
import { ExportBar, useMeasureExport } from './measure/ExportBar'
import { NoteField } from './measure/NoteField'
import { Totals } from './measure/Totals'
import { textTable } from './measure/measure-table'
import { defaultPrecisionFor, loadMeasureSettings, saveMeasureSettings } from '../lib/measure/measure-settings'
import { isTypingTarget, useMeasureHover, useMeasureSnapshot } from './measure/useMeasureStores'
import { MeasureHud, TOOL_ICON } from './measure/MeasureHud'
import {
  CheckIcon, CloseIcon, CopyIcon, EyeIcon, NoteIcon, FaceIcon, GapIcon, GearIcon, HeadroomIcon, PerpendicularIcon, RouteIcon,
  PointsIcon, TargetIcon, TrashIcon, UndoIcon,
  DimensionIcon, ChainIcon, BaselineIcon, LevelIcon, RadiusIcon, LinearIcon, LeaderIcon, AngularIcon, OrdinateIcon,
} from './measure/icons'

interface MeasurementPanelProps {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
}

const TOOLS: readonly MeasureToolId[] = ['distance', 'path', 'area', 'angle', 'point', 'dimension']
const UNITS: readonly LengthUnit[] = ['m', 'cm', 'mm', 'ft']
const KIND_COLOR: Record<MeasureKind, string> = {
  distance: '#E9A23B', path: '#E9A23B', area: '#3DD68C', angle: '#F76B8A', point: '#c8a97e', dimension: '#5EEAD4',
}

/** The dimension modes, two rows: linear, then level and radius. */
function DimensionModes({ value, onChange, size }: { value: DimensionMode; onChange: (m: DimensionMode) => void; size: number }) {
  const { t } = useTranslation('measurement')
  return (
    <>
      <Segmented label={t('tools.dimension')} value={value} onChange={onChange}
        options={[
          { value: 'aligned', label: <><DimensionIcon size={size} />{t('modes.aligned')}</>, title: t('modes.alignedHint') },
          { value: 'linear', label: <><LinearIcon size={size} />{t('modes.linear')}</>, title: t('modes.linearHint') },
          { value: 'chain', label: <><ChainIcon size={size} />{t('modes.chain')}</>, title: t('modes.chainHint') },
        ]} />
      <Segmented label={t('tools.dimension')} value={value} onChange={onChange}
        options={[
          { value: 'baseline', label: <><BaselineIcon size={size} />{t('modes.baseline')}</>, title: t('modes.baselineHint') },
          { value: 'level', label: <><LevelIcon size={size} />{t('modes.level')}</>, title: t('modes.levelHint') },
        ]} />
      <Segmented label={t('tools.dimension')} value={value} onChange={onChange}
        options={[
          { value: 'radius', label: <><RadiusIcon size={size} />{t('modes.radius')}</>, title: t('modes.radiusHint') },
          { value: 'angular', label: <><AngularIcon size={size} />{t('modes.angular')}</>, title: t('modes.angularHint') },
        ]} />
      <Segmented label={t('tools.dimension')} value={value} onChange={onChange}
        options={[
          { value: 'ordinate', label: <><OrdinateIcon size={size} />{t('modes.ordinate')}</>, title: t('modes.ordinateHint') },
          { value: 'leader', label: <><LeaderIcon size={size} />{t('modes.leader')}</>, title: t('modes.leaderHint') },
        ]} />
    </>
  )
}

/** The dimension modes in order, for the phone's single row. */
const DIMENSION_MODES = [
  ['aligned', DimensionIcon], ['linear', LinearIcon], ['chain', ChainIcon], ['baseline', BaselineIcon], ['level', LevelIcon],
  ['radius', RadiusIcon], ['angular', AngularIcon], ['ordinate', OrdinateIcon], ['leader', LeaderIcon],
] as const

/** Phone: every mode of a tool in one row that scrolls sideways. */
function ModeRow<T extends string>({ value, options, onChange, label }: {
  value: T
  options: ReadonlyArray<{ value: T; label: React.ReactNode }>
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="shrink-0 flex gap-1.5 px-2 pb-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => { haptic('tick'); onChange(o.value) }}
          className={[
            'shrink-0 h-9 px-3 rounded-[10px] flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap border',
            o.value === value ? 'bg-[color-mix(in_srgb,var(--accent)_13%,transparent)] text-[var(--text)] border-[color-mix(in_srgb,var(--accent)_55%,transparent)]' : 'text-[var(--text-dim)] border-transparent bg-[color-mix(in_srgb,var(--text-primary)_4%,transparent)]',
          ].join(' ')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ── Small pieces ──────────────────────────────────────────────────────────────

function Segmented<T extends string | number>({ value, options, onChange, label }: {
  value: T
  options: ReadonlyArray<{ value: T; label: React.ReactNode; title?: string }>
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex p-0.5 gap-0.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border)]">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={[
              'flex-1 min-w-0 flex items-center justify-center gap-1 px-1.5 py-1 rounded-[6px] text-[11px] font-medium transition-colors',
              active ? 'bg-[var(--bg-surface)] text-[var(--text)] font-semibold shadow-sm ring-1 ring-[color-mix(in_srgb,var(--accent)_55%,transparent)]' : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[color-mix(in_srgb,var(--text-primary)_4%,transparent)]',
            ].join(' ')}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function Chip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      onClick={onClick}
      className={[
        'inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10.5px] font-medium border transition-colors',
        on
          ? 'border-[var(--accent)] text-[var(--text)] bg-[color-mix(in_srgb,var(--accent)_16%,transparent)]'
          : 'border-[var(--border)] text-[var(--text-faint)] hover:text-[var(--text-dim)]',
      ].join(' ')}
    >
      <span className={['w-1.5 h-1.5 rounded-full', on ? 'bg-[var(--accent-2)]' : 'bg-[var(--text-faint)]'].join(' ')} />
      {children}
    </button>
  )
}

function IconButton({ title, onClick, children, danger, active, touch }: {
  title: string; onClick: (e: React.MouseEvent) => void; children: React.ReactNode; danger?: boolean; active?: boolean
  /** Finger-sized (40px) for the phone list. */
  touch?: boolean
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(e) => { e.stopPropagation(); onClick(e) }}
      className={[
        'flex-none flex items-center justify-center transition-colors',
        touch ? 'w-10 h-10 rounded-[11px] bg-[color-mix(in_srgb,var(--text-primary)_5%,transparent)]' : 'w-6 h-6 rounded-[6px]',
        danger ? 'text-[var(--text-faint)] hover:text-[var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]'
          : active ? 'text-[var(--accent-2)] hover:bg-[color-mix(in_srgb,var(--text-primary)_6%,transparent)]'
            : 'text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[color-mix(in_srgb,var(--text-primary)_6%,transparent)]',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function DetailRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[3px]">
      <span className="text-[10.5px] text-[var(--text-faint)] flex items-center gap-1.5">
        {color && <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />}
        {label}
      </span>
      <span className="text-[11px] tabular-nums text-[var(--text)]">{value}</span>
    </div>
  )
}

// ── Panel ─────────────────────────────────────────────────────────────────────

export default function MeasurementPanel({ viewerApiRef }: MeasurementPanelProps) {
  const { t, i18n } = useTranslation('measurement')
  const isMobile = useIsMobile()
  const measurementPanelOpen = useUIStore((s) => s.measurementPanelOpen)
  const setMeasurementPanelOpen = useUIStore((s) => s.setMeasurementPanelOpen)
  const toggleMeasurementPanel = useUIStore((s) => s.toggleMeasurementPanel)
  const setActiveMeasurementTool = useUIStore((s) => s.setActiveMeasurementTool)
  const setMeasurementCount = useUIStore((s) => s.setMeasurementCount)

  const system = viewerApiRef.current?.getMeasure() ?? null
  const snapshot = useMeasureSnapshot(system)
  const modelNames = useLoadedModelNames()
  // The last session of these models, kept in this browser and offered back.
  const session = useMeasureSession(system, snapshot?.items, modelNames)
  const hover = useMeasureHover(system)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  // Phone: the list and the settings live in a sheet, so the dock stays small
  // enough to leave the model — the thing being tapped — in view.
  const [listOpen, setListOpen] = useState(false)
  useEffect(() => { if (!measurementPanelOpen) setListOpen(false) }, [measurementPanelOpen])
  const lastTool = useRef<MeasureToolId>('distance')
  const tracked = useRef(false)
  const listRef = useRef<HTMLDivElement>(null)

  // Size of the selected element(s): the box they occupy along the model axes.
  const selection = useEditorStore((s) => s.selection)
  const [selSize, setSelSize] = useState<{ w: number; d: number; h: number } | null>(null)
  useEffect(() => {
    if (!measurementPanelOpen || selection.length === 0) { setSelSize(null); return }
    let live = true
    const first = selection[0]
    const ids = selection.filter((s) => s.modelId === first.modelId).map((s) => s.expressId)
    void viewerApiRef.current?.getElementsBox(ids, first.modelId ?? undefined).then((b) => {
      if (!live) return
      setSelSize(b ? { w: b.max.x - b.min.x, d: b.max.z - b.min.z, h: b.max.y - b.min.y } : null)
    })
    return () => { live = false }
  }, [measurementPanelOpen, selection, viewerApiRef])

  // ── Settings: persisted, locale from the UI language ──────────────────────
  useEffect(() => {
    if (!system) return
    system.setSettings({ ...loadMeasureSettings(), locale: i18n.language || 'en' })
  }, [system, i18n.language])

  useEffect(() => {
    system?.setStrings({ deleteTitle: t('item.delete') })
  }, [system, t])

  const updateSettings = useCallback((patch: Partial<MeasureSettings>) => {
    if (!system) return
    system.setSettings(patch)
    saveMeasureSettings(system.getSnapshot().settings)
  }, [system])

  // ── Mirror into the UI store (rail dot, toolbar badge, mobile nav) ─────────
  const tool = snapshot?.tool ?? 'none'
  const count = snapshot?.items.length ?? 0
  useEffect(() => { setActiveMeasurementTool(tool) }, [tool, setActiveMeasurementTool])
  useEffect(() => { setMeasurementCount(count) }, [count, setMeasurementCount])
  useEffect(() => { if (tool !== 'none') lastTool.current = tool }, [tool])

  const chooseTool = useCallback((next: MeasureToolId | 'none') => {
    if (!system) return
    if (next !== 'none' && !tracked.current) {
      tracked.current = true
      trackFeatureUsed({ feature: 'measurement' })
    }
    system.setTool(next)
  }, [system])

  // Open → arm the last tool; close → stand down (measurements stay).
  useEffect(() => {
    if (!system) return
    if (measurementPanelOpen) {
      if (system.getSnapshot().tool === 'none') chooseTool(lastTool.current)
    } else {
      system.setTool('none')
      setSettingsOpen(false)
      setConfirmClear(false)
    }
  }, [measurementPanelOpen, system, chooseTool])

  useEffect(() => () => { try { viewerApiRef.current?.getMeasure().setTool('none') } catch { /* disposed */ } }, [viewerApiRef])

  // ── Keyboard ──────────────────────────────────────────────────────────────
  // Capture phase on window: the tools answer before the panel registry's
  // Escape (which would close the panel) and before the app's F/H/I keys.
  useEffect(() => {
    if (!system) return
    const onDown = (e: KeyboardEvent): void => {
      if (isTypingTarget(e.target) || anyModalOpen()) return
      const mod = e.ctrlKey || e.metaKey || e.altKey
      if (!measurementPanelOpen) {
        if (!mod && !e.shiftKey && e.key.toLowerCase() === 'm' && !e.repeat) {
          e.preventDefault()
          toggleMeasurementPanel()
        }
        return
      }
      // Top-row digits only: the numpad digits are the camera presets.
      const digit = /^Digit([1-6])$/.exec(e.code)
      if (!mod && !e.shiftKey && digit) {
        const next = TOOLS[Number(digit[1]) - 1]
        chooseTool(system.getSnapshot().tool === next ? 'none' : next)
        e.preventDefault(); e.stopPropagation()
        return
      }
      if (!mod && !e.shiftKey && e.key.toLowerCase() === 'm' && !e.repeat) {
        e.preventDefault(); e.stopPropagation()
        setMeasurementPanelOpen(false)
        return
      }
      if (system.keyDown(e)) { e.preventDefault(); e.stopPropagation() }
    }
    const onUp = (e: KeyboardEvent): void => { system.keyUp(e) }
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    return () => {
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp, true)
    }
  }, [system, measurementPanelOpen, chooseTool, toggleMeasurementPanel, setMeasurementPanelOpen])

  // Keep the selected row in view (it is usually the one just measured).
  const selectedId = snapshot?.selectedId ?? null
  useEffect(() => {
    if (!selectedId || !listRef.current) return
    const row = listRef.current.querySelector<HTMLElement>(`[data-mid="${selectedId}"]`)
    row?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  useEffect(() => {
    if (!flash) return
    const id = setTimeout(() => setFlash(null), 2200)
    return () => clearTimeout(id)
  }, [flash])

  // Something left the list (the bin, the × on the 3D label, Delete, clear all):
  // say so and offer it back, instead of asking before every deletion.
  const [removed, setRemoved] = useState(0)
  const before = useRef<readonly MeasureItem[]>([])
  const undoing = useRef(false)
  useEffect(() => {
    const now = snapshot?.items ?? []
    const ids = new Set(now.map((i) => i.id))
    const gone = undoing.current ? 0 : before.current.filter((i) => !ids.has(i.id)).length
    undoing.current = false
    const grew = now.length > before.current.length
    before.current = now
    if (gone > 0) setRemoved(gone)
    else if (grew) setRemoved(0)
  }, [snapshot?.items])
  useEffect(() => {
    if (!removed) return
    const id = setTimeout(() => setRemoved(0), 7000)
    return () => clearTimeout(id)
  }, [removed])
  const undoRemoval = useCallback(() => {
    haptic('select')
    undoing.current = true
    system?.undo()
    setRemoved(0)
  }, [system])

  const settings = snapshot?.settings
  const nameOf = useCallback((item: MeasureItem) => item.name ?? t(`item.${item.kind}`, { n: item.seq }), [t])

  // ── Files ─────────────────────────────────────────────────────────────────
  const copyText = useCallback(async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setFlash(message)
    } catch {
      setFlash(t('actions.copyFailed'))
    }
  }, [t])

  const handleCopyAll = useCallback(() => {
    if (!snapshot?.items.length) return
    void copyText(toDelimited(textTable(snapshot.items, nameOf, snapshot.settings, t), '\t'), t('actions.copiedAll', { count: snapshot.items.length }))
  }, [snapshot, nameOf, copyText, t])
  const files = useMeasureFiles(system, snapshot?.items ?? [], modelNames, setFlash)
  const job = useMeasureExport({ viewerApiRef, items: snapshot?.items ?? [], settings, models: modelNames, nameOf, onFlash: setFlash })
  const clientMode = useUIStore((s) => s.clientMode)
  const hasDrawings = !isMobile && !clientMode && !new URLSearchParams(window.location.search).has('embed')
  const [noteOpen, setNoteOpen] = useState(false)

  if (!snapshot || !settings) {
    return (
      <ViewportPanel id="measurement" onClose={() => setMeasurementPanelOpen(false)} open={measurementPanelOpen}
        label={t('panel.title')} mobile="dock" widthPx={288} anchor="top">
        <div className="px-3 py-3 text-[11px] text-[var(--text-faint)]">{t('panel.title')}</div>
      </ViewportPanel>
    )
  }

  const allHidden = snapshot.items.length > 0 && snapshot.items.every((i) => !i.visible)
  const precisionOptions = settings.units === 'ft'
    ? [{ value: 0 as const, label: '1"' }, { value: 1 as const, label: '¼"' }, { value: 2 as const, label: '⅛"' }, { value: 3 as const, label: '1/16"' }]
    : ([0, 1, 2, 3] as const).map((p) => ({ value: p, label: p === 0 ? '0' : `0.${'0'.repeat(p)}` }))

  const toast = (flash || removed > 0) && (
    <div className={['shrink-0 border-t border-[var(--border)] flex items-center gap-1.5', isMobile ? 'pl-4 pr-2 min-h-[44px] text-[12.5px]' : 'pl-3 pr-1.5 min-h-[32px] text-[11px]'].join(' ')} role="status">
      {removed > 0 ? (
        <>
          <span className="flex-1 text-[var(--text-dim)]">{t('actions.deleted', { count: removed })}</span>
          <button type="button" onClick={undoRemoval} className={['rounded-[8px] font-semibold text-[var(--accent-2)] hover:bg-[var(--surface-2)] flex items-center gap-1', isMobile ? 'h-9 px-3' : 'h-6 px-2'].join(' ')}>
            <UndoIcon size={12} />{t('actions.undoChange')}
          </button>
        </>
      ) : <span className="flex-1 text-[var(--ok)] flex items-center gap-1.5"><CheckIcon size={12} />{flash}</span>}
    </div>
  )

  // ── Phone ──────────────────────────────────────────────────────────────────
  // Measuring on a phone is tapping the model, so the model must stay in view.
  // The dock carries only what the gesture needs: the latest result, one row of
  // tools and one of modes, or, while a measurement is half drawn, just finish /
  // undo / cancel at thumb size. It used to stack up to six rows and covered
  // the half of the screen the model was in. Everything you do AFTER measuring (the list, the
  // breakdown, rename, copy, CSV, units and snapping) is a resizable sheet one
  // tap away, whose half detent still leaves the model visible above it.
  if (isMobile) {
    // The one being worked on: picked in the list or on the model, or the last one made.
    const latest = snapshot.items.find((i) => i.id === selectedId) ?? snapshot.items[snapshot.items.length - 1] ?? null
    const drafting = snapshot.draftPoints > 0
    const LatestIcon = latest ? TOOL_ICON[latest.kind] : null
    const openList = (focusId?: string) => {
      haptic('tick')
      if (focusId) system?.select(focusId)
      setListOpen(true)
    }
    return (
      <>
        <ViewportPanel id="measurement" onClose={() => setMeasurementPanelOpen(false)} open={measurementPanelOpen}
          label={t('panel.title')} mobile="dock" widthPx={288} anchor="top">
          {/* Header */}
          <div className="shrink-0 flex items-center gap-1.5 pl-3.5 pr-1.5 pt-1.5 pb-1">
            {latest && LatestIcon && !drafting ? (
              <button type="button" onClick={() => openList(latest.id)} className="flex-1 min-w-0 h-10 flex items-center gap-2 text-left">
                <span style={{ color: KIND_COLOR[latest.kind] }}><LatestIcon size={17} /></span>
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold tabular-nums text-[var(--text)] leading-tight truncate">{formatItemValue(latest, settings)}</span>
                  <span className="block text-[11px] text-[var(--text-faint)] truncate">{latest.note || (latest.id === selectedId ? t('mobile.adjust') : nameOf(latest))}</span>
                </span>
              </button>
            ) : (
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-semibold text-[var(--text)] leading-tight">{t('panel.title')}</div>
                <div className="text-[11px] text-[var(--text-faint)] leading-tight">{t('mobile.hint')}</div>
              </div>
            )}
            {latest && !drafting && (
              <IconButton touch title={t('rules.note')} active={noteOpen || !!latest.note} onClick={() => { haptic('tick'); setNoteOpen((v) => !v) }}><NoteIcon size={17} /></IconButton>
            )}
            <button type="button" onClick={() => openList()} aria-label={t('mobile.list')}
              className="h-10 px-3 rounded-[11px] bg-[color-mix(in_srgb,var(--text-primary)_5%,transparent)] text-[12.5px] font-medium text-[var(--text)] flex items-center gap-1.5 active:scale-[0.95] transition-transform">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <path d="M5 4h9M5 8h9M5 12h9" /><circle cx="2" cy="4" r=".6" fill="currentColor" /><circle cx="2" cy="8" r=".6" fill="currentColor" /><circle cx="2" cy="12" r=".6" fill="currentColor" />
              </svg>
              {count === 0 && t('mobile.list')}
              {count > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] text-[10.5px] font-semibold flex items-center justify-center">{count}</span>}
            </button>
            <IconButton touch title={t('panel.close')} onClick={() => setMeasurementPanelOpen(false)}>
              <CloseIcon size={15} />
            </IconButton>
          </div>

          {noteOpen && latest && !drafting && (
            <div className="shrink-0 px-3 pb-2">
              <NoteField key={latest.id} touch autoFocus value={latest.note ?? null} onSave={(note) => system?.annotate(latest.id, { note })} onDone={() => setNoteOpen(false)} />
            </div>
          )}
          {!drafting && <SessionOffer session={session} onFlash={setFlash} touch />}

          {/* Tools. Tapping the armed one keeps it armed: the panel opens with
              Distance on, and "tap Distance to start" used to switch it off. */}
          {!drafting && (
            <div className="shrink-0 grid grid-cols-6 gap-1 px-2 pb-2">
              {TOOLS.map((id) => {
                const Icon = TOOL_ICON[id]
                const active = tool === id
                return (
                  <button key={id} type="button" aria-pressed={active} aria-label={t(`tools.${id}Hint`)}
                    onClick={() => { haptic('tick'); chooseTool(id) }}
                    className={[
                      'flex flex-col items-center justify-center gap-0.5 h-[52px] rounded-[12px] active:scale-[0.95] transition-transform min-w-0 overflow-hidden',
                      active ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'text-[var(--text-dim)] bg-[color-mix(in_srgb,var(--text-primary)_4%,transparent)]',
                    ].join(' ')}>
                    <Icon size={19} />
                    <span className="text-[10.5px] font-medium leading-[1.35] truncate max-w-full px-0.5">{t(`tools.${id}`)}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* Mode: one row that scrolls sideways */}
          {tool === 'distance' && !drafting && (
            <>
              <ModeRow label={t('tools.distance')} value={snapshot.distanceMode} onChange={(m) => system?.setDistanceMode(m)}
                options={[
                  { value: 'point', label: <><PointsIcon size={13} />{t('modes.point')}</> },
                  { value: 'perpendicular', label: <><PerpendicularIcon size={13} />{t('modes.perpendicular')}</> },
                  { value: 'elements', label: <><GapIcon size={13} />{t('modes.elements')}</> },
                  { value: 'headroom', label: <><HeadroomIcon size={13} />{t('modes.headroom')}</> },
                  { value: 'route', label: <><RouteIcon size={13} />{t('modes.route')}</> },
                ]} />
              {snapshot.distanceMode === 'route' && (
                <div className="shrink-0 px-2 pb-2"><RouteModeChips touch value={snapshot.routeMode} onChange={(m) => system?.setRouteMode(m)} disabled={snapshot.busy} /></div>
              )}
            </>
          )}
          {tool === 'dimension' && !drafting && (
            <ModeRow label={t('tools.dimension')} value={snapshot.dimensionMode} onChange={(m) => system?.setDimensionMode(m)}
              options={DIMENSION_MODES.map(([value, Icon]) => ({ value, label: <><Icon size={13} />{t(`modes.${value}`)}</> }))} />
          )}
          {tool === 'area' && !drafting && (
            <ModeRow label={t('tools.area')} value={snapshot.areaMode} onChange={(m) => system?.setAreaMode(m)}
              options={[
                { value: 'polygon', label: <><PointsIcon size={13} />{t('modes.polygon')}</> },
                { value: 'face', label: <><FaceIcon size={13} />{t('modes.face')}</> },
              ]} />
          )}

          {/* Half drawn: the three answers, at thumb size */}
          {drafting && (
            <div className="shrink-0 px-2 pb-2 flex gap-1.5">
              {snapshot.canFinish && (
                <button type="button" onClick={() => { haptic('select'); system?.finishDraft() }}
                  className="flex-[1.4] h-11 rounded-[12px] text-[13px] font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform">
                  <CheckIcon size={15} />{t('actions.finish')}
                </button>
              )}
              <button type="button" onClick={() => { haptic('tick'); system?.undoLastPoint() }}
                className="flex-1 h-11 rounded-[12px] text-[13px] text-[var(--text)] bg-[color-mix(in_srgb,var(--text-primary)_6%,transparent)] flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform">
                <UndoIcon size={15} />{t('actions.undo')}
              </button>
              <button type="button" aria-label={t('actions.cancel')} onClick={() => { haptic('tick'); system?.cancelDraft() }}
                className="w-11 h-11 rounded-[12px] text-[var(--text-dim)] bg-[color-mix(in_srgb,var(--text-primary)_6%,transparent)] flex items-center justify-center active:scale-[0.95] transition-transform">
                <CloseIcon size={15} />
              </button>
            </div>
          )}

          {!listOpen && toast}
        </ViewportPanel>

        {/* The list, the breakdown and the settings */}
        <MobileSheet open={measurementPanelOpen && listOpen} onClose={() => setListOpen(false)}
          label={t('panel.title')} snapPoints={[0.5, 0.92]} detentIndex={0}>
          <div className="shrink-0 flex items-center gap-2 px-4 pb-2">
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-semibold text-[var(--text)]">{t('panel.title')}</div>
              <div className="text-[11.5px] text-[var(--text-faint)]">
                {count > 0 ? t('panel.measurements', { count }) : t('panel.emptyShort')}
              </div>
            </div>
            <IconButton touch title={t('panel.settings')} onClick={() => setSettingsOpen((v) => !v)} active={settingsOpen}>
              <GearIcon size={17} />
            </IconButton>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-[var(--border)]">
            {settingsOpen && (
              <div className="border-b border-[var(--border)] px-4 py-3 flex flex-col gap-3 [&_button]:min-h-[36px] [&_button]:text-[12.5px]">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('settings.units')}</span>
                  <Segmented label={t('settings.units')} value={settings.units}
                    onChange={(u) => updateSettings({ units: u, precision: defaultPrecisionFor(u) })}
                    options={UNITS.map((u) => ({ value: u, label: u === 'ft' ? t('settings.ftin') : u }))} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('settings.precision')}</span>
                  <Segmented label={t('settings.precision')} value={settings.precision} onChange={(p) => updateSettings({ precision: p })} options={precisionOptions} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('settings.terminator')}</span>
                  <Segmented label={t('settings.terminator')} value={settings.dimTerminator} onChange={(v) => updateSettings({ dimTerminator: v })}
                    options={[{ value: 'tick', label: t('settings.terminatorTick') }, { value: 'arrow', label: t('settings.terminatorArrow') }, { value: 'dot', label: t('settings.terminatorDot') }]} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('snap.title')}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['vertex', 'midpoint', 'edge'] as const).map((k) => (
                      <Chip key={k} on={settings.snaps[k]} onClick={() => updateSettings({ snaps: { ...settings.snaps, [k]: !settings.snaps[k] } })}>
                        {t(`snap.${k}`)}
                      </Chip>
                    ))}
                    <Chip on={settings.polar} onClick={() => updateSettings({ polar: !settings.polar })}>{t('snap.polarToggle')}</Chip>
                  </div>
                </div>
                <label className="flex items-center justify-between gap-3 min-h-[40px] text-[13px] text-[var(--text)]">
                  {t('settings.components')}
                  <input type="checkbox" checked={settings.showComponents} onChange={(e) => updateSettings({ showComponents: e.target.checked })}
                    className="w-5 h-5 accent-[var(--accent)]" />
                </label>
              </div>
            )}
            <SessionNotices session={session} files={files} count={count} onFlash={setFlash} touch />
            <Totals items={snapshot.items} settings={settings} touch />
            <TakeoffSection selection={selection} viewerApiRef={viewerApiRef} settings={settings} onFlash={setFlash} touch />
            {snapshot.items.length === 0 ? (
              <div className="px-5 py-6 text-center">
                <p className="text-[12.5px] text-[var(--text-faint)] leading-relaxed">{t('panel.empty')}</p>
                <button type="button" onClick={files.pick} title={t('session.openHint')} className="mt-3 h-10 px-4 rounded-[11px] text-[12.5px] font-medium text-[var(--text)] bg-[color-mix(in_srgb,var(--text-primary)_6%,transparent)]">{t('session.openFile')}</button>
              </div>
            ) : (
              <ul className="py-1.5">
                {[...snapshot.items].reverse().map((item) => (
                  <MeasureRow
                    key={item.id}
                    touch
                    item={item}
                    name={nameOf(item)}
                    selected={item.id === selectedId}
                    editing={editingId === item.id}
                    settings={settings}
                    onSelect={() => system?.select(item.id === selectedId ? null : item.id)}
                    onHover={() => undefined}
                    onFocus={() => { system?.focus(item.id); setListOpen(false) }}
                    onToggleVisible={() => system?.setVisible(item.id, !item.visible)}
                    onDelete={() => system?.remove(item.id)}
                    onCopy={() => void copyText(toDelimited([[nameOf(item), formatItemValue(item, settings)]], '\t'), t('item.copied'))}
                    onStartRename={() => setEditingId(item.id)}
                    onRename={(name) => { system?.rename(item.id, name); setEditingId(null) }}
                    onCancelRename={() => setEditingId(null)}
                    onAnnotate={(patch) => system?.annotate(item.id, patch)}
                    onRouteMode={(m) => system?.setRouteMode(m, item.id)}
                    busy={snapshot.busy}
                  />
                ))}
              </ul>
            )}
          </div>

          {snapshot.items.length > 0 && (
            <ExportBar job={job} touch onCopy={handleCopyAll} onSave={files.save} onOpen={files.pick} drawings={false}>
              <IconButton touch title={allHidden ? t('actions.showAll') : t('actions.hideAll')} onClick={() => system?.setAllVisible(allHidden)}>
                <EyeIcon size={16} off={allHidden} />
              </IconButton>
              {confirmClear ? (
                <button type="button" onClick={() => { haptic('select'); system?.clear(); setConfirmClear(false) }}
                  className="h-11 px-3 rounded-[12px] text-[12.5px] font-semibold text-[var(--accent-contrast)] bg-[var(--danger)]">
                  {t('actions.confirmClear', { count })}
                </button>
              ) : (
                <IconButton touch danger title={t('actions.clearAll')} onClick={() => setConfirmClear(true)}>
                  <TrashIcon size={16} />
                </IconButton>
              )}
            </ExportBar>
          )}
          {toast}
        </MobileSheet>

        {measurementPanelOpen && (
          <MeasureHud system={system} snapshot={snapshot} hover={hover} canvas={viewerApiRef.current?.getCanvas() ?? null} showMarker={false} />
        )}
      </>
    )
  }

  return (
    <>
      <ViewportPanel
        id="measurement"
        onClose={() => setMeasurementPanelOpen(false)}
        open={measurementPanelOpen}
        label={t('panel.title')}
        mobile="dock"
        widthPx={288}
        anchor="top"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-[var(--border)]">
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold leading-tight text-[var(--text)]">{t('panel.title')}</div>
            <div className="text-[11px] text-[var(--text-faint)] truncate">
              {count > 0 ? t('panel.measurements', { count }) : t('panel.emptyShort')}
            </div>
          </div>
          <IconButton title={t('panel.settings')} onClick={() => setSettingsOpen((v) => !v)} active={settingsOpen}>
            <GearIcon size={14} />
          </IconButton>
          <IconButton title={t('panel.close')} onClick={() => setMeasurementPanelOpen(false)}>
            <CloseIcon size={13} />
          </IconButton>
        </div>

        {/* Tools */}
        <div className="shrink-0 grid grid-cols-3 gap-1 p-1.5">
          {TOOLS.map((id, i) => {
            const Icon = TOOL_ICON[id]
            const active = tool === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                title={`${t(`tools.${id}Hint`)} (${i + 1})`}
                onClick={() => chooseTool(active ? 'none' : id)}
                className={[
                  'relative flex flex-col items-center justify-center gap-0.5 h-[42px] px-1.5 rounded-[9px] transition-colors min-w-0 overflow-hidden',
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm'
                    : 'text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]',
                ].join(' ')}
              >
                <Icon size={15} className="shrink-0" />
                <span className="max-w-full truncate text-[11px] font-medium leading-tight">{t(`tools.${id}`)}</span>
                {!isMobile && (
                  <span className={['absolute top-1 right-1.5 text-[8.5px] font-mono leading-none', active ? 'text-[color-mix(in_srgb,var(--text-primary)_70%,transparent)]' : 'text-[var(--text-faint)]'].join(' ')}>
                    {i + 1}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Mode, and what to do with a measurement half drawn. The step itself
            is spelled out in the bar at the top of the viewport, where the eyes
            are — repeating it here cost the list its room in short windows. */}
        {tool !== 'none' && (tool === 'distance' || tool === 'area' || tool === 'dimension' || snapshot.draftPoints > 0) && (
          <div className="shrink-0 px-2 pb-2 flex flex-col gap-1.5">
            {tool === 'distance' && (
              <Segmented
                label={t('tools.distance')}
                value={snapshot.distanceMode}
                onChange={(m) => system?.setDistanceMode(m)}
                options={[
                  { value: 'point', label: <><PointsIcon size={12} />{t('modes.point')}</> },
                  { value: 'perpendicular', label: <><PerpendicularIcon size={12} />{t('modes.perpendicular')}</>, title: t('modes.perpendicularHint') },
                ]}
              />
            )}
            {tool === 'distance' && (
              <Segmented
                label={t('tools.distance')}
                value={snapshot.distanceMode}
                onChange={(m) => system?.setDistanceMode(m)}
                options={[
                  { value: 'elements', label: <><GapIcon size={12} />{t('modes.elements')}</>, title: t('modes.elementsHint') },
                  { value: 'headroom', label: <><HeadroomIcon size={12} />{t('modes.headroom')}</>, title: t('modes.headroomHint') },
                  { value: 'route', label: <><RouteIcon size={12} />{t('modes.route')}</>, title: t('modes.routeHint') },
                ]}
              />
            )}
            {tool === 'distance' && snapshot.distanceMode === 'route' && (
              <RouteModeChips value={snapshot.routeMode} onChange={(m) => system?.setRouteMode(m)} disabled={snapshot.busy} />
            )}
            {tool === 'dimension' && (
              <DimensionModes value={snapshot.dimensionMode} onChange={(m) => system?.setDimensionMode(m)} size={12} />
            )}
            {tool === 'area' && (
              <Segmented
                label={t('tools.area')}
                value={snapshot.areaMode}
                onChange={(m) => system?.setAreaMode(m)}
                options={[
                  { value: 'polygon', label: <><PointsIcon size={12} />{t('modes.polygon')}</> },
                  { value: 'face', label: <><FaceIcon size={12} />{t('modes.face')}</>, title: t('modes.faceHint') },
                ]}
              />
            )}
            {snapshot.draftPoints > 0 && (
              <div className="flex flex-col gap-1">
                <div className="flex gap-1.5">
                  {snapshot.canFinish && (
                    <button type="button" onClick={() => system?.finishDraft()}
                      className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:brightness-110 transition">
                      <CheckIcon size={12} />{t('actions.finish')}{!isMobile && <span className="opacity-60 font-mono text-[9.5px]">↵</span>}
                    </button>
                  )}
                  <button type="button" onClick={() => system?.undoLastPoint()}
                    className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[7px] text-[11px] text-[var(--text-dim)] border border-[var(--border)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition">
                    <UndoIcon size={12} />{t('actions.undo')}
                  </button>
                  <IconButton title={t('actions.cancel')} onClick={() => system?.cancelDraft()}><CloseIcon size={12} /></IconButton>
                </div>
                {tool === 'area' && snapshot.areaMode === 'polygon' && snapshot.draftPoints >= 3 && (
                  <span className="text-[10px] text-[var(--text-faint)] leading-snug px-0.5">{t('keys.closeHint')}</span>
                )}
                {tool === 'dimension' && snapshot.canFinish && (
                  <span className="text-[10px] text-[var(--text-faint)] leading-snug px-0.5">{t('modes.dimensionFinishHint')}</span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Settings and the list share one scroller, so opening the settings in
            a short window pushes the list down instead of squeezing it to 0. */}
        <div ref={listRef} className="min-h-[72px] flex-1 overflow-y-auto border-t border-[var(--border)]">
          {settingsOpen && (
            <div className="border-b border-[var(--border)] px-2.5 py-2.5 flex flex-col gap-2.5 bg-[color-mix(in_srgb,var(--text-primary)_1.5%,transparent)]">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('settings.units')}</span>
                <Segmented
                  label={t('settings.units')}
                  value={settings.units}
                  onChange={(u) => updateSettings({ units: u, precision: defaultPrecisionFor(u) })}
                  options={UNITS.map((u) => ({ value: u, label: u === 'ft' ? t('settings.ftin') : u }))}
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('settings.precision')}</span>
                <Segmented label={t('settings.precision')} value={settings.precision} onChange={(p) => updateSettings({ precision: p })} options={precisionOptions} />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('settings.terminator')}</span>
                <Segmented label={t('settings.terminator')} value={settings.dimTerminator} onChange={(v) => updateSettings({ dimTerminator: v })}
                  options={[{ value: 'tick', label: t('settings.terminatorTick') }, { value: 'arrow', label: t('settings.terminatorArrow') }, { value: 'dot', label: t('settings.terminatorDot') }]} />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-faint)] font-semibold">{t('snap.title')}</span>
                <div className="flex flex-wrap gap-1">
                  {(['vertex', 'midpoint', 'edge'] as const).map((k) => (
                    <Chip key={k} on={settings.snaps[k]} onClick={() => updateSettings({ snaps: { ...settings.snaps, [k]: !settings.snaps[k] } })}>
                      {t(`snap.${k}`)}
                    </Chip>
                  ))}
                  <Chip on={settings.polar} onClick={() => updateSettings({ polar: !settings.polar })}>{t('snap.polarToggle')}</Chip>
                </div>
                <span className="text-[10px] text-[var(--text-faint)] leading-snug">{t('snap.hint')}</span>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-[var(--text-dim)] cursor-pointer">
                <input type="checkbox" checked={settings.showComponents} onChange={(e) => updateSettings({ showComponents: e.target.checked })}
                  className="accent-[var(--accent)]" />
                {t('settings.components')}
              </label>
            </div>
          )}
          {selSize && (
            <div className="border-b border-[var(--border)] px-3 py-2">
              <div className="text-[11px] font-semibold text-[var(--text)] mb-1">{t('selection.title', { count: selection.length })}</div>
              <div className="grid grid-cols-3 gap-1 text-center">
                {([['w', t('selection.width')], ['d', t('selection.depth')], ['h', t('selection.height')]] as const).map(([k, label]) => (
                  <div key={k} className="rounded-md bg-[var(--surface-2)] px-1 py-1">
                    <div className="text-[9.5px] text-[var(--text-faint)]">{label}</div>
                    <div className="text-[11px] tabular-nums text-[var(--text)]">{formatLength(selSize[k], settings)}</div>
                  </div>
                ))}
              </div>
              <div className="mt-1 text-[9.5px] leading-snug text-[var(--text-faint)]">{t('selection.note')}</div>
            </div>
          )}
          <TakeoffSection selection={selection} viewerApiRef={viewerApiRef} settings={settings} onFlash={setFlash} />
          <SessionNotices session={session} files={files} count={count} onFlash={setFlash} />
          {snapshot.items.length === 0 ? (
            <div className="px-3 py-4 text-center">
              <p className="text-[11px] text-[var(--text-faint)] leading-relaxed">{t('panel.empty')}</p>
              <p className="mt-1.5 text-[10px] text-[var(--text-faint)] opacity-80">{t('panel.shortcutHint')}</p>
              <button type="button" onClick={files.pick} title={t('session.openHint')} className="mt-2 px-2.5 py-1.5 rounded-[7px] text-[11px] text-[var(--text-dim)] border border-[var(--border)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">{t('session.openFile')}</button>
            </div>
          ) : (
            <ul className="py-1">
              {snapshot.items.map((item) => (
                <MeasureRow
                  key={item.id}
                  item={item}
                  name={nameOf(item)}
                  selected={item.id === selectedId}
                  editing={editingId === item.id}
                  settings={settings}
                  onSelect={() => system?.select(item.id === selectedId ? null : item.id)}
                  onHover={(on) => system?.setHighlighted(on ? item.id : null)}
                  onFocus={() => system?.focus(item.id)}
                  onToggleVisible={() => system?.setVisible(item.id, !item.visible)}
                  onDelete={() => system?.remove(item.id)}
                  onCopy={() => void copyText(toDelimited([[nameOf(item), formatItemValue(item, settings)]], '\t'), t('item.copied'))}
                  onStartRename={() => setEditingId(item.id)}
                  onRename={(name) => { system?.rename(item.id, name); setEditingId(null) }}
                  onCancelRename={() => setEditingId(null)}
                  onAnnotate={(patch) => system?.annotate(item.id, patch)}
                  onRouteMode={(m) => system?.setRouteMode(m, item.id)}
                  busy={snapshot.busy}
                />
              ))}
            </ul>
          )}
        </div>

        <Totals items={snapshot.items} settings={settings} />

        {/* Footer */}
        {snapshot.items.length > 0 && (
          <ExportBar job={job} onCopy={handleCopyAll} onSave={files.save} onOpen={files.pick} drawings={hasDrawings}>
            <IconButton title={allHidden ? t('actions.showAll') : t('actions.hideAll')} onClick={() => system?.setAllVisible(allHidden)}>
              <EyeIcon size={13} off={allHidden} />
            </IconButton>
            {confirmClear ? (
              <button type="button" onClick={() => { system?.clear(); setConfirmClear(false) }} onBlur={() => setConfirmClear(false)} autoFocus
                className="h-8 px-2 rounded-[8px] text-[11px] font-semibold text-[var(--accent-contrast)] bg-[var(--danger)] hover:brightness-110">
                {t('actions.confirmClear', { count })}
              </button>
            ) : (
              <IconButton danger title={t('actions.clearAll')} onClick={() => setConfirmClear(true)}><TrashIcon size={13} /></IconButton>
            )}
          </ExportBar>
        )}
        {toast}
      </ViewportPanel>

      {measurementPanelOpen && (
        <MeasureHud system={system} snapshot={snapshot} hover={hover} canvas={viewerApiRef.current?.getCanvas() ?? null} showMarker={!isMobile} />
      )}
    </>
  )
}

// ── Row ───────────────────────────────────────────────────────────────────────

interface RowProps {
  item: MeasureItem
  name: string
  selected: boolean
  editing: boolean
  settings: MeasureSettings
  onSelect(): void
  onHover(on: boolean): void
  onFocus(): void
  onToggleVisible(): void
  onDelete(): void
  onCopy(): void
  onStartRename(): void
  onRename(name: string | null): void
  onCancelRename(): void
  onAnnotate(patch: Partial<Pick<MeasureItem, 'requirement' | 'extrusion' | 'note'>>): void
  onRouteMode?(mode: RouteMode): void
  busy?: boolean
  touch?: boolean
}

function MeasureRow(p: RowProps) {
  const { t } = useTranslation('measurement')
  const { item, settings: s } = p
  const Icon = TOOL_ICON[item.kind]
  const [draftName, setDraftName] = useState(p.name)
  useEffect(() => { if (p.editing) setDraftName(p.name) }, [p.editing, p.name])

  const details = useMemo(() => {
    const rows: Array<{ label: string; value: string; color?: string }> = []
    switch (item.kind) {
      case 'distance': {
        const c = item.components
        rows.push({ label: 'ΔX', value: formatLength(c.dx, s), color: '#FF5A5A' })
        rows.push({ label: 'ΔY', value: formatLength(c.dy, s), color: '#4CD964' })
        rows.push({ label: 'ΔZ', value: formatLength(c.dz, s), color: '#4C8DFF' })
        rows.push({ label: t('item.plan'), value: formatLength(c.horizontal, s) })
        const slope = slopePercent(item.points[0], item.points[1])
        if (slope !== null && c.dz > 1e-4) {
          const deg = Math.atan2(c.dz, c.horizontal) * 180 / Math.PI
          rows.push({ label: t('item.slope'), value: `${slope.toLocaleString(s.locale, { maximumFractionDigits: 1 })} % · ${formatAngle(deg, s)}` })
        }
        break
      }
      case 'path': {
        // A found route has its own breakdown (RouteDetails): no per-vertex segments.
        if (item.route) break
        // Over terrain or a ramp sequence, the length is not the question — the climb is.
        const pr = pathProfile(item.points)
        rows.push({ label: t('item.plan'), value: formatLength(pr.plan, s) })
        if (pr.climb + pr.descent > 0.01) {
          rows.push({ label: t('item.climb'), value: `↑ ${formatLength(pr.climb, s)} · ↓ ${formatLength(pr.descent, s)}` })
          if (pr.maxSlopePct !== null) rows.push({ label: t('item.maxSlope'), value: `${pr.maxSlopePct.toLocaleString(s.locale, { maximumFractionDigits: 1 })} %` })
        }
        item.segments.slice(0, 12).forEach((seg, i) => rows.push({ label: t('item.segment', { n: i + 1 }), value: formatLength(seg, s) }))
        break
      }
      case 'area':
        rows.push({ label: t('item.perimeter'), value: formatLength(item.perimeter, s) })
        rows.push({ label: t('item.vertices'), value: String(item.points.length) })
        break
      case 'angle': {
        const [a, v, c] = item.points
        rows.push({ label: t('item.supplement'), value: formatAngle(180 - angleAt(a, v, c), s) })
        break
      }
      case 'point':
        rows.push({ label: 'X', value: formatCoordinate(item.coords.x, s), color: '#FF5A5A' })
        rows.push({ label: 'Y', value: formatCoordinate(item.coords.y, s), color: '#4CD964' })
        rows.push({ label: 'Z', value: formatCoordinate(item.coords.z, s), color: '#4C8DFF' })
        if (item.geo) {
          rows.push({ label: t('item.latLon'), value: formatLatLon(item.geo, s.locale) })
          if (item.geo.elevationM !== null) rows.push({ label: t('item.elevation'), value: `${formatLength(item.geo.elevationM, s)} ${t('item.asl')}` })
        }
        break
    }
    return rows
  }, [item, s, t])

  const note = item.kind === 'distance' && item.source === 'elements'
    ? [item.clash ? t('item.clashNote') : t('item.elementsNote'), item.approximate ? t('item.approximateNote') : ''].filter(Boolean).join(' ')
    : item.kind === 'distance' && item.source === 'headroom' ? t('item.headroomNote')
    : item.kind === 'distance' && item.perpendicular ? t('item.perpendicularNote')
    : item.kind === 'area' && !item.planar ? t('item.nonPlanar')
      : item.kind === 'area' && item.source === 'face' ? t('item.fromFace')
        : item.kind === 'point' ? (item.frame === 'model' ? t('item.modelFrame') : t('item.sceneFrame'))
          : null

  const commit = () => p.onRename(draftName.trim() || null)
  const anchors = anchorsLine(item, t, s)
  const checkResult = item.requirement ? checkItem(item, item.requirement, item.kind === 'area' ? item.extrusion ?? null : null) : null
  const check = checkResult && checkResult.status !== 'na' ? checkResult.status : null

  return (
    <li
      data-mid={item.id}
      onMouseEnter={() => p.onHover(true)}
      onMouseLeave={() => p.onHover(false)}
      className={[
        'group mx-1 rounded-[8px] transition-colors [content-visibility:auto] [contain-intrinsic-size:auto_32px]',
        p.selected ? 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--accent)_45%,transparent)]' : 'hover:bg-[var(--surface-2)]',
      ].join(' ')}
    >
      <div role="button" tabIndex={0} onClick={p.onSelect}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onSelect() } }}
        className={['flex items-center gap-2 px-2 cursor-pointer outline-none', p.touch ? 'py-3' : 'py-1.5'].join(' ')}>
        <span className="flex-none" style={{ color: KIND_COLOR[item.kind], opacity: item.visible ? 1 : 0.4 }}><Icon size={14} /></span>
        {p.editing ? (
          <input
            autoFocus
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onBlur={commit}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') p.onCancelRename()
            }}
            maxLength={60}
            className="flex-1 min-w-0 bg-[var(--surface)] border border-[var(--accent)] rounded-[5px] px-1.5 py-0.5 text-[11.5px] text-[var(--text)] outline-none"
          />
        ) : (
          <span className="flex-1 min-w-0" title={t('item.rename')} onDoubleClick={(e) => { e.stopPropagation(); p.onStartRename() }}>
            <span className={['block truncate', p.touch ? 'text-[13px]' : 'text-[11.5px]', item.visible ? 'text-[var(--text-dim)]' : 'text-[var(--text-faint)] line-through'].join(' ')}>{p.name}</span>
            {item.note && !p.selected && <span className={['block truncate text-[var(--text-faint)]', p.touch ? 'text-[11.5px]' : 'text-[10px]'].join(' ')}>{item.note}</span>}
          </span>
        )}
        <span className={['flex-none font-semibold', p.touch ? 'text-[14px]' : 'text-[12px]', 'tabular-nums', item.visible ? 'text-[var(--text)]' : 'text-[var(--text-faint)]'].join(' ')}>
          {formatItemValue(item, s)}
        </span>
        {check && <CheckBadge status={check} title={`${t(`rules.status.${check}`)} · ${formatRequirement(item.requirement!, item, s)}`} />}
      </div>
      {p.selected && (
        <div className="px-2.5 pb-2">
          {details.length > 0 && (
            <div className="rounded-[7px] bg-[var(--surface)] border border-[var(--border)] px-2 py-1">
              {details.map((d) => <DetailRow key={d.label} {...d} />)}
            </div>
          )}
          {item.kind === 'path' && item.route && (
            <RouteDetails item={item} settings={s} busy={!!p.busy} onMode={(m) => p.onRouteMode?.(m)} />
          )}
          {anchors && (
            <p className="mt-1.5 text-[10px] leading-snug text-[var(--text-dim)] flex items-start gap-1">
              <span className="text-[var(--text-faint)] shrink-0">{t('item.on')}</span>
              <span className="min-w-0 break-words">{anchors}</span>
              {(() => { const ck = crossKind(item); return ck && <span className="shrink-0 px-1 rounded bg-[color-mix(in_srgb,var(--accent)_15%,transparent)] text-[var(--accent-2)]">{ck === 'models' ? t('item.crossModel') : ck === 'modelMap' ? t('item.crossModelMap') : t('item.crossMap')}</span> })()}
            </p>
          )}
          {note && <p className="mt-1.5 text-[10px] text-[var(--text-faint)] leading-snug">{note}</p>}
          <MeasureRules item={item} settings={s} onAnnotate={p.onAnnotate} />
          <div className={['mt-1.5 flex items-center', p.touch ? 'gap-1.5' : 'gap-0.5'].join(' ')}>
            <IconButton touch={p.touch} title={t('item.focus')} onClick={p.onFocus}><TargetIcon size={13} /></IconButton>
            <IconButton touch={p.touch} title={item.visible ? t('item.hide') : t('item.show')} onClick={p.onToggleVisible}><EyeIcon size={13} off={!item.visible} /></IconButton>
            <IconButton touch={p.touch} title={t('item.copy')} onClick={p.onCopy}><CopyIcon size={13} /></IconButton>
            <IconButton touch={p.touch} title={t('item.renameAction')} onClick={p.onStartRename}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.5 2.5l3 3-8 8H2.5v-3z" /></svg>
            </IconButton>
            <div className="flex-1" />
            <IconButton touch={p.touch} title={t('item.delete')} onClick={p.onDelete} danger><TrashIcon size={13} /></IconButton>
          </div>
        </div>
      )}
    </li>
  )
}
