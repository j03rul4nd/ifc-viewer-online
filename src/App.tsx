import { createFindingIsolation, type FindingTarget } from './lib/project/finding-isolation'
import { useLayerSceneHooks } from './components/layer-inspector/useLayerSceneHooks'
import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react'
import { useTheme } from './theme'
import { setPainCardSurface } from './lib/pain/pain-card'
import { setVersionOfferSurface } from './lib/honey/version-match'
import type { OfferSurface } from './lib/honey/offer-gate'
import VersionBanner from './components/honey/VersionBanner'
import AppCompare, { compareOrAdd, comparePair, compareScene } from './components/compare/any/AppCompare'
import AppMine from './components/open-mine/AppMine'
import { isQuiet } from './lib/open-mine/state'
import { useTranslation } from 'react-i18next'
import { useFederationOpenStore } from './stores/federationOpenStore'
import { AnimatePresence, motion } from 'framer-motion'
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from 'react-resizable-panels'
import Viewer from './components/Viewer'
import { toIfcAxes } from './lib/measure/measure-math'

/** Below this shift a model is just off-centre, not modelled at map coordinates. */
const MAP_COORDS_MIN_M = 10_000
import Toolbar from './components/Toolbar'
import Sidebar from './components/Sidebar'
import UploadOverlay from './components/UploadOverlay'
import Landing from './components/Landing'
import ModelTree from './components/ModelTree'
import { ColumnStrip } from './components/ColumnStrip'
import { PanelRail } from './components/PanelRail'
import { usePanelRail } from './hooks/usePanelRail'
import { useSceneContent } from './hooks/useSceneContent'
import { isHostPanel, type RailId } from './lib/ui/panel-rail'
import { expandArchives, isArchiveName, captureDropEntries, filesFromEntries, UNSUPPORTED_ARCHIVE_EXT } from './lib/loading/expand-drop'
import { fileExtensionOf as extOfFile } from './lib/loading/drop-routing'
import { useHomeDrop } from './hooks/useHomeDrop'
import { homeTakesDrop, isScanFileName, scanLinkStandsAlone } from './lib/loading/scan-entry'
import { canMeasure } from './lib/ui/scene-content'
import { setupStepOf } from './lib/loading/setup-step'
import { planDrop, followUp, holdsForReview, documentsNotice, listNames, plannedCount, type DropPlan, type FollowUpKind } from './lib/loading/drop-plan'
import type { AddDataKind } from './lib/loading/add-data-catalogue'
import { openDataPanel, openDataSamples } from './lib/ui/data-panels'
import { readSceneContent } from './lib/ui/scene-content'
import { DropOverlay } from './components/data/DropOverlay'
import {
  trackAddDataOpened, trackDataAdded, trackDataRefused, fileCountBucket,
  type AddDataFrom, type DataVia, type DataKindEvent,
} from './lib/analytics'
import { useMainColumnLaneRef } from './hooks/useMainColumnLane'
import { installBottomSlotRule } from './lib/ui/bottom-slot'
import { useWakeLock } from './hooks/useWakeLock'
import ValidationPanel from './components/ValidationPanel'
import ToastContainer from './components/ToastContainer'
import CameraControls from './components/CameraControls'
import MapCompass from './components/geo/MapCompass'
import WalkHud from './components/WalkHud'
import ModelInfoPanel from './components/ModelInfoPanel'
import { VALIDATION_PROFILES } from './types'
import ScenePanel from './components/ScenePanel'
import MeasurementPanel from './components/MeasurementPanel'
import SectionPanel from './components/SectionPanel'
import FloorPlanPanel from './components/FloorPlanPanel'
import ExportModal from './components/ExportModal'
import KeyboardHelpModal from './components/KeyboardHelpModal'
import SceneContextMenu, { type SceneContextMenuPayload } from './components/SceneContextMenu'
import { MobileSelectionBar } from './components/mobile/MobileSelectionBar'
import { MobileElementCard } from './components/mobile/MobileElementCard'
import SharedReportView, { decodeReportHash } from './components/SharedReportView'
import VerifyCertificateView from './components/VerifyCertificateView'
import WelcomeView from './components/WelcomeView'
import type { Placing } from './lib/evidence/fit'
import { hasProjects, togetherIn } from './lib/workspace/together-url'
import { isPricingPreview } from './lib/pricing/pricing-preview'
import { isOwnWorkspace, isTrusted, isWorkspaceOpen } from './lib/pricing/door'
import { opensWorkspace } from './lib/plain-home'
import WorkspaceShell from './components/workspace/Shell'
import DashboardView from './components/dashboard/DashboardView'
import AdminView from './components/dashboard/AdminView'
import { isAccountEnabled, isConnectOpen, openFeatureRequest, useCloudAccountStore } from './stores/cloudAccountStore'
import { isBillingReturnPath } from './lib/billing/billing-return'
import { isBillingBuyPath } from './lib/billing/billing-paths'
import { feedbackAllowed, hasPendingDraft, takePendingDraft } from './lib/feedback-gate'

// Client-side admin gate: a UX fast-path only — the REAL boundary is the
// Worker (users.global_role = super_admin; non-admins read 404 on /admin/*).
// Keyed by Clerk user id, NOT email: this repo and the shipped bundle are
// public, and a personal email hardcoded here would be exposed to anyone
// (GDPR data-minimisation + a phishing-target signal). The id is pseudonymous
// and useless without the Worker-side role.
/**
 * Identity of a file's georeference: two files with the same key are one
 * project's disciplines sharing an origin (same IfcMapConversion / site).
 */
function georefKeyOf(g: { epsgCode: string | null; eastings: number | null; northings: number | null; heightM: number | null; rotationDeg: number; scale: number | null; lat: number | null; lon: number | null }): string | null {
  if (g.eastings !== null && g.northings !== null) {
    return `grid|${g.epsgCode ?? ''}|${g.eastings.toFixed(3)}|${g.northings.toFixed(3)}|${g.heightM ?? ''}|${g.rotationDeg.toFixed(6)}|${g.scale ?? 1}`
  }
  if (g.lat !== null && g.lon !== null) return `site|${g.lat.toFixed(7)}|${g.lon.toFixed(7)}|${g.heightM ?? ''}`
  return null
}

/** [x, y, z] (scene documents, `?camera=`) → the viewer's {x, y, z}. */
const vec3 = (a: [number, number, number]): { x: number; y: number; z: number } => ({ x: a[0], y: a[1], z: a[2] })

const ADMIN_USER_IDS = new Set(['user_3LmQIZhfjNlCn5seaan6KVrLAnX', 'user_3GP6gqE5WAmVzHobM0BosBk9A58'])

// Dedicated auth pages ride in the lazy vendor-auth chunk (they import
// @clerk/*) — loaded only when /sign-in, /sign-up or /account is visited.
const LazyConnectPage = React.lazy(() => import('./components/account/ConnectPage'))
// The articles weigh more than the viewer's own code: only who goes to the blog from inside the app loads them.
const LazyBlog = React.lazy(() => import('./components/Blog'))
const LazyAuthPage = React.lazy(() => import('./components/account/AuthPage'))
// "Request a feature" (signed-in users) and its founder read-back. Clerk-free.
const LazyFeatureRequestModal = React.lazy(() => import('./components/account/FeatureRequestModal'))
const SmartSearch = React.lazy(() => import('./components/search/SmartSearch'))
const LazyFeedbackAdminView = React.lazy(() => import('./components/dashboard/FeedbackAdminView'))
const LazyCallBookingView = React.lazy(() => import('./components/account/CallBookingView'))
const LazyRequestUpdates = React.lazy(() => import('./components/account/RequestUpdates'))
// /ebook — the lead-magnet landing. Lazy so the handbook page (and its cover
// image markup) never costs the landing or the viewer a byte.
const LazyEbookView = React.lazy(() => import('./components/EbookView'))
// /msp-global — event page behind the MSP GLOBAL 2026 QR.
const LazyMspGlobalView = React.lazy(() => import('./components/MspGlobalView'))
const LazyDeliveryControlView = React.lazy(() => import('./components/delivery/DeliveryControlView'))
const LazySkiPanel = React.lazy(() => import('./components/ski/SkiPanel'))

/** `?scene=grandvalira`: our own ski-area twin showcase (DARK, see docs-planning/40). */
function isSkiDemoScene(): boolean {
  if (typeof window === 'undefined') return false
  return (new URLSearchParams(window.location.search).get('scene') ?? '').trim().toLowerCase() === 'grandvalira' && !!bootedScene()
}
// /twin-builder — build your own AGV or import twin, all in the browser.
const LazyTwinBuilderView = React.lazy(() => import('./components/twin-builder/TwinBuilderView'))
// /sketch — draw in 3D with a pen, references beside the drawing.
const LazySketchStudio = React.lazy(() => import('./components/sketch/SketchStudio'))
/** A file dropped before the workspace has arrived waits for it. Its first piece, small. */
const holdDropped = (): void => { void import('./components/workspace/sections/round/early').then((m) => m.holdFirst()).catch(() => undefined) }
// Paid-workspace design on sample data — team-only (pricing preview gate).
const LazyWorkspacePreview = React.lazy(() =>
  // Its translations travel with the route: start both downloads together. Drawn once what a browser that died had taken is back.
  Promise.all([import('./components/workspace/WorkspacePreview').then((m) => m.recover().then(() => m)), i18n.loadNamespaces('workspace')]).then(([m]) => m))
// Who may come in: the team with its preview, or a company with its plan (lib/pricing/door).
const LazyWorkspaceDoor = React.lazy(() => { holdDropped(); return Promise.all([import('./components/workspace/Door'), i18n.loadNamespaces('workspace')]).then(([m]) => m) })
// Straight to the workspace, by somebody who is let in: its three first pieces are asked for
// at once, and not each one when the one before has been drawn. Whoever is not known waits for the door.
if (typeof window !== 'undefined' && opensWorkspace(window.location) && isWorkspaceOpen()) {
  void import('./components/workspace/Door').catch(() => undefined)
  if (!isOwnWorkspace() || isTrusted()) void import('./components/workspace/ahead').then((m) => m.bringAhead(window.location.pathname)).catch(() => undefined)
}
// Hidden plan landings (/plans/*) — same pricing-preview gate as the workspace.
// The supplier's upload page (/deliver#t=…): dark until the paid backend is live.
const LazySupplierUploadPage = React.lazy(() =>
  Promise.all([import('./components/workspace/sections/reception/SupplierUploadPage'), i18n.loadNamespaces('workspace')]).then(([m]) => m))
// The page a studio publishes for its client (/client-page#t=…): dark too.
const LazyClientPage = React.lazy(() =>
  Promise.all([import('./components/workspace/sections/company/ClientPagePublic'), i18n.loadNamespaces('workspace')]).then(([m]) => m))
// Where the unsubscribe link of every client e-mail leads. Always reachable.
const LazyUnsubscribePage = React.lazy(() => import('./components/workspace/sections/mail/UnsubscribePage'))
// Every way back from Stripe (T-490): own chunk, own `billing` namespace.
const LazyBillingReturnPage = React.lazy(() =>
  Promise.all([import('./components/billing/BillingReturnPage'), i18n.loadNamespaces('billing')]).then(([m]) => m))
const LazyPlansSite = React.lazy(() => import('./components/plans/PlansSite'))
import type { SharedReportPayload } from './components/SharedReportView'
import DemoGallery from './components/DemoGallery'
import MobileBottomNav from './components/MobileBottomNav'
import AddSheet from './components/mobile/AddSheet'
import { useAddMediaStore } from './stores/addMediaStore'
import { readSharedFiles, sharedArePhotos } from './lib/addmedia/share-target'
import DualScreenPane, { DualScreenOffer } from './components/dual/DualScreenPane'
import { useDualLayout } from './hooks/useDualLayout'
import { useDualScreenStore } from './stores/dualScreenStore'
import { useSplatStore } from './stores/splatStore'
import { MobileSheet } from './components/mobile/MobileSheet'
import OverlayHud from './components/OverlayHud'
import PrivacyPolicy from './components/legal/PrivacyPolicy'
import { ebookByRoute } from './lib/ebook'
import TermsOfUse from './components/legal/TermsOfUse'
import EmbedModal from './components/EmbedModal'
import IdsModal from './components/IdsModal'
import BatchFolderDoor from './components/pricing/BatchFolderDoor'
import { HEAVY_CONVERT_BYTES, isHeavyConvert } from './lib/loading/device-profile'
import LargeFileDoor from './components/pricing/LargeFileDoor'
import { fetchSharedFrag, fragParam, isFileFault, isIfcName, largeConvertEnabled, largeOfferDecision } from './lib/honey/large-frag'
import PerfStruggleNotice from './components/pricing/PerfStruggleNotice'
import { PerfMonitor, type StruggleReport } from './lib/perf/perf-monitor'
import { noticeAllowed, readNoticeOptOut, PERF_NOTICE_GRACE_MS } from './lib/perf/perf-thresholds'
import { batchCountBucket, shouldOfferBatchFolder } from './lib/batch-folder-door'
import { useCompareStore } from './stores/compareStore'
import { planCompareOverlay } from './lib/compare/overlay'
import { useRevisionStore } from './components/compare/revisionStore'
import { isRevisionCompareEnabled, onRevisionCompareFlag } from './lib/analytics'
import IdsPanel from './components/IdsPanel'
import EirProfileEditor from './components/eir/EirProfileEditor'
import { useEirStore } from './stores/eirStore'
import { parseEirProfile, compileEirToIds, BUILTIN_EIR_PROFILES } from './lib/eir'
import InviteRibbon from './components/InviteRibbon'
import InviteView from './components/InviteView'
import InviteFeedbackNudge from './components/InviteFeedbackNudge'
// Tour Mode (D-24) — lazy: nothing loads until the user opens the recorder/player
const TourPlayer   = React.lazy(() => import('./components/TourPlayer'))
const SceneShareModal = React.lazy(() => import('./components/SceneShareModal'))
const AddDataHub = React.lazy(() => import('./components/data/AddDataHub'))

/** The files a mesh selection is named by: its entry files (not .bin/.mtl/textures). */
function meshEntries(mesh: File[]): File[] {
  return groupMeshFiles(mesh).map((g) => g.entry)
}

/** One enum-only data_added per kind a drop or pick handed on (INV-5: no names). */
function trackPlan(plan: DropPlan, via: DataVia): void {
  const counts: [DataKindEvent, number][] = [
    ['ifc', plan.ifc.length], ['ids', plan.ids ? 1 : 0], ['pointcloud', plan.pointcloud.length],
    ['mesh', meshEntries(plan.mesh).length], ['video', plan.video.length], ['layers', plan.vector.length],
  ]
  for (const [kind, n] of counts) if (n > 0) trackDataAdded({ kind, via, files: fileCountBucket(n) })
}
const ClipStudio   = React.lazy(() => import('./components/studio/ClipStudio'))
const CoverStudioModal = React.lazy(() => import('./components/CoverStudioModal'))
const CompareModal = React.lazy(() => import('./components/CompareModal'))
const TourRecorder = React.lazy(() => import('./components/TourRecorder'))
// Client presentation skin (D-25) — lazy: loads only when ui=client / toggled on
const ClientPresentationLayout = React.lazy(() => import('./components/ClientPresentationLayout'))
import { isGisEnabled } from './lib/geo/gis-flag'
import { showOrOffer } from './lib/geo/map-offer'
import { parsePanelTarget, parsePanelList } from './lib/ui/panel-commands'
import { closeAllPanels } from './lib/ui/panel-registry'
import { isSolarEnabled } from './lib/solar/solar-flag'
import { isFloodEnabled } from './features/flood/flag'
import { isHazardEnabled } from './features/hazard/flag'
import { useFloodStore } from './features/flood/store'
import { isPointCloudEnabled } from './lib/pointcloud/pc-flag'
import { isMeshEnabled } from './lib/mesh/mesh-flag'
import { isVideoEnabled } from './lib/video/video-flag'
import { useMeshStore } from './stores/meshStore'
import { useVectorLayerStore, hasPersistedVectorLayers } from './stores/vectorLayerStore'
import { useClashStore } from './stores/clashStore'
import { useSteelStore } from './stores/steelStore'
import { bootSteelDemo } from './lib/steel/demo'
import { collectProductData } from './lib/product-data/collect'
import type { SteelCollectModel } from './lib/steel/collect'
import { useDrawingStore } from './stores/drawingStore'
import { useVideoStore } from './stores/videoStore'
import { usePointCloudStore } from './stores/pointCloudStore'
import { useModelGroups } from './hooks/useModelGroups'
import { useTransformHistoryStore } from './stores/transformHistoryStore'
// pc-types is deliberately dependency-free — importing it here costs the
// entry bundle nothing, which is why clampOffset and NO_OFFSET live there.
import { NO_OFFSET } from './lib/pointcloud/pc-types'
import { scanLoadedCount } from './lib/pointcloud/scan-loaded'
import { useSolarStore } from './stores/solarStore'

// Lazy: GeoPanel statically imports proj4/placement/geo runners, which must
// stay out of the entry chunk. Only ever mounted when VITE_FEATURE_GIS is on.
const GeoPanel = React.lazy(() => import('./components/GeoPanel'))
const SolarPanel = React.lazy(() => import('./components/SolarPanel'))
const SolarAnalysisPanel = React.lazy(() => import('./components/solar/SolarAnalysisPanel'))
// Lazy and flag-gated: the flood panel pulls the grid builder and the water layer;
// the solver itself only loads in its worker when a run starts.
const FloodPanel = React.lazy(() => import('./features/flood/ui/FloodPanel'))
// Lazy: PointCloudPanel statically imports the point cloud engine, its shader
// and its readers — none of that may reach the entry chunk.
const PointCloudPanel = React.lazy(() => import('./components/PointCloudPanel'))
const LidarSuggestion = React.lazy(() => import('./components/pointcloud/LidarSuggestion'))
// Lazy for the same reason: MeshPanel statically imports three's GLTF, OBJ and
// MTL loaders, which nobody who never imports a model should download.
const MeshPanel = React.lazy(() => import('./components/MeshPanel'))
// Lazy: the data-layer panel pulls proj4 + the vector builders. Mounted only
// once used, and kept mounted while layers exist (it owns their sync).
const VectorLayersPanel = React.lazy(() => import('./components/VectorLayersPanel'))
const SceneExplorer = React.lazy(() => import('./components/SceneExplorer'))
const SceneStory = React.lazy(() => import('./components/SceneStory'))
const TwinDevicesPanel = React.lazy(() => import('./components/TwinDevicesPanel'))
// The data legend overlay: lazy for the same reason, mounted only with data layers.
const DataLegend = React.lazy(() => import('./components/DataLegend'))
const TimeBar = React.lazy(() => import('./components/TimeBar'))
// Video resources are a separate lazy chunk: no media/Three implementation is
// downloaded until the tool is opened.
const VideoPanel = React.lazy(() => import('./components/VideoPanel'))
// Drawings pane: pdf.js and the 2D canvas load only when it first opens.
const DrawingDock = React.lazy(() => import('./components/drawings/DrawingDock'))
// Clash detection (Pro/Team): engine, worker and texts load on first open.
const ClashPanel = React.lazy(() => import('./components/clash/ClashPanel'))
const SteelTakeoffPanel = React.lazy(() => import('./components/steel/SteelTakeoffPanel'))
const SnagPins = React.lazy(() => import('./components/site/SnagPins'))
import { DEFAULT_DEMO_MODEL, DEMO_FILENAMES, DEMO_MODELS, type DemoModel, type DemoSet } from './demo-models/models'
import { lighten } from './lib/utils'
import { blogUrlBase, isBlogPath, relPath, routeOfBlogPath } from './lib/blog-route'
import { landingOfBlogPath, leaveRetiredPost } from './lib/retired-landings'
import { modelRegistry } from './lib/model-registry'
import { lacksIfc } from './lib/ifc-availability'
import { makeHiddenKey } from './lib/visibility'
import { actionGroups, currentSelectionSources, elementsBehind, setSelectedVisible } from './lib/selection-actions'
import { useSelectionSet } from './hooks/useSelectionSet'
import { ShowAllPill } from './components/ShowAllPill'
import { useIfcLoader } from './lib/loader'
import {
  resetLoading, notifyModelRemoving, notifyModelRemoved, cancelAllLoads, type LoadingHooks,
  submitPointClouds, submitMeshes, canLoadKind, describeSourceError, sourceErrorKey, type SourceSubmitItem,
  removeSourceResult, clearSources, submitFragments, loadPointCloudsOnce, loadMeshesOnce, getLoadManager,
} from './lib/loading'
import { canValidateWithout3d, validateWithout3d } from './lib/loading/validation-only'
import { legacyPhase } from './lib/loading/phases'
import {
  groupMeshFiles, hasFilePayload, fileExtensionOf, MESH_ENTRY_EXTENSIONS,
} from './lib/loading/drop-routing'
import { ACTIVE_STATUSES, type JobOrigin, type JobOutcome, type LoadSource } from './lib/loading/types'
import { fetchFileFromUrl } from './lib/fetch-ifc-url'
import { useLoadingStore, jobForModel } from './stores/loadingStore'
import { useSceneGroupStore } from './stores/sceneGroupStore'
import { LoadingCenter, LoadingIndicator, FirstLoadCard } from './components/loading'
import { undrawnLine } from './components/loading/undrawn-line'
import { useAppEvent } from './hooks/useAppEvent'
import { publishAggregateResult } from './lib/validator'
import { queueValidation, getValidationQueueState, type QueuedValidationResult } from './lib/validation-queue'
import { PRESET_VIEW } from './lib/camera-framing'
import { useEditorHistory } from './hooks/useEditorHistory'
import { useValidationRunner } from './hooks/useValidationRunner'
import { useElementFocus } from './hooks/useElementFocus'
import { useSearchActions } from './hooks/useSearchActions'
import { useSearchStore } from './stores/searchStore'
import { usePersistedPreferences } from './hooks/usePersistedPreferences'
import { isShortTouch, useFoldWhenShort } from './hooks/useShortTouch'
import { useValidationStore } from './stores/validationStore'
import { useUIStore } from './stores/uiStore'
import { canonicalIfcType } from './lib/url-params'
import { holdLinkedCamera } from './lib/linked-camera'
import { boundsAsFiled, isShifted, isUntouched, placementBeside, poseOf } from './lib/coordination-datum'
import { useModelStore } from './stores/modelStore'
import { useEditorStore } from './stores/editorStore'
import { selectionAfterView } from './lib/tree-selection'
import { useSceneStore } from './stores/sceneStore'
import { recordValidationRun, useProjectMemoryStore } from './stores/projectMemoryStore'
import { schemaFromHeader } from './lib/history/snapshot'
import { takeReturnSession } from './lib/history/signin-offer'
import { useTakeoffStore } from './stores/takeoffStore'
import { useFederationStore } from './stores/federationStore'
import { setRestoreApplier, openFederationFile, setViewHooks } from './lib/federation-restore'
import { splitFederationDrop, openDroppedFederation } from './lib/federation-drop'
import { resolveView, clampOpacity, type ViewLook } from './lib/federation'
import { useFederationLook } from './hooks/useFederationLook'
import { useGeoStore } from './stores/geoStore'
import { useSceneAnchorStore } from './stores/sceneAnchorStore'
import { anchorToPlacement } from './lib/geo/scene-anchor'
import { parseBackgroundSpec } from './lib/scene/background'
import { planCutY } from './lib/cover/cuts'
import { applyTemplate, PRESENTATION_TEMPLATES, type PresentationTemplateId } from './lib/templates/presentationTemplates'
import { useClipStudioStore } from './stores/clipStudioStore'
import { linkViewer } from './lib/capture/viewer-link'
import { useCoverStudioStore } from './stores/coverStudioStore'
import { LOOSE } from './lib/scene-tree'
import { modelFileKey, type ModelGroups } from './hooks/useModelGroups'
import type { SdkCoverCommand } from './lib/event-bus'
import { projectDuration } from './lib/capture/project'
import type { TourStep } from './types'
import { useCaptureStore } from './stores/captureStore'
import { usePresentationStore } from './stores/presentationStore'
import { useSolarAnalysisStore } from './stores/solarAnalysisStore'
import { toast, useToastStore } from './stores/toastStore'
import { splitSplatDrop, dropMayHoldSplats, openSplatDrop, disposeAllSplats, openSplats } from './lib/splat/splat-drop'
import { frameSplatOnEmptyScene } from './lib/addmedia/frame-splat'
import { splitRealityDrop, hasRealityCapture } from './lib/reality/capture'
import { installRealityCinematics } from './lib/reality/cinematic'
import { installSplatCinematics } from './lib/splat/splat-cinematic'
import { splitScanModelDrop } from './lib/reality/scan-model-meta'
import { confirmExternalData, hostsIn, layersSetupHosts, useExternalDataPrompt } from './lib/privacy/external-data'
import { ExternalDataPrompt } from './components/ExternalDataPrompt'
import { appBus, MAP_CONSENT_DECLINED } from './lib/event-bus'
import type { ViewerAPI } from './lib/viewer'
import { DEFAULT_HIDDEN_TYPES } from './lib/ifc-classes'
import { useViewerRoute } from './hooks/useViewerRoute'
import type { GeoPlacement } from './lib/geo/geo-types'
import { useTwinDeviceStore, setTwinPersistence } from './stores/twinDeviceStore'
import { bootedScene, sceneBootFailure } from './lib/scene-doc/scene-boot'
import { TwinLabels } from './components/TwinLabels'
import type { AcrossModels } from './lib/embed-viewpoint'
import type { Film } from './lib/build/film'
import type { Change, Stand } from './lib/build/scene'
import type { Ask as PhotoAsk } from './lib/photo-stand/scene'
import type { Second } from './lib/build/second'
import type { Route, ViewerStyle, SelectedInfo, ViewerHandle, ModelInfo, Category, CameraPreset, BcfViewpoint } from './types'
import * as Icons from './components/Icons'
import { isRoundOn } from './lib/workspace/round/flag'
import { useSeo } from './seo'
import i18n from './i18n/config'
import {
  parseAppUrlParams,
  resolveEmbedChrome,
  emitEmbedEvent,
  isEmbedded,
  acceptEmbedCommand,
  pinHostOriginEarly,
  isLoadableUrl,
} from './lib/url-params'
import { fetchIfcFromUrl } from './lib/fetch-ifc-url'
import { resolveInvite, shouldShowInviteRibbon, shouldShowInviteView, inviteFeedbackTrigger } from './lib/invite-registry'
import { getStoredEntrySource } from './lib/attribution'
import { runIds, cancelActiveIdsRuns, IdsCheckError } from './lib/ids/ids-runner'
import { parseIds, IdsParseError } from './lib/ids/ids-parser'
import { renderReasons } from './lib/ids/ids-engine-facets'
import { withoutMore } from './lib/ids/ids-failures'
import { useIdsStore } from './stores/idsStore'
import { useRequirementsStore } from './stores/requirementsStore'
import RequirementsBanner from './components/requirements/RequirementsBanner'
import { useIdsRun } from './hooks/useIdsRun'
import { useDocumentStore } from './stores/documentStore'
import { useBcfStore } from './stores/bcfStore'
import { useOverlayStore } from './stores/overlayStore'
import {
  trackFileOpened,
  trackDualScreenActive,
  trackValidationCompleted,
  trackReturnSession,
  trackLandingCtaClicked,
  trackValidationPanelOpened,
  trackRouteChanged,
  trackViewerFirstInteraction,
  trackFeatureUsed,
  trackFileOpenFailed,
  errorKindOf,
  trackRequirementsLinkOpened,
  trackServerProcessingOffered,
  trackPerfStruggleDetected,
  trackPerfNotice,
  trackBatchFolderInterest,
  trackIdsFileLoaded,
} from './lib/analytics'

// ── ModelTree imperative handle ───────────────────────────────────────────────
// Re-exported from the component so the ref type has one definition; see
// ModelTree.tsx for what the outcome means and why there is one.
import type { ModelTreeHandle, RevealOutcome } from './components/ModelTree'
import { LIGHTS } from './lib/cover/lighting'
import { installScrollOnNavigate } from './lib/nav/scrollOnNavigate'
import SharedByBar from './components/SharedByBar'
import { patientTimeout } from './lib/patient-timeout'
/** One for all: with an import for each message, two that come together may run in another order. */
let photoStand: Promise<typeof import('./lib/photo-stand/scene')> | null = null
export type { ModelTreeHandle, RevealOutcome }

/**
 * Hand an SDK command to the panel that owns the feature and resolve once that
 * panel acknowledges it.
 *
 * The panels serving `sdk:*` are lazy AND gated, so a host command can arrive
 * before there is anyone to receive it. Dropping it would look to the host like
 * a silent failure; re-emitting until something answers would run a command
 * like `add` twice. So we wait for a subscriber to exist, then emit exactly
 * once, and give up with a reason the host can act on.
 */
async function dispatchPanelCommand<E extends 'sdk:solar' | 'sdk:site' | 'sdk:pointcloud' | 'sdk:video' | 'sdk:mesh'>(
  event: E,
  payload: Omit<Parameters<Parameters<typeof appBus.on<E>>[1]>[0], 'done'>,
  opts: {
    unavailable: string
    timeoutMs?: number
    /**
     * How long to wait for the owning panel to mount. The default suits a
     * command sent by a host into a running viewer. A command that rides the
     * PAGE LOAD needs far longer: the panels are lazy and gated behind the
     * model being ready, so on a cold load the wasm parse of a multi-megabyte
     * IFC happens first and three seconds expires before anyone is listening.
     */
    subscriberTimeoutMs?: number
    /** Asked when the time is up: while it says yes, the time starts again. */
    working?: () => boolean
  } = { unavailable: 'Panel unavailable' },
): Promise<string | undefined> {
  const deadline = Date.now() + (opts.subscriberTimeoutMs ?? 3_000)
  while (!appBus.hasListeners(event)) {
    if (Date.now() > deadline) throw new Error(opts.unavailable)
    await new Promise((r) => setTimeout(r, 50))
  }
  return new Promise<string | undefined>((resolve, reject) => {
    const cancel = patientTimeout(
      () => reject(new Error(`"${event}" did not complete in time`)),
      opts.timeoutMs ?? 15 * 60_000,   // a multi-GB scan parses for minutes
      opts.working,
    )
    appBus.emit(event, {
      ...payload,
      done: (ok: boolean, errorOrId?: string) => {
        cancel()
        if (ok) resolve(errorOrId)
        else reject(new Error(errorOrId ?? 'Command failed'))
      },
    } as Parameters<Parameters<typeof appBus.on<E>>[1]>[0])
  })
}

/**
 * A file name for a scan fetched from a URL.
 *
 * It has to keep its extension: the point cloud reader registry routes on it,
 * so a scan called "download" is a scan nothing can open. Falls back to .las,
 * which is what an extensionless LiDAR URL almost always is.
 */
function deriveScanFileName(url: string): string {
  let last = ''
  try { last = decodeURIComponent(new URL(url, window.location.href).pathname.split('/').pop() ?? '') }
  catch { last = '' }
  const name = last.replace(/[\/?:*"<>|]+/g, '_').trim()
  return /\.[a-z0-9]{2,5}$/i.test(name) ? name : `${name || 'scan'}.las`
}

/** The last path segment of a URL (query and fragment excluded), or ''. */
function urlPathName(url: string): string {
  try { return decodeURIComponent(new URL(url, window.location.href).pathname.split('/').pop() ?? '') }
  catch { return '' }
}

// ── SDK reply shapes ────────────────────────────────────────────────────────
// What the embed bridge hands back to a host. Plain data, built from the same
// stores the panels read, and deliberately narrower than the internal state:
// every field here is one a host can come to depend on.

function asVec3(v: unknown): { x: number; y: number; z: number } | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const x = Number(o.x), y = Number(o.y), z = Number(o.z)
  return [x, y, z].every(Number.isFinite) ? { x, y, z } : null
}

function walkStateOut(s: { active: boolean; speed: number }): { active: boolean; speed: number } {
  return { active: s.active, speed: s.speed }
}

/** Site-local wall time of an instant, without pulling suncalc into this chunk. */
function wallDateTime(ms: number, timeZone: string): { date: string; time: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(ms))
    const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '00'
    return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
  } catch {
    const d = new Date(ms).toISOString()
    return { date: d.slice(0, 10), time: d.slice(11, 16) }
  }
}

function solarStateOut() {
  const s = useSolarStore.getState()
  const wall = wallDateTime(s.timeUTC, s.timeZone)
  return {
    active: s.active,
    date: wall.date,
    time: wall.time,
    timeZone: s.timeZone,
    moon: s.moonOn,
    sky: s.skyOn,
    quality: s.quality,
    // `source` says how much to trust it: 'ifc' is the model's own
    // georeference, 'manual' a location someone typed or a host passed.
    location: s.location
      ? { lat: s.location.lat, lon: s.location.lon, source: s.location.source }
      : null,
  }
}

function siteStateOut() {
  const g = useGeoStore.getState()
  return {
    enabled: g.mapMode === 'on',
    status: g.mapMode,
    terrain: g.terrainEnabled,
    buildings: g.buildingsEnabled,
    buildingsStatus: g.buildingsStatus,
    detail: g.contextDetail,
    terrainStyle: g.terrainStyle,
    exaggeration: g.terrainExaggeration,
    subsurface: g.subsurfaceMode,
    subsurfaceMarkers: g.subsurfaceMarkers,
    underground: g.undergroundCounts && { road: g.undergroundCounts.road, rail: g.undergroundCounts.rail, metro: g.undergroundCounts.metro, platform: g.undergroundCounts.platform },
    vehicles: g.vehicles,
    placement: g.placement
      ? { lat: g.placement.lat, lon: g.placement.lon, rotationDeg: g.placement.rotationDeg, source: g.placement.source, confidence: g.placement.confidence }
      : null,
    // A licence obligation, not decoration: a host that shows the map must
    // show these.
    attributions: g.attributions.slice(),
  }
}

function sectionsOut(api: ViewerAPI) {
  const snap = api.getSections().getSnapshot()
  return {
    planes: snap.planes.map((p) => ({
      id: p.id, kind: p.kind, axis: p.axis, enabled: p.enabled, offset: p.offset,
      flipped: p.flipped, range: { min: p.range.min, max: p.range.max },
    })),
    box: snap.box ? { enabled: snap.box.enabled, ranges: snap.box.ranges } : null,
    active: snap.active,
  }
}

/** `autoplay`: true = the player's default pace, a number = ms per step, else off. */
function parseAutoplay(v: unknown): number | null {
  if (v === true) return 6_000
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return Math.min(120_000, Math.max(1_500, v))
  return null
}

function tourStateOut() {
  const s = usePresentationStore.getState()
  return {
    playing: s.mode === 'playing',
    title: s.tour?.title ?? null,
    template: s.templateId,
    stepIndex: s.tour ? s.stepIndex : null,
    total: s.tour?.steps.length ?? 0,
    // Enough to save a tour and replay it later with playTour().
    steps: (s.tour?.steps ?? []).map((st) => ({
      position: st.camera.position,
      target: st.camera.target,
      caption: st.caption ?? null,
      modelId: st.modelId ?? null,
      highlight: st.highlightedExpressIds ?? [],
      isolate: st.isolatedCategories ?? [],
    })),
  }
}

function presentationStateOut() {
  const s = useClipStudioStore.getState()
  return {
    open: s.open,
    clips: s.project.clips.length,
    durationSec: Math.round(projectDuration(s.project) * 10) / 10,
    width: s.output.width,
    height: s.output.height,
  }
}

/**
 * Open Cover Studio if needed, wait for it to be listening, run one command.
 * The studio is a lazy modal that grabs the current view on open, so the
 * first command after opening waits for that too (inside the modal).
 */
async function coverCommand(cmd: Omit<SdkCoverCommand, 'done'>): Promise<unknown> {
  useCoverStudioStore.getState().setOpen(true)
  const deadline = Date.now() + 30_000
  while (!appBus.hasListeners('sdk:cover')) {
    if (Date.now() > deadline) throw new Error('Cover Studio did not open in time')
    await new Promise((r) => setTimeout(r, 50))
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Cover Studio did not finish in time')), 5 * 60_000)
    appBus.emit('sdk:cover', {
      ...cmd,
      done: (ok, error, data) => { clearTimeout(timer); if (ok) resolve(data); else reject(new Error(error ?? 'Cover command failed')) },
    })
  })
}

function groupsOut(g: ModelGroups) {
  return {
    groups: g.groups.map((x) => ({
      id: x.id, name: x.label, user: x.user, basis: x.basis,
      modelIds: [...x.memberIds], cloudIds: [...x.cloudIds],
    })),
    looseCloudIds: [...g.looseCloudIds],
  }
}

/** A group the user (or a host) created — the only kind that can be renamed, deleted or filled. */
function findUserGroup(id: unknown): { id: string; name: string } {
  const g = useSceneGroupStore.getState().userGroups.find((x) => x.id === id)
  if (!g) throw new Error(`No user group "${String(id)}" — automatic groups cannot be edited; create one with createGroup()`)
  return g
}

function measurementsOut(api: ViewerAPI) {
  const snap = api.getMeasure().getSnapshot()
  return {
    tool: snap.tool,
    units: snap.settings.units,
    // Values are always metres (square metres for areas, degrees for angles)
    // whatever the panel displays — a host formats them its own way.
    items: snap.items.map((m) => ({
      id: m.id,
      kind: m.kind,
      name: m.name,
      value: m.kind === 'point' ? null : m.value,
      ...(m.kind === 'area' ? { perimeter: m.perimeter, planar: m.planar } : {}),
      ...(m.kind === 'distance' ? { components: m.components } : {}),
      ...(m.kind === 'point' ? { coords: m.coords, frame: m.frame } : {}),
      points: m.points,
    })),
  }
}

// Camera presets accepted by the `ifcviewer:view` embed command.
/** Files at or above this size that fail to load get the server-processing
 *  fake door: ~10 % of uploads are > 100 MB (docs-planning/08 §1). */
const LARGE_FILE_FAKE_DOOR_MB = 100

const CAMERA_PRESETS: CameraPreset[] = ['iso', 'top', 'bottom', 'front', 'back', 'left', 'right']

/** The `?finish=clay` base: white, as in the cover 'clay' look; the scene lighting greys it. */
const CLAY_FINISH = '#FFFFFF'

export default function App() {
  const { t: tToasts } = useTranslation('toasts')
  const { t: tCommon } = useTranslation('common')
  const { t: tViewer } = useTranslation('viewer')
  const { t: tTourNs } = useTranslation('tour')
  const { t: tTree } = useTranslation('tree')
  const { t: tToolbar } = useTranslation('toolbar')
  const { t: tSidebar } = useTranslation('sidebar')
  // Each panel already names itself in its own namespace; the rail reuses those
  // names rather than inventing a second set that could drift from the headers.
  const { t: tCloud } = useTranslation('pointcloud')
  const { t: tMesh } = useTranslation('mesh')
  const { t: tLayers } = useTranslation('layers')
  const { t: tVideo } = useTranslation('video')
  const { t: tSolar } = useTranslation('solar')


  // ── Embed / deep-link URL params (?model=…&embed=1&…) ─────────────────────
  // Parsed once at mount; drives auto-loading remote models and the chrome a
  // host iframe (blog, CDE panel, third-party screen) should show.
  const urlParams   = useMemo(() => parseAppUrlParams(), [])
  const skiScene    = useMemo(() => isSkiDemoScene(), [])
  // A georeferenced scan alone anchors the scene: the map opens on its street.
  const sceneAnchored = useSceneAnchorStore((s) => s.anchor !== null)
  const embedChrome = useMemo(() => resolveEmbedChrome(urlParams), [urlParams])

  // ── Client presentation skin (D-25) ───────────────────────────────────────
  // `?ui=client` bootstraps uiStore.clientMode; from there the flag is a pure
  // UI layer toggleable in-app (no reload, no remount — model/camera persist).
  // Reality captures and splats join the cinematic timeline as they are opened.
  useEffect(() => {
    const a = installRealityCinematics(), b = installSplatCinematics()
    return () => { a(); b() }
  }, [])

  useEffect(() => {
    if (urlParams.preset === 'client') useUIStore.getState().setClientMode(true)
  }, [urlParams])

  // ── Shared tour links (D-26): `#tour=<payload>` auto-playback ─────────────
  // The model arrives via the existing ?model= pipeline; once it loads, the
  // decoded tour starts with zero clicks. Corrupt links degrade to a clear
  // toast + the normal viewer — never a blank screen.
  useEffect(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash : ''
    if (!hash.startsWith('#tour=')) return
    void (async () => {
      const { parseTourHash, payloadToTour } = await import('./lib/share/tourShareLink')
      const payload = parseTourHash(hash)
      // Clean the fragment either way so reloads/copies don't re-trigger.
      history.replaceState(null, '', window.location.pathname + window.location.search)
      if (!payload) {
        toast(tTourNs('link.invalid'), 'error', { duration: 6000 })
        return
      }
      const startPlayback = (): void => {
        const store = usePresentationStore.getState()
        store.setTour(payloadToTour(payload))
        if (payload.tpl) store.setTemplateId(payload.tpl)
        store.play(0)
      }
      if (useSceneStore.getState().models.length > 0) startPlayback()
      else {
        const off = appBus.once('model:loaded', () => startPlayback())
        // If the model never arrives (bad ?model=, network error), the loader's
        // own error toast explains it; just stop waiting after a generous cap.
        window.setTimeout(off, 120_000)
      }
    })()
  // Run once at boot — the hash is consumed immediately.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Requirements links (doc 17, M1): `#r=<payload>` ──────────────────────
  // The receiver's requirements: the validation profile is selected, the IDS
  // loaded and queued to run on the first model the supplier opens. The
  // fragment stays in the URL so a reload keeps the requirements.
  // A second link opened in the same tab only changes the fragment (no reload),
  // so `hashchange` applies it too.
  useEffect(() => {
    const apply = (): void => {
      const hash = window.location.hash
      if (!hash.startsWith('#r=')) return
      // /delivery/ checks its own files against the link; the viewer stays out of it.
      if (/\/delivery\/?$/.test(window.location.pathname)) return
      void (async () => {
        const { decodeRequirements, requirementsFromHash } = await import('./lib/requirements/requirements-link')
        const linked = await decodeRequirements(requirementsFromHash(hash) ?? '')
        // B2: a link made from a managed profile is checked against the
        // version that is current now (public read, no account); the link's
        // own snapshot is the fallback, so an old link never breaks.
        let req = linked
        let checkedVersion: import('./lib/requirements/managed-requirements').CheckedVersion | null = null
        if (linked?.pr) {
          const { publicFetcher, resolveManagedRequirements } = await import('./lib/requirements/managed-requirements')
          const base = (import.meta.env.VITE_API_URL as string | undefined) ?? ''
          const resolved = await resolveManagedRequirements(linked, base ? publicFetcher(base) : null)
          req = resolved.req
          checkedVersion = resolved.version
        }
        trackRequirementsLinkOpened({ has_score: typeof req?.s === 'number', has_ids: typeof req?.x === 'string', valid: req !== null })
        if (!req) {
          toast(tToasts('requirements.invalid'), 'error', { duration: 8000 })
          return
        }
        // The score is only comparable when computed with the link's profile
        // (none = the default rules), whatever the supplier had selected.
        if (typeof req.s === 'number') {
          const vs = useValidationStore.getState()
          const want = req.p ?? null
          if (vs.activeProfileId !== want) vs.setActiveProfile(want)
        }
        if (req.x) {
          try {
            useIdsStore.getState().setLoaded(req.xn ?? 'requirements.ids', parseIds(req.x))
            // Baseline 0: a model already open (a second link) is checked too.
            idsAutoBaseline.current = 0
            useIdsStore.getState().setAutoRunPending(true)
          } catch (err) {
            toast(tToasts('requirements.idsInvalid'), 'error', { duration: 8000 })
            if (!(err instanceof IdsParseError)) throw err
          }
        }
        useRequirementsStore.getState().setActive(req, checkedVersion)
      })()
    }
    apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  // Registered once at boot.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Personalized invite context (Phase 1) ────────────────────────────────
  // Resolved from the session attribution captured in main.tsx (NOT the live
  // URL, which has already been stripped of ?ref=/ /i/<code>). Drives the
  // subtractive, segment-aware ribbon. null for organic / unknown visits.
  const invite = useMemo(() => resolveInvite(getStoredEntrySource()?.source), [])
  const [inviteDismissed, setInviteDismissed] = useState<boolean>(() => {
    try { return sessionStorage.getItem('ifc.invite.ribbonDismissed') === '1' } catch { return false }
  })
  const dismissInvite = useCallback((): void => {
    try { sessionStorage.setItem('ifc.invite.ribbonDismissed', '1') } catch { /* ignore */ }
    setInviteDismissed(true)
  }, [])

  // Dedicated welcome view (Phase 1.5 — referral/standards only). One-time +
  // skippable; the normal landing renders underneath it.
  const [inviteViewDismissed, setInviteViewDismissed] = useState<boolean>(() => {
    try { return sessionStorage.getItem('ifc.invite.viewDismissed') === '1' } catch { return false }
  })
  const dismissInviteView = useCallback((): void => {
    try { sessionStorage.setItem('ifc.invite.viewDismissed', '1') } catch { /* ignore */ }
    setInviteViewDismissed(true)
  }, [])

  // Post-aha Mom-Test nudge (Phase 2 — once per session, after the first aha:
  // a validation, or a solar analysis for the climate segment; invited
  // non-public visitors only).
  const [feedbackNudgeOpen, setFeedbackNudgeOpen] = useState(false)
  const [feedbackNudgeSpent, setFeedbackNudgeSpent] = useState<boolean>(() => {
    try { return sessionStorage.getItem('ifc.invite.feedbackSpent') === '1' } catch { return false }
  })
  const dismissFeedbackNudge = useCallback((): void => {
    try { sessionStorage.setItem('ifc.invite.feedbackSpent', '1') } catch { /* ignore */ }
    setFeedbackNudgeOpen(false)
    setFeedbackNudgeSpent(true)
  }, [])

  const { route, setRoute, opening } = useViewerRoute<Route>(() => {
    if (typeof window !== 'undefined') {
      if (decodeReportHash(window.location.hash)) return 'report'
      // A deep-linked model (or explicit embed) opens straight into the viewer.
      if (urlParams.modelUrls.length > 0 || urlParams.embed) return 'viewer'
      // So does a deep-linked scan: it needs no model to be looked at.
      if (scanLinkStandsAlone(urlParams)) return 'viewer'
      // A model converted on the server (T-399): `/?frag=<shareId>`.
      if (fragParam(window.location.search)) return 'viewer'
      // All the models of a project (`/?together=<id>`), with the workspace on.
      if (togetherIn(window.location.search)) return 'viewer'
      // A place scene (`?scene=grandvalira`) is map + terrain + data, no model.
      if (isSkiDemoScene()) return 'viewer'
      const base = import.meta.env.BASE_URL ?? '/'
      const rel = window.location.pathname.replace(base.replace(/\/$/, ''), '') || '/'
      // Delivery control (/delivery/) reads its own `#r=` requirements.
      if (rel === '/delivery' || rel === '/delivery/') return 'delivery'
      // A requirements link opens on the viewer, ready for the supplier's file.
      if (window.location.hash.startsWith('#r=')) return 'viewer'
      if (isBlogPath(rel)) return 'blog'
      if (rel === '/privacy' || rel.startsWith('/privacy/')) return 'privacy'
      if (rel === '/terms'   || rel.startsWith('/terms/'))   return 'terms'
      if (rel.startsWith('/verify/')) return 'verify'
      if (rel === '/welcome' || rel.startsWith('/welcome/')) return 'welcome'
      if (rel === '/ebook'   || rel.startsWith('/ebook/'))   return 'ebook'
      if (rel === '/msp-global' || rel === '/msp-global/') return 'msp'
      if (rel === '/twin-builder' || rel === '/twin-builder/') return 'twin'
      if (rel === '/sketch' || rel === '/sketch/') return 'sketch'
      if ((rel === '/workspace' || rel.startsWith('/workspace/')) && isWorkspaceOpen()) return 'workspace'
      if (rel === '/unsubscribe' || rel === '/unsubscribe/') return 'unsubscribe'
      if (isAccountEnabled() && (isBillingReturnPath(rel) || isBillingBuyPath(rel))) return 'billingReturn'
      if ((rel === '/deliver' || rel === '/deliver/') && import.meta.env.VITE_FEATURE_SUPPLIER_UPLOAD === 'true') return 'deliver'
      if ((rel === '/client-page' || rel === '/client-page/') && import.meta.env.VITE_FEATURE_CLIENT_PAGES === 'true') return 'clientPage'
      if ((rel === '/plans' || rel.startsWith('/plans/')) && isPricingPreview()) return 'plans'
      if (isConnectOpen() && (rel === '/connect' || rel === '/connect/')) return 'connect'
      // Dedicated auth pages (F2) — only exist when accounts are enabled.
      if (isAccountEnabled()) {
        if (rel === '/sign-in' || rel.startsWith('/sign-in/')) return 'signin'
        if (rel === '/sign-up' || rel.startsWith('/sign-up/')) return 'signup'
        if (rel === '/account' || rel.startsWith('/account/')) return 'account'
        if (rel === '/dashboard' || rel.startsWith('/dashboard/')) return 'dashboard'
        if (rel === '/admin/feedback' || rel.startsWith('/admin/feedback/')) return 'feedbackAdmin'
        if (rel === '/call' || rel === '/call/') return 'call'
        if (rel === '/admin' || rel.startsWith('/admin/')) return 'admin'
      }
    }
    return 'landing'
  }, () => toast(i18n.t('loading:error.viewer-unavailable'), 'error'))

  // Locale-driven document meta. Disabled on routes that own their own title
  // and share metadata. This hook lives in the parent, so it would otherwise
  // overwrite blog/article meta after the child effect has set it.
  useSeo({ enabled: route !== 'ebook' && route !== 'blog' && route !== 'msp' && route !== 'delivery' && route !== 'twin' && route !== 'sketch' && route !== 'billingReturn' })

  // /verify/<cert_hash> — public certificate verification (F1). NOT in the
  // sitemap (the space of hashes is unbounded).
  const [verifyHash] = useState<string>(() => {
    if (typeof window === 'undefined') return ''
    const base = import.meta.env.BASE_URL ?? '/'
    const rel = window.location.pathname.replace(base.replace(/\/$/, ''), '') || '/'
    return /^\/verify\/([^/]*)\/?$/.exec(rel)?.[1] ?? ''
  })

  // /ebook sub-route: '' = the primary handbook, otherwise a book's route segment.
  const [ebookRoute, setEbookRoute] = useState<string>(() => {
    if (typeof window === 'undefined') return ''
    const base = import.meta.env.BASE_URL ?? '/'
    const rel = window.location.pathname.replace(base.replace(/\/$/, ''), '') || '/'
    return /^\/ebook\/([^/]*)\/?$/.exec(rel)?.[1] ?? ''
  })

  // Blog sub-route: null = list, string = post slug
  const [blogSlug, setBlogSlug] = useState<string | null>(() => routeOfBlogPath(relPath()).slug)

  // Blog language: 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'
  const [blogLang, setBlogLang] = useState<string>(() => routeOfBlogPath(relPath()).lang)
  const [accent, setAccent] = useState(() => urlParams.accent ?? '#0A8481')

  // One site theme: the landing, the editor and the static pages share it
  // (ThemeProvider stores it under both 'ifc-theme' and 'lp-theme').
  const { resolvedTheme: landingTheme, setMode: setThemeMode } = useTheme()
  const handleToggleLandingTheme = useCallback((): void => {
    setThemeMode(landingTheme === 'dark' ? 'light' : 'dark')
  }, [landingTheme, setThemeMode])

  // ── URL helpers for legal pages ──────────────────────────────────────────
  const legalUrl = (page: 'privacy' | 'terms'): string => {
    const base = import.meta.env.BASE_URL ?? '/'
    return base.endsWith('/') ? `${base}${page}` : `${base}/${page}`
  }

  const handleNavigateToPrivacy = useCallback((): void => {
    history.pushState(null, '', legalUrl('privacy'))
    setRoute('privacy')
  }, [])

  const handleNavigateToTerms = useCallback((): void => {
    history.pushState(null, '', legalUrl('terms'))
    setRoute('terms')
  }, [])

  // ── URL helpers for blog navigation ──────────────────────────────────────
  const handleNavigateToBlog = useCallback((lang?: string): void => {
    const resolvedLang = lang ?? 'en'
    const path = blogUrlBase(resolvedLang)
    history.pushState(null, '', path)
    setBlogLang(resolvedLang)
    setRoute('blog')
    setBlogSlug(null)
  }, [])

  const handleNavigateToBlogPost = useCallback((slug: string): void => {
    const landing = landingOfBlogPath(`${blogLang === 'en' ? '' : `/${blogLang}`}/blog/${slug}/`)
    if (landing) { window.location.assign(landing); return }
    history.pushState(null, '', `${blogUrlBase(blogLang)}${slug}/`)
    setBlogSlug(slug)
  }, [blogLang])

  const handleNavigateFromBlogToList = useCallback((): void => {
    history.pushState(null, '', blogUrlBase(blogLang))
    setBlogSlug(null)
  }, [blogLang])

  // ── Browser back/forward support ──────────────────────────────────────────
  useEffect(() => {
    const onPopState = (): void => {
      if (leaveRetiredPost()) return
      const base = import.meta.env.BASE_URL ?? '/'
      const rel = window.location.pathname.replace(base.replace(/\/$/, ''), '') || '/'
      if (window.location.hash && decodeReportHash(window.location.hash)) {
        setRoute('report')
      } else if (isBlogPath(rel)) {
        setRoute('blog')
        const at = routeOfBlogPath(rel)
        setBlogLang(at.lang)
        setBlogSlug(at.slug)
      } else if (rel === '/privacy' || rel.startsWith('/privacy/')) {
        setRoute('privacy')
      } else if (rel === '/terms' || rel.startsWith('/terms/')) {
        setRoute('terms')
      } else if (rel.startsWith('/verify/')) {
        setRoute('verify')
      } else if (rel === '/welcome' || rel.startsWith('/welcome/')) {
        setRoute('welcome')
      } else if ((rel === '/workspace' || rel.startsWith('/workspace/')) && isWorkspaceOpen()) {
        setRoute('workspace')
      } else if ((rel === '/plans' || rel.startsWith('/plans/')) && isPricingPreview()) {
        setRoute('plans')
      } else if (rel === '/msp-global' || rel === '/msp-global/') {
        setRoute('msp')
      } else if (rel === '/delivery' || rel === '/delivery/') {
        setRoute('delivery')
      } else if (rel === '/twin-builder' || rel === '/twin-builder/') {
        setRoute('twin')
      } else if (rel === '/sketch' || rel === '/sketch/') {
        setRoute('sketch')
      } else if (rel === '/ebook' || rel.startsWith('/ebook/')) {
        setRoute('ebook')
        setEbookRoute(/^\/ebook\/([^/]*)\/?$/.exec(rel)?.[1] ?? '')
      } else if (isConnectOpen() && (rel === '/connect' || rel === '/connect/')) {
        setRoute('connect')
      } else if (isAccountEnabled() && (isBillingReturnPath(rel) || isBillingBuyPath(rel))) {
        setRoute('billingReturn')
      } else if (isAccountEnabled() && (rel === '/sign-in' || rel.startsWith('/sign-in/'))) {
        setRoute('signin')
      } else if (isAccountEnabled() && (rel === '/sign-up' || rel.startsWith('/sign-up/'))) {
        setRoute('signup')
      } else if (isAccountEnabled() && (rel === '/account' || rel.startsWith('/account/'))) {
        setRoute('account')
      } else if (isAccountEnabled() && (rel === '/dashboard' || rel.startsWith('/dashboard/'))) {
        setRoute('dashboard')
      } else if (isAccountEnabled() && (rel === '/admin/feedback' || rel.startsWith('/admin/feedback/'))) {
        setRoute('feedbackAdmin')
      } else if (isAccountEnabled() && (rel === '/call' || rel === '/call/')) {
        setRoute('call')
      } else if (isAccountEnabled() && (rel === '/admin' || rel.startsWith('/admin/'))) {
        setRoute('admin')
      } else {
        // "/" is ambiguous: it is the landing AND the (stateful, non-URL)
        // viewer. Never kick a user out of the viewer on a popstate — Clerk's
        // post-auth SPA navigations land here, and resetting to the landing
        // was throwing freshly signed-in users out of their loaded model.
        setRoute((current) => (current === 'viewer' ? current : 'landing'))
        setBlogSlug(null)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // New pages start at the top; Back/Forward restore the saved offset.
  useEffect(() => installScrollOnNavigate(), [])

  // ── First-session welcome (F2) ─────────────────────────────────────────────
  // The FIRST time this browser sees the user signed in, route them to
  // /welcome — but only from the landing (an OAuth redirect reloads the page
  // and would otherwise drop them there cold). Mid-work (viewer) the in-place
  // welcome toast already greeted them; the flag still burns so they are
  // never bounced later.
  const accountStatus = useCloudAccountStore((s) => s.status)
  const accountUserId = useCloudAccountStore((s) => s.userId)
  const featureRequestOpen = useCloudAccountStore((s) => s.featureRequestOpen)
  const isSupremeAdmin = accountStatus === 'signed-in' && !!accountUserId && ADMIN_USER_IDS.has(accountUserId)
  useEffect(() => {
    if (accountStatus !== 'signed-in' || !accountUserId) return
    const key = `ifcv.welcomed.${accountUserId}`
    try {
      if (localStorage.getItem(key)) return
      localStorage.setItem(key, '1')
    } catch { return }
    if (route === 'landing') {
      history.pushState(null, '', '/welcome')
      setRoute('welcome')
    }
  }, [accountStatus, accountUserId, route])

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', accent)
    document.documentElement.style.setProperty('--accent-2', lighten(accent, 22))
  }, [accent])

  const viewerApiRef = useRef<ViewerAPI | null>(null)
  useFederationLook(viewerApiRef)
  // The viewer frames groups for calls that carry none (SDK, embed, other
  // panels) — it needs the same grouping the Scene panel shows.
  const modelGroups = useModelGroups()
  const sceneGroupIdOf = modelGroups.groupIdOf
  const modelGroupsRef = useRef(modelGroups)
  modelGroupsRef.current = modelGroups
  const hasSceneModels = useSceneStore((s) => s.models.length > 0)
  // Mirror moves the viewer makes on its own (map satellites) into sceneStore,
  // or the Scene panel and group moves keep working from the old position.
  useEffect(() => {
    const api = viewerApiRef.current
    if (!api?.onModelTransformChange) return
    return api.onModelTransformChange((id, t) => {
      const m = useSceneStore.getState().models.find((x) => x.id === id)
      if (!m) return
      const p = m.transform.position as { x: number; y: number; z: number } | undefined
      const same = p && Math.abs(p.x - t.position.x) < 1e-6 && Math.abs(p.y - t.position.y) < 1e-6 && Math.abs(p.z - t.position.z) < 1e-6
      if (!same) useSceneStore.getState().setModelTransform(id, t)
    })
  }, [hasSceneModels])
  useEffect(() => { viewerApiRef.current?.setFramingGroups(sceneGroupIdOf) }, [sceneGroupIdOf])
  const viewerRef    = useRef<ViewerHandle>(null)
  const modelTreeRef = useRef<ModelTreeHandle>(null)

  // SDK correlation now travels on each load job (`requestId` on the job and
  // on every hook call), so a host's add() can never be resolved with another
  // request's model — the single pending-id slot this replaced could.

  const prevRouteRef               = useRef<Route>(route)
  const hasTrackedFirstInteraction = useRef(false)

  // Demo gallery overlay. Analytics tags demo loads by the job's origin.
  const [showDemoGallery, setShowDemoGallery] = useState(false)

  // Models whose `?validate` auto-run waits for the load queue to go idle.
  // Validation parses the IFC again in WASM; starting one per model while the
  // rest of a federated set is still converting stacks those parses.
  const pendingAutoValidateRef = useRef<Set<string>>(new Set())
  // Last `model-progress` relay per job: when (throttle) and the highest
  // percent sent (an automatic retry restarts the job's own progress at 0, and
  // a host's bar must still never move backwards).
  const progressRelayRef = useRef<Map<string, { at: number; percent: number }>>(new Map())
  // IFC files dropped on the viewer, handed to the upload dialog for review.
  const [uploadInitial, setUploadInitial] = useState<File[] | null>(null)
  // Scans / meshes / clips of a drop whose IFCs are still in the upload dialog
  // (see routeDroppedFiles), and whether that dialog is open right now.
  const deferredDropRef = useRef<{ pointcloud: File[]; mesh: File[]; video: File[] } | null>(null)
  const showUploadRef = useRef(false)

  // ── Shared-report route — decode on mount if URL hash contains #report=... ──
  const [sharedReport, setSharedReport] = useState<SharedReportPayload | null>(() => {
    if (typeof window === 'undefined') return null
    return decodeReportHash(window.location.hash)
  })

  // Model & loading state
  const [modelInfo,    setModelInfo]    = useState<ModelInfo | null>(null)
  // `loadingState` is derived (see below, next to sceneModels): with a queue
  // there is no single "the load" whose state a flag could hold.
  const [loadError,    setLoadError]    = useState<string | null>(null)

  // Viewer interaction state
  const [viewerStyle] = useState<ViewerStyle>('shaded')
  const [selected,   setSelected]   = useState<SelectedInfo | null>(null)
  // Scans / splats / captures: click in 3D opens their controls; buried georeferenced scans are lifted onto the terrain.
  useLayerSceneHooks(viewerApiRef, selected ? `${selected.modelId ?? ''}:${selected.id}` : null)
  // Spaces start hidden — see DEFAULT_HIDDEN_TYPES for why a room's air was
  // tinting the whole facade.
  const [hidden,     setHidden]     = useState<Set<string>>(() => new Set(DEFAULT_HIDDEN_TYPES))
  const [isolated,   setIsolated]   = useState<string | null>(null)
  // Single-element isolation (localId). Overrides category filters in the viewer.
  const [isolatedElement,      setIsolatedElement]      = useState<number | null>(null)
  const [isolatedElementModel, setIsolatedElementModel] = useState<string | null>(null)
  // E-PROJECT P7: a cross-model finding's elements isolated from the Project overview.
  const [findingIsolated, setFindingIsolated] = useState(false)
  const findingIsolation = useMemo(() => createFindingIsolation(() => viewerApiRef.current, setFindingIsolated), [])
  // Undo a finding isolation, then put the regular filters back on top.
  const clearFindingIsolation = useCallback((): void => {
    findingIsolation.clear(() => {
      const f = filtersRef.current
      viewerApiRef.current?.applyFilters(f.hidden, f.isolated, f.hiddenElements, f.isolatedElement, f.isolatedElementModel)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findingIsolation])
  // Isolate on one of several selected elements: all of them, or back to everything.
  // False when the element is on its own, and the caller isolates just that one.
  const isolateSelection = useCallback((expressId: number, modelId?: string, undo = false): boolean => {
    const { several, groups } = actionGroups(currentSelectionSources(), expressId, modelId ?? '')
    if (!several) return false
    const targets = groups.flatMap(([id, ids]) => ids.map((x) => ({ expressId: x, modelId: id })))
    if (targets.length === 0) toast(tToasts('isolate.noShape'), 'info')
    else if (undo || findingIsolation.shows(targets)) clearFindingIsolation()
    else findingIsolation.isolate(targets, { frame: false })
    return true
  }, [findingIsolation, clearFindingIsolation])
  const [showUpload, setShowUpload]           = useState(false)
  useEffect(() => { showUploadRef.current = showUpload }, [showUpload])
  const [showExportModal, setShowExportModal] = useState(false)
  const [showEmbedModal, setShowEmbedModal]   = useState(false)
  const [showSceneModal, setShowSceneModal]   = useState(false)
  // The "+ Add data" hub (components/data/AddDataHub, docs/ADD_DATA.md).
  const [showAddData, setShowAddData]         = useState(false)
  const [showIdsModal, setShowIdsModal]       = useState(false)
  /** Fake door: files in the multi-IFC drop whose "Validate folder (Pro)" was clicked. */
  const [batchDoorCount, setBatchDoorCount]   = useState<number | null>(null)
  // `?compare` opens revision compare straight away (deep link, 05-ux §10.2).
  const [showCompareModal, setShowCompareModal] = useState(() => new URLSearchParams(window.location.search).has('compare'))
  // The first opening by link reads `?compare=demo&tour=revision`; later ones are the app's own button.
  // Opened from the version banner on the user's own loaded models: never offer to unload them on close.
  const [compareFromBanner, setCompareFromBanner] = useState(false)
  const [compareEntry, setCompareEntry] = useState<'ui' | 'link'>(() => (new URLSearchParams(window.location.search).has('compare') ? 'link' : 'ui'))
  // "Compare against a saved federation" → element level: old files are already side A.
  useEffect(() => useFederationOpenStore.subscribe((s, prev) => {
    if (s.revisionRequest !== prev.revisionRequest) { setCompareEntry('ui'); setShowCompareModal(true) }
  }), [])
  // PostHog flag `revision-compare` (false → the general entry opens the classic tools; links unaffected).
  const [rcFlag, setRcFlag] = useState(isRevisionCompareEnabled)
  useEffect(() => onRevisionCompareFlag(setRcFlag), [])
  const rcFlagRef = useRef(rcFlag); rcFlagRef.current = rcFlag
  // Comparing what is on screen (components/compare/any): over the scene, without touching it.
  const fromSceneRef = useRef({ get viewer() { return viewerApiRef.current }, openClassic: () => { setCompareEntry('ui'); setShowCompareModal(true) } })
  const openCompareRef = useRef(() => { if (rcFlagRef.current) compareScene(fromSceneRef.current); else setShowCompareModal(true) })
  const eirEditorOpen = useEirStore((s) => s.editorOpen)
  const [showHelp,   setShowHelp]             = useState(false)
  const [ctxMenu,    setCtxMenu]              = useState<SceneContextMenuPayload | null>(null)

  // Stores
  const { validationMode, result } = useValidationStore()
  const tourMode = usePresentationStore((s) => s.mode)
  const clipStudioOpen = useClipStudioStore((s) => s.open)
  const coverStudioOpen = useCoverStudioStore((s) => s.open)
  const clientMode = useUIStore((s) => s.clientMode)
  const clientAdvancedTools = useUIStore((s) => s.clientAdvancedTools)


  // Effective chrome (D-25): the client skin layers over the URL-derived embed
  // chrome — everything technical hidden, camera presets kept. All JSX gating
  // below uses this, so toggling client mode is an instant UI-layer change.
  const effectiveChrome = useMemo(
    () => clientMode
      ? {
          ...embedChrome,
          showToolbar: false,
          showTree: false,
          showSidebar: false,
          openPanel: false,
          showHome: false,
          showCameraControls: true,
        }
      : embedChrome,
    [embedChrome, clientMode],
  )

  // Where the app may talk to the user about feedback: the top-level full
  // viewer only — never inside an SDK/WordPress/Shopify/blog iframe, never
  // with ?embed=1 chrome, while presenting to a client, in a tour or a studio.
  const feedbackSurfaceOk = isAccountEnabled() && feedbackAllowed({
    route,
    embedded: isEmbedded(),
    embedParam: embedChrome.embed,
    clientMode,
    tourPlaying: tourMode === 'playing',
    studioOpen: clipStudioOpen || coverStudioOpen,
    quiet: Boolean(effectiveChrome.quiet),
  })

  // The large-file door follows the same surface rules but does not need
  // accounts (email capture only). Read from the load callbacks via a ref.
  const largeFileDoorOkRef = useRef(false)
  largeFileDoorOkRef.current = feedbackAllowed({
    route,
    embedded: isEmbedded(),
    embedParam: embedChrome.embed,
    clientMode,
    tourPlaying: tourMode === 'playing',
    studioOpen: clipStudioOpen || coverStudioOpen,
    quiet: Boolean(effectiveChrome.quiet),
  })
  // The pain card after a failing check follows the same surface rules.
  setPainCardSurface(largeFileDoorOkRef.current)
  // Momento 2 (honey funnel): "another version?" banner + revision report offer.
  const versionOfferSurface: OfferSurface = {
    route,
    embedded: isEmbedded(),
    embedParam: embedChrome.embed,
    clientMode,
    tourPlaying: tourMode === 'playing',
    studioOpen: clipStudioOpen || coverStudioOpen,
    quiet: Boolean(effectiveChrome.quiet),
  }
  setVersionOfferSurface(versionOfferSurface)
  const [largeFileDoorMb, setLargeFileDoorMb] = useState<number | null>(null)
  const largeFileDoorShownRef = useRef(false)
  const largeFileDoorFileRef = useRef<File | null>(null)

  // Performance struggle notice: the monitor reports a device that cannot keep
  // up with a heavy model (always measured, for demand); the small card shows at
  // most once per session, never in the first 10 s, never in embeds/client
  // mode/tours/studios, never over another prompt — the large-file door counts
  // as this session's prompt.
  const perfMonitorRef = useRef<PerfMonitor | null>(null)
  const [perfPending, setPerfPending] = useState<StruggleReport | null>(null)
  const [perfNotice, setPerfNotice] = useState<StruggleReport | null>(null)
  const perfNoticeShownRef = useRef(false)

  // An answer chosen before signing in comes back after it, ready to send.
  // OAuth sign-in reloads the page (often onto the landing), so this listens
  // on every route, not only the viewer.
  useEffect(() => {
    if (accountStatus !== 'signed-in' || isEmbedded() || !hasPendingDraft()) return
    const draft = takePendingDraft()
    if (!draft) return
    const { feature, need, source, ...detail } = draft
    openFeatureRequest(source, { feature, need, detail, resumed: true })
  }, [accountStatus])

  // Embedded presets are a contract, not a suggestion inherited from the
  // visitor's last full-viewer session. The column layout is intentionally
  // remembered for the normal app, but that meant an article iframe opened
  // with the previously persisted validation drawer covering the entire live
  // 3D example even though `ui=minimal` resolves to `openPanel: false`.
  // `setState` changes this isolated runtime without rewriting the visitor's
  // saved full-viewer preference.
  useEffect(() => {
    if (embedChrome.embed) {
      // The tree too: a host that asked for it (`tree=1`) gets it open, not
      // folded to a strip because the reader once folded it in the app.
      useUIStore.setState({
        validationPanelOpen: embedChrome.openPanel,
        treeVisible: embedChrome.showTree,
        // `embed`: the model gets the whole frame until something is picked.
        ...(embedChrome.propertiesOnSelect ? { sidebarExpanded: false } : {}),
      })
    }
  }, [embedChrome])

  // Validation and IDS share one bottom slot, whatever opens them (a store
  // rule; see lib/ui/bottom-slot). Idempotent, so StrictMode's double mount is fine.
  useEffect(() => installBottomSlotRule(), [])

  // A scene that tells a story is there to be looked at: an empty properties
  // panel over a third of it helps nobody until something is picked.
  const storyScene = !embedChrome.embed && !!bootedScene()?.doc.story
  // The same for a project opened whole: it covered a quarter of the building to say that nothing is selected.
  const [wholeProject] = useState(() => !embedChrome.embed && !!togetherIn(window.location.search)), clearAtFirst = storyScene || wholeProject
  useEffect(() => { if (clearAtFirst) useUIStore.setState({ sidebarExpanded: false }) }, [clearAtFirst])

  // …and the properties open themselves on a pick (not saved as a preference:
  // the iframe shares storage with the visitor's own viewer).
  const openOnPick = embedChrome.propertiesOnSelect || clearAtFirst
  useEffect(() => {
    if (!openOnPick || !selected) return
    if (!useUIStore.getState().sidebarExpanded) useUIStore.setState({ sidebarExpanded: true })
  }, [openOnPick, selected])

  // …without covering what was picked: the panel floats over the right of
  // the canvas, so the view's centre moves into the rest (a lens shift, see
  // ViewerAPI.setViewportInsets) and, when the visitor has not moved the
  // camera since the last framing, that framing is redone for the space
  // left. A product page is mostly one object and this panel.
  const propertiesOpen = useUIStore((s) => s.sidebarExpanded)
  useEffect(() => {
    if (!embedChrome.propertiesOnSelect) return
    const update = (): void => {
      const api = viewerApiRef.current
      if (!api) return
      const panel = document.querySelector<HTMLElement>('[data-properties-panel]')
      const desktop = window.matchMedia('(min-width: 768px)').matches
      if (!propertiesOpen || !panel || !desktop) { api.setViewportInsets({ right: 0 }); return }
      // Layout box, not getBoundingClientRect: the panel slides in with a
      // transform, and mid-slide it would measure as off screen.
      const host = panel.offsetParent as HTMLElement | null
      const width = host?.clientWidth ?? 0
      const right = width ? Math.max(0, width - panel.offsetLeft + 12) : 0
      // A narrow frame: shifting by most of it helps nobody.
      api.setViewportInsets({ right: right < width * 0.6 ? right : 0 })
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [embedChrome.propertiesOnSelect, propertiesOpen])

  // The rail's vocabulary. Icons live here rather than in the hook so the hook
  // imports no JSX and stays testable as plain logic.
  const railIcons = useMemo(() => ({
    // Two pictures said something else to who came from the workspace: settings, and AI.
    properties:  isRoundOn() ? <Icons.Info size={15} /> : <Icons.Sliders size={15} />,
    scene:       <Icons.Layers size={15} />,
    measurement: <Icons.Ruler size={15} />,
    section:     <Icons.Isolate size={15} />,
    plans:       <Icons.FileIfc size={15} />,
    map:         <Icons.Globe size={15} />,
    solar:       isRoundOn() ? <Icons.Sun size={15} /> : <Icons.Sparkles size={15} />,
    flood:       <Icons.CloudRain size={15} />,
    pointcloud:  <Icons.PointCloud size={15} />,
    mesh:        <Icons.Mesh size={15} />,
    devices:     <Icons.Devices size={15} />,
    layers:      <Icons.DataLayers size={15} />,
    video:       <Icons.Video size={15} />,
    drawings:    <Icons.Sheet size={15} />,
  }), [])
  const railLabels = useMemo(() => ({
    properties:  tSidebar('title'),
    scene:       tToolbar('scene'),
    measurement: tToolbar('measure'),
    section:     tToolbar('section'),
    plans:       tToolbar('plans'),
    map:         tToolbar('map'),
    solar:       tSolar('panel.title'),
    flood:       tToolbar('flood'),
    pointcloud:  tCloud('title'),
    mesh:        tMesh('title'),
    devices:     tLayers('devices.entry'),
    layers:      tLayers('title'),
    video:       tVideo('title'),
    drawings:    tToolbar('drawings'),
  }), [tToolbar, tSidebar, tSolar, tCloud, tMesh, tLayers, tVideo])
  // Read here rather than from the destructured block below, which is declared
  // after this point in the component.
  const railMeasurementTool = useUIStore((s) => s.activeMeasurementTool)
  const railClipPlanes = useUIStore((s) => s.clipPlaneCount)
  const railPlanView = useUIStore((s) => s.activePlanViewId)
  const railModelCount = useSceneStore((s) => s.models.length)
  // Anything in the scene (IFC, scan, 3D model, video, data layer): the rail's mount gate.
  const sceneContent = useSceneContent()
  const railTwinBindings = useTwinDeviceStore((s) => s.bindings.length)
  const railTwinAlerting = useTwinDeviceStore((s) => s.alerting.length > 0)
  const railFloodRunning = useFloodStore((s) => s.status === 'running')
  const runtimePanels = useUIStore((s) => s.runtimePanels)

  // Content gates: these act ON something loaded, so the tool only earns its
  // place once there is something for it to act on. Point clouds are the
  // exception in the app: their panel is also where a scan is opened.
  const pointCloudCount = usePointCloudStore((s) => s.clouds.length)
  const meshCount = useMeshStore((s) => s.meshes.length)
  const layerCount = useVectorLayerStore((s) => s.layers.length)
  const videoCount = useVideoStore((s) => s.videos.length)
  // pendingFiles: a drop or a hub pick queued layers; the panel must mount to
  // read them even if another panel took the one-at-a-time slot meanwhile.
  const vectorLayersInUse = useVectorLayerStore((s) => s.panelOpen || s.layers.length > 0 || s.pendingFiles.length > 0 || s.restorePending || !!s.setupUrl || !!s.setupText)
  // Operational twin: the runner (polling + painting) loads only once a source exists or the panel opens.
  const twinInUse = useTwinDeviceStore((s) => s.panelOpen || s.sources.length > 0)
  // The scene explorer: on by default where the app's panels are absent (the
  // canvas presets a blog figure or a kiosk use) and a scene is open; ?explore=
  // forces it either way.
  const exploreOn = urlParams.explore ?? (embedChrome.embed && (urlParams.preset === 'article' || urlParams.preset === 'kiosk') && !!bootedScene())
  const exploreHome = useMemo(() => {
    const c = urlParams.camera
    if (!c) return null
    const v = (a: number[]) => ({ x: a[0], y: a[1], z: a[2] })
    return { position: v(c.position), target: v(c.target) }
  }, [urlParams.camera])
  // `?twin=home|community|itops`: a shared link that opens the model with a live twin demo on it.
  useEffect(() => {
    const id = /[?&]twin=(home|community|itops)\b/.exec(window.location.search)?.[1] as 'home' | 'community' | 'itops' | undefined
    // (A demo link starts with no saved twin and saves none: twinDeviceStore.)
    if (!id) return
    // Framed (an article, the event page) the frame is the stage: the panel
    // would cover the building its labels and colours are on. The office-IT
    // demo has its own board (ItOpsImpact) and tour instead.
    void import('./lib/twin/templates').then((m) => m.applyTemplateWhenLoaded(id, 1, 120_000, { openPanel: window.self === window.top && id !== 'itops' }))
  }, [])
  useEffect(() => {
    if (!twinInUse) return
    let stop: (() => void) | null = null
    let cancelled = false
    void import('./lib/twin/device-runner').then((m) => {
      if (!cancelled) stop = m.startTwinRunner(() => viewerApiRef.current)
    })
    return () => { cancelled = true; stop?.() }
  }, [twinInUse])
  // Layers saved on this device come back on boot. Only a flag here: the panel
  // (and with it proj4 + the vector chunk) mounts only when there IS something.
  // A `?layers=` link wins: it says what the scene shows, like `?model=`.
  useEffect(() => {
    const setup = urlParams.layersUrl
    if (setup) useVectorLayerStore.getState().setSetupUrl(setup)
    // A scene with its own layers is what the scene shows: the visitor's saved
    // layers are neither restored nor overwritten (see the scene effect below).
    else if ((bootedScene()?.doc.layers.length ?? 0) > 0) return
    else if (hasPersistedVectorLayers()) useVectorLayerStore.getState().setRestorePending(true)
  }, [urlParams.layersUrl])

  // `?hide=` (a scene's view.hide): mapped features this page view hides —
  // session-only, alongside the visitor's own hidden ones.
  useEffect(() => {
    if (urlParams.hideFeatures.length) useGeoStore.getState().setSceneHidden(urlParams.hideFeatures)
  }, [urlParams.hideFeatures])
  // `?rails=` (a scene's view.rails): tracks whose height its models know.
  useEffect(() => {
    if (urlParams.rails.length) useGeoStore.getState().setSceneRails(urlParams.rails)
  }, [urlParams.rails])
  useEffect(() => {
    if (urlParams.interior) useGeoStore.getState().setInterior(urlParams.interior)
  }, [urlParams.interior])

  // ── Scene document (`?scene=` / `#scene=`, scene-doc/) ──────────────────────
  // Its models, map, background and camera came in as URL parameters before
  // mount. What is not URL-shaped is applied here, once the models are in, so
  // layers anchor against the models' own georeference and twin bindings find
  // their GlobalIds.
  const sceneAppliedRef = useRef(false)
  useEffect(() => {
    const fail = sceneBootFailure()
    if (fail) toast(tToasts('scene.failed', { message: fail.errors.join(' ') }), 'error', { duration: 14000 })
    const scene = bootedScene()
    const bg = scene?.doc.view.background && !new URLSearchParams(window.location.search).has('bg')
      ? parseBackgroundSpec(scene.doc.view.background) : null
    if (bg) useSceneStore.getState().setBackground(bg, { persist: false })
    // Its data question comes once the models are in (below); the map's would
    // come first, and the visitor would read two dialogs in a row. The map's
    // waits for it, so both are one — unless the models never settle.
    const asksForData = !!scene && (scene.doc.layers.length > 0 || (scene.doc.twin?.sources.length ?? 0) > 0)
    if (!asksForData) return
    useExternalDataPrompt.getState().expect(true)
    const release = window.setTimeout(() => useExternalDataPrompt.getState().expect(false), 60_000)
    return () => window.clearTimeout(release)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Availability, stated from the SAME conditions that render each panel below.
  // Written from memory instead, it drifted immediately: the client skin got a
  // rail offering Scene and Map, neither of which it mounts, so two of three
  // icons did nothing when pressed. If you change a panel's render condition,
  // change its line here.
  // The rail now also shows for scan-, layer- and video-only scenes, so the
  // model tools carry the model gate their panels mount with.
  const railAvailable = useMemo((): Partial<Record<RailId, boolean>> => ({
    properties:  effectiveChrome.showSidebar,
    scene:       !clientMode,
    // Scans too: the picker reads their points (lib/measure/picker).
    measurement: (!clientMode || clientAdvancedTools) && canMeasure({ models: railModelCount, clouds: pointCloudCount }),
    section:     (!clientMode || clientAdvancedTools) && railModelCount > 0,
    plans:       !clientMode && railModelCount > 0,
    map:         isGisEnabled() && !clientMode && railModelCount > 0,
    solar:       isSolarEnabled() && railModelCount > 0,
    // Same condition as the panel below.
    flood:       isFloodEnabled() && !clientMode && railModelCount > 0,
    // Always offered in the app: with no scan loaded its panel is the start
    // screen (open a file, try a sample). An embed keeps it for loaded scans,
    // so a host's rail does not gain an icon it never asked for.
    pointcloud:  isPointCloudEnabled() && !clientMode && (!embedChrome.embed || pointCloudCount > 0),
    mesh:        isMeshEnabled() && !clientMode && meshCount > 0,
    // Same condition as the panel below (it mounts on open, or once a source exists).
    devices:     !clientMode,
    // App-only entries (not host PanelIds): once there is a layer or a clip.
    layers:      !clientMode && layerCount > 0,
    video:       isVideoEnabled() && !clientMode && videoCount > 0,
    drawings:    !clientMode && !embedChrome.embed,
  }), [effectiveChrome.showSidebar, embedChrome.embed, clientMode, clientAdvancedTools, pointCloudCount, meshCount, railModelCount, layerCount, videoCount])

  // A parked tool can still be doing something; the rail and the mobile grid
  // both show it. The old mobile grid carried these and the rail did not.
  const railBadges = useMemo(() => ({
    measurement: { dot: railMeasurementTool !== 'none' },
    section:     { badge: railClipPlanes > 0 ? railClipPlanes : undefined },
    plans:       { dot: !!railPlanView },
    scene:       { badge: railModelCount > 1 ? railModelCount : undefined },
    // Bindings at work, and a dot while any of them is alerting.
    devices:     { badge: railTwinBindings > 0 ? railTwinBindings : undefined, dot: railTwinAlerting },
    // A run in progress keeps a dot on the parked icon.
    flood:       { dot: railFloodRunning },
    layers:      { badge: layerCount > 1 ? layerCount : undefined },
    video:       { badge: videoCount > 1 ? videoCount : undefined },
  }), [railMeasurementTool, railClipPlanes, railPlanView, railModelCount, railTwinBindings, railTwinAlerting, railFloodRunning, layerCount, videoCount])

  const railItems = usePanelRail({
    icons: railIcons,
    labels: railLabels,
    badges: railBadges,
    available: railAvailable,
    // A runtime allowlist from the SDK outranks the one the URL arrived with:
    // a host that scopes the rail after load meant to, and should not have to
    // reload the iframe to do it.
    allow: runtimePanels ?? effectiveChrome.panels,
  })

  const mobileTools = useMemo(
    () => railItems.filter((item) => item.id !== 'properties'),
    [railItems],
  )
  const {
    treeVisible, setTreeVisible, treeWidth, hiddenElements, clearHiddenElements, setElementsVisible, clearHiddenElementsForModel,
    mobileSidebarOpen, setMobileSidebarOpen, setPendingSidebarTab,
    cameraControlsVisible, toggleCameraControls,
    scenePanelOpen, toggleScenePanel, setScenePanelOpen,
    setClipPanelOpen, setClipPlaneCount, setPlansPanelOpen,
    activePlanViewId, setActivePlanViewId,
    setMeasurementPanelOpen, setActiveMeasurementTool,
    gpuBackend, setGpuBackend,
    setValidationPanelOpen,
  } = useUIStore()
  // Hiding something repaints the filters over the isolation: put it back without it.
  useEffect(() => {
    if (!findingIsolation.reapply((t) => hiddenElements.has(makeHiddenKey(t.modelId, t.expressId)))) clearFindingIsolation()
  }, [findingIsolation, clearFindingIsolation, hiddenElements])

  const {
    models: sceneModels,
    activeModelId,
    addModel:           addSceneModel,
    setModelVisible:    setSceneModelVisible,
    setModelTransform:  setSceneModelTransform,
    setActiveModel:     setSceneActiveModel,
    removeModel:        removeSceneModel,
    clearScene,
  } = useSceneStore()

  // Models put where a project says (lib/place-model), in metres of the project:
  // how they fall on the scene is only known with the others in it.
  const anyPlacedRef = useRef(false)
  const placeModelRef = useRef(async (id: string | null, p: Placing | null): Promise<void> => {
    if (p) anyPlacedRef.current = true
    if (!anyPlacedRef.current) return
    const { placeAll } = await import('./lib/place-model'), api = viewerApiRef.current, scene = useSceneStore.getState(), ids = scene.models.map((m) => m.id)
    if (!api || (id && !ids.includes(id))) return
    for (const [who, t] of placeAll(api, ids, id && p ? { id, p } : undefined)) { scene.setModelTransform(who, t); scene.setPlacedByHand(who, true) }
  })
  useEffect(() => { void placeModelRef.current(null, null) }, [sceneModels.length])

  // A model reopened from a saved federation (.ifcfed.json) gets its saved
  // state back. Registered here, not in a panel, so it works from an empty
  // scene. Not an undo step: it is the starting state, not an edit.
  useEffect(() => setRestoreApplier((id, a) => {
    const scene = useSceneStore.getState()
    if (!scene.models.some((m) => m.id === id)) return
    if (a.transform) {
      scene.setModelTransform(id, a.transform)
      viewerApiRef.current?.setModelTransform(a.transform, id)
    }
    // Only from a project of this browser: a file that comes from outside does not say this.
    if (a.placing && togetherIn(window.location.search)) void placeModelRef.current(id, a.placing)
    if (a.placedByHand) scene.setPlacedByHand(id, true)
    useFederationStore.getState().setOpacity(id, a.opacity)
    if (!a.visible) {
      scene.setModelVisible(id, false)
      viewerApiRef.current?.setModelVisible(id, false)
    }
  }), [])

  // Saved views keep the camera and cuts too; this is how they read and put
  // them back (federation bar and .ifcfed.json open share it).
  useEffect(() => setViewHooks({
    capture: () => {
      const api = viewerApiRef.current
      if (!api) return {}
      const look: ViewLook = {}
      const cam = api.getCameraViewpoint()
      if (cam) {
        look.camera = {
          position: [cam.position.x, cam.position.y, cam.position.z],
          target: [cam.target.x, cam.target.y, cam.target.z],
          projection: cam.orthoWorldHeight !== undefined ? 'orthographic' : 'perspective',
        }
      }
      const cuts = api.getSections().getActivePlanes()
      look.sections = cuts.map((c) => ({ point: [c.point.x, c.point.y, c.point.z], normal: [c.normal.x, c.normal.y, c.normal.z] }))
      return look
    },
    apply: (view) => {
      const scene = useSceneStore.getState()
      const fed = useFederationStore.getState()
      const r = resolveView(view, scene.models)
      for (const m of scene.models) {
        if (!(m.id in r.visible) || r.visible[m.id] === m.visible) continue
        scene.setModelVisible(m.id, r.visible[m.id])
        viewerApiRef.current?.setModelVisible(m.id, r.visible[m.id])
      }
      for (const [mid, o] of Object.entries(r.opacity)) fed.setOpacity(mid, clampOpacity(o))
      fed.setColorByDiscipline(view.colorByDiscipline)
      const api = viewerApiRef.current
      if (!api) return
      if (view.camera) {
        const [px, py, pz] = view.camera.position
        const [tx, ty, tz] = view.camera.target
        api.setCameraLookAt({ x: px, y: py, z: pz }, { x: tx, y: ty, z: tz }, true)
      }
      if (view.sections) {
        api.getSections().applyPlanes(view.sections.map((c) => ({
          point: { x: c.point[0], y: c.point[1], z: c.point[2] },
          normal: { x: c.normal[0], y: c.normal[1], z: c.normal[2] },
        })))
      }
    },
  }), [])

  // What used to be one flag is now a reading of the queue. 'loading' means
  // something is still loading — models already in the scene stay fully usable
  // meanwhile (the toolbar is told 'loaded' as soon as one model is in; the
  // loading indicator carries the activity). The deep-link effects keyed on
  // 'loaded' therefore wait for the WHOLE initial batch, which is what a
  // `?model=a,b&select=…` link needs.
  // Managed IFC loads that are actually working — not a job the user paused,
  // not a point cloud / mesh / terrain fetch the manager merely tracks. Those
  // must never hold the app in 'loading': a ?scan= link would tear its own
  // deep-link effect down on the first scan, and a paused file would block
  // ?validate and georef extraction indefinitely.
  const loadsActive = useLoadingStore((s) => s.summary.managedActive > 0)

  // An IDS dropped together with IFCs checks them as soon as they are in:
  // drop the folder, get the results. Waits for the upload review and every
  // load to settle, and for at least one NEW model (the baseline is the count
  // when the drop happened — a scene that already had models must not be
  // checked before the dropped ones arrive).
  const idsAutoRun = useIdsStore((s) => s.autoRunPending)
  const idsAutoBaseline = useRef(0)
  const { runAll: runIdsOnAll } = useIdsRun()
  useEffect(() => {
    if (!idsAutoRun || loadsActive || showUpload) return
    if (sceneModels.length <= idsAutoBaseline.current) return
    useIdsStore.getState().setAutoRunPending(false)
    void runIdsOnAll().then(() => {
      const st = useIdsStore.getState()
      if (Object.keys(st.resultsByModel).length > 0) {
        st.setPanelOpen(true)
        toast(tToolbar('drop.idsChecked', { file: st.fileName ?? '', count: sceneModels.length }), 'success')
      }
    })
  }, [idsAutoRun, loadsActive, showUpload, sceneModels.length, runIdsOnAll, tToolbar])

  // `?view=` / `?turntable=` (the article preset): the presentation shot,
  // taken the first time the loads settle with something in the scene —
  // whoever loaded it: the URL, the SDK's addFromUrl, bytes from a host.
  // Once only: after that the camera belongs to the reader and the tools.
  const presentationShotRef = useRef(false)
  useEffect(() => {
    if (loadsActive || presentationShotRef.current) return
    // An exact camera with a map is applied after the map's own flight (below).
    const camera = urlParams.map ? undefined : urlParams.camera
    if (!urlParams.view && !urlParams.turntable && !camera) return
    if (useSceneStore.getState().models.length === 0) return
    // A short quiet first: the SDK loads a federated set one model at a time,
    // and the queue is briefly idle between them.
    const timer = window.setTimeout(() => {
      if (presentationShotRef.current) return
      presentationShotRef.current = true
      const api = viewerApiRef.current
      if (!api) return
      if (camera) api.setCameraLookAt(vec3(camera.position), vec3(camera.target), false)
      else if (urlParams.view) api.setCameraPreset(urlParams.view, { fill: urlParams.fill ?? 0.85, animate: false })
      if (urlParams.turntable) api.setTurntable(true, urlParams.turntable)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [loadsActive, urlParams])
  // The link asks for the file's colours once; after that the switch of the map panel has them.
  const fileColours = useGeoStore((s) => s.modelColours === 'file')
  const fileColoursOn = useRef(false)
  useEffect(() => { if (urlParams.finish === 'file') useGeoStore.getState().setModelColours('file') }, [urlParams])
  // `?grid=0` / `?finish=clay` (product pages): applied each time the loads
  // settle, so models added later by the SDK get the same treatment.
  useEffect(() => {
    if (loadsActive) return
    if (urlParams.grid !== false && !urlParams.finish && !fileColours && !fileColoursOn.current) return
    if (useSceneStore.getState().models.length === 0) return
    const api = viewerApiRef.current
    if (!api) return
    if (fileColoursOn.current && !fileColours) void api.setPresentationLook(null)
    fileColoursOn.current = fileColours
    if (urlParams.finish === 'clay') {
      void api.setPresentationLook({ base: 'clay', baseColor: CLAY_FINISH, baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: urlParams.grid === false })
    } else if (urlParams.grid === false) {
      api.setGridVisible(false)
    }
    if (fileColours) void api.setPresentationLook({ base: 'file', baseColor: CLAY_FINISH, baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: urlParams.grid === false })
    // Soft daylight: the default studio light's navy ground bounce turns every wall blue on a light page.
    else if (urlParams.finish && urlParams.finish !== 'file') api.setLighting(LIGHTS.morning.light)
  }, [loadsActive, urlParams, fileColours])
  // `?section=` (a scene's own cut): once, when the first loads settle. After that it is the section tool's.
  const linkedCutRef = useRef(false)
  useEffect(() => {
    if (!urlParams.section || loadsActive || linkedCutRef.current || sceneModels.length === 0) return
    linkedCutRef.current = true
    viewerApiRef.current?.getSections().applyPlanes([{ point: vec3(urlParams.section.point), normal: vec3(urlParams.section.normal) }])
  }, [loadsActive, sceneModels.length, urlParams])
  // Auto-frame (every embed, SDK 1.18): each time the loads settle with a
  // different set of models, frame them all from iso with a margin. The
  // loader's own fit puts the box edge to edge, head-on — a catalogue window
  // then touched every side of the frame and read as a flat panel.
  // `?autoframe=0` leaves the camera to the loader and the host; a `?view=` or
  // `?camera=` shot (the article preset) is the presentation effect's above.
  const autoFrame = urlParams.autoFrame ?? (embedChrome.embed && !urlParams.view && !urlParams.camera)
  const autoFramedRef = useRef('')
  useEffect(() => {
    if (!autoFrame || loadsActive) return
    const ids = sceneModels.map((m) => m.id).join('|')
    if (!ids || ids === autoFramedRef.current) return
    // The same short quiet as the presentation shot: a federated set arrives
    // one model at a time.
    const timer = window.setTimeout(() => {
      autoFramedRef.current = ids
      // The view that they saved with the models of a project says from where.
      const saved = togetherIn(window.location.search)?.projectId
      if (saved && useFederationStore.getState().views.some((v) => v.camera && v.id.startsWith(`pj:${saved}:`))) return
      viewerApiRef.current?.setCameraPreset(urlParams.view ?? 'iso', { fill: urlParams.fill ?? 0.8 })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [autoFrame, loadsActive, sceneModels, urlParams])

  const loadingState: 'idle' | 'loading' | 'loaded' | 'error' =
    loadsActive ? 'loading' : sceneModels.length > 0 ? 'loaded' : loadError ? 'error' : 'idle'
  useEffect(() => {
    const scene = bootedScene()
    if (!scene || sceneAppliedRef.current) return
    if (scene.doc.models.length > 0 && loadingState !== 'loaded' && loadingState !== 'error') return
    sceneAppliedRef.current = true
    const { doc, warnings } = scene
    const twin = doc.twin && (doc.twin.sources.length > 0 || doc.twin.bindings.length > 0) ? doc.twin : null
    if (doc.layers.length > 0 || twin) {
      // Its data layers and live sources are other people's servers: the
      // visitor is asked once, for all of them, before any is contacted.
      void (async () => {
        const hosts = [...new Set([...await layersSetupHosts(doc.layers), ...hostsIn(twin?.sources ?? [])])].sort()
        const accepted = await confirmExternalData(!twin ? 'layers' : doc.layers.length === 0 ? 'twin' : 'scene', hosts)
        if (!accepted) { toast(tCommon('externalData.skipped'), 'info'); return }
        if (doc.layers.length > 0) {
          useVectorLayerStore.getState().setSetupText(JSON.stringify({ format: 'ifc-viewer-data-layers', v: 1, layers: doc.layers }))
        }
        if (twin) {
          setTwinPersistence(false)
          useTwinDeviceStore.getState().replaceAll(twin.sources, twin.bindings)
          // A tour whose steps show their own bindings starts at its first, also when nobody opens it.
          if (doc.story?.steps[0]?.show) useTwinDeviceStore.getState().setResting((await import('./lib/scene-doc/scene-story')).restingBindings(doc.story.steps, 0))
        }
      })()
    }
    const notes = doc.meta.notes ?? []
    if (notes.length > 0) toast(`${doc.meta.title} — ${notes.join(' ')}`, 'info', { duration: 16000 })
    if (warnings.length > 0) console.warn('[scene] parts skipped:', warnings)
  }, [loadingState])
  // `?scene=grandvalira` has no model: the place anchors the map, which comes
  // up with its terrain (the ski layer drapes on it, SkiPanel). A model loaded
  // later keeps its own georeference; this only runs on an empty scene.
  const skiMapRequestedRef = useRef(false)
  useEffect(() => {
    if (!skiScene || skiMapRequestedRef.current || !isGisEnabled()) return
    if (loadsActive || sceneModels.length > 0) return
    skiMapRequestedRef.current = true
    void import('./lib/ski/ski-twin').then(({ grandvaliraAnchor }) => {
      const anchors = useSceneAnchorStore.getState()
      const geo = useGeoStore.getState()
      if (!anchors.anchor && !geo.placement) geo.setPlacement(anchorToPlacement(anchors.claim(grandvaliraAnchor())))
      return dispatchPanelCommand('sdk:site', { enabled: true, terrain: true }, {
        unavailable: 'Map mode did not come up in time', timeoutMs: 120_000, subscriberTimeoutMs: 60_000,
      })
    }).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err)
      if (message === MAP_CONSENT_DECLINED) { toast(tToasts('model.mapDeclined'), 'info'); return }
      console.error('[App] ski scene map failed:', message)
      toast(tToasts('model.mapFailed', { message }), 'error')
    })
  }, [skiScene, loadsActive, sceneModels.length, tToasts])

  // Keep a phone's screen on while something runs on its own: a big model
  // streaming in, or a tour playing. See useWakeLock.
  useWakeLock(loadsActive || tourMode === 'playing')
  // Toolbar-less presets put the loading indicator in the bottom-left corner
  // the OPFS badge also uses; while there is anything to show there, the
  // badge (whose click clears the cache) yields the corner.
  const hasLoadHistory = useLoadingStore((s) => s.jobs.length > 0)
  const activeFromCache = useLoadingStore((s) => (
    activeModelId ? jobForModel(s.jobs, activeModelId)?.metrics.fromCache === true : false
  ))

  // Georef extractions land asynchronously, one per model. Subscribed rather
  // than read on demand so map placement re-runs the moment a model's
  // coordinates arrive — see the satellite resolver below.
  const georefByModel = useGeoStore((s) => s.georefByModel)
  /** Models a full georef extraction has already been requested for. */
  const georefRequestedRef = useRef<Set<string>>(new Set())

  // Undo/redo keyboard shortcuts
  useEditorHistory()

  // Persist tree preferences across sessions
  usePersistedPreferences()
  useFoldWhenShort()

  // Validation lifecycle
  const validation = useValidationRunner()

  const searchAllowedRef = useRef(false)
  // ── Global keyboard shortcuts ─────────────────────────────────────────────
  // Ctrl+Shift+V — validate | ? — shortcut help
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (route !== 'viewer') return
      // Don't fire shortcuts when typing in an input / textarea / contenteditable
      const target = e.target as HTMLElement
      const inInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      const mod = e.ctrlKey || e.metaKey

      if (mod && e.shiftKey && e.key === 'V') {
        e.preventDefault()
        if (validation.canRun || validation.needsIfc) {
          void validation.runAll(undefined, true)
        }
      }

      // Also from inside a field: it is how you leave one for something else.
      if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && searchAllowedRef.current) {
        e.preventDefault()
        const s = useSearchStore.getState()
        s.setOpen(!s.open)
      }

      if (e.key === '?' && !inInput && !mod) {
        e.preventDefault()
        setShowHelp((v) => !v)
      }

      // ── Element control shortcuts (no modifier, not while typing) ──────────
      // Use viewerApiRef / store setters directly (both declared above) so this
      // effect needn't depend on handlers defined later in the component.
      if (!inInput && !mod) {
        const key = e.key.toLowerCase()

        // F, or Blender's numpad point — frame/zoom to the selected element
        if ((key === 'f' || e.code === 'NumpadDecimal') && selected) {
          e.preventDefault()
          viewerApiRef.current?.focusElement(parseInt(selected.id, 10), selected.modelId)
        }

        // H — hide selected element · Shift+H — restore full visibility
        if (key === 'h') {
          if (e.shiftKey) {
            if (hiddenElements.size > 0 || isolatedElement != null || isolated != null || findingIsolation.active) {
              e.preventDefault()
              clearFindingIsolation()
              clearHiddenElements()
              setIsolatedElement(null)
              setIsolatedElementModel(null)
              setIsolated(null)
            }
          } else if (selected) {
            e.preventDefault()
            setSelectedVisible(setElementsVisible, parseInt(selected.id, 10), false, selected.modelId ?? '')
          }
        }

        // I — isolate selected element (toggle): show only it, hide everything else
        if (key === 'i' && selected) {
          e.preventDefault()
          const id = parseInt(selected.id, 10)
          if (isolateSelection(id, selected.modelId)) return
          clearFindingIsolation()
          const toggled = isolatedElement === id ? null : id
          setIsolatedElement(toggled)
          setIsolatedElementModel(toggled != null ? (selected.modelId ?? null) : null)
          setIsolated(null)
        }
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, validation.isRunning, validation.canRun, selected, hiddenElements, isolatedElement, isolated, clearHiddenElements, setElementsVisible, findingIsolation, clearFindingIsolation, isolateSelection])

  // Element focus/select/reveal handlers
  const elementFocus = useElementFocus(viewerApiRef, modelTreeRef)
  useSelectionSet(viewerApiRef, route === 'viewer')

  // ── Loading pipeline ──────────────────────────────────────────────────────
  // Every load — upload, drop, demo set, ?model=, SDK bytes, companion — is a
  // job in the loading manager (src/lib/loading, docs/MODEL_LOADING.md). What
  // App owns is the reaction: these hooks are refreshed on every render, so a
  // commit always runs the current closures (validation.run's `canRun`,
  // `embedChrome`, the setters) instead of the ones captured when the load
  // started.

  const loadHooks: LoadingHooks = {
    beforeSubmit: ({ sceneEmpty }) => {
      setRoute('viewer')
      perfMonitorRef.current?.noteLoadStart()
      setLoadError(null)
      // D-19: only the first model of an empty scene resets interaction state.
      // Loading more models must not disturb selection/visibility.
      if (sceneEmpty) {
        setModelInfo(null)
        setSelected(null)
        setHidden(new Set(DEFAULT_HIDDEN_TYPES))
        setIsolated(null)
        setIsolatedElement(null)
        setIsolatedElementModel(null)
        clearHiddenElements()
      }
    },

    onModelLoaded: (info, fromCache, modelId, ctx) => {
      // Read BEFORE addSceneModel: was this the first model of an empty scene?
      const firstInScene = useSceneStore.getState().models.length === 0
      setModelInfo(info)
      setLoadError(null)
      // Re-apply category filters now that there is geometry to apply them to.
      //
      // The reactive effect in Viewer.tsx keys on the identity of the hidden
      // SET, and that set is built before the load starts — so it fires against
      // an empty scene and never again, because nothing about it changed. That
      // cost nothing while the default was "hide nothing"; the moment spaces
      // started hidden by default it meant they were not.
      setHidden((prev) => new Set(prev))
      // In embed mode the host decides whether the validation panel auto-opens
      // (the 'minimal' preset keeps it collapsed so only the 3D + score show).
      // On a phone the sheet covers the model the user just opened: they reach
      // it from the bottom nav (Validar) when they want it.
      // First model into an empty scene only: a drawer the user collapsed is
      // not reopened by later loads (the strip still shows the score and
      // counts). A panel that reappears on its own reads as a bug.
      const isPhone = isShortTouch() || window.matchMedia('(max-width: 767px)').matches
      // Revision compare loads A and B into the scene: no panel, no validation run.
      const rc = useRevisionStore.getState()
      const comparing = rc.active || rc.phase === 'reading'
      // Without its IFC there is nothing to validate: no panel, no queued run.
      const noIfc = lacksIfc(modelId)
      // Come from the workspace to see the models together: they were checked there.
      const together = !!togetherIn(window.location.search) || isQuiet()
      // A scene is there to be looked at, and `?validate=0` asked for no checks: the
      // drawer would cover half of the view with an empty list.
      const onlyLooking = !urlParams.autoValidate || !!bootedScene()
      if (embedChrome.openPanel && !isPhone && firstInScene && !comparing && !noIfc && !together && !onlyLooking) {
        useIdsStore.getState().setPanelOpen(false) // bottom slot is exclusive with the IDS panel
        setValidationPanelOpen(true)
        trackValidationPanelOpened({ trigger: 'auto' })
      }
      // Notify an embedding parent (CDE / blog) that a model is ready, echoing
      // the SDK requestId of THIS job so it resolves the right add() promise.
      // How far the viewer moved the geometry for precision (a file drawn in
      // UTM, docs/FAR_COORDINATES.md), in IFC axes, so a host can translate
      // between what it sees and the file's real coordinates.
      const shift = viewerApiRef.current?.getModelCoordination(modelId) ?? null
      // Model list tile: a small still of this model alone (skipped for big ones).
      void import('./lib/model-thumbnail').then(({ scheduleModelThumbnail }) =>
        scheduleModelThumbnail(viewerApiRef.current, modelId, modelRegistry.get(modelId)?.ifcBuffer.byteLength ?? 0))
      emitEmbedEvent('model-loaded', {
        modelId,
        fileName: info.fileName,
        elementCount: info.elementCount,
        fromCache,
        coordination: shift ? toIfcAxes(shift) : null,
        requestId: ctx.requestId ?? undefined,
      })
      progressRelayRef.current.delete(ctx.jobId)

      // Track when a second (or later) model is loaded into the scene
      if (!firstInScene) trackFeatureUsed({ feature: 'multi_model' })

      // Use the stable sceneModelId from the viewer so ScenePanel and multi-model code align
      // A file drawn shifted (map coordinates in its vertices) says so in the
      // Scene panel: drawn = real + shift, so the geometry is really at −shift.
      const far = shift ? toIfcAxes(shift) : null
      addSceneModel(modelId, info, {
        mapCoordsKm: far && Math.hypot(far.x, far.y) > MAP_COORDS_MIN_M
          ? { east: -far.x / 1000, north: -far.y / 1000 }
          : null,
      })

      const isDemo = ctx.origin === 'demo' || ctx.origin === 'companion' || DEMO_FILENAMES.has(info.fileName)
      if (!fromCache) perfMonitorRef.current?.noteLoadDone(info.fileSize / 1_048_576)
      trackFileOpened({
        file_size_mb:  Math.round((info.fileSize / 1_048_576) * 10) / 10,
        element_count: info.elementCount,
        source:        isDemo ? 'demo' : 'upload',
        from_cache:    fromCache,
      })

      console.info(
        `[IFC] Loaded "${info.fileName}" (${info.elementCount} elements, id: ${modelId})` +
        (fromCache ? ' — from cache ⚡' : ' — parsed fresh'),
      )
      // Members of a batch are summarised once when the batch settles, so a
      // six-file federation does not stack six toasts.
      if (ctx.batchSize <= 1) {
        const loadedText = fromCache
          ? tToasts('model.loadedFromCache', { fileName: info.fileName, count: info.elementCount })
          : tToasts('model.loaded', { fileName: info.fileName, count: info.elementCount })
        // Elements the 3D leaves out: one more line on this same toast, with the
        // way to their list in the Loading Center. Same surfaces as every other
        // word to the user; elsewhere, and in a batch, the row alone says it.
        const undrawn = largeFileDoorOkRef.current
          ? getLoadManager().getSnapshot().jobs.find((j) => j.id === ctx.jobId)?.metrics.undrawn
          : undefined
        const undrawnText = undrawn ? undrawnLine(undrawn, i18n.getFixedT(null, 'loading')) : null
        if (undrawnText) {
          toast(`${loadedText}. ${undrawnText}`, 'success', {
            duration: 9000,
            action: { label: i18n.t('loading:undrawn.show'), run: () => useLoadingStore.getState().openCenter(ctx.jobId) },
          })
        } else toast(loadedText, 'success')
      }
      // `?validate` (default on) means "validate after load" — the Health Score
      // the landing promises. The old loader captured `validation.run` when the
      // load STARTED, while `canRun` was still false, so in practice it skipped
      // the first model and every member of a URL list or demo set. Now every
      // model is validated, once the queue is idle: validation parses the IFC
      // again in WASM, and doing that while other models convert slows both.
      // …except a heavy file on a phone: that parse, right after the load, is
      // what ends the tab. The Validate button is still there.
      if (noIfc) {
        toast(tToasts('model.openedWithoutIfc'), 'info', { duration: 9000 })
        if (urlParams.autoValidate) emitEmbedEvent('validation-failed', { modelId, message: 'Not validated: the model was opened without its original IFC' })
      } else if (urlParams.autoValidate && !comparing) {
        if (isHeavyConvert(modelRegistry.get(modelId)?.ifcBuffer.byteLength ?? 0)) {
          toast(tToasts('model.notAutoValidated'), 'info', { duration: 9000 })
          emitEmbedEvent('validation-failed', { modelId, message: 'Not validated automatically: large file on a device with little memory' })
        } else pendingAutoValidateRef.current.add(modelId)
      }
    },

    onLoadFailed: (job, error) => {
      console.error('[IFC] Load failed:', job.fileName, `${error.code}@${error.phase ?? '-'}`, error.message)
      setLoadError(error.message)
      progressRelayRef.current.delete(job.id)
      // Analytics get the failure CLASS, never the raw message: those embed the
      // file name, which must not leave the browser.
      trackFileOpenFailed({
        error_msg: `${error.code}@${error.phase ?? 'unknown'}`,
        error_kind: errorKindOf(error.message),
        ...(setupStepOf(error.message) ? { setup_step: setupStepOf(error.message) } : {}),
        ...(job.sizeBytes > 0 ? { file_size_mb: Math.round((job.sizeBytes / 1_048_576) * 10) / 10 } : {}),
      })
      // Every failed load inside an iframe reaches the host, SDK-initiated or
      // not: a plain `?model=` embed (the EmbedModal snippet, the blog's
      // SpatialMediaDemo) switches to its error state on this event alone. URL
      // loads report `url`, as they always have; bytes/file loads `name`.
      emitEmbedEvent('model-error', {
        ...(job.sourceUrl ? { url: job.sourceUrl } : { name: job.fileName }),
        message: error.message,
        requestId: job.requestId ?? undefined,
      })
      // A converted model has no IFC to fall back on or to offer converting.
      // (`device-memory` was not tried yet: it keeps its "try anyway" below.)
      if (job.converted && error.code !== 'device-memory') {
        toast(i18n.t('honey-jobs:large.openFailed'), 'error')
        return
      }
      const reason = error.code === 'http'
        ? i18n.t('loading:error.http', { status: error.httpStatus ?? '?' })
        : i18n.t(`loading:error.${error.code}`)
      // A large file the browser could not take is the strongest intent to pay
      // we measure. No server processing exists: an inline door (LargeFileDoor)
      // asks for an email instead — once per session, full viewer only.
      const sizeMb = Math.round(job.sizeBytes / 1_048_576)
      perfMonitorRef.current?.noteLoadFailed(job.sizeBytes / 1_048_576, errorKindOf(error.message))
      // With cf-jobs configured (T-399) the door offers the real server
      // conversion for the failed IFC, when size or the device can be the cause.
      const failedFile = (() => { const s = getLoadManager().failedSource(job.id); return s?.type === 'file' ? s.file : null })()
      const largeDecision = failedFile
        ? largeOfferDecision({ sizeBytes: failedFile.size, source: 'failure', jobsEnabled: largeConvertEnabled(), isIfc: isIfcName(failedFile.name), errorCode: error.code })
        : 'legacy'
      const realOffer = largeDecision === 'offer' || largeDecision === 'waitlist'
      if (!isFileFault(error.code) && (realOffer || sizeMb >= LARGE_FILE_FAKE_DOOR_MB) && largeFileDoorOkRef.current && !largeFileDoorShownRef.current) {
        largeFileDoorShownRef.current = true
        perfNoticeShownRef.current = true
        largeFileDoorFileRef.current = realOffer ? failedFile : null
        setLargeFileDoorMb(sizeMb)
        // Exposure, so zero emails can be told apart from zero chances.
        trackServerProcessingOffered({ file_size_mb: sizeMb, source: 'failure' })
      }
      if (error.code === 'device-memory') {
        toast(tToasts('model.loadFailedNamed', { fileName: job.displayName, reason }), 'warning', {
          duration: 0,
          action: { label: tToasts('model.tryAnyway'), run: () => { setLoadError(null); getLoadManager().retry(job.id) } },
        })
        return
      }
      // The geometry did not fit (a 300–400 MB model, typically) but the file is
      // readable IFC: offer the Health Score without the 3D instead of a dead end.
      const source = getLoadManager().failedSource(job.id)
      if (canValidateWithout3d(error.code, source)) {
        toast(tToasts('model.loadFailedNamed', { fileName: job.displayName, reason }), 'error', {
          duration: 0,
          action: {
            label: i18n.t('loading:validationOnly.action'),
            run: () => {
              trackFeatureUsed({ feature: 'validation_only' })
              setLoadError(null)
              toast(i18n.t('loading:validationOnly.running', { fileName: job.displayName }), 'info')
              validateWithout3d(source!, job.fileName).then(
                // Validated, but still no 3D: the moment server processing would help.
                () => toast(i18n.t('loading:validationOnly.done', { fileName: job.displayName }), 'success'),
                (err: unknown) => toast(i18n.t('loading:validationOnly.failed', {
                  fileName: job.displayName, reason: err instanceof Error ? err.message : String(err),
                }), 'error'),
              )
            },
          },
        })
        return
      }
      toast(tToasts('model.loadFailedNamed', { fileName: job.displayName, reason }), 'error')
    },

    onLoadCancelled: (job) => {
      progressRelayRef.current.delete(job.id)
      // A host awaiting add() must hear about it — silence would look like a
      // 120 s hang on its side.
      emitEmbedEvent('model-error', {
        ...(job.sourceUrl ? { url: job.sourceUrl } : { name: job.fileName }),
        message: 'Load cancelled',
        requestId: job.requestId ?? undefined,
      })
    },

    onProgress: (job) => {
      // Relay load progress to an embedding parent (SDK `model-progress`), for
      // every load in the iframe as before — correlated by the job's own
      // requestId when it has one. Only while the job is still loading: the
      // background phases after commit (stream, index) must not re-show a
      // progress bar the host hid on model-loaded.
      if (!isEmbedded() || !ACTIVE_STATUSES.has(job.status)) return
      const now = Date.now()
      const prev = progressRelayRef.current.get(job.id)
      if (prev && now - prev.at < 250) return
      const percent = Math.max(prev?.percent ?? 0, Math.round(job.progress.fraction * 100))
      progressRelayRef.current.set(job.id, { at: now, percent })
      emitEmbedEvent('model-progress', {
        percent,
        phase: legacyPhase(job.phase, job.status),
        requestId: job.requestId ?? undefined,
      })
    },

    // A scan or a mesh that failed, whatever started it — the panels, a drop,
    // ?scan=, the SDK. One toast per failure, named, with the runner's own
    // reason; the panels no longer toast themselves, and a dropped file no
    // longer fails into the console alone. Never the SDK's model-error: that
    // event is about models (see LoadingHooks.onSourceFailed).
    onSourceFailed: (job, error) => {
      console.warn(`[App] ${job.kind} load failed:`, job.fileName, `${error.code}@${error.phase ?? '-'}`, error.message)
      void describeSourceError(error, job.kind).then((reason) => {
        toast(tToasts('model.loadFailedNamed', { fileName: job.displayName, reason }), 'error')
      })
    },

    onBatchSettled: (batch, counts) => {
      if (counts.loaded + counts.failed === 0) return
      if (counts.failed > 0) {
        toast(tToasts('model.batchPartial', { name: batch.name, loaded: counts.loaded, failed: counts.failed }), 'warning')
      } else if (!useRevisionStore.getState().active && useRevisionStore.getState().phase !== 'reading') {
        // Revision compare shows its own progress; this toast covered its header on a phone.
        toast(tToasts('model.batchLoaded', { name: batch.name, count: counts.loaded }), 'success')
      }
    },

    onIdle: () => {
      // Only models still in the scene: an idle that coincides with a clear or
      // a trip to the landing must not start a validation of a model that is
      // about to be (or was just) torn down.
      const inScene = new Set(useSceneStore.getState().models.map((m) => m.id))
      const ids = [...pendingAutoValidateRef.current].filter((id) => inScene.has(id) && modelRegistry.get(id))
      pendingAutoValidateRef.current.clear()
      if (ids.length === 0) return
      // Opened together from the workspace, that checked them when they came:
      // reading them all again is what the scene would wait for when they are
      // big. The Validate button does it for whoever wants it.
      if (togetherIn(window.location.search) && ids.reduce((n, id) => n + (modelRegistry.get(id)?.ifcBuffer.byteLength ?? 0), 0) > HEAVY_CONVERT_BYTES) return
      // Through the queue, one at a time (validation is a single global run).
      // A failure reaches an embedding host as `validation-failed`; the app
      // itself already toasted it.
      for (const id of ids) void validateForHost(id).catch(() => undefined)
    },

    removeModel: (modelId) => handleRemoveModel(modelId),

    focusModel: (modelId) => {
      handleSetActiveModel(modelId)
      viewerApiRef.current?.frameActiveModel()
    },

    createGroup: (name, fileKeys) => useSceneGroupStore.getState().createGroup(name, fileKeys),
  }

  const {
    loadFile,
    loadUrls,
    loadBytes,
    memoryStats,
    cacheEntries,
    deleteFromCache,
    opfsAvailable,
  } = useIfcLoader({ viewerApiRef, hooks: loadHooks })

  // ── Sync the 3D overlay channel (validation OR IDS — mutually exclusive) ──
  // One combined effect: with two separate effects the disable-side of one
  // channel could clear the freshly applied highlights of the other (shared
  // bookkeeping in the viewer). IDS wins deterministically if both flags are
  // ever true (the toggle handlers prevent that state).

  const idsHighlightMode = useIdsStore((s) => s.highlightMode)
  const idsResultsByModel = useIdsStore((s) => s.resultsByModel)

  // Advanced overlay UX knobs (OverlayHud) — folded into the apply call so changing
  // a filter / slider re-runs this effect and repaints with the new look.
  const ovSeverities   = useOverlayStore((s) => s.severities)
  const ovGhostOpacity = useOverlayStore((s) => s.ghostOpacity)
  const ovXray         = useOverlayStore((s) => s.xray)
  const ovRuleFocus    = useOverlayStore((s) => s.ruleFocus)

  const compareHighlight = useCompareStore((s) => s.highlight)
  const compareDiff      = useCompareStore((s) => s.diff)
  const compareHead      = useCompareStore((s) => s.head.modelIds)
  const compareBase      = useCompareStore((s) => s.base.modelIds)
  // Revision compare paints the overlay channel itself (five colours, old
  // revision ghosted); validation and IDS colours wait until it closes.
  const revisionActive   = useRevisionStore((s) => s.active)
  const revisionBusy     = useRevisionStore((s) => s.active || s.phase === 'reading')

  useEffect(() => {
    const viewer = viewerApiRef.current
    if (!viewer) return
    if (revisionActive) return
    const opts = { severities: ovSeverities, ghostOpacity: ovGhostOpacity, xray: ovXray }
    if (compareHighlight && compareDiff) {
      // Version diff on the shared overlay channel: removed=error, modified=warning, added=info.
      viewer.setValidationHighlights(planCompareOverlay(compareDiff, compareHead, compareBase), true, opts)
    } else if (idsHighlightMode) {
      const failures = Object.entries(idsResultsByModel).flatMap(([mid, r]) =>
        r.specs.flatMap((s) => {
          // EIR specs carry their severity in the identifier ("eir:warning") so
          // the 3D overlay can paint warnings/info distinctly; plain IDS specs
          // have no severity → the controller uses the single idsFail colour.
          const sev = s.identifier?.startsWith('eir:') ? s.identifier.slice(4) : undefined
          const severity = sev === 'error' || sev === 'warning' || sev === 'info' ? sev : undefined
          return s.failures
            .filter((f) => f.expressId >= 0)
            .map((f) => ({ expressId: f.expressId, modelId: mid, severity }))
        }),
      )
      viewer.setIdsHighlights(failures, true, opts)
    } else if (validationMode) {
      const issues = result?.issues ?? []
      viewer.setValidationHighlights(ovRuleFocus ? issues.filter((i) => i.ruleId === ovRuleFocus) : issues, true, opts)
    } else {
      viewer.setValidationHighlights([], false) // clears the shared overlay channel
    }
  }, [validationMode, result, idsHighlightMode, idsResultsByModel, ovSeverities, ovGhostOpacity, ovXray, ovRuleFocus, compareHighlight, compareDiff, compareHead, compareBase, revisionActive])

  // ── Validation for hosts: the queue, and what it tells them ───────────────
  // Auto-validation after a load and the SDK's validate() both go through
  // validation-queue (see why there). The queue announces its own runs with
  // THAT model's numbers; `announcedResultRef` / `queuedRunRef` keep the
  // result effect below from announcing the same run a second time.
  const announcedResultRef = useRef<unknown>(null)
  const queuedRunRef = useRef(0)
  const validateForHost = useCallback((modelId?: string, force = false): Promise<QueuedValidationResult> => {
    let started: string | null = null
    return queueValidation(modelId, {
      force,
      onStart: (id) => {
        started = id
        queuedRunRef.current++
        emitEmbedEvent('validation-started', { modelId: id })
      },
    }).then((r) => {
      announcedResultRef.current = useValidationStore.getState().result
      emitEmbedEvent('validation-completed', {
        modelId:      r.modelId,
        qualityScore: r.result.qualityScore ?? null,
        errors:       r.result.stats.errors,
        warnings:     r.result.stats.warnings,
        info:         r.result.stats.info,
        total:        r.result.stats.total,
      })
      return r
    }, (err: unknown) => {
      const message = err instanceof Error ? err.message : String(err)
      emitEmbedEvent('validation-failed', { modelId: (err as { modelId?: string | null })?.modelId ?? modelId ?? null, message })
      throw err
    }).finally(() => {
      if (started) queuedRunRef.current--
    })
  }, [])

  // ── Analytics: track each completed validation run ────────────────────────
  const prevResultRef = useRef<typeof result>(null)
  useEffect(() => {
    if (!result || result === prevResultRef.current) return
    prevResultRef.current = result
    const topRule = Object.entries(result.stats.byRule ?? {})
      .sort(([, a], [, b]) => b - a)[0]?.[0] ?? null
    trackValidationCompleted({
      error_count:   result.stats.errors,
      warning_count: result.stats.warnings,
      info_count:    result.stats.info,
      quality_score: result.qualityScore ?? 0,
      duration_ms:   result.durationMs,
      top_rule:      topRule,
    })
    // Project memory (T-392): a numbers-only snapshot of this run, kept on
    // this device. Never inside someone else's page.
    if (!isEmbedded() && !embedChrome.embed) {
      const sceneModels = useSceneStore.getState().models
      const targetId = sceneModels.length === 1
        ? sceneModels[0].id
        : useValidationStore.getState().activeValidationModelId
      const target = sceneModels.find((m) => m.id === targetId)
      if (target) {
        let schema: string | null = null
        try {
          const buf = useModelStore.getState().getBuffer(target.id)
          if (buf) schema = schemaFromHeader(new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(2048, buf.byteLength))))
        } catch { /* schema is optional */ }
        void recordValidationRun(result, {
          fileName: target.fileName,
          elementCount: target.elementCount,
          schema,
          surfaceOk: largeFileDoorOkRef.current,
          accountEnabled: isAccountEnabled(),
          signedIn: useCloudAccountStore.getState().status === 'signed-in',
        })
      }
    }
    // Surface the Health Score + counts to an embedding host (CDE dashboard,
    // SDK) — for runs the visitor started; queued runs announce themselves.
    if (result === announcedResultRef.current || queuedRunRef.current > 0) return
    const models = useSceneStore.getState().models
    emitEmbedEvent('validation-completed', {
      // One model: these are its numbers. Several: the aggregate of all.
      modelId:      models.length === 1 ? models[0].id : null,
      qualityScore: result.qualityScore ?? null,
      errors:       result.stats.errors,
      warnings:     result.stats.warnings,
      info:         result.stats.info,
      total:        result.stats.total,
    })
  }, [result])

  // ── Post-aha invite nudge: surface the Mom-Test question once, after the ──
  // visitor's first aha, to an invited (non-public) visitor. For most segments
  // that is the first validation to complete.
  const feedbackTrigger = invite ? inviteFeedbackTrigger(invite) : null
  useEffect(() => {
    if (!result) return
    if (!invite || invite.sourceKind === 'public') return
    if (feedbackTrigger !== 'validation') return
    if (feedbackNudgeSpent || feedbackNudgeOpen) return
    setFeedbackNudgeOpen(true)
  }, [result, invite, feedbackTrigger, feedbackNudgeSpent, feedbackNudgeOpen])

  // The climate segment's aha is the solar analysis, not the Health Score that
  // validates itself seconds after load: wait for the first run to reach
  // 'done'. Keyed on the status TRANSITION — clear() bumps resultVersion too,
  // with status 'idle' — and held while a tour plays (the analysis may finish
  // under a presenter's walkthrough; the question waits for it to end).
  const [solarAnalysisDone, setSolarAnalysisDone] = useState(false)
  useEffect(() => {
    if (feedbackTrigger !== 'solarAnalysis' || solarAnalysisDone) return
    if (useSolarAnalysisStore.getState().status === 'done') { setSolarAnalysisDone(true); return }
    return useSolarAnalysisStore.subscribe((s, prev) => {
      if (s.status === 'done' && prev.status !== 'done') setSolarAnalysisDone(true)
    })
  }, [feedbackTrigger, solarAnalysisDone])
  useEffect(() => {
    if (!solarAnalysisDone || tourMode === 'playing') return
    if (!invite || invite.sourceKind === 'public') return
    if (feedbackNudgeSpent || feedbackNudgeOpen) return
    setFeedbackNudgeOpen(true)
  }, [solarAnalysisDone, tourMode, invite, feedbackNudgeSpent, feedbackNudgeOpen])

  // ── Analytics: SPA route transitions (virtual pageviews) ─────────────────
  useEffect(() => {
    const from = prevRouteRef.current
    prevRouteRef.current = route
    if (route === from) return
    // Only track transitions TO viewer/report — initial landing is captured by PostHog's pageview
    if (route === 'viewer' || route === 'report') {
      trackRouteChanged({ to: route, from })
    }
  }, [route])

  // ── Analytics: first element selected in 3D (session-once) ───────────────
  useEffect(() => {
    if (selected && !hasTrackedFirstInteraction.current) {
      hasTrackedFirstInteraction.current = true
      trackViewerFirstInteraction()
    }
  }, [selected])

  // ── Sync active model in sceneStore when the user clicks an element ───────
  // commitSelection in the viewer auto-activates the hit model, but doesn't
  // update the sceneStore. We derive it from the selected element's modelId.
  // Deliberately NOT depending on activeModelId: this must only re-anchor when
  // the SELECTION changes. With activeModelId in the deps, activating another
  // model in the Scene panel while an element stays selected would be reverted
  // here a tick later (the click appeared to do nothing).
  useEffect(() => {
    if (selected?.modelId && selected.modelId !== useSceneStore.getState().activeModelId) {
      setSceneActiveModel(selected.modelId)
    }
  }, [selected, setSceneActiveModel])

  // ── Phones: selecting no longer opens the full Properties sheet ───────────
  // It used to, on every tap — the element just picked vanished behind a wall
  // of property sets, and looking around meant closing it each time. Now a
  // tap shows the selection bar; the bar opens the element card; the card
  // opens the full inspector (components/mobile/MobileElementCard).
  // The card follows the selection, and closes when nothing is selected.
  const [elementCardOpen, setElementCardOpen] = useState(false)
  useEffect(() => { if (!selected) setElementCardOpen(false) }, [selected])
  // `embed` in a narrow frame (a phone, or a slim column of a product page):
  // no rail and no bottom nav there, so the pick opens the element card —
  // and from it every property — or such a visitor could never see one.
  useEffect(() => {
    if (!embedChrome.propertiesOnSelect || !selected) return
    if (window.matchMedia('(max-width: 767px)').matches) setElementCardOpen(true)
  }, [embedChrome.propertiesOnSelect, selected])

  // ── Screen readers: say what the tap selected ──────────────────────────────
  // A tap on a canvas gives VoiceOver nothing to read. This polite live region
  // announces the element (or that the selection was cleared).
  const { t: tViewerA11y } = useTranslation('viewer')
  const [selectionAnnouncement, setSelectionAnnouncement] = useState('')
  const hadSelection = useRef(false)
  useEffect(() => {
    if (selected) {
      hadSelection.current = true
      const type = selected.type.replace(/^IFC/i, '')
      setSelectionAnnouncement(tViewerA11y('elementCard.selected', { name: selected.name || type, type: type.charAt(0) + type.slice(1).toLowerCase() }))
    } else if (hadSelection.current) {
      setSelectionAnnouncement(tViewerA11y('elementCard.deselected'))
    }
  }, [selected, tViewerA11y])

  // ── Track desktop breakpoint so tree Panel is never rendered on mobile ──
  // react-resizable-panels allocates the Panel's flex share even when its
  // inner content is hidden, so we must not mount the Panel at all on mobile.
  // An article figure is a 650–720 px frame on a desktop page: the same line
  // as useIsMobile draws for it (520 px), or the spatial tree a post is about
  // went into a closed phone sheet.
  // The main column's lane geometry (--lane-drawer-h + column width). A stable
  // callback ref that sets no React state, so App never re-renders for it.
  const mainColumnLaneRef = useMainColumnLaneRef()
  const desktopQuery = urlParams.embed && urlParams.preset === 'article' ? '(min-width: 520px)' : '(min-width: 768px)'
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(desktopQuery).matches : true,
  )
  useEffect(() => {
    const mq = window.matchMedia(desktopQuery)
    const handler = (e: MediaQueryListEvent): void => setIsDesktop(e.matches)
    mq.addEventListener('change', handler)
    setIsDesktop(mq.matches)
    return () => mq.removeEventListener('change', handler)
  }, [desktopQuery])

  // ── Dual-screen layout (docs/DUAL_SCREEN.md) ──────────────────────────────
  // One geometry listener for the whole app. Not in embeds (the segments are
  // the host page's, not the iframe's) and not in the client skin, which is a
  // presentation with nothing to inspect beside it.
  const dualState = useDualLayout()
  const dualAllowed = route === 'viewer' && !embedChrome.embed && !clientMode
  const dualLayout = dualAllowed ? dualState.layout : null
  const dualView = useDualScreenStore((s) => s.view)
  const setDualView = useDualScreenStore((s) => s.setView)
  const setDualStatus = useDualScreenStore((s) => s.setStatus)
  useEffect(() => {
    setDualStatus({ active: !!dualLayout, canSplit: dualAllowed && dualState.canSplit, hardware: dualState.hardware })
  }, [dualLayout, dualAllowed, dualState.canSplit, dualState.hardware, setDualStatus])
  const dualTracked = useRef(false)
  useEffect(() => {
    if (!dualLayout || dualTracked.current) return
    dualTracked.current = true
    trackDualScreenActive({ source: dualLayout.source, posture: dualLayout.posture })
  }, [dualLayout])
  // Dialogs, sheets and toasts portal to <body>, outside the viewer's box. They
  // read its segment from here (index.css, "Overlays in a split") and stay off
  // the hinge, without each one having to know the layout exists.
  const dualViewerRect = dualLayout?.viewer ?? null
  // The drawings pane takes its share of the window the way a split does: the
  // viewer's box shrinks, the renderer resizes, no model reloads.
  const drawingsLink = useMemo(() => new URLSearchParams(window.location.search).has('drawings'), [])
  useEffect(() => { if (drawingsLink) useDrawingStore.getState().setPanelOpen(true) }, [drawingsLink])
  const clashPanelOpen = useClashStore((s) => s.open)
  // `?steel=demo` (lib/steel/demo): the hall loads as a deep-linked model
  // (url-params); here the panel opens, calculates and, with `tour=steel`,
  // starts the tour once. The tour param is dropped so a reload does not replay it.
  useEffect(() => { bootSteelDemo((tour) => useSteelStore.getState().startDemo(tour)) }, [])
  const steelPanelOpen = useSteelStore((s) => s.open)
  const drawingsOpen = useDrawingStore((s) => s.panelOpen) && !clientMode && (!embedChrome.embed || drawingsLink)
  const [drawingsWidth, setDrawingsWidth] = useState(() => Math.round((typeof window === 'undefined' ? 1200 : window.innerWidth) * 0.5))
  const drawingsStacked = !isDesktop
  const drawingsDockStyle = useMemo<React.CSSProperties | null>(() => {
    if (!drawingsOpen) return null
    if (dualLayout) return { left: dualLayout.pane.x, top: dualLayout.pane.y, width: dualLayout.pane.width, height: dualLayout.pane.height }
    if (drawingsStacked) return { left: 0, right: 0, bottom: 0, height: '55dvh' }
    return { right: 0, top: 0, bottom: 0, width: drawingsWidth }
  }, [drawingsOpen, dualLayout, drawingsStacked, drawingsWidth])
  const dualPaneRect = dualLayout?.pane ?? null
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!dualViewerRect) { root.removeAttribute('data-dual'); return }
    root.setAttribute('data-dual', '')
    root.style.setProperty('--dual-x', `${dualViewerRect.x}px`)
    root.style.setProperty('--dual-y', `${dualViewerRect.y}px`)
    root.style.setProperty('--dual-w', `${dualViewerRect.width}px`)
    root.style.setProperty('--dual-h', `${dualViewerRect.height}px`)
    if (dualPaneRect) {
      root.style.setProperty('--dual-pane-x', `${dualPaneRect.x}px`)
      root.style.setProperty('--dual-pane-y', `${dualPaneRect.y}px`)
      root.style.setProperty('--dual-pane-w', `${dualPaneRect.width}px`)
      root.style.setProperty('--dual-pane-h', `${dualPaneRect.height}px`)
    }
  }, [dualViewerRect?.x, dualViewerRect?.y, dualViewerRect?.width, dualViewerRect?.height,
      dualPaneRect?.x, dualPaneRect?.y, dualPaneRect?.width, dualPaneRect?.height]) // eslint-disable-line react-hooks/exhaustive-deps
  const dualActiveRef = useRef(false)
  dualActiveRef.current = !!dualLayout

  // Phone surfaces that open "the panel" open the companion pane's instead
  // when split — there is no drawer to slide up over the model.
  const openSidebarTab = useCallback((tab: 'props' | 'cats' | 'qty'): void => {
    setPendingSidebarTab(tab)
    if (dualActiveRef.current) {
      if (useDualScreenStore.getState().view === 'tree') setDualView('explore')
    } else {
      setMobileSidebarOpen(true)
    }
  }, [setPendingSidebarTab, setMobileSidebarOpen, setDualView])

  // The monitor runs only in the full viewer; it samples frames only while the
  // user drags/zooms the canvas, so an idle viewer costs nothing.
  const perfMonitorOn = route === 'viewer' && largeFileDoorOkRef.current
  useEffect(() => {
    if (!perfMonitorOn) return
    const m = new PerfMonitor({
      hasModel: () => useSceneStore.getState().models.length > 0,
      onStruggle: (r) => {
        trackPerfStruggleDetected(r)
        setPerfPending((cur) => cur ?? r)
      },
    })
    m.start()
    perfMonitorRef.current = m
    if (import.meta.env.DEV) (window as unknown as { __ifcPerf?: PerfMonitor }).__ifcPerf = m
    return () => { m.stop(); if (perfMonitorRef.current === m) perfMonitorRef.current = null }
  }, [perfMonitorOn])

  const perfOtherPrompt = largeFileDoorMb !== null || batchDoorCount !== null || showIdsModal
  useEffect(() => {
    if (!perfPending || perfNotice) return
    const since = perfMonitorRef.current?.sinceFirstInteraction() ?? null
    const gate = {
      surfaceOk: largeFileDoorOkRef.current,
      otherPromptOpen: perfOtherPrompt,
      shownThisSession: perfNoticeShownRef.current,
      optedOut: readNoticeOptOut(),
      sinceFirstInteractionMs: since,
    }
    if (noticeAllowed(gate)) {
      perfNoticeShownRef.current = true
      setPerfNotice(perfPending)
      setPerfPending(null)
      trackPerfNotice('shown', { trigger: perfPending.trigger })
      return
    }
    if (gate.shownThisSession || gate.optedOut || !gate.surfaceOk) { setPerfPending(null); return }
    // Still inside the grace period (or behind another prompt): look again.
    const wait = since == null ? 2_000 : Math.max(500, PERF_NOTICE_GRACE_MS - since)
    const id = window.setTimeout(() => setPerfPending((cur) => (cur ? { ...cur } : cur)), wait)
    return () => window.clearTimeout(id)
  }, [perfPending, perfNotice, perfOtherPrompt])

  // The tree follows a selection made in the 3D view while both are on
  // screen — the point of having them side by side. `follow` opens and
  // scrolls without re-selecting, so this cannot loop back into the viewer.
  useEffect(() => {
    if (!dualLayout || dualView === 'inspect' || !selected) return
    const id = window.setTimeout(() => {
      const expressId = Number(selected.id)
      if (Number.isFinite(expressId)) modelTreeRef.current?.revealElement(expressId, selected.modelId, { follow: true })
    }, 0)
    return () => window.clearTimeout(id)
  }, [selected, dualLayout === null, dualView]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Detect WebGPU availability ────────────────────────────────────────────
  useEffect(() => {
    void (async () => {
      try {
        if (typeof navigator !== 'undefined' && 'gpu' in navigator) {
          const adapter = await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter()
          setGpuBackend(adapter ? 'webgpu' : 'webgl')
        } else {
          setGpuBackend('webgl')
        }
      } catch {
        setGpuBackend('webgl')
      }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Handlers ─────────────────────────────────────────────────────────────

  // Queue one local file. Route switch and the first-model reset happen in the
  // `beforeSubmit` hook, the same for every entry point.
  const handleFileLoad = (file: File, origin: JobOrigin = 'upload'): Promise<JobOutcome> =>
    loadFile(file, { origin })

  // No "already loading" guard any more: the dialog adds to the queue.
  const openUploadModal = useCallback((): void => {
    setShowUpload(true)
  }, [])

  // ── Route a dropped/picked .ids file to the IDS flow (P5-2) ───────────────
  // Parse on the main thread, load into the store and open the IDS modal. Auto-
  // run is intentionally OFF (a long check shouldn't start from a drop) — the
  // user clicks Run. Returns true if the file was an .ids (handled here).
  const handleIdsFile = useCallback(async (file: File, opts: { libraryOnly?: boolean; quiet?: boolean } = {}): Promise<boolean> => {
    if (!file.name.toLowerCase().endsWith('.ids')) return false
    try {
      const doc = parseIds(await file.text())
      if (opts.libraryOnly) { useIdsStore.getState().addToLibrary(file.name, doc); return true }
      useIdsStore.getState().setLoaded(file.name, doc)
      const facetKinds = new Set<string>()
      for (const s of doc.specifications) {
        for (const f of s.applicability) facetKinds.add(f.kind)
        for (const r of s.requirements) facetKinds.add(r.facet.kind)
      }
      trackIdsFileLoaded({ spec_count: doc.specifications.length, facet_count: facetKinds.size })
      if (!opts.quiet) setShowIdsModal(true)
    } catch (err) {
      const msg = err instanceof IdsParseError ? err.message : (err instanceof Error ? err.message : String(err))
      useIdsStore.getState().setError('parse', i18n.t('ids:loader.parseError', { message: msg }))
      toast(i18n.t('ids:loader.invalidFile', { message: msg }), 'error')
      setShowIdsModal(true)
    }
    return true
  }, [])

  // ── Route dropped files by kind ───────────────────────────────────────────
  // One drop can carry a federation plus its survey: IFCs go to the upload
  // dialog (validation, duplicates, review → the loading queue), scans and
  // meshes straight to the loading queue as jobs of their own (one per scan,
  // one per model — a multi-file glTF is ONE model), clips to the 3D video
  // queue, an .ids to the IDS flow, a .scene.json to the scene opener.
  // planDrop (lib/loading/drop-plan) works on extensions only, so none of the
  // point cloud / mesh / video code is pulled into the entry chunk to decide.
  // Scans and meshes do not need their panels to load: they load in client
  // mode too. What the user SEES afterwards (one panel, or one summary toast)
  // is followUp's decision, and only in the interactive full chrome.
  const namesOf = useCallback((files: readonly File[]): string => {
    const { names, more } = listNames(files, 3)
    return more > 0 ? tToolbar('drop.more', { names, n: more }) : names
  }, [tToolbar])

  /** Open a scene document now: it reloads the viewer on it (same path as a shared link). */
  const openSceneFromFile = useCallback(async (file: File, via: DataVia): Promise<void> => {
    const m = await import('./lib/scene-doc/open-scene-file')
    const r = await m.sceneUrlFromText(await file.text())
    if (!r.ok) {
      toast(r.reason === 'tooBig' ? tLayers('scene.tooBigToOpen') : r.errors.join(' '), 'error')
      return
    }
    // Best-effort: the page reloads right after.
    trackDataAdded({ kind: 'scene', via, files: '1' })
    m.navigateToScene(r.url)
  }, [tLayers])

  /** A dropped scene file never wipes a populated scene by accident: it asks first. */
  const offerScene = useCallback((file: File, via: DataVia): void => {
    if (!readSceneContent().any && !showUploadRef.current) { void openSceneFromFile(file, via); return }
    toast(tToolbar('drop.sceneReplace', { name: file.name }), 'warning', {
      duration: 0,
      action: { label: tToolbar('drop.openScene'), run: () => void openSceneFromFile(file, via) },
    })
  }, [openSceneFromFile, tToolbar])

  const routeDroppedFiles = useCallback((files: File[], opts: { via?: DataVia; splatChecked?: boolean; realityChecked?: boolean } = {}): void => {
    const via = opts.via ?? 'drop'
    // A clean model derived from a scan (model.glb + model.json) hangs under
    // that scan once it is in; the scan itself routes as usual.
    if (!clientMode) {
      const sm = splitScanModelDrop(files)
      if (sm.pair) {
        const pair = sm.pair
        files = sm.rest
        void import('./lib/reality/scan-model').then((m) => m.openScanModel(pair, {
          requestRender: () => viewerApiRef.current?.drawingHost().requestRender(),
          renderer: viewerApiRef.current?.splatHost()?.renderer ?? null,
          pointClouds: () => viewerApiRef.current?.peekPointClouds() ?? null,
        })).then((r) => { if (r && !r.ok) toast(tToolbar('drop.scanModelFailed', { file: pair.glb.name }), 'error') })
        if (files.length === 0) return
      }
    }
    // A COLMAP model (cameras + images [+ points3D], with its photos) or a
    // TUM / KITTI pose file opens as camera frustums; the rest routes as usual.
    if (!opts.realityChecked && !clientMode && hasRealityCapture(splitRealityDrop(files))) {
      void import('./lib/reality/viewer-drop').then((m) => m.openRealityDrop(files, () => viewerApiRef.current, (n) => {
        void i18n.loadNamespaces('reality').then(() => {
          const t = i18n.t as unknown as (k: string, v: Record<string, unknown>) => string
          if (n.kind === 'imported') {
            // The capture is listed (hide / remove) in the Scene panel: open it on
            // desktop, offer it on phones where the sheet would cover the view.
            if (window.matchMedia('(min-width: 768px)').matches) setScenePanelOpen(true)
            toast(t('reality:imported', { name: n.name, cameras: n.cameras, points: n.points }), 'success', {
              action: { label: tToolbar('drop.show'), run: () => setScenePanelOpen(true) },
            })
          }
          else toast(t('reality:failed', { file: n.file, detail: n.detail }), 'error', { duration: 12000 })
        })
      })).then((rest) => { if (rest.length > 0) routeDroppedFiles(rest, { ...opts, realityChecked: true }) })
      return
    }
    // Gaussian splats (.spz, or a .ply with 3DGS properties) open on their own;
    // a .ply header must be read first, so the rest of the drop waits for it.
    if (!opts.splatChecked && !clientMode) {
      const sd = splitSplatDrop(files)
      if (dropMayHoldSplats(sd)) {
        const splatsBefore = useSplatStore.getState().layers.length
        void openSplatDrop(sd, () => viewerApiRef.current?.splatHost() ?? null, (f) => {
          void i18n.loadNamespaces('ski').then(() => {
            const vars = { file: f.file, ...('count' in f ? { count: f.count, max: f.max } : {}), ...('detail' in f ? { detail: f.detail } : {}) }
            toast((i18n.t as unknown as (k: string, v: Record<string, unknown>) => string)(`ski:splat.${f.reason}`, vars), f.reason === 'decimated' ? 'info' : 'error', { duration: 12000 })
          })
        }).then((back) => {
          // Listed (hide / remove) in the Scene panel, like a reality capture.
          if (useSplatStore.getState().layers.length > splatsBefore) {
            // An empty scene: nothing else decides the view, so show the capture.
            if (useSceneStore.getState().models.length === 0 && splatsBefore === 0) {
              frameSplatOnEmptyScene(openSplats(), viewerApiRef.current?.splatHost() ?? null)
            }
            if (window.matchMedia('(min-width: 768px)').matches) setScenePanelOpen(true)
            else toast(tToolbar('drop.splatOpened'), 'success', { action: { label: tToolbar('drop.show'), run: () => setScenePanelOpen(true) } })
          }
          const rest = [...sd.rest, ...back]
          if (rest.length > 0) routeDroppedFiles(rest, { ...opts, splatChecked: true })
        })
        return
      }
    }
    setShowAddData(false)
    // A saved federation opens as one (never as an IFC). IFCs dropped with it
    // satisfy the restore; without them the upload dialog asks for the files.
    const fedDrop = splitFederationDrop(files)
    if (fedDrop.manifest) {
      // An unreadable manifest (error toast shown) still lets its IFCs load
      // the way a plain IFC drop does: through the upload dialog.
      void openDroppedFederation(
        fedDrop,
        (m, ifcs) => openFederationFile(m, ifcs, via === 'drop' ? 'drop' : 'file'),
        (ifcs) => { setUploadInitial(ifcs); setShowUpload(true) },
      ).then((r) => {
        if (r === 'pending' && !showUploadRef.current) { setUploadInitial(null); setShowUpload(true) }
      })
      if (fedDrop.rest.length === 0) return
      files = fedDrop.rest
    }
    // Computed here, not read from toolbarIsFull (declared further down).
    const interactive = effectiveChrome.showToolbar && effectiveChrome.toolbarVariant === 'full'
      && !clientMode && !effectiveChrome.quiet
    const plan = planDrop(files, {
      pointcloud: canLoadKind('pointcloud'),
      mesh: canLoadKind('mesh'),
      video: isVideoEnabled() && !clientMode,
      scene: !embedChrome.embed,
      // The analysis panel reads weather files; it is not mounted in client mode.
      weather: isSolarEnabled() && !clientMode,
      drawings: !clientMode && !embedChrome.embed,
      drawingsOpen: useDrawingStore.getState().panelOpen,
    })
    // A scene replaces everything, so it is handled alone: loading the other
    // files first and then reloading would throw them away silently.
    if (plan.scene) {
      if (plannedCount(plan) > 1) toast(tToolbar('drop.sceneAlone'), 'info')
      offerScene(plan.scene, via)
      return
    }
    const skippedSuffix = plan.unsupported.length > 0
      ? ` · ${tToolbar('drop.skipped', { count: plan.unsupported.length })}` : ''
    if (plan.ifc.length > 0) {
      const upload = (): void => { setUploadInitial(plan.ifc); setShowUpload(true) }
      // On a scene that has another version of it: compare or add?
      if (interactive && rcFlagRef.current && plannedCount(plan) === 1 && !showUploadRef.current && !togetherIn(window.location.search)) compareOrAdd(fromSceneRef.current, plan.ifc, upload)
      else upload()
    }
    // Fake door: several IFC at once is when a folder check would help.
    if (shouldOfferBatchFolder(plan.ifc.length, { interactive, embedded: isEmbedded() || embedChrome.embed })) {
      const count = batchCountBucket(plan.ifc.length)
      toast(i18n.t('pro:batchFolder.offer', { count: plan.ifc.length }), 'info', {
        duration: 15000,
        action: {
          label: i18n.t('pro:batchFolder.action'),
          run: () => {
            trackBatchFolderInterest({ file_count: count, step: 'clicked' })
            setBatchDoorCount(count)
          },
        },
      })
    }
    if (plan.ids) {
      // With IFCs in the same drop the IDS checks them by itself once they
      // load; without, the IDS dialog opens as before (the user picks a model).
      const withModels = plan.ifc.length > 0
      void handleIdsFile(plan.ids, { quiet: withModels })
      for (const more of plan.moreIds) void handleIdsFile(more, { libraryOnly: true })
      if (withModels) {
        idsAutoBaseline.current = useSceneStore.getState().models.length
        useIdsStore.getState().setAutoRunPending(true)
        if (interactive) toast(tToolbar(plan.moreIds.length > 0 ? 'drop.idsWillCheckMore' : 'drop.idsWillCheck', { file: plan.ids.name, count: plan.moreIds.length }), 'info')
      }
    }
    // Scans, meshes and clips that arrive WITH IFCs wait for the upload dialog:
    // it reviews the IFCs before they become jobs, and a scan that started
    // meanwhile found no model to align against (nor an anchor job to wait
    // for) and landed at its own coordinates. Held here until the dialog
    // closes — after its submit, so the IFC is queued and anchors the scene.
    const held = holdsForReview(plan, showUploadRef.current)
    if (held) {
      const queue = deferredDropRef.current ?? { pointcloud: [], mesh: [], video: [] }
      queue.pointcloud.push(...plan.pointcloud)
      queue.mesh.push(...plan.mesh)
      queue.video.push(...plan.video)
      deferredDropRef.current = queue
      if (interactive) {
        const heldNames = [...plan.pointcloud, ...meshEntries(plan.mesh), ...plan.video]
        toast(tToolbar('drop.afterReview', { names: namesOf(heldNames) }) + skippedSuffix, 'info')
      }
    } else {
      submitDroppedSources(plan.pointcloud, plan.mesh)
      if (plan.video.length > 0) useVideoStore.getState().enqueueFiles(plan.video)
    }
    // GeoJSON never waits for the IFC dialog: a layer re-anchors on its own
    // when the model's placement arrives (vector-runner rebuilds on it).
    if (plan.vector.length > 0) useVectorLayerStore.getState().enqueueFiles(plan.vector)
    if (plan.drawings.length > 0) useDrawingStore.getState().enqueueFiles(plan.drawings)
    // BCF topics join the ones already open (never replace a session's issues).
    if (plan.bcf.length > 0) {
      void (async () => {
        const { importBcf } = await import('./lib/bcf')
        for (const f of plan.bcf) {
          try { await importBcf(f, { append: useBcfStore.getState().topics.length > 0 }) } catch { /* importBcf toasts */ }
        }
      })()
    }
    // Documents travel with the project: kept next to the scene, listed in the Scene panel.
    if (plan.documents.length > 0) {
      const added = useDocumentStore.getState().add(plan.documents)
      const notice = documentsNotice(plan.documents, added, { interactive, via, quiet: clientMode || !!effectiveChrome.quiet })
      if (notice) {
        toast(tToolbar(notice.key, { count: notice.count }), 'info', {
          duration: notice.key === 'drop.photosKept' ? 8000 : undefined,
          action: { label: tToolbar('drop.show'), run: () => setScenePanelOpen(true) },
        })
      }
    }
    // Scanner formats we recognise but cannot decode get specific advice.
    for (const d of plan.deferred) {
      void i18n.loadNamespaces('pointcloud').then(() => {
        toast(`${namesOf(d.files)}: ${i18n.t(`pointcloud:${d.reasonKey}` as never)}`, 'warning', { duration: 9000 })
      })
      trackDataRefused({ reason: 'proprietary', via })
    }
    // A weather file belongs to the solar analysis: it waits in the store for
    // the panel to read, and the panel opens. It needs a building to stand on —
    // one in the scene, or an IFC in this same drop ("drop an IFC and an EPW").
    // The upload dialog keeps its IFCs and hands only the rest here, so an
    // open dialog counts as an IFC on its way (as it does for scans above).
    // planDrop already sent it to `unsupported` where the panel cannot mount.
    if (plan.weather.length > 0) {
      if (plan.ifc.length === 0 && !showUploadRef.current && useSceneStore.getState().models.length === 0) {
        toast(tToasts('model.dropWeatherNoModel'), 'info')
      } else {
        const sa = useSolarAnalysisStore.getState()
        sa.setPendingWeatherFile(plan.weather[0])
        sa.setPanelOpen(true)
      }
    }
    if (!held) {
      const f = followUp(plan, { interactive })
      if (f.open) openDataPanel(f.open)
      if (f.summary.length > 0) {
        const show = f.show
        toast(tToolbar('drop.adding', { names: namesOf(f.summary) }) + skippedSuffix, 'info',
          show ? { action: { label: tToolbar('drop.show'), run: () => openDataPanel(show) } } : undefined)
      }
    }
    // Nothing routed at all: today's one warning (a README next to an IFC is
    // not worth a toast — classifyFiles moves it to `other` for that reason).
    if (plannedCount(plan) === 0 && plan.deferred.length === 0 && plan.unsupported.length > 0) {
      toast(tToasts('model.dropUnsupported', { count: plan.unsupported.length }), 'warning')
      trackDataRefused({ reason: 'unsupported', via })
    }
    trackPlan(plan, via)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleIdsFile, tToasts, tToolbar, clientMode, effectiveChrome, embedChrome.embed, namesOf, offerScene, setScenePanelOpen])

  // Files handed over by the Add sheet, the examples gallery and the PWA share
  // target take the same path as a drop.
  useEffect(() => {
    const drain = (): void => {
      const files = useAddMediaStore.getState().take()
      if (files.length > 0) routeDroppedFiles(files, { via: 'menu' })
    }
    drain()
    return useAddMediaStore.subscribe((st, prev) => { if (st.pending !== prev.pending && st.pending.length > 0) drain() })
  }, [routeDroppedFiles])
  useEffect(() => {
    // The workspace has this page behind it, and takes them itself.
    if (/\/workspace(\/|$)/.test(window.location.pathname)) return
    void (async () => {
      // Photos shared from the gallery, for who has projects: the workspace asks which one they are from.
      if (hasProjects() && await sharedArePhotos()) { window.location.replace(`${import.meta.env.BASE_URL ?? '/'}workspace${window.location.search}`); return }
      const files = await readSharedFiles()
      if (files.length > 0) useAddMediaStore.getState().request(files)
    })()
  }, [])
  /**
   * A short, quiet confirmation once a dropped scan has fully landed: its name
   * and how many points it brought. The reveal already showed it arriving; this
   * closes the loop for the eye that looked away during a long decode.
   */
  function confirmScanLoaded(outcome: JobOutcome): void {
    if (outcome.status !== 'loaded') return
    const entry = usePointCloudStore.getState().clouds.find((c) => c.id === outcome.resultId)
    const count = scanLoadedCount(entry)
    if (!entry || count <= 0) return
    toast(tToasts('model.scanLoaded', { fileName: entry.fileName, count: count.toLocaleString(i18n.language) }), 'success', { duration: 3500 })
  }

  /** Dropped scans and meshes → the loading queue (one job per scan, one per model). */
  function submitDroppedSources(pointcloud: File[], mesh: File[]): void {
    // planDrop already turned flag-off kinds and sidecar-only selections into
    // `unsupported`, so what arrives here is loadable.
    if (pointcloud.length > 0) {
      // A scan already in the scene is not decoded again (see loadPointCloudsOnce).
      void loadPointCloudsOnce(pointcloud.map((file) => ({ source: { type: 'file', file } })), { origin: 'drop' })
        .then((handles) => { for (const h of handles) void h.settled.then(confirmScanLoaded) })
    }
    const groups = groupMeshFiles(mesh)
    if (groups.length > 0) {
      void loadMeshesOnce(groups.map((g) => ({ source: { type: 'file', file: g.entry, sidecars: g.sidecars } })), { origin: 'drop' })
    }
  }

  /** The upload dialog closed (after its submit, or dismissed): release what the drop held back. */
  const releaseDeferredDrop = (): void => {
    const held = deferredDropRef.current
    deferredDropRef.current = null
    if (!held) return
    submitDroppedSources(held.pointcloud, held.mesh)
    if (held.video.length > 0) useVideoStore.getState().enqueueFiles(held.video)
    const interactive = effectiveChrome.showToolbar && effectiveChrome.toolbarVariant === 'full'
      && !clientMode && !effectiveChrome.quiet
    const names = [...held.pointcloud, ...meshEntries(held.mesh), ...held.video]
    if (interactive && names.length > 0) {
      const first: FollowUpKind = held.pointcloud.length > 0 ? 'pointcloud' : groupMeshFiles(held.mesh).length > 0 ? 'mesh' : 'video'
      toast(tToolbar('drop.adding', { names: namesOf(names) }), 'info', {
        action: { label: tToolbar('drop.show'), run: () => openDataPanel(first) },
      })
    }
  }

  /** "+ Add data", from the toolbar, Open ▾, the phone capsule or the upload dialog. */
  const openAddData = useCallback((from: AddDataFrom): void => {
    // Non-Modal overlays that would sit over the hub.
    setShowDemoGallery(false)
    setShowAddData(true)
    trackAddDataOpened({ from })
  }, [])

  /**
   * Open archives (zip, ifczip, gz, tar — nested too) into their files, then
   * route everything like a drop: one zip of a project assembles the scene.
   * RAR / 7z open through 7-Zip in WASM; xz / bz2 / zst are named, not opened.
   */
  const expandFiles = useCallback(async (files: File[]): Promise<File[]> => {
    const needs = files.some((f) => isArchiveName(f.name) || UNSUPPORTED_ARCHIVE_EXT.has(extOfFile(f.name)))
    if (!needs) return files
    const big = files.reduce((n, f) => n + (isArchiveName(f.name) ? f.size : 0), 0) > 20 * 1024 * 1024
    const pending = big ? toast(tToolbar('drop.archiveOpening'), 'info', { duration: 0 }) : null
    const r = await expandArchives(files)
    if (pending) useToastStore.getState().removeToast(pending)
    if (r.opened.length > 0) {
      toast(tToolbar('drop.archiveOpened', { count: r.files.length, archives: r.opened.map((o) => o.name).join(', ') }), 'success')
    }
    if (r.unsupportedArchives.length > 0) {
      toast(tToolbar('drop.archiveUnsupported', { names: r.unsupportedArchives.map((f) => f.name).join(', ') }), 'warning', { duration: 9000 })
    }
    for (const f of r.failed) {
      toast(f.encrypted ? tToolbar('drop.archiveEncrypted', { name: f.name }) : tToolbar('drop.archiveFailed', { name: f.name, reason: f.reason }), 'error', f.encrypted ? { duration: 9000 } : undefined)
    }
    if (r.truncated) toast(tToolbar('drop.archiveTruncated'), 'warning')
    return r.files
  }, [tToolbar])
  const routeExpanded = useCallback(async (files: File[], opts: { via?: DataVia } = {}): Promise<void> => {
    const all = await expandFiles(files)
    if (all.length > 0) routeDroppedFiles(all, opts)
  }, [expandFiles, routeDroppedFiles])

  // The home page: a file dropped anywhere on it opens as if it had been picked in
  // the open dialog — same checks, limits and messages, because it goes through it.
  useHomeDrop(route === 'landing', (dropped) => void expandFiles(dropped).then((files) => {
    if (files.length === 0) return
    if (!homeTakesDrop(files)) {
      toast(tToasts('model.dropUnsupported', { count: files.length }), 'warning')
      trackDataRefused({ reason: 'unsupported', via: 'drop' })
      return
    }
    setShowDemoGallery(false)
    setRoute('viewer')
    // The dialog checks the IFCs and hands the rest back; a scan alone needs no dialog.
    if (files.some((f) => extOfFile(f.name) === '.ifc')) {
      showUploadRef.current = true // the dialog hands files back before its own effect runs
      setUploadInitial(files)
      setShowUpload(true)
    } else routeDroppedFiles(files)
  }))

  /** A pick in the hub: Data layers and Scene file route by intent, everything else as a drop. */
  const addFromHub = useCallback((kind: AddDataKind | 'any', files: File[]): void => {
    setShowAddData(false)
    if (files.length === 0) return
    if (kind === 'layers') {
      // CSV and plain .json would route elsewhere (or nowhere) by extension.
      useVectorLayerStore.getState().enqueueFiles(files)
      trackDataAdded({ kind: 'layers', via: 'hub', files: fileCountBucket(files.length) })
      return
    }
    if (kind === 'scene') { void openSceneFromFile(files[0], 'hub'); return }
    void routeExpanded(files, { via: 'hub' })
  }, [openSceneFromFile, routeExpanded])

  // Global drop over the viewer (the home page has its own, above). Only OS file drags count (`hasFilePayload`):
  // the scene tree's own row drag-and-drop must pass straight through. While the
  // upload dialog is open it owns drops itself and stops their propagation.
  useEffect(() => {
    if (route !== 'viewer') return
    const onDragOver = (e: DragEvent): void => {
      if (hasFilePayload(e.dataTransfer)) e.preventDefault()
    }
    const onDrop = (e: DragEvent): void => {
      // A drop zone that took the drop itself (the point cloud panel's, the
      // upload dialog's) prevented its default — React handlers run before the
      // event bubbles here. Handling it again loaded the same scan twice.
      if (e.defaultPrevented) return
      if (!hasFilePayload(e.dataTransfer)) return
      const files = Array.from(e.dataTransfer?.files ?? [])
      if (files.length === 0) return
      e.preventDefault()
      // Entries must be taken now: the DataTransfer is emptied once this
      // handler returns. A folder arrives as one zero-byte "file" otherwise.
      const entries = captureDropEntries(e.dataTransfer)
      if (entries?.some((en) => en.isDirectory)) {
        void filesFromEntries(entries).then((all) => routeExpanded(all))
        return
      }
      void routeExpanded(files)
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [route, routeExpanded])

  // "Open an IFC file" CTA — go to viewer and immediately show the upload overlay
  // so the user can pick their own file instead of the demo being auto-loaded.
  const handleOpenUpload = (): void => {
    trackLandingCtaClicked({ variant: 'open_file' })
    setRoute('viewer')
    setShowUpload(true)
  }

  // Quick "Load demo model" path — loads the default curated model (bundled,
  // offline-safe, with a raw-host fallback) without opening the gallery.
  const handleLaunch = (): void => {
    trackLandingCtaClicked({ variant: 'load_demo' })
    setRoute('viewer')
    const demo = DEFAULT_DEMO_MODEL
    // A URL job: the download shows real progress in the loading UI, and the
    // bundled fallback is tried by the job itself.
    void loadUrls([{ url: demo.ifcUrl, fileName: demo.fileName, fallbackUrl: demo.fallbackUrl }], { origin: 'demo' })
      .then(([outcome]) => {
        // Could not even download it: offer the user's own file instead.
        if (outcome?.status === 'failed' && (outcome.error.code === 'network' || outcome.error.code === 'http')) {
          setShowUpload(true)
        }
      })
  }

  // Opens the demo gallery from anywhere (toolbar, upload overlay, …). Closes the
  // upload overlay first so the gallery isn't hidden behind it.
  const openDemoGallery = useCallback((): void => {
    setShowUpload(false)
    setShowDemoGallery(true)
  }, [])

  // Landing CTA opener — same as above plus the landing analytics event.
  const handleOpenDemoGallery = (): void => {
    trackLandingCtaClicked({ variant: 'load_demo' })
    openDemoGallery()
  }

  // A demo set is one batch of URL jobs: the manager downloads the members
  // (real byte progress in the loading UI), converts them in parallel and
  // attaches them in discipline order — the first member sets the coordinate
  // base, as it did when they were handed over one at a time. The gallery
  // closes at once instead of spinning through every download.
  const handleDemoSetSelected = (set: DemoSet): void => {
    setShowDemoGallery(false)
    setRoute('viewer')
    if (set.twin) {
      const template = set.twin
      void import('./lib/twin/templates').then((m) => m.applyTemplateWhenLoaded(template, set.models.length))
    }
    void loadUrls(
      set.models.map((m) => ({ url: m.ifcUrl, fileName: m.fileName, fallbackUrl: m.fallbackUrl })),
      { origin: 'demo', batchName: set.name },
    )
  }

  // Legacy gallery path (the gallery downloaded a File itself).
  const handleDemoModelReady = async (_model: DemoModel, file: File): Promise<void> => {
    setShowDemoGallery(false)
    await handleFileLoad(file, 'demo')
  }

  // One-click exhibition path from VideoPanel. The matching IFC is a normal
  // gallery model and goes through the normal loader/cache pipeline; the video
  // may already be playing while the IFC finishes parsing because it owns an
  // independent world-space transform. Resolves when the model is in the scene
  // (no fixed timeout: a slow parse is still a parse, and the loading UI says so).
  const handleLoadVideoCompanion = async (demoModelId = 'operations-pavilion-video'): Promise<void> => {
    const demo = DEMO_MODELS.find((model) => model.id === demoModelId)
    if (!demo || sceneModels.some((model) => model.fileName === demo.fileName)) return
    const [outcome] = await loadUrls(
      [{ url: demo.ifcUrl, fileName: demo.fileName, fallbackUrl: demo.fallbackUrl }],
      { origin: 'companion' },
    )
    if (outcome?.status !== 'loaded') {
      // The failure itself was already toasted by the loading hooks.
      console.warn('[App] Spatial companion IFC unavailable:', outcome)
      throw new Error('Companion IFC unavailable')
    }
  }

  const handleToggleHidden = (id: string): void => {
    setHidden((prev) => {
      const n = new Set(prev)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }

  const handleIsolate = (): void => {
    if (!selected) return
    if (isolated === selected.type) {
      setIsolated(null)
    } else {
      setIsolatedElement(null)
      setIsolatedElementModel(null)
      setIsolated(selected.type)
      viewerRef.current?.frameCategory(selected.type)
    }
  }

  // Isolate a specific category by type (used by the 3D context menu).
  const handleIsolateCategory = useCallback((type: string): void => {
    if (isolated === type) {
      setIsolated(null)
    } else {
      setIsolatedElement(null)
      setIsolated(type)
      viewerRef.current?.frameCategory(type)
    }
  }, [isolated])

  // Category isolation from the tree / category panel — clears any element isolation.
  const handleSetIsolatedCategory = useCallback((type: string | null): void => {
    if (type) {
      setIsolatedElement(null)
      setIsolatedElementModel(null)
    }
    setIsolated(type)
  }, [])

  // Hide an element in the 3D scene, with the rest of the selection it is part of (context menu).
  // Expands to sub-components so hiding an IfcStair also hides its flights/slabs.
  const handleHideElement = useCallback((expressId: number, modelId: string): void => {
    setSelectedVisible(setElementsVisible, expressId, false, modelId)
  }, [setElementsVisible])

  // Isolate a single element (toggle): show only it within its model. Used by context menu + keyboard.
  const handleIsolateElement = useCallback((expressId: number, modelId?: string): void => {
    if (isolateSelection(expressId, modelId)) return
    clearFindingIsolation()
    setIsolatedElement((cur) => {
      const next = cur === expressId ? null : expressId
      setIsolatedElementModel(next != null ? (modelId ?? null) : null)
      return next
    })
    setIsolated(null)
  }, [isolateSelection, clearFindingIsolation])

  // Restore full visibility: clear hidden elements + element/category isolation.
  const handleRestoreVisibility = useCallback((): void => {
    clearFindingIsolation()
    clearHiddenElements()
    setIsolatedElement(null)
    setIsolatedElementModel(null)
    setIsolated(null)
  }, [clearHiddenElements, clearFindingIsolation])

  const handleJumpToElement      = elementFocus.jumpToElement
  const handleSelectTreeElement  = useCallback(
    (expressId: number, modelId?: string) => elementFocus.selectElement(expressId, modelId),
    [elementFocus],
  )
  // The scene's selection is the app's: the tree highlights it and the takeoff measures it.
  const handleViewerSelect = useCallback((info: SelectedInfo | null): void => {
    setSelected(info)
    const { selection, setSelection } = useEditorStore.getState()
    const next = selectionAfterView(selection, info)
    if (next !== selection) setSelection(next)
  }, [])
  const handleClearTreeSelection = useCallback((): void => { viewerApiRef.current?.clearSelection() }, [])
  const handleFocusElements      = elementFocus.focusElements
  const handleFrameElement       = elementFocus.frameElement
  // E-PROJECT P7: a cross-model finding's elements, isolated and framed in their own model.
  // Goes through the app's visibility state: Shift+H and the context menu's show-all undo it.
  const handleIsolateFindingElements = useCallback((targets: FindingTarget[]): void => {
    findingIsolation.isolate(targets)
  }, [findingIsolation])
  /**
   * Reveal, and report when it could not do exactly what was asked.
   *
   * The tree lists what a storey CONTAINS, so anything that is a PART of
   * something else — the glazed panels of a curtain wall, the flight inside a
   * stair — is not in it. This used to be a button that did nothing at all for
   * those; now it shows the host and says which one.
   */
  const handleRevealInTree = useCallback((expressId: number, modelId?: string): void => {
    // On a phone the tree is a sheet: the properties sheet would sit on top of it.
    if (window.matchMedia('(max-width: 767px)').matches) useUIStore.getState().setMobileSidebarOpen(false)
    void elementFocus.revealInTree(expressId, modelId).then((outcome) => {
      if (!outcome.ok) {
        toast(tToasts('tree.notInTree'), 'info')
      } else if (outcome.viaHost) {
        toast(tToasts('tree.revealedHost', { name: outcome.hostName }), 'info')
      }
    })
  }, [elementFocus, tToasts])

  // Isolating something without a shape would empty the scene: the viewer refuses, and we say so.
  useAppEvent('isolate:empty', ({ reason }) => {
    toast(tToasts(`isolate.${reason}`), 'info')
    clearFindingIsolation()
    setIsolatedElement(null)
    setIsolatedElementModel(null)
    setIsolated(null)
  })

  useAppEvent('element:reveal', ({ modelId, expressId }) => {
    elementFocus.selectElement(expressId, modelId)
    handleRevealInTree(expressId, modelId)
  })

  // ── Activate a specific model in both store and viewer ───────────────────
  const handleSetActiveModel = useCallback((id: string): void => {
    setSceneActiveModel(id)
    viewerApiRef.current?.setActiveModel(id)
  }, [setSceneActiveModel])

  // ── Remove a model from the scene, viewer, and all stores ────────────────
  const handleRemoveModel = useCallback(async (id: string): Promise<void> => {
    try {
      // If a 2D plan view is active, close it before removing the model
      if (activePlanViewId) {
        try { viewerApiRef.current?.closeStoreyView() } catch { }
        setActivePlanViewId(null)
      }
      // The loading center shows the row as "Removing…", then as history.
      notifyModelRemoving(id)
      await viewerApiRef.current?.removeModel(id)
      removeSceneModel(id)
      useModelStore.getState().removeModelEntry(id)
      useValidationStore.getState().clearValidationForModel(id)
      useTakeoffStore.getState().clearModelResult(id)
      useFederationStore.getState().forgetModel(id)
      useGeoStore.getState().removeGeoref(id)
      // IDS: abort an in-flight check for this model, then drop its results.
      if (useIdsStore.getState().runningModelId === id) cancelActiveIdsRuns()
      useIdsStore.getState().clearForModel(id)
      modelRegistry.unregister(id)
      // Remove all hidden-element keys that belonged to this model so the Set
      // doesn't accumulate stale composite keys ("${id}:${expressId}").
      clearHiddenElementsForModel(id)
      // If this model was the isolation target, clear that state too.
      setIsolatedElement((cur) => {
        if (cur != null) setIsolatedElementModel((m) => (m === id ? null : m))
        return cur
      })
      // Recompose the displayed validation result so the removed model's issues
      // drop out (and the panel clears if no validated models remain).
      publishAggregateResult()
      // Clear selection if the removed model owned the currently selected element
      setSelected((prev) => (prev?.modelId === id ? null : prev))
      const { selection, setSelection } = useEditorStore.getState()
      if (selection.some((r) => r.modelId === id)) setSelection(selection.filter((r) => r.modelId !== id))
      pendingAutoValidateRef.current.delete(id)
      notifyModelRemoved(id)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('[App] Failed to remove model:', msg)
      toast(tToasts('model.removeFailed', { message: msg }), 'error')
    }
  }, [removeSceneModel, activePlanViewId, setActivePlanViewId, clearHiddenElementsForModel])

  // ── Navigate back to landing — reset all model/editor/validation state ────
  const handleNavigateToLanding = useCallback((): void => {
    const base = import.meta.env.BASE_URL ?? '/'
    if (window.location.pathname !== base && window.location.pathname !== base.replace(/\/$/, '')) {
      history.pushState(null, '', base)
    }
    // Cancel every load FIRST and bump the loading epoch: a model that is
    // already attaching must not repopulate the stores this function is about
    // to clear (the old loader kept going and left ghost rows behind).
    pendingAutoValidateRef.current.clear()
    progressRelayRef.current.clear()
    resetLoading()
    setRoute('landing')
    setBlogSlug(null)
    setModelInfo(null)
    setLoadError(null)
    setSelected(null)
    setHidden(new Set(DEFAULT_HIDDEN_TYPES))
    setIsolated(null)
    setIsolatedElement(null)
    setIsolatedElementModel(null)
    useModelStore.getState().clearModel()
    useEditorStore.getState().clearHistory()
    useValidationStore.getState().reset()
    useTakeoffStore.getState().reset()
    cancelActiveIdsRuns()
    useIdsStore.getState().reset()
    useDocumentStore.getState().clear()
    useGeoStore.getState().resetForScene()
    useSolarStore.getState().resetForScene()
    useCaptureStore.getState().resetCapture()
    usePresentationStore.getState().resetPresentation()
    // Point clouds hold the largest GPU allocation in the app — drop them with
    // the rest of the scene, and dispose the buffers rather than just the state.
    const loadedClouds = usePointCloudStore.getState().clouds
    if (loadedClouds.length > 0) {
      // Dynamic import: the runner chunk is already resolved whenever a cloud
      // exists, so this costs nothing — and keeps proj4 out of the entry bundle.
      void import('./lib/pointcloud/pc-runner').then((m) => {
        for (const cloud of loadedClouds) m.cancelPointCloud(cloud.id)
      })
      void viewerApiRef.current?.getPointClouds().then((system) => system.dispose())
    }
    usePointCloudStore.getState().clearClouds()
    useTransformHistoryStore.getState().clearHistory()
    // Imported meshes too: the viewer's mesh system is disposed with it, and
    // rows left behind listed "ready" models no scene held.
    useMeshStore.getState().clearMeshes()
    disposeAllSplats()
    modelRegistry.clear()
    clearScene()
    useFederationStore.getState().reset()
    useProjectMemoryStore.getState().reset()
    appBus.emit('model:cleared', undefined)
    // Clean up Sprint 7+8 panel state and viewer tools
    setMeasurementPanelOpen(false)
    setActiveMeasurementTool('none')
    setClipPanelOpen(false)
    setClipPlaneCount(0)
    setPlansPanelOpen(false)
    setActivePlanViewId(null)
    try { viewerApiRef.current?.clearMeasurements() } catch { }
    try { viewerApiRef.current?.cleanupSectionAndPlans() } catch { }
  }, [clearScene, setMeasurementPanelOpen, setActiveMeasurementTool, setClipPanelOpen, setClipPlaneCount, setPlansPanelOpen, setActivePlanViewId])

  // /welcome intent (T-440): leave the welcome page, then open the tool asked for.
  // Compare opens revision compare; validate and send both start by opening a model.
  const handleWelcomeIntent = useCallback((intent: 'validate' | 'compare' | 'send'): void => {
    handleNavigateToLanding()
    if (intent === 'compare') { setCompareEntry('ui'); setShowCompareModal(true) }
    else setShowUpload(true)
  }, [handleNavigateToLanding])

  // Lightweight SPA navigation for the account surfaces (dashboard/admin/auth).
  // Mirrors handleNavigateToPrivacy's pushState+setRoute pattern.
  const handleSpaNavigate = useCallback((path: string): void => {
    history.pushState(null, '', path)
    if (path.startsWith('/dashboard')) setRoute('dashboard')
    else if (path.startsWith('/billing/return') || path.startsWith('/billing/buy')) setRoute('billingReturn')
    else if (path.startsWith('/admin/feedback')) setRoute('feedbackAdmin')
    else if (path.startsWith('/call')) setRoute('call')
    else if (path.startsWith('/admin')) setRoute('admin')
    else if (path.startsWith('/sign-in')) setRoute('signin')
    else if (path.startsWith('/sign-up')) setRoute('signup')
    else if (path.startsWith('/account')) setRoute('account')
    else if (path.startsWith('/workspace') && isWorkspaceOpen()) setRoute('workspace')
    else setRoute('landing')
  }, [])

  // After signing in: replace the sign-in page, so Back does not return to it.
  const handleSignedIn = useCallback((to: string): void => {
    history.replaceState(null, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, [])

  // Project memory (T-392): the offer opens sign-in in a new tab so the
  // loaded model stays put; the Clerk session reaches this tab on its own.
  // `return_session` counts days since the previous visit (local only).
  useEffect(() => {
    if (isEmbedded() || embedChrome.embed) return
    if (isAccountEnabled()) {
      useProjectMemoryStore.getState().setSignInHandler(() => { window.open('/sign-in', '_blank', 'noopener') })
    }
    const days = takeReturnSession()
    if (days !== null && days >= 1) trackReturnSession({ days_since_last: days })
    return () => useProjectMemoryStore.getState().setSignInHandler(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Load model(s) from remote URLs (shared by ?model= and postMessage) ────
  // One batch of URL jobs: downloads run through the network lane with real
  // progress, conversions overlap, and each job carries the SDK requestId, so
  // model-loaded / model-error / model-progress are correlated per model and a
  // failed parse reports model-error instead of leaving the host to time out.
  const loadModelsFromUrls = useCallback(async (urls: string[], names: string[] = [], requestId?: string): Promise<void> => {
    await loadUrls(urls.map((url, i) => ({ url, fileName: names[i] })), { origin: 'url', requestId })
  }, [loadUrls])

  // ── Tell map mode which models can place themselves ────────────────────────
  //
  // Reports EVERY model that carries its own georeferencing, the anchor
  // included. Which one is the anchor is the map's decision, not this one's —
  // it follows from the placement the map holds, and the host does not know
  // that. Handing over an "everything but the anchor" list was the first
  // attempt, and it picked the wrong anchor: the active model, which stops
  // being the placed one the moment a second file loads.
  //
  // Everything else is then sent to wherever the map says its coordinates
  // land — which is the
  // difference between the Oriental Pearl Tower and the Shanghai World
  // Financial Center standing 1.4 km apart in Lujiazui, and both of them
  // stacked on the scene origin.
  //
  // Resolved here rather than in the viewer because it needs the georef store,
  // and the viewer imports no stores on purpose.
  useEffect(() => {
    const api = viewerApiRef.current
    if (!api?.setSatelliteResolver || !isGisEnabled()) return

    let cancelled = false
    // Dynamic, and gated on the flag: placement.ts pulls in proj4 through crs.ts,
    // and the whole geo tree is kept out of the entry chunk on purpose. A static
    // import here would have shipped a projection library to every visitor who
    // never opens the map.
    void import('./lib/geo/placement').then(({ placementFromExtraction }) => {
      if (cancelled) return
      api.setSatelliteResolver!(() => {
      const georefs = useGeoStore.getState().georefByModel
      const out: Array<{
        modelId: string
        placement: GeoPlacement
        bounds: NonNullable<ReturnType<typeof api.getModelBounds>>
        originY: number
        origin: { x: number; y: number; z: number }
        pivot: { x: number; y: number; z: number }
        georefKey: string | null
        yawRad: number
      }> = []
      for (const m of useSceneStore.getState().models) {
        // Placed by hand: the user's calibration wins over the file's own
        // georeference, or every map move would silently undo it.
        if (m.placedByHand) continue
        const extraction = georefs[m.id]
        const bounds = api.getModelBounds(m.id)
        if (!extraction || !bounds) continue
        // Where the FILE says it is: from its bounds in its own coordinates,
        // without the offset satellite placement has already given it. Read
        // from the moved bounds, every re-placement (a pan, a terrain rebuild)
        // took the last offset for project coordinates and added it again —
        // measured: a model 250 m away walked 250 m further per call.
        const t = api.getModelTransform(m.id)
        // A turned satellite (geo-system placeSatellites) is un-turned too: its
        // pivot yaw is about the pivot origin, so leaving it in would rotate the
        // centre the file's coordinates are read from — metres of drift per map move.
        const { yawRad } = poseOf(t)
        const own = boundsAsFiled(bounds, poseOf(t))
        const resolved = placementFromExtraction(extraction, own)
        // A model with no usable georeferencing stays where the scene put it.
        // Inventing a location for it is the fabrication this pipeline refuses.
        if (!resolved.ok) continue
        // Its origin (the ground floor its height is stated for), where it is
        // now, and which georeference it shares: files of one project carry the
        // same IfcMapConversion and must move as one (geo-system placeSatellites).
        const c = api.getModelCoordination(m.id)
        const cx = c?.x ?? 0, cz = c?.z ?? 0
        const cw = Math.cos(yawRad), sw = Math.sin(yawRad)
        out.push({
          modelId: m.id, placement: resolved.value, bounds,
          originY: t.position.y + (c?.y ?? 0),
          origin: { x: t.position.x + cx * cw + cz * sw, y: t.position.y + (c?.y ?? 0), z: t.position.z - cx * sw + cz * cw },
          pivot: { x: t.position.x, y: t.position.y, z: t.position.z },
          georefKey: georefKeyOf(extraction),
          yawRad,
        })
      }
        return out
      })
      // Ask for a FULL extraction for anything the cheap scan could not read.
      //
      // Loading only quick-scans each file (8 MB, token match) and that is
      // enough for most, but not all: the Shanghai World Financial Center came
      // back `unknown` and so was invisible to placement even though its
      // IfcSite carries coordinates. The full worker extraction is the
      // authority, and asking for it is what turns "we could not see it
      // cheaply" into either a position or an honest no.
      //
      // Guarded by a ref because a model that genuinely carries no
      // georeferencing settles on `unknown` for good, and re-requesting it
      // every time this effect runs would spin the worker forever.
      //
      // Deferred while models are still loading: each extraction is another
      // WASM parse of a whole IFC, and a federated drop would otherwise start
      // one per member on top of the conversions still running. The effect
      // re-runs when the queue goes idle (loadsActive is a dependency).
      const loadsRunning = useLoadingStore.getState().summary.managedActive > 0
      for (const m of loadsRunning ? [] : useSceneStore.getState().models) {
        const g = useGeoStore.getState().georefByModel[m.id]
        if (g && g.status !== 'unknown') continue
        if (georefRequestedRef.current.has(m.id)) continue
        georefRequestedRef.current.add(m.id)
        void import('./lib/geo/geo-extract-runner')
          .then((mod) => mod.ensureGeorefExtracted(m.id))
          .catch(() => { /* an unreadable file simply stays unplaced */ })
      }

      // Place whatever is loadable NOW. Doing this from onModelLoaded looked
      // right and was too early: that callback runs before the model reaches
      // the scene store, so the resolver saw one model however many had
      // arrived. An effect runs after React has settled, which is the point at
      // which the stores actually agree with the scene.
      api.refreshMapSatellites?.()
    })
    return () => { cancelled = true; api.setSatelliteResolver?.(null) }
  // Keyed on the model count AND the georef map, not on mount. viewerApiRef is
  // still null when this component first runs — the Viewer mounts underneath it
  // — so a []-deps effect registers nothing and the feature silently does not
  // exist. And extraction is async: a model can reach the store a beat before
  // its georeferencing does, so both have to re-trigger the placement.
  }, [sceneModels.length, georefByModel, loadsActive])

  // ── Federate local + map-coordinate models through the CRS (no map needed) ─
  //
  // A civil model with UTM in its vertices sets the scene datum; an
  // architecture model in local coordinates beside it says, in its
  // IfcMapConversion, where its origin sits on that same grid. Each is right
  // and they were drawn 4 600 km apart: only the CRS relates them. This draws
  // the local one at its grid position in the datum (viewer
  // placeByMapConversion). In map mode the map already places every model by
  // latitude/longitude, and it reads each model's position as its file
  // coordinates — so this steps aside there rather than be counted twice.
  const mapMode = useGeoStore((s) => s.mapMode)
  useEffect(() => {
    const api = viewerApiRef.current
    if (!api?.placeByMapConversion) return
    const mapOff = mapMode === 'off' || mapMode === 'error'
    for (const m of useSceneStore.getState().models) {
      const g = georefByModel[m.id]
      const conv = mapOff && !m.placedByHand && g && !g.largeWcsOffset
        && (g.status === 'found' || g.status === 'partial')
        && g.eastings !== null && g.northings !== null
        && (g.eastings !== 0 || g.northings !== 0)
        ? { eastings: g.eastings, northings: g.northings, heightM: g.heightM, rotationDeg: g.rotationDeg }
        : null
      api.placeByMapConversion(m.id, conv)
    }
  }, [sceneModels.length, georefByModel, loadsActive, mapMode])

  // ── Draw each local model at its own coordinates, with the map off too ─────
  //
  // Three towers that each say where they stand were drawn one inside the
  // other until the map was switched on. The first stays as drawn and the
  // others go beside it (coordination-datum, relativePlacement), through the
  // same editable position the map uses: a move by hand, undo and a saved
  // scene start from what is on screen. Only a model still at its initial
  // position is touched: one placed by a person, a saved scene, a host or the
  // map stays. With a model in map coordinates, the effect above does it.
  const handPlacedKey = sceneModels.filter((m) => m.placedByHand).map((m) => m.id).join('|')
  useEffect(() => {
    const api = viewerApiRef.current
    if (!api?.getModelTransform || (mapMode !== 'off' && mapMode !== 'error')) return
    const models = useSceneStore.getState().models
    if (models.length < 2 || models.some((m) => isShifted(api.getModelCoordination(m.id)))) return
    const located = models.flatMap((m) => {
      const g = georefByModel[m.id]
      if (m.placedByHand || !g || g.largeWcsOffset || (g.status !== 'found' && g.status !== 'partial')
        || g.eastings === null || g.northings === null || (g.eastings === 0 && g.northings === 0)) return []
      const t = api.getModelTransform(m.id)
      return [{ id: m.id, pose: poseOf(t), untouched: isUntouched(t),
        place: { crs: g.epsgCode, eastings: g.eastings, northings: g.northings, heightM: g.heightM, rotationDeg: g.rotationDeg } }]
    })
    // Beside one that already has a place, so a model added later does not start another frame.
    const first = located.find((m) => !m.untouched) ?? located[0]
    let moved = false
    for (const m of located) {
      if (m === first || !m.untouched) continue
      const pose = placementBeside(m.place, first.place, first.pose)
      if (!pose) continue
      api.setModelTransform({ position: pose.position, rotation: { x: 0, y: (pose.yawRad * 180) / Math.PI, z: 0 } }, m.id)
      moved = true
    }
    // They were framed as one stack. A link with its own camera keeps it.
    if (moved && !urlParams.camera) api.frameAllModels()
  }, [sceneModels.length, georefByModel, loadsActive, mapMode, handPlacedKey])

  // ── Load model from raw IFC bytes handed in by a host app (SDK path) ───────
  // The bytes stay the registry's copy once committed (no File wrap, no extra
  // read); failures and cancels reach the host as model-error via the hooks.
  const loadModelFromBytes = useCallback(async (name: string, bytes: Uint8Array, requestId?: string, frame?: false): Promise<void> => {
    await loadBytes(name, bytes, { requestId, frame })
  }, [loadBytes])

  // ── Open a server-converted .frag (`/?frag=<shareId>`, T-399) ─────────────
  const openSharedFragModel = useCallback(async (shareId: string): Promise<void> => {
    const tj = i18n.getFixedT(null, 'honey-jobs')
    toast(tj('large.opening'), 'info')
    const r = await fetchSharedFrag(shareId)
    if (!r.ok) { toast(tj('large.openFailed'), 'error'); return }
    // A job like any other: registered, framed, indexed. A failure is
    // toasted by onLoadFailed and leaves nothing behind.
    submitFragments(r.fileName, r.buffer)
  }, [])

  // ── Auto-load model(s) from URL params on mount (?model=…&embed=1) ────────
  const urlLoadStartedRef   = useRef(false)
  const urlActionsAppliedRef = useRef(false)
  const urlSceneAppliedRef   = useRef(false)
  const urlScansAppliedRef   = useRef(false)

  useEffect(() => {
    if (urlLoadStartedRef.current) return
    urlLoadStartedRef.current = true

    // The host's rules, before any file arrives.
    if (urlParams.profile) {
      const want = urlParams.profile === 'none' ? null : VALIDATION_PROFILES.find((p) => p.id === urlParams.profile)?.id
      if (want !== undefined) useValidationStore.getState().setActiveProfile(want, false)
    }

    // Apply a host-requested UI language if it's one we support.
    const supported = (i18n.options.supportedLngs || []) as string[]
    if (urlParams.lang && supported.includes(urlParams.lang) && i18n.language !== urlParams.lang) {
      void i18n.changeLanguage(urlParams.lang)
    }

    // Personalized invite locale (e.g. a Portuguese outreach link → pt). Applied
    // once per session and only when the host didn't request a language, so it
    // lands in the intended language without fighting a later manual switch.
    try {
      if (!urlParams.lang && invite?.locale && supported.includes(invite.locale) &&
          i18n.language !== invite.locale &&
          sessionStorage.getItem('ifc.invite.localeApplied') == null) {
        void i18n.changeLanguage(invite.locale)
        sessionStorage.setItem('ifc.invite.localeApplied', '1')
      }
    } catch { /* sessionStorage / i18n unavailable — keep detected language */ }

    // Announce readiness to an embedding parent (CDE / blog), advertising the
    // languages the host can pass to setLanguage / the `lang` param.
    emitEmbedEvent('ready', {
      languages: ((i18n.options.supportedLngs || []) as string[]).filter((l) => l && l !== 'cimode'),
    })

    // `?wheel=ctrl` (and the article preset): the wheel scrolls the host page.
    if (urlParams.wheel === 'ctrl') {
      const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
      viewerApiRef.current?.setWheelMode('ctrl', tViewer('wheelHintEngage', { key: mac ? '⌘' : 'Ctrl' }))
    }

    // `/?frag=<shareId>`: a large IFC converted by the home runner (T-399).
    const fragShare = fragParam(window.location.search)
    if (fragShare) void openSharedFragModel(fragShare)

    if (urlParams.modelUrls.length === 0) {
      // Embed with no model → drop straight onto an upload prompt so the host
      // user can pick a file.
      // The workspace hands the file over by message: asking for one in the meantime would cover it.
      if (urlParams.embed && !urlParams.expect) setShowUpload(true)
      return
    }

    void loadModelsFromUrls(urlParams.modelUrls, urlParams.fileNames)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The inbound handler below is subscribed from an effect whose deps do not
  // include the rail or the filter state, so it reads them through refs —
  // otherwise `open-panel` would toggle the rail as it was when the handler
  // was last bound, and re-showing a model would re-apply stale filters.
  const railItemsRef = useRef(railItems)
  railItemsRef.current = railItems
  const filtersRef = useRef({ hidden, isolated, hiddenElements, isolatedElement, isolatedElementModel })
  filtersRef.current = { hidden, isolated, hiddenElements, isolatedElement, isolatedElementModel }

  // An element a host names by expressID, or by GlobalId (SDK 1.18). A GlobalId
  // is unique across a federation, so it also says which model; an expressID
  // only means something together with a model (or the active one).
  const resolveElementRef = useCallback(async (msg: Record<string, unknown>): Promise<{ expressId: number; modelId?: string } | null> => {
    const modelId = typeof msg.modelId === 'string' && msg.modelId ? msg.modelId : undefined
    if (typeof msg.globalId === 'string' && msg.globalId) {
      const [hit] = (await viewerApiRef.current?.findElements({ globalId: msg.globalId, modelId, limit: 1 })) ?? []
      return hit ? { expressId: hit.expressId, modelId: hit.modelId } : null
    }
    const id = Number(msg.expressId)
    return Number.isFinite(id) && id > 0 ? { expressId: id, modelId } : null
  }, [])

  // ── Inbound postMessage commands (host CDE → iframe) ──────────────────────
  // Lets a CDE drive the embedded viewer two-way (load / select / isolate / fit).
  // Only active when running inside an iframe. Commands use the `ifcviewer:` ns.
  useEffect(() => {
    if (!isEmbedded()) return
    pinHostOriginEarly()
    const onMessage = (e: MessageEvent): void => {
      const data = e.data as { type?: unknown } | null
      if (!data || typeof data.type !== 'string' || !data.type.startsWith('ifcviewer:')) return
      // Only the embedding page itself may drive the viewer, and once its
      // origin is pinned (first command), only that origin. Replies go there.
      if (!acceptEmbedCommand(e)) return
      const msg = data as { type: string; [k: string]: unknown }
      const requestId = typeof msg.requestId === 'string' ? msg.requestId : undefined
      // Reply to a query command with a `result` envelope the SDK correlates by id.
      const respond = async (fn: () => unknown): Promise<void> => {
        if (!requestId) return
        try {
          emitEmbedEvent('result', { requestId, ok: true, data: await fn() })
        } catch (err) {
          emitEmbedEvent('result', { requestId, ok: false, error: err instanceof Error ? err.message : String(err) })
        }
      }
      // An embed that boots without a model opens the upload prompt, which is
      // right for a visitor and wrong once the HOST supplies the model: it sat
      // on top of every model an SDK add() loaded. A host load dismisses it.
      if (/^ifcviewer:(load|load-bytes|add-pointcloud|add-mesh)$/.test(msg.type)) setShowUpload(false)
      switch (msg.type) {
        case 'ifcviewer:load': {
          const urls = Array.isArray(msg.url) ? msg.url
            : typeof msg.url === 'string' ? [msg.url] : []
          const names = Array.isArray(msg.name) ? msg.name as string[]
            : typeof msg.name === 'string' ? [msg.name] : []
          const strs = urls.filter((u): u is string => typeof u === 'string')
          const valid = strs.filter(isLoadableUrl)
          if (valid.length < strs.length) emitEmbedEvent('model-error', { message: 'Rejected URL: only http(s) or same-origin paths are loadable', requestId })
          if (valid.length) void loadModelsFromUrls(valid, names, requestId)
          else if (requestId && !strs.length) emitEmbedEvent('model-error', { message: 'No valid URL provided', requestId })
          break
        }
        case 'ifcviewer:load-bytes': {
          // Host hands us raw IFC bytes from its own app — nothing is uploaded.
          const raw = msg.bytes
          let bytes: Uint8Array | null = null
          if (raw instanceof ArrayBuffer) bytes = new Uint8Array(raw)
          else if (raw instanceof Uint8Array) bytes = raw
          // Honour the view's window: a Uint16Array over part of a buffer used to
          // be read as the WHOLE buffer.
          else if (ArrayBuffer.isView(raw)) {
            const v = raw as ArrayBufferView
            bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength)
          }
          const name = typeof msg.name === 'string' ? msg.name : 'model.ifc'
          // `frame: false`: it lands without moving the camera (a second version beside the one on screen).
          if (bytes && bytes.byteLength > 0) void loadModelFromBytes(name, bytes, requestId, msg.frame === false ? false : undefined)
          else if (requestId) emitEmbedEvent('model-error', { message: 'Empty or invalid bytes', requestId })
          break
        }
        case 'ifcviewer:select': {
          // By expressID, or by GlobalId (v1.18): a catalogue knows its
          // product by GlobalId, not by the file's line numbers.
          void resolveElementRef(msg).then((ref) => {
            if (!ref) return
            viewerApiRef.current?.selectElement(ref.expressId, ref.modelId)
            viewerApiRef.current?.focusElement(ref.expressId, ref.modelId)
          })
          break
        }
        case 'ifcviewer:isolate': {
          // IfcWallStandardCase is a wall here: asking for it by its real class must not empty the scene.
          const type = typeof msg.ifcType === 'string' ? canonicalIfcType(msg.ifcType.toUpperCase()) : null
          handleSetIsolatedCategory(type)
          // frame: false (v1.15): a story step that sets its own shot next.
          if (type && msg.frame !== false) viewerRef.current?.frameCategory(type)
          break
        }
        case 'ifcviewer:fit':
          viewerApiRef.current?.frameActiveModel()
          break
        case 'ifcviewer:capture': {
          // Workspace covers (D-930): a still and an orbit clip, camera restored.
          const api = viewerApiRef.current
          // No model loaded: fail rather than snapshot an empty scene.
          if (!api || modelRegistry.size() === 0) { emitEmbedEvent('capture-result', { requestId }); break }
          void import('./lib/embed-capture').then(({ captureModel, parseCaptureRequest }) => captureModel(api, parseCaptureRequest(msg)))
            .then((r) => emitEmbedEvent('capture-result', { requestId, cover: r.cover, clip: r.clip }))
            .catch(() => emitEmbedEvent('capture-result', { requestId }))
          break
        }
        case 'ifcviewer:reset':
          viewerRef.current?.resetCamera()
          break
        case 'ifcviewer:show-all':
          handleRestoreVisibility()
          break
        // ── Presentation (v1.15): a figure that turns, and one that rests ──
        case 'ifcviewer:set-turntable': {
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            const speed = typeof msg.speed === 'number' && Number.isFinite(msg.speed) ? msg.speed : 6
            return api.setTurntable(msg.enabled !== false, speed)
          })
          break
        }
        case 'ifcviewer:set-paused': {
          // The host scrolled the figure out of view: stop painting frames.
          void respond(() => {
            viewerApiRef.current?.setPaused(msg.paused === true)
            return { paused: msg.paused === true }
          })
          break
        }
        case 'ifcviewer:view': {
          // fill / azimuth / elevation (v1.14): a tight fit for presentation —
          // the model fills the frame instead of floating in its bounding
          // sphere. Answers with the framed scope when asked for a result.
          // elementId (v1.18): frame that element instead of the scene.
          const preset = typeof msg.preset === 'string' && CAMERA_PRESETS.includes(msg.preset as CameraPreset)
            ? msg.preset as CameraPreset
            : 'iso'
          const scope = typeof msg.scope === 'string' && ['auto', 'active', 'group', 'all'].includes(msg.scope)
            ? msg.scope as 'auto' | 'active' | 'group' | 'all'
            : undefined
          const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
          const elementId = num(msg.elementId)
          const frameView = async (): Promise<{ scope: string }> => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            if (elementId !== undefined) {
              const angles = num(msg.azimuth) !== undefined || num(msg.elevation) !== undefined || typeof msg.preset === 'string'
                ? {
                    azimuthDeg: num(msg.azimuth) ?? PRESET_VIEW[preset].azimuthDeg,
                    elevationDeg: num(msg.elevation) ?? PRESET_VIEW[preset].elevationDeg,
                  }
                : undefined
              const ok = await api.frameElement(elementId, typeof msg.modelId === 'string' ? msg.modelId : undefined, {
                fill: num(msg.fill), view: angles, animate: msg.animate !== false,
              })
              if (!ok) throw new Error(`Element #${elementId} was not found in ${typeof msg.modelId === 'string' ? `model "${msg.modelId}"` : 'the active model'}, or has no geometry`)
              return { scope: 'element' }
            }
            const framed = api.setCameraPreset(preset, {
              ...(scope ? { scope } : {}),
              fill: num(msg.fill),
              azimuthDeg: num(msg.azimuth),
              elevationDeg: num(msg.elevation),
              animate: msg.animate !== false,
            })
            if (!framed) throw new Error('Nothing to frame — load a model first')
            return { scope: framed.scope }
          }
          // setView() sends no requestId and expects no answer — it still has
          // to move the camera. Routing it through respond() alone (which
          // returns at once without an id) made setView a no-op since v1.14.
          if (requestId) void respond(frameView)
          else void frameView().catch((err) => console.warn('[embed] view:', err instanceof Error ? err.message : err))
          break
        }
        // ── The panel rail, from outside ─────────────────────────────────
        // A host could load a scan but not open the panel that configures it,
        // could not ask which tool the user had open, and could not scope the
        // rail without reloading the iframe with a different `panels=`.
        case 'ifcviewer:open-panel': {
          const target = parsePanelTarget(msg.panel)
          // undefined means "an id we do not know" — ignored, not an error, so
          // a host page written against a newer build still works here.
          if (target === undefined) break
          if (target === null) { closeAllPanels(); break }
          const item = railItemsRef.current.find((i) => i.id === target)
          // Not on the rail = not available in this chrome, with this content.
          // Silently doing nothing beats pretending it opened.
          if (item && !item.open) item.onToggle()
          break
        }
        case 'ifcviewer:get-panels': {
          void respond(() => ({
            // App-only rail entries (Data layers, 3D video) are not in the
            // SDK's PanelName vocabulary, so a host never sees them.
            open: railItemsRef.current.find((i) => i.open && isHostPanel(i.id))?.id ?? null,
            available: railItemsRef.current.filter((i) => isHostPanel(i.id)).map((i) => ({ id: i.id, label: i.label, open: i.open })),
          }))
          break
        }
        case 'ifcviewer:set-panels': {
          const list = parsePanelList(msg.panels)
          if (list !== undefined) useUIStore.getState().setRuntimePanels(list)
          break
        }
        case 'ifcviewer:set-language': {
          const lng = typeof msg.lang === 'string' ? msg.lang : null
          const supported = (i18n.options.supportedLngs || []) as string[]
          if (lng && supported.includes(lng) && i18n.language !== lng) void i18n.changeLanguage(lng)
          break
        }
        case 'ifcviewer:clear': {
          // Stop what is still loading first, or a model mid-attach would land
          // right after the scene was emptied. Pending auto-validations go
          // first: cancelling can make the queue idle, and idle runs them.
          pendingAutoValidateRef.current.clear()
          cancelAllLoads()
          const ids = useSceneStore.getState().models.map((m) => m.id)
          void (async () => { for (const id of ids) await handleRemoveModel(id) })()
          setModelInfo(null)
          setLoadError(null)
          break
        }

        // ── Query commands (reply with a `result` envelope) ──────────────────
        case 'ifcviewer:get-models':
          void respond(() => useSceneStore.getState().models.map((m) => ({
            id: m.id, fileName: m.fileName, elementCount: m.elementCount,
          })))
          break
        case 'ifcviewer:get-element': {
          void respond(async () => {
            const ref = await resolveElementRef(msg)
            return ref ? (await viewerApiRef.current?.getItemData(ref.expressId, ref.modelId)) ?? null : null
          })
          break
        }
        case 'ifcviewer:find-elements': {
          const strings = (v: unknown): string | string[] | undefined =>
            typeof v === 'string' ? v
              : Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string')
              : undefined
          const limit = Number(msg.limit)
          void respond(async () => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            return api.findElements({
              ifcClass: strings(msg.ifcClass),
              globalId: strings(msg.globalId),
              name: typeof msg.name === 'string' ? msg.name : undefined,
              modelId: typeof msg.modelId === 'string' ? msg.modelId : undefined,
              limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
            })
          })
          break
        }
        case 'ifcviewer:get-product-data': {
          // Specs and quantities for a product page (Shopify ifc-specs block).
          // Batched read with a yield between batches: big models stay responsive.
          const names = Array.isArray(msg.properties) ? msg.properties.filter((x): x is string => typeof x === 'string') : undefined
          const max = Number(msg.maxElements)
          void respond(async () => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            const wanted = typeof msg.modelId === 'string' ? msg.modelId : null
            const list = useSceneStore.getState().models.flatMap((m) => {
              if (wanted && m.id !== wanted) return []
              const fragments = api.getFragmentsModel(m.id) as SteelCollectModel['fragments'] | null
              return fragments ? [{ id: m.id, fragments }] : []
            })
            return collectProductData(list, { properties: names, maxElements: Number.isFinite(max) && max > 0 ? max : undefined })
          })
          break
        }
        case 'ifcviewer:get-validation':
          // null until a run has produced a result (also while the first one
          // is still going — getValidationStatus() says so). After that, the
          // numbers on screen, and whether a newer run is under way or failed.
          void respond(() => {
            const r = useValidationStore.getState().result
            if (!r) return null
            const q = getValidationQueueState()
            const models = useSceneStore.getState().models
            return {
              qualityScore: r.qualityScore ?? null,
              errors: r.stats.errors, warnings: r.stats.warnings, info: r.stats.info,
              total: r.stats.total,
              status: q.status === 'running' || q.status === 'error' ? q.status : 'done',
              modelId: models.length === 1 ? models[0].id : null,
              ...(q.status === 'error' && q.error ? { error: q.error } : {}),
            }
          })
          break
        case 'ifcviewer:get-validation-status':
          void respond(() => getValidationQueueState())
          break
        case 'ifcviewer:validate': {
          const mid = typeof msg.modelId === 'string' && msg.modelId ? msg.modelId : undefined
          void respond(async () => {
            const { modelId, result } = await validateForHost(mid, msg.force === true)
            return {
              modelId,
              qualityScore: result.qualityScore ?? null,
              errors: result.stats.errors, warnings: result.stats.warnings, info: result.stats.info,
              total: result.stats.total,
              durationMs: result.durationMs,
            }
          })
          break
        }
        case 'ifcviewer:screenshot':
          // `paper`: a picture to print or send, light whatever the page is, once the scene is whole.
          void respond(async () => (typeof msg.paper === 'string' && viewerApiRef.current ? (await import('./lib/embed-viewpoint')).takeOnPaper(viewerApiRef.current, msg.paper, Array.isArray(msg.models) ? msg.models.filter((m): m is string => typeof m === 'string') : []) : viewerApiRef.current?.takeSnapshot() ?? ''))
          break
        case 'ifcviewer:get-stats':
          void respond(() => {
            const models = useSceneStore.getState().models
            return {
              elementCount: models.reduce((s, m) => s + m.elementCount, 0),
              models: models.map((m) => ({
                id: m.id,
                fileName: m.fileName,
                elementCount: m.elementCount,
                fileSize: m.fileSize,
                categories: m.categories.map((c) => ({ type: c.id, label: c.label, count: c.count })),
              })),
            }
          })
          break
        case 'ifcviewer:get-issues':
          void respond(() => {
            const r = useValidationStore.getState().result
            let issues = (r?.issues ?? []).map((i) => ({
              ruleId: i.ruleId,
              severity: i.severity,
              expressId: i.expressId,
              modelId: i.modelId ?? null,
              ifcClass: i.ifcClass,
              elementName: i.elementName,
              message: i.message,
              globalId: i.globalId,
              autoFixable: i.autoFixable,
            }))
            const sev = typeof msg.severity === 'string' ? msg.severity : null
            if (sev) issues = issues.filter((i) => i.severity === sev)
            // One model of a federated scene (v1.18): issues carry their model.
            if (typeof msg.modelId === 'string' && msg.modelId) issues = issues.filter((i) => i.modelId === msg.modelId)
            const limit = Number(msg.limit)
            if (Number.isFinite(limit) && limit > 0) issues = issues.slice(0, limit)
            return { qualityScore: r?.qualityScore ?? null, total: r?.issues.length ?? 0, issues }
          })
          break
        case 'ifcviewer:check-ids':
          void respond(async () => {
            const xml = typeof msg.idsXml === 'string' ? msg.idsXml : ''
            if (!xml) throw new Error('No IDS XML provided')
            const mid = useSceneStore.getState().activeModelId ?? useSceneStore.getState().models[0]?.id ?? null
            const buffer = mid ? modelRegistry.getBuffer(mid) : null
            if (!mid || !buffer) throw new Error('No model buffer available — load an IFC first')
            const doc = parseIds(xml) // throws IdsParseError → message goes back to the SDK
            useIdsStore.getState().setLoaded('SDK', doc)
            useIdsStore.getState().startRun(mid)
            const t0 = performance.now()
            let result
            try {
              ({ result } = await runIds(doc, buffer, { fullList: true }))
            } catch (err) {
              // Keep the store consistent — v1 left it stuck in 'running'.
              useIdsStore.getState().setError(
                err instanceof IdsCheckError ? err.code : 'unknown',
                err instanceof Error ? err.message : String(err),
              )
              throw err
            }
            useIdsStore.getState().setResultForModel(mid, result, {
              at: Date.now(), idsFileName: 'SDK', durationMs: Math.round(performance.now() - t0), modelSchema: result.modelSchema,
            })
            // Frozen SDK wire shape: failures[].reasons stays string[] (EN prose).
            // The structured codes ride along additively as reasonCodes.
            return {
              ...result,
              specs: withoutMore(result).specs.map((s) => ({
                ...s,
                failures: s.failures.map((f) => ({ ...f, reasons: renderReasons(f.reasons), reasonCodes: f.reasons })),
              })),
            }
          })
          break

        case 'ifcviewer:check-eir':
          void respond(async () => {
            // Accept a built-in profile id, a profile object or its JSON string
            // (compact shorthand ok). parseEirProfile validates with Zod → a bad
            // profile errors back to the SDK.
            const asId = typeof msg.profile === 'string' ? msg.profile.trim() : ''
            const builtin = asId ? BUILTIN_EIR_PROFILES.find((p) => p.id === asId) : undefined
            if (!builtin && asId.startsWith('builtin-')) {
              throw new Error(`Unknown built-in EIR profile "${asId}" — one of: ${BUILTIN_EIR_PROFILES.map((p) => p.id).join(', ')}`)
            }
            const profile = builtin ?? parseEirProfile(msg.profile)
            const mid = useSceneStore.getState().activeModelId ?? useSceneStore.getState().models[0]?.id ?? null
            const buffer = mid ? modelRegistry.getBuffer(mid) : null
            if (!mid || !buffer) throw new Error('No model buffer available — load an IFC first')
            const doc = compileEirToIds(profile)
            useIdsStore.getState().setLoaded(profile.name, doc)
            useIdsStore.getState().startRun(mid)
            const t0 = performance.now()
            let result
            try {
              ({ result } = await runIds(doc, buffer, { fullList: true }))
            } catch (err) {
              useIdsStore.getState().setError(
                err instanceof IdsCheckError ? err.code : 'unknown',
                err instanceof Error ? err.message : String(err),
              )
              throw err
            }
            useIdsStore.getState().setResultForModel(mid, result, {
              at: Date.now(), idsFileName: profile.name, durationMs: Math.round(performance.now() - t0), modelSchema: result.modelSchema,
            })
            // Same frozen SDK wire shape as check-ids.
            return {
              ...result,
              specs: withoutMore(result).specs.map((s) => ({
                ...s,
                failures: s.failures.map((f) => ({ ...f, reasons: renderReasons(f.reasons), reasonCodes: f.reasons })),
              })),
            }
          })
          break

        // ── Mutating commands (fire-and-forget) ──────────────────────────────
        // ── Point clouds ───────────────────────────────────────────────
        // Loading goes through the loading queue (a managed job: download
        // lane with progress, decode lane, the scene anchor, per-job cancel);
        // every other command delegates to PointCloudPanel, which owns the
        // display, placement and replay state.
        case 'ifcviewer:add-pointcloud': {
          void respond(async () => {
            const name = typeof msg.name === 'string' ? msg.name : undefined
            let source: LoadSource
            if (msg.bytes instanceof ArrayBuffer) {
              source = { type: 'bytes', bytes: msg.bytes, fileName: name ?? 'scan.las' }
            } else if (typeof msg.url === 'string') {
              if (!isLoadableUrl(msg.url)) throw new Error('Only http(s) or relative URLs can be loaded')
              // The URL itself is the scan's identity across sessions (saved
              // offset, proj4, node cache) — the job keeps it as its source.
              // A name carrying a query is the URL's raw last segment (older
              // SDK clients default to url.split('/').pop()), not a name: a
              // signed ".copc.laz?X-Amz-…" would lose the extension the
              // readers route on. The URL's own path names it then.
              const usable = name && !/[?#]/.test(name) ? name : undefined
              source = { type: 'url', url: msg.url, fileName: usable ?? deriveScanFileName(msg.url) }
            } else {
              throw new Error('Provide bytes (ArrayBuffer) or url')
            }
            if (!canLoadKind('pointcloud')) throw new Error('Point clouds are not enabled in this build')
            // `frame: false`: a host that puts it somewhere else at once does not want the camera to go after it.
            const outcome = await submitPointClouds([{ source }], { origin: 'sdk', requestId, ...(msg.frame === false ? { frame: false } : {}) })[0].settled
            if (outcome.status === 'loaded') return { cloudId: outcome.resultId }
            // In words, in the viewer's language — what the host always
            // received (a cancel too: the runner's own "Loading was cancelled").
            if (outcome.status === 'cancelled') {
              throw new Error(await describeSourceError({
                code: 'cancelled', message: 'cancelled', phase: null, autoRetryable: false, userRetryable: true,
                attempt: 1, detailKey: 'pointcloud:error.cancelled',
              }, 'pointcloud'))
            }
            throw new Error(await describeSourceError(outcome.error, 'pointcloud'))
          })
          break
        }
        // Remove and clear work without the panel too: the client skin
        // mounts none, and a host that can add a scan there must be able to
        // take it out. With the panel mounted it keeps the say (it also stops
        // a temporal replay).
        case 'ifcviewer:remove-pointcloud':
          void respond(async () => {
            const cloudId = typeof msg.cloudId === 'string' ? msg.cloudId : undefined
            if (!canLoadKind('pointcloud')) throw new Error('Point clouds are not enabled in this build')
            if (cloudId && !appBus.hasListeners('sdk:pointcloud')) {
              await removeSourceResult('pointcloud', cloudId)
              return { ok: true }
            }
            await dispatchPanelCommand('sdk:pointcloud', { action: 'remove', cloudId },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:clear-pointclouds':
          void respond(async () => {
            if (!canLoadKind('pointcloud')) throw new Error('Point clouds are not enabled in this build')
            if (!appBus.hasListeners('sdk:pointcloud')) {
              await clearSources('pointcloud')
              return { ok: true }
            }
            await dispatchPanelCommand('sdk:pointcloud', { action: 'clear' },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:pointcloud-visible':
          void respond(async () => {
            await dispatchPanelCommand('sdk:pointcloud',
              {
                action: 'visible',
                cloudId: typeof msg.cloudId === 'string' ? msg.cloudId : undefined,
                visible: msg.visible !== false,
              },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:fit-pointcloud':
          void respond(async () => {
            await dispatchPanelCommand('sdk:pointcloud',
              { action: 'frame', cloudId: typeof msg.cloudId === 'string' ? msg.cloudId : undefined },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:pointcloud-display':
          void respond(async () => {
            await dispatchPanelCommand('sdk:pointcloud',
              {
                action: 'display',
                display: (msg.display ?? undefined) as Record<string, unknown> | undefined,
                renderBudget: typeof msg.renderBudget === 'number' ? msg.renderBudget : undefined,
              },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:inspect-pointcloud':
          void respond(async () => {
            await dispatchPanelCommand('sdk:pointcloud',
              { action: 'inspect', inspect: msg.inspect !== false },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:pointcloud-placement':
          void respond(async () => {
            await dispatchPanelCommand('sdk:pointcloud',
              {
                action: 'placement',
                cloudId: typeof msg.cloudId === 'string' ? msg.cloudId : undefined,
                placement: (msg.placement ?? undefined) as Record<string, unknown> | undefined,
              },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:pointcloud-upaxis':
          void respond(async () => {
            // Longer than the other placement commands: correcting the up axis
            // re-runs the alignment ladder, which reaches into the web-ifc
            // worker for the model's georeferencing.
            await dispatchPanelCommand('sdk:pointcloud',
              {
                action: 'upAxis',
                cloudId: typeof msg.cloudId === 'string' ? msg.cloudId : undefined,
                upAxis: msg.upAxis === 'y' ? 'y' : 'z',
              },
              { unavailable: 'Point clouds are not enabled in this build', timeoutMs: 120_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:start-pointcloud-replay':
          void respond(async () => {
            await dispatchPanelCommand('sdk:pointcloud',
              {
                action: 'replay',
                replayId: typeof msg.replayId === 'string' ? msg.replayId : undefined,
              },
              { unavailable: 'Point cloud replay is not enabled in this build', timeoutMs: 120_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:start-video-demo':
          void respond(async () => {
            await dispatchPanelCommand('sdk:video',
              { action: 'demo' },
              { unavailable: '3D video is not enabled in this build', timeoutMs: 120_000 })
            return { ok: true }
          })
          break
        // ── Imported models ────────────────────────────────────────────
        // Loading goes through the loading queue, as for scans; the other
        // mesh commands delegate to MeshPanel, which owns placement and
        // display. One call is ONE model: the entry file plus everything it
        // references (a .gltf needs its .bin and textures, an .obj its .mtl).
        case 'ifcviewer:add-mesh': {
          void respond(async () => {
            const files: File[] = []
            if (Array.isArray(msg.files)) {
              for (const f of msg.files as Array<{ name?: unknown; bytes?: unknown }>) {
                if (typeof f?.name === 'string' && f.bytes instanceof ArrayBuffer) {
                  files.push(new File([f.bytes], f.name))
                }
              }
            }
            const urls = Array.isArray(msg.urls) ? (msg.urls as unknown[]).filter((u): u is string => typeof u === 'string' && isLoadableUrl(u)) : []
            if (files.length === 0 && urls.length === 0) throw new Error('Provide files (name + bytes) or urls')
            if (!canLoadKind('mesh')) throw new Error('Mesh import is not enabled in this build')

            let item: SourceSubmitItem
            if (files.length > 0) {
              // Bytes and URLs together (a raw postMessage can send both):
              // fetch the URLs here and import everything as one selection,
              // as before.
              for (const url of urls) {
                files.push(await fetchFileFromUrl(url, { fallbackName: 'model.glb', what: 'model' }))
              }
              const [group] = groupMeshFiles(files)
              if (!group) throw new Error('error.noEntryFile')
              item = { source: { type: 'file', file: group.entry, sidecars: group.sidecars } }
            } else {
              // URLs only: downloaded by the job (network lane, byte progress,
              // cancel). The entry is the first URL whose PATH names a model —
              // a signed "…/model.gltf?sig=…" is still a .gltf.
              const entryAt = Math.max(0, urls.findIndex((u) =>
                (MESH_ENTRY_EXTENSIONS as readonly string[]).includes(fileExtensionOf(urlPathName(u)))))
              item = {
                source: {
                  type: 'url',
                  url: urls[entryAt],
                  sidecars: urls.filter((_, i) => i !== entryAt).map((url) => ({ url })),
                },
              }
            }
            const outcome = await submitMeshes([item], { origin: 'sdk', requestId })[0].settled
            if (outcome.status === 'loaded') return { meshId: outcome.resultId }
            if (outcome.status === 'cancelled') throw new Error('error.cancelled')
            // The mesh wire contract is the raw i18n key ('error.noEntryFile').
            throw new Error(sourceErrorKey(outcome.error) ?? outcome.error.message)
          })
          break
        }
        case 'ifcviewer:remove-mesh':
          void respond(async () => {
            if (!canLoadKind('mesh')) throw new Error('Mesh import is not enabled in this build')
            const meshId = typeof msg.meshId === 'string' ? msg.meshId : undefined
            if (!appBus.hasListeners('sdk:mesh')) {
              const target = meshId ?? useMeshStore.getState().activeMeshId
              if (!target) throw new Error('No model loaded')
              await removeSourceResult('mesh', target)
              return { ok: true }
            }
            await dispatchPanelCommand('sdk:mesh', { action: 'remove', meshId },
              { unavailable: 'Mesh import is not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:clear-meshes':
          void respond(async () => {
            if (!canLoadKind('mesh')) throw new Error('Mesh import is not enabled in this build')
            if (!appBus.hasListeners('sdk:mesh')) {
              await clearSources('mesh')
              return { ok: true }
            }
            await dispatchPanelCommand('sdk:mesh', { action: 'clear' },
              { unavailable: 'Mesh import is not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:mesh-visible':
          void respond(async () => {
            await dispatchPanelCommand('sdk:mesh',
              {
                action: 'visible',
                meshId: typeof msg.meshId === 'string' ? msg.meshId : undefined,
                visible: msg.visible !== false,
              },
              { unavailable: 'Mesh import is not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:fit-mesh':
          void respond(async () => {
            await dispatchPanelCommand('sdk:mesh',
              { action: 'frame', meshId: typeof msg.meshId === 'string' ? msg.meshId : undefined },
              { unavailable: 'Mesh import is not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:mesh-placement':
          void respond(async () => {
            await dispatchPanelCommand('sdk:mesh',
              {
                action: 'placement',
                meshId: typeof msg.meshId === 'string' ? msg.meshId : undefined,
                placement: (msg.placement ?? undefined) as Record<string, unknown> | undefined,
              },
              { unavailable: 'Mesh import is not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:mesh-upaxis':
          void respond(async () => {
            await dispatchPanelCommand('sdk:mesh',
              {
                action: 'upAxis',
                meshId: typeof msg.meshId === 'string' ? msg.meshId : undefined,
                upAxis: msg.upAxis === 'z' ? 'z' : 'y',
              },
              { unavailable: 'Mesh import is not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:mesh-unit':
          void respond(async () => {
            await dispatchPanelCommand('sdk:mesh',
              {
                action: 'unit',
                meshId: typeof msg.meshId === 'string' ? msg.meshId : undefined,
                unitScale: typeof msg.unitScale === 'number' ? msg.unitScale : 1,
              },
              { unavailable: 'Mesh import is not enabled in this build', timeoutMs: 30_000 })
            return { ok: true }
          })
          break
        case 'ifcviewer:get-meshes':
          void respond(() => ({
            meshes: useMeshStore.getState().meshes.map((m) => ({
              id: m.id,
              fileName: m.fileName,
              format: m.format,
              status: m.status,
              visible: m.visible,
              stats: m.stats,
              // Both of these are usually GUESSES, and the host needs to know
              // which: glTF declares its axis, OBJ does not, and no format here
              // declares its unit at all.
              unitScale: m.frame?.unitScale ?? 1,
              unitSource: m.frame?.unitSource ?? 'assumed',
              upAxis: m.frame?.upAxis ?? 'y',
              upAxisSource: m.frame?.upAxisSource ?? 'assumed',
              placement: m.placement,
            })),
          }))
          break

        case 'ifcviewer:get-pointclouds':
          void respond(() => ({
            clouds: usePointCloudStore.getState().clouds.map((c) => ({
              id: c.id,
              fileName: c.fileName,
              format: c.format,
              status: c.status,
              // pointCount is what is RESIDENT, which is not what the file holds
              // when the budget truncated the parse — declaredCount is.
              pointCount: c.pointCount,
              declaredCount: c.declaredCount,
              truncated: c.truncated,
              visible: c.visible,
              crs: c.frame?.epsgCode ?? null,
              // PLY, PCD and text declare no orientation, so this is often a
              // guess — and getting it wrong lays the whole scan on its side.
              // `upAxisSource` is what lets a host know it may need to offer the
              // correction rather than trusting the number.
              upAxis: c.frame?.upAxis ?? 'z',
              upAxisSource: c.frame?.upAxisSource ?? 'assumed',
              placement: c.alignment?.offset ?? NO_OFFSET,
              // A scan placed by the `local` or `manual` rung is a guess. Hosts
              // must be able to tell that apart from an exact map conversion.
              alignment: c.alignment
                ? { rung: c.alignment.rung, confidence: c.alignment.confidence }
                : null,
            })),
          }))
          break

        // ── Presentation: look, walk, sun, map (SDK 1.11) ──────────────────
        // Everything here goes through the same store or panel the visitor's
        // own clicks do, so the viewer's UI never disagrees with what a host
        // set — the background menu shows the host's colour, the sun panel
        // shows the host's date.
        case 'ifcviewer:set-background': {
          void respond(() => {
            const bg = parseBackgroundSpec(msg.background)
            if (!bg) throw new Error('Unknown background — use a preset name, "#rrggbb", "#top,#bottom" or { top, bottom }')
            // Not saved: the iframe shares storage with the app itself.
            useSceneStore.getState().setBackground(bg, { persist: false })
            return bg
          })
          break
        }
        case 'ifcviewer:get-background':
          void respond(() => useSceneStore.getState().background)
          break
        case 'ifcviewer:set-accent': {
          void respond(() => {
            const raw = typeof msg.accent === 'string' ? msg.accent.trim() : ''
            if (!/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(raw)) throw new Error('Accent must be "#rrggbb"')
            setAccent(raw.startsWith('#') ? raw : `#${raw}`)
            return null
          })
          break
        }
        case 'ifcviewer:set-client-mode':
          void respond(() => { useUIStore.getState().setClientMode(msg.enabled !== false); return null })
          break
        case 'ifcviewer:set-render-quality': {
          void respond(() => {
            const q = msg.quality === 'quality' || msg.quality === 'high' ? 'quality' : 'standard'
            // Store and viewer both, as the Scene panel does: the store alone
            // only moves the toggle.
            useUIStore.getState().setRenderQuality(q)
            viewerApiRef.current?.setRenderQuality(q)
            return q
          })
          break
        }
        case 'ifcviewer:set-walk': {
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            if (typeof msg.speed === 'number' && Number.isFinite(msg.speed) && msg.speed > 0) api.setWalkSpeed(msg.speed)
            if (typeof msg.enabled === 'boolean') {
              const on = api.setWalkMode(msg.enabled)
              if (msg.enabled && !on) throw new Error('Walk mode needs a model in the scene')
            }
            return walkStateOut(api.getWalkState())
          })
          break
        }
        case 'ifcviewer:get-walk':
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            return walkStateOut(api.getWalkState())
          })
          break
        case 'ifcviewer:get-camera':
          void respond(() => viewerApiRef.current?.getCameraViewpoint() ?? null)
          break
        // A BCF viewpoint in and out, in the file's real coordinates: for a
        // host page that keeps the issues (the workspace does).
        case 'ifcviewer:get-viewpoint':
          void respond(async () => {
            const v = viewerRef.current
            return v && modelRegistry.size() > 0 ? (await import('./lib/embed-viewpoint')).takeViewpoint(v) : null
          })
          break
        case 'ifcviewer:set-viewpoint':
          void respond(async () => {
            const v = viewerRef.current, api = viewerApiRef.current, vp = msg.viewpoint as BcfViewpoint | undefined
            // `across` instead of a viewpoint: the same elements in two versions of a model (the version round).
            const across = msg.across as AcrossModels | undefined
            if (v && api && across && Array.isArray(across.models)) return (await import('./lib/embed-viewpoint')).showAcross(v, api, across)
            if (!v || !api || !vp || typeof vp !== 'object') throw new Error('No viewpoint')
            // `lens`: the picture has to cover what the one next to it covers (the photos of a site).
            if (msg.lens && typeof vp.fieldOfView === 'number') api.setLens(vp.fieldOfView)
            return (await import('./lib/embed-viewpoint')).showViewpoint(v, api, vp)
          })
          break
        case 'ifcviewer:build':
          // How it gets built (the bar of days of the workspace): `stand` once, then only what changes.
          if (msg.stand) void respond(async () => {
            const v = viewerApiRef.current
            if (!v) throw new Error('No viewer')
            return (await import('./lib/build/scene')).stand(v, msg.stand as Stand, (type, body) => emitEmbedEvent(type, body))
          })
          // A scan that somebody laid on a floor: how far it has to go from where the viewer puts it.
          else if (msg.scan) void respond(async () => { const m = await import('./lib/build/scan-place'), a = msg.scan as { cloudId: string; lay?: import('./lib/build/scan-place').ScanLay }; return a.lay ? m.scanOffset(a.cloudId, a.lay) : m.knowsItsPlace(a.cloudId) })
          // The plan beside the 3D, or the 3D of another plan; and what the page asks of it.
          else if (msg.ask) void respond(async () => { const v = viewerApiRef.current; if (!v) throw new Error('No viewer'); const m = await import('./lib/build/second'), a = msg.ask as { second?: Second | null; alone?: boolean; paper?: string; facts?: string[]; middles?: number[]; pick?: [number, number] }; if ('second' in a) m.second(v, a.second ?? null, a); return a.facts ? m.planFacts(v, a.facts) : a.middles ? m.middlesOf(a.middles) : a.pick ? m.pickPlan(v, ...a.pick) : null })
          else if (msg.film === 'stop') void import('./lib/build/film').then((m) => { m.stopFilm(); void respond(() => null) })
          else if (msg.film) void respond(async () => { const v = viewerApiRef.current; if (!v) throw new Error('No viewer'); return (await import('./lib/build/film')).film(v, msg.film as Film, (share) => emitEmbedEvent('build-progress', { share })) })
          else void import('./lib/build/scene').then((m) => { const v = viewerApiRef.current; if (v) m.change(v, msg.change as Change); void respond(() => null) })
          break
        case 'ifcviewer:photos':
          // The photos of one place, standing in the model (the workspace).
          void respond(async () => {
            const v = viewerApiRef.current, m = await (photoStand ??= import('./lib/photo-stand/scene'))
            if (!v) throw new Error('No viewer')
            if (msg.gone) { m.gone(v); return null }
            return m.photos(v, msg.ask as PhotoAsk, (id) => emitEmbedEvent('photo-pressed', { id }))
          })
          break
        case 'ifcviewer:look-at': {
          void respond(() => {
            const p = asVec3(msg.position)
            const t = asVec3(msg.target)
            if (!p || !t) throw new Error('lookAt needs position and target as { x, y, z }')
            viewerApiRef.current?.setCameraLookAt(p, t, msg.animate !== false)
            return null
          })
          break
        }
        case 'ifcviewer:set-solar': {
          const cmd = (msg.solar && typeof msg.solar === 'object' ? msg.solar : {}) as Record<string, unknown>
          const loc = cmd.location as { lat?: unknown; lon?: unknown } | undefined
          void respond(async () => {
            if (!isSolarEnabled()) throw new Error('The sun study is not available in this build')
            if (!useSceneStore.getState().models.length) throw new Error('Load a model first — the sun study needs something to cast shadows')
            await dispatchPanelCommand('sdk:solar', {
              active:   typeof cmd.active === 'boolean' ? cmd.active : undefined,
              date:     typeof cmd.date === 'string' ? cmd.date : undefined,
              time:     typeof cmd.time === 'string' ? cmd.time : undefined,
              moon:     typeof cmd.moon === 'boolean' ? cmd.moon : undefined,
              sky:      typeof cmd.sky === 'boolean' ? cmd.sky : undefined,
              quality:  cmd.quality === 'high' || cmd.quality === 'standard' ? cmd.quality : undefined,
              location: loc && Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lon))
                && Math.abs(Number(loc.lat)) <= 90 && Math.abs(Number(loc.lon)) <= 180
                ? { lat: Number(loc.lat), lon: Number(loc.lon) } : undefined,
            }, { unavailable: 'The sun study did not come up in time', subscriberTimeoutMs: 60_000, timeoutMs: 30_000 })
            return solarStateOut()
          })
          break
        }
        case 'ifcviewer:get-solar':
          void respond(() => solarStateOut())
          break
        case 'ifcviewer:set-site': {
          const cmd = (msg.site && typeof msg.site === 'object' ? msg.site : {}) as Record<string, unknown>
          void respond(async () => {
            if (!isGisEnabled()) throw new Error('Map mode is not available in this build')
            if (!useSceneStore.getState().models.length) throw new Error('Load a model first — map mode places the model on the map')
            const pick = <T,>(v: unknown, ok: readonly T[]): T | undefined => ok.includes(v as T) ? v as T : undefined
            // Of several models, the one whose place the map takes. Without it, the active one, as always.
            if (typeof cmd.model === 'string' && useSceneStore.getState().models.some((m) => m.id === cmd.model)) handleSetActiveModel(cmd.model)
            // `stay`: the host page is showing something, and the map comes under it without moving the view.
            const kept = cmd.stay === true ? (await import('./lib/build/keep-shot')).keepShot(viewerApiRef.current) : null
            let stays = false, early = 0, soon: (() => Promise<number>) | null = null
            const aside = kept && cmd.buildings === true ? await import('./lib/build/clear-shot') : null
            const clear = async (once: boolean): Promise<number> => {
              const v = viewerApiRef.current; if (!v || !aside || useGeoStore.getState().mapMode !== 'on') return 0
              return aside.clearTheJob(v, await v.getGeo(), useSceneStore.getState().models.map((m) => m.id), (more) => {
                const g = useGeoStore.getState(); g.setSceneHidden([...g.sceneHidden, ...more])
                return [...g.hiddenFeatures.map((h) => h.id), ...useGeoStore.getState().sceneHidden]
              }, () => useGeoStore.getState().mapMode !== 'on', once)
            }
            // The far city comes first, in blocks without names: it waits until what stands on the job is known.
            const far = async (on: boolean): Promise<void> => { if (aside) (await viewerApiRef.current?.getGeo())?.setAutoDetail(on && useGeoStore.getState().autoDetail) }
            if (kept && aside) { await far(false); soon = aside.whileItComes(() => clear(true), kept.free) }
            const off = kept && useGeoStore.subscribe((s, was) => { if (s.mapMode === 'on' && was.mapMode !== 'on') kept.hold() })
            // It comes up as it is asked for: buildings remembered from another day would start, stop and start again.
            if (kept && useGeoStore.getState().mapMode === 'off') useGeoStore.setState({ buildingsEnabled: cmd.buildings === true })
            try {
            await dispatchPanelCommand('sdk:site', {
              enabled:      typeof cmd.enabled === 'boolean' ? cmd.enabled : true,
              terrain:      typeof cmd.terrain === 'boolean' ? cmd.terrain : undefined,
              buildings:    typeof cmd.buildings === 'boolean' ? cmd.buildings : undefined,
              vehicles:     typeof cmd.vehicles === 'boolean' ? cmd.vehicles : undefined,
              layers:       cmd.layers && typeof cmd.layers === 'object' ? cmd.layers as Record<string, boolean> : undefined,
              detail:       pick(cmd.detail, ['simple', 'detailed', 'showcase'] as const),
              terrainStyle: pick(cmd.terrainStyle, ['imagery', 'shaded', 'hypsometric', 'slope', 'ecosystem'] as const),
              exaggeration: typeof cmd.exaggeration === 'number' ? Math.min(3, Math.max(1, cmd.exaggeration)) : undefined,
              subsurface:   pick(cmd.subsurface, ['surface', 'under', 'xray', 'cut'] as const),
              subsurfaceMarkers: typeof cmd.subsurfaceMarkers === 'boolean' ? cmd.subsurfaceMarkers : undefined,
            }, { unavailable: 'Map mode did not come up in time', subscriberTimeoutMs: 60_000, timeoutMs: 180_000 })
            } finally { off?.(); early = await soon?.() ?? 0; stays = kept?.back() ?? false; if (!stays) await far(true) }
            // The neighbours are up: if one of them hides the job, look from where it is seen; if one stands on it, it is not drawn.
            const setAside = early + (stays ? await clear(false) : 0); await far(true)
            return { ...siteStateOut(), ...(setAside ? { setAside } : {}) }
          })
          break
        }
        case 'ifcviewer:get-site':
          void respond(() => siteStateOut())
          break
        // ── Scenes and data (SDK 1.17) ─────────────────────────────────────
        // The scene as a document (what Share → Digital-twin scene builds), the
        // catalogue of live sources, data layers and the twin's state. Each runs
        // the same code the panels do (lib/host-data-api, scene-snapshot).
        case 'ifcviewer:get-scene': {
          const withCamera = msg.camera !== false
          const title = typeof msg.title === 'string' && msg.title.trim() ? msg.title.trim()
            : useSceneStore.getState().models[0]?.fileName.replace(/\.ifc$/i, '') ?? i18n.t('layers:scene.untitled' as never)
          const description = typeof msg.description === 'string' && msg.description.trim() ? msg.description.trim() : undefined
          void respond(async () => {
            const [{ snapshotScene, sceneLink }, { sceneSources }] = await Promise.all([
              import('./lib/scene-doc/scene-snapshot'), import('./lib/scene-doc/scene-doc'),
            ])
            const snap = await snapshotScene({ title, description, camera: withCamera ? viewerApiRef.current?.getCameraViewpoint() ?? null : null })
            return {
              scene: snap.doc,
              sources: sceneSources(snap.doc),
              link: await sceneLink(snap.doc),
              skippedModels: snap.localModels,
              secretsRemoved: snap.secretsRemoved,
            }
          })
          break
        }
        case 'ifcviewer:get-layer-presets':
          void respond(async () => (await import('./lib/host-data-api')).layerPresets())
          break
        case 'ifcviewer:add-layer':
          void respond(async () => (await import('./lib/host-data-api')).addLayer(msg.layer))
          break
        case 'ifcviewer:get-layers':
          void respond(async () => (await import('./lib/host-data-api')).listLayers())
          break
        case 'ifcviewer:remove-layer':
          void respond(async () => { (await import('./lib/host-data-api')).removeLayer(msg.id); return null })
          break
        case 'ifcviewer:layer-visible':
          void respond(async () => (await import('./lib/host-data-api')).setLayerVisible(msg.id, msg.visible))
          break
        case 'ifcviewer:frame-layer':
          void respond(async () => {
            const framed = await (await import('./lib/host-data-api')).frameLayer(msg.id)
            if (!framed) throw new Error('The layer has nothing to frame yet')
            return null
          })
          break
        case 'ifcviewer:get-twin':
          void respond(async () => (await import('./lib/host-data-api')).twinState())
          break
        // ── Analysis: sections and measurements (SDK 1.11) ─────────────────
        // Driven on the viewer's own systems, the ones the panels drive, so a
        // cut made by a host shows up in the Section panel and can be dragged.
        case 'ifcviewer:add-section': {
          void respond(async () => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            const sections = api.getSections()
            let axis: 'x' | 'y' | 'z' = msg.axis === 'x' || msg.axis === 'y' ? msg.axis : 'z'
            let offset = typeof msg.offset === 'number' && Number.isFinite(msg.offset) ? msg.offset : undefined
            // A plan cut at a named storey — the cut a blog post means by
            // "the ground floor plan": 1.2 m above that level.
            if (msg.level !== undefined && msg.level !== null) {
              axis = 'z'
              const levels = await api.getStoreyLevels()
              const i = typeof msg.level === 'number'
                ? msg.level
                : levels.findIndex((l) => l.name.toLowerCase() === String(msg.level).toLowerCase())
              if (i < 0 || i >= levels.length) {
                throw new Error(`No storey "${String(msg.level)}" — the model has: ${levels.map((l) => l.name).join(', ') || 'none'}`)
              }
              offset = planCutY(levels[i].y, levels[i + 1]?.y ?? null)
            }
            const id = sections.addAxisPlane(axis)
            if (!id) throw new Error('Nothing to cut — load a model first')
            if (offset !== undefined) sections.setOffset(id, offset, true)
            if (msg.flip === true) sections.flip(id)
            return { id, ...sectionsOut(api) }
          })
          break
        }
        case 'ifcviewer:update-section': {
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            const sections = api.getSections()
            const id = typeof msg.id === 'string' ? msg.id : ''
            const plane = sections.getSnapshot().planes.find((p) => p.id === id)
            if (!plane) throw new Error(`No section plane "${id}"`)
            if (typeof msg.offset === 'number' && Number.isFinite(msg.offset)) sections.setOffset(id, msg.offset, true)
            if (typeof msg.enabled === 'boolean') sections.setEnabled(id, msg.enabled)
            if (typeof msg.flipped === 'boolean' && msg.flipped !== plane.flipped) sections.flip(id)
            return sectionsOut(api)
          })
          break
        }
        case 'ifcviewer:remove-section': {
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            const sections = api.getSections()
            if (typeof msg.id === 'string') sections.remove(msg.id)
            else sections.clear()
            return sectionsOut(api)
          })
          break
        }
        case 'ifcviewer:section-box': {
          void respond(async () => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            const sections = api.getSections()
            if (msg.fit === false) sections.removeBox()
            else {
              const ok = await sections.enableBox(msg.fit === 'selection' ? 'selection' : 'model')
              if (!ok) throw new Error(msg.fit === 'selection' ? 'Select an element first' : 'Nothing to box — load a model first')
            }
            return sectionsOut(api)
          })
          break
        }
        case 'ifcviewer:get-sections':
          void respond(async () => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            return { ...sectionsOut(api), levels: await api.getStoreyLevels() }
          })
          break
        case 'ifcviewer:set-measure-tool': {
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            const tool = typeof msg.tool === 'string' && ['distance', 'path', 'area', 'angle', 'point'].includes(msg.tool)
              ? msg.tool as 'distance' | 'path' | 'area' | 'angle' | 'point'
              : 'none'
            // The tools read the pointer only while their panel is open, so
            // arming one opens it — the visitor then also sees what to click.
            // Arm FIRST: the panel re-arms its last-used tool on open when
            // none is armed, which would override the host's choice.
            api.getMeasure().setTool(tool)
            if (tool !== 'none') useUIStore.getState().setMeasurementPanelOpen(true)
            return null
          })
          break
        }
        case 'ifcviewer:get-measurements':
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            return measurementsOut(api)
          })
          break
        case 'ifcviewer:clear-measurements':
          void respond(() => {
            const api = viewerApiRef.current
            if (!api) throw new Error('Viewer not ready')
            if (typeof msg.id === 'string') api.getMeasure().remove(msg.id)
            else api.getMeasure().clear()
            return measurementsOut(api)
          })
          break
        // ── Federated scenes: one model at a time (SDK 1.11) ───────────────
        case 'ifcviewer:model-visible': {
          void respond(() => {
            const id = typeof msg.modelId === 'string' ? msg.modelId : ''
            if (!useSceneStore.getState().models.some((m) => m.id === id)) throw new Error(`No model "${id}"`)
            const visible = msg.visible !== false
            useSceneStore.getState().setModelVisible(id, visible)
            viewerApiRef.current?.setModelVisible(id, visible)
            if (visible) {
              // Re-apply per-element/category filters after un-hiding a model
              // so hidden elements stay hidden — as the Scene panel does.
              const f = filtersRef.current
              viewerApiRef.current?.applyFilters(f.hidden, f.isolated, f.hiddenElements, f.isolatedElement, f.isolatedElementModel)
            }
            return null
          })
          break
        }
        case 'ifcviewer:model-opacity': {
          void respond(() => {
            const o = Number(msg.opacity)
            if (!Number.isFinite(o)) throw new Error('Opacity must be a number between 0 and 1')
            viewerApiRef.current?.setModelOpacity(Math.min(1, Math.max(0.05, o)), typeof msg.modelId === 'string' ? msg.modelId : undefined)
            return null
          })
          break
        }
        case 'ifcviewer:isolate-model': {
          void respond(() => {
            const id = typeof msg.modelId === 'string' ? msg.modelId : null
            const scene = useSceneStore.getState()
            if (id && !scene.models.some((m) => m.id === id)) throw new Error(`No model "${id}"`)
            for (const m of scene.models) {
              const visible = id === null || m.id === id
              if (m.visible !== visible) scene.setModelVisible(m.id, visible)
            }
            if (id) viewerApiRef.current?.isolateModel(id)
            else viewerApiRef.current?.showAllModels()
            return null
          })
          break
        }
        // ── Tours (SDK 1.12) ────────────────────────────────────────────────
        // A tour is the presentation store's tour; the TourPlayer the app
        // already renders plays it, so a host-started tour looks and behaves
        // exactly like one the visitor started (bar, captions, share link).
        case 'ifcviewer:start-tour': {
          void respond(async () => {
            const viewer = viewerApiRef.current
            if (!viewer || !useSceneStore.getState().models.length) throw new Error('Load a model first')
            const id = typeof msg.template === 'string' && msg.template in PRESENTATION_TEMPLATES
              ? msg.template as PresentationTemplateId : 'client-walkthrough'
            const result = useValidationStore.getState().result
            const issues = result?.issues ?? []
            const score = result?.qualityScore ?? null
            if (id === 'technical-review' && issues.length === 0) {
              throw new Error('A technical review needs validation issues — run validation first, or pick another template')
            }
            const ok = await applyTemplate(id, viewer, {
              issues,
              score,
              includeImprovements: msg.includeImprovements === true,
              strings: {
                title: typeof msg.title === 'string' && msg.title
                  ? msg.title
                  : id === 'technical-review' ? tTourNs('autoTitle') : tTourNs('showcase.title'),
                showcaseCaptions: [
                  tTourNs('showcase.captions.overview'),
                  tTourNs('showcase.captions.perspective'),
                  tTourNs('showcase.captions.front'),
                  tTourNs('showcase.captions.side'),
                  tTourNs('showcase.captions.aerial'),
                  tTourNs('showcase.captions.closing'),
                ],
                improvementsCaption: tTourNs('showcase.improvements'),
                scoreHeadline: score !== null ? tTourNs('showcase.headline', { score }) : undefined,
              },
            })
            if (!ok) throw new Error('Nothing to tour — the template produced no steps')
            setSdkTourAutoplay(parseAutoplay(msg.autoplay))
            return tourStateOut()
          })
          break
        }
        case 'ifcviewer:play-tour': {
          void respond(() => {
            if (!useSceneStore.getState().models.length) throw new Error('Load a model first')
            const raw = (msg.tour && typeof msg.tour === 'object' ? msg.tour : {}) as { title?: unknown; steps?: unknown }
            const steps = Array.isArray(raw.steps) ? raw.steps : []
            const built: TourStep[] = []
            steps.forEach((s, i) => {
              const o = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>
              const position = asVec3(o.position)
              const target = asVec3(o.target)
              if (!position || !target) throw new Error(`Step ${i + 1}: position and target must be { x, y, z }`)
              const ids = Array.isArray(o.highlight) ? o.highlight.map(Number).filter((n) => Number.isFinite(n) && n > 0) : []
              const cats = Array.isArray(o.isolate) ? o.isolate.filter((c): c is string => typeof c === 'string').map((c) => canonicalIfcType(c.toUpperCase())) : []
              built.push({
                id: `sdk-${i}`,
                camera: { position, target },
                caption: typeof o.caption === 'string' ? o.caption : undefined,
                modelId: typeof o.modelId === 'string' ? o.modelId : undefined,
                highlightedExpressIds: ids.length ? ids.slice(0, 500) : undefined,
                isolatedCategories: cats.length ? cats : undefined,
              })
            })
            if (built.length === 0) throw new Error('A tour needs at least one step')
            const store = usePresentationStore.getState()
            store.setTour({
              id: `sdk-${Date.now().toString(36)}`,
              title: typeof raw.title === 'string' ? raw.title : '',
              steps: built,
              createdFrom: 'manual',
            })
            store.setTemplateId(null)
            const startAt = Number(msg.startAt)
            store.play(Number.isInteger(startAt) && startAt >= 0 && startAt < built.length ? startAt : 0)
            setSdkTourAutoplay(parseAutoplay(msg.autoplay))
            return tourStateOut()
          })
          break
        }
        case 'ifcviewer:tour-step': {
          void respond(() => {
            const store = usePresentationStore.getState()
            if (store.mode !== 'playing' || !store.tour) throw new Error('No tour is playing')
            const total = store.tour.steps.length
            const target = typeof msg.index === 'number' ? msg.index
              : store.stepIndex + (typeof msg.delta === 'number' ? msg.delta : 1)
            store.setStepIndex(Math.min(total - 1, Math.max(0, Math.round(target))))
            return tourStateOut()
          })
          break
        }
        case 'ifcviewer:stop-tour':
          void respond(() => {
            setSdkTourAutoplay(null)
            if (usePresentationStore.getState().mode === 'playing') usePresentationStore.getState().exitPlayback()
            return tourStateOut()
          })
          break
        case 'ifcviewer:set-tour-autoplay':
          void respond(() => { setSdkTourAutoplay(parseAutoplay(msg.autoplay)); return tourStateOut() })
          break
        case 'ifcviewer:get-tour':
          void respond(() => tourStateOut())
          break
        // ── Presentation director (SDK 1.12) ───────────────────────────────
        // A recipe becomes a Clip Studio project the same way the studio's
        // own "Generate" does; export renders it to a video file the host
        // receives as bytes. Nothing is uploaded — the MP4 is encoded here.
        case 'ifcviewer:get-recipes':
          void respond(async () => {
            const { BUILT_IN_RECIPES } = await import('./lib/director/recipe')
            return BUILT_IN_RECIPES.map((r) => ({
              id: r.id, name: r.name, format: r.format, targetSec: r.targetSec,
              style: r.style ?? 'classic', look: r.look ?? null, sections: [...r.sections],
            }))
          })
          break
        case 'ifcviewer:create-presentation': {
          void respond(async () => {
            if (!useSceneStore.getState().models.length) throw new Error('Load a model first')
            const { builtInRecipe, DEFAULT_RECIPE_ID, OUTPUT_FORMATS, PACES } = await import('./lib/director/recipe')
            const id = typeof msg.recipe === 'string' ? msg.recipe : DEFAULT_RECIPE_ID
            const base = builtInRecipe(id)
            if (!base) throw new Error(`No recipe "${id}" — see getPresentationRecipes()`)
            const o = (msg.options && typeof msg.options === 'object' ? msg.options : {}) as Record<string, unknown>
            const recipe = {
              ...base,
              ...(OUTPUT_FORMATS.includes(o.format as never) ? { format: o.format as typeof base.format } : {}),
              ...(PACES.includes(o.pace as never) ? { pace: o.pace as typeof base.pace } : {}),
              ...(typeof o.targetSec === 'number' && o.targetSec >= 5 && o.targetSec <= 180 ? { targetSec: Math.round(o.targetSec) } : {}),
              ...(o.music === 'none' ? { music: 'none' as const } : {}),
              ...(typeof o.watermark === 'boolean' ? { watermark: o.watermark } : {}),
              captions: {
                ...base.captions,
                ...(typeof o.title === 'string' ? { title: o.title } : {}),
                ...(typeof o.cta === 'string' ? { cta: o.cta } : {}),
                ...(typeof o.captions === 'boolean' ? { enabled: o.captions } : {}),
              },
            }
            const studio = useClipStudioStore
            studio.getState().requestGenerate(recipe)
            // Done = the studio took the recipe, ran its job, and stayed idle.
            // The job drops to null for a moment between phases (plan →
            // render → assemble), so idle only counts once it has lasted.
            await new Promise<void>((resolve, reject) => {
              let started = false
              let settle: ReturnType<typeof setTimeout> | null = null
              const finish = (err?: Error): void => {
                off(); clearTimeout(timer); if (settle) clearTimeout(settle)
                if (err) reject(err); else resolve()
              }
              const timer = setTimeout(() => finish(new Error('The presentation did not finish in time')), 15 * 60_000)
              const check = (): void => {
                const s = studio.getState()
                if (!s.open) { finish(new Error('The studio was closed before the presentation finished')); return }
                if (s.pendingRecipe !== null) return
                if (s.job) { started = true; if (settle) { clearTimeout(settle); settle = null }; return }
                // Never started (nothing to present is only toasted): give up
                // after a while and let the empty-project check explain.
                if (!settle) settle = setTimeout(() => finish(), started ? 2_500 : 10_000)
              }
              const off = studio.subscribe(check)
            })
            const s = studio.getState()
            if (!s.project.clips.length) throw new Error('Nothing to present — the model gave the director no shots')
            return presentationStateOut()
          })
          break
        }
        case 'ifcviewer:export-model': {
          // GLB of a loaded model, built in the visitor's browser (shop downloads).
          const reqId = requestId
          void (async () => {
            try {
              const format = msg.format === undefined ? 'glb' : msg.format
              if (format !== 'glb' && format !== 'usdz') throw new Error(`Unsupported format: ${String(msg.format)}`)
              // USDZ only exists as the AR model (iOS Quick Look); GLB is AR-optimised on request.
              const ar = format === 'usdz' || msg.ar === true
              const models = useSceneStore.getState().models
              const model = (typeof msg.modelId === 'string' && models.find((m) => m.id === msg.modelId)) || models[0]
              if (!model) throw new Error('No model is loaded')
              const api = viewerApiRef.current
              const obj = api?.getModelObject(model.id)
              if (!api || !obj) throw new Error('Model object not found in the 3D scene')
              let blob: Blob
              let stats: unknown
              if (ar) {
                const { exportForAr } = await import('./lib/arExport')
                const maxTriangles = typeof msg.maxTriangles === 'number' && msg.maxTriangles > 0 ? msg.maxTriangles : undefined
                const out = await exportForAr(obj, api.getFragmentsModel(model.id), format, { maxTriangles, includeSite: msg.includeSite === true })
                blob = out.blob
                stats = out.stats
              } else {
                const { exportAsGlb } = await import('./lib/diffStore')
                blob = await exportAsGlb(obj, api.getFragmentsModel(model.id))
              }
              const bytes = await blob.arrayBuffer()
              const fileName = model.fileName.replace(/\.[^.]+$/, '') + '.' + format
              const mimeType = format === 'usdz' ? 'model/vnd.usdz+zip' : 'model/gltf-binary'
              if (reqId) emitEmbedEvent('result', { requestId: reqId, ok: true, data: { bytes, mimeType, sizeBytes: bytes.byteLength, fileName, ...(stats ? { stats } : {}) } }, [bytes])
            } catch (err) {
              if (reqId) emitEmbedEvent('result', { requestId: reqId, ok: false, error: err instanceof Error ? err.message : String(err) })
            }
          })()
          break
        }
        case 'ifcviewer:export-presentation': {
          const reqId = requestId
          void (async () => {
            try {
              const s = useClipStudioStore.getState()
              if (!s.project.clips.length) throw new Error('No presentation to export — call createPresentation() first')
              const { exportStudio } = await import('./lib/capture/studio-actions')
              const { DEFAULT_EXPORT } = await import('./lib/capture/export-settings')
              const res = [720, 1080, 1440].includes(Number(msg.resolution)) ? Number(msg.resolution) as 720 | 1080 | 1440 : DEFAULT_EXPORT.resolution
              let lastPct = -1
              const blob = await exportStudio(undefined, 'Exporting', {
                withMusic: msg.music !== false,
                settings: { ...DEFAULT_EXPORT, resolution: res },
                // One event per percent: the encoder reports every frame.
                onProgress: (f) => {
                  const pct = Math.floor(f * 100)
                  if (pct === lastPct) return
                  lastPct = pct
                  emitEmbedEvent('presentation-progress', { stage: 'export', progress: f })
                },
              })
              const bytes = await blob.arrayBuffer()
              if (reqId) emitEmbedEvent('result', { requestId: reqId, ok: true, data: { bytes, mimeType: blob.type, sizeBytes: bytes.byteLength } }, [bytes])
            } catch (err) {
              if (reqId) emitEmbedEvent('result', { requestId: reqId, ok: false, error: err instanceof Error ? err.message : String(err) })
            }
          })()
          break
        }
        case 'ifcviewer:close-presentation':
          void respond(() => { useClipStudioStore.getState().closeStudio(); return null })
          break
        // ── Cover Studio (SDK 1.13) ────────────────────────────────────────
        case 'ifcviewer:get-cover-options':
          void respond(async () => {
            const [{ RECIPE_IDS }, { COVER_TEMPLATE_IDS }, { COVER_FORMATS }, { COVER_PALETTES }] = await Promise.all([
              import('./lib/cover/recipes'), import('./lib/cover/templates'),
              import('./lib/cover/formats'), import('./lib/cover/palettes'),
            ])
            return {
              recipes: [...RECIPE_IDS],
              templates: [...COVER_TEMPLATE_IDS],
              formats: Object.values(COVER_FORMATS).map((f) => ({ id: f.id, width: f.width, height: f.height, ratio: f.ratio })),
              palettes: [...COVER_PALETTES.map((p) => p.id), 'image', 'image-dark'],
            }
          })
          break
        case 'ifcviewer:create-cover': {
          void respond(async () => {
            if (!useSceneStore.getState().models.length) throw new Error('Load a model first')
            const text = msg.text && typeof msg.text === 'object' ? Object.fromEntries(
              Object.entries(msg.text as Record<string, unknown>).filter(([, v]) => typeof v === 'string'),
            ) as Record<string, string> : undefined
            return coverCommand({
              action: 'apply',
              recipe: typeof msg.recipe === 'string' ? msg.recipe : undefined,
              template: typeof msg.template === 'string' ? msg.template : undefined,
              format: typeof msg.format === 'string' ? msg.format : undefined,
              palette: typeof msg.palette === 'string' ? msg.palette : undefined,
              text,
            })
          })
          break
        }
        case 'ifcviewer:compare': {
          // Two deliveries by URL → the comparison workspace, already run. A
          // head file that is loaded in the scene is mapped to it, so the
          // changes can be framed in 3D.
          void respond(async () => {
            const urls = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).filter((u): u is string => typeof u === 'string' && !!u)
            const base = urls(msg.base), head = urls(msg.head)
            if (!base.length || !head.length) throw new Error('compare needs base and head URLs')
            const bad = [...base, ...head].find((u) => !isLoadableUrl(u))
            if (bad) throw new Error(`Rejected URL: ${bad}`)
            const [{ snapshotMany }, { diffSnapshotSets }, { useCompareStore }] = await Promise.all([
              import('./lib/compare/snapshot-runner'),
              import('./lib/compare/model-diff'),
              import('./stores/compareStore'),
            ])
            const fileName = (u: string): string => decodeURIComponent(u.split(/[?#]/)[0].split('/').pop() || 'model.ifc')
            const side = async (list: string[]) => snapshotMany(
              await Promise.all(list.map(async (u) => {
                const res = await fetch(new URL(u, window.location.href).href)
                if (!res.ok) throw new Error(`HTTP ${res.status} for ${u}`)
                return { fileName: fileName(u), buffer: await res.arrayBuffer(), geometry: true }
              })),
              (name, pct) => useCompareStore.getState().setProgress(name, pct),
            )
            useCompareStore.getState().setBusy(true)
            try {
              const b = await side(base)
              const h = await side(head)
              const scene = useSceneStore.getState().models
              const modelIds: Record<string, string> = {}
              for (const snap of h) {
                const m = scene.find((x) => x.fileName === snap.fileName)
                if (m) modelIds[snap.fileName] = m.id
              }
              const label = (v: unknown, fallback: string) => (typeof v === 'string' && v ? v : fallback)
              const baseLabel = label(msg.baseLabel, b.map((x) => x.fileName).join(', '))
              const headLabel = label(msg.headLabel, h.map((x) => x.fileName).join(', '))
              const s = useCompareStore.getState()
              s.setSide('base', { label: baseLabel, snapshots: b, modelIds: {}, source: 'files' })
              s.setSide('head', { label: headLabel, snapshots: h, modelIds, source: 'files' })
              const diff = diffSnapshotSets(b, h, { base: baseLabel, head: headLabel })
              useCompareStore.getState().setDiff(diff)
              setShowCompareModal(true)
              return { changes: diff.elements.length }
            } finally {
              useCompareStore.getState().setBusy(false)
            }
          })
          break
        }
        case 'ifcviewer:get-cover':
          void respond(() => {
            if (!useCoverStudioStore.getState().open) return null
            return coverCommand({ action: 'state' })
          })
          break
        case 'ifcviewer:export-cover': {
          const reqId = requestId
          void (async () => {
            try {
              if (!useCoverStudioStore.getState().open) throw new Error('No cover open — call createCover() first')
              const type = ['png', 'jpeg', 'pdf', 'pptx', 'zip'].includes(msg.fileType as string) ? msg.fileType as 'png' : 'png'
              const r = await coverCommand({ action: 'export', type, slide: typeof msg.slide === 'number' ? msg.slide : undefined }) as { blob: Blob; slides: number }
              const bytes = await r.blob.arrayBuffer()
              if (reqId) emitEmbedEvent('result', { requestId: reqId, ok: true, data: { bytes, mimeType: r.blob.type, sizeBytes: bytes.byteLength, slides: r.slides } }, [bytes])
            } catch (err) {
              if (reqId) emitEmbedEvent('result', { requestId: reqId, ok: false, error: err instanceof Error ? err.message : String(err) })
            }
          })()
          break
        }
        case 'ifcviewer:close-cover':
          void respond(() => { useCoverStudioStore.getState().setOpen(false); return null })
          break
        // ── Scene groups (SDK 1.13) ────────────────────────────────────────
        // Same store and the same inferred grouping the Scene panel shows; a
        // group made by a host is a group the visitor can see and rename.
        case 'ifcviewer:get-groups':
          void respond(() => groupsOut(modelGroupsRef.current))
          break
        case 'ifcviewer:create-group': {
          void respond(() => {
            const name = typeof msg.name === 'string' ? msg.name.trim() : ''
            if (!name) throw new Error('A group needs a name')
            const ids = Array.isArray(msg.modelIds) ? msg.modelIds.filter((x): x is string => typeof x === 'string') : []
            const models = useSceneStore.getState().models
            const keys = ids.map((id) => {
              const m = models.find((x) => x.id === id)
              if (!m) throw new Error(`No model "${id}"`)
              return modelFileKey(m)
            })
            const id = useSceneGroupStore.getState().createGroup(name, keys)
            return { id }
          })
          break
        }
        case 'ifcviewer:rename-group': {
          void respond(() => {
            const g = findUserGroup(msg.groupId)
            const name = typeof msg.name === 'string' ? msg.name.trim() : ''
            if (!name) throw new Error('A group needs a name')
            useSceneGroupStore.getState().renameGroup(g.id, name)
            return null
          })
          break
        }
        case 'ifcviewer:delete-group':
          void respond(() => { useSceneGroupStore.getState().deleteGroup(findUserGroup(msg.groupId).id); return null })
          break
        case 'ifcviewer:assign-group': {
          void respond(() => {
            const id = typeof msg.itemId === 'string' ? msg.itemId : ''
            const to = msg.groupId === null ? null : msg.groupId === 'loose' ? LOOSE : findUserGroup(msg.groupId).id
            const model = useSceneStore.getState().models.find((m) => m.id === id)
            if (model) { useSceneGroupStore.getState().assignModel(modelFileKey(model), to); return null }
            const cloud = usePointCloudStore.getState().clouds.find((c) => c.id === id)
            if (cloud) { useSceneGroupStore.getState().assignCloud(cloud.fileKey, to); return null }
            throw new Error(`No model or point cloud "${id}"`)
          })
          break
        }
        case 'ifcviewer:group-visible':
        case 'ifcviewer:isolate-group': {
          void respond(() => {
            const groups = modelGroupsRef.current.groups
            const isolate = msg.type === 'ifcviewer:isolate-group'
            const target = msg.groupId === null && isolate ? null : groups.find((g) => g.id === msg.groupId)
            if (target === undefined) throw new Error(`No group "${String(msg.groupId)}" — see getGroups()`)
            const scene = useSceneStore.getState()
            const api = viewerApiRef.current
            for (const m of scene.models) {
              const inGroup = !!target && target.memberIds.includes(m.id)
              const visible = isolate ? (target === null || inGroup) : (inGroup ? msg.visible !== false : m.visible)
              if (visible !== m.visible) {
                scene.setModelVisible(m.id, visible)
                api?.setModelVisible(m.id, visible)
              }
            }
            const f = filtersRef.current
            api?.applyFilters(f.hidden, f.isolated, f.hiddenElements, f.isolatedElement, f.isolatedElementModel)
            return null
          })
          break
        }
        case 'ifcviewer:frame-group': {
          void respond(() => {
            const g = modelGroupsRef.current.groups.find((x) => x.id === msg.groupId)
            if (!g) throw new Error(`No group "${String(msg.groupId)}" — see getGroups()`)
            const ok = viewerApiRef.current?.frameItems([...g.memberIds, ...g.cloudIds])
            if (!ok) throw new Error('That group has nothing to frame')
            return null
          })
          break
        }
        case 'ifcviewer:place-model': {
          // Where somebody said that a model of the project goes, in metres of the project. The file is not touched.
          void respond(async () => {
            const { readPlacing } = await import('./lib/place-model'), p = readPlacing(msg.placing), modelId = typeof msg.modelId === 'string' ? msg.modelId : ''
            if (!p || !modelId) throw new Error('Nothing to place')
            await placeModelRef.current(modelId, p)
            return null
          })
          break
        }
        case 'ifcviewer:remove-model': {
          const modelId = typeof msg.modelId === 'string' ? msg.modelId : null
          if (modelId) void handleRemoveModel(modelId)
          break
        }
        case 'ifcviewer:hide-elements':
        case 'ifcviewer:show-elements': {
          const raw = Array.isArray(msg.expressIds) ? msg.expressIds : []
          const ids = raw.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          const modelId = typeof msg.modelId === 'string' ? msg.modelId : useSceneStore.getState().activeModelId
          if (ids.length && modelId) {
            const targets = ids.map((expressId) => ({ expressId, modelId }))
            const expanded = elementsBehind(targets, currentSelectionSources()).get(modelId) ?? []
            useUIStore.getState().setElementsVisible(expanded, msg.type === 'ifcviewer:show-elements', modelId)
          }
          break
        }
        case 'ifcviewer:camera': {
          const p = msg.position as { x: number; y: number; z: number } | undefined
          const d = msg.direction as { x: number; y: number; z: number } | undefined
          if (p && d && typeof p === 'object' && typeof d === 'object') {
            viewerApiRef.current?.setCameraViewpoint(p, d)
          }
          break
        }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadModelsFromUrls, loadModelFromBytes, handleRemoveModel, handleRestoreVisibility])

  // (model-progress is relayed per job from the loading hooks — onProgress.)

  // ── Apply select / isolate deep-link actions once the first model is loaded ─
  useEffect(() => {
    if (urlActionsAppliedRef.current) return
    if (loadingState !== 'loaded' || sceneModels.length === 0) return
    urlActionsAppliedRef.current = true
    if (urlParams.select == null && !urlParams.isolate) return
    // Defer a tick so the freshly-loaded model is fully wired into the viewer.
    // A link that says how to look (`?view=`, `?camera=`, an embed's own framing)
    // keeps that shot: framing the element too would leave it to whichever ends last.
    const ownShot = !!urlParams.view || (!!urlParams.camera && !urlParams.map) || autoFrame
    const timer = setTimeout(() => {
      if (urlParams.isolate) {
        handleSetIsolatedCategory(urlParams.isolate)
        if (!ownShot) viewerRef.current?.frameCategory(urlParams.isolate)
      }
      if (urlParams.select != null) {
        viewerApiRef.current?.selectElement(urlParams.select)
        if (!ownShot) viewerApiRef.current?.focusElement(urlParams.select)
      }
    }, 350)
    return () => clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingState, sceneModels.length])

  // ── Apply the map / scan deep links once the first model is loaded ─────────
  //
  // The map goes through the same `sdk:site` command the SDK uses (the
  // georeference ladder lives in its panel); the scans are URL jobs in the
  // loading queue, like the SDK's addPointCloudFromUrl.
  //
  // They wait for the link's model: the map has nothing to place without one,
  // and a scan has to be aligned against it. A link with scans and no model has
  // nothing to wait for (the effect after this one).
  const loadUrlScans = (): void => {
    if (urlScansAppliedRef.current || urlParams.scanUrls.length === 0) return
    urlScansAppliedRef.current = true
    // The scans are one batch of URL jobs: downloaded in the network lane with
    // real progress, decoded in the decode lane (the resident-point budget
    // decides who waits), aligned against the model once it is in. A failure
    // is toasted by the loading hooks, like any other scan's.
    if (canLoadKind('pointcloud')) {
      // The same URL twice in the link, or a scan the page already holds,
      // is loaded once.
      void loadPointCloudsOnce(urlParams.scanUrls.map((url) => ({
        source: { type: 'url', url, fileName: deriveScanFileName(url) },
      })), { origin: 'url' })
    } else {
      toast(tToasts('model.scanLoadFailed', { message: 'Point clouds are not available in this build' }), 'error')
    }
  }
  // `/?together=<id>`: read from this browser, once the hooks of the loader are there.
  const togetherRef = useRef(false)
  /** The project it was opened from: that is where one goes back to, and not the front page. */
  const [cameFrom, setCameFrom] = useState<{ name: string; href: string } | null>(null)
  useEffect(() => {
    const at = togetherRef.current ? null : togetherIn(window.location.search)
    if (!at) return
    togetherRef.current = true
    void import('./lib/workspace/open-together').then((m) => { setCameFrom(m.homeOf(at.projectId)); return m.openTogether(at.projectId, at.only, at.set) }).catch(() => 'none' as const).then(async (r) => {
      if (r === 'none') { const { goneText } = await import('./components/workspace/sections/site/gone'); toast(goneText(i18n.language), 'error') }
    })
  }, [])
  useEffect(() => {
    if (route === 'viewer' && scanLinkStandsAlone(urlParams, !!fragParam(window.location.search))) loadUrlScans()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])
  useEffect(() => {
    if (urlSceneAppliedRef.current) return
    if (loadingState !== 'loaded' || sceneModels.length === 0) return
    if (!urlParams.map && urlParams.scanUrls.length === 0) return
    urlSceneAppliedRef.current = true

    let cancelled = false

    // Two independent chains, NOT one sequence. Turning on OSM surroundings
    // awaits an Overpass query that routinely takes half a minute; running the
    // scan behind it meant a link with both looked like the scan had silently
    // failed for as long as the map took.
    if (urlParams.map) {
      const wanted = urlParams.map
      const bring = (): void => void (async () => {
        // The last file to attach is the active one, and the map stands on the active one. The first is the one
        // no other step moves, so a scene's own cameras land in the same place every time.
        const first = urlParams.anchor === 'first' ? useSceneStore.getState().models[0]?.id : undefined
        if (first) handleSetActiveModel(first)
        const cam = urlParams.camera
        const linked = cam ? holdLinkedCamera({
          apply: () => { if (!cancelled) viewerApiRef.current?.setCameraLookAt(vec3(cam.position), vec3(cam.target), false) },
          mapIsOn: () => useGeoStore.getState().mapMode === 'on',
          onMapChange: (cb) => useGeoStore.subscribe(cb),
          input: window,
        }) : null
        try {
          await dispatchPanelCommand('sdk:site', {
            enabled:   wanted.enabled,
            terrain:   wanted.terrain,
            buildings: wanted.buildings,
            detail:    wanted.detail,
            look:      wanted.look,
            lookTo:    wanted.lookTo,
            subsurface: wanted.subsurface,
            basemap:   wanted.basemap,
          }, {
            // Two different failures wearing one message cost a debugging
            // session: the build flag being off, and the panel simply not
            // having mounted yet on a cold load. Only the flag can be checked,
            // so say which one this is.
            unavailable: isGisEnabled()
              ? 'Map mode did not come up in time'
              : 'Map mode is not available in this build',
            timeoutMs: 120_000,
            subscriberTimeoutMs: 60_000,
            // An open map, one on its way, or a consent sheet still being read
            // is not a map that failed: a slow computer needs minutes for a city.
            working: () => { const g = useGeoStore.getState(); return g.mapMode === 'on' || g.mapMode === 'starting' || !g.consentGiven },
          })
          linked?.settled()
        } catch (err: unknown) {
          linked?.stop()
          const message = err instanceof Error ? err.message : String(err)
          if (message === MAP_CONSENT_DECLINED) {
            if (!cancelled) toast(tToasts('model.mapDeclined'), 'info')
            return
          }
          console.error('[App] ?map= deep link failed:', message)
          if (!cancelled) toast(tToasts('model.mapFailed', { message }), 'error')
        }
      })()
      // After a page that died the model comes back alone, and the map is offered.
      if (wanted.enabled === false) bring(); else showOrOffer(bring)
    }

    loadUrlScans()

    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingState, sceneModels.length])

  // The capture toolbar normally hands Clip Studio the viewer. When App mounts
  // the studio itself (no toolbar: kiosk, client) it has to do the same, or
  // every shot fails with "open a model".
  const studioViewerOwner = useRef({})
  // The compact toolbar (`embed`) carries no capture menu, so it owns nothing.
  const toolbarIsFull = effectiveChrome.showToolbar && effectiveChrome.toolbarVariant === 'full'
  // ── Search box (Ctrl/Cmd+K, components/search) ────────────────────────────
  // The whole app only: an embed shows what its host chose to show.
  const searchAllowed = route === 'viewer' && toolbarIsFull && !clientMode && tourMode !== 'playing'
  searchAllowedRef.current = searchAllowed
  const searchOpen = useSearchStore((s) => s.open)
  // `?find=`: the box opens with the text typed, once there is a model to ask
  // about. It waits for the person: a link must not hide, fix or move anything.
  const findRef = useRef(new URLSearchParams(window.location.search).get('find'))
  useEffect(() => {
    if (!findRef.current || !searchAllowed || !sceneModels.length) return
    useSearchStore.getState().setOpen(true, findRef.current)
    findRef.current = null
  }, [searchAllowed, sceneModels.length])
  const runSearchAction = useSearchActions({
    selected,
    openUpload: openUploadModal,
    openDemos: openDemoGallery,
    openAddData: () => openAddData('search'),
    openExport: () => setShowExportModal(true),
    openEmbed: () => setShowEmbedModal(true),
    openShareScene: () => setShowSceneModal(true),
    openIds: () => setShowIdsModal(true),
    openCompare: () => openCompareRef.current(),
    openHelp: () => setShowHelp(true),
    openSketch: () => { window.open('/sketch/', '_blank', 'noopener') },
    validate: () => { if (validation.canRun || validation.needsIfc) void validation.runAll(undefined, true) },
    resetCamera: () => viewerRef.current?.resetCamera(),
    cameraPreset: (p) => { viewerApiRef.current?.setCameraPreset(p) },
    showAll: () => { handleRestoreVisibility(); setHidden(new Set(DEFAULT_HIDDEN_TYPES)) },
    unhideClasses: (classes) => setHidden((h) => (classes.some((c) => h.has(c)) ? new Set([...h].filter((c) => !classes.includes(c))) : h)),
    isolate: handleIsolateFindingElements,
    goToElement: (expressId, modelId) => handleJumpToElement(expressId, modelId),
    openIfcUrl: (url) => { void loadUrls([{ url, fileName: decodeURIComponent(new URL(url).pathname.split('/').pop() || 'model.ifc') }], { origin: 'url' }) },
    site: (cmd) => dispatchPanelCommand('sdk:site', cmd, { unavailable: 'Map unavailable' }),
    solar: (cmd) => dispatchPanelCommand('sdk:solar', cmd, { unavailable: 'Sun study unavailable' }),
  })
  const studioStandalone = clipStudioOpen && !toolbarIsFull && tourMode !== 'playing'
  useEffect(() => {
    if (!studioStandalone) return
    const owner = studioViewerOwner.current
    linkViewer(owner, viewerApiRef.current)
    return () => linkViewer(owner, null)
  }, [studioStandalone])

  // ── SDK tours: autoplay and relayed progress (SDK 1.12) ───────────────────
  // Autoplay here rather than in the TourPlayer: the player's own toggle is
  // local UI state, and a host that asked for a self-running tour on a blog
  // should not depend on it. Ends the tour after the last step.
  const [sdkTourAutoplay, setSdkTourAutoplay] = useState<number | null>(null)
  const tourStepIndex = usePresentationStore((s) => s.stepIndex)
  useEffect(() => {
    if (sdkTourAutoplay === null || tourMode !== 'playing') return
    const id = window.setTimeout(() => {
      const st = usePresentationStore.getState()
      const total = st.tour?.steps.length ?? 0
      if (st.stepIndex >= total - 1) { st.exitPlayback(); setSdkTourAutoplay(null) }
      else st.setStepIndex(st.stepIndex + 1)
    }, sdkTourAutoplay)
    return () => window.clearTimeout(id)
  }, [sdkTourAutoplay, tourMode, tourStepIndex])
  useEffect(() => { if (tourMode !== 'playing') setSdkTourAutoplay(null) }, [tourMode])

  useEffect(() => {
    if (!isEmbedded()) return
    let prev = usePresentationStore.getState()
    const offTour = usePresentationStore.subscribe((s) => {
      const was = prev
      prev = s
      const caption = (st: typeof s) => st.tour?.steps[st.stepIndex]?.caption ?? null
      const total = s.tour?.steps.length ?? 0
      if (s.mode === 'playing' && was.mode !== 'playing') {
        emitEmbedEvent('tour-started', { title: s.tour?.title ?? '', total, template: s.templateId })
        emitEmbedEvent('tour-step', { index: s.stepIndex, total, caption: caption(s) })
      } else if (s.mode === 'playing' && (s.stepIndex !== was.stepIndex || s.tour !== was.tour)) {
        emitEmbedEvent('tour-step', { index: s.stepIndex, total, caption: caption(s) })
      } else if (s.mode !== 'playing' && was.mode === 'playing') {
        emitEmbedEvent('tour-ended', { completed: was.stepIndex >= (was.tour?.steps.length ?? 0) - 1 })
      }
    })
    let lastJob: string | null = null
    const offStudio = useClipStudioStore.subscribe((s) => {
      const key = s.job ? `${s.job.label}:${Math.round((s.job.progress ?? 0) * 100)}` : null
      if (key === lastJob) return
      lastJob = key
      if (s.job) emitEmbedEvent('presentation-progress', { stage: 'generate', label: s.job.label, progress: s.job.progress })
    })
    return () => { offTour(); offStudio() }
  }, [])

  // ── Relay walk mode and measurements to an embedding parent (SDK 1.11) ─────
  // Both change from inside the viewer (a key, a click), so a host that drew
  // its own "walking" badge or a table of measurements would otherwise have to
  // poll. Bound once a model is in: the viewer's systems exist from then on.
  useEffect(() => {
    if (!isEmbedded() || !hasSceneModels) return
    const api = viewerApiRef.current
    if (!api) return
    let lastWalk = api.getWalkState().active
    const offWalk = api.onWalkStateChange((s) => {
      if (s.active === lastWalk) return   // speed / pointer-lock chatter
      lastWalk = s.active
      emitEmbedEvent('walk-changed', walkStateOut(s))
    })
    const measure = api.getMeasure()
    // The snapshot is rebuilt on every change (tool, draft point), so compare
    // what a host sees rather than the array.
    const keyOf = (): string => measure.getSnapshot().items
      .map((m) => `${m.id}:${m.name ?? ''}:${m.kind === 'point' ? m.coords.x : m.value}`).join('|')
    let lastKey = keyOf()
    const offMeasure = measure.subscribe(() => {
      const key = keyOf()
      if (key === lastKey) return
      lastKey = key
      emitEmbedEvent('measurements-changed', measurementsOut(api))
    })
    return () => { offWalk(); offMeasure() }
  }, [hasSceneModels])

  // Data-layer picks and alerts (SDK 1.17). Alerts of layers and of the twin
  // are both written to the alert log, so one subscription hears them all;
  // only entries written from now on are relayed. The payload builders (and
  // the layer code under them) load on the first event, not with every embed.
  useEffect(() => {
    if (!isEmbedded()) return
    let cancelled = false
    let offLog: (() => void) | null = null
    const hostApi = () => import('./lib/host-data-api')
    void import('./lib/layers/alert-log').then((log) => {
      if (cancelled) return
      const seen = new WeakSet(log.getAlertLog())
      offLog = log.onAlertLog(() => {
        const fresh = log.getAlertLog().filter((e) => !seen.has(e))
        if (fresh.length === 0) return
        for (const e of fresh) seen.add(e)
        void hostApi().then((api) => { for (const e of fresh) emitEmbedEvent('alert', { ...api.alertEvent(e) }) })
      })
    })
    const offPick = useVectorLayerStore.subscribe((st, prev) => {
      const sel = st.selected
      if (!sel || sel === prev.selected) return
      void hostApi().then((api) => {
        const pick = api.pickedFeature(sel)
        if (pick) emitEmbedEvent('layer-feature-picked', { ...pick })
      })
    })
    return () => { cancelled = true; offLog?.(); offPick() }
  }, [])

  // ── Relay element selection to an embedding parent (CDE integration) ───────
  // With its GlobalId (v1.18), so a host can map a pick to its own records.
  // Looked up before sending: a worker round trip, milliseconds. A pick that
  // a newer one replaced before the lookup returned is not sent at all —
  // hosts read the last event as the current selection.
  const selectionSeqRef = useRef(0)
  useEffect(() => {
    if (!selected) return
    const seq = ++selectionSeqRef.current
    const expressId = Number(selected.id)
    const modelId = selected.modelId ?? null
    const send = (globalId: string | null): void => {
      if (seq !== selectionSeqRef.current) return
      emitEmbedEvent('element-selected', {
        expressId,
        modelId,
        ifcType:  selected.type,
        name:     selected.name,
        globalId,
      })
    }
    const api = viewerApiRef.current
    if (!api || !isEmbedded()) { send(null); return }
    void api.getGlobalIds([expressId], modelId ?? undefined).then(([g]) => send(g ?? null), () => send(null))
  }, [selected])

  // ── Legend data — merged across all loaded models ────────────────────────
  // Single model: active model's categories (elementIds intact for drill-down).
  // Multi-model: deduplicate by IFC type, sum counts; per-model breakdown in
  // CategoryRow uses sceneModels directly so elementIds are not needed here.
  const legendCategories = useMemo((): Category[] => {
    if (sceneModels.length <= 1) {
      return (
        sceneModels.find((m) => m.id === activeModelId)?.categories ??
        modelInfo?.categories ?? []
      )
    }
    const map = new Map<string, Category>()
    for (const m of sceneModels) {
      for (const cat of m.categories) {
        const ex = map.get(cat.id)
        if (!ex) {
          map.set(cat.id, { ...cat, elementIds: [] })
        } else {
          ex.count += cat.count
        }
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count)
  }, [sceneModels, activeModelId, modelInfo])

  const legendElementCount = useMemo(
    () =>
      sceneModels.length > 0
        ? sceneModels.reduce((sum, m) => sum + m.elementCount, 0)
        : (modelInfo?.elementCount ?? 0),
    [sceneModels, modelInfo],
  )

  // ── Render ────────────────────────────────────────────────────────────────

  // The selection column, placed by the layout: the floating panel / phone
  // drawer, or docked in the dual-screen pane. Only one placement renders.
  const renderSidebar = (docked: boolean): React.ReactNode => (
    <Sidebar
      categories={legendCategories}
      elementCount={legendElementCount}
      sceneModels={sceneModels}
      selected={selected}
      hidden={hidden}
      onToggleHidden={handleToggleHidden}
      isolated={isolated}
      onSetIsolated={handleSetIsolatedCategory}
      onIsolateSelection={isolateSelection}
      selectionIsolated={findingIsolated}
      onFrame={(id) => viewerRef.current?.frameCategory(id)}
      onSelectElement={(id, modelId) => viewerApiRef.current?.selectElement(id, modelId)}
      onFrameElement={handleFrameElement}
      onRevealInTree={effectiveChrome.showTree ? handleRevealInTree : undefined}
      viewerApiRef={viewerApiRef}
      mobileOpen={docked ? false : mobileSidebarOpen}
      onMobileClose={() => setMobileSidebarOpen(false)}
      docked={docked}
    />
  )

  return (
    <>
      <AnimatePresence>
        {/* ── Shared report view (URL hash route) ── */}
        {route === 'report' && sharedReport && (
          <motion.div
            key="report"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <SharedReportView
              payload={sharedReport}
              onOpenViewer={() => {
                // Strip the report hash and navigate to landing
                history.replaceState(null, '', window.location.pathname + window.location.search)
                setSharedReport(null)
                setRoute('landing')
              }}
            />
          </motion.div>
        )}

        {route === 'unsubscribe' && (
          <motion.div key="unsubscribe" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} data-route-scroller className="absolute inset-0 overflow-y-auto">
            <React.Suspense fallback={null}><LazyUnsubscribePage /></React.Suspense>
          </motion.div>
        )}
        {route === 'billingReturn' && (
          <motion.div key="billingReturn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} data-route-scroller className="absolute inset-0 overflow-y-auto">
            <React.Suspense fallback={null}>
              <LazyBillingReturnPage onNavigateHome={handleNavigateToLanding} onOpenViewer={handleNavigateToLanding} onNavigate={handleSpaNavigate} />
            </React.Suspense>
          </motion.div>
        )}
        {route === 'deliver' && (
          <motion.div key="deliver" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} data-route-scroller className="absolute inset-0 overflow-y-auto">
            <React.Suspense fallback={null}><LazySupplierUploadPage /></React.Suspense>
          </motion.div>
        )}
        {route === 'clientPage' && (
          <div key="clientPage" data-route-scroller className="absolute inset-0 overflow-y-auto"><React.Suspense fallback={null}><LazyClientPage /></React.Suspense></div>
        )}
        {route === 'verify' && (
          <motion.div
            key="verify"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <VerifyCertificateView hash={verifyHash} onNavigateToLanding={handleNavigateToLanding} />
          </motion.div>
        )}

        {route === 'welcome' && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <WelcomeView onIntent={handleWelcomeIntent} onOpenDashboard={isAccountEnabled() ? () => handleSpaNavigate('/dashboard') : undefined} theme={landingTheme} />
          </motion.div>
        )}

        {route === 'ebook' && (
          <motion.div
            key="ebook"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyEbookView onNavigateToLanding={handleNavigateToLanding} book={ebookByRoute(ebookRoute)} />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'twin' && (
          <motion.div
            key="twin"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0"
          >
            <React.Suspense fallback={null}>
              <LazyTwinBuilderView />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'sketch' && (
          <div className="absolute inset-0">
            <React.Suspense fallback={null}>
              <LazySketchStudio />
            </React.Suspense>
          </div>
        )}

        {route === 'delivery' && (
          <motion.div
            key="delivery"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyDeliveryControlView />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'msp' && (
          <motion.div
            key="msp"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyMspGlobalView />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'connect' && (
          <div data-route-scroller className="absolute inset-0 overflow-y-auto">
            <React.Suspense fallback={null}><LazyConnectPage theme={landingTheme} /></React.Suspense>
          </div>
        )}

        {(route === 'signin' || route === 'signup' || route === 'account') && (
          <motion.div
            key="auth-page"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyAuthPage
                kind={route}
                theme={landingTheme}
                onNavigateHome={handleNavigateToLanding}
                onDone={handleSignedIn}
              />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <DashboardView
              onNavigateHome={handleNavigateToLanding}
              onOpenViewer={handleNavigateToLanding}
              onNavigate={handleSpaNavigate}
              isAdmin={isSupremeAdmin}
              theme={landingTheme}
            />
          </motion.div>
        )}

        {route === 'admin' && (
          <motion.div
            key="admin"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <AdminView
              onBack={() => handleSpaNavigate('/dashboard')}
              authorized={isSupremeAdmin}
              theme={landingTheme}
            />
          </motion.div>
        )}

        {route === 'call' && (
          <motion.div
            key="call"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyCallBookingView
                onBack={handleNavigateToLanding}
                onSignIn={() => { window.location.href = '/sign-in?redirect_url=' + encodeURIComponent(window.location.pathname + window.location.search) }}
                theme={landingTheme}
              />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'feedbackAdmin' && (
          <motion.div
            key="feedback-admin"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyFeedbackAdminView onBack={() => handleSpaNavigate('/dashboard')} onSignIn={() => handleSpaNavigate('/sign-in')} theme={landingTheme} />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'landing' && (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <Landing
              onLaunch={handleLaunch}
              onOpenUpload={handleOpenUpload}
              onOpenDemoGallery={handleOpenDemoGallery}
              onNavigateToBlog={handleNavigateToBlog}
              onNavigateToPrivacy={handleNavigateToPrivacy}
              onNavigateToTerms={handleNavigateToTerms}
              landingTheme={landingTheme}
              onToggleLandingTheme={handleToggleLandingTheme}
            />
            <DropOverlay opens enabled={!showUpload && !showDemoGallery} />
          </motion.div>
        )}

        {route === 'blog' && (
          <motion.div
            key="blog"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyBlog
                slug={blogSlug}
                lang={blogLang}
                onNavigateToPost={handleNavigateToBlogPost}
                onNavigateToBlog={handleNavigateFromBlogToList}
                onNavigateToLanding={handleNavigateToLanding}
                landingTheme={landingTheme}
                onToggleLandingTheme={handleToggleLandingTheme}
              />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'workspace' && (
          <motion.div
            key="workspace"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={<WorkspaceShell />}>
              <LazyWorkspaceDoor onNavigateHome={handleNavigateToLanding}><LazyWorkspacePreview onNavigateHome={handleNavigateToLanding} /></LazyWorkspaceDoor>
            </React.Suspense>
          </motion.div>
        )}

        {route === 'plans' && (
          <motion.div
            key="plans"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <React.Suspense fallback={null}>
              <LazyPlansSite onNavigateHome={handleNavigateToLanding} />
            </React.Suspense>
          </motion.div>
        )}

        {route === 'privacy' && (
          <motion.div
            key="privacy"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <PrivacyPolicy onNavigateToLanding={handleNavigateToLanding} />
          </motion.div>
        )}

        {route === 'terms' && (
          <motion.div
            key="terms"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            data-route-scroller className="absolute inset-0 overflow-y-auto"
          >
            <TermsOfUse onNavigateToLanding={handleNavigateToLanding} />
          </motion.div>
        )}

        {route === 'viewer' && (
          <motion.div
            key="viewer"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-[var(--bg)] flex flex-col"
            // Split: the viewer and its toolbar keep to their own segment, so
            // nothing interactive lands on the hinge. Same element either way —
            // only its box changes, so the renderer resizes rather than restarts.
            style={dualLayout ? {
              left: dualLayout.viewer.x, top: dualLayout.viewer.y,
              width: dualLayout.viewer.width, height: dualLayout.viewer.height,
              right: 'auto', bottom: 'auto',
              // Above the pane, because the results drawer lives in this
              // stacking context and is placed over the pane (index.css).
              zIndex: 22,
            } : drawingsOpen ? (drawingsStacked
              ? { bottom: '55dvh' }
              : { right: drawingsWidth }) : undefined}
          >
            {drawingsDockStyle && (
          <React.Suspense fallback={null}>
            <DrawingDock
              viewerApiRef={viewerApiRef}
              style={drawingsDockStyle}
              onResize={drawingsStacked || dualLayout ? undefined : (px) => setDrawingsWidth(Math.max(320, Math.min(window.innerWidth - 320, px)))}
            />
          </React.Suspense>
            )}
            {/* W7: "Shared by <company>" when the link carries ?by= */}
            <SharedByBar />
            {effectiveChrome.showToolbar && (
              // Phones: the toolbar floats over the scene (capsules, see
              // Toolbar) instead of taking a 44px band; the scene gets the
              // whole screen. Overlays anchored to the top of the viewport
              // clear it with --mobile-top-ui (index.css).
              <div className={effectiveChrome.toolbarVariant === 'full'
                ? 'flex-none z-20 max-md:absolute max-md:inset-x-0 max-md:top-0 max-md:z-[25] max-md:pointer-events-none'
                // The compact bar is a plain band at every width: no capsules.
                : 'flex-none z-20'}>
                {/* Show the active model's name; fall back to last-loaded when only one model exists */}
                {(() => {
                  const activeEntry = sceneModels.find((m) => m.id === activeModelId)
                  const displayName  = activeEntry?.fileName  ?? modelInfo?.fileName   ?? null
                  const displayCount = activeEntry?.elementCount ?? modelInfo?.elementCount ?? 0
                  return (
                    <Toolbar
                      compact={!!dualLayout}
                      canSuggest={feedbackSurfaceOk}
                      hasTree={effectiveChrome.showTree}
                      named={!!urlParams.expect && sceneModels.length < 2}
                      fileName={displayName}
                      elementCount={displayCount}
                      // Models already in the scene stay usable while others load;
                      // the loading indicator in the toolbar carries that activity.
                      loadingState={sceneModels.length > 0 ? 'loaded' : loadingState}
                      canIsolate={!!selected}
                      viewerApiRef={viewerApiRef}
                      onReset={() => viewerRef.current?.resetCamera()}
                      onIsolate={handleIsolate}
                      onUpload={openUploadModal}
                      onOpenDemoGallery={openDemoGallery}
                      onOpenAddData={openAddData}
                      onOpenSceneFile={(file) => void openSceneFromFile(file, 'menu')}
                      onOpenExportModal={() => setShowExportModal(true)}
                      onOpenEmbed={() => setShowEmbedModal(true)}
                      onOpenScene={() => setShowSceneModal(true)}
                      onOpenIds={() => setShowIdsModal(true)}
                      onOpenCompare={() => openCompareRef.current()}
                      onOpenHelp={() => setShowHelp(true)}
                      onOpenSearch={() => useSearchStore.getState().setOpen(true)}
                      variant={effectiveChrome.toolbarVariant}
                      tools={effectiveChrome.toolbarTools}
                    />
                  )
                })()}
              </div>
            )}

            <PanelGroup
              orientation="horizontal"
              className="flex flex-1 overflow-hidden"
              style={{ height: '100%' }}
            >

              {/* Tree panel: only mounted on desktop — react-resizable-panels
                  allocates the Panel's flex share even when content is hidden,
                  so mounting it on mobile would shrink the canvas by 22%. */}
              {/* Collapsed tree: the strip stays on its own edge, and is the
                  control that brings it back. Before this the tree simply
                  vanished and the only way back was a menu two clicks away. */}
              {!treeVisible && sceneModels.length > 0 && isDesktop && !dualLayout && effectiveChrome.showTree && (
                <ColumnStrip
                  edge="left"
                  label={tTree('spatialTree')}
                  onExpand={() => setTreeVisible(true)}
                />
              )}

              {treeVisible && sceneModels.length > 0 && isDesktop && !dualLayout && effectiveChrome.showTree && (
                <>
                  <Panel
                    id="tree"
                    defaultSize="22%"
                    minSize="13%"
                    maxSize="45%"
                    style={{ overflow: 'hidden' }}
                  >
                    <div className="flex flex-col h-full bg-[var(--surface)] overflow-hidden border-r border-[var(--border)]">
                      <ModelTree
                        ref={modelTreeRef}
                        onSelectElement={handleSelectTreeElement}
                        onFocusElements={handleFocusElements}
                        onClearSelection={handleClearTreeSelection}
                        onFilterBySubtree={() => {
                          useValidationStore.getState().setFilters({ ruleIds: [], search: '' })
                        }}
                        // Act on a whole model from the row that names it. The
                        // tree is the index of what is loaded, so it is where
                        // people already point at the model they mean.
                        onRemoveModel={(id) => { void handleRemoveModel(id) }}
                        onOpenScene={(id) => {
                          handleSetActiveModel(id)
                          setScenePanelOpen(true)
                        }}
                        onFrameItems={(ids) => { viewerApiRef.current?.frameItems(ids) }}
                      />
                    </div>
                  </Panel>
                  <PanelResizeHandle
                    id="tree-resize"
                    className="relative w-px bg-[var(--border-subtle)] hover:bg-[var(--accent)] active:bg-[var(--accent)] data-[resize-handle-state=drag]:bg-[var(--accent)] transition-colors duration-100 cursor-col-resize flex-none after:content-[''] after:absolute after:inset-y-0 after:-left-[3px] after:-right-[2px]"
                  />
                </>
              )}

              <Panel
                id="main"
                style={{ overflow: 'hidden' }}
              >
              {/* No `style` prop: --lane-drawer-h is written imperatively here. */}
              <div ref={mainColumnLaneRef} data-main-column="" className="flex flex-col overflow-hidden relative h-full">

                {/* Content panels overflow this box downward, over the drawers
                    below it. It must never get overflow-*, z-*, isolation,
                    transform or contain (docs/WINDOW_DESIGN.md R6;
                    pinned by scripts/viewport-lane.test.ts). */}
                <div data-viewer-area="" className="flex-1 relative">
                  <Viewer
                    ref={viewerRef}
                    viewerApiRef={viewerApiRef}
                    onSelect={handleViewerSelect}
                    onContextMenu={setCtxMenu}
                    hiddenCategories={hidden}
                    isolatedCategory={isolated}
                    hiddenElementIds={hiddenElements}
                    isolatedElementId={isolatedElement}
                    isolatedElementModelId={isolatedElementModel}
                    selectedId={selected?.id ?? null}
                    viewerStyle={viewerStyle}
                  />

                  {!embedChrome.embed && sceneModels.length > 0 && tourMode !== 'playing' && (
                    <ShowAllPill
                      hiddenCount={hiddenElements.size}
                      isolated={isolated != null || isolatedElement != null || findingIsolated || [...hidden].some((c) => !DEFAULT_HIDDEN_TYPES.includes(c))}
                      onShowAll={() => {
                        handleRestoreVisibility()
                        // Categories hidden from the start (rooms, openings) stay as they are.
                        setHidden((h) => new Set([...h].filter((c) => DEFAULT_HIDDEN_TYPES.includes(c))))
                      }}
                    />
                  )}

                  {/* First load into an empty scene: the multiphase progress
                      card, centred and non-modal (renders nothing otherwise). */}
                  {!clientMode && !revisionBusy && <FirstLoadCard />}
                  {!clientMode && !embedChrome.embed && (
                    <AppMine
                      api={viewerApiRef} busy={showUpload || revisionBusy || tourMode === 'playing'} onOpenIfc={() => setShowUpload(true)}
                      hidden={hidden} isolated={isolated} element={isolatedElement} elementModel={isolatedElementModel} other={findingIsolated}
                      setHidden={setHidden} setIsolated={setIsolated} setElement={setIsolatedElement} setElementModel={setIsolatedElementModel}
                    />
                  )}

                  {mobileSidebarOpen && (
                    <div
                      className="md:hidden drawer-backdrop"
                      onClick={() => setMobileSidebarOpen(false)}
                    />
                  )}

                  {/* Camera preset overlay (yields to the tour bar while playing —
                      it shares the bottom edge and presets fight the tour narrative) */}
                  {(sceneModels.length > 0 || pointCloudCount > 0) && effectiveChrome.showCameraControls && tourMode !== 'playing' && (
                    <CameraControls
                      viewerApiRef={viewerApiRef}
                      visible={cameraControlsVisible}
                      onToggle={toggleCameraControls}
                    />
                  )}

                  {effectiveChrome.showCameraControls && tourMode !== 'playing' && <MapCompass viewerApiRef={viewerApiRef} />}

                  {/* Data legend — a chip in the corner while data layers are
                      visible; the legend itself only when the viewer opens it. */}
                  {twinInUse && <TwinLabels viewerApiRef={viewerApiRef} />}
                  {sceneModels.length > 0 && !clientMode && (
                    <React.Suspense fallback={null}><SnagPins viewerApiRef={viewerApiRef} /></React.Suspense>
                  )}
                  {/* Scene explorer (canvas presets with a scene, or ?explore=1): the data of
                      what a click picked, an Explore list of the twin, and buttons to move. */}
                  {exploreOn && sceneModels.length > 0 && tourMode !== 'playing' && (
                    <React.Suspense fallback={null}>
                      <SceneExplorer viewerApiRef={viewerApiRef} selected={selected} homePose={exploreHome} />
                    </React.Suspense>
                  )}
                  {/* The whole app has its own panels, but a scene with steps still tells its story:
                      whoever comes from an article sees what the place is about. */}
                  {!exploreOn && !embedChrome.embed && !clientMode && sceneModels.length > 0 && tourMode !== 'playing' && bootedScene()?.doc.story && (
                    <React.Suspense fallback={null}>
                      <SceneStory viewerApiRef={viewerApiRef} story={bootedScene()!.doc.story!} cardOpen={false} inApp />
                    </React.Suspense>
                  )}
                  {(vectorLayersInUse || twinInUse) && (
                    <React.Suspense fallback={null}>
                      {/* The live twin explains its colours in the same legend. */}
                      <DataLegend viewerApiRef={viewerApiRef} />
                      {vectorLayersInUse && <TimeBar />}
                    </React.Suspense>
                  )}

                  {/* Walk mode HUD — renders itself only while walking, and
                      reads the viewer directly (the wheel and pointer lock
                      change walk state without passing through React). */}
                  {sceneModels.length > 0 && tourMode !== 'playing' && (
                    <WalkHud viewerApiRef={viewerApiRef} />
                  )}

                  {/* Advanced overlay HUD — shown while the issue overlay is on
                      (yields while a tour is playing: the tour bar narrates instead) */}
                  {sceneModels.length > 0 && (validationMode || idsHighlightMode) && tourMode !== 'playing' && !clientMode && (() => {
                    const counts = { error: 0, warning: 0, info: 0 }
                    if (idsHighlightMode) {
                      counts.error = Object.values(idsResultsByModel).reduce(
                        (acc, r) => acc + r.specs.reduce(
                          (a, s) => a + s.failures.filter((f) => f.expressId >= 0).length, 0), 0)
                    } else {
                      for (const i of (result?.issues ?? [])) counts[i.severity]++
                    }
                    return (
                      <OverlayHud
                        viewerApiRef={viewerApiRef}
                        channel={idsHighlightMode ? 'ids' : 'validation'}
                        counts={counts}
                      />
                    )
                  })()}

                  {/* Model info / weight panel — always shows the active model's data
                      (hidden while a tour plays: it sits exactly where the tour bar goes,
                      and file size / GPU stats are noise for a presentation audience) */}
                  {/* Not on phones: its name/size facts now live in the top model
                      capsule and the Scene panel it opens; GPU and memory stats
                      are noise on a phone and the pill took a band above the nav. */}
                  {isDesktop && sceneModels.length > 0 && tourMode !== 'playing' && !clientMode && effectiveChrome.showModelInfo && (() => {
                    const displayInfo =
                      sceneModels.find((m) => m.id === activeModelId) ?? modelInfo
                    return displayInfo ? (
                      <ModelInfoPanel
                        modelInfo={displayInfo}
                        modelId={activeModelId ?? undefined}
                        memoryStats={memoryStats}
                        isFromCache={activeFromCache}
                        qualityScore={result?.qualityScore}
                        gpuBackend={gpuBackend}
                        named={!!urlParams.expect && sceneModels.length < 2}
                      />
                    ) : null
                  })()}

                  {/* The minimised form of every floating panel: a rail of
                      icons on the right edge, panels opening to its left.
                      docs/PANEL_RAIL.md. Only with scene content — with an
                      empty viewport there is nothing for any of them to act
                      on. The model tools carry their own model gate. */}
                  {sceneContent.any && tourMode !== 'playing' && effectiveChrome.showRail && (
                    <div className="max-md:hidden">
                      <PanelRail items={railItems} />
                    </div>
                  )}

                  {/* Measurement panel (client mode: only via the presenter gear) */}
                  {canMeasure({ models: sceneModels.length, clouds: pointCloudCount }) && (!clientMode || clientAdvancedTools) && (
                    <MeasurementPanel viewerApiRef={viewerApiRef} />
                  )}

                  {/* Section (clip plane) panel (client mode: only via the presenter gear) */}
                  {sceneModels.length > 0 && (!clientMode || clientAdvancedTools) && (
                    <SectionPanel viewerApiRef={viewerApiRef} />
                  )}

                  {clashPanelOpen && sceneModels.length > 0 && !clientMode && (
                    <React.Suspense fallback={null}>
                      <ClashPanel viewerApiRef={viewerApiRef} />
                    </React.Suspense>
                  )}

                  {steelPanelOpen && sceneModels.length > 0 && !clientMode && (
                    <React.Suspense fallback={null}>
                      <SteelTakeoffPanel viewerApiRef={viewerApiRef} />
                    </React.Suspense>
                  )}

                  {/* Floor plan panel (hidden in the client skin) */}
                  {sceneModels.length > 0 && !clientMode && (
                    <FloorPlanPanel viewerApiRef={viewerApiRef} />
                  )}

                  {/* GIS map panel (flag-gated, lazy — pulls proj4 + geo code) */}
                  {/* Mounted in client mode too, without its panel: the map a link,
                      a scene or the SDK asks for is answered by this controller
                      (sdk:site) — without it `?map=…&ui=client` never came up. */}
                  {/* A slope-hazard study needs no model: a KMZ anchors the map (hazard/anchor.ts). */}
                  {isGisEnabled() && (sceneModels.length > 0 || sceneAnchored || isHazardEnabled() || skiScene) && (
                    <React.Suspense fallback={null}>
                      <GeoPanel viewerApiRef={viewerApiRef} panel={!clientMode} />
                    </React.Suspense>
                  )}

                  {/* Grandvalira ski twin (`?scene=grandvalira`): 3D pistes/lifts, fly-throughs, status, weather */}
                  {skiScene && isGisEnabled() && !clientMode && (
                    <React.Suspense fallback={null}>
                      <LazySkiPanel viewerApiRef={viewerApiRef} demo />
                    </React.Suspense>
                  )}

                  {/* Sun & Moon study panel (flag-gated, lazy — pulls suncalc/tz-lookup).
                      Client mode (D-25) gets the simplified variant — preset cards
                      first, no numeric UI — instead of being hidden: sun studies
                      are a stakeholder-presentation feature by design. */}
                  {isSolarEnabled() && sceneModels.length > 0 && (
                    <React.Suspense fallback={null}>
                      <SolarPanel viewerApiRef={viewerApiRef} variant={clientMode ? 'client' : 'technical'} />
                    </React.Suspense>
                  )}

                  {/* Solar & climate analysis: sun hours, irradiation, EN 17037,
                      the site's climate. Technical audiences only. */}
                  {isSolarEnabled() && sceneModels.length > 0 && !clientMode && (
                    <React.Suspense fallback={null}>
                      <SolarAnalysisPanel viewerApiRef={viewerApiRef} />
                    </React.Suspense>
                  )}

                  {/* Rain-flood simulation (flag-gated, lazy): a 2-D storm run on
                      the user's GPU over the model, its terrain and the map. */}
                  {isFloodEnabled() && (sceneModels.length > 0 || isHazardEnabled()) && !clientMode && (
                    <React.Suspense fallback={null}>
                      <FloodPanel viewerApiRef={viewerApiRef} />
                    </React.Suspense>
                  )}

                  {/* Point cloud panel (flag-gated, lazy — pulls the point engine).
                      Available with no IFC loaded too: a scan on its own is a
                      legitimate thing to open. */}
                  {isPointCloudEnabled() && !clientMode && (
                    <React.Suspense fallback={null}>
                      <PointCloudPanel
                        viewerApiRef={viewerApiRef}
                        onLoadCompanionModel={handleLoadVideoCompanion}
                      />
                    </React.Suspense>
                  )}
                  {/* Official LiDAR offer for IFCs located in Spain (ICGC / PNOA). */}
                  {isPointCloudEnabled() && !clientMode && activeModelId && (
                    <React.Suspense fallback={null}>
                      <LidarSuggestion surfaceOk={largeFileDoorOkRef.current} otherModalOpen={largeFileDoorMb !== null} waits={!!togetherIn(window.location.search)} />
                    </React.Suspense>
                  )}
                  {/* Same treatment as scans: an imported model is legitimate
                      with no IFC loaded, and hidden in client presentation mode
                      where the audience is not placing anything. */}
                  {isMeshEnabled() && !clientMode && (
                    <React.Suspense fallback={null}>
                      <MeshPanel
                        viewerApiRef={viewerApiRef}
                        activeModelId={activeModelId}
                        onClose={() => useMeshStore.getState().setPanelOpen(false)}
                      />
                    </React.Suspense>
                  )}
                  {vectorLayersInUse && (
                    <React.Suspense fallback={null}>
                      <VectorLayersPanel
                        viewerApiRef={viewerApiRef}
                        onClose={() => useVectorLayerStore.getState().setPanelOpen(false)}
                      />
                    </React.Suspense>
                  )}
                  {twinInUse && !clientMode && (
                    <React.Suspense fallback={null}>
                      <TwinDevicesPanel
                        selected={selected}
                        onClose={() => useTwinDeviceStore.getState().setPanelOpen(false)}
                      />
                    </React.Suspense>
                  )}
                  {isVideoEnabled() && !clientMode && (
                    <React.Suspense fallback={null}>
                      <VideoPanel
                        viewerApiRef={viewerApiRef}
                        companionLoaded={sceneModels.some((model) => model.fileName === 'IVO-Operations-Pavilion.ifc')}
                        onLoadCompanionModel={handleLoadVideoCompanion}
                        onClose={() => useVideoStore.getState().setPanelOpen(false)}
                      />
                    </React.Suspense>
                  )}

                  {/* Scene panel (model list + transform — never in the client skin) */}
                  {scenePanelOpen && !clientMode && (
                    <ScenePanel
                      models={sceneModels}
                      activeModelId={activeModelId}
                      transformMode="none"
                      viewerApiRef={viewerApiRef}
                      onSetActive={handleSetActiveModel}
                      onSetVisible={(id, v) => {
                        setSceneModelVisible(id, v)
                        viewerApiRef.current?.setModelVisible(id, v)
                        if (v) {
                          // Re-apply per-element/category filters immediately after
                          // un-hiding a model so hidden elements stay hidden.
                          viewerApiRef.current?.applyFilters(
                            hidden, isolated, hiddenElements, isolatedElement, isolatedElementModel,
                          )
                        }
                      }}
                      onTransformMode={() => {}}
                      onRemove={(id) => { void handleRemoveModel(id) }}
                      onValidate={(id) => { void validation.run(undefined, id, true) }}
                      onFrame={(id) => { handleSetActiveModel(id); viewerApiRef.current?.frameActiveModel() }}
                      onIsolate={(id) => { handleSetActiveModel(id) }}
                      onShowAll={() => { /* visibility already restored by ScenePanel */ }}
                      onClose={() => setScenePanelOpen(false)}
                    />
                  )}

                  {dualState.hardware && !dualLayout && dualAllowed && sceneModels.length > 0 && (
                    <DualScreenOffer hardware />
                  )}

                  {effectiveChrome.showSidebar && !dualLayout && renderSidebar(false)}

                  {/* Spatial tree on a phone: the desktop column cannot fit, so the
                      same tree opens as a sheet (Tools → Tree). Picking an element
                      closes it so the selection is visible in the model — but a
                      reveal selects too, and must leave open the sheet it opened.
                      The ref is the same one the desktop column takes (only one
                      of the two is ever mounted): without it, "Reveal in tree"
                      on a phone opened the sheet and never reached the tree. */}
                  {!isDesktop && !dualLayout && sceneModels.length > 0 && effectiveChrome.showTree && (
                    <MobileSheet open={treeVisible} onClose={() => setTreeVisible(false)} label={tTree('spatialTree')} snapPoints={[0.55, 0.92]}>
                      <div className="flex flex-col h-full min-h-0 overflow-hidden">
                        <ModelTree
                          ref={modelTreeRef}
                          onSelectElement={(expressId, modelId, source) => {
                            handleSelectTreeElement(expressId, modelId)
                            if (source === 'row') setTreeVisible(false)
                          }}
                          onFocusElements={handleFocusElements}
                          onClearSelection={handleClearTreeSelection}
                          onFilterBySubtree={() => { useValidationStore.getState().setFilters({ ruleIds: [], search: '' }) }}
                          onRemoveModel={(id) => { void handleRemoveModel(id) }}
                          onOpenScene={(id) => { handleSetActiveModel(id); setTreeVisible(false); setScenePanelOpen(true) }}
                          onFrameItems={(ids) => { viewerApiRef.current?.frameItems(ids) }}
                        />
                      </div>
                    </MobileSheet>
                  )}

                  {/* Requirements link (doc 17, M1): who asks for what, and the verdict.
                      Inside the viewport so the toolbar's menus open over it. */}
                  <RequirementsBanner onOpenFile={handleOpenUpload} getProjectTexts={(id) => viewerApiRef.current?.getProjectTexts(id) ?? Promise.resolve(undefined)} />

                  {effectiveChrome.showHome && (
                    <button
                      onClick={cameFrom ? () => window.location.assign(cameFrom.href) : handleNavigateToLanding}
                      className="max-md:hidden absolute top-3 left-3 z-[9] h-[30px] min-w-[30px] px-3 bg-[color-mix(in_srgb,var(--bg-surface)_82%,transparent)] backdrop-blur-[14px] border border-[var(--border)] rounded-lg text-[var(--text-dim)] text-[12px] font-medium flex items-center gap-1.5 hover:text-[var(--text)] transition-colors"
                    >
                      <Icons.Chevron size={12} className="rotate-180" />
                      <span className="hidden xs:inline max-w-[220px] truncate">{cameFrom ? cameFrom.name : tCommon('actions.home')}</span>
                    </button>
                  )}

                  {/* ── Tour Mode (D-24): recorder panel + playback bar.
                      Mounted INSIDE the viewer container so they position
                      relative to the 3D viewport. The recorder card may run
                      down over the results drawer (it is a content panel),
                      but it stays inside Panel 'main', never over the tree
                      or the sidebar. ── */}
                  {tourMode === 'recording' && (
                    <React.Suspense fallback={null}>
                      <TourRecorder viewerApiRef={viewerApiRef} />
                    </React.Suspense>
                  )}

                  {/* ── Client presentation skin (D-25) — badge + CTA + gear.
                      Exit is only offered when the presenter toggled the mode
                      in-app; a ?ui=client link receiver stays in the skin. ── */}
                  {clientMode && sceneModels.length > 0 && (
                    <React.Suspense fallback={null}>
                      <ClientPresentationLayout viewerApiRef={viewerApiRef} canExit={!embedChrome.embed} />
                    </React.Suspense>
                  )}
                  {/* Clip Studio normally hangs off the toolbar's capture menu (or the
                      tour bar). With no toolbar — kiosk, client — nothing would
                      mount it, and an SDK createPresentation() would wait forever. */}
                  {coverStudioOpen && !toolbarIsFull && tourMode !== 'playing' && (
                    <React.Suspense fallback={null}>
                      <CoverStudioModal viewerApiRef={viewerApiRef} onClose={() => useCoverStudioStore.getState().setOpen(false)} />
                    </React.Suspense>
                  )}

                  {clipStudioOpen && !toolbarIsFull && tourMode !== 'playing' && (
                    <React.Suspense fallback={null}>
                      <ClipStudio />
                    </React.Suspense>
                  )}

                  {tourMode === 'playing' && (
                    <React.Suspense fallback={null}>
                      <TourPlayer
                        viewerApiRef={viewerApiRef}
                        ownsCaptureReplay={!toolbarIsFull}
                        shareModelUrls={urlParams.modelUrls}
                        presenting={!embedChrome.embed}
                      />
                    </React.Suspense>
                  )}

                  {/* ── Mobile bottom nav (only on < md; hidden in embed and
                      while a tour is playing — the tour bar takes the stage) ── */}
                  {!embedChrome.embed && tourMode !== 'playing' && !clientMode && sceneModels.length > 0 && (
                  <MobileSelectionBar
                    selected={selected}
                    suppressed={!!ctxMenu || elementCardOpen}
                    onFrame={handleFrameElement}
                    onIsolate={handleIsolateElement}
                    onHide={handleHideElement}
                    onProps={() => setElementCardOpen(true)}
                    onMore={(info) => setCtxMenu({ x: 0, y: 0, info })}
                  />
                  )}
                  {(!embedChrome.embed || embedChrome.propertiesOnSelect) && !clientMode && (
                  <MobileElementCard
                    open={elementCardOpen && !!selected}
                    selected={selected}
                    viewerApiRef={viewerApiRef}
                    onClose={() => setElementCardOpen(false)}
                    onFrame={handleFrameElement}
                    onIsolate={handleIsolateElement}
                    onHide={handleHideElement}
                    onIsolateCategory={handleIsolateCategory}
                    onReveal={(id, modelId) => { setElementCardOpen(false); handleRevealInTree(id, modelId) }}
                    onAllProperties={() => { setElementCardOpen(false); openSidebarTab('props') }}
                  />
                  )}
                  <div className="sr-only" aria-live="polite" aria-atomic="true">{selectionAnnouncement}</div>
                  {!embedChrome.embed && tourMode !== 'playing' && !clientMode && (
                    <AddSheet />
                  )}
                  {!embedChrome.embed && tourMode !== 'playing' && !clientMode && (
                  <MobileBottomNav
                    canSuggest={feedbackSurfaceOk}
                    hasTree={effectiveChrome.showTree}
                    // Properties is excluded: the bottom nav already has its
                    // own tab for it, and the rail item toggles the desktop
                    // column's flag, which is not what a phone shows.
                    tools={mobileTools}
                    visible={sceneModels.length > 0}
                    selected={selected}
                    canIsolate={!!selected}
                    onOpenSidebarTab={openSidebarTab}
                    onReset={() => viewerRef.current?.resetCamera()}
                    onUpload={openUploadModal}
                    onIsolate={handleIsolate}
                    onOpenDemoGallery={openDemoGallery}
                    onOpenExportModal={() => setShowExportModal(true)}
                    onOpenCompare={() => openCompareRef.current()}
                    onGoHome={effectiveChrome.showHome ? (cameFrom ? () => window.location.assign(cameFrom.href) : handleNavigateToLanding) : undefined}
                    homeName={cameFrom?.name}
                    onOpenHelp={() => setShowHelp(true)}
                    viewerApiRef={viewerApiRef}
                  />
                  )}
                </div>

                {/* Coordinator/exporter panels — never mount in the client skin (D-25) */}
                {!clientMode && effectiveChrome.showValidation && (
                  <>
                    <IdsPanel viewerApiRef={viewerApiRef} onOpenLoader={() => setShowIdsModal(true)} />
                    <ValidationPanel onJumpToElement={handleJumpToElement} onFrameElements={handleFocusElements} onIsolateElements={handleIsolateFindingElements} viewer={viewerRef.current} />
                  </>
                )}
              </div>
              </Panel>
            </PanelGroup>
            {/* Window-wide "drop to add" affordance. Route-level (this
                motion.div is fixed inset-0), never inside [data-viewer-area]:
                purely visual, pointer-events-none, it never handles the drop. */}
            <DropOverlay enabled={isDesktop && toolbarIsFull && !clientMode && !effectiveChrome.quiet && !showUpload && !showAddData && !showDemoGallery} />
          </motion.div>
        )}
      </AnimatePresence>
      {/* The 3D engine is still on its way (a slow connection): the click was heard. */}
      {opening && (
        <div role="status" className="viewer-opening">{tCommon('status.loading')}</div>
      )}

      {/* ── Export modal ── */}
      {showExportModal && (
        <ExportModal
          viewerApiRef={viewerApiRef}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* ── Embed snippet generator ── */}
      {showEmbedModal && (
        <EmbedModal
          defaultModelUrl={urlParams.modelUrls[0]}
          defaultLang={i18n.language}
          onClose={() => setShowEmbedModal(false)}
        />
      )}

      {/* ── Digital-twin scene: export / link / embed / open ── */}
      {showSceneModal && (
        <React.Suspense fallback={null}>
          <SceneShareModal viewerApiRef={viewerApiRef} onClose={() => setShowSceneModal(false)} />
        </React.Suspense>
      )}

      {/* ── "+ Add data": one hub for every kind of data (docs/ADD_DATA.md) ── */}
      {showAddData && (
        <React.Suspense fallback={null}>
          <AddDataHub
            onOpenMedia={!embedChrome.embed && tourMode !== 'playing' && !clientMode
              ? () => useAddMediaStore.getState().setSheetOpen(true)
              : undefined}
            onClose={() => setShowAddData(false)}
            onPick={addFromHub}
            onOpenPanel={(kind) => { setShowAddData(false); openDataPanel(kind) }}
            onOpenSamples={(kind) => { setShowAddData(false); openDataSamples(kind) }}
            onOpenDemos={() => { setShowAddData(false); openDemoGallery() }}
          />
        </React.Suspense>
      )}

      {/* ── IDS check ── */}
      {showIdsModal && (
        <IdsModal onClose={() => setShowIdsModal(false)} />
      )}
      {batchDoorCount !== null && (
        <BatchFolderDoor fileCount={batchDoorCount} onClose={() => setBatchDoorCount(null)} />
      )}
      {largeFileDoorMb !== null && batchDoorCount === null && !showIdsModal && (
        <LargeFileDoor sizeMb={largeFileDoorMb} file={largeFileDoorFileRef.current} onClose={() => { largeFileDoorFileRef.current = null; setLargeFileDoorMb(null) }} />
      )}
      {/* Waits while a phone is measuring: there it covers the model and takes the taps. */}
      {perfNotice && (isDesktop || railMeasurementTool === 'none') && (
        <PerfStruggleNotice
          report={perfNotice}
          onClose={() => setPerfNotice(null)}
          onHideCategories={() => openSidebarTab('cats')}
          onSectionBox={() => { void viewerApiRef.current?.getSections().enableBox('model') }}
        />
      )}

      <VersionBanner
        surface={{ ...versionOfferSurface, modalOpen: showCompareModal }}
        enabled={rcFlag && !togetherIn(window.location.search)}
        onOpenCompare={() => { setCompareEntry('ui'); setCompareFromBanner(true); setShowCompareModal(true) }}
        onCompare={(base, head) => comparePair(fromSceneRef.current, base, head)}
      />
      {/* The workspace has its own, in round/Shell. */}
      {route === 'viewer' && <AppCompare />}

      {/* ── Version comparison (sets of IFCs, IDS across versions, BCF sync) ── */}
      {showCompareModal && (
        <React.Suspense fallback={null}>
          <CompareModal onClose={() => { setShowCompareModal(false); setCompareEntry('ui'); setCompareFromBanner(false) }} viewerApiRef={viewerApiRef} entry={compareEntry} revisionEnabled={rcFlag} onRemoveModels={compareFromBanner ? undefined : async (ids) => { for (const id of ids) await handleRemoveModel(id) }} />
        </React.Suspense>
      )}

      {/* ── EIR / BIM Validation profile editor ── */}
      {eirEditorOpen && (
        <EirProfileEditor onClose={() => useEirStore.getState().setEditorOpen(false)} />
      )}

      {/* ── Keyboard help modal ── */}
      {searchOpen && searchAllowed && (
        <React.Suspense fallback={null}>
          <SmartSearch selected={selected} run={runSearchAction} />
        </React.Suspense>
      )}
      <KeyboardHelpModal open={showHelp} onClose={() => setShowHelp(false)} />
      <ExternalDataPrompt />

      {/* ── Demo model gallery ── */}
      <DemoGallery
        open={showDemoGallery}
        onClose={() => setShowDemoGallery(false)}
        onModelReady={handleDemoModelReady}
        onSetSelected={handleDemoSetSelected}
      />

      {/* ── 3D scene context menu (right-click on an element) —
          suppressed in the client skin (no edit affordances, D-25) ── */}
      <SceneContextMenu
        payload={clientMode ? null : ctxMenu}
        onClose={() => setCtxMenu(null)}
        onFrame={handleFrameElement}
        onHide={handleHideElement}
        onIsolateElement={handleIsolateElement}
        onIsolateCategory={handleIsolateCategory}
        onReveal={handleRevealInTree}
        hiddenCount={hiddenElements.size}
        isolationActive={isolatedElement != null || findingIsolated}
        onShowAllHidden={handleRestoreVisibility}
      />

      {/* ── Upload modal ── */}
      <AnimatePresence>
        {showUpload && (
          <UploadOverlay
            onClose={() => { setShowUpload(false); setUploadInitial(null); releaseDeferredDrop() }}
            onOpenDemoGallery={openDemoGallery}
            onOpenAddData={() => { setShowUpload(false); setUploadInitial(null); releaseDeferredDrop(); openAddData('upload_dialog') }}
            initialFiles={uploadInitial ?? undefined}
            initialOrigin={uploadInitial ? 'drop' : undefined}
            expandFiles={expandFiles}
            onNonIfcFiles={(files, { alone }) => {
              // A scan on its own has no IFC review to wait for: the dialog is done.
              if (alone && files.every((f) => isScanFileName(f.name))) {
                showUploadRef.current = false
                setShowUpload(false)
                setUploadInitial(null)
                releaseDeferredDrop()
              }
              routeDroppedFiles(files)
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Loading Center (popover on desktop, sheet on mobile; portals itself) ── */}
      {/* Quiet presets (kiosk, article) leave progress to the host: it gets
          model-progress events, and a figure is no place for a load panel. */}
      {dualLayout && (
        <DualScreenPane
          layout={dualLayout}
          hasModels={sceneModels.length > 0}
          tree={effectiveChrome.showTree ? (
            // The only tree mounted while split (the column and the phone
            // sheet both step aside), so it takes the shared ref.
            <ModelTree
              ref={modelTreeRef}
              onSelectElement={handleSelectTreeElement}
              onFocusElements={handleFocusElements}
              onClearSelection={handleClearTreeSelection}
              onFilterBySubtree={() => { useValidationStore.getState().setFilters({ ruleIds: [], search: '' }) }}
              onRemoveModel={(id) => { void handleRemoveModel(id) }}
              onOpenScene={(id) => { handleSetActiveModel(id); setScenePanelOpen(true) }}
              onFrameItems={(ids) => { viewerApiRef.current?.frameItems(ids) }}
            />
          ) : null}
          properties={effectiveChrome.showSidebar ? renderSidebar(true) : null}
        />
      )}
      {route === 'viewer' && !effectiveChrome.quiet && <LoadingCenter anchor={toolbarIsFull ? 'toolbar' : 'floating'} notices={largeFileDoorOkRef.current} />}

      {/* ── Loading indicator for presets without a toolbar (kiosk, client) ── */}
      {route === 'viewer' && !toolbarIsFull && !effectiveChrome.quiet && <LoadingIndicator variant="floating" />}

      {/* ── OPFS cache badge (yields its corner to the floating loading indicator) ── */}
      {/* Viewer only: on the blog and landing it sat in the corner of every
          article as "2 cached", which means nothing to a reader. */}
      {opfsAvailable && cacheEntries.length > 0 && route === 'viewer' && !effectiveChrome.quiet
        && !(!toolbarIsFull && hasLoadHistory) && (
        <div
          title={tViewer('cache.tooltip', { count: cacheEntries.length })}
          onClick={() => { void Promise.all(cacheEntries.map((e) => deleteFromCache(e.key))) }}
          className="max-md:hidden fixed left-4 z-50 px-2.5 py-1 bg-[color-mix(in_srgb,var(--bg-surface)_82%,transparent)] backdrop-blur border border-[var(--border)] rounded-lg text-[var(--text-dim)] text-[11px] cursor-pointer hover:text-[var(--text)] transition-colors select-none"
          style={{ bottom: `max(calc(var(--mobile-nav-h) + var(--mobile-nav-margin) + env(safe-area-inset-bottom, 0px) + 8px), 16px)` }}
        >
          {activeFromCache ? tViewer('cache.fromCache') : tViewer('cache.cached', { count: cacheEntries.length })}
        </div>
      )}

      {/* ── Personalized invite — dedicated welcome (referral / standards) ── */}
      {route === 'landing' && invite && shouldShowInviteView(invite, { dismissed: inviteViewDismissed }) && (
        <InviteView
          context={invite}
          onOpenFile={() => { dismissInviteView(); handleOpenUpload() }}
          onOpenDemo={() => { dismissInviteView(); handleOpenDemoGallery() }}
          onDismiss={dismissInviteView}
        />
      )}

      {/* ── Personalized invite — slim ribbon (everyone else, desktop) ── */}
      {route === 'landing' && invite &&
        !shouldShowInviteView(invite, { dismissed: inviteViewDismissed }) &&
        shouldShowInviteRibbon(invite, { isMobile: !isDesktop, dismissed: inviteDismissed }) && (
        <InviteRibbon context={invite} onDismiss={dismissInvite} />
      )}

      {/* ── Personalized invite — post-aha Mom-Test nudge (viewer) ── */}
      {route === 'viewer' && invite && feedbackNudgeOpen && (
        <InviteFeedbackNudge context={invite} onDismiss={dismissFeedbackNudge} />
      )}


      {/* "One of your requests moved" — signed-in users who have asked before. */}
      {accountStatus === 'signed-in' && feedbackSurfaceOk && (
        <React.Suspense fallback={null}>
          <LazyRequestUpdates />
        </React.Suspense>
      )}

      {featureRequestOpen && (
        <React.Suspense fallback={null}>
          <LazyFeatureRequestModal />
        </React.Suspense>
      )}

      {/* ── Global toast notifications ── */}
      {!(route === 'viewer' && effectiveChrome.quiet) && <ToastContainer />}
    </>
  )
}
