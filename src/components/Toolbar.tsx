import React, { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import * as Icons from './Icons'
import { canMeasure } from '../lib/ui/scene-content'
import { LanguageSelector } from './LanguageSelector'
import { CaptureToolbar } from './CaptureToolbar'
import { useEditorStore } from '../stores/editorStore'
import { useValidationStore } from '../stores/validationStore'
import { useDrawingStore } from '../stores/drawingStore'
import { useClashStore } from '../stores/clashStore'
import { useSteelStore } from '../stores/steelStore'
import { steelText } from '../lib/steel/i18n'
import { clashText } from '../lib/clash/i18n'
import { useUIStore } from '../stores/uiStore'
import { haptic } from '../lib/haptics'
import { useSceneStore } from '../stores/sceneStore'
import { lacksIfc, needsIfcText } from '../lib/ifc-availability'
import { useResultForModel, useScoredModelCount } from '../lib/score-scope'
import { ModelScore, scoreColor } from './ModelScore'
import { useDualScreenStore } from '../stores/dualScreenStore'
import { useModelGroups } from '../hooks/useModelGroups'
import { toast } from '../stores/toastStore'
import { useEditorHistory } from '../hooks/useEditorHistory'
import { useValidationRunner } from '../hooks/useValidationRunner'
import { useModelStore }  from '../stores/modelStore'
import { useIdsStore } from '../stores/idsStore'
import { useGeoStore } from '../stores/geoStore'
import { usePresentationStore } from '../stores/presentationStore'
import { isGisEnabled } from '../lib/geo/gis-flag'
import { useSolarStore } from '../stores/solarStore'
import { isSolarEnabled } from '../lib/solar/solar-flag'
import { isFloodEnabled } from '../features/flood/flag'
import { isHazardEnabled } from '../features/hazard/flag'
import { useFloodStore } from '../features/flood/store'
import { loadExportPrefs, prefsToExportOptions } from '../lib/ifc-export-prefs'
import { modelRegistry } from '../lib/model-registry'
import { useCloudAccountStore, isAccountEnabled, openFeatureRequest } from '../stores/cloudAccountStore'
import { MessageSquarePlus, Moon, Sun, Monitor, Search as SearchIcon } from 'lucide-react'
import { useTheme } from '../theme'
import { trackProEntryClick, trackExportClicked, trackMapPanelOpened } from '../lib/analytics'
import { useSceneContent } from '../hooks/useSceneContent'
import { useSceneAnchorStore } from '../stores/sceneAnchorStore'
import { canSetUpMap } from '../lib/loading/add-data-catalogue'

// Account surface (F2) — lazy so @clerk/* stays out of the eager bundle (I-1).
const AccountModal = React.lazy(() => import('./account/AccountModal'))
import { openSketchWithModels } from '../lib/sketch'
import { sketchSources } from '../lib/viewer-sketch-sources'
import {
  exportAsIfc, exportAsGlb, downloadBlob,
  getDiffsForModel,
} from '../lib/diffStore'
import { createLogger } from '../lib/logger'
import type { ViewerAPI } from '../lib/viewer'
import { LoadingIndicator } from './loading'

const log = createLogger('Toolbar')

const SEARCH_KEYS = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K'

interface ToolbarProps {
  /**
   * The bar is narrower than the breakpoints think: one screen of a dual-screen
   * layout, where the viewport is wide but this column is not. Triggers go
   * icon-only (docs/DUAL_SCREEN.md) so every menu stays reachable.
   */
  compact?: boolean
  /** Show "Suggest": App decides with lib/feedback-gate (never in embeds, client mode, tours…). */
  canSuggest?: boolean
  fileName: string | null
  elementCount: number
  loadingState: 'idle' | 'loading' | 'loaded' | 'error'
  canIsolate: boolean
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  onReset: () => void
  onIsolate: () => void
  onUpload: () => void
  onOpenDemoGallery: () => void
  /** "+ Add data" — the hub for scans, video, 3D models, layers and devices. */
  onOpenAddData?: (from: 'toolbar' | 'open_menu' | 'mobile') => void
  /** Open ▾ › Open scene file… — a picked .scene.json, opened straight away. */
  onOpenSceneFile?: (file: File) => void
  onOpenExportModal: () => void
  onOpenEmbed: () => void
  /** Share → Digital-twin scene (SceneShareModal). */
  onOpenScene?: () => void
  onOpenIds: () => void
  /** Version comparison workspace (sets of IFCs across deliveries). */
  onOpenCompare: () => void
  onOpenHelp: () => void
  /** The search box (Ctrl/Cmd+K). Absent where the host gave no room for it. */
  onOpenSearch?: () => void
  /**
   * `compact` (the `embed` preset): the file name and `tools` only. The host
   * application supplies the file and owns sharing and accounts, so Open,
   * Check, View, Tools, Capture, Share, help, account and language are gone.
   */
  variant?: 'full' | 'compact'
  /** False where the page has no place for the tree (an embed without it): its button would do nothing. */
  hasTree?: boolean
  /** The page around it already says which file this is (the workspace): our name and the file's are not said again. */
  named?: boolean
  /** The compact bar's tools. */
  tools?: ReadonlyArray<'validate' | 'measure'>
}

// ── Button component ──────────────────────────────────────────────────────────
// h-[28px] to fit within the 44px structural bar (8px top+bottom breathing room)
const Btn = ({
  icon: Icon, children, onClick, disabled, variant = 'ghost', title,
}: {
  icon?: React.ComponentType<{ size?: number }>
  children?: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: 'ghost' | 'secondary' | 'primary'
  title?: string
}) => {
  const base = 'inline-flex items-center gap-1.5 px-2.5 h-[28px] rounded-[5px] text-[12px] font-medium transition-colors duration-100 whitespace-nowrap select-none min-w-[28px] justify-center'
  const variants = {
    ghost:     'text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] active:opacity-80 disabled:opacity-35 disabled:cursor-not-allowed',
    secondary: 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)] hover:brightness-110 active:brightness-90 disabled:opacity-35 disabled:cursor-not-allowed',
    primary:   'bg-[var(--accent)] text-[var(--accent-contrast)] hover:brightness-110 active:brightness-95 disabled:opacity-35 disabled:cursor-not-allowed',
  }
  return (
    <button onClick={onClick} disabled={disabled} title={title} className={`${base} ${variants[variant]}`}>
      {Icon && <Icon size={13} />}
      {children}
    </button>
  )
}

// ── Grouped dropdown menu ─────────────────────────────────────────────────────
// `data-toolbar-menu` lets a single document-level handler close whichever menu
// is open. The `disabled` prop prevents opening the popover (trigger stays visible
// so the toolbar layout never shifts — items are just not reachable).

type MenuId = 'open' | 'check' | 'view' | 'tools' | 'share'

const CaretSVG = (
  <svg width="8" height="8" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-50 shrink-0">
    <path d="M3 5l4 4 4-4" />
  </svg>
)

function ToolMenu({
  id, openMenu, setOpenMenu, icon, label, title, dot = false, align = 'left', disabled = false, children, split = false,
}: {
  id: MenuId
  openMenu: MenuId | null
  setOpenMenu: (m: MenuId | null) => void
  icon: React.ReactNode
  label?: string
  title?: string
  dot?: boolean
  align?: 'left' | 'right'
  disabled?: boolean
  children: React.ReactNode
  /** Trigger drawn as a caret-only half of a split button. */
  split?: boolean
}) {
  const open = openMenu === id && !disabled
  return (
    <div data-toolbar-menu className="relative shrink-0">
      <button
        data-testid={`toolbar-menu-${id}`}
        onClick={() => { if (!disabled) setOpenMenu(open ? null : id) }}
        disabled={disabled}
        title={title}
        aria-label={label ?? title}
        aria-haspopup="menu"
        aria-expanded={open}
        className={[
          split ? 'relative inline-flex items-center justify-center h-[28px] w-[18px] rounded-[5px]' : 'relative inline-flex items-center gap-1.5 h-[28px] px-2 lg:px-2.5 rounded-[5px]',
          'text-[12px] font-medium transition-colors duration-100 whitespace-nowrap select-none',
          open
            ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)]'
            : disabled
              ? 'text-[var(--text-faint)] cursor-not-allowed border border-transparent'
              : 'text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] border border-transparent',
        ].join(' ')}
      >
        {icon}
        {/* Labels from lg up; below that (iPad portrait, a half-width window)
            the icon + tooltip carry it and the bar never overflows. */}
        {label && <span className="hidden lg:inline">{label}</span>}
        {CaretSVG}
        {dot && !open && !disabled && (
          <span className="absolute top-[5px] right-[5px] w-[4px] h-[4px] rounded-full bg-[var(--accent)]" />
        )}
      </button>
      {open && (
        <div
          role="menu"
          className={[
            'absolute top-full mt-1.5 bg-[var(--surface)] border border-[var(--border-strong)] rounded-[10px] shadow-2xl z-[60] py-1.5 min-w-[224px] max-h-[calc(100dvh-64px)] overflow-y-auto',
            align === 'right' ? 'right-0' : 'left-0',
          ].join(' ')}
        >
          {children}
        </div>
      )}
    </div>
  )
}

function MenuItem({
  icon, label, onClick, active = false, disabled = false, badge, title,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  active?: boolean
  disabled?: boolean
  badge?: number | string
  title?: string
}) {
  return (
    <button
      role="menuitem"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={[
        'w-full flex items-center gap-2.5 px-3 h-[34px] text-[13px] transition-colors disabled:opacity-35 disabled:cursor-not-allowed',
        active
          ? 'text-[var(--text)] bg-[var(--surface-2)]'
          : 'text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]',
      ].join(' ')}
    >
      <span className="w-[16px] flex items-center justify-center shrink-0">{icon}</span>
      <span className="flex-1 text-left whitespace-nowrap">{label}</span>
      {badge !== undefined && (
        <span className="text-[10px] font-mono text-[var(--text-faint)] tabular-nums">{badge}</span>
      )}
      {active && <span className="text-[10px] text-[var(--accent-text)] leading-none">●</span>}
    </button>
  )
}

function MenuDivider() {
  return <div className="my-1 mx-2 h-px bg-[var(--border)]" />
}

// Section heading inside a menu — names the job a group of items does.
function MenuLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3 pt-1.5 pb-1 text-[10px] text-[var(--text-faint)] uppercase tracking-wider font-semibold">
      {children}
    </div>
  )
}

// ── Toolbar zone divider ──────────────────────────────────────────────────────
function ZoneDivider({ className = '' }: { className?: string }) {
  return <div className={`w-px h-5 bg-[var(--border)] shrink-0 mx-1.5 lg:mx-2.5 ${className}`} />
}

// ─────────────────────────────────────────────────────────────────────────────

export default function Toolbar({
  compact = false, canSuggest = false, fileName, elementCount, loadingState, canIsolate,
  viewerApiRef, onReset, onIsolate, onUpload, onOpenDemoGallery, onOpenAddData, onOpenSceneFile, onOpenExportModal, onOpenEmbed, onOpenScene, onOpenIds, onOpenCompare, onOpenHelp, onOpenSearch,
  variant = 'full', tools = ['validate', 'measure'], hasTree = true, named = false,
}: ToolbarProps) {
  const { t, i18n } = useTranslation('toolbar')
  const { t: tCommon } = useTranslation('common')
  const { t: tTour } = useTranslation('tour')
  const { t: tLayers } = useTranslation('layers')
  const { t: tClient } = useTranslation('client')
  const { t: tPro } = useTranslation('pro')
  const { t: tViewer } = useTranslation('viewer')
  const { mode: themeMode, setMode: setThemeMode } = useTheme()
  const themeLabel = t('theme.toggle', {
    mode: themeMode === 'light' ? t('theme.light') : themeMode === 'system' ? t('theme.system') : t('theme.dark'),
  })
  const dualStatus = useDualScreenStore((s) => s.status)
  const setDualPref = useDualScreenStore((s) => s.setPref)

  // Account (F2) — button only exists when a Clerk key is configured. The
  // open/close flag lives in the store so pickers/upsells can open it too.
  const accountEnabled = isAccountEnabled()
  const accountStatus = useCloudAccountStore((s) => s.status)
  const accountOpen = useCloudAccountStore((s) => s.accountModalOpen)
  const setAccountOpen = useCloudAccountStore((s) => s.setAccountModalOpen)

  // Menu gates follow what is in the scene, not whether validation is idle.
  const content = useSceneContent()
  const sceneAnchored = useSceneAnchorStore((s) => s.anchor !== null)

  const statusColor = loadingState === 'loaded' ? 'var(--ok)'     :
                      loadingState === 'error'  ? 'var(--danger)' : 'var(--warn)'
  const statusLabel = loadingState === 'loading' ? t('status.loading') :
                      loadingState === 'loaded'  ? t('status.loaded')  :
                      loadingState === 'error'   ? t('status.error')   : ''

  const { diffs, canUndo, canRedo } = useEditorStore()
  const { undo, redo }              = useEditorHistory()
  const { validationMode, toggleValidationMode } = useValidationStore()

  const drawingsOpen = useDrawingStore((s) => s.panelOpen)
  const clashOpen = useClashStore((s) => s.open)
  const steelOpen = useSteelStore((s) => s.open)
  const setDrawingsOpen = useDrawingStore((s) => s.setPanelOpen)
  const {
    treeVisible, setTreeVisible, openSidebarLegend, scenePanelOpen, toggleScenePanel,
    measurementPanelOpen, toggleMeasurementPanel, activeMeasurementTool,
    clipPanelOpen, toggleClipPanel, clipPlaneCount,
    plansPanelOpen, togglePlansPanel, activePlanViewId,
    setClientMode,
  } = useUIStore()
  const { models: sceneModels } = useSceneStore()
  // Phones name the scene by its project ("Torre Poblenou") when the IFC says
  // one, not by a file code ("BCN-IVO-ZZ-XX-M3-Z-0002"). Same grouping the
  // Scene panel shows, so the capsule and the panel it opens agree.
  const activeModelId = useSceneStore((s) => s.activeModelId)
  const { groups: modelGroups, groupIdOf } = useModelGroups()
  const activeGroup = activeModelId ? modelGroups.find((g) => g.id === groupIdOf[activeModelId]) : undefined
  const stripExt = (n: string): string => n.replace(/\.(ifc|ifczip|ifcxml)$/i, '')
  const projectLabel = activeGroup && activeGroup.label
    && stripExt(activeGroup.label) !== stripExt(fileName ?? '') ? activeGroup.label : null
  const geoPanelOpen  = useGeoStore((s) => s.panelOpen)
  const mapModeOn     = useGeoStore((s) => s.mapMode === 'on')
  const tourMode         = usePresentationStore((s) => s.mode)
  const setTourRecording = usePresentationStore((s) => s.setRecording)
  const toggleGeoPanel = (via: 'toolbar' | 'tools_menu' = 'tools_menu'): void => {
    const s = useGeoStore.getState()
    if (!s.panelOpen) trackMapPanelOpened({ via })
    s.setPanelOpen(!s.panelOpen)
  }
  const solarPanelOpen = useSolarStore((s) => s.panelOpen)
  const solarActive    = useSolarStore((s) => s.active)
  const toggleSolarPanel = (): void => {
    const s = useSolarStore.getState()
    s.setPanelOpen(!s.panelOpen)
  }
  const floodPanelOpen = useFloodStore((s) => s.panelOpen)
  const floodRunning   = useFloodStore((s) => s.status === 'running')
  const toggleFloodPanel = (): void => {
    const s = useFloodStore.getState()
    s.setPanelOpen(!s.panelOpen)
  }
  const {
    run: runValidation, cancel: cancelValidation, canRun, isRunning, status: validationStatus,
    issueCount, hasIssues, progress: validationProgress,
  } = useValidationRunner()

  // A converted model came without its IFC: what reads it is disabled, with the reason.
  const activeLacksIfc = lacksIfc(activeModelId ?? sceneModels[0]?.id)
  // Beside a model's name, only that model's own score.
  const activeResult = useResultForModel(activeModelId ?? sceneModels[0]?.id)
  const qualityScore = activeLacksIfc ? null : activeResult?.qualityScore ?? null
  // The pill stands for the panel: with several scored models it is the joint score
  // the panel shows, and it says how many it covers. The active model's own score
  // then goes beside its name, and every model's in the pill's tooltip.
  const scoredModels = useScoredModelCount()
  const jointResult = useValidationStore((s) => s.result)
  const ownScores = useValidationStore((s) => s.cachedResultsByModel)
  const joint = scoredModels > 1 ? jointResult : null
  const pillScore = joint ? joint.qualityScore ?? null : qualityScore
  const pillScope = joint ? t('mobileBar.models', { count: scoredModels }) : null
  const activeName = sceneModels.length > 1 ? sceneModels.find((m) => m.id === (activeModelId ?? sceneModels[0]?.id))?.fileName : undefined
  const pillTitle = joint
    ? [`${pillScope} · Health Score: ${pillScore}/100`, ...sceneModels.flatMap((m) => (ownScores[m.id] ? [`${m.fileName}: ${ownScores[m.id].qualityScore}/100`] : []))].join('\n')
    : `${activeName ? `${activeName} · ` : ''}Health Score: ${qualityScore}/100`
  const activeErrors = (joint ?? activeResult)?.stats.errors ?? 0
  const activeIssues = (joint ?? activeResult)?.stats.total ?? 0
  const NameScore = joint && !isRunning ? <ModelScore modelId={activeModelId ?? sceneModels[0]?.id} fileName={activeName} /> : null

  const [openMenu, setOpenMenu]   = useState<MenuId | null>(null)
  const sceneInputRef = useRef<HTMLInputElement>(null)
  const [exporting, setExporting] = useState(false)

  // Close menu on outside click or Escape
  useEffect(() => {
    if (!openMenu) return
    const onDown = (e: MouseEvent): void => {
      if (!(e.target as Element).closest?.('[data-toolbar-menu]')) setOpenMenu(null)
    }
    // preventDefault: the panel registry's Escape handler skips handled
    // events, so Escape closes only the menu, not the panel behind it.
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); setOpenMenu(null) } }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openMenu])

  // Single-model IFC export
  const handleExportIfc = async (): Promise<void> => {
    setExporting(true); setOpenMenu(null)
    try {
      const model = sceneModels[0]
      if (!model) throw new Error('No model is loaded')
      const buffer = modelRegistry.getBuffer(model.id)
      if (!buffer || buffer.byteLength === 0) {
        throw new Error(
          'IFC source buffer is unavailable. ' +
          'This happens when the model was loaded from a fragments-only cache entry. ' +
          'Reload the original .ifc file to export it.',
        )
      }
      const modelDiffs = getDiffsForModel(model.id)
      // The SAME header preferences the export dialog uses. This is the quick
      // path from the toolbar menu and it is the one most people take — leaving
      // it unstamped would mean the setting only applied when you happened to
      // export the long way round.
      const bytes = await exportAsIfc(buffer, modelDiffs, prefsToExportOptions(loadExportPrefs()))
      const stem  = model.fileName.replace(/\.ifc$/i, '')
      await downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/x-step' }), `${stem}-exported.ifc`)
      trackExportClicked({ format: 'ifc', model_count: sceneModels.length, source: 'toolbar' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      log.error('IFC export failed:', msg)
      toast(t('exportFailed', { message: msg }), 'error')
    }
    finally { setExporting(false) }
  }

  const handleExportGlb = async (): Promise<void> => {
    setExporting(true); setOpenMenu(null)
    try {
      const model = sceneModels[0]
      if (!model) throw new Error('No model is loaded')
      if (!viewerApiRef.current) throw new Error('Viewer is not ready')
      const obj = viewerApiRef.current.getModelObject(model.id)
      if (!obj) throw new Error('Model object not found in the 3D scene — it may have been removed.')
      // The fragments model too: the scene object's vertex arrays live on the
      // GPU only, so the exporter reads the geometry back through the library.
      const blob = await exportAsGlb(obj, viewerApiRef.current.getFragmentsModel(model.id))
      const stem = model.fileName.replace(/\.ifc$/i, '')
      await downloadBlob(blob, `${stem}.glb`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      log.error('GLB export failed:', msg)
      toast(t('exportGlbFailed', { message: msg }), 'error')
    }
    finally { setExporting(false) }
  }

  // ── SVG assets (unchanged) ────────────────────────────────────────────────
  const ValidateSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
      <path d="M2 2h10v2H2zM2 6h7v2H2zM2 10h4v2H2z" opacity="0.6"/>
      <path d="M10 8l3 2-3 2V8z" />
    </svg>
  )
  const SpinSVG = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" className="animate-spin opacity-70">
      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
      <path d="M12 2a10 10 0 0 1 7.07 2.93" />
    </svg>
  )
  const TreeSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" className="opacity-80">
      <rect x="1" y="1" width="4" height="12" rx="1" opacity="0.5" />
      <rect x="7" y="1" width="6" height="3" rx="1" />
      <rect x="7" y="5.5" width="6" height="3" rx="1" />
      <rect x="7" y="10" width="6" height="3" rx="1" />
    </svg>
  )
  const LegendSVG = (size = 14) => (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="currentColor" className="opacity-80">
      <rect x="1" y="2" width="4" height="3" rx="0.8" />
      <rect x="1" y="6" width="4" height="3" rx="0.8" opacity="0.65" />
      <rect x="1" y="10" width="4" height="2.5" rx="0.8" opacity="0.4" />
      <rect x="7" y="2.5" width="6" height="1.5" rx="0.75" opacity="0.5" />
      <rect x="7" y="6.5" width="5" height="1.5" rx="0.75" opacity="0.5" />
      <rect x="7" y="10.5" width="4" height="1.5" rx="0.75" opacity="0.5" />
    </svg>
  )
  const UndoSVG = (size = 14) => (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="currentColor">
      <path d="M4 3L1 6l3 3V7c2.5 0 4.5 1 5.5 3-.5-3-2.5-5-5.5-5V3z" />
    </svg>
  )
  const RedoSVG = (size = 14) => (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="currentColor" style={{ transform: 'scaleX(-1)' }}>
      <path d="M4 3L1 6l3 3V7c2.5 0 4.5 1 5.5 3-.5-3-2.5-5-5.5-5V3z" />
    </svg>
  )
  const DownloadSVG = (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M6.5 1v7M3.5 5.5l3 3.5 3-3.5M1 10v2h11v-2" />
    </svg>
  )
  const SceneSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" className="opacity-80">
      <rect x="1" y="1" width="5.5" height="5.5" rx="1" opacity="0.6"/>
      <rect x="7.5" y="1" width="5.5" height="5.5" rx="1" opacity="0.6"/>
      <rect x="1" y="7.5" width="5.5" height="5.5" rx="1" opacity="0.6"/>
      <rect x="7.5" y="7.5" width="5.5" height="5.5" rx="1"/>
    </svg>
  )
  const SketchSVG = (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 13l1-3 7-7 2 2-7 7-3 1z" />
    </svg>
  )
  const SplitSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="1" y="2" width="5" height="10" rx="1" /><rect x="8" y="2" width="5" height="10" rx="1" />
    </svg>
  )
  const MeasureSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="5" width="12" height="4" rx="1" />
      <line x1="3" y1="5" x2="3" y2="3" /><line x1="6" y1="5" x2="6" y2="4" />
      <line x1="9" y1="5" x2="9" y2="4" /><line x1="12" y1="5" x2="12" y2="3" />
    </svg>
  )
  const SectionSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M1 7h12M4 3l6 8M10 3l-6 8" opacity="0.4"/>
      <line x1="1" y1="7" x2="13" y2="7"/>
    </svg>
  )
  const PlansSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <rect x="1" y="1" width="12" height="12" rx="1"/>
      <line x1="1" y1="5" x2="13" y2="5"/><line x1="1" y1="9" x2="13" y2="9"/>
      <line x1="5" y1="5" x2="5" y2="13"/>
    </svg>
  )
  const MapSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7" cy="7" r="5.5" />
      <path d="M1.5 7h11M7 1.5c1.8 1.6 2.6 3.4 2.6 5.5S8.8 10.9 7 12.5C5.2 10.9 4.4 9.1 4.4 7S5.2 3.1 7 1.5z" />
    </svg>
  )
  const TourSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="3" cy="11" r="1.6" /><circle cx="11" cy="3" r="1.6" />
      <path d="M4.4 9.8C6.5 8.5 7.5 5.5 9.6 4.2" strokeDasharray="2 1.4" />
    </svg>
  )
  const SunSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7" cy="7" r="3" />
      <path d="M7 0.8v1.6M7 11.6v1.6M0.8 7h1.6M11.6 7h1.6M2.6 2.6l1.2 1.2M10.2 10.2l1.2 1.2M11.4 2.6l-1.2 1.2M3.8 10.2l-1.2 1.2" />
    </svg>
  )
  const FloodSVG = (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8.2a2.3 2.3 0 01-.2-4.6 3.2 3.2 0 016.1.9 2 2 0 01-.1 3.7" />
      <path d="M5 10.3l-.6 1.5M7.4 10l-.6 1.5M9.8 10.3l-.6 1.5" />
    </svg>
  )
  const ViewMenuSVG = (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="1.5" width="12" height="11" rx="1.5"/>
      <line x1="5" y1="1.5" x2="5" y2="12.5"/>
    </svg>
  )
  const ToolsMenuSVG = (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.2 2.3a2.6 2.6 0 0 0-3 3.4L2 9.9l1.6 1.6 4.2-4.2a2.6 2.6 0 0 0 3.4-3l-1.7 1.7-1.3-1.3 1.7-1.7z"/>
    </svg>
  )
  const OverlaySVG = (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 7c1.5-3 3.5-4.5 6-4.5S11.5 4 13 7c-1.5 3-3.5 4.5-6 4.5S2.5 10 1 7z"/>
      <circle cx="7" cy="7" r="1.8" fill="currentColor" stroke="none" opacity="0.7"/>
    </svg>
  )

  // Active-state dots on collapsed menu triggers
  const viewActive  = scenePanelOpen
  const toolsActive =
    measurementPanelOpen || clipPanelOpen || plansPanelOpen || geoPanelOpen ||
    solarPanelOpen || activeMeasurementTool !== 'none' || clipPlaneCount > 0 ||
    !!activePlanViewId || mapModeOn

  // Issue count chip (reused in two places)
  const IssueChip = activeIssues > 0 && !isRunning ? (
    <span
      className="px-1.5 py-0.5 text-[11px] font-normal rounded leading-none tabular-nums shrink-0"
      style={{
        background: `color-mix(in srgb, ${activeErrors > 0 ? 'var(--danger)' : 'var(--warning)'} 12%, var(--bg-surface))`,
        color:      activeErrors > 0 ? 'var(--danger)' : 'var(--warning)',
      }}
    >
      {activeErrors > 0 ? `${activeErrors}E` : activeIssues}
    </span>
  ) : null

  // The hero action with its result attached — one glance answers "how is
  // this model doing?". Shared by both bars.
  const ValidatePill = (
    <div
      className={[
        'flex items-center h-[28px] rounded-[6px]',
        pillScore !== null && !isRunning ? 'bg-[var(--surface-2)] border border-[var(--border)]' : '',
      ].join(' ')}
    >
      <Btn
        onClick={isRunning ? cancelValidation : () => void runValidation(undefined, undefined, true)}
        disabled={!isRunning && (!canRun || activeLacksIfc)}
        variant={(canRun && !activeLacksIfc) || isRunning ? 'primary' : 'ghost'}
        title={isRunning ? t('cancelValidation') : activeLacksIfc ? needsIfcText() : validationStatus === 'error' ? t('validationFailed') : t('runValidation')}
      >
        {isRunning ? SpinSVG : ValidateSVG}
        {isRunning
          ? (validationProgress > 0 ? t('validationProgress', { progress: validationProgress }) : t('validating'))
          : validationStatus === 'error' ? t('retry') : t('validate')}
      </Btn>
      {pillScore !== null && !isRunning && (
        <div data-testid="pill-score" className="flex items-center gap-1.5 pl-2 pr-2" title={pillTitle}>
          <span aria-hidden className="w-[6px] h-[6px] rounded-full shrink-0" style={{ background: scoreColor(pillScore) }} />
          <span className="text-[13px] font-semibold tabular-nums leading-none text-[var(--text-primary)]">
            {pillScore}
          </span>
          {/* The words where the bar has room for them; the count always, and the words in the tooltip. */}
          {pillScope && <span data-testid="pill-scope" className="inline-flex items-center gap-1 text-[11px] whitespace-nowrap text-[var(--text-dim)]">
            <Icons.Layers size={11} className="2xl:hidden" /><span className="2xl:hidden">{scoredModels}</span><span className="hidden 2xl:inline">{pillScope}</span>
          </span>}
          {joint ? <span className="hidden 2xl:inline-flex">{IssueChip}</span> : IssueChip}
        </div>
      )}
    </div>
  )

  if (variant === 'compact') {
    return (
      // Inside a host application (`ui: 'embed'`): what the model is, and the
      // tools the host allowed. Same height and surface as the full bar, and
      // the same at every width — there is too little here to float.
      <div className="relative flex items-center gap-2 h-[44px] bg-[var(--surface)] border-b border-[var(--border)] pl-3 pr-2 select-none shrink-0">
        {isRunning && (
          <div className="absolute bottom-0 left-0 right-0 h-[2px] overflow-hidden pointer-events-none">
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(validationProgress, 8)}%` }}
            />
          </div>
        )}
        <Icons.Logo size={18} className="shrink-0" />
        <span className="text-[12px] font-mono text-[var(--text-dim)] truncate min-w-0" title={fileName ?? undefined}>
          {fileName ?? tCommon('file.noFileLoaded')}
        </span>
        {NameScore}
        <div className="flex-1 min-w-[8px]" />
        {tools.includes('measure') && (
          <Btn
            onClick={toggleMeasurementPanel}
            disabled={!canMeasure(content)}
            variant={measurementPanelOpen ? 'secondary' : 'ghost'}
            title={t('measure')}
          >
            {MeasureSVG}
            <span className="max-sm:hidden">{t('measure')}</span>
          </Btn>
        )}
        {tools.includes('validate') && ValidatePill}
      </div>
    )
  }

  return (
    // Structural bar — not floating. Takes space in the flex column.
    // bg-[var(--surface)] + border-b gives the same treatment as VS Code / Linear.
    // No glass, no rounded pill containers, no pointer-events trick.
    // Phones: no bar at all. The scene runs edge to edge under two floating
    // glass capsules (model on the left, score + capture on the right); the
    // root becomes a click-through layer and only the capsules take touches.
    <div data-testid="toolbar" className="relative flex items-center h-[44px] bg-[var(--surface)] border-b border-[var(--border)] pl-3 pr-2 select-none shrink-0
      max-md:h-auto max-md:bg-transparent max-md:border-b-0 max-md:gap-2 max-md:px-2.5 max-md:pt-[calc(env(safe-area-inset-top,0px)+8px)] max-md:pointer-events-none">

      {/* ── Full-width validation progress track ──────────────────────────────
          Sits at the absolute bottom edge of the 44px bar. During `isRunning`
          the user always knows validation is in progress, regardless of where
          they're looking. Indeterminate (sweep) when progress === 0, determinate
          otherwise. */}
      {isRunning && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] overflow-hidden pointer-events-none max-md:hidden">
          {validationProgress > 0 ? (
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
              style={{ width: `${validationProgress}%` }}
            />
          ) : (
            <div className="relative h-full w-full bg-[var(--accent)]/15">
              <div className="absolute h-full w-[35%] bg-[var(--accent)]/75 animate-toolbar-sweep" />
            </div>
          )}
        </div>
      )}

      {/* ══ LAYOUT ═══════════════════════════════════════════════════════════
          Reads left → right as the session does:
            identity · Open ▾ · + Add data · Validate [score] · Check ▾   ···   View ▾ · Tools ▾ · Capture ▾ │ Share ▾ · ? · account · lang
          One filled button (Validate). Everything else is a named menu whose
          label says what job it does, so nothing is an unexplained icon.
          Labels show from lg (1024px) up; md–lg keeps icon + caret + tooltip,
          so an iPad in portrait or a half-width window never overflows.    */}

      {/* ── Identity + model context ───────────────────────────────────────── */}
      <div className="flex items-center gap-2 min-w-0 shrink overflow-hidden max-md:hidden">
        {!named && <><Icons.Logo size={18} className="shrink-0" />
        {/* Name on phones without a model and on wide screens; with a model the
            phone shows the file name instead (status lives in the dot). Below
            2xl the open file wins over our own name: both do not fit, and they
            used to run under the Open button. */}
        <span className={`text-[12px] font-semibold tracking-tight text-[var(--text)] whitespace-nowrap hidden xs:inline md:hidden ${fileName ? 'max-md:!hidden 2xl:inline' : 'xl:inline'}`}>
          IFC Validator
        </span>
        {fileName && (
          <span className="md:hidden text-[12px] text-[var(--text-dim)] truncate min-w-0 max-w-[40vw]">{fileName}</span>
        )}
        <div className={`hidden ${compact ? '' : 'lg:flex'} items-center gap-1.5 min-w-0`} title={fileName ?? undefined}>
          {loadingState !== 'idle' && (
            <span className="w-[5px] h-[5px] rounded-full shrink-0" style={{ background: statusColor }} />
          )}
          <span className="text-[11px] font-mono text-[var(--text-faint)] truncate max-w-[120px] xl:max-w-[200px]">
            {fileName ?? tCommon('file.noFileLoaded')}
          </span>
          {/* Narrower, the name needs the room: the model list has the score of each. */}
          <span className="hidden 2xl:inline-flex">{NameScore}</span>
          {loadingState === 'loaded' && elementCount > 0 && (
            <span className="text-[11px] font-mono text-[var(--text-faint)] shrink-0 hidden 2xl:inline">
              · {elementCount.toLocaleString()}
            </span>
          )}
        </div></>}
        {/* Background loads: "Loading 3 models · 68%" — opens the Loading
            Center. Renders nothing while nothing is loading. */}
        <div className="hidden md:flex min-w-0"><LoadingIndicator variant="toolbar" /></div>
      </div>

      {!named && <ZoneDivider className="hidden md:block" />}

      {/* ── Bring data in: Open ▾ (split) · + Add data ─────────────────────────
          Open is the IFC door: one click to the IFC review. Its caret adds
          the demo gallery and scene files. Every other kind of data has one
          labelled, always-enabled door next to it: + Add data (the hub). */}
      <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center shrink-0`}>
        <button
          onClick={onUpload}
          title={t('openFile')}
          aria-label={t('openFile')}
          className="inline-flex items-center gap-1.5 h-[28px] pl-2 pr-1.5 lg:pl-2.5 rounded-[5px] text-[12px] font-medium whitespace-nowrap text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] transition-colors duration-100"
        >
          <Icons.Upload size={14} />
          <span className="hidden lg:inline">{t('open')}</span>
        </button>
        <ToolMenu
          id="open" openMenu={openMenu} setOpenMenu={setOpenMenu}
          icon={null} title={t('menu.openTooltip')} split
        >
          <MenuItem icon={<Icons.Upload size={15} />} label={t('menu.openIfc')}
            onClick={() => { onUpload(); setOpenMenu(null) }} />
          <MenuItem icon={<Icons.Layers size={15} />} label={t('demo')}
            onClick={() => { onOpenDemoGallery(); setOpenMenu(null) }} />
          {onOpenSceneFile && (
            <MenuItem icon={<Icons.Globe size={15} />} label={t('menu.openScene')}
              onClick={() => { setOpenMenu(null); sceneInputRef.current?.click() }} />
          )}
          {onOpenAddData && (
            <>
              <MenuDivider />
              <MenuItem icon={<Icons.Plus size={15} />} label={`${t('menu.addData')}…`}
                onClick={() => { setOpenMenu(null); onOpenAddData('open_menu') }} />
            </>
          )}
        </ToolMenu>
      </div>
      {/* Outside every ToolMenu: a menu unmounts on close, taking its input
          (and the pending pick) with it. */}
      <input
        ref={sceneInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.currentTarget.value = ''
          if (file) onOpenSceneFile?.(file)
        }}
      />
      {onOpenAddData && (
        <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center shrink-0 ml-1 lg:ml-1.5`}>
          <button
            type="button"
            data-testid="toolbar-add-data"
            onClick={() => onOpenAddData('toolbar')}
            title={t('menu.addDataTooltip')}
            aria-label={t('menu.addData')}
            aria-haspopup="dialog"
            className="inline-flex items-center justify-center gap-1.5 h-[28px] min-w-[28px] px-1.5 xl:px-2.5 rounded-[5px] text-[12px] font-medium whitespace-nowrap bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)] hover:brightness-110 active:brightness-90 transition-colors duration-100"
          >
            <Icons.Plus size={14} strokeWidth={2} className="text-[var(--accent-text)]" />
            <span className="hidden xl:inline">{t('menu.addData')}</span>
          </button>
        </div>
      )}

      {/* ── Validate — the hero action, with its result attached ──────────────
          The score and issue count sit on the same pill as the button that
          produced them: one glance answers "how is this model doing?". */}
      <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center shrink-0 ml-1 lg:ml-1.5`}>
        {ValidatePill}
      </div>

      {/* ── Check ▾ — everything that reads the model against a standard ──── */}
      <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center shrink-0 ml-0.5 lg:ml-1`}>
        <ToolMenu
          id="check" openMenu={openMenu} setOpenMenu={setOpenMenu}
          icon={<Icons.Shield size={14} />} label={t('menu.check')} title={t('menu.checkTooltip')}
          dot={validationMode}
        >
          <MenuItem icon={OverlaySVG} label={t('menu.issuesIn3d')} active={validationMode}
            disabled={!hasIssues}
            badge={hasIssues && !isRunning && !validationMode ? issueCount : undefined}
            onClick={() => {
              if (!validationMode && useIdsStore.getState().highlightMode) {
                useIdsStore.getState().setHighlightMode(false)
              }
              toggleValidationMode()
              setOpenMenu(null)
            }} />
          <MenuDivider />
          <MenuItem icon={<Icons.Shield size={15} />} label={t('menu.idsCheck')} disabled={!canRun || activeLacksIfc}
            title={activeLacksIfc ? needsIfcText() : undefined}
            onClick={() => { onOpenIds(); setOpenMenu(null) }} />
          <MenuItem icon={<Icons.GitCompare size={15} />} label={t('menu.compareVersions')}
            onClick={() => { onOpenCompare(); setOpenMenu(null) }} />
        </ToolMenu>
      </div>

      {/* ── Compare — what is on screen with another version ──────────────── */}
      {sceneModels.length > 0 && (
        <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center shrink-0 ml-0.5 lg:ml-1`}>
          <button type="button" data-testid="toolbar-compare" onClick={onOpenCompare} title={t('menu.compareVersions')} aria-label={t('menu.compareVersions')} aria-haspopup="dialog"
            className="inline-flex items-center justify-center gap-1.5 h-[28px] min-w-[28px] px-1.5 rounded-[5px] text-[12px] font-medium whitespace-nowrap text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] transition-colors duration-100">
            <Icons.GitCompare size={14} />
            <span className="hidden xl:inline">{t('menu.compareVersions')}</span>
          </button>
        </div>
      )}

      {/* Flex spacer — pushes the workspace menus to the far end */}
      <div className="flex-1 min-w-[8px] hidden md:block" />

      {/* ── Workspace: View ▾ · Tools ▾ · Capture ▾ ───────────────────────────
          Always rendered (no layout shift when a model loads). The gates
          follow scene content, NOT the validation run (auto-validate used to
          grey these out right after every load): View opens for any content
          (a scan-only scene has a Scene list), Tools and Share need an IFC. */}
      <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center gap-0.5 shrink-0`}>
        <ToolMenu
          id="view" openMenu={openMenu} setOpenMenu={setOpenMenu}
          icon={ViewMenuSVG} label={t('view')} title={t('viewMenu')}
          dot={viewActive} disabled={!content.any} align="right"
        >
          <MenuLabel>{t('menu.navigate')}</MenuLabel>
          {hasTree && <MenuItem icon={TreeSVG} label={t('tree')} active={treeVisible} disabled={content.models === 0}
            onClick={() => { setTreeVisible(!treeVisible); setOpenMenu(null) }} />}
          {dualStatus.canSplit && (
            <MenuItem icon={SplitSVG} label={tViewer('dualScreen.menu')} active={dualStatus.active}
              onClick={() => {
                setDualPref(dualStatus.active ? 'off' : dualStatus.hardware ? 'auto' : 'split')
                setOpenMenu(null)
              }} />
          )}
          <MenuItem icon={SketchSVG} label={tViewer('dualScreen.sketch')}
            onClick={() => {
              setOpenMenu(null)
              void openSketchWithModels(sketchSources(viewerApiRef.current, sceneModels)).catch((err: unknown) => {
                toast(t('exportGlbFailed', { message: err instanceof Error ? err.message : String(err) }), 'error')
              })
            }} />
          <MenuItem icon={SceneSVG} label={t('scene')} active={scenePanelOpen}
            badge={sceneModels.length > 0 ? sceneModels.length : undefined}
            onClick={() => { toggleScenePanel(); setOpenMenu(null) }} />
          <MenuItem icon={LegendSVG(15)} label={t('legend')} disabled={content.models === 0}
            onClick={() => { openSidebarLegend(); setOpenMenu(null) }} />
          <MenuItem icon={<Icons.Isolate size={15} />} label={t('isolate')} disabled={!canIsolate}
            onClick={() => { onIsolate(); setOpenMenu(null) }} />
          <MenuItem icon={<Icons.Reset size={15} />} label={t('resetCamera')}
            onClick={() => { onReset(); setOpenMenu(null) }} />
          <MenuDivider />
          <MenuLabel>{t('menu.edit')}</MenuLabel>
          <MenuItem icon={UndoSVG(15)} label={t('undo')} disabled={!canUndo} badge="Ctrl+Z"
            onClick={() => { undo(); setOpenMenu(null) }} />
          <MenuItem icon={RedoSVG(15)} label={t('redo')} disabled={!canRedo} badge="Ctrl+⇧+Z"
            onClick={() => { redo(); setOpenMenu(null) }} />
        </ToolMenu>
        <ToolMenu
          id="tools" openMenu={openMenu} setOpenMenu={setOpenMenu}
          icon={ToolsMenuSVG} label={t('tools')} title={t('toolsMenu')}
          // A slope-hazard study needs no model (a KMZ and the map's relief):
          // the map and the flood panel open on an empty scene then.
          dot={toolsActive} disabled={!canMeasure(content) && !isHazardEnabled()} align="right"
        >
          <MenuLabel>{t('menu.inspect')}</MenuLabel>
          <MenuItem icon={MeasureSVG} label={t('measure')} active={measurementPanelOpen}
            badge={activeMeasurementTool !== 'none' ? '●' : undefined} disabled={!canMeasure(content)}
            onClick={() => { toggleMeasurementPanel(); setOpenMenu(null) }} />
          <MenuItem icon={SectionSVG} label={t('section')} active={clipPanelOpen}
            badge={clipPlaneCount > 0 ? clipPlaneCount : undefined} disabled={content.models === 0}
            onClick={() => { toggleClipPanel(); setOpenMenu(null) }} />
          <MenuItem icon={PlansSVG} label={t('plans')} active={plansPanelOpen} disabled={content.models === 0}
            badge={activePlanViewId ? '●' : undefined}
            onClick={() => { togglePlansPanel(); setOpenMenu(null) }} />
          <MenuItem icon={PlansSVG} label={t('drawings')} active={drawingsOpen}
            onClick={() => { setDrawingsOpen(!drawingsOpen); setOpenMenu(null) }} />
          <MenuItem icon={SectionSVG} label={steelText(i18n.language, 'title')} active={steelOpen} disabled={content.models === 0}
            onClick={() => { useSteelStore.getState().setOpen(!steelOpen); setOpenMenu(null) }} />
          <MenuItem icon={SectionSVG} label={clashText(i18n.language, 'title')} active={clashOpen} disabled={content.models === 0}
            badge="Pro" onClick={() => { useClashStore.getState().setOpen(!clashOpen); setOpenMenu(null) }} />
          {(isGisEnabled() || isSolarEnabled() || isFloodEnabled()) && (
            <>
              <MenuDivider />
              <MenuLabel>{t('menu.context')}</MenuLabel>
            </>
          )}
          {isGisEnabled() && (
            <MenuItem icon={MapSVG} label={t('map')} active={geoPanelOpen || mapModeOn}
              badge={mapModeOn ? '●' : undefined}
              onClick={() => { toggleGeoPanel(); setOpenMenu(null) }} />
          )}
          {isSolarEnabled() && (
            <MenuItem icon={SunSVG} label={t('sun')} active={solarPanelOpen || solarActive}
              badge={solarActive ? '●' : undefined}
              onClick={() => { toggleSolarPanel(); setOpenMenu(null) }} />
          )}
          {isFloodEnabled() && (
            <MenuItem icon={FloodSVG} label={t('flood')} active={floodPanelOpen || floodRunning}
              badge={floodRunning ? '●' : undefined}
              onClick={() => { toggleFloodPanel(); setOpenMenu(null) }} />
          )}
        </ToolMenu>
      </div>
      {/* Map — its own button once a model is open, so the 3D site (terrain,
          OpenStreetMap city, Presentation look) is found without the Tools
          menu. Desktop only; phones keep it in Tools. */}
      {isGisEnabled() && canSetUpMap(content.models, sceneAnchored) && (
        <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center shrink-0 ml-1`}>
          <button
            type="button"
            data-testid="toolbar-map"
            onClick={() => { toggleGeoPanel('toolbar'); setOpenMenu(null) }}
            title={t('map')}
            aria-label={t('map')}
            aria-pressed={geoPanelOpen || mapModeOn}
            className={`inline-flex items-center justify-center gap-1.5 h-[28px] min-w-[28px] px-1.5 xl:px-2.5 rounded-[5px] text-[12px] font-medium whitespace-nowrap border transition-colors duration-100 ${geoPanelOpen || mapModeOn ? 'bg-[var(--surface-3,var(--surface-2))] text-[var(--text)] border-[var(--accent)]' : 'bg-transparent text-[var(--text-dim)] border-transparent hover:bg-[var(--surface-2)] hover:text-[var(--text)]'}`}
          >
            {MapSVG}
            <span className="hidden xl:inline">{t('map')}</span>
          </button>
        </div>
      )}
      {/* Screenshot, replay, studios and background — one menu on desktop,
          plain buttons on phones. Owns the replay buffer and the capture /
          studio modals, so it stays mounted at every width. */}
      <div className={`${compact ? 'tb-icons ' : ''}contents md:flex md:items-center md:ml-0.5`}>
        <CaptureToolbar viewerApiRef={viewerApiRef} variant="menu" />
      </div>

      <ZoneDivider className="hidden md:block" />

      {/* ── Share ▾ — every way the work leaves this tab ──────────────────────
          Accent border while the model has unsaved edits (diffs > 0), so
          pending changes are visible without a notification. */}
      <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center shrink-0`}>
        <ToolMenu
          id="share" openMenu={openMenu} setOpenMenu={setOpenMenu}
          icon={
            <span className="relative inline-flex">
              {DownloadSVG}
              {diffs.length > 0 && (
                <span className="absolute -top-[5px] -right-[7px] min-w-[13px] h-[13px] px-[3px] text-[8px] font-mono rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] leading-[13px] text-center tabular-nums">
                  {diffs.length}
                </span>
              )}
            </span>
          }
          label={t('menu.share')} title={t('menu.shareTooltip')}
          disabled={content.models === 0 || exporting} align="right"
        >
          <MenuLabel>{t('menu.files')}</MenuLabel>
          {sceneModels.length > 1 ? (
            <MenuItem icon={DownloadSVG} label={t('exportModels', { count: sceneModels.length })}
              onClick={() => { setOpenMenu(null); onOpenExportModal() }} />
          ) : (
            <>
              <MenuItem
                icon={<span className="font-mono text-[var(--accent-text)] text-[9px] font-semibold">IFC</span>}
                label={diffs.length > 0 ? t('exportIfcWithEdits', { count: diffs.length }) : t('exportIfc')}
                disabled={activeLacksIfc} title={activeLacksIfc ? needsIfcText() : undefined}
                onClick={() => void handleExportIfc()} />
              <MenuItem
                icon={<span className="font-mono text-[var(--ok)] text-[9px] font-semibold">GLB</span>}
                label={t('exportGlb')}
                onClick={() => void handleExportGlb()} />
              <MenuItem
                icon={<span className="font-mono text-[var(--text-dim)] text-[9px] font-semibold">KMZ</span>}
                label="Google Earth"
                onClick={() => { setOpenMenu(null); onOpenExportModal() }} />
              <MenuItem
                icon={<span className="font-mono text-[var(--text-faint)] text-[10px]">···</span>}
                label={t('exportSettings')}
                onClick={() => { setOpenMenu(null); onOpenExportModal() }} />
            </>
          )}
          <MenuDivider />
          <MenuLabel>{t('menu.publish')}</MenuLabel>
          <MenuItem icon={<Icons.Code size={15} />} label={t('embed')}
            onClick={() => { onOpenEmbed(); setOpenMenu(null) }} />
          {onOpenScene && (
            <MenuItem icon={<Icons.Globe size={15} />} label={tLayers('scene.entry')}
              onClick={() => { onOpenScene(); setOpenMenu(null) }} />
          )}
          <MenuItem icon={<Icons.Eye size={15} />} label={tClient('entry')}
            onClick={() => { setClientMode(true); setOpenMenu(null) }} />
          <MenuItem icon={TourSVG} label={tTour('entryFull')} active={tourMode !== 'idle'}
            badge={tourMode !== 'idle' ? '●' : undefined}
            onClick={() => { setTourRecording(true); setOpenMenu(null) }} />
        </ToolMenu>
      </div>

      {/* ── Utilities: suggest · help · account · language ─────────────────── */}
      <div className={`${compact ? 'tb-icons ' : ''}hidden md:flex items-center gap-0.5 shrink-0 ml-0.5 lg:ml-1`}>
        {/* Suggest: the always-visible way to tell us what is missing. Not in a
            host's page (compact/embed preset or any iframe): that is not ours. */}
        {canSuggest && !compact && (
          <button
            onClick={() => openFeatureRequest('toolbar')}
            title={tPro('requests.entryTitle')}
            aria-label={tPro('requests.entryButton')}
            className="flex items-center gap-1.5 h-[28px] px-2 rounded-[5px] text-[12px] font-medium text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] transition-colors duration-100"
          >
            <MessageSquarePlus aria-hidden size={14} />
            <span className="hidden lg:inline">{tPro('requests.entryButton')}</span>
          </button>
        )}
        {onOpenSearch && (
          <button
            type="button" data-testid="toolbar-search" onClick={onOpenSearch} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
            title={`${tCommon('search.open')} (${SEARCH_KEYS})`} aria-label={tCommon('search.open')}
            className="flex items-center gap-1.5 h-[28px] px-2 rounded-[6px] border border-[var(--border)] text-[12px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] transition-colors duration-100"
          >
            <SearchIcon aria-hidden size={14} />
            <span className="hidden 2xl:inline">{tCommon('search.open')}</span>
            <kbd className="hidden 2xl:inline text-[10.5px] text-[var(--text-faint)]">{SEARCH_KEYS}</kbd>
          </button>
        )}
        <button
          onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : themeMode === 'light' ? 'system' : 'dark')}
          title={themeLabel}
          aria-label={themeLabel}
          className="flex items-center justify-center h-[28px] w-[28px] rounded-[5px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] transition-colors duration-100"
        >
          {themeMode === 'light' ? <Sun aria-hidden size={14} /> : themeMode === 'system' ? <Monitor aria-hidden size={14} /> : <Moon aria-hidden size={14} />}
        </button>
        <button
          onClick={onOpenHelp}
          title={tCommon('shortcuts.title')}
          aria-label={tCommon('shortcuts.title')}
          className="flex items-center justify-center h-[28px] w-[28px] rounded-[5px] text-[12px] font-semibold font-mono text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] transition-colors duration-100"
        >
          ?
        </button>
        {accountEnabled && (
          <button
            onClick={() => { trackProEntryClick({ source: 'toolbar' }); setAccountOpen(true) }}
            title={tPro('title')}
            className={[
              'flex items-center justify-center h-[28px] w-[28px] rounded-[5px] transition-colors duration-100',
              accountStatus === 'signed-in'
                ? 'text-[var(--accent-text)] hover:bg-[var(--surface-2)]'
                : 'text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]',
            ].join(' ')}
            aria-label={tPro('title')}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="7.5" cy="5" r="2.6" />
              <path d="M2.5 13c.8-2.6 2.6-3.9 5-3.9s4.2 1.3 5 3.9" />
            </svg>
          </button>
        )}
        <LanguageSelector />
      </div>

      {/* Account modal — lazy (vendor-auth chunk); nothing loads until the
          button is clicked, and the button only exists with a Clerk key. */}
      {accountOpen && (
        <React.Suspense fallback={null}>
          <AccountModal onClose={() => setAccountOpen(false)} />
        </React.Suspense>
      )}

      {/* ══ MOBILE — floating capsules ═══════════════════════════════════════
          The scene is the product, so on a phone the chrome floats over it
          instead of taking a band of it.
          Left: the model. Name without the extension, then how many models and
          elements are in the scene; the status dot sits on the logo. Tapping it
          opens Scene — the model list, groups, transforms — which is also where
          the old bottom "model info" pill's facts belong.
          Right: the Health Score (opens validation), then the capture buttons,
          which CaptureToolbar renders last (order-last).  */}
      <button
        type="button"
        onClick={() => { haptic('tick'); toggleScenePanel() }}
        aria-label={t('mobileBar.openScene')}
        aria-expanded={scenePanelOpen}
        className="md:hidden order-first pointer-events-auto mobile-pill-glass !shadow-none flex items-center gap-2.5 h-12 pl-1.5 pr-3 rounded-full min-w-0 max-w-[calc(100%-164px)] active:scale-[0.98] transition-transform"
        style={{ WebkitTapHighlightColor: 'transparent' }}
      >
        <span className="relative w-9 h-9 rounded-full flex items-center justify-center bg-[color-mix(in_srgb,var(--text-primary)_7%,transparent)] shrink-0">
          <Icons.Logo size={18} />
          {loadingState !== 'idle' && (
            <span aria-hidden="true" className="absolute bottom-[3px] right-[3px] w-[9px] h-[9px] rounded-full ring-2 ring-[var(--bg-surface)]" style={{ background: statusColor }} />
          )}
        </span>
        <span className="min-w-0 text-left leading-tight">
          <span className="block text-[13.5px] font-semibold text-[var(--text)] truncate">
            {projectLabel ?? (fileName ? stripExt(fileName) : 'IFC Viewer')}
          </span>
          {loadingState === 'loaded' && (
            <span className="block text-[11px] text-[var(--text-faint)] truncate">
              {sceneModels.length > 1 ? `${t('mobileBar.models', { count: sceneModels.length })} · ` : ''}
              {t('mobileBar.elements', { n: elementCount.toLocaleString() })}
            </span>
          )}
          {loadingState !== 'loaded' && statusLabel && (
            <span className="block text-[11px] truncate" style={{ color: statusColor }}>{statusLabel}</span>
          )}
        </span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
          className={`shrink-0 text-[var(--text-faint)] transition-transform ${scenePanelOpen ? 'rotate-180' : ''}`}>
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      {onOpenSearch && (
        <button
          type="button" data-testid="mobile-search" onClick={() => { haptic('tick'); onOpenSearch() }} aria-label={tCommon('search.open')}
          className="md:hidden shrink-0 pointer-events-auto mobile-pill-glass !shadow-none w-11 h-11 rounded-full inline-flex items-center justify-center text-[var(--text)] active:scale-[0.95] transition-transform"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          <SearchIcon aria-hidden size={17} />
        </button>
      )}
      {/* The phone's one door for data: present on an empty, scan-only or
          IFC scene alike, so no state is a dead end. Same hub, as a sheet. */}
      {onOpenAddData && (
        <button
          type="button"
          data-testid="mobile-add-data"
          onClick={() => { haptic('tick'); onOpenAddData('mobile') }}
          aria-label={t('menu.addData')}
          className="md:hidden order-first shrink-0 pointer-events-auto mobile-pill-glass !shadow-none w-11 h-11 rounded-full inline-flex items-center justify-center text-[var(--text)] active:scale-[0.95] transition-transform"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          <Icons.Plus size={20} strokeWidth={2} />
        </button>
      )}
      <div className="md:hidden pointer-events-auto flex items-center"><LoadingIndicator variant="mobile" /></div>
      <div className="flex-1 md:hidden -ml-2" />
      {pillScore !== null && !isRunning && loadingState === 'loaded' && (
        <button
          type="button"
          onClick={() => { haptic('tick'); useUIStore.getState().setValidationPanelOpen(true) }}
          data-testid="mobile-score"
          title={pillScope ?? undefined}
          aria-label={t('mobileBar.score', { score: pillScope ? `${pillScore} (${pillScope})` : pillScore })}
          className="md:hidden pointer-events-auto mobile-pill-glass !shadow-none h-10 min-w-10 px-2 shrink-0 inline-flex items-center justify-center rounded-full gap-1 text-[14px] font-semibold tabular-nums text-[var(--text-primary)] active:scale-[0.95] transition-transform"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          <span aria-hidden className="w-[6px] h-[6px] rounded-full shrink-0" style={{ background: scoreColor(pillScore) }} />
          {pillScope ? (
            // "3 models" in words does not fit this row at 360 px: icon and count here, the words in the label.
            <span className="flex flex-col items-center leading-none">
              {pillScore}
              <span data-testid="mobile-score-scope" className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--text-dim)]"><Icons.Layers size={10} />{scoredModels}</span>
            </span>
          ) : pillScore}
        </button>
      )}
    </div>
  )
}
