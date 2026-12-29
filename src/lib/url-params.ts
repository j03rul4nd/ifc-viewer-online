// ─── url-params.ts ────────────────────────────────────────────────────────────
// Parse the app's URL query string so an IFC model can be deep-linked or embedded
// in an <iframe> (blogs, articles, CDE panels, third-party screens) and the
// surrounding chrome tuned for the host context. Entirely client-side — works on
// static hosting (GitHub Pages) with no server.
//
// Examples:
//   ?model=https://cde.example.com/file.ifc
//   ?model=https://host/a.ifc,https://host/b.ifc&embed=1          (federated)
//   ?model=https://host/file.ifc&embed=1&ui=kiosk&validate=0
//   ?model=https://host/file.ifc&embed=1&select=1234&lang=es
//   ?model=https://host/file.ifc&map=terrain,buildings&scan=https://host/site.laz
//   ?model=https://host/file.ifc&embed=1&panels=scene,map   (only those tools)
//   ?model=https://host/file.ifc&embed=1&panels=-measurement (all but that one)
//   ?model=https://host/file.ifc&embed=1&bg=white&solar=06-21T18:00   (look + sun)
//   ?model=https://host/file.ifc&flood=extreme,1m,closed               (rain-flood run)
//   ?model=https://host/file.ifc&analysis=year:passive&site=43.87,-79.44 (solar analysis, elsewhere)
//   ?model=https://host/file.ifc&layers=https://host/twin-setup.json  (data layers)
//
// See docs/EMBED_URL_PARAMS.md for the full reference.

import { STEEL_DEMO_FILE, STEEL_DEMO_URL } from './steel/demo'
import { parsePanelAllowlist, type PanelId } from './ui/panel-rail'
import { parseBackgroundSpec, type BackgroundSettings } from './scene/background'
import { MAP_LOOKS } from './geo/map-look'
import { parseInterior, type InteriorSetting } from './scene-doc/scene-interior'
import { parseRails, type SceneRails } from './scene-doc/scene-rails'

export type EmbedUiPreset = 'minimal' | 'full' | 'kiosk' | 'client' | 'article' | 'embed'

const PRESETS: readonly EmbedUiPreset[] = ['minimal', 'full', 'kiosk', 'client', 'article', 'embed']

/** What the compact toolbar of the `embed` preset may carry (`?tools=`). */
export type EmbedTool = 'validate' | 'measure'
const EMBED_TOOLS: readonly EmbedTool[] = ['validate', 'measure']

/** What a `?flood=` deep link asks for (see AppUrlParams.flood). */
export interface FloodDeepLink {
  storm: 'shower' | 'storm' | 'intense' | 'extreme'
  cellM?: 1 | 2 | 5
  boundary?: 'free' | 'closed'
  infiltration?: 'none' | 'compacted' | 'loam' | 'sandy'
}

/** What an `?analysis=` deep link asks for (see AppUrlParams.analysis). */
export interface AnalysisDeepLink {
  period: 'year' | 'hotSeason' | 'coldSeason' | 'winterSolstice' | 'summerSolstice' | 'equinox'
  metric?: 'passive' | 'irradiation' | 'sunHours' | 'probableSun' | 'skyView'
  /** Base temperature of the passive impact, °C. */
  baseC?: number
  precision?: 'fast' | 'standard' | 'fine'
}

/** A study location a link asks for (`?site=lat,lon`). */
export interface SiteOverride {
  lat: number
  lon: number
}

/** Named views a `?view=` deep link may ask for (the camera presets). */
const VIEWS = ['iso', 'top', 'bottom', 'front', 'back', 'left', 'right'] as const
export type UrlView = typeof VIEWS[number]

/** How the mouse wheel behaves: always zooms, or only with Ctrl/⌘ held. */
export type WheelMode = 'always' | 'ctrl'

/** Parsed, validated view of the relevant URL query params. */
export interface AppUrlParams {
  /** Public IFC URLs to auto-load (comma-separated `model`/`src`/`url`, or repeated). */
  modelUrls: string[]
  /** Optional display file names, positionally parallel to `modelUrls`. */
  fileNames: string[]
  /** Embed mode on — slims the chrome for iframe hosting. */
  embed: boolean
  /** Chrome preset; defaults to 'minimal' when embed is on. */
  preset: EmbedUiPreset
  /** Run validation automatically after load (default true). */
  autoValidate: boolean
  /** `?expect=1`: the host is about to hand over a file (`ifcviewer:load-bytes`), so nobody is asked for one. */
  expect?: boolean
  /** `?profile=quality`: the rules this page checks with, `none` for the ordinary ones, so its score is the one the host shows. */
  profile?: string
  /** UI language code requested by the host (validated by the caller). */
  lang?: string
  /** Accent colour (validated `#rgb`/`#rrggbb`) to theme the viewer to a host. */
  accent?: string
  /** expressId to select + frame once the model has loaded. */
  select?: number
  /** Canonical IFC class to isolate after load, e.g. "IFCWALL" (best-effort). */
  isolate?: string
  /**
   * `?rule=RULE_MISSING_TYPE`: once the model is validated, open that rule's
   * group and show its elements in 3D. The /fix/<rule>/ guides link here.
   */
  rule?: string
  /**
   * Invite / campaign tag from `?ref=` (alias `?invite=`). Opaque, non-PII —
   * an outreach identifier like `li_ignacy`, `hn`, `md_<slug>`. Consumed by
   * attribution.ts; never rendered as a person's name. See
   * personalized-invite-system-research.md §11.
   */
  ref?: string
  /**
   * Sun-study deep link (`?solar=YYYY-MM-DDTHH:MM` or evergreen
   * `?solar=MM-DDTHH:MM`): open the Sun & Moon study at this SITE-LOCAL wall
   * time once the model loads. Only honoured when the model's location can be
   * resolved — a deep link must never pop the blocking default-location notice.
   */
  solar?: { year?: number; month: number; day: number; minutes: number }
  /**
   * `?bg=` — the scene background for this page view: a preset (`white`,
   * `paper`, `blueprint`, `sky`, `studio`), one colour (`f4f4f5`) or a
   * top,bottom gradient (`dbeafe,ffffff`). Not saved as the visitor's
   * preference. See parseBackgroundSpec.
   */
  background?: BackgroundSettings
  /** `?moon=1` — enable the moon light for the solar deep link. */
  solarMoon?: boolean
  /**
   * Rain-flood deep link (`?flood=extreme`, `?flood=storm,1m,closed,loam`):
   * once the models are in, build the flood grid and run that storm. Tokens in
   * any order: a storm (shower, storm, intense, extreme), a cell size (1m, 2m,
   * 5m), the edges (free, closed) and a soil (sealed, compacted, loam, sandy).
   * Only the storm is required; the rest keep the panel's defaults.
   */
  flood?: FloodDeepLink
  /**
   * Solar-analysis deep link (`?analysis=year:passive`, `?analysis=hot:base21`):
   * once every `?model=` is in, open the analysis and run that period, showing
   * that metric. Tokens in any order, `:` or `,` between them: a period (year,
   * hot, cold, winter, summer, equinox; default year), a metric (passive,
   * active = irradiation, sun, probable, sky), `base<°C>` and a precision (fast,
   * standard, fine). Unknown tokens are ignored. The climate is never fetched
   * without a click: without a cached one the panel asks first.
   */
  analysis?: AnalysisDeepLink
  /**
   * `?site=43.87,-79.44` — study the model's sun and climate AT this place
   * (the solar location only, never the map), keeping the model's own north.
   * Lets a link ask "this building, in that climate".
   */
  site?: SiteOverride
  /**
   * `?map=1` — drop the model onto the basemap once it loads, using its own
   * georeferencing. Extra tokens turn on the layers a demo usually wants:
   * `?map=terrain,buildings,showcase`.
   *
   * Only worth anything for a georeferenced model: with nothing to place the
   * building by, map mode has to ask the user where it is, and a deep link that
   * opens a "where is this?" dialog is worse than one that does nothing.
   */
  map?: MapDeepLink
  /**
   * `?scan=<url>` — point clouds to fetch and load alongside the model
   * (comma-separated or repeated, like `model`).
   *
   * The scan lands wherever the alignment ladder puts it. When it shares a
   * projected CRS with the model that is exact; when it does not, the panel
   * says so rather than pretending.
   */
  scanUrls: string[]
  /**
   * `?layers=<url>` — a data-layer setup (exported from the Data layers panel)
   * to open: sources, styles, groups, alerts. The JSON is hosted wherever the
   * sharer likes (CORS needed). While it is in the URL it is what the scene
   * shows: the visitor's own saved layers are neither restored nor touched.
   */
  layersUrl?: string
  /**
   * `?view=iso` — once every model has loaded, frame them from this preset with
   * a tight fit (`?fill=0.85` of the frame). The `article` preset implies
   * `view=iso`. See camera-framing fitPose.
   */
  view?: UrlView
  /** `?fill=` — share of the frame the model fills (0.2–0.98) for `view`. */
  fill?: number
  /**
   * `?autoframe=0` / `1` — frame the scene again every time a load settles,
   * from `view` (default iso) with a margin. Default: on in the `embed`
   * preset, off elsewhere (where the loader's own fit stays as it was).
   */
  autoFrame?: boolean
  /**
   * `?wheel=ctrl` — the wheel scrolls the host page and zooms only with
   * Ctrl/⌘ held, like an embedded map. The `article` preset implies it: a
   * reader scrolling past a figure must not get stuck zooming into it.
   */
  wheel?: WheelMode
  /**
   * `?explore=1` / `?explore=0` — the scene explorer over the canvas: what a
   * click picked (element data, live values, map features), an "Explore" list
   * of the twin's live points and models, and buttons to move around. On by
   * default in the canvas-only presets (`article`, `kiosk`) when a scene is
   * open; undefined = that default.
   */
  explore?: boolean
  /**
   * `?turntable=1` (6°/s) or `?turntable=<deg/s>` — a slow idle orbit once
   * the model is in, stopped by the visitor's first touch. Never under
   * prefers-reduced-motion. Since v1.15.
   */
  turntable?: number
  /**
   * `?grid=0` — no ground grid under the model (product pages, catalogue shots).
   * Undefined = the viewer's default (grid on).
   */
  grid?: boolean
  /**
   * `?finish=daylight` — the IFC colours under soft daylight (the default studio
   * light bounces navy off the ground, which turns walls blue on a light page);
   * `?finish=clay` — one sober matte tone, same light;
   * `?finish=file` — the colours written in the IFC, not the palette by class. On the
   * map, a model that lies under the ground also gets light of its own.
   * Default: the palette by class, studio light.
   */
  finish?: 'clay' | 'daylight' | 'file'
  /** `?anchor=first` — with several located models, the map stands on the first of the link, not on the last to attach. */
  anchor?: 'first'
  /**
   * `?camera=px,py,pz,tx,ty,tz` — open on this exact camera (scene metres, Y
   * up: eye then orbit target), once the models are in. Wins over `view`.
   */
  camera?: { position: [number, number, number]; target: [number, number, number] }
  /**
   * `?section=px,py,pz,nx,ny,nz` — open with one section cut: a point on the
   * plane and the direction of the side that STAYS (scene metres, Y up).
   */
  section?: { point: [number, number, number]; normal: [number, number, number] }
  /**
   * `?hide=w123,w456` — OpenStreetMap features to hide in map mode for this
   * page view (not saved as the visitor's own hidden features).
   */
  hideFeatures: string[]
  /** `?rails=y,carM,w1,w2;…` — mapped tracks whose height the page's models know (scene-doc/scene-rails). */
  rails: SceneRails[]
  /** `?interior=on,1,4200` — the light inside a model under the ground (scene-doc/scene-interior). */
  interior?: InteriorSetting
  /**
   * `?scene=<url>` — a scene document (docs/SCENE_FORMAT.md) to open. It is
   * resolved before the app mounts and contributes its own parameters (see
   * setSceneParams); kept here so the app knows a scene is in charge.
   */
  sceneUrl?: string
  /** Granular chrome overrides. `undefined` = fall back to the preset default. */
  overrides: {
    toolbar?: boolean
    tree?: boolean
    sidebar?: boolean
    panel?: boolean
    home?: boolean
    cameraControls?: boolean
    /** `rail=0` — the icon rail of tool panels on the right edge. */
    rail?: boolean
    /** `stats=0` — the model info chip (size, element count, GPU backend). */
    stats?: boolean
    /**
     * `panels=scene,map` allows exactly those tools; `panels=-measurement`
     * subtracts. Undefined means no opinion. One parameter for all nine
     * panels, and for every one we add — see docs/RIGHT_EDGE.md.
     */
    panels?: PanelId[]
    /** `tools=validate,measure` — the compact toolbar's tools (`embed`); `tools=` for none. */
    tools?: EmbedTool[]
  }
}

/** What `?map=` asked for. Omitted fields leave the app's own defaults alone. */
export interface MapDeepLink {
  enabled: boolean
  /**
   * `look=<id>` or `look=<from>..<to>` (map-look MAP_LOOKS ids): open in a look,
   * or play a time-of-day transition between two once the scene is built.
   */
  look?: string
  lookTo?: string
  terrain?: boolean
  buildings?: boolean
  /** `showcase` also downloads the authored props — heavier, and the nicer shot. */
  detail?: 'showcase'
  /** `under` / `xray` / `cut` tokens: open in the underground view (subsurface.ts). */
  subsurface?: 'under' | 'xray' | 'cut'
  /** `base:<id>`: the basemap to open on (lib/geo/providers ids). */
  basemap?: string
}

/** Fully-resolved chrome flags — preset defaults with per-param overrides applied. */
export interface EmbedChrome {
  embed: boolean
  showToolbar: boolean
  showTree: boolean
  showSidebar: boolean
  /** Auto-open the validation panel once a model loads. */
  openPanel: boolean
  /** Show the "back to home" button. */
  showHome: boolean
  showCameraControls: boolean
  /** The icon rail of tool panels. */
  showRail: boolean
  /** The model info chip (file size, element count, GPU backend). */
  showModelInfo: boolean
  /** The collapsed validation / IDS bar at the bottom. */
  showValidation: boolean
  /**
   * Presentation quiet: no floating load indicator, no cache badge, no toasts.
   * The host shows its own progress (the `model-progress` events) and the
   * frame stays a picture.
   */
  quiet: boolean
  /**
   * Which rail panels this audience gets, or undefined for all that apply.
   *
   * A list rather than a flag per tool: the rail is where every new tool lands,
   * so a host must be able to scope it once and stay correct as we ship more.
   */
  panels?: PanelId[]
  /**
   * `full`: the app's toolbar (Open, Validate, Check, View, Tools, Capture,
   * Share, help, account, language). `compact` (the `embed` preset): the file
   * name and `toolbarTools` only — the host supplies the file and owns
   * sharing and accounts, so none of those belong in its page.
   */
  toolbarVariant: 'full' | 'compact'
  /** The compact toolbar's tools (`?tools=`). */
  toolbarTools: EmbedTool[]
  /**
   * The properties panel starts closed and opens itself when the visitor
   * selects an element (`embed`): the model gets the whole frame until there
   * is something to inspect.
   */
  propertiesOnSelect: boolean
}

// ── Boolean param parsing ──────────────────────────────────────────────────────
// `?embed` (no value) reads as "" via URLSearchParams.get and means true.
const TRUTHY = new Set(['1', 'true', 'yes', 'on', ''])
const FALSY  = new Set(['0', 'false', 'no', 'off'])

function parseFinish(v: string | null): 'clay' | 'daylight' | 'file' | undefined {
  const f = (v ?? '').trim().toLowerCase()
  return f === 'clay' || f === 'daylight' || f === 'file' ? f : undefined
}

function parseBool(v: string | null): boolean | undefined {
  if (v == null) return undefined
  const s = v.trim().toLowerCase()
  if (TRUTHY.has(s)) return true
  if (FALSY.has(s)) return false
  return undefined
}

// ── Pretty invite path: /i/<code> or /invite/<code> ───────────────────────────
// The Vercel SPA rewrite already serves index.html for any non-/assets/ path, so
// a pretty invite link needs only this parser (no infra change). The code charset
// matches sanitizeInviteCode so the value is always PostHog-safe / non-PII.
const INVITE_PATH_RE = /^\/(?:i|invite)\/([A-Za-z0-9_-]{1,64})\/?$/

/**
 * Extract an invite code from a pretty path (`/i/<code>` or `/invite/<code>`),
 * accounting for the app's BASE_URL. Returns undefined when the path isn't an
 * invite path. SSR-safe (defaults to the live pathname in the browser).
 */
/** `?rule=`: a validator rule id (RULE_ + upper snake case), or undefined. */
export function parseRuleParam(raw: string | null): string | undefined {
  const v = raw?.trim().toUpperCase()
  return v && /^RULE_[A-Z0-9_]{2,60}$/.test(v) ? v : undefined
}

export function parseInvitePath(pathname?: string): string | undefined {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')
  const base = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '')
  const rel = base && path.startsWith(base) ? path.slice(base.length) : path
  const m = INVITE_PATH_RE.exec(rel || '/')
  return m ? m[1] : undefined
}

/**
 * Accept absolute http(s) URLs and root-relative paths; reject the rest.
 *
 * THE LEADING SLASH IS NOT PEDANTRY. These lists are comma-separated, so a
 * rejected URL that happens to contain a comma leaves its tail behind as a
 * separate entry: `?scan=data:text/plain,x` splits into `data:text/plain`
 * (rejected on its scheme) and a bare `x`. Resolved against the current page
 * that is a perfectly good same-origin URL, so without this it sails through
 * and the app goes off to fetch a path nobody asked for.
 *
 * Requiring `/` costs nothing — every relative link a host would write, and
 * every one we write ourselves, is root-relative — and it makes the tail of a
 * rejected URL stay rejected.
 */
/**
 * Scenes shipped with the site, opened by a short name: `?scene=grandvalira`
 * reads `/scenes/grandvalira.scene.json`. Anything else is taken as a URL.
 */
export const NAMED_SCENES: readonly string[] = ['grandvalira']

/** A `?scene=` value to the address to fetch (a named scene → its bundled file). */
export function resolveSceneParam(v: string | null | undefined): string {
  const raw = (v ?? '').trim()
  return NAMED_SCENES.includes(raw.toLowerCase()) ? `/scenes/${raw.toLowerCase()}.scene.json` : raw
}

export function isLoadableUrl(u: string): boolean {
  const raw = u?.trim()
  if (!raw) return false
  if (!/^https?:\/\//i.test(raw) && !raw.startsWith('/')) return false
  try {
    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost/'
    const parsed = new URL(raw, base)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function splitList(values: string[]): string[] {
  return values
    .flatMap((v) => v.split(','))
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Parameters a scene document contributes (scene-boot.ts), merged UNDER the
 * real query string: what the visitor's URL says explicitly still wins, so
 * `?scene=…&bg=white` opens the scene on white.
 */
let sceneParams: URLSearchParams | null = null
export function setSceneParams(q: URLSearchParams | null): void { sceneParams = q }

function withSceneParams(p: URLSearchParams): URLSearchParams {
  if (!sceneParams) return p
  const merged = new URLSearchParams(sceneParams)
  for (const key of new Set(p.keys())) {
    merged.delete(key)
    for (const v of p.getAll(key)) merged.append(key, v)
  }
  return merged
}

/** `px,py,pz,tx,ty,tz` → a camera, or undefined when it is not six finite numbers. */
function parseCamera(v: string | null): AppUrlParams['camera'] {
  if (!v) return undefined
  const n = v.split(',').map((x) => Number(x.trim()))
  if (n.length !== 6 || !n.every(Number.isFinite)) return undefined
  return { position: [n[0], n[1], n[2]], target: [n[3], n[4], n[5]] }
}

/** `px,py,pz,nx,ny,nz` → a section cut, or undefined when it is not six finite numbers with a direction. */
function parseSection(v: string | null): AppUrlParams['section'] {
  const c = parseCamera(v)
  return c && Math.hypot(...c.target) > 1e-6 ? { point: c.position, normal: c.target } : undefined
}

/** Parse the given query string (defaults to the live `window.location.search`). */
export function parseAppUrlParams(search?: string): AppUrlParams {
  const qs = search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const p = search === undefined ? withSceneParams(new URLSearchParams(qs)) : new URLSearchParams(qs)

  const rawModels = splitList([...p.getAll('model'), ...p.getAll('src'), ...p.getAll('url')])
  const modelUrls = rawModels.filter(isLoadableUrl)
  const fileNames = splitList([...p.getAll('name'), ...p.getAll('file')])
  // `?steel=demo`: the guided steel takeoff demo loads its static hall like any
  // deep-linked model, and only that one (lib/steel/demo).
  if (p.get('steel') === 'demo') { modelUrls.splice(0, modelUrls.length, STEEL_DEMO_URL); fileNames.splice(0, fileNames.length, STEEL_DEMO_FILE) }

  const uiParam = (p.get('ui') ?? '').trim().toLowerCase()
  const preset: EmbedUiPreset = (PRESETS as readonly string[]).includes(uiParam)
    ? (uiParam as EmbedUiPreset)
    : 'minimal'

  // Embed mode turns on with ?embed, with an explicit ?ui=<preset>, or implicitly
  // when the only thing the host passed is a model (so a bare deep-link still works
  // as the full app — embed must be opt-in).
  const embed = parseBool(p.get('embed')) === true || (PRESETS as readonly string[]).includes(uiParam)

  const selectRaw = Number.parseInt(p.get('select') ?? '', 10)
  const isolateRaw = (p.get('isolate') ?? '').trim().toUpperCase()
  const refRaw = sanitizeInviteCode(p.get('ref') ?? p.get('invite'))
  const lang = (p.get('lang') ?? '').trim() || undefined
  const accentRaw = (p.get('accent') ?? '').trim()
  // Accept "#rgb"/"#rrggbb" or the same without the leading '#'. Reject anything
  // else to keep it safe to inject into a CSS custom property.
  const accentHex = /^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(accentRaw)
    ? (accentRaw.startsWith('#') ? accentRaw : `#${accentRaw}`)
    : undefined

  return {
    modelUrls,
    fileNames,
    embed,
    preset,
    autoValidate: parseBool(p.get('validate')) !== false,
    ...(parseBool(p.get('expect')) ? { expect: true } : {}),
    ...(/^[a-z0-9-]{1,40}$/i.test(p.get('profile') ?? '') ? { profile: p.get('profile')! } : {}),
    lang,
    accent: accentHex,
    select: Number.isFinite(selectRaw) && selectRaw > 0 ? selectRaw : undefined,
    isolate: isolateRaw ? canonicalIfcType(isolateRaw) : undefined,
    rule: parseRuleParam(p.get('rule')),
    ref: refRaw,
    background: parseBackgroundSpec(p.get('bg') ?? '') ?? undefined,
    solar: parseSolarParam(p.get('solar')),
    solarMoon: parseBool(p.get('moon')),
    flood: parseFloodParam(p.get('flood')),
    analysis: parseAnalysisParam(p.get('analysis')),
    site: parseSiteParam(p.get('site')),
    map: withLook(parseMapParam(p.get('map')), p.get('look')),
    scanUrls: splitList(p.getAll('scan')).filter(isLoadableUrl),
    layersUrl: [p.get('layers') ?? ''].map((u) => u.trim()).find(isLoadableUrl),
    view: parseView(p.get('view')) ?? (preset === 'article' && embed ? 'iso' : undefined),
    fill: parseFill(p.get('fill')),
    autoFrame: parseBool(p.get('autoframe')),
    wheel: parseWheel(p.get('wheel')) ?? (preset === 'article' && embed ? 'ctrl' : undefined),
    explore: parseBool(p.get('explore')),
    turntable: parseTurntable(p.get('turntable')),
    grid: parseBool(p.get('grid')),
    finish: parseFinish(p.get('finish')),
    anchor: p.get('anchor') === 'first' ? 'first' : undefined,
    camera: parseCamera(p.get('camera')),
    section: parseSection(p.get('section')),
    hideFeatures: (p.get('hide') ?? '').split(',').map((x) => x.trim()).filter((x) => /^[nwr]\d{1,15}$/.test(x)).slice(0, 200),
    rails: parseRails(p.get('rails')),
    interior: parseInterior(p.get('interior')),
    sceneUrl: [resolveSceneParam(p.get('scene'))].find(isLoadableUrl),
    overrides: {
      toolbar:        parseBool(p.get('toolbar')),
      tree:           parseBool(p.get('tree')),
      sidebar:        parseBool(p.get('sidebar')),
      panel:          parseBool(p.get('panel')),
      home:           parseBool(p.get('home')),
      cameraControls: parseBool(p.get('controls')),
      rail:           parseBool(p.get('rail')),
      stats:          parseBool(p.get('stats')),
      panels: parsePanelAllowlist(p.get('panels')),
      tools:  parseToolList(p.get('tools')),
    },
  }
}

/**
 * `?map=1` / `?map=0`, or a comma list of layers: `terrain`, `buildings`,
 * `showcase`, plus `base:<id>` for the basemap. Naming a layer implies the map itself — `?map=terrain` meaning
 * "terrain but no map" is not a thing anyone wants.
 *
 * An unrecognised token turns the map on and is otherwise ignored, on purpose:
 * a typo in one layer should not silently cost the host the whole feature.
 */
const LOOK_IDS: readonly string[] = MAP_LOOKS.map((l) => l.id)

/**
 * `?look=` rides on the map: it says how the site is lit, so without `?map`
 * there is nothing to light and it is ignored. Unknown ids are dropped (a typo
 * must not cost the host the map).
 */
export function withLook(map: MapDeepLink | undefined, v: string | null): MapDeepLink | undefined {
  if (!map || !v) return map
  const [from, to] = v.trim().toLowerCase().split('..').map((s) => s.trim())
  const ok = (id: string | undefined) => (id && LOOK_IDS.includes(id) ? id : undefined)
  const look = ok(from)
  const lookTo = ok(to)
  return { ...map, ...(look ? { look } : {}), ...(look && lookTo && lookTo !== look ? { lookTo } : {}) }
}

function parseMapParam(v: string | null): MapDeepLink | undefined {
  if (v === null) return undefined
  const raw = v.trim().toLowerCase()
  const bool = parseBool(raw)
  if (bool === false) return undefined
  if (bool === true || raw === '') return { enabled: true }

  const tokens = raw.split(',').map((t) => t.trim()).filter(Boolean)
  if (tokens.length === 0) return { enabled: true }
  const link: MapDeepLink = { enabled: true }
  for (const token of tokens) {
    if (token === 'terrain')   link.terrain = true
    if (token === 'buildings') link.buildings = true
    if (token === 'showcase')  link.detail = 'showcase'
    if (/^base:[a-z0-9-]{2,40}$/.test(token)) link.basemap = token.slice(5)
    if (token === 'under' || token === 'xray' || token === 'cut') link.subsurface = token
  }
  return link
}

/** `?tools=validate,measure`; empty means none; unknown names are ignored. */
function parseToolList(v: string | null): EmbedTool[] | undefined {
  if (v === null) return undefined
  return v.split(',').map((t) => t.trim().toLowerCase())
    .filter((t, i, all): t is EmbedTool => (EMBED_TOOLS as readonly string[]).includes(t) && all.indexOf(t) === i)
}

function parseView(v: string | null): UrlView | undefined {
  const raw = (v ?? '').trim().toLowerCase()
  return (VIEWS as readonly string[]).includes(raw) ? raw as UrlView : undefined
}

function parseFill(v: string | null): number | undefined {
  if (v === null) return undefined
  const n = Number.parseFloat(v)
  if (!Number.isFinite(n)) return undefined
  // Accept a ratio (0.85) or a percentage (85).
  const r = n > 1 ? n / 100 : n
  return Math.min(0.98, Math.max(0.2, r))
}

function parseTurntable(v: string | null): number | undefined {
  if (v === null) return undefined
  const b = parseBool(v)
  if (b === true) return 6
  if (b === false) return undefined
  const n = Number.parseFloat(v)
  return Number.isFinite(n) && n > 0 ? Math.min(90, n) : undefined
}

function parseWheel(v: string | null): WheelMode | undefined {
  const raw = (v ?? '').trim().toLowerCase()
  if (raw === 'ctrl' || raw === 'modifier' || raw === 'cmd') return 'ctrl'
  if (raw === 'always' || raw === 'zoom') return 'always'
  return undefined
}

/** Mirror of the viewer's canonicalType() so isolate=IfcWallStandardCase matches. */
export function canonicalIfcType(raw: string): string {
  return raw.replace('STANDARDCASE', '').replace('ELEMENTEDCASE', '')
}

/** `extreme` or `storm,1m,closed,loam` — tokens in any order, the storm required. */
function parseFloodParam(v: string | null): FloodDeepLink | undefined {
  if (!v) return undefined
  const out: Partial<FloodDeepLink> = {}
  for (const raw of v.toLowerCase().split(',')) {
    const t = raw.trim()
    if (t === 'shower' || t === 'storm' || t === 'intense' || t === 'extreme') out.storm = t
    else if (t === '1m' || t === '2m' || t === '5m') out.cellM = Number(t[0]) as 1 | 2 | 5
    else if (t === 'free' || t === 'closed') out.boundary = t
    else if (t === 'sealed') out.infiltration = 'none'
    else if (t === 'compacted' || t === 'loam' || t === 'sandy') out.infiltration = t
  }
  return out.storm ? out as FloodDeepLink : undefined
}

// The words a link may use for each part of `?analysis=`. Short ones first —
// they are what a person types — and the panel's own ids as aliases, so a link
// built from the store's state reads back the same.
const ANALYSIS_PERIODS: Record<string, AnalysisDeepLink['period']> = {
  year: 'year', annual: 'year',
  hot: 'hotSeason', hotseason: 'hotSeason',
  cold: 'coldSeason', coldseason: 'coldSeason',
  winter: 'winterSolstice', wintersolstice: 'winterSolstice',
  summer: 'summerSolstice', summersolstice: 'summerSolstice',
  equinox: 'equinox',
}
const ANALYSIS_METRICS: Record<string, NonNullable<AnalysisDeepLink['metric']>> = {
  passive: 'passive',
  // SOLARCHVISION's "active" view is plain irradiation: what a collector sees.
  active: 'irradiation', irradiation: 'irradiation',
  sun: 'sunHours', sunhours: 'sunHours',
  probable: 'probableSun', probablesun: 'probableSun',
  sky: 'skyView', skyview: 'skyView',
}
/** The range the panel accepts for the passive base temperature, °C. */
const ANALYSIS_BASE_MIN_C = -10
const ANALYSIS_BASE_MAX_C = 40

/**
 * `year:passive`, `hot,base21`, `cold:active:fast`, or `1` — tokens in any
 * order, `:` or `,` between them. The period defaults to the year; a metric
 * left out keeps the panel's own. `base<°C>` / `base=<°C>` (decimals and a
 * minus sign allowed) outside −10…40 is dropped rather than clamped: a typo
 * should not silently weigh the sun against a base nobody asked for.
 */
function parseAnalysisParam(v: string | null): AnalysisDeepLink | undefined {
  if (v === null) return undefined
  const raw = v.trim().toLowerCase()
  const bool = parseBool(raw)
  if (bool === false) return undefined
  const out: AnalysisDeepLink = { period: 'year' }
  if (bool === true) return out
  for (const part of raw.split(/[:,]/)) {
    const t = part.trim()
    if (!t) continue
    // Own keys only: `constructor` or `toString` in a link must not reach the store.
    if (Object.prototype.hasOwnProperty.call(ANALYSIS_PERIODS, t)) { out.period = ANALYSIS_PERIODS[t]; continue }
    if (Object.prototype.hasOwnProperty.call(ANALYSIS_METRICS, t)) { out.metric = ANALYSIS_METRICS[t]; continue }
    if (t === 'fast' || t === 'standard' || t === 'fine') { out.precision = t; continue }
    const base = /^base=?(-?\d+(?:\.\d+)?)$/.exec(t)
    if (base) {
      const c = Number(base[1])
      if (Number.isFinite(c) && c >= ANALYSIS_BASE_MIN_C && c <= ANALYSIS_BASE_MAX_C) out.baseC = c
    }
  }
  return out
}

/**
 * An `?analysis=` value that reads back as `link` — what a link built by the
 * app (a copied walkthrough) carries forward. The ids lower-cased are the
 * parser's own aliases.
 */
export function analysisParam(link: AnalysisDeepLink): string {
  const parts: string[] = [link.period.toLowerCase()]
  if (link.metric) parts.push(link.metric.toLowerCase())
  if (link.baseC !== undefined && Number.isFinite(link.baseC)) parts.push(`base${link.baseC}`)
  if (link.precision) parts.push(link.precision)
  return parts.join(':')
}

/** A `?site=` value that reads back as `site`. */
export function siteParam(site: SiteOverride): string {
  return `${site.lat},${site.lon}`
}

/**
 * `43.87,-79.44` → a study location, or undefined unless both are finite and
 * on the globe. Anything else (one number, three, a city name) is ignored: a
 * link that cannot say where must leave the model where it is.
 */
function parseSiteParam(v: string | null): SiteOverride | undefined {
  if (!v) return undefined
  const parts = v.split(',').map((x) => x.trim())
  if (parts.length !== 2 || parts.some((x) => x === '')) return undefined
  const [lat, lon] = parts.map(Number)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return undefined
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined
  return { lat, lon }
}

/** `YYYY-MM-DDTHH:MM` (exact) or `MM-DDTHH:MM` (evergreen — current year). */
function parseSolarParam(v: string | null): AppUrlParams['solar'] {
  if (!v) return undefined
  const m = /^(?:(\d{4})-)?(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v.trim())
  if (!m) return undefined
  const year = m[1] ? parseInt(m[1], 10) : undefined
  const month = parseInt(m[2], 10)
  const day = parseInt(m[3], 10)
  const hour = parseInt(m[4], 10)
  const minute = parseInt(m[5], 10)
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return undefined
  return { year, month, day, minutes: hour * 60 + minute }
}

/**
 * Invite/campaign tag sanitizer. Accepts an opaque outreach identifier
 * (`[A-Za-z0-9_-]`, 1–64 chars) and rejects anything else, so the value is
 * always safe to use as a PostHog property and never carries free-text/PII.
 */
function sanitizeInviteCode(v: string | null): string | undefined {
  if (!v) return undefined
  const s = v.trim()
  return /^[A-Za-z0-9_-]{1,64}$/.test(s) ? s : undefined
}

const APP_TOOLBAR: Pick<EmbedChrome, 'toolbarVariant' | 'toolbarTools' | 'propertiesOnSelect'> = {
  toolbarVariant: 'full', toolbarTools: [...EMBED_TOOLS], propertiesOnSelect: false,
}
const TOOLS = { showRail: true, showModelInfo: true, showValidation: true, quiet: false, ...APP_TOOLBAR } as const
const CANVAS = { showRail: false, showModelInfo: false, showValidation: false, quiet: true, ...APP_TOOLBAR } as const

const PRESET_CHROME: Record<EmbedUiPreset, Omit<EmbedChrome, 'embed'>> = {
  minimal: { showToolbar: true,  showTree: false, showSidebar: true,  openPanel: false, showHome: false, showCameraControls: true,  ...TOOLS },
  full:    { showToolbar: true,  showTree: true,  showSidebar: true,  openPanel: true,  showHome: false, showCameraControls: true,  ...TOOLS },
  // "3D canvas only", as documented. It used to keep the tool rail, the model
  // info chip, the validation bar and the load indicator, which is what made a
  // kiosk figure look like a screenshot of the app.
  kiosk:   { showToolbar: false, showTree: false, showSidebar: false, openPanel: false, showHome: false, showCameraControls: false, ...CANVAS },
  // A figure in an article (v1.14): the kiosk canvas, plus the presentation
  // defaults a reader needs — a tight iso framing once loaded (`view=iso`) and
  // a wheel that scrolls the page unless Ctrl/⌘ is held (`wheel=ctrl`). Tool
  // panels a host opens over the bridge (measure, sun, walk) still mount.
  article: { showToolbar: false, showTree: false, showSidebar: false, openPanel: false, showHome: false, showCameraControls: false, ...CANVAS },
  // Inside a host application (v1.18, e.g. a manufacturer's product page):
  // the host supplies the file and owns sharing and accounts. The 3D view,
  // the properties of what the visitor clicks, and — in a compact toolbar —
  // Validate and Measure. No Open, Share, account or language controls, no
  // toasts or load chips (the host shows its own progress), and the rail
  // scoped to properties. `toolbar=0`, `tools=` and `panels=` narrow it further.
  embed:   {
    showToolbar: true, showTree: false, showSidebar: true, openPanel: false, showHome: false, showCameraControls: true,
    showRail: true, showModelInfo: false, showValidation: true, quiet: true,
    panels: ['properties'],
    toolbarVariant: 'compact', toolbarTools: [...EMBED_TOOLS], propertiesOnSelect: true,
  },
  // Client presentation skin (D-25): show-only for non-technical audiences.
  // Camera presets stay ON (simplified navigation); everything technical is
  // hidden. uiStore.clientMode is set from this preset at boot and layers the
  // ClientPresentationLayout on top.
  // No `panels` list here. The client skin already decides what it mounts, and
  // a second list restating that from memory is how the rail ended up offering
  // Scene and Map in a skin that renders neither.
  client:  { showToolbar: false, showTree: false, showSidebar: false, openPanel: false, showHome: false, showCameraControls: true,  ...TOOLS },
}

/** Resolve the final chrome flags from a parsed param set. */
export function resolveEmbedChrome(params: AppUrlParams): EmbedChrome {
  // Non-embed = the normal, full application.
  if (!params.embed) {
    return {
      embed: false,
      showToolbar: true,
      showTree: true,
      showSidebar: true,
      openPanel: true,
      showHome: true,
      showCameraControls: true,
      ...TOOLS,
      toolbarTools: [...EMBED_TOOLS],
    }
  }
  const d = PRESET_CHROME[params.preset]
  const o = params.overrides
  const tools = o.tools ?? d.toolbarTools
  return {
    embed: true,
    showToolbar:        o.toolbar        ?? d.showToolbar,
    showTree:           o.tree           ?? d.showTree,
    showSidebar:        o.sidebar        ?? d.showSidebar,
    openPanel:          o.panel          ?? d.openPanel,
    showHome:           o.home           ?? d.showHome,
    showCameraControls: o.cameraControls ?? d.showCameraControls,
    showRail:           o.rail           ?? d.showRail,
    showModelInfo:      o.stats          ?? d.showModelInfo,
    // The validation bar is where Validate's issues are listed: a compact
    // toolbar without Validate has nothing to put there.
    showValidation:     d.showValidation && (d.toolbarVariant === 'full' || tools.includes('validate')),
    quiet:              d.quiet,
    panels:             o.panels         ?? d.panels,
    toolbarVariant:     d.toolbarVariant,
    toolbarTools:       tools,
    propertiesOnSelect: d.propertiesOnSelect,
  }
}

// ── postMessage bridge (outbound events to the embedding parent) ───────────────

export type EmbedEventType =
  | 'ready'
  | 'model-loaded'
  | 'model-error'
  | 'model-progress'
  | 'build-progress'
  | 'build-picked'
  /** One of the small marks of the photos of a place was pressed (the workspace). */
  | 'photo-pressed'
  | 'build-pin'
  | 'validation-completed'
  // A queued validation (auto after load, or the SDK's validate()) started on
  // a model / failed with a reason (SDK 1.18). Without the second a host
  // waiting for `validation-completed` would wait forever.
  | 'validation-started'
  | 'validation-failed'
  | 'element-selected'
  // Emitted when click-to-read is armed on a point cloud and a point is hit.
  // The payload carries the file's own coordinates alongside the scene ones,
  // because that is the number a host system will already have on record.
  | 'pointcloud-picked'
  // Emitted when a feature of the OpenStreetMap surroundings is clicked in map
  // mode. Context, not model: none of it is validated or exported, and its
  // height is usually an estimate — which the payload says outright.
  | 'map-feature-picked'
  // Walk mode turned on or off (by the visitor's keyboard or by the host).
  | 'walk-changed'
  // A measurement was added, removed or renamed. The payload is the whole list,
  // so a host never has to replay deltas to know what is on screen.
  | 'measurements-changed'
  // A tour started, moved to another step, or ended (SDK 1.12).
  | 'tour-started'
  | 'tour-step'
  | 'tour-ended'
  // The director is generating or exporting a presentation (SDK 1.12).
  | 'presentation-progress'
  // A feature of a data layer was clicked (SDK 1.17): its layer and properties.
  | 'layer-feature-picked'
  // A layer or twin rule started or stopped alerting (SDK 1.17).
  | 'alert'
  | 'result'
  // Reply to ifcviewer:capture (workspace covers): a still and an orbit clip.
  | 'capture-result'

/**
 * True when ANOTHER website frames the app — the case where that website, not
 * the visitor, decides what its page loads (map tiles, a link's data). A frame
 * on this same origin (the blog's live examples) is this site talking: the
 * visitor is asked as on any page of it.
 */
export function isEmbeddedByOtherSite(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.self === window.top) return false
    return window.top!.location.origin !== window.location.origin
  } catch {
    // Reading the parent's location throws exactly when it is another origin.
    return true
  }
}

/**
 * True when the app is framed by this site's event page (/msp-global). There the
 * visitor opened a live feature on purpose, from a sheet that says it loads
 * live map and city data from public servers: that tap is the answer, so the
 * frame does not ask again. Only that page — a same-origin frame anywhere else
 * (the blog's live examples) still asks.
 */
export function consentFromEventPage(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.self === window.top) return false
    const top = window.top!.location
    return top.origin === window.location.origin && /^\/msp-global\/?$/.test(top.pathname)
  } catch {
    return false
  }
}

/**
 * True when this window is a viewer inside someone's page (the SDK, a plugin, an
 * `embed=1` iframe). Such a viewer has no accounts: the login system would only
 * cost its host's visitors requests, cookies and probes they never asked for.
 */
export function isViewerFrame(): boolean {
  if (!isEmbedded()) return false
  return isEmbeddedByOtherSite() || new URLSearchParams(window.location.search).has('embed')
}

/** True when the app is running inside an iframe. */
export function isEmbedded(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.self !== window.top
  } catch {
    // Cross-origin parent blocks the comparison → we are framed.
    return true
  }
}

/**
 * The embedding page's origin, pinned on the first command it sends (or from
 * the `?origin=` param the SDK adds). Once pinned it never changes: a later
 * message from another origin cannot redirect replies to itself.
 */
let hostOrigin: string | null = null

/** Events that carry no model data and may go out before the host is known. */
const DATA_FREE_EVENTS: ReadonlySet<string> = new Set(['ready'])

/** Events held until the host origin is pinned (bounded, oldest dropped). */
const MAX_PENDING = 50
let pending: Array<{ type: EmbedEventType; payload?: Record<string, unknown>; transfer: Transferable[] }> = []

function isPinnableOrigin(origin: string | undefined | null): origin is string {
  if (!origin || origin === 'null') return false
  try { return new URL(origin).origin === origin } catch { return false }
}

/**
 * Pin the host origin. Returns true when `origin` is (now) the pinned one.
 *
 * `"null"` (sandboxed / file:// parent) cannot be a postMessage target, so it
 * is never pinned; such hosts only ever receive data-free events.
 */
export function rememberHostOrigin(origin: string | undefined): boolean {
  if (hostOrigin) return origin === hostOrigin
  if (!isPinnableOrigin(origin)) return false
  hostOrigin = origin
  flushPending()
  return true
}

/** The pinned host origin, or null before the first accepted command. */
export function getHostOrigin(): string | null { return hostOrigin }

/**
 * Pin the host origin before any command arrives, so lifecycle events
 * (model-loaded, validation-completed…) reach hosts that never send one, such
 * as the WordPress plugin. Sources, most trustworthy first:
 *   1. location.ancestorOrigins[0] — set by the browser (Chromium, Safari)
 *   2. a same-origin parent (blog demos) — readable directly
 *   3. `?origin=` — passed by the SDK (its own window.location.origin)
 *   4. document.referrer's origin — what the parent page sent on frame load
 * Anything pinned here only decides where replies go; commands still require
 * `event.source === window.parent` and must come from the same origin.
 */
export function pinHostOriginEarly(win: Window | undefined = typeof window !== 'undefined' ? window : undefined): void {
  if (!win || hostOrigin || win.parent === win) return
  const tries: Array<() => string | null | undefined> = [
    () => win.location.ancestorOrigins?.[0],
    () => win.parent.location.origin,
    () => new URLSearchParams(win.location.search).get('origin'),
    () => (win.document?.referrer ? new URL(win.document.referrer).origin : null),
  ]
  for (const t of tries) {
    let o: string | null | undefined
    try { o = t() } catch { o = null }
    if (o && rememberHostOrigin(o)) return
  }
}

/**
 * Gate for inbound embed commands. Only the direct parent window may drive the
 * viewer (origins cannot be allowlisted — anyone may embed), and once the host
 * origin is pinned, only that origin.
 */
export function acceptEmbedCommand(e: Pick<MessageEvent, 'source' | 'origin'>): boolean {
  if (typeof window === 'undefined' || window.parent === window) return false
  if (e.source !== window.parent) return false
  if (hostOrigin) return e.origin === hostOrigin
  // Opaque parents (sandboxed/file://) may still command; replies stay data-free.
  if (e.origin === 'null') return true
  return rememberHostOrigin(e.origin)
}

/** Test seam. */
export function __resetHostOrigin(): void { hostOrigin = null; pending = [] }

function post(type: EmbedEventType, payload: Record<string, unknown> | undefined, target: string, transfer: Transferable[]): void {
  try {
    window.parent.postMessage({ source: 'ifc-validator', type, ...payload }, target, transfer)
  } catch {
    /* parent may reject the message; nothing we can do, ignore */
  }
}

function flushPending(): void {
  if (!hostOrigin || typeof window === 'undefined' || window.parent === window) { pending = []; return }
  const list = pending; pending = []
  for (const m of list) post(m.type, m.payload, hostOrigin, m.transfer)
}

/**
 * Post an event to the embedding parent window so a host (CDE, blog) can react
 * to viewer lifecycle.  No-op when not embedded.
 *
 * Payloads can carry model data (`result` envelopes with property sets,
 * `pointcloud-picked` survey coordinates), so they are only ever addressed to
 * the pinned host origin — never '*', which any script on the embedding page
 * could read. Before the origin is pinned only data-free events (`ready`) are
 * broadcast; everything else is queued and flushed once the host is known.
 */
export function emitEmbedEvent(type: EmbedEventType, payload?: Record<string, unknown>, transfer: Transferable[] = []): void {
  if (typeof window === 'undefined' || window.parent === window) return
  if (hostOrigin) { post(type, payload, hostOrigin, transfer); return }
  if (DATA_FREE_EVENTS.has(type)) { post(type, payload, '*', transfer); return }
  pending.push({ type, payload, transfer })
  if (pending.length > MAX_PENDING) pending.shift()
}

// ── Embed URL + snippet builders (used by the EmbedModal generator) ────────────

export interface EmbedUrlOptions {
  /** App origin + path, e.g. "https://app.example.com/". */
  baseUrl: string
  modelUrl: string
  fileName?: string
  preset: EmbedUiPreset
  autoValidate: boolean
  /** Force the validation panel open. */
  openPanel?: boolean
  lang?: string
  /** Accent colour (`#rrggbb`) to theme the viewer. */
  accent?: string
  /**
   * Limit the tool rail to these panels. `[]` means no rail at all.
   *
   * Undefined is "no opinion" and lets the preset decide, which is why an
   * empty array has to be serialised rather than skipped as falsy.
   */
  panels?: PanelId[]
  /** One deep link the embed opens with (see EMBED_START_LINKS). */
  start?: EmbedStart
}

/** What an embed can open with, and the query each one adds. */
export const EMBED_START_LINKS = {
  drawings: ['drawings', 'plan'],
  map: ['map', '1'],
  underground: ['map', 'xray'],
  solar: ['analysis', 'year:passive'],
  flood: ['flood', 'storm'],
} as const satisfies Record<string, readonly [string, string]>
export type EmbedStart = keyof typeof EMBED_START_LINKS

/** Serialize options into a shareable app URL with embed params. */
export function buildEmbedUrl(o: EmbedUrlOptions): string {
  const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost/'
  const u = new URL(o.baseUrl, base)
  // Drop any pre-existing query/hash so we start from a clean app URL.
  u.search = ''
  u.hash = ''
  u.searchParams.set('model', o.modelUrl)
  if (o.fileName) u.searchParams.set('name', o.fileName)
  u.searchParams.set('embed', '1')
  if (o.preset !== 'minimal') u.searchParams.set('ui', o.preset)
  if (!o.autoValidate) u.searchParams.set('validate', '0')
  if (o.openPanel) u.searchParams.set('panel', '1')
  if (o.lang) u.searchParams.set('lang', o.lang)
  if (o.accent) u.searchParams.set('accent', o.accent.replace(/^#/, ''))
  if (o.panels) u.searchParams.set('panels', o.panels.join(','))
  if (o.start) { const [k, v] = EMBED_START_LINKS[o.start]; u.searchParams.set(k, v) }
  return u.toString()
}

/** Wrap an embed URL in a paste-ready, responsive <iframe> snippet. */
export function buildIframeSnippet(
  url: string,
  opts: { width?: string; height?: number } = {},
): string {
  const width = opts.width ?? '100%'
  const height = opts.height ?? 600
  return [
    '<iframe',
    `  src="${url}"`,
    `  width="${width}"`,
    `  height="${height}"`,
    '  style="border:0;border-radius:12px;max-width:100%"',
    '  loading="lazy"',
    '  allow="fullscreen"',
    '  title="IFC model viewer">',
    '</iframe>',
  ].join('\n')
}
