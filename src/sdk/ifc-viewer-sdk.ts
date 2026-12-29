// ─── ifc-viewer-sdk.ts ────────────────────────────────────────────────────────
// Tiny, dependency-free SDK to embed the IFC viewer in a CDE, digital twin, or
// internal project tool. It mounts the viewer in an <iframe> and streams IFC
// bytes from the host app over postMessage — so the model is parsed entirely in
// the visitor's browser and never uploaded to any server.
//
//   import { IfcViewer } from "https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.js"
//   const viewer = new IfcViewer("#viewer")
//   await viewer.add("project.ifc", ifcBytes)   // ifcBytes: ArrayBuffer | Uint8Array
//
// The viewer auto-discovers the app URL relative to this script, so self-hosting
// "just works". Override with the `baseUrl` option if you serve it elsewhere.
//
// Pin a version in production — the file at a versioned path never changes:
//   import { IfcViewer } from "https://www.ifcvieweronline.eu/sdk/1.20.0/ifc-viewer.es.js"

import { appBaseUrlFor } from './base-url'
import { IfcCloud as IfcCloudBase, type IfcCloudOptions } from './cloud'

export type IfcViewerPreset = 'minimal' | 'full' | 'kiosk' | 'client' | 'article' | 'embed'
/**
 * Named camera views: `iso` (from the front-right corner, above), `top`,
 * `bottom`, `front` (looking along −z, the IFC model's +y), `back`, `left`,
 * `right`.
 */
export type CameraView = 'iso' | 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right'
/** A tool the compact toolbar of `ui: 'embed'` can carry. */
export type EmbedTool = 'validate' | 'measure'

/**
 * What a view frames when several models or scans are loaded: `auto` (default)
 * = everything visible, narrowed to the active group when the scene spans
 * distant sites; `active` = the active model; `group` = its group; `all` = all.
 */
export type CameraScope = 'auto' | 'active' | 'group' | 'all'

/** Options of {@link IfcViewer.frame}. */
export interface FrameOptions {
  /**
   * Frame this element (IFC expressID) instead of the scene. Seen from `view`
   * / `azimuth` / `elevation` when given, else from where the camera is.
   * `fill` defaults to 0.75 for an element. Since v1.18.0.
   */
  elementId?: number
  /** With `elementId`: the model it belongs to (expressIDs repeat across models). */
  modelId?: string
  /** Preset the angles default to. Default `'iso'`. */
  view?: CameraView
  scope?: CameraScope
  /** Share of the frame the model fills, 0.2–0.98. Default 0.85. */
  fill?: number
  /** Degrees from +x towards +z (scene axes). */
  azimuth?: number
  /** Degrees above the horizon. */
  elevation?: number
  /** Fly (default) or jump. */
  animate?: boolean
}

export interface IfcViewerOptions {
  /** App base URL. Defaults to the parent of this script's URL. */
  baseUrl?: string
  /**
   * Chrome preset. Default `'minimal'`.
   *
   * - `'embed'` (since v1.18.0) — for a host application that supplies the
   *   file itself: the 3D view, the properties of what the visitor clicks
   *   (the panel opens on selection) and a compact toolbar with the file
   *   name, Validate and Measure. No Open, Share, account or language
   *   controls, no toasts. Narrow it with `toolbar`, `tools` and `panels`.
   * - `'minimal'` — the viewer's own toolbar (Open, Validate, Check, View,
   *   Tools, Capture, Share, account, language), no tree.
   * - `'full'` — plus the tree and the validation panel.
   * - `'kiosk'` — the canvas only. `'article'` — a figure in a post.
   *   `'client'` — the stakeholder skin.
   */
  ui?: IfcViewerPreset
  /**
   * Validate each model once it has loaded (drives the Health Score):
   * `validation-started`, then `validation-completed` or `validation-failed`
   * per model. Default true. Use {@link IfcViewer.validate} to run it on
   * demand instead.
   */
  validate?: boolean
  /**
   * Show the toolbar. Default: the preset's (`embed`, `minimal` and `full`
   * have one). `false` leaves the 3D view and the panels. Since v1.18.0.
   */
  toolbar?: boolean
  /**
   * The tools on the compact toolbar of `ui: 'embed'`. Default
   * `['validate', 'measure']`; `[]` for none (the validation bar goes too).
   * Since v1.18.0.
   */
  tools?: EmbedTool[]
  /**
   * Frame the whole scene from iso with a margin every time a load settles.
   * Default `true`; `false` leaves the camera where the loader puts it
   * (fitted head-on to the first model, edge to edge) — for a host that sets
   * its own shot. With `view`, that shot is taken instead. Since v1.18.0.
   */
  autoFrame?: boolean
  /** Open the validation panel automatically. Default false. */
  panel?: boolean
  /**
   * Limit the tool rail to these panels, from the first frame.
   *
   * The same vocabulary as {@link IfcViewer.setPanels} and the `panels=` URL
   * parameter. Prefer this over calling `setPanels` after load: the rail is
   * built before the viewer is ready, so scoping it afterwards shows the full
   * set first and then takes tools away.
   *
   * An empty array means no rail at all. Omitting it means no opinion, and the
   * preset decides (`ui: 'embed'`: `['properties']`).
   */
  panels?: PanelName[]
  /** Force a UI language (e.g. 'en', 'es', 'de'). */
  lang?: string
  /** Accent colour (`#rrggbb`) to theme the viewer to your dashboard. */
  accent?: string
  /** iframe height. Number → px. Default '100%'. */
  height?: number | string
  /** iframe width. Number → px. Default '100%'. */
  width?: number | string
  /** Extra class applied to the created iframe. */
  className?: string
  title?: string
  /** Auto-load this public (CORS-enabled) IFC URL once the viewer is ready. */
  model?: string
  /**
   * Scene background from the first frame: a preset (`'white'`, `'paper'`,
   * `'blueprint'`, `'sky'`, `'studio'`), one colour (`'#f4f4f5'`) or a
   * top,bottom gradient (`'#dbeafe,#ffffff'`). Since v1.11.0.
   * `'auto'` follows your page: paper when it is light, the dark studio when
   * it is dark, and again when the reader switches theme. Since v1.15.0.
   */
  background?: BackgroundSpec | 'auto'
  /**
   * Put the model on the map once it loads, from its own georeference. `true`
   * for the map alone, or the layers to add. Map tiles and OpenStreetMap come
   * from third parties — see {@link IfcViewer.setSiteContext} on consent.
   * Since v1.11.0. `'xray'` / `'cut'` open the underground view (tunnels,
   * metro stations) since v1.19.0.
   */
  map?: boolean | Array<'terrain' | 'buildings' | 'showcase' | 'under' | 'xray' | 'cut'>
  /**
   * Open the sun study at this SITE-LOCAL time once the model loads:
   * `'06-21T18:00'` (every year) or `'2026-12-21T09:30'`. Only honoured when
   * the model's location is known. Since v1.11.0.
   */
  solar?: string
  /** With `solar`: light the moon too. Since v1.11.0. */
  moon?: boolean
  /** Point clouds to fetch alongside the model (CORS-enabled URLs). Since v1.11.0. */
  scans?: string[]
  /**
   * A data-layer setup to open: the URL of a JSON exported from the Data
   * layers panel (*Export setup*) — live sources, styles, groups, alerts.
   * Hosted anywhere with CORS; never carries keys. Since v1.16.0.
   */
  layers?: string
  /**
   * A scene to open: the URL of a scene document (`.scene.json`) — models,
   * data layers, live device bindings, map, background and camera in one
   * file, hosted anywhere with CORS. Mirrors `?scene=`. Switch scenes later
   * with {@link IfcViewer.openScene}. Since v1.17.0.
   */
  scene?: string
  /**
   * Once every model has loaded, frame them from this view with a tight fit —
   * the model fills `fill` of the frame. `ui: 'article'` implies `'iso'`.
   * See {@link IfcViewer.frame}. Since v1.14.0.
   */
  view?: CameraView
  /** With `view`: share of the frame the model fills, 0.2–0.98. Default 0.85. Since v1.14.0. */
  fill?: number
  /**
   * `'ctrl'`: the mouse wheel scrolls your page and zooms only with Ctrl/⌘
   * held, like an embedded map — for a viewer in the middle of an article.
   * `ui: 'article'` implies it. Since v1.14.0.
   */
  wheel?: 'always' | 'ctrl'

  // ── Deep links (since v1.19.0) ─────────────────────────────────────────────
  /**
   * Once the model is validated, open this rule's group and show its elements
   * in 3D — `'RULE_MISSING_TYPE'`. Mirrors `?rule=`.
   */
  rule?: string
  /**
   * Run a rain-flood once the models are in: a storm (`'shower'`, `'storm'`,
   * `'intense'`, `'extreme'`), optionally with a cell size, edges and soil —
   * `'storm,1m,closed,loam'`. Mirrors `?flood=`.
   */
  flood?: string
  /**
   * Run the solar analysis once every model is in — `'year:passive'`,
   * `'hot:base21'`, `'summer:sun:fine'`. The climate is never fetched without
   * a click unless it is cached. Mirrors `?analysis=`.
   */
  analysis?: string
  /** Study the sun and climate at this place instead of the model's own: `{ lat, lon }`. Mirrors `?site=`. */
  site?: { lat: number; lon: number }
  /** Show (`true`) or hide (`false`) the scene explorer over the canvas. Omit for the preset's default. Mirrors `?explore=`. */
  explore?: boolean
  /**
   * Open the technical-drawings pane beside the model. `'plan'` also cuts the
   * first floor plan. Nothing is read from or saved to the reader's own
   * sheets. Mirrors `?drawings=`.
   */
  drawings?: boolean | 'plan'

  // ── Article kit (since v1.15.0) ────────────────────────────────────────────
  /**
   * Load nothing until it is wanted. `true`: a poster with a play button —
   * the viewer boots on click. `'visible'`: it boots on its own when the
   * figure scrolls near the screen. Calls made before then are queued.
   */
  lazy?: boolean | 'visible'
  /** Image shown until the viewer is up (with `lazy`, until the reader starts it). */
  poster?: string
  /** Title, line of text and button label on the poster. */
  posterTitle?: string
  posterText?: string
  launchLabel?: string
  /**
   * Size by proportion instead of a fixed height — `'16/10'`, `'4/3'`, `'1/1'`.
   * Poster and viewer share the box, so starting it never moves the page.
   */
  aspectRatio?: string
  /** Slow idle orbit once the model is in (`true` = 6°/s, or degrees per second). Stops at the first touch. */
  turntable?: boolean | number
  /**
   * `false`: the viewer sends no usage events and no anonymous Health Score.
   * It never sends file names or contents, with or without this. Default: the
   * visitor's own choice and browser signals (GPC, DNT) decide. Since v1.22.
   */
  analytics?: boolean
  /** `false` hides the ground grid under the model. Default: shown. Since v1.20. */
  grid?: boolean
  /**
   * `'daylight'`: the IFC colours under soft daylight; `'clay'`: one sober matte
   * tone, same light. Default `'original'`: as authored, studio light. Since v1.20.
   */
  finish?: 'clay' | 'daylight' | 'original'
  /**
   * Stop rendering while the figure is off screen — a post with several
   * viewers stays light. Default `true` with `ui: 'article'`.
   */
  pauseOffscreen?: boolean
  /** A small expand button in the corner (see {@link IfcViewer.toggleFullscreen}). */
  fullscreenButton?: boolean

  /** Reject add()/addFromUrl() after this many ms. 0 disables. Default 120000. */
  loadTimeout?: number
  /** Convenience callbacks (equivalent to .on(...)). */
  onReady?: (e: ReadyEvent) => void
  onModelLoaded?: (e: ModelLoadedEvent) => void
  onModelError?: (e: ModelErrorEvent) => void
  onProgress?: (e: ModelProgressEvent) => void
}

export interface ReadyEvent {
  /** Language codes the viewer supports (for setLanguage / a language picker). */
  languages: string[]
}
export interface ModelLoadedEvent {
  modelId: string
  fileName: string
  elementCount: number
  fromCache: boolean
  /**
   * How far the viewer moved this model's geometry to draw it precisely, in
   * metres and IFC axes (X east, Y north, Z up): `shown = real + coordination`.
   * Non-zero for files modelled at map coordinates (e.g. UTM in the vertices);
   * null when the viewer does not know. Measurements, BCF and exports already
   * give REAL coordinates; this is for a host that reads positions itself.
   */
  coordination?: { x: number; y: number; z: number } | null
}
export interface ModelErrorEvent { message: string; url?: string; name?: string }
export interface ModelProgressEvent { percent: number; phase: string }
export interface ValidationCompletedEvent {
  /** Health Score 0–100, or null if not computed. */
  qualityScore: number | null
  errors: number
  warnings: number
  info: number
  /** All issues. Since v1.18.0. */
  total?: number
  /**
   * The model these numbers are about; null for the aggregate of a federated
   * scene (a run the visitor started with several models loaded). Since v1.18.0.
   */
  modelId?: string | null
}
/** A validation began on a model (auto after load, or validate()). Since v1.18.0. */
export interface ValidationStartedEvent { modelId: string }
/** A validation could not run or did not finish — the reason, in English. Since v1.18.0. */
export interface ValidationFailedEvent { modelId: string | null; message: string }
export interface ElementSelectedEvent {
  expressId: number
  modelId: string | null
  ifcType: string
  name: string
  /** The element's IFC GlobalId — map a pick to your own records. Since v1.18.0. */
  globalId?: string | null
}

/** Quantities in SI: metres, square metres, cubic metres, kilograms; null when the model gives none. */
export interface ProductQuantities { length: number | null; area: number | null; volume: number | null; weight: number | null }

/** Outer width x depth x height in metres, and where it came from. */
export interface ProductDimensions { w: number | null; d: number | null; h: number | null; unit: 'm'; source: 'metafield' | 'ifc' | 'bbox' }

/** One row of getProductData(): the elements of one IFC class and type. */
export interface ProductDataType extends ProductQuantities {
  ifcClass: string
  type: string
  count: number
  missingWeight: number
  materials: string[]
  /** "Pset.Property" → value. */
  properties: Record<string, string>
  dimensions: ProductDimensions | null
}

/** What getProductData() returns: specs and quantities of the loaded model(s). */
export interface ProductData {
  elementCount: number
  truncated: boolean
  classes: Array<{ ifcClass: string; count: number }>
  types: ProductDataType[]
  materials: Array<{ name: string; count: number }>
  totals: ProductQuantities & { count: number }
  /** IFC base quantities / psets for a single element, else an oriented box of the geometry. */
  dimensions: ProductDimensions | null
  units: { length: 'm'; area: 'm2'; volume: 'm3'; weight: 'kg' }
  /** IfcSpace schedule per storey (since 1.19); null when the model has no spaces. */
  rooms?: ProductRoomSchedule | null
  /** Classification codes (Uniclass 2015, OmniClass, MasterFormat…) by system (since 1.19); null when none. */
  classifications?: ProductClassifications | null
  /** EPD / carbon indicators the model declares (Pset_EnvironmentalImpact*, manufacturer psets); null when none. */
  sustainability?: ProductSustainability | null
  /** Bill of quantities and a steel table by profile. */
  takeoff?: ProductTakeoff
}

/** Where a takeoff length / weight came from; volume = volume x 7850 (steel only). */
export type ProductTakeoffSource = 'qto' | 'tekla' | 'revit' | 'advance' | 'volume' | 'geometry'

/** One BOQ row: elements of one class, type, material, steel profile and storey. SI units. */
export interface ProductTakeoffRow extends ProductQuantities {
  key: string
  ifcClass: string
  type: string
  material: string | null
  profile: string | null
  storey: string | null
  count: number
  /** Elements of the row with no value for each quantity. */
  missing: { length: number; area: number; volume: number; weight: number }
  sources: { length: ProductTakeoffSource[]; weight: ProductTakeoffSource[] }
}

/** Steel parts of one profile: count, metres, kg/m, kg. */
export interface ProductSteelProfileRow {
  /** null: no readable profile. */
  profile: string | null
  count: number
  length: number
  kgPerM: number | null
  weight: number
  missingWeight: number
  missingLength: number
  /** Some weight is volume x 7850. */
  estimated: boolean
}

export interface ProductTakeoff {
  rows: ProductTakeoffRow[]
  steel: ProductSteelProfileRow[]
  totals: ProductQuantities & { count: number }
  /** Rows past the cap (1000) are folded into one "(other)" row, or the element read was truncated. */
  truncated: boolean
  units: { length: 'm'; area: 'm2'; volume: 'm3'; weight: 'kg' }
}

/** One code in getProductData().classifications. */
export interface ProductClassificationEntry {
  system: string
  code: string | null
  title: string | null
  /** Elements carrying this code. */
  count: number
  /** ifc: IfcClassificationReference; pset: a tool parameter such as Revit "Assembly Code". */
  source: 'ifc' | 'pset'
  /** The system was guessed from the code's shape. */
  systemGuessed?: boolean
}

/** One indicator in getProductData().sustainability, as the file declares it (never estimated). */
export interface ProductSustainabilityIndicator {
  key: 'gwp' | 'gwpA1A3' | 'energy' | 'energyRenewable' | 'energyNonRenewable' | 'water' | 'wasteHazardous' | 'wasteNonHazardous' | 'acidification' | 'eutrophication' | 'ozoneDepletion'
  value: number
  unit: string | null
  basis: 'perUnit' | 'element' | 'unknown'
  stage: string | null
  /** ifc: Pset_EnvironmentalImpactIndicators/Values; pset: a manufacturer or LCA-tool parameter. */
  source: 'ifc' | 'pset'
  pset: string
  property: string
  count: number
  varies: boolean
}

export interface ProductSustainability {
  indicators: ProductSustainabilityIndicator[]
  declaredUnit: string | null
  /** url is https-only. */
  epd: { number: string | null; programme: string | null; url: string | null; validUntil: string | null; source: 'ifc' | 'pset' } | null
  materials: string[]
  withData: number
  elements: number
  fromPsets: boolean
  truncated: boolean
}

export interface ProductClassifications {
  systems: Array<{ system: string; edition: string | null; count: number; entries: ProductClassificationEntry[] }>
  classified: number
  elements: number
  fromPsets: boolean
  /** More codes than kept (cap 1000) or the element read was truncated. */
  truncated: boolean
}

/** One IfcSpace in getProductData().rooms. Areas in m², heights in m. */
export interface ProductRoom {
  modelId: string | null
  expressId: number | null
  globalId: string | null
  name: string | null
  longName: string | null
  number: string | null
  label: string
  area: number | null
  /** net / gross: base quantities; pset: a property; geometry: the space's box footprint (an upper bound). */
  areaSource: 'net' | 'gross' | 'pset' | 'geometry' | null
  netArea: number | null
  grossArea: number | null
  height: number | null
  storey: string | null
  /** Guessed from the names. */
  kind: 'bedroom' | 'bathroom' | null
}

export interface ProductRoomTotals { count: number; area: number | null; netArea: number | null; grossArea: number | null }

export interface ProductRoomSchedule {
  storeys: Array<ProductRoomTotals & { name: string | null; elevation: number | null; rooms: ProductRoom[] }>
  totals: ProductRoomTotals
  bedrooms: number
  bathrooms: number
  /** The bedroom / bathroom counts are inferred from room names. */
  inferred: true
  geometryAreas: boolean
  /** More spaces than were read (cap 2000). */
  truncated: boolean
  /** A length unit could not be read; those values were left out rather than taken as metres. */
  unknownUnits: boolean
  units: { area: 'm2'; length: 'm' }
}

export interface ProductDataQuery {
  /** One model; default all loaded. */
  modelId?: string
  /** Properties to keep per type, by name or "Pset.Name"; default Pset_*Common and manufacturer psets. */
  properties?: string[]
  /** Read at most this many elements (default 20000); `truncated` says when it cut. */
  maxElements?: number
}

/** An element as findElements() lists it. Since v1.18.0. */
export interface ElementSummary {
  expressId: number
  modelId: string
  globalId: string | null
  /** e.g. `IFCWINDOW` */
  ifcClass: string | null
  name: string | null
  /** Name of its type, e.g. `'Ventana V-70 practicable'`. */
  typeName: string | null
}

/** What findElements() matches on; every field given must match. Since v1.18.0. */
export interface ElementQuery {
  /** IFC class(es), any case: `'IfcWindow'`, `['IfcDoor', 'IfcWindow']`. */
  ifcClass?: string | string[]
  /** GlobalId(s). */
  globalId?: string | string[]
  /** Case-insensitive part of the element's Name. */
  name?: string
  /** Only this model. */
  modelId?: string
  /** Default 1000. */
  limit?: number
}

/** A loaded model, as returned by getModels(). */
export interface ModelSummary { id: string; fileName: string; elementCount: number }

/**
 * The validation result on screen, returned by getValidation() — null until a
 * run has produced one. With several models it is the aggregate of all.
 */
export interface ValidationSummary {
  qualityScore: number | null
  errors: number
  warnings: number
  info: number
  /** All issues. Since v1.18.0. */
  total?: number
  /**
   * Since v1.18.0. `'done'`: these are the latest numbers. `'running'`: a
   * newer run is under way and these are the previous one's. `'error'`: the
   * latest run failed (`error` says why) and these are the previous one's.
   */
  status?: 'done' | 'running' | 'error'
  /** The model these numbers are about; null for a federated aggregate. Since v1.18.0. */
  modelId?: string | null
  error?: string
}

/** What validate() resolves with: that model's own result. Since v1.18.0. */
export interface ValidationRunResult {
  modelId: string
  /** Health Score 0–100. */
  qualityScore: number | null
  errors: number
  warnings: number
  info: number
  total: number
  durationMs: number
}

/** Where validation stands, at any moment (getValidationStatus()). Since v1.18.0. */
export interface ValidationStatus {
  /** `idle`: nothing validated yet; `running`; `done`; `error`: the last run failed. */
  status: 'idle' | 'running' | 'done' | 'error'
  /** The model validating now, or the one the last run was about. */
  modelId: string | null
  /** 0–100. */
  progress: number
  error: string | null
  /** Runs waiting behind the current one. */
  queued: number
}

/** Per-model stats for dashboard charts (getStats()). */
export interface ModelStats {
  id: string
  fileName: string
  elementCount: number
  fileSize: number
  categories: Array<{ type: string; label: string; count: number }>
}
/** Every tool that can appear on the viewer's panel rail. */
export type PanelName =
  | 'properties' | 'scene' | 'measurement' | 'section' | 'plans'
  | 'map' | 'solar' | 'flood' | 'devices' | 'pointcloud' | 'mesh'

export interface PanelsResult {
  /** The panel currently open, or null when none is. */
  open: PanelName | null
  /**
   * The panels on offer right now — the chrome and the loaded content decide.
   * A tool missing from this list cannot be opened; it is not merely disabled.
   */
  available: { id: PanelName; label: string; open: boolean }[]
}

export interface StatsResult { elementCount: number; models: ModelStats[] }

/** A validation issue for a dashboard table (getIssues()). */
export interface ValidationIssue {
  ruleId: string
  severity: 'error' | 'warning' | 'info'
  expressId: number
  modelId: string | null
  ifcClass: string
  elementName: string
  message: string
  globalId: string | null
  autoFixable: boolean
}
export interface IssuesResult { qualityScore: number | null; total: number; issues: ValidationIssue[] }

/** Result of an IDS (Information Delivery Specification) check. */
export interface IdsSpecResult {
  name: string
  status: 'pass' | 'fail' | 'na'
  applicableCount: number
  passedCount: number
  failedCount: number
  failures: Array<{
    expressId: number
    ifcClass: string
    name: string
    /** IFC GlobalId (22-char GUID) of the failing element, when available (since v1.7.0). */
    globalId?: string | null
    /** Human-readable (English) failure reasons. Stable since v1.5.0. */
    reasons: string[]
    /** Structured machine-readable reasons (additive since v1.5.x). */
    reasonCodes?: Array<{ code: string; params?: Record<string, string | number> }>
  }>
  unsupported: string[]
}
export interface IdsResult {
  title?: string
  score: number
  totalSpecs: number
  passedSpecs: number
  failedSpecs: number
  naSpecs: number
  specs: IdsSpecResult[]
}

// ── EIR / BIM Validation (since v1.7.0) ───────────────────────────────────────
// Editable, data-driven validation profiles (ISO 19650-style). Compiled to IDS
// and run on the same engine, so checkEir returns the same IdsResult shape.

/** Per-rule severity. `ignored` rules are skipped (don't affect the score). */
export type EirSeverity = 'error' | 'warning' | 'info' | 'ignored'
/** Numeric comparison operator for a `numeric` rule. */
export type EirOperator = '>' | '>=' | '<' | '<=' | '='

/**
 * A property value an element must have for a rule to check it — e.g.
 * `{ pset: 'Pset_WindowCommon', property: 'IsExternal', value: 'true' }`.
 * A value the element inherits from its type counts. Booleans are written
 * `'true'` / `'false'`. Since v1.18.0.
 */
export interface EirCondition { pset?: string; property: string; value: string }

/**
 * The built-in profiles checkEir() accepts by id. `builtin-en14351-1` checks
 * the declared performance of EN 14351-1 windows and external doors (wind
 * load, watertightness, acoustics, U-value, g / τv, manufacturer and product
 * code) on standard IFC property sets; type properties count. Since v1.18.0.
 * `builtin-nbs-bos` checks the machine-checkable information clauses of the
 * NBS BIM Object Standard (Pset_<Class>Common + Reference, classification and
 * Uniclass 2015, manufacturer data) per product class. Since v1.19.0.
 */
export type BuiltinEirProfileId =
  | 'builtin-hospital-lod300' | 'builtin-iso19650-delivery' | 'builtin-lod200' | 'builtin-lod400'
  | 'builtin-cobie' | 'builtin-simba21-general' | 'builtin-en14351-1'
  | 'builtin-nbs-bos'

/**
 * A single EIR validation rule. `entity` is the IFC class it applies to;
 * `where` narrows it to the elements with a property value, and `optional`
 * (IDS cardinality) keeps a model without any of them from failing — both
 * since v1.18.0.
 */
export type EirRule =
  & { id?: string; entity: string; predefinedType?: string; where?: EirCondition; optional?: boolean; severity: EirSeverity; message?: string }
  & (
    | { type: 'entityExists' }
    | { type: 'requiredProperty'; pset?: string; property: string }
    | { type: 'requiredPropertySet'; pset: string }
    | { type: 'propertyNotEmpty'; pset?: string; property: string }
    | { type: 'propertyEquals'; pset?: string; property: string; value: string }
    | { type: 'numeric'; pset?: string; property: string; operator: EirOperator; value: number }
    | { type: 'allowedValues'; pset?: string; property: string; values: string[] }
    | { type: 'regex'; target?: 'property' | 'attribute'; pset?: string; property: string; pattern: string }
    | { type: 'classification'; system?: string; value?: string }
  )

/** A complete EIR validation profile. */
export interface EirProfile {
  id?: string
  name: string
  version?: number
  description?: string
  rules: EirRule[]
}

/** One property of an element's or a type's property set. */
export interface IfcPropertyValue {
  /** expressID of the IfcProperty. */
  expressId: number
  name: string
  /** The value; for an enumerated / list / bounded property, its first one. */
  value: string | number | boolean | null
  /** IFC value type, e.g. `IFCTHERMALTRANSMITTANCEMEASURE`, `IFCLABEL`, `IFCBOOLEAN`. */
  type?: string
  /** Unit symbol (`mm`, `W/(m²·K)`): the property's own, else the project's for that measure. */
  unit?: string
  /** Every value of an enumerated / list / bounded property, when it has several. */
  values?: Array<string | number | boolean | null>
  /** In `typeProperties`: the element redefines this property, and its value wins. */
  overridden?: boolean
}

export interface IfcPropertySetData {
  /** expressID of the IfcPropertySet. */
  expressId: number
  name: string
  properties: IfcPropertyValue[]
}

/**
 * Structured IFC data returned by getElement(): attributes, the element's own
 * property sets and quantities, and its TYPE — for a catalogue object
 * (an IfcWindow typed by an IfcWindowType), where the manufacturer's data lives.
 */
export interface IfcElementData {
  /** IFC class, e.g. `IFCWINDOW`. Since v1.18.0. */
  ifcClass?: string | null
  name: string | null
  /** The 22-character IFC GlobalId (always null before v1.18.0). */
  globalId: string | null
  objectType: string | null
  tag: string | null
  storey: string | null
  /** The element's own property sets (IfcRelDefinesByProperties). */
  propertySets: IfcPropertySetData[]
  quantitySets: Array<{ name: string; quantities: Array<{ name: string; value: number | null; quantityType?: string; unit?: string }> }>
  /**
   * The type's property sets (IfcRelDefinesByType → HasPropertySets), the
   * same shape as `propertySets`. Read from IFC4 types and IFC2x3 window and
   * door styles alike. Since v1.18.0 (always empty before).
   */
  typeProperties: IfcPropertySetData[]
  /** Name of the type, e.g. `'Ventana V-70 practicable'`. */
  typeName: string | null
  /** expressID of the type object. Since v1.18.0. */
  typeId?: number | null
  /** IFC class of the type, e.g. `IFCWINDOWTYPE`, `IFCDOORSTYLE`. Since v1.18.0. */
  typeClass?: string | null
  /** GlobalId of the type object. Since v1.18.0. */
  typeGlobalId?: string | null
  /**
   * Element and type property sets merged — what applies to this element.
   * Where both define a property (same set, same name), the element's value
   * wins; `source` says which one each value came from. Since v1.18.0.
   */
  effectivePropertySets?: Array<{ name: string; properties: Array<IfcPropertyValue & { source: 'occurrence' | 'type' }> }>
  [k: string]: unknown
}

export interface Vec3 { x: number; y: number; z: number }

/**
 * A point read off a scan while inspect mode is armed.
 *
 * `sourcePosition` is the point in the FILE's own coordinates — the number a
 * survey record already holds — which is why it travels alongside the scene
 * position rather than instead of it.
 */
export interface PointCloudPickedEvent {
  cloudId: string
  /** Scene metres. */
  position: { x: number; y: number; z: number }
  /** The file's own coordinates, in its own units. */
  sourcePosition: { x: number; y: number; z: number }
  /** ASPRS classification code, when the file carried one. */
  classification: number | null
  /** 0-255, when the file carried intensity. */
  intensity: number | null
  /** Distance from the camera, scene metres. */
  distance: number
}

/**
 * A feature of the OpenStreetMap surroundings, clicked in map mode.
 *
 * CONTEXT, NOT MODEL. Nothing here comes from the delivery: it is neighbourhood
 * data fetched to give the model something to stand in, it is not validated,
 * and it does not export. Treat a height from here as what it usually is — an
 * estimate — which is why `heightEstimated` is not optional.
 */
export interface MapFeaturePickedEvent {
  /** OSM element id, e.g. `way/12345`. */
  id: string
  /** `name` as mapped. Absent on most buildings, and never invented. */
  name?: string
  /** What it is, in one phrase: 'School', 'Train station'. */
  label?: string
  /** Which layer: building, water, green, bridge, tree. */
  featureKind: string
  /** Metres. */
  heightM?: number
  /** True when the height was inferred from tags rather than surveyed. */
  heightEstimated: boolean
  /** Dataset the feature came from, e.g. `osm-overpass`, `overture`. Since FUSION F1. */
  sourceId?: string
  /** Provenance class: observed, reconstructed, attribute-derived, interpolated, procedural, visual-only. */
  provenanceClass?: string
}

// ── Presentation & analysis (since v1.11.0) ─────────────────────────────────

/** A background preset name. */
export type BackgroundPreset = 'studio' | 'white' | 'paper' | 'blueprint' | 'sky'

/**
 * A scene background: a preset name, `'#rrggbb'`, `'#top,#bottom'` (gradient),
 * or `{ top, bottom? }`.
 */
export type BackgroundSpec = BackgroundPreset | string | { preset: BackgroundPreset } | { top: string; bottom?: string }

/**
 * One step of a scrolled story ({@link IfcViewer.bindSteps}): what the viewer
 * shows while `el` is in the middle of the screen. Every field is optional;
 * `run` gets the viewer for anything else.
 */
export interface StoryStep {
  /** The paragraph (or its selector) that drives this step. */
  el: Element | string
  frame?: FrameOptions
  camera?: { position: Vec3; target: Vec3 }
  /** IFC class to isolate; `null` shows everything again. */
  isolate?: string | null
  solar?: SolarOptions
  background?: BackgroundSpec
  run?: (viewer: IfcViewer) => void | Promise<void>
}

/** The background the viewer resolved, as returned by setBackground/getBackground. */
export interface BackgroundState {
  preset: BackgroundPreset | 'custom'
  mode: 'solid' | 'gradient'
  top: string
  bottom: string
}

/** Where the camera is and what it looks at, in scene metres (Y up). */
export interface CameraState {
  position: Vec3
  target: Vec3
  direction: Vec3
  up?: Vec3
  fovDeg: number
}

/** First-person walk mode. */
export interface WalkState {
  active: boolean
  /** Metres per second at a walk. */
  speed: number
}

/** Options for {@link IfcViewer.setSolar}. Omitted fields are left alone. */
export interface SolarOptions {
  /** Start (default) or stop the study. */
  active?: boolean
  /** Site-local date: `'YYYY-MM-DD'`, or `'MM-DD'` for this year. */
  date?: string
  /** Site-local time, `'HH:MM'`. */
  time?: string
  moon?: boolean
  /** Physically-based sky dome. */
  sky?: boolean
  quality?: 'standard' | 'high'
  /**
   * Where the site is, when the IFC does not say. Without it, a model with no
   * georeference is an error — never a silent default city.
   */
  location?: { lat: number; lon: number }
}

export interface SolarState {
  active: boolean
  /** Site-local. */
  date: string
  time: string
  /** IANA zone of the site, e.g. `Europe/Madrid`. */
  timeZone: string
  moon: boolean
  sky: boolean
  quality: 'standard' | 'high'
  /** `source: 'ifc'` is the model's own georeference; `manual` was typed or passed. */
  location: { lat: number; lon: number; source: 'ifc' | 'map' | 'manual' | 'default' } | null
}

/** Options for {@link IfcViewer.setSiteContext}. Omitted fields are left alone. */
export interface SiteContextOptions {
  /** Map mode on (default) or off. */
  enabled?: boolean
  /** 3D terrain relief. */
  terrain?: boolean
  /** OpenStreetMap surroundings: buildings, water, parks, roads… */
  buildings?: boolean
  /** Per-layer switches, e.g. `{ tree: false, water: true }`. */
  layers?: Record<string, boolean>
  /** Facade fidelity of the surroundings. `showcase` adds authored props. */
  detail?: 'simple' | 'detailed' | 'showcase'
  terrainStyle?: 'imagery' | 'shaded' | 'hypsometric' | 'slope' | 'ecosystem'
  /** Terrain vertical exaggeration, 1–3. */
  exaggeration?: number
  /**
   * Underground view, for tunnels, metro stations and buried utilities:
   * `under` goes below the street, where only what lies under it is drawn,
   * `xray` makes the ground see-through, `cut` opens a pit over the model.
   * Either lets the camera orbit below the surface. Default `surface`.
   */
  subsurface?: 'surface' | 'under' | 'xray' | 'cut'
  /**
   * Mark what is under the ground ON the ground, in every mode: a buried
   * model's outline and OpenStreetMap metro lines and tunnels. Default true.
   */
  subsurfaceMarkers?: boolean
  /** Decorative cars and trains. */
  vehicles?: boolean
}

export interface SiteContextState {
  enabled: boolean
  status: string
  terrain: boolean
  buildings: boolean
  buildingsStatus: 'idle' | 'loading' | 'ready' | 'empty' | 'error'
  detail: 'simple' | 'detailed' | 'showcase'
  terrainStyle: string
  exaggeration: number
  subsurface: 'surface' | 'under' | 'xray' | 'cut'
  subsurfaceMarkers: boolean
  /**
   * What the underground view draws from OpenStreetMap, at ESTIMATED depth
   * (OSM maps no depth). Null when nothing is drawn.
   */
  underground: { road: number; rail: number; metro: number; platform: number } | null
  vehicles: boolean
  placement: { lat: number; lon: number; rotationDeg: number; source: string; confidence: 'high' | 'approximate' } | null
  /** Credits for what is on screen. Show them wherever you show the map. */
  attributions: string[]
}

/** One section plane. `offset` is in IFC metres along `axis` (Z = up). */
export interface SectionPlane {
  id: string
  kind: 'axis' | 'face'
  axis: 'x' | 'y' | 'z' | null
  enabled: boolean
  offset: number
  flipped: boolean
  /** The model's extent along the axis — the offsets that cut something. */
  range: { min: number; max: number }
}

export interface SectionsState {
  planes: SectionPlane[]
  box: { enabled: boolean; ranges: Record<'x' | 'y' | 'z', { min: number; max: number }> } | null
  /** Enabled cuts, the box counting as one. */
  active: number
  /** Storeys, for plan cuts — only on getSections(). */
  levels?: Array<{ name: string; y: number }>
}

/** Options for {@link IfcViewer.addSection}. */
export interface AddSectionOptions {
  /** Cut axis in IFC terms. `z` (default) is a plan cut, `x`/`y` are sections. */
  axis?: 'x' | 'y' | 'z'
  /** Where to cut, IFC metres along the axis. Default: mid-model. */
  offset?: number
  /**
   * A plan cut at a storey — its name (case-insensitive) or index from
   * `getSections().levels`. Cuts 1.2 m above that floor. Overrides axis/offset.
   */
  level?: string | number
  /** Keep the other side. */
  flip?: boolean
}

export type MeasureTool = 'distance' | 'path' | 'area' | 'angle' | 'point'

/**
 * One measurement. `value` is always SI — metres, square metres for an area,
 * degrees for an angle — whatever unit the viewer displays; null for a point.
 */
export interface Measurement {
  id: string
  kind: MeasureTool
  /** Set when someone renamed it. */
  name: string | null
  value: number | null
  /** Areas. */
  perimeter?: number
  /** Areas: false when the traced outline is not flat (value is projected). */
  planar?: boolean
  /** Distances, split into IFC axes; `horizontal` is the plan length. */
  components?: { dx: number; dy: number; dz: number; horizontal: number }
  /** Points: coordinates in the model's own IFC frame (or the scene's). */
  coords?: Vec3
  frame?: 'model' | 'scene'
  /** The picked points, scene metres. */
  points: Vec3[]
}

export interface MeasurementsState {
  /** The armed tool, or 'none'. */
  tool: MeasureTool | 'none'
  /** What the viewer displays. `value` is SI regardless. */
  units: 'm' | 'cm' | 'mm' | 'ft'
  items: Measurement[]
}

// ── Tours & presentation director (since v1.12.0) ────────────────────────────

/** The built-in tour templates. */
export type TourTemplate = 'social' | 'client-walkthrough' | 'technical-review'

/** One stop of a host-authored tour. Positions in scene metres (Y up) — take them from getCamera(). */
export interface TourStepInput {
  position: Vec3
  target: Vec3
  caption?: string
  /** Elements (expressIDs) to highlight at this stop. */
  highlight?: number[]
  /** IFC classes to isolate at this stop, e.g. ['IfcWall', 'IfcSlab']. */
  isolate?: string[]
  modelId?: string
}

export interface TourInput {
  title?: string
  steps: TourStepInput[]
}

/**
 * `true` advances at the default pace (6 s per stop); a number is ms per stop
 * (1 500–120 000). The tour ends after the last stop.
 */
export type TourAutoplay = boolean | number

export interface TourState {
  playing: boolean
  title: string | null
  template: TourTemplate | null
  stepIndex: number | null
  total: number
  /** The stops, in the shape playTour() takes — save them to replay the tour later. */
  steps: Array<Required<Omit<TourStepInput, 'modelId' | 'caption'>> & { caption: string | null; modelId: string | null }>
}

export interface TourStepEvent { index: number; total: number; caption: string | null }

/** A built-in director recipe, as getPresentationRecipes() lists it. */
export interface PresentationRecipe {
  id: string
  name: string
  format: 'wide' | 'linkedin' | 'square' | 'reel' | 'tiktok'
  targetSec: number
  style: 'classic' | 'launch' | 'motion'
  look: string | null
  sections: string[]
}

/** Overrides applied on top of a recipe. */
export interface PresentationOptions {
  /** Output shape: `wide` 16:9, `linkedin` 4:5, `square`, `reel` / `tiktok` 9:16. */
  format?: PresentationRecipe['format']
  /** Target length, 5–180 s; the director fits the shots to it. */
  targetSec?: number
  pace?: 'calm' | 'normal' | 'fast'
  /** Opening title card text. */
  title?: string
  /** Closing call to action. */
  cta?: string
  /** Narrated captions on or off. */
  captions?: boolean
  /** `'none'` for a silent video. */
  music?: 'none'
  watermark?: boolean
}

export interface PresentationState {
  open: boolean
  clips: number
  durationSec: number
  width: number
  height: number
}

export interface PresentationVideo {
  /** The encoded file (MP4, or WebM where the browser cannot encode MP4). Transferred, not copied. */
  bytes: ArrayBuffer
  mimeType: string
  sizeBytes: number
}

/** A model exported by exportModel(): built in the visitor's browser. Since v1.19.0. */
export interface ModelFile {
  /** The file bytes. Transferred, not copied. */
  bytes: ArrayBuffer
  mimeType: string
  sizeBytes: number
  /** The model's file name with the new extension, e.g. `chair.glb`. */
  fileName: string
  /** For AR exports: meshes after merging by material, triangles, parts left out by the cap. */
  stats?: { meshes: number; triangles: number; droppedParts: number }
}

/** Options of exportModel(). `ar` and `usdz` since v1.19.0. */
export interface ExportModelOptions {
  /** `glb` (default) or `usdz` (iOS Quick Look; always the AR model). */
  format?: 'glb' | 'usdz'
  modelId?: string
  /**
   * AR model for phones: visible physical elements only (no spaces/openings),
   * one mesh per material, y-up metres, base centre at the origin.
   */
  ar?: boolean
  /** AR only: leave out the smallest parts until the model fits this many triangles. */
  maxTriangles?: number
  /** AR only: keep IfcSite geometry (terrain). Default false. */
  includeSite?: boolean
}

export interface PresentationProgressEvent {
  stage: 'generate' | 'export'
  label?: string
  /** 0–1, or null while indeterminate. */
  progress: number | null
}

// ── Cover Studio & scene groups (since v1.13.0) ──────────────────────────────

/** Quick-start cover recipes: they pick template, format and look, and capture the views they need. */
export type CoverRecipe = 'pinterest' | 'carousel' | 'post' | 'client' | 'board' | 'sheet' | 'story' | 'coordination'

/** The texts a cover template can show. Omitted fields keep what the studio has. */
export interface CoverText {
  title?: string
  subtitle?: string
  client?: string
  location?: string
  date?: string
  studio?: string
  tagline?: string
  concept?: string
  /** Shown as text and, when the template has one, as a QR code. */
  website?: string
}

export interface CoverOptions {
  /** Run a recipe first (it captures the views it needs). */
  recipe?: CoverRecipe
  /** A template id from getCoverOptions(), e.g. 'editorial', 'magazine', 'datasheet'. */
  template?: string
  /** A format id, e.g. 'pinterest', 'instagram', 'linkedin', 'story', 'slide', 'a4', 'board'. */
  format?: string
  /** A palette id, or 'image' / 'image-dark' to take the colours from the render. */
  palette?: string
  text?: CoverText
}

export interface CoverState {
  template: string
  format: string
  palette: string
  mode: 'single' | 'deck' | string
  /** Views captured from the model. */
  shots: number
  /** Pages the export will produce (1 for a single cover). */
  slides: number
  text: Required<CoverText>
}

export interface CoverCatalog {
  recipes: CoverRecipe[]
  templates: string[]
  formats: Array<{ id: string; width: number; height: number; ratio: string }>
  palettes: string[]
}

export interface CoverFile {
  /** The file, transferred (not copied). */
  bytes: ArrayBuffer
  mimeType: string
  sizeBytes: number
  /** Pages in the document the export came from. */
  slides: number
}

/** A group of models (and point clouds) in the scene. */
export interface SceneGroup {
  id: string
  name: string
  /** True for a group someone created — only those can be renamed, deleted or filled. */
  user: boolean
  /** How it was formed: 'user', or the evidence the viewer grouped by (project, site, location, single). */
  basis: string
  modelIds: string[]
  cloudIds: string[]
}

export interface SceneGroupsState {
  groups: SceneGroup[]
  /** Point clouds in no group. */
  looseCloudIds: string[]
}

// ── Scenes and data layers (since v1.17.0) ──────────────────────────────────

/**
 * A scene document (`ifc-viewer-scene` v1): the models, data layers, live
 * device bindings, map and camera of a scene in one JSON. JSON Schema:
 * https://www.ifcvieweronline.eu/schemas/scene-v1.json
 */
export interface SceneDocument {
  $schema?: string
  format: 'ifc-viewer-scene'
  v: 1
  meta: {
    title: string
    description?: string
    author?: string
    license?: string
    tags?: string[]
    place?: { name?: string; lat?: number; lon?: number }
    createdAt?: string
    /** Shown to the visitor when the scene opens. */
    notes?: string[]
  }
  /** http(s) URLs, or same-origin paths starting with "/". */
  models: Array<{ url: string; name?: string }>
  /** Data-layer entries: `{ preset: 'bicing' }`, or full entries as exported. */
  layers: Array<Record<string, unknown>>
  twin: { sources: Array<Record<string, unknown>>; bindings: Array<Record<string, unknown>> } | null
  view: {
    map?: string
    look?: string
    background?: string
    solar?: string
    view?: string
    /** Scene metres, Y up. */
    camera?: { position: [number, number, number]; target: [number, number, number] }
  }
}

/** Something a scene reads from the network — what a publisher must credit. */
export interface SceneSourceInfo {
  kind: 'model' | 'layer' | 'device'
  name: string
  /** `preset:<id>` for a layer that names a preset. */
  url: string
  attribution: string | null
  live: boolean
}

/** What {@link IfcViewer.exportScene} returns. */
export interface SceneExport {
  scene: SceneDocument
  sources: SceneSourceInfo[]
  /** The app's address carrying the scene in its fragment, or null when too big for a link. */
  link: string | null
  /** Models opened from bytes or files: a scene can only carry models by URL. */
  skippedModels: number
  /** Credentials removed from layer URLs (keys never leave the visitor's device). */
  secretsRemoved: number
}

/** A live source from the viewer's catalogue, for {@link IfcViewer.addLayer}. */
export interface LayerPreset {
  id: string
  /** In the viewer's language. */
  name: string
  description: string
  region: string
  kind: 'geojson' | 'gbfs' | 'gtfs-rt' | 'ods' | 'wfs' | 'join'
  url: string
  license: string
  /** Seconds between refreshes; null for data fetched once. */
  intervalS: number | null
  /** What it needs first: the visitor's own key, or a proxy. null = works as is. */
  needs: 'key' | 'proxy' | null
  /** Has data around the scene's site (all true when no site is known). */
  near: boolean
  /** [west, south, east, north], degrees. */
  bbox: [number, number, number, number]
}

/** One of {@link IfcViewer.addLayer}'s three shapes. */
export type AddLayerSpec =
  | { preset: string; name?: string }
  /** GeoJSON (or a GBFS / GTFS-RT / Opendatasoft feed) at a URL with CORS. `live`: refresh it (true, or seconds). */
  | { url: string; name?: string; live?: boolean | number }
  /** A FeatureCollection, as an object or text. WGS84, or a declared CRS the viewer knows. */
  | { geojson: string | Record<string, unknown>; name?: string }
  /** A WFS endpoint with CORS and one feature type (default: the first offered), fetched within `radiusM` (default 1000) of the scene. */
  | { wfs: string; typeName?: string; name?: string; radiusM?: number }

/** A data layer in the scene. */
export interface DataLayerInfo {
  id: string
  name: string
  visible: boolean
  status: 'loading' | 'ready' | 'error'
  error: string | null
  features: number
  geometry: { point: number; line: number; polygon: number }
  /** [west, south, east, north], WGS84. */
  bbox: [number, number, number, number] | null
  live: { enabled: boolean; intervalS: number } | null
  attribution: string | null
  /** Where it reads from (credentials removed); null for pasted data. */
  url: string | null
}

/** A click on a data-layer feature. */
export interface LayerFeaturePickedEvent {
  layerId: string
  layer: string
  featureIndex: number
  featureId: string
  geometry: 'point' | 'line' | 'polygon'
  /** A representative point, [lon, lat] WGS84. */
  lonLat: [number, number] | null
  properties: Record<string, unknown>
}

/** A rule of a data layer or of the twin started or stopped alerting. */
export interface AlertEvent {
  at: number
  kind: 'start' | 'clear'
  /** A data layer's rule, or a twin binding's. */
  from: 'layer' | 'twin'
  /** Layer id, or twin binding id. */
  id: string
  name: string
  ruleId: string
  rule: string
  /** Features or elements alerting; 0 when it clears. */
  count: number
  sample: string[]
}

/** The operational twin: device sources and what each binding shows now. */
export interface TwinState {
  active: boolean
  sources: Array<{
    id: string; name: string; url: string; intervalS: number
    state: 'idle' | 'ok' | 'error'; lastAt: number | null; devices: number; error: string | null
  }>
  bindings: Array<{
    id: string; name: string; sourceId: string; deviceId: string
    /** 'rule' a rule matches · 'stale' reading too old · 'none' no rule matches · 'nodata' nothing read yet. */
    state: 'rule' | 'stale' | 'none' | 'nodata'
    rule: { id: string; name: string; color: string | null } | null
    /** The binding's label field, when it has one. */
    value: string | number | boolean | null
    readAt: number | null
    alerting: boolean
  }>
}

export interface IfcViewerEventMap {
  ready: ReadyEvent
  'model-loaded': ModelLoadedEvent
  'model-error': ModelErrorEvent
  'model-progress': ModelProgressEvent
  'validation-completed': ValidationCompletedEvent
  /** Since v1.18.0. */
  'validation-started': ValidationStartedEvent
  /** Since v1.18.0. */
  'validation-failed': ValidationFailedEvent
  'element-selected': ElementSelectedEvent
  'pointcloud-picked': PointCloudPickedEvent
  'map-feature-picked': MapFeaturePickedEvent
  /** Walk mode turned on or off — by the visitor (G / Esc) or by the host. Since v1.11.0. */
  'walk-changed': WalkState
  /** A measurement was added, removed or renamed. Carries the whole list. Since v1.11.0. */
  'measurements-changed': MeasurementsState
  /** A tour began playing — started by the host or by the visitor. Since v1.12.0. */
  'tour-started': { title: string; total: number; template: TourTemplate | null }
  /** The tour moved to another stop. Since v1.12.0. */
  'tour-step': TourStepEvent
  /** The tour stopped; `completed` when it had reached the last stop. Since v1.12.0. */
  'tour-ended': { completed: boolean }
  /** The director is generating or exporting a presentation. Since v1.12.0. */
  'presentation-progress': PresentationProgressEvent
  /** A feature of a data layer was clicked. Since v1.17.0. */
  'layer-feature-picked': LayerFeaturePickedEvent
  /** A data-layer or twin rule started or stopped alerting. Since v1.17.0. */
  alert: AlertEvent
}

/** Languages the viewer ships with — code + native label, for building a picker. */
export const LANGUAGES: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
  { code: 'pt', label: 'Português' },
  { code: 'it', label: 'Italiano' },
  { code: 'ca', label: 'Català' },
  { code: 'zh', label: '中文' },
  { code: 'ja', label: '日本語' },
  { code: 'th', label: 'ไทย' },
]

type AnyEvent = { source?: string; type?: string; requestId?: string; [k: string]: unknown }
type Listener<T> = (payload: T) => void

// 1.6.0: IDS checking now covers all six IDS 1.0 facets (validated against the
// official buildingSMART test cases) and `checkIds` failures carry an additive
// `reasonCodes` field alongside the stable EN `reasons` strings.
// 1.7.0: `checkEir(profile)` runs editable EIR / BIM Validation profiles (compiled
// to IDS, same engine + result shape); failures now also carry `globalId`.
// 1.8.0: point clouds. Add a LAS/LAZ/COPC/PLY/XYZ scan from bytes (transferred,
// not copied) or a URL, list/remove/clear/show/frame them, drive the shared
// appearance, and arm click-to-read inspection which reports picks through
// `pointcloud-picked`. Two fields there deserve care rather than convenience:
// `declaredCount` vs `pointCount` (what the file holds vs what is resident,
// which differ once `truncated` is set) and `alignment.confidence` (a scan on
// the `local` or `manual` rung was inferred or placed by hand, and must not be
// presented with the authority of an exact map conversion).
// 1.10.0: one inspector for the whole scene. A click on the OpenStreetMap
// surroundings now reports through `map-feature-picked`, alongside the IFC
// `element-selected` and the scan's `pointcloud-picked` — the three things a
// scene here is made of, on three events with the same shape of answer. The
// map event carries `heightEstimated` as a required field on purpose: most OSM
// heights are inferred from storey counts, and one presented as surveyed is the
// kind of number that ends up in somebody's shadow study.
// 1.10.1: scans and meshes load through the viewer's loading queue. The wire
// is unchanged; what a host notices: a failed or cancelled add answers at once
// (it used to hang until the timeout in some cases), `addPointCloudFromUrl`
// no longer sends the raw last URL segment as the name (a signed URL's query
// broke the format detection), and `addMesh*` wait as long as scans do (15
// min) — an import may queue behind a model that is still converting.
// 1.11.0: presentation and analysis. Everything the viewer grew since 1.8 that a
// blog post or a project page wants to drive: the scene background (and
// `background` from the first frame), accent and client skin at runtime, walk
// mode, the camera as data, the sun study, map mode and its surroundings,
// section planes (including a plan cut at a named storey), measurements with
// SI values, and per-model visibility in federated scenes. Two new events:
// `walk-changed`, `measurements-changed`. New boot options `map`, `solar`,
// `moon`, `scans` mirror the URL deep links, so a static page needs no JS.
// 1.12.0: tours and the presentation director. startTour() runs a built-in
// template (social / client walkthrough / technical review); playTour() plays
// a tour the host authored — camera stops with captions, highlights and
// isolation, optionally self-running — and getTour() hands it back in the
// same shape so it can be saved. createPresentation() turns a director recipe
// into a Clip Studio project; exportPresentation() encodes it in the visitor's
// browser and returns the video bytes. Events tour-started / tour-step /
// tour-ended / presentation-progress.
// 1.13.0: Cover Studio and scene groups. createCover() runs a cover recipe
// and/or sets template, format, palette and texts; exportCover() returns the
// PNG / JPEG / PDF / PPTX / ZIP bytes. getGroups() shows how the scene is
// grouped (inferred + user groups); createGroup / renameGroup / deleteGroup /
// assignToGroup edit the user groups; setGroupVisible / isolateGroup /
// frameGroup act on a whole group at once.
// 1.14.0: presentation in articles. ui: 'article' is the canvas alone with a
// tight framing and a page-scrolling wheel; kiosk is now the canvas only, as
// documented. frame() fits the model to `fill` of the frame from any angle;
// options view / fill / wheel set the same from the constructor.
// 1.15.0: the article kit. lazy + poster (nothing loads until wanted, or
// until the figure nears the screen), aspectRatio (no layout shift),
// background: 'auto' (follows the host page's theme), turntable,
// pauseOffscreen, fullscreenButton / toggleFullscreen(), and bindSteps() for
// scrolled stories. isolate(type, { frame: false }) keeps the camera.
// 1.16.0: `layers` boot option (and <ifc-viewer layers="…">) — opens a
// data-layer setup exported from the viewer, mirroring the `?layers=` link.
// 1.17.0: scenes and data. `scene` boot option, openScene() (a URL or a
// document, which travels packed in the frame's address) and exportScene()
// (the scene on screen as a document, its sources and a link). Data layers:
// getLayerPresets(), addLayer({ preset | url | geojson }), getLayers(),
// setLayerVisible(), frameLayer(), removeLayer() — session-only, never the
// visitor's saved layers. getTwin() reads the operational twin. Events:
// `layer-feature-picked` and `alert` (layer and twin rules alike).
// 1.18.0: catalogue objects in a host application. getElement() returns the
// GlobalId and the element's TYPE — typeName, typeProperties (IFC4 types and
// IFC2x3 styles, window/door lining and panel sets), units, and
// effectivePropertySets where the element's own value wins over the type's.
// findElements(), and GlobalIds for getElement() / select() /
// element-selected. validate() runs validation on demand and resolves with
// the Health Score; `validate: true` really validates after each load now,
// with validation-started / -failed events and getValidationStatus(). The
// camera frames small objects: auto-frame after load (`autoFrame`), fit() /
// frame() with a margin, frame({ elementId }), and setView() moves the camera
// again (a no-op since 1.14). ui: 'embed' with `toolbar` / `tools`, whose
// properties panel keeps the picked object in view. checkEir() takes a
// built-in profile id — 'builtin-en14351-1' checks the declared performance
// of EN 14351-1 windows and external doors — and EIR rules gain `where`
// (only elements with a property value) and `optional`. Pinned builds at
// /sdk/<version>/.
// 1.22.0: `IfcCloud` signs customers of IFC Viewer Online in from your own page
// (OAuth with PKCE: no secret, no password) and lists, downloads, opens and
// stores their models. `addFiles()` takes whatever the user picked or dropped —
// IFC, scans, 3D models with their textures, GeoJSON, IDS — and answers for
// each file.
// 1.23.0: `map: ['under']` and `subsurface: 'under'` open the map below the street.
const SDK_VERSION = '1.23.0'
const DEFAULT_LOAD_TIMEOUT = 120_000
const REQUEST_TIMEOUT = 30_000
const FALLBACK_LANGUAGES = LANGUAGES.map((l) => l.code)

/** The message envelope's own fields, off an event payload. */
function stripEnvelope(data: AnyEvent): Record<string, unknown> {
  const { source: _s, type: _t, requestId: _r, ...rest } = data
  return rest
}

/**
 * A scene document packed for `#scene=`: deflate-raw, base64url — the same
 * encoding the viewer's Share → Digital-twin scene writes. Null when it is
 * longer than a link should be.
 */
export async function packScene(doc: SceneDocument, maxChars = 16_000): Promise<string | null> {
  const json = new TextEncoder().encode(JSON.stringify(doc))
  const source = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(json); c.close() } })
  const reader = source.pipeThrough(new CompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>).getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const c of chunks) { bytes.set(c, at); at += c.length }
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  const out = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return out.length <= maxChars ? out : null
}

function resolveDefaultBaseUrl(): string {
  // This module lives at <app>/sdk/ifc-viewer.es.js or, pinned, at
  // <app>/sdk/<version>/ifc-viewer.es.js → the app is the parent of sdk/.
  try {
    return appBaseUrlFor(import.meta.url)
  } catch {
    return '/'
  }
}

function safeOrigin(url: string): string {
  try { return new URL(url).origin } catch { return '' }
}

function toArrayBuffer(bytes: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (bytes instanceof ArrayBuffer) return bytes
  if (bytes instanceof Uint8Array) {
    return bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.slice().buffer
  }
  throw new TypeError('IfcViewer: expected an ArrayBuffer or Uint8Array')
}

/** A URL made safe to put inside CSS url("…"). */
function cssUrl(u: string): string {
  return u.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))
}

/** Parse `rgb(a)` into [r, g, b, a] (0–255, alpha 0–1); null when it is not one. */
function parseRgb(c: string): [number, number, number, number] | null {
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/.exec(c)
  if (!m) return null
  const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
  return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), a]
}

/**
 * Is the page around `el` light? The first opaque background up the tree
 * decides (a dark card on a light page is dark); with none, the colour scheme.
 */
function hostIsLight(el: HTMLElement): boolean {
  let node: HTMLElement | null = el
  while (node) {
    const rgb = parseRgb(getComputedStyle(node).backgroundColor)
    if (rgb && rgb[3] > 0.5) {
      const [r, g, b] = rgb.map((v) => v / 255)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5
    }
    node = node.parentElement
  }
  return !(window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)
}

function px(v: number | string | undefined, fallback: string): string {
  if (v == null) return fallback
  return typeof v === 'number' ? `${v}px` : v
}

interface PendingLoad {
  resolve: (e: ModelLoadedEvent) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout> | null
}

/**
 * One loaded scan, as `listPointClouds` reports it.
 *
 * Two fields carry meaning that is easy to get wrong, so they are named apart
 * rather than collapsed:
 *
 * - `pointCount` is what is RESIDENT in the viewer. `declaredCount` is what the
 *   file says it holds. They differ when `truncated` is true, because the parse
 *   stopped at the point budget. Showing pointCount as "the size of the scan"
 *   would understate the survey.
 * - `alignment.confidence` says how much to trust the placement. A scan on the
 *   `local` or `manual` rung was positioned by inference or by hand; presenting
 *   it with the authority of an `exact` map conversion would be a lie your
 *   users could act on.
 */
export interface PointCloudInfo {
  id: string
  fileName: string
  format: 'las' | 'laz' | 'copc' | 'ply' | 'xyz'
  status: 'parsing' | 'ready' | 'error'
  /** Points resident in the viewer right now. */
  pointCount: number
  /** Points the file's header declares, when it declares any. */
  declaredCount: number | null
  /** True when the parse stopped at the budget — the file holds more. */
  truncated: boolean
  visible: boolean
  /** EPSG code the scan declares, or null. */
  crs: string | null
  /**
   * Which axis the SOURCE treats as up, and where that came from.
   *
   * `declared` means the format states it — LAS and its relatives define Z as
   * elevation. `assumed` means it was inferred from the shape of the scan,
   * because PLY, PCD and text say nothing at all; a host showing scans from
   * phones or photogrammetry should expect this and may want to offer the
   * correction itself. `user` means someone already corrected it.
   */
  upAxis: 'y' | 'z'
  upAxisSource: 'declared' | 'assumed' | 'user'
  /** The manual placement on top of the derived alignment. */
  placement: PointCloudPlacement
  alignment: {
    rung: 'map-conversion' | 'shared-crs' | 'geographic' | 'local' | 'manual'
    confidence: 'exact' | 'high' | 'approximate' | 'manual'
  } | null
}

/**
 * A manual correction applied ON TOP of the alignment the viewer derived, never
 * folded into it — so re-running the alignment cannot silently discard the
 * user's work, and the two can always be told apart.
 *
 * `pitchDeg` and `rollDeg` are levelling, clamped to ±45°. They exist because
 * yaw alone cannot fix a scan that arrived lying on its side or captured
 * off-level, which handheld scanning does constantly.
 */
export interface PointCloudPlacement {
  /** Scene metres. */
  x: number
  y: number
  z: number
  /** Degrees about scene +Y. */
  yawDeg: number
  /** Degrees about scene +X and +Z. Levelling only, ±45. */
  pitchDeg: number
  rollDeg: number
  /** Uniform multiplier, 1 = none. */
  scaleMul: number
}

/** Appearance controls shared by every loaded scan. */
export interface PointCloudDisplayOptions {
  pointSize?: number
  attenuate?: boolean
  opacity?: number
  colorMode?: 'rgb' | 'intensity' | 'elevation' | 'classification' | 'flat'
  flatColor?: number
  /** 0.05-1. Fraction of the render budget to use. */
  density?: number
  /** 0-1. Hides points below this confidence, for files that carry one. */
  confidenceThreshold?: number
  round?: boolean
}

/** What an imported model brought with it. Drives the triangle budget too. */
export interface MeshStats {
  meshes: number
  triangles: number
  materials: number
  textures: number
  /** Estimated from image dimensions, not from file size. */
  textureBytes: number
}

/**
 * One imported 3D model, as `listMeshes` reports it.
 *
 * Read `unitSource` and `upAxisSource` before trusting the two values above
 * them. Neither GLB, glTF nor OBJ records a coordinate system, and only glTF
 * records an orientation — so `unitScale` is ALWAYS inferred unless someone set
 * it, and `upAxis` is inferred for OBJ. Presenting either as fact is how a model
 * ends up a thousand times too big with nobody questioning it.
 */
export interface MeshInfo {
  id: string
  fileName: string
  format: 'glb' | 'gltf' | 'obj'
  status: 'loading' | 'ready' | 'error'
  visible: boolean
  stats: MeshStats
  /** Source unit → metre. 1, 0.01, 0.001 or 0.3048. */
  unitScale: number
  unitSource: 'assumed' | 'user'
  upAxis: 'y' | 'z'
  /** 'declared' only for glTF, whose specification mandates Y-up. */
  upAxisSource: 'declared' | 'assumed' | 'user'
  placement: PointCloudPlacement
}

/** One file of an import: the model itself, or something it references. */
export interface MeshFileInput {
  name: string
  bytes: ArrayBuffer
}

/** What `addFiles()` did with one file. `part`: a texture or .bin used by a 3D model of the same selection. */
export type AddedFile = { name: string } & (
  | { ok: true; kind: 'model'; model: ModelLoadedEvent }
  | { ok: true; kind: 'pointcloud' | 'mesh'; id: string }
  | { ok: true; kind: 'layer'; layer: DataLayerInfo }
  | { ok: true; kind: 'ids'; ids: IdsResult }
  | { ok: true; kind: 'part' }
  | { ok: false; error: Error }
)

const extension = (name: string): string => /\.([^.]+)$/.exec(name)?.[1].toLowerCase() ?? ''
const FILE_KINDS: Record<string, 'model' | 'pointcloud' | 'mesh' | 'layer' | 'ids'> = {
  ifc: 'model', las: 'pointcloud', laz: 'pointcloud', ply: 'pointcloud', pcd: 'pointcloud', xyz: 'pointcloud', pts: 'pointcloud', asc: 'pointcloud', txt: 'pointcloud',
  glb: 'mesh', gltf: 'mesh', obj: 'mesh', geojson: 'layer', ids: 'ids',
}
const kindOf = (name: string) => FILE_KINDS[extension(name)]
const MESH_PARTS = new Set(['bin', 'mtl', 'png', 'jpg', 'jpeg', 'webp', 'ktx2'])

export class IfcViewer {
  /** Languages the viewer ships with (code + native label). */
  static readonly LANGUAGES = LANGUAGES
  /** Just the language codes, for convenience. */
  static readonly SUPPORTED_LANGUAGES = FALLBACK_LANGUAGES

  /** Create a viewer and resolve once it is ready to accept commands. */
  static async create(target: string | HTMLElement, options: IfcViewerOptions = {}): Promise<IfcViewer> {
    const v = new IfcViewer(target, options)
    await v.whenReady()
    return v
  }

  readonly version = SDK_VERSION
  readonly iframe: HTMLIFrameElement
  /** The box the article kit draws around the frame (poster, aspect ratio, expand button), if any. */
  readonly box: HTMLDivElement | null = null
  private src: string
  private activated = false
  private mountEl: HTMLElement | null = null
  private activationQueue: Array<() => void> = []
  private posterEl: HTMLDivElement | null = null
  private cleanups: Array<() => void> = []

  private readonly baseUrl: string
  private readonly appOrigin: string
  private opts: IfcViewerOptions
  private readonly loadTimeout: number

  private _ready = false
  private languages: string[] = []
  private readyResolvers: Array<() => void> = []
  // Correlate each load with the iframe's echoed requestId so app-initiated loads
  // (URL param, in-iframe upload) never resolve a host add() promise.
  private readonly pending = new Map<string, PendingLoad>()
  // Generic query (request/response) correlation, keyed by requestId.
  private readonly requests = new Map<string, { resolve: (v: unknown) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }>()
  // Serialize loads so they land in call order and each add() settles before
  // the next is sent. The viewer itself queues concurrent loads (it no longer
  // rejects a second one), so this is about predictable ordering for hosts.
  private loadChain: Promise<unknown> = Promise.resolve()
  private reqCounter = 0
  private listeners = new Map<keyof IfcViewerEventMap, Set<Listener<never>>>()
  private disposed = false

  constructor(target: string | HTMLElement, options: IfcViewerOptions = {}) {
    const mount = typeof target === 'string'
      ? document.querySelector<HTMLElement>(target)
      : target
    if (!mount) throw new Error(`IfcViewer: mount target not found: ${String(target)}`)

    this.opts = options
    this.baseUrl = options.baseUrl ?? resolveDefaultBaseUrl()
    this.loadTimeout = options.loadTimeout ?? DEFAULT_LOAD_TIMEOUT

    this.mountEl = mount
    const src = this.buildSrc()
    this.appOrigin = safeOrigin(src)

    const iframe = document.createElement('iframe')
    iframe.style.border = '0'
    iframe.setAttribute('allow', 'fullscreen')
    iframe.setAttribute('loading', 'lazy')
    iframe.title = options.title ?? 'IFC model viewer'
    if (options.className) iframe.className = options.className
    this.iframe = iframe
    this.src = src

    // The article kit wraps the frame in a box it can size, cover and expand.
    // Without any of it the iframe goes in bare, exactly as before.
    const kit = !!(options.lazy || options.poster || options.aspectRatio || options.fullscreenButton)
    if (kit) {
      const box = document.createElement('div')
      box.className = 'ifcv-figure'
      Object.assign(box.style, {
        position: 'relative', overflow: 'hidden', width: px(options.width, '100%'),
        background: '#0d0d10', borderRadius: 'inherit',
      })
      if (options.aspectRatio) box.style.aspectRatio = options.aspectRatio
      else box.style.height = px(options.height, '100%')
      Object.assign(iframe.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' })
      box.appendChild(iframe)
      mount.appendChild(box)
      this.box = box
      if (options.poster || options.lazy) this.mountPoster(box)
      if (options.fullscreenButton) this.mountFullscreenButton(box)
    } else {
      iframe.style.width = px(options.width, '100%')
      iframe.style.height = px(options.height, '100%')
      mount.appendChild(iframe)
    }

    if (options.lazy === 'visible' && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); this.activate() }
      }, { rootMargin: '300px 0px' })
      io.observe(this.box ?? iframe)
      this.cleanups.push(() => io.disconnect())
    } else if (!options.lazy) {
      this.activate()
    }

    const pauseOffscreen = options.pauseOffscreen ?? options.ui === 'article'
    if (pauseOffscreen && typeof IntersectionObserver !== 'undefined') {
      let wasVisible = true
      const io = new IntersectionObserver((entries) => {
        const visible = entries.some((e) => e.isIntersecting)
        if (visible === wasVisible) return
        wasVisible = visible
        if (this._ready) this.post({ type: 'ifcviewer:set-paused', paused: !visible })
      })
      io.observe(this.box ?? iframe)
      this.cleanups.push(() => io.disconnect())
    }

    if (options.background === 'auto') this.watchHostTheme(mount)

    window.addEventListener('message', this.onMessage)

    if (options.onReady)       this.on('ready', options.onReady)
    if (options.onModelLoaded) this.on('model-loaded', options.onModelLoaded)
    if (options.onModelError)  this.on('model-error', options.onModelError)
    if (options.onProgress)    this.on('model-progress', options.onProgress)

    if (options.model) void this.addFromUrl(options.model)
  }

  // ── Article kit (since v1.15.0) ────────────────────────────────────────────

  /**
   * Boot the viewer now (with `lazy`, what the poster's button does). Calls
   * made before were queued and run once it is ready. Safe to call twice.
   */
  activate(): void {
    if (this.activated || this.disposed) return
    this.activated = true
    this.iframe.src = this.src
    if (this.posterEl) {
      const btn = this.posterEl.querySelector('button')
      if (btn) { btn.disabled = true; btn.textContent = '…' }
    }
    this.activationQueue.splice(0).forEach((fn) => fn())
  }

  /** True once the viewer has been asked to boot. */
  get isActive(): boolean { return this.activated }

  /**
   * Expand the figure to the whole screen, or back. Uses the box the article
   * kit draws (so the expand button stays), else the iframe itself.
   */
  async toggleFullscreen(): Promise<void> {
    const el = this.box ?? this.iframe
    if (document.fullscreenElement) await document.exitFullscreen()
    else await el.requestFullscreen()
  }

  /**
   * A slow idle orbit (degrees per second; `false` stops it). It stops at the
   * visitor's first touch and never runs under prefers-reduced-motion.
   */
  setTurntable(enabled: boolean | number = true): Promise<{ active: boolean; speed: number }> {
    const speed = typeof enabled === 'number' ? enabled : 6
    return this.request('ifcviewer:set-turntable', { enabled: enabled !== false && speed > 0, speed })
  }

  /** Stop or resume painting frames. `pauseOffscreen` does this for you. */
  setPaused(paused: boolean): Promise<{ paused: boolean }> {
    return this.request('ifcviewer:set-paused', { paused })
  }

  /**
   * Scrollytelling: bind steps of a story to paragraphs of your page. While a
   * step's element crosses the middle of the screen the viewer frames, isolates,
   * moves the sun or runs whatever the step says. Returns a function that
   * unbinds. The first step is applied once the viewer is ready.
   *
   * ```js
   * viewer.bindSteps([
   *   { el: '#intro', frame: { view: 'iso' } },
   *   { el: '#walls', isolate: 'IfcWall', frame: { azimuth: 200, elevation: 20 } },
   *   { el: '#sun', isolate: null, solar: { active: true, time: '19:30' } },
   * ])
   * ```
   */
  bindSteps(steps: StoryStep[], options: { rootMargin?: string } = {}): () => void {
    if (typeof IntersectionObserver === 'undefined' || steps.length === 0) return () => undefined
    const els = steps.map((s) => (typeof s.el === 'string' ? document.querySelector(s.el) : s.el))
    let current = -1
    const apply = async (i: number): Promise<void> => {
      if (i === current) return
      current = i
      const s = steps[i]
      // Ready AND every queued load in: framing an empty scene frames nothing.
      await this.whenReady()
      await this.loadChain
      if (this.disposed || current !== i) return
      try {
        // The step's own shot wins: isolating must not fly the camera too.
        if (s.isolate !== undefined) this.isolate(s.isolate ?? undefined, { frame: !s.frame && !s.camera })
        if (s.background !== undefined) await this.setBackground(s.background)
        if (s.solar) await this.setSolar(s.solar)
        if (s.camera) await this.lookAt(s.camera.position, s.camera.target)
        else if (s.frame) await this.frame(s.frame)
        if (s.run) await s.run(this)
      } catch (err) {
        console.warn('IfcViewer.bindSteps: step', i, 'failed:', err)
      }
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const i = els.indexOf(e.target)
        if (i >= 0) void apply(i)
      }
    }, { rootMargin: options.rootMargin ?? '-45% 0px -45% 0px' })
    els.forEach((el) => { if (el) io.observe(el) })
    // Something to look at before the reader reaches the first paragraph.
    void apply(0)
    const unbind = (): void => io.disconnect()
    this.cleanups.push(unbind)
    return unbind
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /** True once the iframe viewer has signalled readiness. */
  get isReady(): boolean { return this._ready }

  /** Resolves when the viewer is ready to accept commands. */
  whenReady(): Promise<void> {
    if (this._ready) return Promise.resolve()
    return new Promise<void>((resolve) => this.readyResolvers.push(resolve))
  }

  /** Load IFC bytes from the host app. Resolves once the model is rendered. */
  add(name: string, bytes: ArrayBuffer | Uint8Array): Promise<ModelLoadedEvent> {
    const buffer = toArrayBuffer(bytes)
    return this.enqueueLoad((requestId) =>
      this.post({ type: 'ifcviewer:load-bytes', requestId, name, bytes: buffer }, [buffer]),
    )
  }

  /** Load a model from a public (CORS-enabled) URL. */
  addFromUrl(url: string, name?: string): Promise<ModelLoadedEvent> {
    return this.enqueueLoad((requestId) =>
      this.post({ type: 'ifcviewer:load', requestId, url, name }),
    )
  }

  /**
   * Load whatever the user picked or dropped (since v1.22.0): IFC models, scans
   * (LAS, LAZ, PLY, PCD, XYZ, PTS, ASC, TXT), 3D models (GLB, glTF, OBJ — pick
   * their .bin, .mtl and textures too), GeoJSON layers and IDS requirements.
   *
   * One after another, and one that fails does not stop the rest: the answer
   * has a result for every file, in the order they were given.
   *
   * ```js
   * input.onchange = async () => {
   *   const results = await viewer.addFiles(input.files)
   *   for (const r of results) if (!r.ok) showError(r.name, r.error.message)
   * }
   * ```
   */
  async addFiles(files: Iterable<File> | ArrayLike<File>): Promise<AddedFile[]> {
    const list = Array.from(files as ArrayLike<File>)
    const companions = list.filter((f) => MESH_PARTS.has(extension(f.name)))
    const meshes = list.filter((f) => kindOf(f.name) === 'mesh')
    const out: AddedFile[] = []
    for (const f of list) {
      const name = f.name, kind = kindOf(name)
      try {
        if (kind === 'model') out.push({ name, ok: true, kind, model: await this.add(name, await f.arrayBuffer()) })
        else if (kind === 'pointcloud') out.push({ name, ok: true, kind, id: await this.addPointCloud(name, await f.arrayBuffer()) })
        else if (kind === 'mesh') {
          // Each model gets its own copy of the shared parts: the buffers are handed over.
          const parts = extension(name) === 'glb' ? [f] : [f, ...companions]
          out.push({ name, ok: true, kind, id: await this.addMesh(await Promise.all(parts.map(async (p) => ({ name: p.name, bytes: await p.arrayBuffer() })))) })
        } else if (kind === 'layer') out.push({ name, ok: true, kind, layer: await this.addLayer({ geojson: await f.text(), name: name.replace(/\.[^.]+$/, '') }) })
        else if (kind === 'ids') out.push({ name, ok: true, kind, ids: await this.checkIds(await f.text()) })
        else if (companions.includes(f) && meshes.length) out.push({ name, ok: true, kind: 'part' })
        else throw new Error(`${name}: this kind of file cannot be loaded`)
      } catch (e) {
        out.push({ name, ok: false, error: e instanceof Error ? e : new Error(String(e)) })
      }
    }
    return out
  }

  /**
   * Select + frame an element by its IFC expressID, or by its GlobalId (a
   * 22-character string, since v1.18.0) — which also finds its model.
   */
  select(element: number | string, modelId?: string): void {
    this.send({ type: 'ifcviewer:select', ...(typeof element === 'string' ? { globalId: element } : { expressId: element }), modelId })
  }

  /** Isolate a category by IFC class (e.g. "IfcWall"); omit to clear. */
  isolate(ifcType?: string, options: { frame?: boolean } = {}): void {
    // frame: false (v1.15) keeps the camera where it is — for a story step
    // that sets its own shot right after.
    this.send({ type: 'ifcviewer:isolate', ifcType, ...(options.frame === false ? { frame: false } : {}) })
  }

  /**
   * Frame the active model from the current angle, with a margin (it fills
   * about 80 % of the frame) — small models included. Since v1.18.0 it no
   * longer fits the model edge to edge.
   */
  fit(): void { this.send({ type: 'ifcviewer:fit' }) }

  /** Reset the camera to its default position. */
  reset(): void { this.send({ type: 'ifcviewer:reset' }) }

  /**
   * Fly to a named view of the scene — `'iso'`, `'front'`, `'back'`,
   * `'left'`, `'right'`, `'top'`, `'bottom'` — with the whole scope in frame
   * (its bounding sphere plus a margin). Fire-and-forget; use
   * {@link IfcViewer.frame} to await the move or frame tighter. (Between
   * v1.14.0 and v1.17.0 this sent the command but the viewer ignored it.)
   */
  setView(view: CameraView, scope?: CameraScope): void {
    this.send({ type: 'ifcviewer:view', preset: view, ...(scope ? { scope } : {}) })
  }

  /**
   * Frame the scene for presentation (v1.14): the model FILLS the frame.
   *
   * `fill` is the share of the frame the model takes on its tighter axis
   * (0.2–0.98, default 0.85), fitted to the box's corners rather than its
   * bounding sphere. `azimuth` / `elevation` (degrees) look from any angle;
   * they default to the `view` preset's own. Resolves once the camera is set.
   *
   * An element (v1.18): `frame(67, modelId)` or `frame({ elementId: 67 })`
   * frames that element — from the current angle unless a view or angles
   * are given — and rejects when the element is not in the model.
   *
   * ```js
   * await viewer.frame({ view: 'iso', fill: 0.9 })
   * await viewer.frame({ azimuth: 200, elevation: 35, animate: false })
   * await viewer.frame(67, modelId)                       // one element
   * await viewer.frame({ elementId: 67, view: 'front' })
   * ```
   */
  frame(options?: FrameOptions): Promise<{ scope: CameraScope | 'element' }>
  frame(elementId: number, modelId?: string, options?: Omit<FrameOptions, 'elementId' | 'modelId'>): Promise<{ scope: CameraScope | 'element' }>
  frame(target: FrameOptions | number = {}, modelId?: string, more: FrameOptions = {}): Promise<{ scope: CameraScope | 'element' }> {
    const options: FrameOptions = typeof target === 'number' ? { ...more, elementId: target, modelId } : target
    const { view, scope, fill, azimuth, elevation, animate, elementId } = options
    if (elementId !== undefined) {
      return this.request<{ scope: 'element' }>('ifcviewer:view', {
        elementId,
        ...(options.modelId ? { modelId: options.modelId } : {}),
        ...(view ? { preset: view } : {}),
        ...(fill !== undefined ? { fill } : {}),
        ...(azimuth !== undefined ? { azimuth } : {}),
        ...(elevation !== undefined ? { elevation } : {}),
        ...(animate !== undefined ? { animate } : {}),
      })
    }
    return this.request<{ scope: CameraScope }>('ifcviewer:view', {
      preset: view ?? 'iso',
      ...(scope ? { scope } : {}),
      fill: fill ?? 0.85,
      ...(azimuth !== undefined ? { azimuth } : {}),
      ...(elevation !== undefined ? { elevation } : {}),
      ...(animate !== undefined ? { animate } : {}),
    })
  }

  /** Change the UI language at runtime (no-ops for unsupported codes). */
  setLanguage(lang: string): void { this.send({ type: 'ifcviewer:set-language', lang }) }

  /** Remove all loaded models from the scene. */
  clear(): void { this.send({ type: 'ifcviewer:clear' }) }

  /** Restore full visibility (clear hidden elements + category/element isolation). */
  showAll(): void { this.send({ type: 'ifcviewer:show-all' }) }

  /**
   * Language codes the viewer supports. Reflects what the iframe advertised on
   * `ready`; falls back to the bundled list before then. See `IfcViewer.LANGUAGES`
   * for code + native label pairs to build a picker.
   */
  getLanguages(): string[] {
    return this.languages.length ? this.languages.slice() : FALLBACK_LANGUAGES.slice()
  }

  // ── Queries (request → response) ───────────────────────────────────────────

  /** List the models currently loaded in the scene. */
  getModels(): Promise<ModelSummary[]> {
    return this.request<ModelSummary[]>('ifcviewer:get-models')
  }

  /**
   * Fetch an element's IFC data — by expressID, or by GlobalId — or null when
   * there is no such element:
   * attributes (with the GlobalId), its own property sets and quantities,
   * and its type's — `typeName`, `typeProperties` — with units. For a
   * catalogue object the type is where the manufacturer's data lives; read
   * `effectivePropertySets` for what applies to this element (its own value
   * wins where both define a property).
   *
   * ```js
   * const el = await viewer.getElement(67, modelId)
   * const u = el.typeProperties.find((s) => s.name === 'Pset_WindowCommon')
   *   ?.properties.find((p) => p.name === 'ThermalTransmittance')   // { value: 1.2, unit: 'W/(m²·K)' }
   * ```
   */
  getElement(element: number | string, modelId?: string): Promise<IfcElementData | null> {
    // A string is a GlobalId (since v1.18.0): unique, so it also finds the model.
    return this.request<IfcElementData | null>('ifcviewer:get-element',
      typeof element === 'string' ? { globalId: element, modelId } : { expressId: element, modelId })
  }

  /**
   * Find elements by IFC class, GlobalId and/or name across the loaded models
   * — for a page that knows its product as "the window" or by its GlobalId,
   * not by the file's expressIDs. Each hit carries what getElement(), select()
   * and frame() take. Since v1.18.0.
   *
   * ```js
   * const [win] = await viewer.findElements({ ifcClass: 'IfcWindow' })
   * const data = await viewer.getElement(win.expressId, win.modelId)
   * ```
   */
  findElements(query: ElementQuery = {}): Promise<ElementSummary[]> {
    return this.request<ElementSummary[]>('ifcviewer:find-elements', { ...query })
  }

  /**
   * Specs and quantities of the loaded model(s) for a product page: counts per
   * IFC class, one row per type with key properties, materials, and length /
   * area / volume / weight (base quantities, then authoring-tool psets, then
   * volume x 7850 for steel only). Read in batches inside the viewer.
   *
   * ```js
   * const data = await viewer.getProductData({ properties: ['FireRating'] })
   * ```
   */
  getProductData(query: ProductDataQuery = {}): Promise<ProductData> {
    return this.request<ProductData>('ifcviewer:get-product-data', { ...query }, 120_000)
  }

  /**
   * The validation result on screen, or null.
   *
   * - Before any run has produced a result — including while the FIRST run
   *   is still going, and after it failed — `null`. Ask
   *   {@link IfcViewer.getValidationStatus} which of those it is.
   * - After a run: `{ qualityScore, errors, warnings, info, total, status:
   *   'done', modelId }`. With several models, the aggregate of all
   *   (`modelId: null`); `validate(modelId)` gives one model's own numbers.
   * - While a newer run is going: the previous numbers, `status: 'running'`.
   * - After a newer run failed: the previous numbers, `status: 'error'`, `error`.
   */
  getValidation(): Promise<ValidationSummary | null> {
    return this.request<ValidationSummary | null>('ifcviewer:get-validation')
  }

  /**
   * Validate a model now — default the active one — and resolve with ITS
   * result: the Health Score and the issue counts. Waits for loads still in
   * flight and for any validation already running, so `add()` then
   * `validate()` needs no await in between. Emits `validation-started` and
   * `validation-completed` (or `validation-failed`, and the promise rejects
   * with the reason: no model, unknown id, model data unavailable,
   * cancelled, or the validator's own error). A model validated before
   * resolves from the cached result unless `force` is set. Since v1.18.0.
   *
   * ```js
   * await viewer.add('V-70-PR.ifc', bytes)
   * const { qualityScore, errors } = await viewer.validate()
   * ```
   */
  async validate(modelId?: string, options: { force?: boolean } = {}): Promise<ValidationRunResult> {
    await this.loadChain
    return this.request<ValidationRunResult>('ifcviewer:validate', {
      ...(modelId ? { modelId } : {}),
      ...(options.force ? { force: true } : {}),
    }, 10 * 60_000)
  }

  /** Where validation stands right now: idle, running (with progress), done or error. Since v1.18.0. */
  getValidationStatus(): Promise<ValidationStatus> {
    return this.request<ValidationStatus>('ifcviewer:get-validation-status')
  }

  /** Capture the current 3D view as a PNG data URL. */
  screenshot(): Promise<string> {
    return this.request<string>('ifcviewer:screenshot')
  }

  /** Aggregate model stats (element counts per category) for dashboard charts. */
  getStats(): Promise<StatsResult> {
    return this.request<StatsResult>('ifcviewer:get-stats')
  }

  /**
   * Validation issues for a dashboard table. Optionally filter by severity or
   * by model (`modelId`, since v1.18.0) and cap the count.
   */
  getIssues(opts: { severity?: 'error' | 'warning' | 'info'; limit?: number; modelId?: string } = {}): Promise<IssuesResult> {
    return this.request<IssuesResult>('ifcviewer:get-issues', opts)
  }

  // ── Point clouds ────────────────────────────────────────────────────────────
  // Requires the host build to enable them (VITE_FEATURE_POINTCLOUD); every call
  // rejects with a clear reason when it does not. Scans are parsed in the
  // visitor's browser exactly like an IFC — nothing is uploaded.

  /**
   * Add a scan from bytes. LAS, LAZ, COPC, PLY and delimited text (.xyz/.pts/
   * .csv). Resolves with the new cloud's id.
   *
   * The buffer is TRANSFERRED, not copied, so it is neutered in the caller
   * afterwards — that is what makes handing over a multi-gigabyte scan free.
   * The generous timeout is deliberate: a large file legitimately parses for
   * minutes, and a wrapper that gives up before the parser has any hope of
   * finishing would report failure on a working load.
   */
  addPointCloud(fileName: string, bytes: ArrayBuffer | Uint8Array): Promise<string> {
    const buffer = toArrayBuffer(bytes)
    return this.request<{ cloudId: string }>(
      'ifcviewer:add-pointcloud', { name: fileName, bytes: buffer }, 15 * 60_000, [buffer],
    ).then((r) => r.cloudId)
  }

  /**
   * Add a scan the viewer fetches itself. The URL must allow CORS. Without a
   * `fileName` the viewer names the scan from the URL's path — a signed URL's
   * query is never part of the name (its extension is what picks the reader).
   */
  addPointCloudFromUrl(url: string, fileName?: string): Promise<string> {
    return this.request<{ cloudId: string }>(
      'ifcviewer:add-pointcloud',
      fileName ? { url, name: fileName } : { url },
      15 * 60_000,
    ).then((r) => r.cloudId)
  }

  /** Every scan currently loaded. See PointCloudInfo on reading the counts. */
  listPointClouds(): Promise<PointCloudInfo[]> {
    return this.request<{ clouds: PointCloudInfo[] }>('ifcviewer:get-pointclouds')
      .then((r) => r.clouds)
  }

  /** Remove one scan and free its GPU buffers. */
  removePointCloud(cloudId: string): Promise<void> {
    return this.request<unknown>('ifcviewer:remove-pointcloud', { cloudId }).then(() => undefined)
  }

  /** Remove every scan. */
  clearPointClouds(): Promise<void> {
    return this.request<unknown>('ifcviewer:clear-pointclouds').then(() => undefined)
  }

  /** Show or hide one scan without unloading it. */
  setPointCloudVisible(cloudId: string, visible: boolean): Promise<void> {
    return this.request<unknown>('ifcviewer:pointcloud-visible', { cloudId, visible })
      .then(() => undefined)
  }

  /** Frame the camera on a scan (or the first one loaded). */
  fitPointCloud(cloudId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:fit-pointcloud', { cloudId }).then(() => undefined)
  }

  /**
   * Appearance, shared by every scan. Each setting is a shader uniform or a
   * draw-range change, so these are instant even on a 20-million-point cloud.
   */
  setPointCloudDisplay(
    display: PointCloudDisplayOptions, renderBudget?: number,
  ): Promise<void> {
    return this.request<unknown>('ifcviewer:pointcloud-display', { display, renderBudget })
      .then(() => undefined)
  }

  /**
   * Arm (or disarm) click-to-read on the scan. While armed, clicking a point
   * emits `pointcloud-picked` — which carries the point's coordinates IN THE
   * FILE alongside the scene ones, since that is the number a survey record
   * will already hold. Clicks are read in the capture phase, so inspecting a
   * scan never doubles as selecting the IFC element behind it.
   */
  inspectPointCloud(enabled = true): Promise<void> {
    return this.request<unknown>('ifcviewer:inspect-pointcloud', { inspect: enabled })
      .then(() => undefined)
  }

  /**
   * Nudge a scan by hand: position, yaw, levelling, scale. Partial — anything
   * omitted is left alone. Values are clamped by the viewer, so a host cannot
   * put a scan somewhere only a reset escapes from.
   *
   * This sits on top of the derived alignment rather than replacing it, so it
   * survives a re-alignment and is persisted per file.
   */
  setPointCloudPlacement(
    placement: Partial<PointCloudPlacement>, cloudId?: string,
  ): Promise<void> {
    return this.request<unknown>('ifcviewer:pointcloud-placement', { placement, cloudId })
      .then(() => undefined)
  }

  /**
   * Correct which axis the scan's own coordinates treat as up, and re-derive the
   * placement from it.
   *
   * Worth exposing because the formats a phone or a photogrammetry pipeline
   * emits — PLY, PCD, plain text — declare no orientation at all, so the viewer
   * has to infer it from the shape of the data and can be wrong. `upAxisSource`
   * on PointCloudInfo tells you whether it was inferred.
   *
   * This re-runs the whole alignment rather than patching the transform: the up
   * axis feeds the bounding-box comparisons the local rung makes, so the
   * placement can legitimately change once it is right.
   */
  setPointCloudUpAxis(axis: 'y' | 'z', cloudId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:pointcloud-upaxis', { upAxis: axis, cloudId })
      .then(() => undefined)
  }

  // ── Imported 3D models ──────────────────────────────────────────────────────
  // Requires the host build to enable them (VITE_FEATURE_MESH); every call
  // rejects with a clear reason when it does not. Models are decoded in the
  // visitor's browser — nothing is uploaded.

  /**
   * Import a model from bytes. GLB, glTF and OBJ.
   *
   * Takes a LIST because two of the three formats need one: a `.gltf` points at
   * its `.bin` and its images by relative path, an `.obj` points at its `.mtl`.
   * Send only the entry file and you get grey geometry — which is the failure
   * that makes an import worthless for showing someone what a place looks like.
   * References resolve by basename, so a flat list is fine.
   *
   * Every buffer is TRANSFERRED, not copied, so it is neutered in the caller
   * afterwards. That is what makes handing over a textured model free.
   */
  addMesh(files: MeshFileInput[]): Promise<string> {
    const transfer = files.map((f) => f.bytes)
    // As long as a scan's: the import may queue behind a model still
    // converting (it lands on that model's floor), and a host that gave up
    // first would see a failure for an import that then appears.
    return this.request<{ meshId: string }>(
      'ifcviewer:add-mesh', { files }, 15 * 60_000, transfer,
    ).then((r) => r.meshId)
  }

  /**
   * Import a model the viewer fetches itself. Pass every URL the model needs —
   * the `.gltf` AND its `.bin` and textures; they are downloaded one after
   * another, with progress in the viewer's Loading Center. The entry is the
   * first URL whose path names a .glb / .gltf / .obj. All must allow CORS.
   */
  addMeshFromUrl(urls: string | string[]): Promise<string> {
    return this.request<{ meshId: string }>(
      'ifcviewer:add-mesh', { urls: Array.isArray(urls) ? urls : [urls] }, 15 * 60_000,
    ).then((r) => r.meshId)
  }

  /** Every model currently imported. See MeshInfo on trusting unit and axis. */
  listMeshes(): Promise<MeshInfo[]> {
    return this.request<{ meshes: MeshInfo[] }>('ifcviewer:get-meshes').then((r) => r.meshes)
  }

  /** Remove one import and free its geometry, materials and textures. */
  removeMesh(meshId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:remove-mesh', { meshId }).then(() => undefined)
  }

  /** Remove every import. */
  clearMeshes(): Promise<void> {
    return this.request<unknown>('ifcviewer:clear-meshes').then(() => undefined)
  }

  /** Show or hide an import without unloading it. */
  setMeshVisible(visible: boolean, meshId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:mesh-visible', { visible, meshId })
      .then(() => undefined)
  }

  /** Frame the camera on an import (or on all of them). */
  fitMesh(meshId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:fit-mesh', { meshId }).then(() => undefined)
  }

  /**
   * Place an import by hand: position, yaw, levelling, scale. Partial — anything
   * omitted is left alone, and the viewer clamps what it is given.
   *
   * An import starts centred on the IFC and sitting on its floor, so this is a
   * correction rather than the only thing standing between the model and the
   * world origin.
   */
  setMeshPlacement(
    placement: Partial<PointCloudPlacement>, meshId?: string,
  ): Promise<void> {
    return this.request<unknown>('ifcviewer:mesh-placement', { placement, meshId })
      .then(() => undefined)
  }

  /**
   * Correct which axis the source treats as up.
   *
   * Only meaningful for OBJ: glTF's specification mandates Y-up, so a `.glb` or
   * `.gltf` reports `upAxisSource: 'declared'` and this has nothing to fix.
   */
  setMeshUpAxis(axis: 'y' | 'z', meshId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:mesh-upaxis', { upAxis: axis, meshId })
      .then(() => undefined)
  }

  /**
   * Correct the source unit — 1 for metres, 0.01 centimetres, 0.001
   * millimetres, 0.3048 feet.
   *
   * None of these formats records a unit, so the viewer infers one from the size
   * of the model: a 12-metre building arriving as 12 000 units is
   * indistinguishable from a 12 km one except by plausibility. When that guess
   * is wrong, this is the fix.
   */
  setMeshUnit(unitScale: number, meshId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:mesh-unit', { unitScale, meshId })
      .then(() => undefined)
  }

  /** Check the loaded model against a buildingSMART IDS (.ids XML string). */
  checkIds(idsXml: string): Promise<IdsResult> {
    return this.request<IdsResult>('ifcviewer:check-ids', { idsXml }, 120_000)
  }

  /**
   * Check the loaded model against an EIR / BIM Validation profile (ISO 19650-style).
   * Accepts a profile object or its JSON string; the compact shorthand
   * (`{ entity, requiredProperties: [...] }`) is also accepted, and so is the
   * id of a built-in profile (`'builtin-en14351-1'`, since v1.18.0). Returns
   * the same IdsResult shape as checkIds (the profile compiles to IDS
   * internally). Since v1.7.0.
   */
  checkEir(profile: EirProfile | BuiltinEirProfileId | string): Promise<IdsResult> {
    return this.request<IdsResult>('ifcviewer:check-eir', { profile }, 120_000)
  }

  // ── Mutating commands ──────────────────────────────────────────────────────

  /** Unload a specific model by id (see getModels()). */
  removeModel(modelId: string): void { this.send({ type: 'ifcviewer:remove-model', modelId }) }

  /** Hide a set of elements (by IFC expressID). Defaults to the active model. */
  hideElements(expressIds: number[], modelId?: string): void {
    this.send({ type: 'ifcviewer:hide-elements', expressIds, modelId })
  }

  /** Show a previously hidden set of elements. Defaults to the active model. */
  showElements(expressIds: number[], modelId?: string): void {
    this.send({ type: 'ifcviewer:show-elements', expressIds, modelId })
  }

  /** Place the camera at `position` looking along `direction`. */
  setCamera(position: Vec3, direction: Vec3): void {
    this.send({ type: 'ifcviewer:camera', position, direction })
  }

  // ── Look (since v1.11.0) ────────────────────────────────────────────────
  // Set from outside, these are NOT saved as the visitor's own preference:
  // the iframe shares storage with the app, and a blog's white background
  // should not follow a reader into their own viewer.

  /**
   * Change the scene background. A preset (`'white'`, `'paper'`, `'blueprint'`,
   * `'sky'`, `'studio'`), `'#rrggbb'`, `'#top,#bottom'` or `{ top, bottom? }`.
   * Rejects on anything else rather than painting a guess.
   */
  setBackground(background: BackgroundSpec): Promise<BackgroundState> {
    return this.request<BackgroundState>('ifcviewer:set-background', { background })
  }

  /** The current scene background. */
  getBackground(): Promise<BackgroundState> {
    return this.request<BackgroundState>('ifcviewer:get-background')
  }

  /** Re-theme the viewer's UI accent at runtime (`#rrggbb`). */
  setAccent(color: string): Promise<void> {
    return this.request<unknown>('ifcviewer:set-accent', { accent: color }).then(() => undefined)
  }

  /**
   * Switch the client skin on or off — the stakeholder view: no technical
   * panels, a clean Health Score badge. Same as `ui: 'client'`, at runtime.
   */
  setClientMode(enabled: boolean): Promise<void> {
    return this.request<unknown>('ifcviewer:set-client-mode', { enabled }).then(() => undefined)
  }

  /**
   * `'quality'` turns on the heavier rendering (ambient occlusion, softer
   * shadows) — for a hero shot or a screenshot; `'standard'` for everyday.
   */
  setRenderQuality(quality: 'standard' | 'quality'): Promise<void> {
    return this.request<unknown>('ifcviewer:set-render-quality', { quality }).then(() => undefined)
  }

  // ── Camera & walk (since v1.11.0) ───────────────────────────────────────

  /** Where the camera is and what it looks at — save it, restore it with lookAt. */
  getCamera(): Promise<CameraState | null> {
    return this.request<CameraState | null>('ifcviewer:get-camera')
  }

  /**
   * Fly the camera to `position`, looking at `target` (scene metres, Y up).
   * Pairs with getCamera() for "saved views" in your own UI.
   */
  lookAt(position: Vec3, target: Vec3, animate = true): Promise<void> {
    return this.request<unknown>('ifcviewer:look-at', { position, target, animate }).then(() => undefined)
  }

  /**
   * First-person walk mode: WASD / arrows to move, drag to look, Esc to leave.
   * `speed` is metres per second. Emits `walk-changed`.
   */
  setWalkMode(enabled: boolean, opts: { speed?: number } = {}): Promise<WalkState> {
    return this.request<WalkState>('ifcviewer:set-walk', { enabled, ...opts })
  }

  /** Whether walk mode is on, and at what speed. */
  getWalkState(): Promise<WalkState> {
    return this.request<WalkState>('ifcviewer:get-walk')
  }

  // ── Sun study (since v1.11.0) ───────────────────────────────────────────

  /**
   * Start or change the sun & moon study: real shadows at a site-local date and
   * time. The site comes from the IFC's georeference, then the map placement;
   * pass `location` for a model that has none — without one, this rejects
   * instead of lighting the model as if it stood in some default city.
   *
   *   await viewer.setSolar({ date: '06-21', time: '18:00' })
   */
  setSolar(opts: SolarOptions = {}): Promise<SolarState> {
    return this.request<SolarState>('ifcviewer:set-solar', { solar: opts }, 90_000)
  }

  /** The sun study's state: date, time and zone, and where the site is. */
  getSolar(): Promise<SolarState> {
    return this.request<SolarState>('ifcviewer:get-solar')
  }

  // ── Map mode (since v1.11.0) ────────────────────────────────────────────

  /**
   * Put the model on the map, with terrain and its OpenStreetMap surroundings.
   *
   * CONSENT: map tiles, elevation and OSM data come from third parties, so the
   * visitor's browser talks to them. Calling this is YOUR page declaring that
   * consent for its visitors — the viewer does not show its own consent sheet
   * inside someone else's page. Show `attributions` wherever the map is shown.
   *
   * Resolves once the map (and the surroundings, when asked) are up; the first
   * OpenStreetMap query for a place can take tens of seconds.
   */
  setSiteContext(opts: SiteContextOptions = {}): Promise<SiteContextState> {
    return this.request<SiteContextState>('ifcviewer:set-site', { site: opts }, 200_000)
  }

  /** Map mode's state, placement and the attributions you must display. */
  getSiteContext(): Promise<SiteContextState> {
    return this.request<SiteContextState>('ifcviewer:get-site')
  }

  // ── Scenes (since v1.17.0) ──────────────────────────────────────────────
  // A scene document is the whole scene — models by URL, data layers, live
  // device bindings, map and camera — in one JSON (docs/SCENE_FORMAT.md).

  /**
   * Open another scene in this viewer: the URL of a `.scene.json`, or a
   * scene document. A document travels packed in the frame's address, so it
   * must fit a link (about 16 000 characters compressed); host a bigger one
   * and pass its URL. The viewer reloads with the scene: what was loaded
   * before is gone, calls still waiting are rejected, and `ready` fires
   * again. Resolves once it has.
   */
  async openScene(scene: string | SceneDocument): Promise<void> {
    if (this.disposed) throw new Error('IfcViewer disposed')
    let hash = ''
    if (typeof scene === 'string') {
      if (!scene.trim()) throw new Error('openScene: empty URL')
      this.opts = { ...this.opts, scene: scene.trim() }
    } else {
      if (!scene || scene.format !== 'ifc-viewer-scene') throw new Error('openScene: not a scene document (format "ifc-viewer-scene")')
      const packed = await packScene(scene)
      if (!packed) throw new Error('openScene: the scene is too big for a link — host the JSON and pass its URL')
      this.opts = { ...this.opts, scene: undefined }
      hash = `#scene=${packed}`
    }
    this.abortInFlight(new Error('IfcViewer: another scene was opened'))
    this._ready = false
    const ready = this.whenReady()
    const src = this.buildSrc() + hash
    const sameDocument = src.split('#')[0] === this.src.split('#')[0]
    this.src = src
    if (this.activated) {
      if (!sameDocument) this.iframe.src = src
      else {
        // The same address, or one that differs only after '#', is a move
        // within the page for the browser: the frame would not reload (and
        // a new #scene= would never be read). Go through a blank page.
        const onBlank = (): void => {
          this.iframe.removeEventListener('load', onBlank)
          if (!this.disposed && this.src === src) this.iframe.src = src
        }
        this.iframe.addEventListener('load', onBlank)
        this.iframe.src = 'about:blank'
      }
    }
    await ready
  }

  /**
   * The scene on screen as a scene document — what Share → Digital-twin
   * scene builds — with the sources it reads and a link that carries it.
   * Models opened from bytes cannot travel (`skippedModels`); keys never do.
   */
  exportScene(opts: { title?: string; description?: string; camera?: boolean } = {}): Promise<SceneExport> {
    return this.request<SceneExport>('ifcviewer:get-scene', { ...opts })
  }

  // ── Data layers (since v1.17.0) ─────────────────────────────────────────
  // Live and static GeoJSON over the map, as the Data layers panel adds
  // them. Layers a host adds are this page view's: they are not saved into
  // the visitor's own layers.

  /** The catalogue of live public sources, with what each needs to work in a browser. */
  getLayerPresets(): Promise<LayerPreset[]> {
    return this.request<LayerPreset[]>('ifcviewer:get-layer-presets')
  }

  /**
   * Add a data layer: a catalogue source (`{ preset: 'bicing' }`), GeoJSON or
   * a live feed at a URL (`{ url, live: 60 }`), or GeoJSON you already have
   * (`{ geojson }`). Resolves with the layer once its data is in.
   */
  addLayer(spec: AddLayerSpec): Promise<DataLayerInfo> {
    return this.request<DataLayerInfo>('ifcviewer:add-layer', { layer: spec }, 120_000)
  }

  /** Every data layer in the scene. */
  getLayers(): Promise<DataLayerInfo[]> {
    return this.request<DataLayerInfo[]>('ifcviewer:get-layers')
  }

  setLayerVisible(id: string, visible: boolean): Promise<DataLayerInfo> {
    return this.request<DataLayerInfo>('ifcviewer:layer-visible', { id, visible })
  }

  /** Fly the camera to a layer's features. */
  async frameLayer(id: string): Promise<void> {
    await this.request<null>('ifcviewer:frame-layer', { id })
  }

  async removeLayer(id: string): Promise<void> {
    await this.request<null>('ifcviewer:remove-layer', { id })
  }

  /** The operational twin: device sources and what every binding shows now. */
  getTwin(): Promise<TwinState> {
    return this.request<TwinState>('ifcviewer:get-twin')
  }

  // ── Sections (since v1.11.0) ────────────────────────────────────────────
  // The same cuts the Section panel makes — a visitor can open it and drag
  // what the host placed.

  /**
   * Add a section plane. `{ level: 'Level 1' }` is a floor plan at that storey;
   * `{ axis: 'x', offset: 4.5 }` a section at 4.5 m. Resolves with the new
   * plane's `id` and every plane now in the scene.
   */
  addSection(opts: AddSectionOptions = {}): Promise<SectionsState & { id: string }> {
    return this.request<SectionsState & { id: string }>('ifcviewer:add-section', { ...opts })
  }

  /** Move, toggle or flip a plane. */
  updateSection(id: string, patch: { offset?: number; enabled?: boolean; flipped?: boolean }): Promise<SectionsState> {
    return this.request<SectionsState>('ifcviewer:update-section', { id, ...patch })
  }

  /** Remove one plane, or every cut (planes and box) when `id` is omitted. */
  removeSection(id?: string): Promise<SectionsState> {
    return this.request<SectionsState>('ifcviewer:remove-section', id ? { id } : {})
  }

  /**
   * A section box around the whole model, or around the selected element;
   * `false` removes it.
   */
  setSectionBox(fit: 'model' | 'selection' | false = 'model'): Promise<SectionsState> {
    return this.request<SectionsState>('ifcviewer:section-box', { fit })
  }

  /** Every plane, the box, and the model's storeys (for level cuts). */
  getSections(): Promise<SectionsState> {
    return this.request<SectionsState>('ifcviewer:get-sections')
  }

  // ── Measurements (since v1.11.0) ────────────────────────────────────────

  /**
   * Arm a measuring tool for the visitor (opens the Measure panel so they see
   * what to click), or `'none'` to stand down. Results arrive on
   * `measurements-changed`.
   */
  setMeasureTool(tool: MeasureTool | 'none'): Promise<void> {
    return this.request<unknown>('ifcviewer:set-measure-tool', { tool }).then(() => undefined)
  }

  /** Every measurement on screen, with SI values. */
  getMeasurements(): Promise<MeasurementsState> {
    return this.request<MeasurementsState>('ifcviewer:get-measurements')
  }

  /** Remove one measurement, or all of them when `id` is omitted. */
  clearMeasurements(id?: string): Promise<MeasurementsState> {
    return this.request<MeasurementsState>('ifcviewer:clear-measurements', id ? { id } : {})
  }

  // ── Federated scenes (since v1.11.0) ───────────────────────────────────

  /** Show or hide one model (see getModels()) without unloading it. */
  setModelVisible(modelId: string, visible: boolean): Promise<void> {
    return this.request<unknown>('ifcviewer:model-visible', { modelId, visible }).then(() => undefined)
  }

  /** Ghost a model (0.05–1) — e.g. the architecture around the MEP. Omit the id for the active model. */
  setModelOpacity(opacity: number, modelId?: string): Promise<void> {
    return this.request<unknown>('ifcviewer:model-opacity', { opacity, modelId }).then(() => undefined)
  }

  /** Show only this model; pass `null` to show them all again. */
  isolateModel(modelId: string | null): Promise<void> {
    return this.request<unknown>('ifcviewer:isolate-model', { modelId }).then(() => undefined)
  }

  // ── Tours (since v1.12.0) ───────────────────────────────────────────────
  // Played by the viewer's own tour bar, so a host-started tour looks exactly
  // like one the visitor started: captions, arrows, share link.

  /**
   * Start a built-in tour. `social` and `client-walkthrough` show the model off
   * (a handful of framed views); `technical-review` walks the validation
   * issues, worst first, and needs validation to have run.
   */
  startTour(template: TourTemplate = 'client-walkthrough', opts: { title?: string; autoplay?: TourAutoplay; includeImprovements?: boolean } = {}): Promise<TourState> {
    return this.request<TourState>('ifcviewer:start-tour', { template, ...opts }, 60_000)
  }

  /**
   * Play a tour you authored: camera stops with a caption, and optionally the
   * elements to highlight or the classes to isolate. Build the stops with
   * getCamera(), or replay one saved from getTour().
   *
   *   await viewer.playTour({ title: 'Walkthrough', steps: [
   *     { position: { x: 30, y: 20, z: 30 }, target: { x: 0, y: 0, z: 0 }, caption: 'The site' },
   *     { position: …, target: …, caption: 'Structure', isolate: ['IfcColumn', 'IfcBeam'] },
   *   ] }, { autoplay: 5000 })
   */
  playTour(tour: TourInput, opts: { startAt?: number; autoplay?: TourAutoplay } = {}): Promise<TourState> {
    return this.request<TourState>('ifcviewer:play-tour', { tour, ...opts })
  }

  /** Jump to a stop (0-based). */
  goToTourStep(index: number): Promise<TourState> {
    return this.request<TourState>('ifcviewer:tour-step', { index })
  }

  /** Next stop. */
  nextTourStep(): Promise<TourState> {
    return this.request<TourState>('ifcviewer:tour-step', { delta: 1 })
  }

  /** Previous stop. */
  prevTourStep(): Promise<TourState> {
    return this.request<TourState>('ifcviewer:tour-step', { delta: -1 })
  }

  /** Turn self-running on (true / ms per stop) or off (false) for the tour playing now. */
  setTourAutoplay(autoplay: TourAutoplay): Promise<TourState> {
    return this.request<TourState>('ifcviewer:set-tour-autoplay', { autoplay })
  }

  /** Stop the tour and give the camera back. */
  stopTour(): Promise<TourState> {
    return this.request<TourState>('ifcviewer:stop-tour')
  }

  /** The tour loaded now, its position, and its stops in playTour() shape. */
  getTour(): Promise<TourState> {
    return this.request<TourState>('ifcviewer:get-tour')
  }

  // ── Presentation director (since v1.12.0) ──────────────────────────────
  // A recipe turns the model into an edited video: shots planned from the
  // IFC itself (storeys, systems, issues), captions, music, transitions.
  // Everything renders and encodes in the visitor's browser.

  /** The built-in recipes — ids for createPresentation(). */
  getPresentationRecipes(): Promise<PresentationRecipe[]> {
    return this.request<PresentationRecipe[]>('ifcviewer:get-recipes')
  }

  /**
   * Generate a presentation from a recipe. Opens the viewer's Clip Studio with
   * the result, where the visitor can still edit it. Resolves once the shots
   * are rendered — that takes a while (tens of seconds to minutes); follow it
   * on `presentation-progress`.
   */
  createPresentation(recipe = 'meeting-demo', options: PresentationOptions = {}): Promise<PresentationState> {
    return this.request<PresentationState>('ifcviewer:create-presentation', { recipe, options }, 15 * 60_000)
  }

  /**
   * Encode the current presentation to a video file and hand its bytes to the
   * host — to upload to your CMS, attach to a report, or play in a <video>:
   *
   *   const { bytes, mimeType } = await viewer.exportPresentation()
   *   video.src = URL.createObjectURL(new Blob([bytes], { type: mimeType }))
   */
  exportPresentation(opts: { resolution?: 720 | 1080 | 1440; music?: boolean } = {}): Promise<PresentationVideo> {
    return this.request<PresentationVideo>('ifcviewer:export-presentation', { ...opts }, 30 * 60_000)
  }

  /**
   * Export a loaded model as GLB, built in the visitor's browser from the IFC
   * geometry (no server). Defaults to the first model. Since v1.19.0.
   * `{ ar: true }` makes a phone-sized AR model; `{ format: 'usdz' }` the iOS
   * Quick Look file of it.
   *
   *   const { bytes, fileName } = await viewer.exportModel()
   */
  exportModel(opts: ExportModelOptions = {}): Promise<ModelFile> {
    const format = opts.format ?? 'glb'
    return this.request<ModelFile>('ifcviewer:export-model', {
      format, modelId: opts.modelId, ar: format === 'usdz' || opts.ar === true, maxTriangles: opts.maxTriangles, includeSite: opts.includeSite === true,
    }, 5 * 60_000)
  }

  /** Close Clip Studio (the generated project is kept until the next one). */
  closePresentation(): Promise<void> {
    return this.request<unknown>('ifcviewer:close-presentation').then(() => undefined)
  }

  // ── Cover Studio (since v1.13.0) ────────────────────────────────────────
  // Stills of the model laid out as covers, posters, carousels and sheets —
  // rendered in the visitor's browser.

  /** The recipes, templates, formats and palettes Cover Studio offers. */
  getCoverOptions(): Promise<CoverCatalog> {
    return this.request<CoverCatalog>('ifcviewer:get-cover-options')
  }

  /**
   * Make a cover. Opens Cover Studio (the visitor can keep editing), runs the
   * recipe if one is given — it captures the views it needs — then applies the
   * template, format, palette and texts. Resolves when it is ready to export.
   *
   *   await viewer.createCover({ recipe: 'pinterest', text: { title: 'Casa Poblenou', location: 'Barcelona' } })
   */
  createCover(opts: CoverOptions = {}): Promise<CoverState> {
    return this.request<CoverState>('ifcviewer:create-cover', { ...opts }, 5 * 60_000)
  }

  /**
   * Compare two deliveries by URL and open the comparison workspace on the
   * result. Head files that are also loaded in the scene can be framed in 3D.
   *
   *   await viewer.compare({ base: lastWeekUrl, head: thisWeekUrl })
   */
  compare(opts: { base: string | string[]; head: string | string[]; baseLabel?: string; headLabel?: string }): Promise<{ changes: number }> {
    return this.request<{ changes: number }>('ifcviewer:compare', { ...opts }, 5 * 60_000)
  }

  /** The cover as it stands, or null when Cover Studio is closed. */
  getCover(): Promise<CoverState | null> {
    return this.request<CoverState | null>('ifcviewer:get-cover', {}, 5 * 60_000)
  }

  /**
   * Export the cover. `png` / `jpeg` give one page (`slide`, default the first);
   * `pdf` and `pptx` the whole document; `zip` every page as PNG.
   */
  exportCover(opts: { type?: 'png' | 'jpeg' | 'pdf' | 'pptx' | 'zip'; slide?: number } = {}): Promise<CoverFile> {
    // `type` would collide with the message's own type field on the wire.
    return this.request<CoverFile>('ifcviewer:export-cover', { fileType: opts.type ?? 'png', slide: opts.slide }, 5 * 60_000)
  }

  /** Close Cover Studio. */
  closeCover(): Promise<void> {
    return this.request<unknown>('ifcviewer:close-cover').then(() => undefined)
  }

  // ── Scene groups (since v1.13.0) ────────────────────────────────────────
  // The viewer groups files by the building they belong to (IFC project,
  // site, location); users — and now hosts — add their own groups on top.
  // User groups are remembered per file name on the visitor's device.

  /** Every group in the scene, inferred and user-made. */
  getGroups(): Promise<SceneGroupsState> {
    return this.request<SceneGroupsState>('ifcviewer:get-groups')
  }

  /** Create a group, optionally filling it with models. Resolves with its id. */
  createGroup(name: string, modelIds: string[] = []): Promise<string> {
    return this.request<{ id: string }>('ifcviewer:create-group', { name, modelIds }).then((r) => r.id)
  }

  /** Rename a user group. */
  renameGroup(groupId: string, name: string): Promise<void> {
    return this.request<unknown>('ifcviewer:rename-group', { groupId, name }).then(() => undefined)
  }

  /** Delete a user group; its files go back to automatic grouping. */
  deleteGroup(groupId: string): Promise<void> {
    return this.request<unknown>('ifcviewer:delete-group', { groupId }).then(() => undefined)
  }

  /**
   * Move a model or point cloud into a user group. `null` hands it back to
   * automatic grouping; `'loose'` keeps it in no group.
   */
  assignToGroup(itemId: string, groupId: string | null | 'loose'): Promise<void> {
    return this.request<unknown>('ifcviewer:assign-group', { itemId, groupId }).then(() => undefined)
  }

  /** Show or hide every model of a group. */
  setGroupVisible(groupId: string, visible: boolean): Promise<void> {
    return this.request<unknown>('ifcviewer:group-visible', { groupId, visible }).then(() => undefined)
  }

  /** Show only this group's models; `null` shows every model again. */
  isolateGroup(groupId: string | null): Promise<void> {
    return this.request<unknown>('ifcviewer:isolate-group', { groupId }).then(() => undefined)
  }

  /** Fit the camera to a group — hidden members included, which is how you find where it went. */
  frameGroup(groupId: string): Promise<void> {
    return this.request<unknown>('ifcviewer:frame-group', { groupId }).then(() => undefined)
  }

  // ── Panels ──────────────────────────────────────────────────────────────
  // The viewer's tools live on a rail, one open at a time. Until now a host
  // could load a scan but not open the panel that configures it, could not ask
  // which tool the user had open, and could not scope the rail without
  // reloading the iframe with a different `panels=`.

  /**
   * Open a tool panel, or pass `null` to close whatever is open.
   *
   * A panel that is not available — the chrome hides it, or nothing is loaded
   * for it to act on — is a no-op rather than an error. Use {@link getPanels}
   * to ask what is available before offering it in your own UI.
   */
  openPanel(panel: PanelName | null): void {
    this.send({ type: 'ifcviewer:open-panel', panel })
  }

  /** Close whichever panel is open. Same as `openPanel(null)`. */
  closePanel(): void { this.openPanel(null) }

  /** Which panel is open, and which are available right now. */
  getPanels(): Promise<PanelsResult> {
    return this.request<PanelsResult>('ifcviewer:get-panels')
  }

  /**
   * Limit the rail to these panels, at runtime.
   *
   * The same vocabulary as the `panels=` URL parameter, and it outranks it: a
   * host that scopes the rail after load meant to. It narrows what the viewer
   * is offering and never adds — naming a panel the viewer is not rendering
   * does not conjure it. An empty array means no rail at all.
   */
  setPanels(panels: PanelName[]): void {
    this.send({ type: 'ifcviewer:set-panels', panels })
  }

  /** Subscribe to a viewer event. Returns an unsubscribe function. */
  on<K extends keyof IfcViewerEventMap>(event: K, cb: Listener<IfcViewerEventMap[K]>): () => void {
    let set = this.listeners.get(event)
    if (!set) { set = new Set(); this.listeners.set(event, set) }
    set.add(cb as Listener<never>)
    return () => this.off(event, cb)
  }

  off<K extends keyof IfcViewerEventMap>(event: K, cb: Listener<IfcViewerEventMap[K]>): void {
    this.listeners.get(event)?.delete(cb as Listener<never>)
  }

  /** Tear down the viewer and remove the iframe. */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    window.removeEventListener('message', this.onMessage)
    this.cleanups.splice(0).forEach((fn) => { try { fn() } catch { /* already gone */ } })
    this.iframe.remove()
    this.box?.remove()
    this.abortInFlight(new Error('IfcViewer disposed'))
    this.readyResolvers.splice(0).forEach((r) => r())
    this.listeners.clear()
  }

  // ── Internals ───────────────────────────────────────────────────────────────

  private buildSrc(): string {
    const url = new URL(this.baseUrl, typeof window !== 'undefined' ? window.location.href : undefined)
    url.search = ''
    url.hash = ''
    url.searchParams.set('embed', '1')
    // Lets the viewer pin this page as its host before the first command, so
    // replies are never broadcast to other scripts on the page.
    const host = typeof window !== 'undefined' ? window.location?.origin : undefined
    if (host && host !== 'null') url.searchParams.set('origin', host)
    const ui = this.opts.ui ?? 'minimal'
    if (ui !== 'minimal') url.searchParams.set('ui', ui)
    if (this.opts.validate === false) url.searchParams.set('validate', '0')
    if (this.opts.panel) url.searchParams.set('panel', '1')
    if (this.opts.toolbar !== undefined) url.searchParams.set('toolbar', this.opts.toolbar ? '1' : '0')
    // Serialised even when empty: `tools=` is "no tools", not "the default".
    if (this.opts.tools) url.searchParams.set('tools', this.opts.tools.join(','))
    if (this.opts.autoFrame === false) url.searchParams.set('autoframe', '0')
    // Serialised even when empty: `panels=` with nothing after it is a host
    // saying "no rail", which is not the same as saying nothing.
    if (this.opts.panels) url.searchParams.set('panels', this.opts.panels.join(','))
    if (this.opts.lang) url.searchParams.set('lang', this.opts.lang)
    if (this.opts.accent) url.searchParams.set('accent', this.opts.accent.replace(/^#/, ''))
    if (this.opts.background === 'auto') {
      url.searchParams.set('bg', this.mountEl && hostIsLight(this.mountEl) ? 'paper' : 'studio')
    } else if (this.opts.background) {
      const bg = this.opts.background
      const spec = typeof bg === 'string' ? bg
        : 'preset' in bg ? bg.preset
        : bg.bottom ? `${bg.top},${bg.bottom}` : bg.top
      url.searchParams.set('bg', spec.replace(/#/g, ''))
    }
    if (this.opts.map) url.searchParams.set('map', this.opts.map === true || this.opts.map.length === 0 ? '1' : this.opts.map.join(','))
    if (this.opts.solar) url.searchParams.set('solar', this.opts.solar)
    if (this.opts.moon) url.searchParams.set('moon', '1')
    if (this.opts.scans?.length) url.searchParams.set('scan', this.opts.scans.join(','))
    if (this.opts.layers) url.searchParams.set('layers', this.opts.layers)
    if (this.opts.scene) url.searchParams.set('scene', this.opts.scene)
    if (this.opts.view) url.searchParams.set('view', this.opts.view)
    if (this.opts.fill !== undefined) url.searchParams.set('fill', String(this.opts.fill))
    if (this.opts.wheel) url.searchParams.set('wheel', this.opts.wheel)
    if (this.opts.turntable) url.searchParams.set('turntable', this.opts.turntable === true ? '1' : String(this.opts.turntable))
    if (this.opts.grid === false) url.searchParams.set('grid', '0')
    if (this.opts.analytics === false) url.searchParams.set('analytics', '0')
    if (this.opts.finish === 'clay' || this.opts.finish === 'daylight') url.searchParams.set('finish', this.opts.finish)
    if (this.opts.rule) url.searchParams.set('rule', this.opts.rule)
    if (this.opts.flood) url.searchParams.set('flood', this.opts.flood)
    if (this.opts.analysis) url.searchParams.set('analysis', this.opts.analysis)
    if (this.opts.site) url.searchParams.set('site', `${this.opts.site.lat},${this.opts.site.lon}`)
    if (this.opts.explore !== undefined) url.searchParams.set('explore', this.opts.explore ? '1' : '0')
    if (this.opts.drawings) url.searchParams.set('drawings', this.opts.drawings === true ? '1' : this.opts.drawings)
    return url.toString()
  }

  /** Queue a load so only one runs at a time; resolves with that load's result. */
  private enqueueLoad(send: (requestId: string) => void): Promise<ModelLoadedEvent> {
    if (this.disposed) return Promise.reject(new Error('IfcViewer disposed'))
    const run = (): Promise<ModelLoadedEvent> => this.runLoad(send)
    const result = this.loadChain.then(run, run)
    // Keep the chain alive whatever the individual outcome.
    this.loadChain = result.then(() => undefined, () => undefined)
    return result
  }

  private runLoad(send: (requestId: string) => void): Promise<ModelLoadedEvent> {
    return new Promise<ModelLoadedEvent>((resolve, reject) => {
      if (this.disposed) { reject(new Error('IfcViewer disposed')); return }
      const requestId = this.nextRequestId()
      const entry: PendingLoad = { resolve, reject, timer: null }
      this.pending.set(requestId, entry)
      if (this.loadTimeout > 0) {
        this.whenActive(() => {
          entry.timer = setTimeout(() => {
            this.pending.delete(requestId)
            reject(new Error(`IfcViewer: load timed out after ${this.loadTimeout}ms`))
          }, this.loadTimeout)
        })
      }
      void this.whenReady().then(() => {
        if (this.disposed) return // dispose() already rejected this pending entry
        try { send(requestId) } catch (err) {
          this.settle(requestId, false, err instanceof Error ? err : new Error(String(err)))
        }
      })
    })
  }

  /** Reject every load and query still waiting (a new scene, or dispose). */
  private abortInFlight(err: Error): void {
    for (const p of this.pending.values()) {
      if (p.timer) clearTimeout(p.timer)
      p.reject(err)
    }
    this.pending.clear()
    for (const r of this.requests.values()) {
      clearTimeout(r.timer)
      r.reject(err)
    }
    this.requests.clear()
  }

  private settle(requestId: string, ok: boolean, payload: ModelLoadedEvent | Error): void {
    const p = this.pending.get(requestId)
    if (!p) return
    if (p.timer) clearTimeout(p.timer)
    this.pending.delete(requestId)
    if (ok) p.resolve(payload as ModelLoadedEvent)
    else p.reject(payload as Error)
  }

  private nextRequestId(): string {
    return `r${Date.now().toString(36)}-${++this.reqCounter}`
  }

  /** Fire-and-forget command, sent once the viewer is ready. */
  private send(message: Record<string, unknown>): void {
    void this.whenReady().then(() => { if (!this.disposed) this.post(message) })
  }

  /** Send a query and resolve with the iframe's `result` payload. */
  private request<T>(
    type: string, params: Record<string, unknown> = {}, timeoutMs = REQUEST_TIMEOUT,
    transfer: Transferable[] = [],
  ): Promise<T> {
    if (this.disposed) return Promise.reject(new Error('IfcViewer disposed'))
    return new Promise<T>((resolve, reject) => {
      const requestId = this.nextRequestId()
      const entry = { resolve: resolve as (v: unknown) => void, reject, timer: undefined as unknown as ReturnType<typeof setTimeout> }
      this.requests.set(requestId, entry)
      // The clock starts when the viewer is asked to boot: a lazy figure the
      // reader has not opened yet must not time its queued calls out.
      this.whenActive(() => {
        entry.timer = setTimeout(() => {
          this.requests.delete(requestId)
          reject(new Error(`IfcViewer: "${type}" timed out after ${timeoutMs}ms`))
        }, timeoutMs)
      })
      void this.whenReady().then(() => {
        if (this.disposed) return
        this.post({ type, requestId, ...params }, transfer)
      })
    })
  }

  /** Run now if the viewer has been asked to boot, else when it is. */
  private whenActive(fn: () => void): void {
    if (this.activated) fn()
    else this.activationQueue.push(fn)
  }

  /** The poster the article kit shows until the model is in. */
  private mountPoster(box: HTMLDivElement): void {
    const o = this.opts
    const poster = document.createElement('div')
    poster.className = 'ifcv-poster'
    Object.assign(poster.style, {
      position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
      alignItems: 'flex-start', gap: '10px', padding: '24px', boxSizing: 'border-box', color: '#fff',
      font: '14px/1.5 system-ui, -apple-system, Segoe UI, sans-serif', transition: 'opacity 400ms ease', zIndex: '2',
      background: o.poster
        ? `linear-gradient(to top, rgba(9,9,13,.94), rgba(9,9,13,.55) 55%, rgba(9,9,13,.1)), center / cover no-repeat url("${cssUrl(o.poster)}")`
        : 'linear-gradient(135deg, #15151c, #0d0d10)',
    })
    if (o.posterTitle) {
      const h = document.createElement('div')
      h.textContent = o.posterTitle
      Object.assign(h.style, { fontSize: '20px', fontWeight: '600', letterSpacing: '-0.01em' })
      poster.appendChild(h)
    }
    if (o.posterText) {
      const p = document.createElement('div')
      p.textContent = o.posterText
      Object.assign(p.style, { maxWidth: '60ch', opacity: '0.85' })
      poster.appendChild(p)
    }
    if (o.lazy) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.textContent = o.launchLabel ?? '▶ Open the 3D model'
      Object.assign(btn.style, {
        marginTop: '6px', padding: '10px 16px', border: '0', borderRadius: '8px', cursor: 'pointer',
        background: o.accent ?? 'var(--ifcv-accent, #0a8481)', color: '#fff', font: '600 13px system-ui, sans-serif',
      })
      btn.addEventListener('click', () => this.activate())
      poster.appendChild(btn)
    }
    box.appendChild(poster)
    this.posterEl = poster
    // Down once there is something to look at: a model, or a viewer with none to load.
    const hide = (): void => {
      poster.style.opacity = '0'
      poster.style.pointerEvents = 'none'
      setTimeout(() => poster.remove(), 450)
      this.posterEl = null
    }
    this.on('model-loaded', hide)
    this.on('ready', () => { if (!o.model && !o.scans?.length) setTimeout(hide, 300) })
  }

  /** The expand button of the article kit. */
  private mountFullscreenButton(box: HTMLDivElement): void {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.setAttribute('aria-label', 'Full screen')
    btn.title = 'Full screen'
    btn.textContent = '⤢'
    Object.assign(btn.style, {
      position: 'absolute', top: '10px', right: '10px', zIndex: '3', width: '32px', height: '32px',
      border: '0', borderRadius: '8px', cursor: 'pointer', color: '#fff', font: '16px/1 system-ui',
      background: 'rgba(9,9,13,.6)', backdropFilter: 'blur(6px)',
    })
    btn.addEventListener('click', () => { void this.toggleFullscreen() })
    box.appendChild(btn)
  }

  /**
   * `background: 'auto'`: paper on a light page, the dark studio on a dark one,
   * read from the page itself (the first opaque background up from the mount)
   * and followed when the reader switches theme.
   */
  private watchHostTheme(mount: HTMLElement): void {
    let last = hostIsLight(mount) ? 'paper' : 'studio'
    const update = (): void => {
      const next = hostIsLight(mount) ? 'paper' : 'studio'
      if (next === last) return
      last = next
      if (this._ready) void this.setBackground(next).catch(() => undefined)
    }
    const mo = new MutationObserver(() => requestAnimationFrame(update))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] })
    if (document.body) mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] })
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    mq?.addEventListener?.('change', update)
    this.cleanups.push(() => { mo.disconnect(); mq?.removeEventListener?.('change', update) })
  }

  private post(message: Record<string, unknown>, transfer: Transferable[] = []): void {
    const win = this.iframe.contentWindow
    if (!win) return
    // Never '*': a command addressed to any origin could be read by whatever
    // document the frame has been navigated to.
    if (!this.appOrigin) {
      console.error('IfcViewer: cannot resolve the viewer origin from baseUrl; command not sent')
      return
    }
    win.postMessage(message, this.appOrigin, transfer)
  }

  private readonly onMessage = (e: MessageEvent): void => {
    if (e.source !== this.iframe.contentWindow) return
    if (!this.appOrigin || e.origin !== this.appOrigin) return
    const data = e.data as AnyEvent | null
    if (!data || data.source !== 'ifc-validator' || typeof data.type !== 'string') return

    switch (data.type) {
      case 'ready': {
        this._ready = true
        if (Array.isArray(data.languages)) this.languages = (data.languages as unknown[]).filter((l): l is string => typeof l === 'string')
        this.readyResolvers.splice(0).forEach((r) => r())
        this.emit('ready', { languages: this.getLanguages() })
        break
      }
      case 'model-loaded': {
        const payload = data as unknown as ModelLoadedEvent
        if (data.requestId) this.settle(data.requestId, true, payload)
        this.emit('model-loaded', payload)
        break
      }
      case 'model-error': {
        const payload = data as unknown as ModelErrorEvent
        if (data.requestId) this.settle(data.requestId, false, new Error(payload.message || 'Model failed to load'))
        this.emit('model-error', payload)
        break
      }
      case 'model-progress':
        this.emit('model-progress', data as unknown as ModelProgressEvent)
        break
      case 'validation-completed':
        this.emit('validation-completed', data as unknown as ValidationCompletedEvent)
        break
      case 'validation-started':
        this.emit('validation-started', data as unknown as ValidationStartedEvent)
        break
      case 'validation-failed':
        this.emit('validation-failed', data as unknown as ValidationFailedEvent)
        break
      case 'element-selected':
        this.emit('element-selected', data as unknown as ElementSelectedEvent)
        break
      case 'pointcloud-picked':
        this.emit('pointcloud-picked', data as unknown as PointCloudPickedEvent)
        break
      case 'map-feature-picked':
        this.emit('map-feature-picked', data as unknown as MapFeaturePickedEvent)
        break
      case 'walk-changed':
        this.emit('walk-changed', { active: !!data.active, speed: Number(data.speed) })
        break
      case 'measurements-changed':
        this.emit('measurements-changed', data as unknown as MeasurementsState)
        break
      case 'tour-started':
        this.emit('tour-started', data as unknown as IfcViewerEventMap['tour-started'])
        break
      case 'tour-step':
        this.emit('tour-step', data as unknown as TourStepEvent)
        break
      case 'tour-ended':
        this.emit('tour-ended', { completed: !!data.completed })
        break
      case 'presentation-progress':
        this.emit('presentation-progress', data as unknown as PresentationProgressEvent)
        break
      case 'layer-feature-picked':
        this.emit('layer-feature-picked', stripEnvelope(data) as unknown as LayerFeaturePickedEvent)
        break
      case 'alert':
        this.emit('alert', stripEnvelope(data) as unknown as AlertEvent)
        break
      case 'result': {
        const rid = data.requestId
        if (!rid) break
        const r = this.requests.get(rid)
        if (!r) break
        clearTimeout(r.timer)
        this.requests.delete(rid)
        if (data.ok) r.resolve((data as { data?: unknown }).data)
        else r.reject(new Error(typeof data.error === 'string' ? data.error : 'request failed'))
        break
      }
    }
  }

  private emit<K extends keyof IfcViewerEventMap>(event: K, payload: IfcViewerEventMap[K]): void {
    this.listeners.get(event)?.forEach((cb) => {
      try { (cb as Listener<IfcViewerEventMap[K]>)(payload) } catch (err) { console.error('[IfcViewer] listener error:', err) }
    })
  }
}

// ─── <ifc-viewer> custom element ──────────────────────────────────────────────
// Zero-JS integration: drop the tag into any HTML/dashboard and set attributes.
//
//   <ifc-viewer model="https://host/a.ifc" ui="minimal" accent="#3fa866"
//   <ifc-viewer model="https://host/a.ifc" panels="scene,map"
//               style="display:block;height:520px"></ifc-viewer>
//   <ifc-viewer model="https://host/a.ifc" background="white"
//               map="terrain,buildings" solar="06-21T18:00"></ifc-viewer>
//   <ifc-viewer scene="https://host/plaza.scene.json" ui="client"></ifc-viewer>
//
// Events are re-dispatched as DOM CustomEvents named `ifcviewer:<type>` (detail =
// payload). The underlying IfcViewer is available via the element's `.viewer`.

const FORWARDED_EVENTS = [
  'ready', 'model-loaded', 'model-error', 'model-progress', 'validation-completed',
  'validation-started', 'validation-failed', 'element-selected',
  'pointcloud-picked', 'map-feature-picked', 'walk-changed', 'measurements-changed',
  'tour-started', 'tour-step', 'tour-ended', 'presentation-progress',
  'layer-feature-picked', 'alert',
] as const

export class IfcViewerElement extends HTMLElement {
  private _viewer: IfcViewer | null = null

  static get observedAttributes(): string[] { return ['model', 'lang', 'accent', 'background'] }

  /** The underlying IfcViewer instance (null before connected). */
  get viewer(): IfcViewer | null { return this._viewer }

  connectedCallback(): void {
    if (this._viewer) return
    if (!this.style.display) this.style.display = 'block'
    const host = document.createElement('div')
    // With aspect-ratio the figure sizes itself; otherwise it fills the element.
    host.style.cssText = this.hasAttribute('aspect-ratio') ? 'width:100%' : 'width:100%;height:100%'
    this.appendChild(host)

    const attr = (n: string): string | undefined => this.getAttribute(n) ?? undefined
    const boolAttr = (n: string): boolean | undefined => {
      if (!this.hasAttribute(n)) return undefined
      const v = this.getAttribute(n)
      return v !== 'false' && v !== '0' && v !== 'no'
    }

    const v = new IfcViewer(host, {
      ui: attr('ui') as IfcViewerPreset | undefined,
      panels: attr('panels')?.split(',').map((p) => p.trim()).filter(Boolean) as PanelName[] | undefined,
      lang: attr('lang'),
      accent: attr('accent'),
      validate: boolAttr('validate'),
      panel: boolAttr('panel'),
      // v1.18: <ifc-viewer ui="embed" tools="measure" toolbar="false" auto-frame="false">
      toolbar: boolAttr('toolbar'),
      tools: this.hasAttribute('tools')
        ? (this.getAttribute('tools') ?? '').split(',').map((t) => t.trim()).filter(Boolean) as EmbedTool[]
        : undefined,
      autoFrame: boolAttr('auto-frame'),
      baseUrl: attr('base-url'),
      model: attr('model'),
      background: attr('background'),
      // `map` alone (or map="1") is the map; a list names the layers.
      map: this.hasAttribute('map')
        ? (() => {
            const v = (this.getAttribute('map') ?? '').trim()
            if (v === '' || v === '1' || v === 'true') return true
            if (v === '0' || v === 'false') return undefined
            return v.split(',').map((t) => t.trim()).filter(Boolean) as Array<'terrain' | 'buildings' | 'showcase' | 'xray' | 'cut'>
          })()
        : undefined,
      solar: attr('solar'),
      moon: boolAttr('moon'),
      scans: attr('scans')?.split(',').map((u) => u.trim()).filter(Boolean),
      layers: attr('layers'),
      scene: attr('scene'),
      // Article kit (v1.15): <ifc-viewer ui="article" lazy poster="…" aspect-ratio="16/10">
      view: attr('view') as CameraView | undefined,
      fill: attr('fill') !== undefined ? Number(attr('fill')) : undefined,
      wheel: attr('wheel') as 'always' | 'ctrl' | undefined,
      lazy: attr('lazy') === 'visible' ? 'visible' : boolAttr('lazy'),
      poster: attr('poster'),
      posterTitle: attr('poster-title'),
      posterText: attr('poster-text'),
      launchLabel: attr('launch-label'),
      aspectRatio: attr('aspect-ratio'),
      turntable: this.hasAttribute('turntable')
        ? (Number(this.getAttribute('turntable')) > 0 ? Number(this.getAttribute('turntable')) : boolAttr('turntable'))
        : undefined,
      // Deep links (v1.19): <ifc-viewer rule="RULE_MISSING_TYPE" drawings="plan" site="41.38,2.17">
      rule: attr('rule'),
      flood: attr('flood'),
      analysis: attr('analysis'),
      site: (() => {
        const [lat, lon] = (attr('site') ?? '').split(',').map(Number)
        return Number.isFinite(lat) && Number.isFinite(lon) && attr('site') ? { lat, lon } : undefined
      })(),
      explore: boolAttr('explore'),
      drawings: attr('drawings') === 'plan' ? 'plan' : boolAttr('drawings') || undefined,
      pauseOffscreen: boolAttr('pause-offscreen'),
      fullscreenButton: boolAttr('fullscreen-button'),
      height: this.hasAttribute('aspect-ratio') ? undefined : '100%',
    })
    this._viewer = v
    for (const type of FORWARDED_EVENTS) {
      v.on(type, (detail) => this.dispatchEvent(new CustomEvent(`ifcviewer:${type}`, { detail, bubbles: true, composed: true })))
    }
  }

  disconnectedCallback(): void {
    this._viewer?.dispose()
    this._viewer = null
    this.innerHTML = ''
  }

  attributeChangedCallback(name: string, _old: string | null, val: string | null): void {
    if (!this._viewer || val == null) return
    if (name === 'lang') this._viewer.setLanguage(val)
    else if (name === 'model') void this._viewer.addFromUrl(val)
    else if (name === 'accent') void this._viewer.setAccent(val).catch(() => { /* invalid colour */ })
    else if (name === 'background') void this._viewer.setBackground(val).catch(() => { /* invalid spec */ })
  }

  // ── Convenience proxies to the underlying viewer ──────────────────────────
  add(name: string, bytes: ArrayBuffer | Uint8Array): Promise<ModelLoadedEvent> { return this._viewer!.add(name, bytes) }
  addFromUrl(url: string, name?: string): Promise<ModelLoadedEvent> { return this._viewer!.addFromUrl(url, name) }
  select(element: number | string, modelId?: string): void { this._viewer?.select(element, modelId) }
  findElements(query?: ElementQuery): Promise<ElementSummary[]> { return this._viewer!.findElements(query) }
  getProductData(query?: ProductDataQuery): Promise<ProductData> { return this._viewer!.getProductData(query) }
  isolate(ifcType?: string): void { this._viewer?.isolate(ifcType) }
  activate(): void { this._viewer?.activate() }
  frame(options?: FrameOptions): Promise<{ scope: CameraScope | 'element' }> { return this._viewer!.frame(options) }
  fit(): void { this._viewer?.fit() }
  getElement(element: number | string, modelId?: string): Promise<IfcElementData | null> { return this._viewer!.getElement(element, modelId) }
  validate(modelId?: string, options?: { force?: boolean }): Promise<ValidationRunResult> { return this._viewer!.validate(modelId, options) }
  getValidation(): Promise<ValidationSummary | null> { return this._viewer!.getValidation() }
  getValidationStatus(): Promise<ValidationStatus> { return this._viewer!.getValidationStatus() }
  toggleFullscreen(): Promise<void> { return this._viewer!.toggleFullscreen() }
  setTurntable(enabled?: boolean | number): Promise<{ active: boolean; speed: number }> { return this._viewer!.setTurntable(enabled) }
  bindSteps(steps: StoryStep[], options?: { rootMargin?: string }): () => void { return this._viewer!.bindSteps(steps, options) }
  getStats(): Promise<StatsResult> { return this._viewer!.getStats() }
  getIssues(opts?: { severity?: 'error' | 'warning' | 'info'; limit?: number; modelId?: string }): Promise<IssuesResult> { return this._viewer!.getIssues(opts) }
  screenshot(): Promise<string> { return this._viewer!.screenshot() }
  addFiles(files: Iterable<File> | ArrayLike<File>): Promise<AddedFile[]> { return this._viewer!.addFiles(files) }
  addPointCloud(name: string, bytes: ArrayBuffer | Uint8Array): Promise<string> { return this._viewer!.addPointCloud(name, bytes) }
  addPointCloudFromUrl(url: string, name?: string): Promise<string> { return this._viewer!.addPointCloudFromUrl(url, name) }
  listPointClouds(): Promise<PointCloudInfo[]> { return this._viewer!.listPointClouds() }
  removePointCloud(cloudId: string): Promise<void> { return this._viewer!.removePointCloud(cloudId) }
  clearPointClouds(): Promise<void> { return this._viewer!.clearPointClouds() }
  setPointCloudVisible(cloudId: string, visible: boolean): Promise<void> { return this._viewer!.setPointCloudVisible(cloudId, visible) }
  fitPointCloud(cloudId?: string): Promise<void> { return this._viewer!.fitPointCloud(cloudId) }
  setPointCloudDisplay(display: PointCloudDisplayOptions, renderBudget?: number): Promise<void> { return this._viewer!.setPointCloudDisplay(display, renderBudget) }
  inspectPointCloud(enabled?: boolean): Promise<void> { return this._viewer!.inspectPointCloud(enabled) }
  setBackground(background: BackgroundSpec): Promise<BackgroundState> { return this._viewer!.setBackground(background) }
  setSolar(opts?: SolarOptions): Promise<SolarState> { return this._viewer!.setSolar(opts) }
  setSiteContext(opts?: SiteContextOptions): Promise<SiteContextState> { return this._viewer!.setSiteContext(opts) }
  openScene(scene: string | SceneDocument): Promise<void> { return this._viewer!.openScene(scene) }
  exportScene(opts?: { title?: string; description?: string; camera?: boolean }): Promise<SceneExport> { return this._viewer!.exportScene(opts) }
  getLayerPresets(): Promise<LayerPreset[]> { return this._viewer!.getLayerPresets() }
  addLayer(spec: AddLayerSpec): Promise<DataLayerInfo> { return this._viewer!.addLayer(spec) }
  getLayers(): Promise<DataLayerInfo[]> { return this._viewer!.getLayers() }
  setLayerVisible(id: string, visible: boolean): Promise<DataLayerInfo> { return this._viewer!.setLayerVisible(id, visible) }
  frameLayer(id: string): Promise<void> { return this._viewer!.frameLayer(id) }
  removeLayer(id: string): Promise<void> { return this._viewer!.removeLayer(id) }
  getTwin(): Promise<TwinState> { return this._viewer!.getTwin() }
  setWalkMode(enabled: boolean, opts?: { speed?: number }): Promise<WalkState> { return this._viewer!.setWalkMode(enabled, opts) }
  addSection(opts?: AddSectionOptions): Promise<SectionsState & { id: string }> { return this._viewer!.addSection(opts) }
  removeSection(id?: string): Promise<SectionsState> { return this._viewer!.removeSection(id) }
  setMeasureTool(tool: MeasureTool | 'none'): Promise<void> { return this._viewer!.setMeasureTool(tool) }
  getMeasurements(): Promise<MeasurementsState> { return this._viewer!.getMeasurements() }
  setView(view: CameraView, scope?: CameraScope): void { this._viewer?.setView(view, scope) }
  startTour(template?: TourTemplate, opts?: { title?: string; autoplay?: TourAutoplay; includeImprovements?: boolean }): Promise<TourState> { return this._viewer!.startTour(template, opts) }
  playTour(tour: TourInput, opts?: { startAt?: number; autoplay?: TourAutoplay }): Promise<TourState> { return this._viewer!.playTour(tour, opts) }
  stopTour(): Promise<TourState> { return this._viewer!.stopTour() }
  createPresentation(recipe?: string, options?: PresentationOptions): Promise<PresentationState> { return this._viewer!.createPresentation(recipe, options) }
  exportPresentation(opts?: { resolution?: 720 | 1080 | 1440; music?: boolean }): Promise<PresentationVideo> { return this._viewer!.exportPresentation(opts) }
  exportModel(opts?: ExportModelOptions): Promise<ModelFile> { return this._viewer!.exportModel(opts) }
  createCover(opts?: CoverOptions): Promise<CoverState> { return this._viewer!.createCover(opts) }
  exportCover(opts?: { type?: 'png' | 'jpeg' | 'pdf' | 'pptx' | 'zip'; slide?: number }): Promise<CoverFile> { return this._viewer!.exportCover(opts) }
  getGroups(): Promise<SceneGroupsState> { return this._viewer!.getGroups() }
  isolateGroup(groupId: string | null): Promise<void> { return this._viewer!.isolateGroup(groupId) }
  frameGroup(groupId: string): Promise<void> { return this._viewer!.frameGroup(groupId) }
}

/**
 * Signs customers of IFC Viewer Online in from your page and works with their
 * models. See `./cloud.ts`; the app address defaults to where this SDK came from.
 */
export class IfcCloud extends IfcCloudBase {
  constructor(options: IfcCloudOptions) { super(options, resolveDefaultBaseUrl()) }
}
export { IfcCloudError } from './cloud'
export type { CloudAccount, CloudErrorCode, CloudModel, CloudProgress, CloudRequestOptions, CloudScope, IfcCloudOptions, ModelTarget } from './cloud'

/** Register the <ifc-viewer> element (idempotent). Auto-called on import. */
export function defineIfcViewerElement(tag = 'ifc-viewer'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) {
    customElements.define(tag, IfcViewerElement)
  }
}

if (typeof window !== 'undefined') {
  try { defineIfcViewerElement() } catch { /* non-fatal */ }
}

export default IfcViewer
