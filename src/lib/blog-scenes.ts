// The 3D scenes of the blog: one real office building (537 elements) taken apart
// in Blender to show one idea at a time. A scene is a clip and some labelled
// stills; the plan below says which article carries which, and where. Position is
// [h2 index, blocks after that heading], the same in every language because the
// translated packs keep the English structure (blog-i18n.test.ts). The words live
// one file per language beside each pack, so a reader downloads only their own.

import { productFilm } from './blog-films'
import { cdeFilm, isCdeFilm, type CdeFilmId } from './blog-cde-films'
import type { BlogPost, ContentBlock } from './blog-posts'
import type { FilmId, FilmLang } from './videos/product-films'

export type ClipId = 'breaks' | 'storeys' | 'classes' | 'guid' | 'revisions' | 'coords' | 'severity' | 'lighten' | 'wallpset' | 'adrift' | 'storm' | 'takeoff' | 'airvol' | 'solar' | 'clear' | 'lod' | 'cobie' | 'classify' | 'formats' | 'naming' | 'maturity' | 'verify'
export type StillId =
  | 'ifc-export-missing-walls' | 'ifc-model-far-from-plot' | 'ifc-storey-building-element-proxy'
  | 'ifc-structural-error-storey' | 'ifc-duplicate-globalid-two-desks' | 'ifc-spatial-structure-four-storeys'
  | 'ifc-desks-in-wrong-storey' | 'ifc-wall-property-set-fire-rating-missing' | 'ifc-revisions-stable-globalids'
  | 'ifc-revisions-changed-globalids' | 'ifc-classes-sorted-office-building' | 'ifc-export-structure-only-lighter'
  | 'ifc-health-score-small-warnings' | 'ifc-planned-scanned-difference' | 'ifc-warehouse-lidar-moving-vehicles'
  | 'ifc-tunnel-lidar-wall-finding' | 'ifc-model-aerial-photo-map-plain' | 'ifc-dxf-drawing-aligned-two-points'
  | 'ifc-vs-glb-window-data' | 'ifc-fragments-convert-once' | 'ifc-slabs-missing-net-volume' | 'ifc-room-floor-area-times-height' | 'citygml-lod2-roof-wall-ground-surfaces'

/** Clips of the product already recorded in every language (docs/LAUNCH_VIDEOS.md). */
export type AdId = 'ad-health' | 'ad-clash' | 'ad-bcf' | 'ad-ids' | 'ad-mep' | 'ad-bridge' | 'ad-files' | 'ad-roles' | 'ad-tender' | 'ad-brand'
/** Short clips of one action in the app, recorded for an article (scripts/video, --set articles). */
export type AppClipId = 'ifc-clear-height-under-duct' | 'ifc-bcf-issue-back-to-view' | 'ifc-steel-profile-row-to-pieces'
export type SceneId = ClipId | StillId | AdId | AppClipId | FilmId | CdeFilmId

/** [title, what it shows] per clip; [alt, what to understand] per still; [title, what it shows, caption] per app clip. */
export interface SceneCopy {
  clips: Record<ClipId, readonly [string, string]>
  stills: Record<StillId, readonly [string, string]>
  ads: Record<AdId, readonly [string, string]>
  app: Record<AppClipId, readonly [string, string, string]>
}

export const SCENE_CREDIT = 'IFC: Dannapfel et al., RWTH Aachen (CC BY 4.0)'
/** Drawn from the demo files of this site, so they carry no outside credit. */
const OWN: ReadonlySet<SceneId> = new Set<SceneId>(['ifc-planned-scanned-difference', 'ifc-warehouse-lidar-moving-vehicles', 'ifc-tunnel-lidar-wall-finding'])
export const SCENE_LANGS = ['es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'] as const

/** File name and length of each clip under media/launch/<lang>/. */
export const CLIPS: Readonly<Record<ClipId, { file: string; seconds: number; wide?: readonly [number, number]; tall?: readonly [number, number] }>> = {
  breaks: { file: 'ifc-export-breaks', seconds: 16 },
  storeys: { file: 'ifc-storeys-tree', seconds: 12 },
  classes: { file: 'ifc-classes', seconds: 10 },
  guid: { file: 'ifc-duplicate-globalid', seconds: 11 },
  revisions: { file: 'ifc-globalid-revisions', seconds: 11 },
  coords: { file: 'ifc-map-conversion', seconds: 11 },
  severity: { file: 'ifc-error-severity', seconds: 11 },
  lighten: { file: 'ifc-lighter-file', seconds: 10 },
  wallpset: { file: 'ifc-wall-properties', seconds: 10 },
  takeoff: { file: 'ifc-slab-volumes-net', seconds: 10 },
  airvol: { file: 'ifc-room-air-volume', seconds: 10 },
  solar: { file: 'ifc-building-shadow-june-december', seconds: 12 },
  clear: { file: 'ifc-section-clear-height', seconds: 10 },
  lod: { file: 'citygml-lod0-to-lod3-one-building', seconds: 12 },
  cobie: { file: 'cobie-sheets-from-ifc-model', seconds: 12 },
  classify: { file: 'ifc-classification-codes-by-system', seconds: 12 },
  formats: { file: 'ifc-citygml-3d-tiles-one-building', seconds: 12 },
  naming: { file: 'iso-19650-file-name-fields', seconds: 11 },
  maturity: { file: 'digital-twin-maturity-levels-1-to-5', seconds: 12 },
  verify: { file: 'ifc-report-hash-no-longer-matches', seconds: 11 },
  // Films with an end card: full HD, and 9:16 on a phone.
  adrift: { file: 'ifc-model-in-the-sea', seconds: 20, wide: [1920, 1080], tall: [1080, 1920] },
  storm: { file: 'ifc-heavy-rain-terrain', seconds: 14, wide: [1920, 1080], tall: [1080, 1920] },
}

/** Length of the English cut of each app clip; the other languages are within a second. */
const APP_CLIPS: Readonly<Record<AppClipId, { seconds: number }>> = {
  'ifc-clear-height-under-duct': { seconds: 14 },
  'ifc-bcf-issue-back-to-view': { seconds: 12 },
  'ifc-steel-profile-row-to-pieces': { seconds: 14 },
}

type At = readonly [h2: number, after: number]
type Item = readonly [SceneId, At]

/** The article a clip belongs to: the one whose structured data names the video. */
const PRIMARY: Readonly<Record<string, ClipId>> = {
  'revit-ifc-export-breaks': 'breaks', 'common-ifc-validation-errors': 'storeys', 'ifc-vs-rvt-vs-nwd': 'classes',
  'duplicate-guids-ifc': 'guid', 'ifc-guids-changing-every-export': 'revisions', 'ifc-coordinates-georeferencing': 'coords', 'flood-simulation-ifc-model-online': 'storm',
  'volume-from-ifc-model-concrete-excavation': 'airvol', 'ifc-quantity-takeoff-online': 'takeoff', 'ifc-sun-shadow-study-online': 'solar', 'measure-ifc-model-online': 'clear', 'lod-bim-vs-citygml-level-of-detail': 'lod', 'cobie-from-ifc-fm-handover': 'cobie', 'ifc-classification-uniclass-omniclass': 'classify', 'citygml-vs-ifc-vs-3d-tiles': 'formats', 'iso-19650-file-naming-convention': 'naming', 'digital-twin-maturity-levels': 'maturity', 'verifiable-ifc-quality-report': 'verify',
  'ifc-health-score-guide': 'severity', 'reduce-ifc-file-size': 'lighten', 'ifc-properties-missing-after-export': 'wallpset',
  'errores-ifc-mas-comunes': 'storeys', 'ifc-validierung-haeufige-fehler': 'storeys', 'ifc-vs-rvt-que-entregar': 'classes',
}

/** Same for the articles whose video is an app clip. */
const APP_PRIMARY: Readonly<Record<string, AppClipId>> = { 'check-clearances-ifc-model': 'ifc-clear-height-under-duct', 'steel-tonnage-from-ifc-model': 'ifc-steel-profile-row-to-pieces' }
const APP_PUBLISHED: Readonly<Record<AppClipId, string>> = { 'ifc-clear-height-under-duct': '2026-12-24', 'ifc-bcf-issue-back-to-view': '2026-12-24', 'ifc-steel-profile-row-to-pieces': '2026-12-25' }

export const SCENE_PLAN: Readonly<Record<string, readonly Item[]>> = {
  'revit-ifc-export-breaks': [['breaks', [-1, 2]], ['ifc-model-far-from-plot', [2, 1]], ['ifc-export-missing-walls', [3, 1]]],
  'clean-ifc-export-revit': [['breaks', [3, 0]], ['ifc-storey-building-element-proxy', [3, 1]]],
  'common-ifc-validation-errors': [['storeys', [2, 1]], ['ifc-structural-error-storey', [3, 1]]],
  'common-ifc-model-errors': [['ifc-spatial-structure-four-storeys', [3, 1]], ['ifc-desks-in-wrong-storey', [5, 1]]],
  'ifc-quality-guide': [['ifc-revisions-changed-globalids', [2, 1]], ['storeys', [3, 1]], ['ifc-model-far-from-plot', [4, 1]], ['ifc-wall-property-set-fire-rating-missing', [5, 1]], ['ifc-structural-error-storey', [8, 1]]],
  'ifc-vs-rvt-vs-nwd': [['classes', [0, 1]]],
  'read-ifc-property-sets-python': [['ifc-classes-sorted-office-building', [0, 0]], ['wallpset', [2, 1]]],
  'duplicate-guids-ifc': [['guid', [2, 0]], ['ifc-duplicate-globalid-two-desks', [3, 1]]],
  'ifc-guids-changing-every-export': [['ifc-revisions-stable-globalids', [0, 1]], ['revisions', [1, 2]]],
  'revit-archicad-ifc-roundtrip': [['revisions', [1, 0]]],
  'volume-from-ifc-model-concrete-excavation': [['airvol', [-1, 1]], ['ifc-slabs-missing-net-volume', [0, 1]], ['ifc-room-floor-area-times-height', [1, 1]]],
  'ifc-quantity-takeoff-online': [['takeoff', [4, 1]]],
  'ifc-sun-shadow-study-online': [['solar', [-1, 1]]],
  'measure-ifc-model-online': [['clear', [1, 1]]],
  'iso-19650-file-naming-convention': [['naming', [0, 1]]],
  'digital-twin-maturity-levels': [['maturity', [0, 1]]],
  'verifiable-ifc-quality-report': [['verify', [2, 1]]],
  'bim-gis-scene-ifc-wfs-geojson': [['adrift', [5, 1]]],
  'citygml-vs-ifc-vs-3d-tiles': [['formats', [3, 1]]],
  'ifc-health-score-explained': [['severity', [0, 2]], ['ifc-health-score-small-warnings', [1, 1]]],
  'ifc-classification-uniclass-omniclass': [['classify', [0, 1]]],
  'cobie-from-ifc-fm-handover': [['cobie', [1, 1]]],
  'lod-bim-vs-citygml-level-of-detail': [['lod', [0, 1]], ['citygml-lod2-roof-wall-ground-surfaces', [2, 2]]],
  'ifc-coordinates-georeferencing': [['adrift', [-1, 2]], ['coords', [1, 1]], ['ifc-model-far-from-plot', [2, 1]]],
  'ifc-health-score': [['severity', [2, 1]], ['ifc-health-score-small-warnings', [3, 1]]],
  'ifc-health-score-guide': [['ifc-health-score-small-warnings', [0, 1]], ['severity', [3, 1]]],
  'reduce-ifc-file-size': [['lighten', [1, 1]], ['ifc-export-structure-only-lighter', [3, 1]]],
  'ifc-properties-missing-after-export': [['wallpset', [-1, 2]], ['ifc-wall-property-set-fire-rating-missing', [4, 1]]],
  'large-ifc-file-browser-crash': [['ifc-export-structure-only-lighter', [2, 1]]],
  'how-to-check-ifc-model-before-delivery': [['ifc-desks-in-wrong-storey', [3, 1]], ['ifc-structural-error-storey', [4, 1]]],
  // Product clips, where an article describes the job and shows nothing of it.
  'browser-vs-cloud-ifc-validation': [['ad-health', [2, 1]]],
  'solibri-alternative': [['ad-health', [2, 1]], ['ad-clash', [4, 0]]],
  'ifc-editor-online': [['film-repair', [4, 1]]],
  'bim-execution-plan-ifc-quality-clauses': [['ad-ids', [0, 2]]],
  'check-clearances-ifc-model': [['ifc-clear-height-under-duct', [1, 3]], ['ad-clash', [6, 1]]],
  'ifc-acceptance-criteria': [['ad-ids', [2, 2]], ['ifc-structural-error-storey', [4, 1]]],
  'ifc-model-handover-documentation': [['ad-bcf', [3, 2]], ['ad-files', [0, 1]]],
  'opencde-bcf-api-documents-api': [['ad-bcf', [2, 1]]],
  'gdpr-bim-ifc-data-guide': [['ad-roles', [1, 1]]],
  'bim-tool-it-security-checklist': [['ad-roles', [0, 1]]],
  'ifc-viewer-confidential-nda-projects': [['ad-health', [1, 1]]],
  'share-ifc-model-with-client': [['ad-brand', [4, 1]]],
  'validate-ifc-locally-no-upload': [['ad-health', [0, 1]]],
  'ids-check-local-workflow': [['ad-ids', [4, 1]]],
  'iso19650-ifc-checklist': [['ad-files', [0, 1]]],
  'view-ifc-online-free': [['ad-mep', [1, 1]], ['ad-health', [2, 1]]],
  'as-built-vs-bim-point-cloud-conformance': [['film-scan', [0, 1]]],
  'ifc-4-3-validation-false-positives': [['ad-bridge', [0, 1]]],
  'steel-tonnage-from-ifc-model': [['ifc-steel-profile-row-to-pieces', [2, 3]]],
  'shared-bcf-issues-small-teams': [['ifc-bcf-issue-back-to-view', [6, 1]]],
  // Articles that had a single picture.
  'ifc-vs-glb-product-pages': [['wallpset', [1, 1]]],
  'branded-client-portal-bim-delivery': [['ad-brand', [3, 1]]],
  'check-point-cloud-against-ifc-floor-plan': [['film-scan', [1, 1]]],
  'ids-template-for-subcontractors': [['ad-ids', [4, 1]]],
  'ifc-handover-acceptance-iso-19650': [['severity', [1, 1]], ['film-repair', [3, 1]]],
  'ifc-mcp-tools-reference': [['severity', [2, 1]]],
  'ifc-point-cloud-plans-live-data-one-scene': [['film-scan', [1, 1]]],
  '4d-construction-progress-ifc-temporal-point-cloud': [['ifc-planned-scanned-difference', [1, 1]]],
  'warehouse-ifc-moving-lidar-digital-twin': [['ifc-warehouse-lidar-moving-vehicles', [1, 1]]],
  'utility-tunnel-ifc-mobile-lidar-inspection': [['ifc-tunnel-lidar-wall-finding', [1, 1]]],
  'official-aerial-maps-wms-ifc-model': [['ifc-model-aerial-photo-map-plain', [1, 1]]],
  'open-dxf-pdf-plans-next-to-ifc-model-online': [['ifc-dxf-drawing-aligned-two-points', [0, 0]]],
  'view-ifc-web-threejs-fragments': [['ifc-fragments-convert-once', [2, 1]]],
  'ifc-viewer-sdk-embed-tutorial': [['wallpset', [3, 1]]],
  'bim-objects-manufacturer-website': [['ifc-vs-glb-window-data', [1, 1]]],
  'wordpress-bim-viewer-plugins-compared': [['ifc-vs-glb-window-data', [0, 1]]],
  'flood-simulation-ifc-model-online': [['storm', [0, 1]]],
  'flood-hazard-depth-velocity-explained': [['storm', [3, 1]]],
  'ifc2x3-vs-ifc4': [['coords', [1, 1]]],
  // Written directly in Spanish and German, with their own structure.
  'como-exportar-ifc-desde-revit': [['breaks', [4, 0]], ['ifc-storey-building-element-proxy', [4, 1]]],
  'health-score-ifc-que-es': [['severity', [2, 1]]],
  'errores-ifc-mas-comunes': [['ifc-duplicate-globalid-two-desks', [0, 1]], ['storeys', [2, 1]], ['ifc-structural-error-storey', [3, 1]]],
  'ifc-vs-rvt-que-entregar': [['classes', [0, 1]]],
  'ifc-validierung-haeufige-fehler': [['ifc-duplicate-globalid-two-desks', [0, 1]], ['storeys', [2, 1]]],
}

/**
 * Scenes whose files are not in public/ yet. Articles show the rest of their plan
 * meanwhile; take the id out once its ten languages are written.
 */
export const PENDING: ReadonlySet<SceneId> = new Set<SceneId>([])
/** Product clips still missing a language: those readers get the English one. */
const NOT_IN: Readonly<Partial<Record<AdId, readonly string[]>>> = {}

const PUBLISHED = '2026-12-17'
const copies = new Map<string, SceneCopy>()

export function registerSceneCopy(lang: string, copy: SceneCopy): void { copies.set(lang, copy) }

const isClip = (id: SceneId): id is ClipId => id in CLIPS
const isAd = (id: SceneId): id is AdId => id.startsWith('ad-')
const isApp = (id: SceneId): id is AppClipId => id in APP_CLIPS
const isFilm = (id: SceneId): id is FilmId => id.startsWith('film-')

export function sceneBlock(id: SceneId, copy: SceneCopy, lang: string): ContentBlock {
  if (isFilm(id)) return productFilm(id, lang as FilmLang)
  if (isCdeFilm(id)) return cdeFilm(id, lang)
  if (isAd(id)) {
    const [title, description] = copy.ads[id]
    return { type: 'video', src: `media/launch/en/${id}.mp4`, poster: `media/launch/en/${id}.jpg`, title, description, caption: description, width: 1920, height: 1080, localized: SCENE_LANGS.filter((l) => !NOT_IN[id]?.includes(l)), preload: 'none' }
  }
  if (isApp(id)) {
    const [title, description, caption] = copy.app[id]
    return { type: 'video', src: `media/launch/en/${id}.mp4`, poster: `media/launch/en/${id}.jpg`, title, description, caption, width: 1920, height: 1080, localized: SCENE_LANGS, preload: 'none' }
  }
  if (!isClip(id)) {
    const [alt, caption] = copy.stills[id]
    return { type: 'image', src: `blog/images/${id}.jpg`, alt, caption, width: 1600, height: 900, localized: true, srcSet: [{ src: `blog/images/${id}-800.webp`, width: 800 }, { src: `blog/images/${id}.webp`, width: 1600 }], sizes: '(min-width: 768px) 720px, 100vw', ...(OWN.has(id) ? {} : { credit: id === 'ifc-model-aerial-photo-map-plain' ? `${SCENE_CREDIT} · Geobasis NRW (dl-de/zero-2-0)` : SCENE_CREDIT }) }
  }
  const [title, description] = copy.clips[id]
  const { file: name, wide = [1600, 900], tall = [1080, 1350] } = CLIPS[id], file = `media/launch/en/${name}`
  return { type: 'video', src: `${file}.mp4`, poster: `${file}.jpg`, title, description, caption: description, width: wide[0], height: wide[1], localized: SCENE_LANGS, preload: 'none', tall: { src: `${file}-tall.mp4`, poster: `${file}-tall.jpg`, width: tall[0], height: tall[1] } }
}

// English posts pass through here twice (blog-posts.ts), so a post that has its scenes is left alone.
const hasScene = (post: BlogPost, first: ContentBlock): boolean => post.content.some((b) => (b.type === 'video' || b.type === 'image') && b.type === first.type && b.src === (first as { src: string }).src)

/** The post with its scenes in place; the same post when it has none or its language is not loaded. */
export function withScenes(post: BlogPost): BlogPost {
  const plan = [...(SCENE_PLAN[post.slug] ?? []), ...(CDE_PLAN[post.slug] ?? []), ...(FUNNEL_PLAN[post.slug] ?? [])].filter(([id]) => !PENDING.has(id)), lang = post.lang ?? 'en', copy = copies.get(lang)
  if (!plan?.length || !copy || hasScene(post, sceneBlock(plan[0][0], copy, lang))) return post
  const heads = post.content.flatMap((b, i) => (b.type === 'h2' ? [i] : []))
  const at = ([h, after]: At): number => {
    const start = h < 0 ? 0 : (heads[h] ?? heads[heads.length - 1]) + 1
    return Math.min(start + after, heads[h + 1] ?? post.content.length)
  }
  const content = [...post.content]
  const sorted = plan.map(([id, where], order) => ({ id, i: at(where), order })).sort((a, b) => b.i - a.i || b.order - a.order)
  for (const { id, i } of sorted) content.splice(i, 0, sceneBlock(id, copy, lang))
  const primary = PRIMARY[post.slug], clip = primary && !PENDING.has(primary) ? primary : undefined
  const dir = `media/launch/${lang}/`
  const videos = clip
    ? [...(post.videos ?? []), { name: copy.clips[clip][0], description: copy.clips[clip][1], thumbnailUrl: `${dir}${CLIPS[clip].file}.jpg`, contentUrl: `${dir}${CLIPS[clip].file}.mp4`, uploadDate: PUBLISHED, duration: `PT${CLIPS[clip].seconds}S` }]
    : post.videos
  const app = APP_PRIMARY[post.slug]
  if (app && !PENDING.has(app)) {
    const modified = post.dateModified ?? post.date
    const entry = { name: copy.app[app][0], description: copy.app[app][1], thumbnailUrl: `${dir}${app}.jpg`, contentUrl: `${dir}${app}.mp4`, uploadDate: APP_PUBLISHED[app], duration: `PT${APP_CLIPS[app].seconds}S` }
    return { ...post, content, videos: [...(videos ?? []), entry], dateModified: modified > APP_PUBLISHED[app] ? modified : APP_PUBLISHED[app] }
  }
  // A CDE explainer is the article's video too, for search, when it carries one.
  const cdeFirst = CDE_PLAN[post.slug]?.[0]?.[0], cde = cdeFirst && isCdeFilm(cdeFirst) ? cdeFirst : undefined
  // A product clip added for a paid-plan article is its video too, when it has no other.
  const fun = FUNNEL_PLAN[post.slug]?.[0]?.[0]
  if (!cde && fun && !videos?.length && copy) {
    const b = sceneBlock(fun, copy, lang) as { title: string; description: string; src: string; poster: string }
    const file = (b.src.split('/').pop() ?? '').replace(/\.mp4$/, '')
    const entry = { name: b.title, description: b.description, thumbnailUrl: `${dir}${file}.jpg`, contentUrl: `${dir}${file}.mp4`, uploadDate: FUNNEL_PUBLISHED, duration: `PT${FUNNEL_SECONDS[fun] ?? 16}S` }
    const modified = post.dateModified ?? post.date
    return { ...post, content, videos: [entry], dateModified: modified > FUNNEL_PUBLISHED ? modified : FUNNEL_PUBLISHED }
  }
  if (cde) {
    const b = cdeFilm(cde, lang) as { title: string; description: string }
    const entry = { name: b.title, description: b.description, thumbnailUrl: `${dir}${cde}.jpg`, contentUrl: `${dir}${cde}.mp4`, uploadDate: CDE_PUBLISHED, duration: `PT${CDE_SECONDS[cde]}S` }
    const list = [...(videos ?? []), entry]
    const modified = post.dateModified ?? post.date, since = modified > CDE_PUBLISHED ? modified : CDE_PUBLISHED
    return { ...post, content, videos: list, dateModified: since }
  }
  const modified = post.dateModified ?? post.date
  const out: BlogPost = { ...post, content, ...(videos ? { videos } : {}), dateModified: modified > PUBLISHED ? modified : PUBLISHED }
  return out
}

// ─── CDE explainers (scripts/video/cde.ts) ────────────────────────────────────
// Articles that lead to the paid workspace and showed none of it moving. Kept apart
// from SCENE_PLAN so the two lists merge without touching each other.
const CDE_PUBLISHED = '2026-12-19'
/** Rounded length of the English cut; the other languages are within a few seconds. */
const CDE_SECONDS: Readonly<Record<CdeFilmId, number>> = { 'cde-how-it-works': 57, 'cde-supplier-reception': 40, 'cde-client-updates': 40 }
export const CDE_PLAN: Readonly<Record<string, readonly Item[]>> = {
  'iso-19650-cde-small-studio': [['cde-how-it-works', [-1, 9]]],
  'ifc-delivery-control-walkthrough': [['cde-how-it-works', [-1, 9]]],
  'iso19650-ifc-checklist': [['cde-how-it-works', [-1, 9]]],
  'supplier-ifc-upload-page-no-account': [['cde-supplier-reception', [-1, 9]]],
  'cde-supplier-data-isolation': [['cde-supplier-reception', [0, 9]]],
  'ifc-reception-pilot-step-by-step': [['cde-supplier-reception', [-1, 9]]],
  'review-subcontractor-ifc-models': [['cde-supplier-reception', [-1, 9]]],
  'weekly-bim-client-update': [['cde-client-updates', [-1, 9]]],
  'bim-project-email-templates': [['cde-client-updates', [-1, 9]]],
  'branded-client-portal-bim-delivery': [['cde-client-updates', [-1, 9]]],
}

// ─── Paid-plan articles with no video (0f9c90, 19 Dec) ───────────────────────
// Product clips already recorded in ten languages, placed after the first heading
// of the articles that sell the checker, the CDE or the reports. Kept apart from
// SCENE_PLAN and CDE_PLAN so the lists merge without touching each other.
const FUNNEL_PUBLISHED = '2026-12-19'
const FUNNEL_SECONDS: Readonly<Partial<Record<SceneId, number>>> = {
  'ad-bcf': 15, 'ad-bridge': 18, 'ad-files': 19, 'ad-health': 17, 'ad-ids': 23, 'ad-mep': 15, 'film-compare': 15,
  'cde-how-it-works': 57, 'cde-client-updates': 40, guid: 11, classes: 10, storeys: 12,
}
export const FUNNEL_PLAN: Readonly<Record<string, readonly Item[]>> = {
  'how-to-check-ifc-model-before-delivery': [['ad-health', [1, 1]]],
  'ifc-model-checker': [['ad-health', [1, 1]], ['ad-ids', [2, 1]]],
  'common-ifc-model-errors': [['guid', [4, 1]]],
  'best-ifc-model-checkers-2026': [['ad-health', [0, 1]]],
  'batch-validate-ifc-files': [['ad-files', [1, 1]]],
  'bim-rule-library-versions-approval': [['ad-ids', [1, 1]]],
  'write-test-custom-bim-rules': [['ad-ids', [1, 1]]],
  'shared-bcf-issues-small-teams': [['ad-bcf', [1, 1]]],
  'automatic-ifc-validation-ci-webhooks': [['cde-how-it-works', [1, 1]]],
  'weekly-bim-coordination-report-email': [['cde-client-updates', [1, 1]]],
  'subcontractor-model-change-email': [['film-compare', [1, 1]]],
  'ids-information-delivery-specification-guide': [['ad-ids', [1, 1]]],
  'bcf-2-1-vs-3-0-viewpoints': [['ad-bcf', [0, 1]]],
  'best-free-ifc-viewer': [['ad-mep', [0, 7]]],
  'large-ifc-file-browser-crash': [['ad-bridge', [3, 1]]],
  'ifc-file-format-explained': [['classes', [2, 1]]],
  'ifc-spatial-structure-explained': [['storeys', [2, 1]]],
}
