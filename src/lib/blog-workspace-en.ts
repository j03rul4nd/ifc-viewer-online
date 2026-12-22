import type { BlogPost, ContentBlock, RichText } from './blog-posts'
import { pricingPath } from './pricing/pricing-paths.ts'

// Five posts written on 2026-12-16 about the paid workspace sections that went
// live behind the preview in December 2026 (PR 900–PR 926):
//
// One query, one page (existing posts keep their own query):
//   "BIM GIS integration / IFC with WFS, GeoJSON, terrain"   → bim-gis-scene-ifc-wfs-geojson
//     (one model on the map stays with view-ifc-on-3d-map-online; IFC + point
//      cloud + plans with ifc-point-cloud-plans-live-data-one-scene)
//   "OpenCDE API / BCF API 3.0 / Documents API"             → opencde-bcf-api-documents-api
//     (BCF file versions stay with bcf-2-1-vs-3-0-viewpoints)
//   "client portal for BIM / branded client page"           → branded-client-portal-bim-delivery
//     (the weekly email to the client stays with weekly-bim-client-update)
//   "ISO 19650 CDE for a small studio / CDE states"          → iso-19650-cde-small-studio
//     (supplier isolation stays with cde-supplier-data-isolation)
//   "EIR compliance matrix / tender requirements register"  → eir-compliance-matrix-tender-register
//
// Honesty rules, from the code and the landings:
//   - Files, scenes, roles, OpenCDE and client pages are paid features in early
//     access. Billing opens in January 2027. Until the paid server is live,
//     what you make stays in this browser.
//   - OpenCDE is tested against the specification examples only, not yet against
//     a live OpenCDE server (src/lib/opencde/status.ts).
//   - The tender register, the compliance matrix and its BCF export are free.
//   - No customers, no figures, no compliance claims.
//
// Structure here, words in a table; the nine translations are in
// blog-i18n/workspace-<lang>.ts.

const SITE = 'https://www.ifcvieweronline.eu'
const DATE = '2026-12-16'

const SLUG_SCENES = 'bim-gis-scene-ifc-wfs-geojson'
const SLUG_OPENCDE = 'opencde-bcf-api-documents-api'
const SLUG_CLIENT = 'branded-client-portal-bim-delivery'
const SLUG_CDE = 'iso-19650-cde-small-studio'
const SLUG_TENDER = 'eir-compliance-matrix-tender-register'

/** Text with one link in it: before, link text, after. */
export type Linked = [string, string, string]
type Faq = { q: string; a: string }
type Step = { title: string; body: string }
type Table = { headers: string[]; rows: string[][]; caption: string }
type Shot = { alt: string; caption: string }
type Clip = { title: string; description: string; caption: string }

type PostHead = {
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: Faq[]
}

/** Every word of the five posts, in one language. */
export type WorkspaceText = {
  lang?: string
  catTools: string
  catDelivery: string
  /** Title of the "early access" callout used in the paid posts. */
  earlyTitle: string
  scenes: PostHead & {
    early: string
    intro1: string
    intro2: string
    takeaways: string[]
    whyH: string
    why1: string
    whyList: string[]
    filesH: string
    filesTable: Table
    files2: string
    stepsH: string
    steps: Step[]
    shotMap: Shot
    orderH: string
    order1: string
    order2: string
    refH: string
    ref1: string
    ref2: string
    geoH: string
    geo1: Linked
    clipFiles: Clip
    freeH: string
    free1: Linked
    cta: Linked
  }
  opencde: PostHead & {
    early: string
    intro1: string
    intro2: string
    takeaways: string[]
    whatH: string
    what1: string
    apiTable: Table
    connectH: string
    connectSteps: Step[]
    connect2: string
    bcfH: string
    bcf1: string
    bcfList: string[]
    docsH: string
    docs1: string
    docs2: string
    corsH: string
    cors1: string
    cors2: string
    offlineH: string
    offline1: Linked
    offline2: string
    honestH: string
    honestList: string[]
    cta: Linked
  }
  client: PostHead & {
    early: string
    intro1: string
    intro2: string
    takeaways: string[]
    whyH: string
    why1: string
    why2: string
    blocksH: string
    blocksTable: Table
    brandH: string
    brand1: string
    brandList: string[]
    clipBrand: Clip
    brand2: Linked
    addressH: string
    address1: string
    honestH: string
    honestList: string[]
    weeklyH: string
    weekly1: string
    cta: Linked
  }
  cde: PostHead & {
    early: string
    intro1: string
    intro2: string
    takeaways: string[]
    statesH: string
    states1: string
    statesTable: Table
    states2: string
    zipH: string
    zipSteps: Step[]
    shotFiles: Shot
    clipFiles: Clip
    namingH: string
    naming1: Linked
    rolesH: string
    roles1: string
    rolesList: string[]
    shotRoles: Shot
    clipRoles: Clip
    notH: string
    notList: string[]
    guides: string
    guideFiles: string
    guideTeam: string
    cta: Linked
  }
  tender: PostHead & {
    intro1: string
    intro2: string
    takeaways: string[]
    whatH: string
    what1: string
    stepsH: string
    steps: Step[]
    shotRegister: Shot
    evidenceH: string
    evidence1: string
    shotEvidence: Shot
    statusH: string
    statusList: string[]
    clipTender: Clip
    templatesH: string
    templates1: Linked
    clipWorkflow: Clip
    notH: string
    notList: string[]
    try1: Linked
    help: Linked
  }
}

// ── Localised paths ───────────────────────────────────────────────────────────

const LANDING: Record<'cde' | 'workflows' | 'tender', Record<string, string>> = {
  cde: { en: 'lightweight-cde-bim-studio', es: 'cde-ligero-estudio-bim', ca: 'cde-lleuger-estudi-bim', de: 'schlanke-cde-bim-buero', fr: 'cde-leger-bureau-bim', it: 'cde-leggero-studio-bim', pt: 'cde-leve-gabinete-bim' },
  workflows: { en: 'bim-client-workflows-templates', es: 'flujos-plantillas-cliente-bim', ca: 'fluxos-plantilles-client-bim', de: 'bim-workflows-kundenvorlagen', fr: 'workflows-modeles-client-bim', it: 'flussi-modelli-cliente-bim', pt: 'fluxos-modelos-cliente-bim' },
  tender: { en: 'tender-requirements-register', es: 'registro-requisitos-licitacion', ca: 'registre-requisits-licitacio', de: 'anforderungsregister-ausschreibung', fr: 'registre-exigences-appel-offres', it: 'registro-requisiti-gara', pt: 'registo-requisitos-concurso' },
}

const prefix = (lang: string) => (lang === 'en' ? '' : `/${lang}`)
export const landingHref = (lang: string, page: keyof typeof LANDING) => `${SITE}${prefix(lang)}/${LANDING[page][lang] ?? LANDING[page].en}/`
export const helpHref = (lang: string, guide: string) => `${SITE}${prefix(lang)}/help/${guide}/`
export const pricingHref = (lang: string) => `${SITE}${pricingPath(lang)}`
const viewerHref = (lang: string) => `${SITE}${prefix(lang)}/`

const link = (l: Linked, href: string): RichText => [l[0], { text: l[1], href }, l[2]]

const shot = (src: string, w: number, h: number, s: Shot, srcSet?: Array<{ src: string; width: number }>): ContentBlock => ({
  type: 'image',
  src,
  alt: s.alt,
  caption: s.caption,
  width: w,
  height: h,
  ...(srcSet ? { srcSet, sizes: '(max-width: 860px) 100vw, 820px' } : {}),
  credit: 'IFC Viewer Online',
})

/** A capture shared with the landing pages, once per language. */
const landingShot = (name: string, s: Shot): ContentBlock => ({ ...shot(`images/landings/${name}.jpg`, 1600, 1000, s, [
  { src: `images/landings/${name}-800.webp`, width: 800 },
  { src: `images/landings/${name}-1600.webp`, width: 1600 },
]), localized: true } as ContentBlock)

/** A launch clip: the English cut in every pack, the Spanish one where it exists. */
const clip = (id: string, c: Clip): ContentBlock => ({
  type: 'video',
  src: `media/launch/en/${id}.mp4`,
  poster: `media/launch/en/${id}.jpg`,
  title: c.title,
  description: c.description,
  caption: c.caption,
  width: 1920,
  height: 1080,
  localized: ['es'],
  preload: 'none',
})

const OPENCDE_REFS = [
  { id: 'opencde-foundation', title: 'Foundation API 1.1', source: 'buildingSMART International', year: '2024', url: 'https://github.com/buildingSMART/foundation-API/tree/release_1_1', note: 'Discovery of the APIs a server offers, OAuth2 sign-in and the current user.' },
  { id: 'opencde-bcf', title: 'BCF API 3.0', source: 'buildingSMART International', year: '2024', url: 'https://github.com/buildingSMART/BCF-API/tree/release_3_0', note: 'Topics, comments and project extensions over HTTP.' },
  { id: 'opencde-documents', title: 'Documents API 1.0', source: 'buildingSMART International', year: '2024', url: 'https://github.com/buildingSMART/documents-API/tree/release_1_0', note: 'Selecting, downloading and uploading documents through the CDE\'s own screens.' },
]

const ISO_19650_1 = { id: 'iso-19650-1', title: 'ISO 19650-1:2018, concepts and principles', source: 'ISO', year: '2018', url: 'https://www.iso.org/standard/68078.html', note: 'Defines the common data environment and the work in progress, shared, published and archived states of an information container.' }

/** The five posts in the language of `t`. */
export function buildWorkspacePosts(t: WorkspaceText): BlogPost[] {
  const L = t.lang
  const lang = L ?? 'en'
  const i18n = (slug: string) => (L ? { lang: L, translationKey: slug } : {})
  const base = (slug: string, head: PostHead, category: string, categorySlug: string, readTimeMin: number, heroImage?: string) => ({
    slug,
    title: head.title,
    seoTitle: head.seoTitle,
    seoDescription: head.seoDescription,
    excerpt: head.excerpt,
    date: DATE,
    dateModified: DATE,
    author: 'IFC Viewer Online',
    category,
    categorySlug,
    readTimeMin,
    // No hero picture: the cover stands in, and an alt for a picture that is not there would mislead.
    ...(heroImage ? { heroImage, heroAlt: head.heroAlt, heroCredit: 'IFC Viewer Online' } : {}),
    keywords: head.keywords,
    faqs: head.faqs,
    ...i18n(slug),
  })
  const early = (text: string): ContentBlock => ({ type: 'callout', variant: 'info', title: t.earlyTitle, text })

  const s = t.scenes
  const o = t.opencde
  const c = t.client
  const d = t.cde
  const r = t.tender

  return [
    // ── Scenes from Files: IFC, scans and GIS layers on the real map ─────────
    {
      ...base(SLUG_SCENES, s, t.catTools, 'tools', 7, 'blog/images/ifc-3d-map-ciutadella-real-viewer.jpg'),
      content: [
        early(s.early),
        { type: 'p', text: s.intro1 },
        { type: 'p', text: s.intro2 },
        { type: 'takeaways', items: s.takeaways },
        { type: 'h2', text: s.whyH },
        { type: 'p', text: s.why1 },
        { type: 'ul', items: s.whyList },
        { type: 'h2', text: s.filesH },
        { type: 'table', headers: s.filesTable.headers, rows: s.filesTable.rows, caption: s.filesTable.caption },
        { type: 'p', text: s.files2 },
        { type: 'h2', text: s.stepsH },
        { type: 'steps', items: s.steps },
        shot('blog/images/ifc-3d-map-ciutadella-real-viewer.jpg', 1600, 900, s.shotMap),
        { type: 'h2', text: s.orderH },
        { type: 'p', text: s.order1 },
        { type: 'p', text: s.order2 },
        { type: 'h2', text: s.refH },
        { type: 'p', text: s.ref1 },
        { type: 'p', text: s.ref2 },
        { type: 'h2', text: s.geoH },
        { type: 'p', text: [s.geo1[0], { text: s.geo1[1], to: 'ifc-coordinates-georeferencing' }, s.geo1[2]] },
        clip('files', s.clipFiles),
        { type: 'related', to: 'ifc-point-cloud-plans-live-data-one-scene' },
        { type: 'h2', text: s.freeH },
        { type: 'p', text: link(s.free1, viewerHref(lang)) },
        { type: 'p', text: link(s.cta, pricingHref(lang)) },
      ],
    },

    // ── OpenCDE: BCF API 3.0 and Documents API 1.0 from the browser ──────────
    {
      ...base(SLUG_OPENCDE, o, t.catDelivery, 'delivery', 8),
      references: OPENCDE_REFS,
      content: [
        early(o.early),
        { type: 'p', text: o.intro1 },
        { type: 'p', text: o.intro2 },
        { type: 'takeaways', items: o.takeaways },
        { type: 'h2', text: o.whatH },
        { type: 'p', text: [`${o.what1} `, { cite: 'opencde-foundation' }] },
        { type: 'table', headers: o.apiTable.headers, rows: o.apiTable.rows, caption: o.apiTable.caption },
        { type: 'h2', text: o.connectH },
        { type: 'steps', items: o.connectSteps },
        { type: 'p', text: o.connect2 },
        { type: 'h2', text: o.bcfH },
        { type: 'p', text: [`${o.bcf1} `, { cite: 'opencde-bcf' }] },
        { type: 'ul', items: o.bcfList },
        { type: 'h2', text: o.docsH },
        { type: 'p', text: [`${o.docs1} `, { cite: 'opencde-documents' }] },
        { type: 'p', text: o.docs2 },
        { type: 'h2', text: o.corsH },
        { type: 'p', text: o.cors1 },
        { type: 'p', text: o.cors2 },
        { type: 'h2', text: o.offlineH },
        { type: 'p', text: [o.offline1[0], { text: o.offline1[1], to: 'bcf-2-1-vs-3-0-viewpoints' }, o.offline1[2]] },
        { type: 'p', text: o.offline2 },
        { type: 'related', to: 'shared-bcf-issues-small-teams' },
        { type: 'h2', text: o.honestH },
        { type: 'ul', items: o.honestList },
        { type: 'p', text: link(o.cta, pricingHref(lang)) },
      ],
    },

    // ── Branded client pages ──────────────────────────────────────────────────
    {
      ...base(SLUG_CLIENT, c, t.catDelivery, 'delivery', 6, 'media/launch/en/brand.jpg'),
      content: [
        early(c.early),
        { type: 'p', text: c.intro1 },
        { type: 'p', text: c.intro2 },
        { type: 'takeaways', items: c.takeaways },
        { type: 'h2', text: c.whyH },
        { type: 'p', text: c.why1 },
        { type: 'p', text: c.why2 },
        { type: 'h2', text: c.blocksH },
        { type: 'table', headers: c.blocksTable.headers, rows: c.blocksTable.rows, caption: c.blocksTable.caption },
        { type: 'h2', text: c.brandH },
        { type: 'p', text: c.brand1 },
        { type: 'ul', items: c.brandList },
        clip('brand', c.clipBrand),
        { type: 'p', text: link(c.brand2, helpHref(lang, 'brand')) },
        { type: 'h2', text: c.addressH },
        { type: 'p', text: c.address1 },
        { type: 'h2', text: c.honestH },
        { type: 'ul', items: c.honestList },
        { type: 'h2', text: c.weeklyH },
        { type: 'p', text: c.weekly1 },
        { type: 'related', to: 'weekly-bim-client-update' },
        { type: 'related', to: 'verifiable-ifc-quality-report' },
        { type: 'p', text: link(c.cta, pricingHref(lang)) },
      ],
    },

    // ── A lightweight ISO 19650 CDE for a small studio ───────────────────────
    {
      ...base(SLUG_CDE, d, t.catDelivery, 'delivery', 7, 'images/landings/lightweight-cde-folders-pins-assigned-files.jpg'),
      references: [ISO_19650_1],
      content: [
        early(d.early),
        { type: 'p', text: d.intro1 },
        { type: 'p', text: d.intro2 },
        { type: 'takeaways', items: d.takeaways },
        { type: 'h2', text: d.statesH },
        { type: 'p', text: [`${d.states1} `, { cite: 'iso-19650-1' }] },
        { type: 'table', headers: d.statesTable.headers, rows: d.statesTable.rows, caption: d.statesTable.caption },
        { type: 'p', text: d.states2 },
        { type: 'h2', text: d.zipH },
        { type: 'steps', items: d.zipSteps },
        landingShot('lightweight-cde-folders-pins-assigned-files', d.shotFiles),
        clip('files', d.clipFiles),
        { type: 'h2', text: d.namingH },
        { type: 'p', text: [d.naming1[0], { text: d.naming1[1], to: 'iso-19650-file-naming-convention' }, d.naming1[2]] },
        { type: 'h2', text: d.rolesH },
        { type: 'p', text: d.roles1 },
        { type: 'ul', items: d.rolesList },
        landingShot('bim-team-roles-plain-language-role-builder', d.shotRoles),
        clip('roles', d.clipRoles),
        { type: 'h2', text: d.notH },
        { type: 'ul', items: d.notList },
        { type: 'p', text: [`${d.guides} `, { text: d.guideFiles, href: helpHref(lang, 'files') }, ' · ', { text: d.guideTeam, href: helpHref(lang, 'team') }] },
        { type: 'related', to: 'cde-supplier-data-isolation' },
        { type: 'p', text: link(d.cta, landingHref(lang, 'cde')) },
      ],
    },

    // ── Tender requirements register: from EIR clauses to evidence ───────────
    {
      ...base(SLUG_TENDER, r, t.catDelivery, 'delivery', 7, 'images/landings/tender-requirements-register-eir-clauses-status.jpg'),
      content: [
        { type: 'p', text: r.intro1 },
        { type: 'p', text: r.intro2 },
        { type: 'takeaways', items: r.takeaways },
        { type: 'h2', text: r.whatH },
        { type: 'p', text: r.what1 },
        { type: 'h2', text: r.stepsH },
        { type: 'steps', items: r.steps },
        landingShot('tender-requirements-register-eir-clauses-status', r.shotRegister),
        { type: 'h2', text: r.evidenceH },
        { type: 'p', text: r.evidence1 },
        landingShot('tender-requirement-ids-evidence-from-ifc-model', r.shotEvidence),
        { type: 'h2', text: r.statusH },
        { type: 'ul', items: r.statusList },
        clip('tender', r.clipTender),
        { type: 'related', to: 'ifc-delivery-control-walkthrough' },
        { type: 'h2', text: r.templatesH },
        { type: 'p', text: link(r.templates1, landingHref(lang, 'workflows')) },
        clip('workflow', r.clipWorkflow),
        { type: 'h2', text: r.notH },
        { type: 'ul', items: r.notList },
        { type: 'p', text: link(r.try1, landingHref(lang, 'tender')) },
        { type: 'p', text: link(r.help, helpHref(lang, 'delivery')) },
        { type: 'related', to: 'ids-template-for-subcontractors' },
      ],
    },
  ]
}

// ── English ───────────────────────────────────────────────────────────────────

const EARLY_FILES = 'Files, scenes and the rest of the workspace are paid features in early access. Billing opens in January 2027 and nothing is charged before then. Until the paid server is live, what you create stays in this browser: nothing is sent to our servers, and another device will not see it.'

export const WORKSPACE_TEXT_EN: WorkspaceText = {
  catTools: 'Tools',
  catDelivery: 'Delivery & ISO 19650',
  earlyTitle: 'Early access',
  scenes: {
    title: 'BIM and GIS in One Scene: IFC, Point Clouds, GeoJSON and WFS on the Real Map',
    seoTitle: 'BIM and GIS in One Scene: IFC, GeoJSON, WFS, Terrain',
    seoDescription: 'Put an IFC model on the real map with relief, a point cloud, GeoJSON and a WFS layer in a few minutes, from files you already keep. No GIS software.',
    excerpt: 'Most BIM and GIS integration starts with a GIS specialist and a week of setup. This is the short way: pick the IFC, the scan and the layers you already keep in Files, and open them as one scene on the real map with relief.',
    heroAlt: 'An IFC pavilion placed on the real map of Barcelona with terrain, extruded buildings and trees around it',
    keywords: ['BIM GIS integration', 'IFC on map with WFS', 'IFC and GeoJSON', 'BIM and GIS in one scene', 'IFC terrain relief online', 'point cloud and IFC on map', 'WFS layer BIM viewer'],
    faqs: [
      { q: 'Do I need GIS software or a GIS specialist?', a: 'No. Each file gets a sensible default: models are placed by their georeference, the map and relief are switched on when there is a model to place, and layers are fetched around it. You choose files, not projections.' },
      { q: 'Which files can go into a scene?', a: 'IFC models, point clouds in LAS, LAZ, PLY, XYZ, PTS or PCD, vector files in GeoJSON, KML or GPX, WFS links and GeoJSON URLs. E57 scans, GeoTIFF or DEM rasters, 3D Tiles and WMS, WMTS or XYZ overlays stay in the scene as references and are listed as not drawn yet.' },
      { q: 'What if my IFC has no georeference?', a: 'The map needs a model it can place. Without a georeference the scene still opens the model and the other files, but the map cannot know where the building is. Fix the georeference in the authoring tool first.' },
      { q: 'Is it free?', a: 'Viewing an IFC on the 3D map in the viewer is free, as today. Scenes built from Files are part of the paid workspace, in early access until billing opens in January 2027.' },
    ],
    early: EARLY_FILES,
    intro1: 'A building is never alone on its site. There is a slope, a road, a flood zone, a protected tree, a utility line the council publishes as a WFS layer. BIM coordinators know this, and still most models are reviewed on a grey ground plane because joining BIM and GIS sounds like a project of its own.',
    intro2: 'Scenes in the workspace take the files you already keep in Files and open them together in the viewer: the IFC on the real map with relief, the point cloud of the survey, the GeoJSON of the plot and a WFS layer from a public server. This article explains what each file becomes, in what order the scene is built, and what it does not show yet.',
    takeaways: [
      'Pick files you already keep: IFC, point clouds, GeoJSON, KML, GPX, WFS links and GeoJSON URLs.',
      'Each file gets a default that needs no GIS knowledge: the map and relief turn on when there is a model to place.',
      'Models go first because they carry the georeference; scans, the map and layers follow around them.',
      'What the viewer cannot draw yet stays in the scene as a reference, said plainly, not dropped.',
    ],
    whyH: 'Why put BIM and GIS in one scene',
    why1: 'A design review on the real site answers questions a model alone cannot. Three come up on almost every project:',
    whyList: [
      'Does the building sit where the survey says the ground is, and how do access and slope work around it?',
      'What public data touches the plot: boundaries, flood zones, utilities, protected areas?',
      'Does the scan of the existing conditions match the model, before anyone builds on it?',
    ],
    filesH: 'What each file becomes in the scene',
    filesTable: {
      headers: ['File', 'Becomes', 'Notes'],
      rows: [
        ['IFC or IFCZIP', 'The model', 'Placed by its georeference; it anchors the map and the layers.'],
        ['LAS, LAZ, PLY, XYZ, PTS, PCD', 'A point cloud', 'Loaded with the same reader as the viewer.'],
        ['GeoJSON, KML, GPX', 'A vector layer', 'Drawn on the map around the model.'],
        ['WFS link', 'A live vector layer', 'Features are requested from the server around the site.'],
        ['GeoJSON URL', 'A vector layer from a link', 'Fetched when the scene opens.'],
        ['E57, GeoTIFF/DEM, 3D Tiles, WMS/WMTS/XYZ', 'A reference', 'Kept in the scene and listed as not drawn yet.'],
      ],
      caption: 'The picker groups files in this order, so models come first.',
    },
    files2: 'Nothing here is a second loader. The scene drives the same viewer you use today through the same messages the embed SDK uses, so a file that opens in the viewer opens in a scene the same way.',
    stepsH: 'Build a scene in four steps',
    steps: [
      { title: 'Keep the files in Files', body: 'Upload the IFC, the scan and the vector files, or add a WFS or GeoJSON link as a service. A ZIP from the surveyor is unpacked into a folder.' },
      { title: 'Pick them', body: 'Open Scenes, choose the files and give the scene a name. Models, clouds, layers and references are grouped so you can see what each one will do.' },
      { title: 'Keep or change the defaults', body: 'Map and relief are on when there is a model to place. Switch either off for an interior review.' },
      { title: 'Open it', body: 'The viewer loads everything in order and you review the model in context. The scene is saved, so the next review is one click.' },
    ],
    shotMap: {
      alt: 'The viewer\'s map mode with a small IFC pavilion among extruded Barcelona buildings, avenues with trees and terrain',
      caption: 'The viewer\'s map mode, which scenes open into: the authored IFC in the middle, the city, terrain and trees around it as map context.',
    },
    orderH: 'Why the order matters',
    order1: 'A scene is opened in a fixed order: models first, then point clouds, then the map with relief, then the layers. The model carries the georeference, so it has to be there before the map can be placed around it and before a WFS server can be asked for the features near the site.',
    order2: 'If you ask for the map without any model, the scene says so instead of showing an empty globe: the map mode places a model, and there is none to place. If a file named in the scene was deleted from Files, it is listed as missing.',
    refH: 'What it does not show yet, said plainly',
    ref1: 'Some formats are recognised but not drawn yet: E57 scans, GeoTIFF and DEM rasters, 3D Tiles and raster services such as WMS, WMTS and XYZ tiles. They stay in the scene as references, each with a line that says why, rather than disappearing without a word.',
    ref2: 'Terrain then comes from the viewer\'s own elevation providers and the basemap from its own map, so a scene still has relief without your DEM.',
    geoH: 'Before you start: the georeference',
    geo1: ['A scene can only place what knows where it is. If the IFC has no map conversion or a wrong one, the building lands in the ocean or at the origin. Our guide to ', 'IFC coordinates and georeferencing', ' explains what to check in the export and how to fix it in the authoring tool.'],
    clipFiles: {
      title: 'Files, the small CDE scenes start from',
      description: 'A ZIP unpacked into folders, files with a status, a file handed to a colleague.',
      caption: 'Launch clip recorded in the workspace with sample data. Scenes are built from the files kept here.',
    },
    freeH: 'What is free and what is in early access',
    free1: ['Opening an IFC on the 3D map with relief in the ', 'free viewer', ' stays free, as today. Scenes built from the files of a project are part of the paid workspace.'],
    cta: ['The workspace is in early access and billing opens in January 2027. Prices and the early access form are on the ', 'pricing page', '.'],
  },
  opencde: {
    title: 'OpenCDE in the Browser: BCF API 3.0 and Documents API 1.0, With No Server in Between',
    seoTitle: 'OpenCDE API: BCF API 3.0 and Documents API From a Browser',
    seoDescription: 'How a browser app connects to a CDE with the buildingSMART OpenCDE APIs: discovery, OAuth2 sign-in, BCF topics and comments, document download and upload.',
    excerpt: 'The OpenCDE APIs let BIM tools talk to a common data environment without a custom integration for each one. What Foundation, BCF API 3.0 and Documents API 1.0 do, how our workspace uses them from the browser, and what is not tested yet.',
    heroAlt: 'The OpenCDE APIs between a browser and a common data environment',
    keywords: ['OpenCDE API', 'BCF API 3.0', 'OpenCDE Documents API', 'buildingSMART OpenCDE', 'CDE integration BIM', 'BCF API browser', 'Foundation API OAuth2'],
    faqs: [
      { q: 'Which OpenCDE APIs are supported?', a: 'Foundation API 1.1 for discovery and sign-in, BCF API 3.0 for topics and comments, and Documents API 1.0 for downloading and uploading documents through the CDE\'s own screens.' },
      { q: 'Has it been tested against a real CDE?', a: 'Not yet. It is tested against the examples in the buildingSMART specifications, and the screen says so next to the connection. We will update this when a live OpenCDE server has been tried.' },
      { q: 'Does a server of yours sit in the middle?', a: 'No. The requests go from your browser straight to the CDE. That is why the CDE has to allow our site in its CORS settings; when it does not, the screen tells you and offers the offline export instead.' },
      { q: 'Are BCF viewpoints synced?', a: 'Not yet. Topics and comments are. For cameras, export a BCF 3.0 file, which carries the viewpoints.' },
      { q: 'Do you store my CDE password?', a: 'No password is ever typed into our page. Sign-in happens on the CDE\'s own page in a popup, and the token is kept only in this browser tab.' },
    ],
    early: 'The OpenCDE connection is part of the paid workspace, in early access until billing opens in January 2027. It is tested against the buildingSMART specification examples, not yet against a live OpenCDE server.',
    intro1: 'Every CDE has an API, and every API is different. A small studio that works for three clients on three platforms ends up downloading and uploading by hand, because nobody builds three integrations for a team of six.',
    intro2: 'OpenCDE is buildingSMART\'s answer: a small set of open APIs that any CDE can implement and any tool can call. This article explains what the three APIs do, how our workspace uses them directly from the browser, and where the honest limits are today.',
    takeaways: [
      'Foundation API finds out what a server offers and signs you in with OAuth2.',
      'BCF API 3.0 pulls and pushes issues (topics) and comments without overwriting the server.',
      'Documents API 1.0 lets you pick and upload documents through the CDE\'s own screens.',
      'Everything runs in the browser; when a CDE blocks that, a BCF 3.0 file and a documents manifest still work offline.',
    ],
    whatH: 'What OpenCDE is',
    what1: 'OpenCDE is a family of APIs published by buildingSMART. Instead of one large interface, it splits the job in three: one API to discover the others and sign in, one for issues, one for documents. A server implements the ones it needs and announces them.',
    apiTable: {
      headers: ['API', 'What it is for', 'What the workspace uses'],
      rows: [
        ['Foundation 1.1', 'Discovery, sign-in, current user', 'Versions list, OAuth2 endpoints, the name of who is signed in'],
        ['BCF API 3.0', 'Issues and comments over HTTP', 'Projects, extensions, topics and comments, pull and push'],
        ['Documents API 1.0', 'Pick, download and upload documents', 'Selection and upload through the CDE\'s screens, files into Files'],
      ],
      caption: 'The versions read on 15 December 2026 from the buildingSMART repositories.',
    },
    connectH: 'How the connection works',
    connectSteps: [
      { title: 'Discover', body: 'You type the server address. The workspace asks it which APIs it offers and where each one lives.' },
      { title: 'Sign in', body: 'The CDE\'s own sign-in page opens in a popup (OAuth2 with PKCE). If the server gave you an access token instead, you can paste it.' },
      { title: 'Pick a project', body: 'The list of projects comes from the server, with the issue types, statuses and labels it allows.' },
      { title: 'Pull and push', body: 'Bring issues and comments in, send yours out, and pick documents to bring into Files.' },
    ],
    connect2: 'The token is kept in this browser tab only and is gone when you close it. Our page never sees a password, and we do not use the password grant or register clients on the fly.',
    bcfH: 'BCF API 3.0: issues without email attachments',
    bcf1: 'BCF API carries the same issues as a BCF file, as live requests. The workspace reads the project\'s extensions first, so it only sends issue types, statuses, priorities and labels that the server accepts.',
    bcfList: [
      'Pull merges by GUID and keeps the comments you wrote here that the server does not have yet.',
      'Push creates the topics and comments the server does not have, with their own GUIDs.',
      'Existing topics on the server are never overwritten.',
      'Viewpoints are not synced yet: for cameras, use a BCF 3.0 file.',
    ],
    docsH: 'Documents API 1.0: pick files the way the CDE wants',
    docs1: 'Documents API does not let a tool browse the CDE freely. The tool asks to select documents, the CDE opens its own selection screen, and the user picks what to share. That keeps the CDE\'s permissions in charge.',
    docs2: 'Selected documents are downloaded into Files, in a folder named after the server. Uploads go the same way in reverse: the CDE opens its upload screen, then the file is sent in the parts the server asks for.',
    corsH: 'The browser rule that decides whether it works',
    cors1: 'Because there is no server of ours in the middle, the CDE has to allow requests from our site (CORS). The Foundation API asks servers to do this, but not all of them do yet.',
    cors2: 'When a request fails, the workspace finds out why: if the server answers but blocks the browser, it says CORS is the blocker; if nothing answers, it says the server is unreachable. Either way it points you to the offline route.',
    offlineH: 'Without a server: BCF 3.0 and a documents manifest',
    offline1: ['If a CDE cannot be reached from the browser, the same panel exports a BCF 3.0 file with the issues and their viewpoints. If you are unsure which BCF version a tool reads, our ', 'comparison of BCF 2.1 and 3.0', ' explains the differences that matter.'],
    offline2: 'For documents, the panel writes a JSON manifest of a Files folder shaped like the Documents API response, with folder paths and ISO 19650 status, so a CDE team can import it on their side.',
    honestH: 'What we can and cannot say today',
    honestList: [
      'It follows the specifications and passes tests built from their examples.',
      'It has not been tried against a live OpenCDE server yet; the screen says so.',
      'It is not certified by buildingSMART, and we do not claim it is.',
      'It works only with CDEs that allow browser requests from our site.',
    ],
    cta: ['The OpenCDE connection is in early access with the rest of the workspace. If your CDE supports OpenCDE and you would like to try it with us, leave your details on the ', 'pricing page', '.'],
  },
  client: {
    title: 'A Branded Client Page for BIM Delivery: Status, Quality and Certificates Under Your Logo',
    seoTitle: 'Branded Client Portal for BIM Delivery Status',
    seoDescription: 'Give clients one page with your logo and colours that shows delivery status, model quality, certificates, documents and who to call. How to build one.',
    excerpt: 'Clients ask the same question every week: where are we? A page with your logo and colours can answer it before they ask, with the delivery status, the quality of the models and the certificates you have already produced.',
    heroAlt: 'A report header taking on a studio\'s logo and colour in the brand settings of the workspace',
    keywords: ['BIM client portal', 'branded client page', 'BIM delivery status client', 'client portal construction', 'white label BIM report', 'share model quality with client'],
    faqs: [
      { q: 'Can my clients see the page today?', a: 'Not yet. You can build and preview it, and it is kept in this browser. Publishing it at a public address comes with the paid server, after billing opens in January 2027.' },
      { q: 'What can I show on it?', a: 'Up to five blocks: models, certificates, delivery status, documents and a contact. You choose which ones and in what order, and whether the page shows one project or all of them.' },
      { q: 'Can I use my own colours?', a: 'Yes: a primary and an accent colour, a light or dark surface and one of seven background patterns. The builder checks contrast and warns you when text would be hard to read.' },
      { q: 'Does a certificate on the page mean the model complies with the contract?', a: 'It means what the certificate says: which checks were run on which file, and their result. It is evidence for the conversation with the client, not a legal statement of compliance.' },
    ],
    early: 'Client pages are part of the paid workspace, in early access. You can build and preview a page today; it is kept in this browser until the paid server is live. Billing opens in January 2027.',
    intro1: 'A client of a BIM studio rarely opens a model. They want to know three things: is the delivery on track, is the work good, and who do I call. Today that answer lives in emails, a PDF report and a link to a shared folder they cannot navigate.',
    intro2: 'Client pages put those answers on one page under your brand: your logo, your colours, a welcome text, and the blocks you choose. This article explains what goes on the page, how the brand is applied, and what is not live yet.',
    takeaways: [
      'One page per client, with your logo, two colours, a surface and a pattern.',
      'Blocks you choose: models, certificates, delivery status, documents and contact.',
      'Contrast is checked as you pick colours, so the page stays readable.',
      'Today it is built and previewed in your browser; publishing comes with the paid server.',
    ],
    whyH: 'Why a page instead of another email',
    why1: 'An email is read once and then lost under the next one. A page is where the client goes when they need the answer, and it is always the current one, so nobody forwards an old report by mistake.',
    why2: 'It also says something about the studio. A client page with your brand looks like part of your service, not like a link to someone else\'s software.',
    blocksH: 'What goes on the page',
    blocksTable: {
      headers: ['Block', 'What the client sees'],
      rows: [
        ['Models', 'The models of the project, to open in the viewer'],
        ['Certificates', 'The validation certificates you produced, with what was checked'],
        ['Delivery status', 'Where each delivery stands'],
        ['Documents', 'The documents you choose to share'],
        ['Contact', 'A name and an email to write to'],
      ],
      caption: 'Each block can be switched on or off and moved. A page shows one project or all of them.',
    },
    brandH: 'Your brand, applied with care',
    brand1: 'The brand of a client page is yours, and it stays inside the page: it never changes the workspace around it. You set:',
    brandList: [
      'A logo in PNG, JPG, SVG or WebP, up to 256 KB.',
      'A primary and an accent colour, with a contrast check for text on buttons and on the page.',
      'A light or dark surface, so the page has predictable contrast.',
      'One of seven background patterns, or none: dots, grid, diagonal, blueprint, waves or hexagons.',
      'A welcome title and a welcome text of up to 600 characters.',
    ],
    clipBrand: {
      title: 'Your brand on every report',
      description: 'Set the logo and colour once and see the report header change live.',
      caption: 'Launch clip recorded in the workspace with sample data. The same brand settings feed reports, the compliance matrix, BCF issues and shared links.',
    },
    brand2: ['The workspace brand that goes on reports, certificates, the compliance matrix and shared viewer links is described in the ', 'brand guide', '.'],
    addressH: 'An address for each client',
    address1: 'Each page has its own address, made of lowercase letters, numbers and hyphens, and the builder tells you when an address is taken or reserved. A studio can keep up to twenty pages, one per client or per project.',
    honestH: 'What is live and what is not',
    honestList: [
      'Building, editing and previewing a page works today in the workspace preview.',
      'The page is kept in this browser; clients cannot open it until the paid server is live.',
      'There is no client sign-in yet: when pages are published, an address will be enough to open them.',
      'Certificates show what was checked and the result. They are not a statement that the delivery complies with a contract or a law.',
    ],
    weeklyH: 'A page and a weekly email work together',
    weekly1: 'The page answers when the client looks. A short weekly update tells them it is worth looking. Our article on the weekly client update shows what to put in that email.',
    cta: ['Client pages are in early access with the rest of the workspace. Prices and the early access form are on the ', 'pricing page', '.'],
  },
  cde: {
    title: 'An ISO 19650 CDE for a Small Studio: From a Shared Drive to Clear Status and Roles',
    seoTitle: 'ISO 19650 CDE for Small BIM Studios, Without the Setup',
    seoDescription: 'What a CDE needs in a small BIM studio: work in progress, shared, published and archived states, files handed over with a date, and roles in plain words.',
    excerpt: 'ISO 19650 asks for a common data environment, and small studios hear "enterprise platform". What a CDE really needs at the scale of a team of five, and how to get there from a shared drive and a ZIP.',
    heroAlt: 'A shared folder of a hospital project with a flagged MEP model assigned to a colleague with a comment and due date, and ISO 19650 status on each file',
    keywords: ['ISO 19650 CDE', 'common data environment small firm', 'lightweight CDE', 'CDE work in progress shared published archived', 'BIM file management small studio', 'CDE roles permissions'],
    faqs: [
      { q: 'Do I need an enterprise CDE to work to ISO 19650?', a: 'Not for the files of one studio. The standard describes states, responsibilities and approvals, not a product. What a small team needs is to know the status of each file, who owns the next step, and who can do what.' },
      { q: 'What are the four ISO 19650 states?', a: 'Work in progress (your team only), shared (for coordination with others), published (approved for use, such as construction or handover) and archived (the record).' },
      { q: 'Can I bring a whole project in at once?', a: 'Yes. Drop a ZIP and it is unpacked in the browser into a folder of the same name, with its tree inside. System junk and paths that try to leave the folder are skipped.' },
      { q: 'Can my team share the files today?', a: 'Not yet. In early access everything stays on the device where you use it. Shared storage comes with the paid server, after billing opens in January 2027.' },
    ],
    early: EARLY_FILES,
    intro1: 'Most small studios run on a shared drive. It works until the day two people edit the same model, a client receives a version that was not ready, or nobody can say which file went out with last month\'s submission.',
    intro2: 'ISO 19650 calls the fix a common data environment, and the name sounds bigger than it is. This article explains what a CDE needs at the scale of a small studio, and how the Files and Team sections of our workspace cover it: folders, ISO 19650 status, files handed over with a date, and roles in plain words.',
    takeaways: [
      'A CDE is states, owners and permissions, not a product.',
      'Four states are enough: work in progress, shared, published, archived.',
      'A ZIP becomes a folder tree in the browser; files get a status, a pin, a flag and an owner.',
      'Roles are switches by area at three levels, and the screen says in plain words what they allow.',
    ],
    statesH: 'The four states, in plain words',
    states1: 'ISO 19650-1 describes a container\'s life in four states. The words differ between teams, but the idea is simple: who can see a file depends on how far it has come.',
    statesTable: {
      headers: ['State', 'Means', 'In practice'],
      rows: [
        ['Work in progress', 'Being worked on by its author', 'Only your team should rely on it'],
        ['Shared', 'Released for coordination', 'Other disciplines may use it to coordinate'],
        ['Published', 'Approved for its use', 'For construction, for the client, for handover'],
        ['Archived', 'The record', 'Kept as it was, for later questions'],
      ],
      caption: 'In Files, select files and use Set status to mark them WIP, Shared, Published or Archived.',
    },
    states2: 'Status only helps if it is visible where people work. In Files it sits on every file and in the filters, so "show me what is shared in this project" is one click.',
    zipH: 'From a ZIP to an ordered project',
    zipSteps: [
      { title: 'Drop the files', body: 'Files, whole folders or a ZIP. A ZIP becomes a folder with its tree inside, unpacked in the browser.' },
      { title: 'Put them in order', body: 'Folders with a colour and an icon, pins for what you open every day, an important flag for what is urgent.' },
      { title: 'Set the status', body: 'Mark files work in progress, shared, published or archived. Select several to change them at once.' },
      { title: 'Hand a file over', body: 'Assign it to a colleague with a comment and a due date. They find it under Assigned to me and close it with Mark as done.' },
    ],
    shotFiles: {
      alt: 'Files section with the shared folder of a hospital project: an IFC model flagged important and assigned with a comment and due date, both files with status Shared',
      caption: 'A shared folder: the MEP model is flagged, assigned with a comment and a date, and both files carry their ISO 19650 status. Sample data.',
    },
    clipFiles: {
      title: 'A little CDE for your studio',
      description: 'A ZIP unpacks itself into folders, folders get a colour, files get a status and an owner.',
      caption: 'Launch clip recorded in the workspace with sample data.',
    },
    namingH: 'Names still matter',
    naming1: ['Status tells you how far a file has come; the name tells you what it is. If your files do not follow a convention yet, our guide to the ', 'ISO 19650 file naming convention', ' explains the fields and gives examples you can adapt.'],
    rolesH: 'Roles in plain words',
    roles1: 'Permissions are where most CDEs lose small teams: a matrix of checkboxes nobody dares to touch. In the Team section a role is a set of switches by area (projects, files, quality, delivery, team, billing) at three levels: view, edit and approve. The screen then says in plain words what the person can and cannot do.',
    rolesList: [
      'Templates for BIM manager, coordinator, modeller, reviewer, client and subcontractor, or your own role.',
      'A different role for one person on one project, without touching the rest.',
      'Change or remove several people at once; the workspace always keeps an owner.',
      'Reviewers, clients and subcontractors take free seats; the screen says when a role takes a paid one.',
    ],
    shotRoles: {
      alt: 'Create a role dialog with view, edit and approve switches by area and a plain-language summary of what the person can and cannot do',
      caption: 'A role built from switches. The summary says what the person can and cannot do, and which seat it takes. Sample data.',
    },
    clipRoles: {
      title: 'Team roles in plain words',
      description: 'Roles for the studio, clients and subcontractors, and a role of your own.',
      caption: 'Launch clip recorded in the workspace with sample data.',
    },
    notH: 'What it is not',
    notList: [
      'Not an enterprise CDE with transmittals and approval workflows across companies: it is built for the files of one studio.',
      'Not shared with your team yet: in early access, everything stays on this device.',
      'Not an upload to read your files: covers, quick look and ZIP unpacking run in your browser.',
    ],
    guides: 'Step-by-step guides:',
    guideFiles: 'Files',
    guideTeam: 'Team roles and permissions',
    cta: ['Files and Team are part of the paid plans, in early access until billing opens in January 2027. See what is included on the ', 'lightweight CDE page', '.'],
  },
  tender: {
    title: 'EIR Compliance Matrix: Track Every Tender Requirement to Evidence From the Model',
    seoTitle: 'EIR Compliance Matrix: Tender Requirements With Evidence',
    seoDescription: 'Turn the EIR or tender into a register of requirements, each with its clause and how it is verified, filled in by the IFC models you check. Free in the browser.',
    excerpt: 'When the client asks whether the delivery complies with the EIR, most teams answer with a spreadsheet of ticks. A register that keeps each clause, how it is verified and the evidence from the last model checked answers it with proof.',
    heroAlt: 'A requirement register built from a hospital EIR, with eight clauses, how each is verified and its status',
    keywords: ['EIR compliance matrix', 'tender requirements register', 'BIM requirements tracking', 'EIR checklist', 'tender compliance matrix BIM', 'requirements traceability IFC', 'information requirements evidence'],
    faqs: [
      { q: 'What is a compliance matrix?', a: 'A table of every requirement in the tender or the EIR, each with its source, its owner, how it is verified and whether it is met. It is what you show the client when they ask whether the delivery complies.' },
      { q: 'Does it read the tender PDF for me?', a: 'It proposes requirements: sentences that oblige (shall, must and their equivalents in ten languages) become proposals with their clause and page. A person accepts each one before it counts. It uses sentence rules, not AI, and the PDF is not uploaded.' },
      { q: 'How is a requirement marked as met?', a: 'By evidence. A requirement checked by an IDS rule, a file name or a quality gate is met when the last model checked passes it. Manual requirements are signed off by a named person.' },
      { q: 'Is it free?', a: 'Yes. The register, the compliance matrix, the BCF export and the delivery check run in your browser and stay free. Client templates and shared registers are part of the paid plans.' },
    ],
    intro1: 'Tender documents and EIRs are full of sentences that start with "the supplier shall". Months later, at delivery, someone has to say which of them are met. Usually that means a spreadsheet, a column of ticks and a lot of trust.',
    intro2: 'A requirements register does the same job with evidence. Each line keeps the clause it came from, how it is verified and the result from the last model checked. This article walks through building one from an EIR, filling it from IFC models and exporting the compliance matrix, with the free register in the browser.',
    takeaways: [
      'Each requirement keeps its document, page, clause and the sentence quoted.',
      'Each one says how it is verified: an IDS rule, the file name, a gate check, a sign-off or a document.',
      'Status comes from evidence, not ticks: met, not met or open.',
      'Export the matrix to Excel or print it, and send one BCF issue per unmet requirement.',
    ],
    whatH: 'What a requirements register is',
    what1: 'A register is a list of every requirement in the tender or the EIR, each with its source, who owns it, when it is due, how it is verified and the evidence that it is met. The compliance matrix is the same list, printed for the client. The difference from a checklist is that a line cannot be marked met because someone ticked it: it is met when the evidence says so.',
    stepsH: 'From the tender to proof in four steps',
    steps: [
      { title: 'Bring in the requirements', body: 'Read the tender PDF and accept the sentences proposed as requirements, or import the client\'s Excel or CSV list, or an IDS. Nothing counts until a person accepts it.' },
      { title: 'Say how each one is verified', body: 'An IDS rule on the model, the ISO 19650 file name, a quality gate check, a manual sign-off or a document delivered. The first three are checked automatically.' },
      { title: 'Check the models', body: 'Use the register as the requirements of a delivery check. Every IFC checked adds evidence to the lines it covers, with the file, the date and the elements that fail.' },
      { title: 'Report', body: 'Export the compliance matrix to Excel or print it, and send one BCF issue per unmet requirement to the author\'s BIM tool.' },
    ],
    shotRegister: {
      alt: 'Requirement register for a hospital EIR: eight clauses with section number, verification method and status met, not met, open or not applicable',
      caption: 'A register built from an EIR. Each line keeps its clause, the way it is verified and a status that comes from the evidence. Sample data.',
    },
    evidenceH: 'Evidence instead of ticks',
    evidence1: 'Open an unmet requirement and you see the sentence from the document, the IDS rule that checks it and the result on the last model checked, with the elements that fail. That is the answer to "why is this red?" without a meeting.',
    shotEvidence: {
      alt: 'One requirement opened: the quote from page 12 of the EIR, the IDS rule for wall fire rating and the evidence from the checked IFC, 9 of 57 walls failing',
      caption: 'The unmet requirement opened: the sentence, the rule that checks it and the walls that fail in the last model checked. Sample data.',
    },
    statusH: 'How the status is decided',
    statusList: [
      'Met, not met or open, derived from the evidence of the last model checked.',
      'Newer revisions of the same model replace older ones, so an old failure does not hide a fix.',
      'A person can waive a requirement or mark it not applicable, always with a reason and a name.',
      'A waiver is recorded as a decision, never as a pass.',
    ],
    clipTender: {
      title: 'Every tender clause, tracked to the model',
      description: 'Each clause with its source and status, evidence from the checked model, the compliance matrix and BCF.',
      caption: 'Launch clip recorded with sample data.',
    },
    templatesH: 'Reuse what each client asks for',
    templates1: ['A client who sends the same EIR on every project should not cost you the same afternoon every time. In the paid workspace, ', 'client templates', ' keep what a client asks for (requirements, IDS rules, quality gate, checklist and workflow steps), proposed from their IDS, EIR PDF or Excel list, so the next project starts from them.'],
    clipWorkflow: {
      title: 'Their IDS or Excel becomes your workflow',
      description: 'A new client template proposed from an IDS and an Excel list, saved for the next project.',
      caption: 'Launch clip recorded in the workspace with sample data. Client templates are a paid feature in early access; billing opens in January 2027.',
    },
    notH: 'What the register does not do',
    notList: [
      'It does not read the tender with AI: proposals come from sentence rules and wait for a person.',
      'It does not upload the tender or the models: everything runs in the browser and the register lives there until you export it.',
      'It does not decide what is acceptable for you: the requirements and the evidence are yours.',
      'It is not shared with a team in real time yet; that is planned for the paid plans.',
    ],
    try1: ['The register is free and needs no account. ', 'Open the tender requirements register', ' and start from your EIR.'],
    help: ['Step by step, with the quality gate and delivery check, in the ', 'delivery and tender register guide', '.'],
  },
}

export const WORKSPACE_POSTS_EN: BlogPost[] = buildWorkspacePosts(WORKSPACE_TEXT_EN)
