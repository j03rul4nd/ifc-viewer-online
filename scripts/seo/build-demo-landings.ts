// Static landings for the live demos: one page per demo plus two galleries.
//
//   npx tsx scripts/seo/build-demo-landings.ts
//
// Writes public/<slug>/index.html for every page in PAGES. The pictures are
// captures of the product (scripts/seo/landing-captures/capture.cjs) and live
// in public/images/landings/: <file>.jpg is the indexed one, with the IPTC
// rights inside, and <file>-<w>.webp are what browsers download. Each picture
// carries a descriptive file name, alt text and caption, and each page lists
// its pictures as schema.org ImageObject with creator and licence, so they can
// surface in image search. landing-pictures.mjs holds the markup and the
// metadata; landing-pictures.test.ts keeps files, pages and sitemap in step.
// Run `npm run seo:chrome` afterwards.

import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { withRights } from './image-metadata'
import { LANDING_CLIP, launchClipFigure } from './launch-clip'
import { LANG_PACKS, type LangPack } from './demo-landings-i18n'
import { EXAMPLE_COPY, type ExampleId } from './example-copy'
import EXAMPLE_FACTS from './example-facts.json'
import { EXAMPLES, TU_WIEN } from './example-models.mjs'
import { SHARED, filesOf, imageObject, jpgUrl, pictureHtml, preloadHtml, rightsOf, sitemapImage } from './landing-pictures.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SITE = 'https://www.ifcvieweronline.eu'
const AUTHOR = { '@type': 'Person', name: 'Joel Benítez', url: 'https://github.com/j03rul4nd' }
const CONTACT = '/msp-global/#contact'
/** The examples page shows models; people who want the files go to generate-organic-pages.ts. */
const SAMPLE_FILES: Record<string, readonly [href: string, label: string]> = {
  en: ['/ifc-sample-files/', 'Download the IFC sample files'],
  es: ['/es/archivos-ifc-de-ejemplo/', 'Descargar archivos IFC de ejemplo'],
  de: ['/de/ifc-beispieldateien/', 'IFC-Beispieldateien herunterladen'],
  fr: ['/fr/fichiers-ifc-exemples/', 'Télécharger des fichiers IFC exemples'],
}

interface Shot { alt: string; cap: string }

// ── The cards of /ifc-viewer-examples/ ─────────────────────────────────────
interface Example { id: ExampleId; picture: string; files: string[]; tuWien?: boolean }
const EXAMPLE_OF = new Map((EXAMPLES as unknown as Example[]).map((x) => [x.picture, x]))
const examplePictures = (EXAMPLES as unknown as Example[]).map((x) => x.picture)
/** Alt text and caption of the six renders, from the words of their cards. */
const exampleShots = (lang: string): Record<string, Shot> => Object.fromEntries((EXAMPLES as unknown as Example[]).map((x) => {
  const [name, look, alt] = EXAMPLE_COPY[lang].items[x.id]
  return [x.picture, { alt, cap: `${name}. ${look}` }]
}))
/** Opens every file of the example at once; English address, `fromPack` adds the language. */
export const exampleHref = (x: { files: string[] }) => `/?model=${x.files.map((f) => `/${f}`).join(',')}`
/** "IFC4 · 0.24 MB · 1 level · 158 elements", every number read from the file. */
export function exampleFacts(id: ExampleId, lang: string): string {
  const f = EXAMPLE_FACTS[id], t = EXAMPLE_COPY[lang], cjk = lang === 'zh'
  const n = (v: number, d = 0) => new Intl.NumberFormat(lang === 'th' ? 'th-TH-u-nu-latn' : lang, { maximumFractionDigits: d }).format(v)
  const mb = f.bytes / 1e6, unit = lang === 'fr' ? 'Mo' : 'MB'
  return [f.files > 1 ? t.files : '', f.schema, `${n(mb, mb < 1 ? 2 : 1)} ${unit}`, `${n(f.storeys)}${cjk ? '' : ' '}${t.levels[f.storeys === 1 ? 0 : 1]}`, `${n(f.elements)}${cjk ? '' : ' '}${t.elements}`].filter(Boolean).join(' · ')
}

/** Every picture: file stem in public/images/landings/, alt text, caption. Sizes are in landing-pictures.mjs. */
export const IMAGES: Record<string, Shot> = {
  'agv-warehouse-digital-twin': {
    alt: 'AGV warehouse digital twin: six automated guided vehicles, racks and docks in a live 3D view',
    cap: 'Six AGVs pick, deliver and charge in a live 3D warehouse.',
  },
  'agv-warehouse-digital-twin-phone': {
    alt: 'AGV warehouse digital twin open in a phone browser: the 3D floor above the list of cases to try',
    cap: 'The same warehouse twin on a phone. Nothing to install.',
  },
  'china-import-tracker-map': {
    alt: 'Import tracker map: purchase orders from China by sea, air and rail with the orders that need attention',
    cap: 'Every order from China on one map, with what needs you first.',
  },
  'china-import-tracker-phone': {
    alt: 'China import tracking dashboard on a phone with a bottom sheet of late orders',
    cap: 'On a phone: the map, and the late orders underneath.',
  },
  'china-import-order-landed-cost': {
    alt: 'Landed cost of an import order: FOB, freight, duty by HS code, VAT and cost per unit',
    cap: 'Landed cost per order: freight, duty by HS code, cost per unit.',
  },
  'china-import-order-timeline': {
    alt: 'Import order timeline from purchase order to delivery: QC, port, vessel, customs and ETA',
    cap: 'One order, from PO to door: QC, vessel, customs, ETA.',
  },
  'office-it-digital-twin-ifc': {
    alt: 'Office IT digital twin on an IFC building model: Wi-Fi access points, racks, UPS and cameras with live status',
    cap: 'Office IT on the building: access points, racks, UPS, camera, badge reader.',
  },
  'office-it-digital-twin-phone': {
    alt: 'Office IT digital twin on a phone: the building with device status and what each problem costs',
    cap: 'The office twin on a phone: what is down, and what it costs.',
  },
  'ifc-viewer-hotel-in-city': {
    alt: 'IFC viewer with a hotel BIM model placed in the real 3D city of Barcelona',
    cap: 'A hotel IFC model in the real city, with terrain and buildings around it.',
  },
  'ifc-solar-facade-analysis': {
    alt: 'Solar analysis on an IFC model: a year of sun and heat on every facade from real weather data',
    cap: 'A year of sun and heat on every facade, from real weather records.',
  },
  'city-digital-twin-barcelona': {
    alt: 'City digital twin of Barcelona: Plaça de Catalunya with live bikes, chargers and traffic',
    cap: 'Barcelona, Plaça de Catalunya: bikes, chargers and traffic, live.',
  },
  'city-digital-twin-helsinki-transit': {
    alt: 'Helsinki digital twin: central station bus bays updated live as buses arrive',
    cap: 'Helsinki central station: bus bays, live as buses arrive.',
  },
  ...exampleShots('en'),
}

const DEMO = (id: string) => `/msp-global/?open=${id}`

interface Page {
  slug: string; title: string; description: string; keywords: string; badge: string
  h1: [string, string]; lead: string; cta: { href: string; label: string }
  images: string[]; points: [string, string][]; faq: [string, string][]
}

export const PAGES: Page[] = [
  {
    slug: 'agv-digital-twin',
    title: 'AGV Digital Twin: Live Warehouse Fleet Demo in 3D',
    description: 'A live digital twin of an AGV warehouse: every vehicle, battery, order and dock in 3D, on any phone. Delivered orders close in your ERP. Try the demo.',
    keywords: 'AGV digital twin, warehouse digital twin, AGV fleet monitoring, AMR fleet dashboard, automated guided vehicle simulation, warehouse 3D visualization, intralogistics digital twin, AGV Odoo integration',
    badge: 'Live demo · Simulated data',
    h1: ['AGV digital twin', 'every cart, live'],
    lead: 'See every automated guided vehicle, its battery, its mission and every dock in one live 3D warehouse. Delivered orders close themselves in your ERP. Opens on any phone.',
    cta: { href: DEMO('agv'), label: 'Open the live AGV demo' },
    images: ['agv-warehouse-digital-twin', 'agv-warehouse-digital-twin-phone'],
    points: [
      ['Every vehicle, live', 'Position, battery and current mission for each AGV or AMR on the floor plan.'],
      ['Orders, end to end', 'From pick to dock. A delivered order is closed in Odoo, Salesforce or your WMS.'],
      ['Bottlenecks at a glance', 'Queues at a dock or a charger show where they happen, not in a table.'],
      ['Any screen', 'A link that opens on a phone, a tablet or a wall screen. Nothing to install.'],
    ],
    faq: [
      ['What is an AGV digital twin?', 'A live 3D model of a warehouse where each automated guided vehicle, rack and dock is shown with its current state: where it is, its battery, what it is carrying and which order it serves.'],
      ['Is the data in the demo real?', 'No. The fleet in the demo is a seeded simulation, marked as such, so it runs without anyone’s private data. A real deployment reads the fleet manager or the vehicles’ own feed.'],
      ['Can it connect to my ERP or WMS?', 'Yes. Order status can flow both ways: orders in from the ERP, delivery confirmations out to Odoo, Salesforce or a WMS. Each integration is set up with the client.'],
    ],
  },
  {
    slug: 'china-import-tracker',
    title: 'China Import Tracker: Every Order From Factory to Door',
    description: 'Track imports from China on one live map: QC, sea, air or rail, customs, landed cost and ETA per order. See what is late and what it costs you. Try the demo.',
    keywords: 'China import tracker, import shipment tracking map, supply chain visibility dashboard, landed cost calculator, purchase order tracking, sourcing agent updates, container tracking, import ETA tracking',
    badge: 'Live demo · Simulated data',
    h1: ['Every order from China', 'on one map'],
    lead: 'Factory, quality check, port, vessel, customs, warehouse. One live map of every purchase order, with what is late, why, and what it costs you.',
    cta: { href: DEMO('imports'), label: 'Open the live import tracker' },
    images: ['china-import-tracker-map', 'china-import-order-timeline', 'china-import-order-landed-cost', 'china-import-tracker-phone'],
    points: [
      ['What needs you, first', 'Late orders and failed inspections at the top, with the cost of each delay.'],
      ['Landed cost per order', 'FOB, freight, duty by HS code and VAT, down to cost per unit.'],
      ['Containers and suppliers', 'Shared containers, fill rate, and a score for each supplier.'],
      ['Your agent’s updates', 'Updates from BuckyDrop or your own sourcing agent, read automatically; receipts sent to your ERP.'],
    ],
    faq: [
      ['Who is this for?', 'Companies that buy from factories in China through a sourcing agent and want one view of every order instead of chats, spreadsheets and forwarder emails.'],
      ['Is the data in the demo real?', 'No. Orders, vessels and suppliers are simulated and marked as such. Routes and ports are real.'],
      ['Does it calculate duties?', 'The demo estimates duty from an HS code and a rate per order. A real setup uses your own tariff data and broker figures.'],
    ],
  },
  {
    slug: 'office-it-digital-twin',
    title: 'Office IT Digital Twin: Wi-Fi, Racks and Cameras on the Plan',
    description: 'A digital twin of an office’s IT on its IFC building model: access points, racks, UPS, cameras and badge readers with live status. For MSPs. Try it.',
    keywords: 'IT digital twin, office digital twin, MSP digital twin, network devices floor plan, IT asset management floor plan, data center visualization, IFC digital twin, building IoT dashboard',
    badge: 'Live demo · Simulated feed',
    h1: ['Office IT digital twin', 'on the building'],
    lead: 'Every access point, rack, UPS, camera and badge reader on the real building model. Red where something is down. A service an MSP can sell to every client site.',
    cta: { href: DEMO('itops'), label: 'Open the live office IT demo' },
    images: ['office-it-digital-twin-ifc', 'office-it-digital-twin-phone'],
    points: [
      ['Devices where they are', 'Tap a device on the plan to read its live status and properties.'],
      ['Alerts with a place', 'A failing access point or a hot rack shows on its floor and room.'],
      ['Built on IFC', 'The building is an open IFC model; the devices are IFC elements with their own property sets.'],
      ['One link per client', 'Share a site with a client or a technician. It opens on any phone.'],
    ],
    faq: [
      ['What is an IT digital twin?', 'A 3D model of a building with its IT equipment placed where it really is, each device showing its live state from monitoring.'],
      ['Where do the devices come from?', 'In the demo they are IFC elements (IfcCommunicationsAppliance and others) in a purpose-built office model. In a real site they come from the building model or are placed by hand.'],
      ['Is the feed real?', 'The demo feed is simulated and marked as such. A real one connects to your RMM or monitoring tool.'],
    ],
  },
  {
    slug: 'ifc-viewer-examples',
    title: 'IFC Viewer Examples: 3D Building Models Online, Free',
    description: 'Six IFC models to open in your browser: a hotel tower, a steel hall, an apartment building and more. Schema, size and element count of each one. Free.',
    keywords: 'IFC viewer, IFC viewer online, IFC viewer examples, IFC model 3D, IFC sample files, BIM viewer online, view IFC in browser, free IFC viewer',
    badge: 'Free · In the browser · No upload',
    h1: ['IFC viewer examples', 'six models to open in 3D'],
    lead: 'Every model on this page opens in your browser with one click. Each card says what is in the file and what to look at once it is open.',
    cta: { href: exampleHref(EXAMPLES[0]), label: 'Open the hotel tower' },
    images: examplePictures,
    points: [
      ['IFC2x3, IFC4, IFC4x3', 'Open any IFC file in the browser. Nothing is uploaded.'],
      ['Check and fix', 'A Health Score 0–100, validation rules and IDS checks on the same screen.'],
      ['In its real place', 'Put the model on the real city with terrain, buildings and live data.'],
      ['Share a link', 'Embed a model in a page or send a link that opens on a phone.'],
    ],
    faq: [
      ['What do the pictures show?', 'The geometry of the IFC file on the card, coloured by type of element. They are renders, not screenshots, so the colours in the viewer can differ. The size and the counts were read from the files.'],
      ['Where do the models come from?', 'We built five of them as reference models; they are not real projects. The apartment building is a research model from TU Wien, published under CC BY 4.0.'],
      ['Is the IFC viewer free?', 'Yes. Opening, viewing and checking IFC files is free and runs in your browser.'],
    ],
  },
  {
    slug: 'digital-twin-examples',
    title: 'Digital Twin Examples: Live Warehouses, Buildings and Cities',
    description: 'Live digital twin examples to open on a phone: an AGV warehouse, imports from China, office IT on an IFC model, and city squares in Barcelona and Helsinki.',
    keywords: 'digital twin examples, digital twin demo, live digital twin, city digital twin, building digital twin, warehouse digital twin, web digital twin, digital twin use cases',
    badge: 'Live · Any phone · Nothing to install',
    h1: ['Digital twin examples', 'you can open now'],
    lead: 'Warehouses, supply chains, offices and whole city squares. Each example below is live, and each opens in the browser on any phone.',
    cta: { href: '/msp-global/', label: 'Open all live demos' },
    images: ['agv-warehouse-digital-twin', 'china-import-tracker-map', 'office-it-digital-twin-ifc', 'city-digital-twin-barcelona', 'city-digital-twin-helsinki-transit', 'ifc-viewer-hotel-in-city', 'ifc-solar-facade-analysis'],
    points: [
      ['Real places', 'Cities and terrain come from open map data; buildings from IFC models.'],
      ['Live data', 'Bikes, chargers, buses and traffic from public feeds where a city publishes them.'],
      ['Your systems', 'Devices, ERP orders and shipment updates can feed the same view.'],
      ['One link', 'No install, no account. A link that opens on any screen.'],
    ],
    faq: [
      ['What is a digital twin?', 'A model of a real place connected to data that changes, so you see where things are and what state they are in as it happens.'],
      ['Which examples use real data?', 'The city scenes use real public data. The warehouse, import and office IT examples are simulated and marked as such.'],
      ['Can I have one for my business?', 'Yes. Some setups work today; others are built with a first partner as a pilot.'],
    ],
  },
]

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const jsonEsc = (s: string) => s.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
/** Size and map credit of a shared picture. */
const dims = (stem: string): { width: number; height: number; map?: boolean; model?: string; render?: boolean } => {
  const d = (SHARED as Record<string, { width: number; height: number; map?: boolean; model?: string; render?: boolean }>)[stem]
  if (!d) throw new Error(`no size for picture ${stem} in landing-pictures.mjs`)
  return d
}
const isPhone = (stem: string) => dims(stem).height > dims(stem).width
/** The column is 900 px wide with 16 px gutters; a phone screen is drawn 300 px wide. */
const SIZES = '(max-width: 900px) 100vw, 868px'
const SIZES_PHONE = '300px'
const sizesOf = (stem: string) => (isPhone(stem) ? SIZES_PHONE : SIZES)
/** Thumbnail of a wide picture in the "more examples" grid. */
const SIZES_THUMB = '(max-width: 520px) 100vw, 280px'
const pic = (stem: string, alt: string, sizes: string, eager = false) => pictureHtml({ file: stem, width: dims(stem).width, height: dims(stem).height, alt, sizes, eager })

/** What the card of an example says under its picture. */
const EXAMPLE_CSS = `
    @media (min-width: 521px) { .hero .cta { margin-right: 10px; } .hero .cta2 { margin: 10px 0 0; } }
    .ex h3 { font-size: 18px; font-weight: 650; margin-bottom: 4px; color: #ecebe7; }
    .ex .facts { font-variant-numeric: tabular-nums; margin-bottom: 6px; }
    .ex .by { font-size: 13px; margin-top: 6px; }
    .ex .by a { text-decoration: underline; text-underline-offset: 3px; }
    .ex .acts { display: flex; flex-wrap: wrap; gap: 0 22px; margin-top: 4px; }
    .ex .acts a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; color: #55CAC3; }`

function exampleBody(L: Lang, x: Example) {
  const t = EXAMPLE_COPY[L.lang], [name, look] = t.items[x.id]
  const own = x.files.length === 1 && x.files[0].startsWith('samples/')
  return `<h3>${esc(name)}</h3>
            <p class="facts">${esc(exampleFacts(x.id, L.lang))}</p>
            <p>${esc(look)}</p>${x.tuWien ? `
            <p class="by">${esc(t.credit)}: <a href="${TU_WIEN.url}" rel="noopener">${esc(TU_WIEN.name)}</a>, <a href="${TU_WIEN.licenceUrl}" rel="noopener">CC BY 4.0</a></p>` : ''}
            <p class="acts"><a href="${L.prefix}${exampleHref(x)}" rel="nofollow" aria-label="${esc(`${t.open}: ${name}`)}">${esc(t.open)} →</a>${own ? `<a href="/${x.files[0]}" download aria-label="${esc(`${t.download}: ${name}`)}">${esc(t.download)}</a>` : ''}</p>`
}

function figure(L: Lang, stem: string, i: number) {
  const im = L.images[stem], x = EXAMPLE_OF.get(stem)
  return `<figure class="shot${isPhone(stem) ? ' phone' : ''}">
          ${pic(stem, im.alt, sizesOf(stem), i === 0)}
          <figcaption${x ? ' class="ex"' : ''}>${x ? exampleBody(L, x) : esc(im.cap)}</figcaption>
        </figure>`
}

// ── Languages ──────────────────────────────────────────────────────────────
// English is PAGES/IMAGES above; every other language is a pack in
// demo-landings-i18n.ts with its own slugs and copy. The pictures are shared.

const UI_EN = {
  liveDemo: 'Live demo', screenshots: 'Screenshots', get: 'What you get', questions: 'Questions',
  more: 'More live examples', wantTitle: 'Want this for your business?',
  wantText: 'Built end to end by Joel Benítez. Looking for first clients and partners.',
  contact: 'Get in touch', allDemos: 'All live demos', validator: 'IFC Validator', validatorPath: '/ifc-validator/',
  rights: 'Screenshots © 2026 Joel Benítez · IFC Viewer Online',
  build: 'Build your own twin',
}
export type Ui = typeof UI_EN
interface Lang {
  lang: string; locale: string; prefix: string; ui: Ui
  pages: Record<string, Page>; images: Record<string, { alt: string; cap: string }>
}

const EN: Lang = {
  lang: 'en', locale: 'en_US', prefix: '', ui: UI_EN,
  pages: Object.fromEntries(PAGES.map((p) => [p.slug, p])),
  images: IMAGES,
}

function fromPack(pack: LangPack): Lang {
  const pages: Record<string, Page> = {}
  for (const base of PAGES) {
    const t = pack.pages[base.slug]
    if (!t) throw new Error(`${pack.lang}: no copy for ${base.slug}`)
    const href = base.cta.href.startsWith('/?') ? `/${pack.lang}${base.cta.href}` : base.cta.href
    pages[base.slug] = { ...t, images: base.images, cta: { href, label: t.cta } }
  }
  const images = { ...pack.images, ...exampleShots(pack.lang) }
  for (const stem of Object.keys(IMAGES)) if (!images[stem]) throw new Error(`${pack.lang}: no alt/caption for ${stem}`)
  return { lang: pack.lang, locale: pack.locale, prefix: `/${pack.lang}`, ui: pack.ui, pages, images }
}

export const LANGS: Lang[] = [EN, ...LANG_PACKS.map(fromPack)]

export const pathOf = (L: Lang, base: string) => `${L.prefix}/${L.pages[base].slug}/`
const cap1 = (s: string) => s.replace(/^./, (c) => c.toUpperCase())

function hreflangs(base: string, indent: string, tag: 'link' | 'xhtml:link') {
  const rows = LANGS.map((L) => `${indent}<${tag} rel="alternate" hreflang="${L.lang}" href="${SITE}${pathOf(L, base)}" />`)
  rows.push(`${indent}<${tag} rel="alternate" hreflang="x-default" href="${SITE}${pathOf(EN, base)}" />`)
  return rows.join('\n')
}

/** Pages whose demo the builder can make your own. */
const BUILD_KIND: Record<string, string> = { 'agv-digital-twin': 'agv', 'china-import-tracker': 'imports' }

export const STYLE = `    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { background: #100F0C; color: #ecebe7; font-family: 'Geist', -apple-system, BlinkMacSystemFont, sans-serif; min-height: 100vh; line-height: 1.5; }
    a { color: inherit; text-decoration: none; }
    img { max-width: 100%; height: auto; display: block; }
    .container { max-width: 1120px; margin: 0 auto; padding: 0 16px; }
    header { border-bottom: 1px solid rgba(255,255,255,0.06); padding: 16px 0; }
    .header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .logo { font-size: 14px; font-weight: 600; color: #55CAC3; }
    .nav-cta { font-size: 13px; color: rgba(255,255,255,0.6); padding: 6px 14px; border: 1px solid rgba(255,255,255,0.12); border-radius: 6px; white-space: nowrap; }
    .nav-cta:hover { color: #fff; border-color: rgba(255,255,255,0.3); }
    .hero { padding: 56px 0 32px; }
    .badge { font-size: 14px; color: rgba(255,255,255,0.62); margin-bottom: 18px; font-weight: 500; }
    h1 { font-size: clamp(2rem, 6vw, 3.1rem); font-weight: 700; line-height: 1.08; letter-spacing: -0.03em; margin-bottom: 18px; }
    .accent { color: #55CAC3; }
    .lead { font-size: 17px; line-height: 1.6; color: rgba(255,255,255,0.62); max-width: 640px; margin: 0 0 28px; }
    .cta { display: inline-block; background: #0A8481; color: #fff; padding: 13px 26px; border-radius: 8px; font-size: 15px; font-weight: 600; }
    .cta:hover { background: #0A8481; }
    .cta2 { display: inline-block; margin-left: 10px; padding: 12px 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.18); color: #ecebe7; font-size: 15px; font-weight: 600; }
    .cta2:hover { border-color: rgba(85,202,195,0.6); }
    @media (max-width: 520px) { .cta2 { margin: 10px 0 0; } }
    .shots { display: grid; gap: 40px 32px; padding: 24px 16px 8px; align-items: start; }
    .hero .shot { margin-top: 32px; }
    .with-shot { display: grid; gap: 32px 56px; align-items: center; }
    @media (min-width: 860px) { .with-shot { grid-template-columns: 300px minmax(0, 1fr); } .with-shot .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .shots { grid-template-columns: repeat(2, minmax(0, 1fr)); } .shots > :first-child:nth-last-child(odd) { grid-column: 1 / -1; } }
    .shot img { width: 100%; border-radius: 8px; border: 1px solid rgba(255,255,255,0.12); background: #111216; }
    .shot.phone { max-width: 300px; }
    .shot figcaption { font-size: 14px; color: rgba(255,255,255,0.6); margin-top: 10px; }
    .section { padding: 48px 0; border-top: 1px solid rgba(255,255,255,0.06); }
    h2 { font-size: clamp(1.35rem, 3vw, 1.8rem); font-weight: 700; letter-spacing: -0.02em; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
    .card { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; padding: 18px; }
    .card h3 { font-size: 15px; font-weight: 600; margin-bottom: 6px; }
    .card p { font-size: 14px; color: rgba(255,255,255,0.55); line-height: 1.55; }
    .faq { border: 1px solid rgba(255,255,255,0.07); border-radius: 12px; }
    .faq div { padding: 20px 22px; border-bottom: 1px solid rgba(255,255,255,0.06); }
    .faq div:last-child { border-bottom: none; }
    .faq h3 { font-size: 15px; font-weight: 600; margin-bottom: 6px; }
    .faq p { font-size: 14px; color: rgba(255,255,255,0.58); line-height: 1.65; }
    .more { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; }
    .more a { display: block; border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; overflow: hidden; background: rgba(255,255,255,0.03); }
    .more a:hover { border-color: rgba(85,202,195,0.5); }
    .more img { aspect-ratio: 16 / 9; object-fit: cover; object-position: top; width: 100%; }
    .more span { display: block; padding: 10px 12px; font-size: 14px; font-weight: 600; }
    .end { text-align: center; padding: 56px 0 72px; border-top: 1px solid rgba(255,255,255,0.06); }
    .end p { color: rgba(255,255,255,0.55); margin-bottom: 22px; }
    footer { border-top: 1px solid rgba(255,255,255,0.06); padding: 24px 0; text-align: center; font-size: 12px; color: rgba(255,255,255,0.35); }
    footer nav { display: flex; flex-wrap: wrap; gap: 8px 18px; justify-content: center; margin-bottom: 10px; }
    footer a:hover { color: rgba(255,255,255,0.7); }`

function render(L: Lang, base: string) {
  const p = L.pages[base]
  const url = `${SITE}${pathOf(L, base)}`
  const hero = jpgUrl(p.images[0])
  const heroDims = dims(p.images[0])
  const others = PAGES.filter((o) => o.slug !== base)
  const home = L.prefix ? `${L.prefix}/` : '/'
  const u = L.ui
  const second = base === 'ifc-viewer-examples' ? SAMPLE_FILES[L.lang] ?? [home, EXAMPLE_COPY[L.lang].own] : null
  // One phone picture left over: it stands beside the benefits instead of alone in a row.
  const solo = p.images.length === 2 && isPhone(p.images[1])
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: p.title,
      description: p.description,
      url,
      inLanguage: L.lang,
      primaryImageOfPage: { '@id': `${hero}#image` },
      author: AUTHOR,
      publisher: { '@type': 'Organization', name: 'IFC Viewer Online', url: SITE },
    },
    ...p.images.map((stem, i) => ({
      '@context': 'https://schema.org',
      ...imageObject({ file: stem, width: dims(stem).width, height: dims(stem).height, alt: L.images[stem].alt, caption: L.images[stem].cap, lang: L.lang, map: !!dims(stem).map, model: dims(stem).model, primary: i === 0 }),
    })),
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ]
  return `<!doctype html>
<html lang="${L.lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.description)}" />
  <meta name="keywords" content="${esc(p.keywords)}" />
  <meta name="author" content="Joel Benítez" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${url}" />
${hreflangs(base, '  ', 'link')}

  <meta property="og:type" content="website" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.description)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${L.locale}" />
  <meta property="og:image" content="${hero}" />
  <meta property="og:image:width" content="${heroDims.width}" />
  <meta property="og:image:height" content="${heroDims.height}" />
  <meta property="og:image:alt" content="${esc(L.images[p.images[0]].alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.description)}" />
  <meta name="twitter:image" content="${hero}" />

  ${preloadHtml({ file: p.images[0], width: heroDims.width, sizes: sizesOf(p.images[0]) })}
  <link rel="stylesheet" href="/fonts.css" />
${ld.map((o) => `  <script type="application/ld+json">${jsonEsc(JSON.stringify(o))}</script>`).join('\n')}

  <style>
${STYLE}${second ? EXAMPLE_CSS : ''}
  </style>
</head>
<body>
  <header>
    <div class="container header-inner">
      <a href="${home}" class="logo">IFC Viewer Online</a>
      <a href="${p.cta.href}" class="nav-cta">${esc(u.liveDemo)} →</a>
    </div>
  </header>
  <main>
    <section class="hero">
      <div class="container">
        <p class="badge">${esc(p.badge)}</p>
        <h1>${esc(p.h1[0])} <br><span class="accent">${esc(p.h1[1])}</span></h1>
        <p class="lead">${esc(p.lead)}</p>
        <a href="${p.cta.href}" class="cta">${esc(p.cta.label)} →</a>${second ? `
        <a href="${second[0]}" class="cta2">${esc(second[1])} →</a>` : ''}
        ${BUILD_KIND[base] ? `<a href="/twin-builder/?kind=${BUILD_KIND[base]}" class="cta2">${esc(u.build)} →</a>` : ''}
        ${figure(L, p.images[0], 0)}
      </div>
    </section>
${solo ? '' : `    <section class="container shots" aria-label="${esc(u.screenshots)}">
        ${base === 'digital-twin-examples' ? launchClipFigure(LANDING_CLIP.twin, L.lang).trim() + '\n        ' : ''}${p.images.slice(1).map((s, i) => figure(L, s, i + 1)).join('\n        ')}
    </section>`}
    <section class="section">
      <div class="container${solo ? ' with-shot' : ''}">${solo ? `
        ${figure(L, p.images[1], 1)}
        <div>` : ''}
        <h2>${esc(u.get)}</h2>
        <div class="grid">
          ${p.points.map(([h, t]) => `<div class="card"><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('\n          ')}
        </div>${solo ? '\n        </div>' : ''}
      </div>
    </section>
    <section class="section">
      <div class="container">
        <h2>${esc(u.questions)}</h2>
        <div class="faq">
          ${p.faq.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('\n          ')}
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <h2>${esc(u.more)}</h2>
        <div class="more">
          ${others.map((o) => `<a href="${pathOf(L, o.slug)}">${pic(o.images[0], L.images[o.images[0]].alt, SIZES_THUMB)}<span>${esc(cap1(L.pages[o.slug].h1[0]))}</span></a>`).join('\n          ')}
        </div>
      </div>
    </section>
    <section class="end">
      <div class="container">
        <h2>${esc(u.wantTitle)}</h2>
        <p>${esc(u.wantText)}</p>
        <a href="${CONTACT}" class="cta">${esc(u.contact)} →</a>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <nav>
        <a href="${home}">IFC Viewer Online</a>
        ${PAGES.map((o) => `<a href="${pathOf(L, o.slug)}">${esc(cap1(L.pages[o.slug].h1[0]))}</a>`).join('\n        ')}
        <a href="/msp-global/">${esc(u.allDemos)}</a>
        <a href="/twin-builder/">${esc(u.build)}</a>
        <a href="${u.validatorPath}">${esc(u.validator)}</a>
      </nav>
      <nav>${LANGS.map((o) => `<a href="${pathOf(o, base)}" hreflang="${o.lang}" lang="${o.lang}">${o.lang.toUpperCase()}</a>`).join(' ')}</nav>
      <p>${esc(u.rights)}</p>
    </div>
  </footer>
</body>
</html>
`
}

/** <url> blocks with hreflang and <image:image> entries, for public/sitemap.xml. */
export function sitemapBlock(lastmod: string | ((loc: string) => string)) {
  return LANGS.flatMap((L) => PAGES.map((b) => `  <url>
    <loc>${SITE}${pathOf(L, b.slug)}</loc>
    <lastmod>${typeof lastmod === 'string' ? lastmod : lastmod(`${SITE}${pathOf(L, b.slug)}`)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${L === EN ? '0.8' : '0.7'}</priority>
${hreflangs(b.slug, '    ', 'xhtml:link')}
${b.images.map((s) => sitemapImage(s)).join('\n')}
  </url>`)).join('\n')
}

/** Every page's public path, per language (for tests and links). */
export const PAGE_PATHS = LANGS.flatMap((L) => PAGES.map((b) => ({ lang: L.lang, base: b.slug, path: pathOf(L, b.slug), page: L.pages[b.slug] })))

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const s of Object.keys(IMAGES)) {
    const [jpg, ...webp] = filesOf(s, dims(s).width).map((rel: string) => path.join(ROOT, 'public', rel))
    for (const f of [jpg, ...webp]) if (!existsSync(f)) throw new Error(`missing ${f}`)
    // Credit, copyright and licence inside the file, as the ImageObject says.
    writeFileSync(jpg, withRights(readFileSync(jpg), rightsOf({ alt: IMAGES[s].alt, ...dims(s) })))
  }
  for (const L of LANGS) {
    for (const b of PAGES) {
      const dir = path.join(ROOT, 'public', pathOf(L, b.slug))
      mkdirSync(dir, { recursive: true })
      writeFileSync(path.join(dir, 'index.html'), render(L, b.slug))
    }
    console.log(`  ✓ ${L.lang}: ${PAGES.length} pages`)
  }
  // The pages and their images in the sitemap, between markers.
  const sm = path.join(ROOT, 'public/sitemap.xml')
  // A CRLF checkout would hide the markers' line ends from the patterns below.
  let xml = readFileSync(sm, 'utf-8').split('\r\n').join('\n')
  if (!xml.includes('xmlns:image=')) xml = xml.replace('xmlns:xhtml="http://www.w3.org/1999/xhtml"', 'xmlns:xhtml="http://www.w3.org/1999/xhtml"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"')
  // Only the examples pages changed on this date; the others keep the one they had.
  const EXAMPLES_DATE = '2026-12-24', today = new Date().toISOString().slice(0, 10), examples = new Set(LANGS.map((L) => `${SITE}${pathOf(L, 'ifc-viewer-examples')}`))
  const dated = (loc: string) => (examples.has(loc) ? EXAMPLES_DATE : xml.split(`<loc>${loc}</loc>`)[1]?.match(/<lastmod>([^<]+)/)?.[1] ?? today)
  const block = `  <!-- demo-landings:start (scripts/seo/build-demo-landings.ts) -->\n${sitemapBlock(dated)}\n  <!-- demo-landings:end -->\n`
  const re = /  <!-- demo-landings:start[\s\S]*?<!-- demo-landings:end -->\n/
  xml = re.test(xml) ? xml.replace(re, block) : xml.replace('</urlset>', `${block}\n</urlset>`)
  writeFileSync(sm, xml)
}
