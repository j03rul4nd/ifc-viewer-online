// ─── /videos/ ×10: every launch clip on one page ─────────────────────────────
// The home shows one film and a button to this page; the page shows every clip
// in public/media/launch/manifest.json (written by scripts/video). It is driven
// by the manifest: a clip id added there shows up here after
// `npm run seo:videos`, with the manifest's title and, until a line is written
// for it in LINES below, the default line and a link to the workspace page.
// Shared by the home (src/components/landing) and the generator
// (scripts/seo/generate-videos-page.ts).

import manifest from '../../../public/media/launch/manifest.json'
import { pricingPath, type PricingLang } from '../pricing/pricing-paths'
import { VALIDATOR_SLUG } from '../localized-landings'
import { filmLines } from './product-films'

export const VIDEO_LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'] as const
export type VideoLang = (typeof VIDEO_LANGS)[number]
export const asVideoLang = (l: string): VideoLang => ((VIDEO_LANGS as readonly string[]).includes(l) ? (l as VideoLang) : 'en')

/** Same slug in every language except Italian, where "video" is both singular and plural. */
export function videosPath(lang: string): string {
  const l = asVideoLang(lang)
  if (l === 'en') return '/videos/'
  return `/${l}/${l === 'it' ? 'video' : 'videos'}/`
}

/** The clip shown big: on the home and at the top of the page. */
export const FEATURED: string = ['ws-week', 'film-door', 'launch'].find((id) => (manifest as unknown as { videos: { id: string }[] }).videos.some((v) => v.id === id)) ?? 'launch'
/** Beside films and captures of the workspace: what plan those screens belong to. */
export const SOON: Record<VideoLang, string> = {
  en: 'The screens are from the workspace, part of the Project plan.', es: 'Las pantallas son del espacio de trabajo, que va con el plan Proyecto.', ca: 'Les pantalles són de l’espai de treball, que va amb el pla Projecte.', de: 'Die Bildschirme zeigen den Arbeitsbereich, der zum Projekt-Plan gehört.', fr: 'Les écrans sont ceux de l’espace de travail, inclus dans l’offre Projet.',
  it: 'Le schermate sono dello spazio di lavoro, che fa parte del piano Progetto.', pt: 'Os ecrãs são do espaço de trabalho, que faz parte do plano Projeto.', ja: '画面はプロジェクトプランに含まれるワークスペースのものです。', zh: '画面来自项目方案中的工作区。', th: 'หน้าจอในวิดีโอเป็นพื้นที่ทำงานซึ่งรวมอยู่ในแผนโครงการ',
}
/** Films of the workspace as it was: each one leaves the page when one that takes its place is in. Their files stay, for the articles that use them. */
export const REPLACED: Record<string, readonly string[]> = {
  launch: ['ws-week', 'film-door'], 'cde-client-updates': ['ws-client'], 'cde-supplier-reception': ['ws-supplier'], gate: ['ws-arrive'], roles: ['ws-who', 'ws-week'], 'ad-roles': ['ws-who', 'ws-week'],
  search: ['ws-find', 'ws-week'], 'ad-search': ['ws-find', 'ws-week'],
  ...Object.fromEntries(['cde-how-it-works', 'files', 'ad-files', 'workflow', 'tender', 'ad-tender', 'brand', 'ad-brand', 'persona-studio-owner'].map((id) => [id, ['ws-week']])),
}
/** Known clips first, in this order; any other manifest id follows in manifest order. */
export const ORDER = ['ws-week', 'film-door', 'ws-behind', 'ws-changed', 'ws-client', 'ws-who', 'ws-paper', 'ws-arrive', 'ws-supplier', 'ws-find', 'ws-choose', 'launch', 'launch-wow', 'film-shanghai', 'film-wukang', 'film-report', 'film-pro', 'film-project', 'film-tour', 'film-repair', 'film-compare', 'film-scan', 'film-trades', 'wow-federation', 'wow-city', 'wow-terrain', 'cde-how-it-works', 'cde-supplier-reception', 'cde-client-updates', 'gate', 'files', 'workflow', 'tender', 'brand', 'roles', 'search',
  'persona-bim-coordinator', 'persona-contractor', 'persona-mep-engineer', 'persona-studio-owner', 'persona-asset-owner',
  'ad-health', 'ad-clash', 'ad-bcf', 'ad-ids', 'ad-mep', 'ad-bridge', 'ad-files', 'ad-search', 'ad-roles', 'ad-tender', 'ad-brand']

interface Entry { id: string; title: string; lang: string; orientation: string; width: number; height: number; duration: number; bytes: number; src: string; poster: string; date?: string }
/** `generated` dates the entries without their own `date`; `updated` is the last change of the list. */
const M = manifest as unknown as { generated: string; updated?: string; videos: Entry[] }
export const MANIFEST_DATE = M.updated ?? M.generated

export interface Cut { src: string; poster: string; width: number; height: number; duration: number; bytes: number; lang: string; date: string }
export interface VideoClip { id: string; title: string; landscape: Cut; vertical: Cut | null }

const cut = (v: Entry): Cut => ({ src: v.src, poster: v.poster, width: v.width, height: v.height, duration: v.duration, bytes: v.bytes, lang: v.lang, date: v.date ?? M.generated })

/** Titles of clips recorded in English only, for the other pages. */
const TITLES: Partial<Record<VideoLang, Record<string, string>>> = {
  es: { 'launch-wow': 'De una carpeta de archivos a una escena 3D en vivo', 'wow-federation': 'Tres disciplinas y el escaneo de la parcela, juntos', 'wow-city': 'Un gemelo urbano en vivo con datos abiertos', 'wow-terrain': 'Tu edificio sobre el terreno real' },
  de: { 'launch-wow': 'Von einem Ordner voller Dateien zur 3D-Szene in Echtzeit', 'wow-federation': 'Drei Fachmodelle und der Geländescan, zusammen', 'wow-city': 'Ein Stadtzwilling in Echtzeit aus offenen Daten', 'wow-terrain': 'Ihr Gebäude auf echtem Gelände' },
  fr: { 'launch-wow': 'D’un dossier de fichiers à une scène 3D en direct', 'wow-federation': 'Trois disciplines et le scan du site, ensemble', 'wow-city': 'Un jumeau urbain en direct à partir de données ouvertes', 'wow-terrain': 'Votre bâtiment sur le terrain réel' },
  pt: { 'launch-wow': 'De uma pasta de ficheiros a uma cena 3D em direto', 'wow-federation': 'Três disciplinas e o levantamento do terreno, juntos', 'wow-city': 'Um gémeo urbano em direto com dados abertos', 'wow-terrain': 'O seu edifício no terreno real' },
  it: { 'launch-wow': 'Da una cartella di file a una scena 3D in tempo reale', 'wow-federation': 'Tre discipline e la scansione del sito, insieme', 'wow-city': 'Un gemello urbano in tempo reale da dati aperti', 'wow-terrain': 'Il tuo edificio sul terreno reale' },
  ca: { 'launch-wow': 'D’una carpeta de fitxers a una escena 3D en viu', 'wow-federation': 'Tres disciplines i l’escaneig del solar, junts', 'wow-city': 'Un bessó urbà en viu amb dades obertes', 'wow-terrain': 'El teu edifici sobre el terreny real' },
  zh: { 'launch-wow': '从一个文件夹到实时 3D 场景', 'wow-federation': '三个专业与场地扫描，合在一起', 'wow-city': '用开放数据构建的实时城市孪生', 'wow-terrain': '您的建筑，立于真实地形' },
  ja: { 'launch-wow': 'ファイルのフォルダーからライブ 3D シーンへ', 'wow-federation': '3 つの分野と敷地スキャンを 1 つに', 'wow-city': 'オープンデータで動く都市のデジタルツイン', 'wow-terrain': '実際の地形に建つあなたの建物' },
  th: { 'launch-wow': 'จากโฟลเดอร์ไฟล์สู่ฉาก 3 มิติแบบสด', 'wow-federation': 'สามสาขางานและงานสแกนพื้นที่ รวมกัน', 'wow-city': 'ฝาแฝดเมืองแบบสดจากข้อมูลเปิด', 'wow-terrain': 'อาคารของคุณบนภูมิประเทศจริง' },
}

/** The first of these that is recorded; the last one if none is. */
export const firstClip = (...ids: string[]): string => ids.find((id) => M.videos.some((v) => v.id === id)) ?? ids[ids.length - 1]
/** Its screens are of the version that is not public yet. */
export const isNewScreen = (id: string): boolean => id === 'film-door' || id === 'film-pro' || id === 'film-project' || id.startsWith('ws-')

/** One clip in the page's language when recorded, else English; null when it has no landscape cut. */
export function videoClip(id: string, lang: string): VideoClip | null {
  const l = asVideoLang(lang)
  const pick = (o: string, x: string) => M.videos.find((v) => v.id === id && v.lang === x && v.orientation === o)
  const h = pick('horizontal', l) ?? pick('horizontal', 'en')
  if (!h) return null
  const v = pick('vertical', h.lang) ?? pick('vertical', 'en')
  return { id, title: (h.lang !== l && TITLES[l]?.[id]) || h.title, landscape: cut(h), vertical: v ? cut(v) : null }
}

/** Every clip id in page order. */
export function clipIds(): string[] {
  const every = new Set(M.videos.map((v) => v.id)), seen = [...every].filter((id) => !REPLACED[id]?.some((x) => every.has(x)))
  return [...ORDER.filter((id) => seen.includes(id)), ...seen.filter((id) => !ORDER.includes(id))]
}

export const allClips = (lang: string): VideoClip[] => clipIds().map((id) => videoClip(id, lang)).filter((c): c is VideoClip => c !== null)

/** Where each clip's "read more" goes, by language. Unknown ids go to the workspace page. */
const LANDING: Record<string, Record<VideoLang, string>> = {
  cde: { en: '/lightweight-cde-bim-studio/', es: '/es/cde-ligero-estudio-bim/', de: '/de/schlanke-cde-bim-buero/', fr: '/fr/cde-leger-bureau-bim/', pt: '/pt/cde-leve-gabinete-bim/', it: '/it/cde-leggero-studio-bim/', ca: '/ca/cde-lleuger-estudi-bim/', zh: '/zh/lightweight-cde-bim-studio/', ja: '/ja/lightweight-cde-bim-studio/', th: '/th/lightweight-cde-bim-studio/' },
  workflows: { en: '/bim-client-workflows-templates/', es: '/es/flujos-plantillas-cliente-bim/', de: '/de/bim-workflows-kundenvorlagen/', fr: '/fr/workflows-modeles-client-bim/', pt: '/pt/fluxos-modelos-cliente-bim/', it: '/it/flussi-modelli-cliente-bim/', ca: '/ca/fluxos-plantilles-client-bim/', zh: '/zh/bim-client-workflows-templates/', ja: '/ja/bim-client-workflows-templates/', th: '/th/bim-client-workflows-templates/' },
  tender: { en: '/tender-requirements-register/', es: '/es/registro-requisitos-licitacion/', de: '/de/anforderungsregister-ausschreibung/', fr: '/fr/registre-exigences-appel-offres/', pt: '/pt/registo-requisitos-concurso/', it: '/it/registro-requisiti-gara/', ca: '/ca/registre-requisits-licitacio/', zh: '/zh/tender-requirements-register/', ja: '/ja/tender-requirements-register/', th: '/th/tender-requirements-register/' },
}
export const LANDING_PATHS = LANDING

const L10N = (en: string, o: Partial<Record<VideoLang, string>>): Record<VideoLang, string> =>
  Object.fromEntries(VIDEO_LANGS.map((l) => [l, o[l] ?? en])) as Record<VideoLang, string>
/** Pages the persona stories live on (manifest `page`), per language. */
const PERSONA_PAGE: Record<string, Record<VideoLang, string>> = {
  'persona-bim-coordinator': L10N('/ifc-validator/', Object.fromEntries(Object.entries(VALIDATOR_SLUG).map(([l, s]) => [l, `/${l}/${s}/`]))),
  'persona-contractor': L10N('/for-contractors/', { es: '/es/para-constructoras/', de: '/de/fuer-bauunternehmen/', fr: '/fr/pour-entreprises-generales/', pt: '/pt/para-construtoras/', it: '/it/per-imprese-di-costruzione/', ca: '/ca/per-a-constructores/', zh: '/zh/for-contractors/', ja: '/ja/for-contractors/', th: '/th/for-contractors/' }),
  'persona-mep-engineer': L10N('/for-engineering/', { es: '/es/para-ingenierias/', de: '/de/fuer-ingenieurbueros/', fr: '/fr/pour-bureaux-etudes/', pt: '/pt/para-engenharias/', it: '/it/per-studi-di-ingegneria/', ca: '/ca/per-a-enginyeries/', zh: '/zh/for-engineering/', ja: '/ja/for-engineering/', th: '/th/for-engineering/' }),
  'persona-studio-owner': LANDING.cde,
  'persona-asset-owner': L10N('/digital-twin-examples/', { es: '/es/ejemplos-gemelo-digital/', de: '/de/digitaler-zwilling-beispiele/', fr: '/fr/exemples-jumeau-numerique/', pt: '/pt/exemplos-gemeo-digital/', it: '/it/esempi-gemello-digitale/', ca: '/ca/exemples-besso-digital/', zh: '/zh/digital-twin-examples/', ja: '/ja/digital-twin-examples/', th: '/th/digital-twin-examples/' }),
}

const help = (topic: string, l: VideoLang) => `${l === 'en' ? '' : `/${l}`}/help/${topic}/`

export function clipHref(id: string, lang: string): string {
  const l = asVideoLang(lang)
  if (PERSONA_PAGE[id]) return PERSONA_PAGE[id][l]
  if (id === 'launch-wow' || id === 'wow-federation') return PERSONA_PAGE['persona-asset-owner'][l]
  if (id === 'film-shanghai' || id === 'wow-city' || id === 'wow-terrain') return `${l === 'en' ? '' : `/${l}`}/blog/${l === 'es' ? 'ver-ifc-mapa-3d-online' : 'view-ifc-on-3d-map-online'}/`
  if (id === 'ifc-clear-height-under-duct') return `${l === 'en' ? '' : `/${l}`}/blog/check-clearances-ifc-model/`
  if (id === 'ifc-bcf-issue-back-to-view') return `${l === 'en' ? '' : `/${l}`}/blog/shared-bcf-issues-small-teams/`
  if (id === 'ifc-steel-profile-row-to-pieces') return `${l === 'en' ? '' : `/${l}`}/blog/steel-tonnage-from-ifc-model/`
  if (id === 'film-wukang') return `${l === 'en' ? '' : `/${l}`}/blog/ifc-quantity-takeoff-online/`
  if (id === 'film-door' || id.startsWith('ws-')) return pricingPath(l as PricingLang)
  if (id === 'film-pro') return `${pricingPath(l as PricingLang)}pro/`
  if (id === 'film-report') return `${pricingPath(l as PricingLang)}report/`
  if (id === 'film-project') return `${pricingPath(l as PricingLang)}project/`
  if (id === 'film-tour') return PERSONA_PAGE['persona-bim-coordinator'][l]
  if (id === 'film-repair') return PERSONA_PAGE['persona-bim-coordinator'][l]
  if (id === 'film-compare') return PERSONA_PAGE['persona-contractor'][l]
  if (id === 'film-scan') return PERSONA_PAGE['persona-asset-owner'][l]
  if (id === 'film-trades') return PERSONA_PAGE['persona-mep-engineer'][l]
  const base = id.startsWith('ad-') ? id.slice(3) : id
  switch (base) {
    case 'health': case 'clash': case 'bcf': case 'ids': case 'mep': case 'bridge': return PERSONA_PAGE['persona-bim-coordinator'][l]
    case 'files': return LANDING.cde[l]
    case 'workflow': return LANDING.workflows[l]
    case 'tender': return LANDING.tender[l]
    case 'gate': return help('delivery', l)
    case 'brand': return help('brand', l)
    case 'roles': return help('team', l)
    case 'search': return help('search', l)
    default: return LANDING.cde[l]
  }
}

export interface VideosCopy {
  title: string
  desc: string
  nav: string
  kicker: string
  h1: string
  lead: string
  allH: string
  allSub: string
  /** Link under each clip to its landing or guide. */
  more: string
  /** Link to the upright file. `{shape}` = 9:16 or 4:5, `{mb}` = size in MB. */
  vertical: string
  /** Length after each title. `{s}` = seconds. */
  secs: string
  bottomH: string
  bottomP: string
  cta: string
  home: string
  /** Button under the film on the home. */
  seeAll: string
  /** One line per clip id. A clip without one gets `fallback`. */
  lines: Record<string, string>
  fallback: string
}

export const VIDEOS_COPY: Record<VideoLang, VideosCopy> = {
  en: {
    title: 'Workspace videos: CDE, quality gate, tender register',
    desc: 'Short clips of the IFC Viewer Online workspace: files, the quality gate, client workflows, the tender register, your brand, team roles and search.',
    nav: 'Workspace videos',
    kicker: 'Videos',
    h1: 'The workspace, clip by clip',
    lead: 'Short films show the viewer on real public files; the rest show the workspace on sample data. Each lasts under half a minute, except the first two.',
    allH: 'Every clip',
    allSub: 'Each one has a vertical cut for social media.',
    more: 'Read more',
    vertical: 'Vertical cut, {shape} ({mb} MB)',
    secs: '{s} s',
    bottomH: 'The viewer stays free',
    bottomP: 'Open an IFC file in the browser, with no account. The workspace is part of the Project plan, which we set up with you.',
    cta: 'Open the viewer',
    home: 'Home',
    seeAll: 'See all the videos',
    lines: {
      ...filmLines('en'),
      launch: 'The whole workspace in about eighty seconds: files, the gate, client workflows, the tender register, search, brand and roles.',
      gate: 'Each new version is checked and scored, and below your minimum it waits for a reviewer.',
      files: 'Drop a ZIP and it unpacks into folders; pin, assign with a note and preview without downloading.',
      workflow: 'The client’s IDS or Excel list becomes requirements, a gate and a checklist you reuse.',
      tender: 'Each tender clause with its source and status, the evidence from the model and a compliance matrix.',
      brand: 'Your logo and colour on reports, the compliance matrix, BCF files and the client page.',
      roles: 'Start a role from a template and read what each person can and cannot do.',
      search: 'Ctrl+K from any screen finds files, people, sections and tools.',
      'persona-bim-coordinator': 'A BIM coordinator checks every delivery against the client’s rules before it reaches the client.',
      'persona-contractor': 'A contractor tracks what each trade has delivered and what still blocks the next stage.',
      'persona-mep-engineer': 'An MEP engineer finds clashes and missing data in the services model before handing it over.',
      'persona-studio-owner': 'A small BIM studio runs files, reviews and client sign-off from one workspace.',
      'persona-asset-owner': 'An asset owner keeps the as-built model and its data together for operation.',
      'ad-health': 'One score for the model’s health, and the rules behind it.',
      'ad-clash': 'Clashes between disciplines, grouped and ready to assign.',
      'ad-bcf': 'Issues out as BCF, with the view that shows each one.',
      'ad-ids': 'Check the model against the client’s IDS in the browser.',
      'ad-mep': 'Services models checked for missing systems and types.',
      'ad-bridge': 'Infrastructure models in IFC 4.3, checked like buildings.',
      'ad-files': 'Drop a ZIP and get folders, previews and assignments.',
      'ad-search': 'Ctrl+K finds files, people and tools from any page.',
      'ad-roles': 'Roles from templates, in plain words.',
      'ad-tender': 'Every tender requirement with its source and evidence.',
      'ad-brand': 'Your logo and colours on every report.',
      'launch-wow': 'IFC models, scans, map layers and live data in one browser scene.',
      'wow-federation': 'Architecture, MEP and structure with a LiDAR scan, measured in one view.',
      'wow-city': 'Eight IFC models on real Barcelona, with bikes and chargers from open data.',
      'wow-terrain': 'A building on the real terrain of Vielha, with map and relief around it.',
      'cde-how-it-works': 'From the uploaded ZIP to the client page: files, checks and tasks in one place.',
      'cde-supplier-reception': 'Suppliers check their model through a link; you receive what complies.',
      'ifc-clear-height-under-duct': 'Click the floor to read the free height under a duct, here 2.65 m.',
      'ifc-bcf-issue-back-to-view': 'Open a BCF issue and return to its view and its measurement.',
      'ifc-steel-profile-row-to-pieces': 'Click a row of the steel table and only its pieces stay in 3D.',
      'cde-client-updates': 'The weekly update is drafted from real project data and you approve it.',
    },
    fallback: 'A short clip of the workspace on sample data.',
  },
  es: {
    title: 'Vídeos del espacio de trabajo: CDE, control y licitación',
    desc: 'Vídeos cortos del espacio de trabajo de IFC Viewer Online: archivos, control de calidad, flujos por cliente, registro de licitación, tu marca, roles y búsqueda.',
    nav: 'Vídeos del espacio de trabajo',
    kicker: 'Vídeos',
    h1: 'El espacio de trabajo, vídeo a vídeo',
    lead: 'Hay vídeos cortos del visor con archivos públicos reales; el resto enseña el espacio de trabajo con datos de ejemplo. Duran menos de medio minuto, salvo los dos primeros.',
    allH: 'Todos los vídeos',
    allSub: 'Cada uno tiene una versión vertical para redes sociales.',
    more: 'Más información',
    vertical: 'Versión vertical, {shape} ({mb} MB)',
    secs: '{s} s',
    bottomH: 'El visor sigue gratis',
    bottomP: 'Abre un IFC en el navegador, sin cuenta. El espacio de trabajo va con el plan Proyecto, que ponemos en marcha contigo.',
    cta: 'Abrir el visor',
    home: 'Inicio',
    seeAll: 'Ver todos los vídeos',
    lines: {
      ...filmLines('es'),
      launch: 'Todo el espacio de trabajo en unos ochenta segundos: archivos, control, flujos por cliente, licitación, búsqueda, marca y roles.',
      gate: 'Cada versión nueva se comprueba y puntúa, y si no llega a tu mínimo espera a un revisor.',
      files: 'Suelta un ZIP y se descomprime en carpetas; fija, asigna con una nota y previsualiza sin descargar.',
      workflow: 'El IDS o el Excel del cliente se convierte en requisitos, un control y una lista que reutilizas.',
      tender: 'Cada cláusula del pliego con su origen y estado, la evidencia del modelo y una matriz de cumplimiento.',
      brand: 'Tu logo y tu color en los informes, la matriz, los BCF y la página del cliente.',
      roles: 'Crea un rol desde una plantilla y lee qué puede y qué no puede hacer cada persona.',
      search: 'Ctrl+K desde cualquier pantalla encuentra archivos, personas, secciones y herramientas.',
      'persona-bim-coordinator': 'Una coordinadora BIM revisa cada entrega con las reglas del cliente antes de que le llegue.',
      'persona-contractor': 'Una constructora sigue lo que ha entregado cada gremio y lo que aún frena la siguiente fase.',
      'persona-mep-engineer': 'Un ingeniero MEP encuentra conflictos y datos que faltan en el modelo de instalaciones antes de entregarlo.',
      'persona-studio-owner': 'Un estudio BIM pequeño lleva archivos, revisiones y aprobación del cliente en un solo espacio.',
      'persona-asset-owner': 'Una propiedad mantiene juntos el modelo as-built y sus datos para la explotación.',
      'ad-health': 'Una nota para la salud del modelo y las reglas que hay detrás.',
      'ad-clash': 'Conflictos entre disciplinas, agrupados y listos para asignar.',
      'ad-bcf': 'Incidencias en BCF, cada una con la vista que la muestra.',
      'ad-ids': 'Comprueba el modelo con el IDS del cliente en el navegador.',
      'ad-mep': 'Modelos de instalaciones revisados: sistemas y tipos que faltan.',
      'ad-bridge': 'Modelos de infraestructura en IFC 4.3, revisados como los de edificación.',
      'ad-files': 'Suelta un ZIP y obtén carpetas, vistas previas y asignaciones.',
      'ad-search': 'Ctrl+K encuentra archivos, personas y herramientas desde cualquier página.',
      'ad-roles': 'Roles a partir de plantillas, explicados en palabras claras.',
      'ad-tender': 'Cada requisito de la licitación con su origen y su evidencia.',
      'ad-brand': 'Tu logo y tus colores en cada informe.',
      'launch-wow': 'Modelos IFC, escaneos, capas de mapa y datos en vivo en una escena del navegador.',
      'wow-federation': 'Arquitectura, MEP y estructura con un escaneo LiDAR, medidos en una sola vista.',
      'wow-city': 'Ocho modelos IFC sobre la Barcelona real, con bicis y cargadores de datos abiertos.',
      'wow-terrain': 'Un edificio sobre el terreno real de Vielha, con mapa y relieve alrededor.',
      'cde-how-it-works': 'Del ZIP subido a la página del cliente: archivos, controles y tareas en un sitio.',
      'cde-supplier-reception': 'Los proveedores comprueban su modelo por un enlace; tú recibes lo que cumple.',
      'ifc-clear-height-under-duct': 'Haz clic en el suelo y lee la altura libre bajo un conducto: aquí, 2,65 m.',
      'ifc-bcf-issue-back-to-view': 'Abre una incidencia BCF y vuelve a su vista y a su medida.',
      'ifc-steel-profile-row-to-pieces': 'Haz clic en una fila de la tabla de acero y solo quedan sus piezas en 3D.',
      'cde-client-updates': 'La novedad semanal se redacta con datos reales del proyecto y tú la apruebas.',
    },
    fallback: 'Un vídeo corto del espacio de trabajo con datos de ejemplo.',
  },
  de: {
    title: 'Videos zum Arbeitsbereich: CDE, Quality Gate, Ausschreibung',
    desc: 'Kurze Clips aus dem Arbeitsbereich von IFC Viewer Online: Dateien, Quality Gate, Kunden-Workflows, Ausschreibungsregister, Ihre Marke, Rollen und Suche.',
    nav: 'Videos zum Arbeitsbereich',
    kicker: 'Videos',
    h1: 'Der Arbeitsbereich, Clip für Clip',
    lead: 'Kurze Filme zeigen den Viewer mit echten öffentlichen Dateien, die übrigen den Arbeitsbereich mit Beispieldaten. Jeder dauert weniger als eine halbe Minute, außer den ersten beiden.',
    allH: 'Alle Clips',
    allSub: 'Jeder hat eine Hochformat-Fassung für soziale Medien.',
    more: 'Mehr dazu',
    vertical: 'Hochformat, {shape} ({mb} MB)',
    secs: '{s} s',
    bottomH: 'Der Viewer bleibt kostenlos',
    bottomP: 'IFC-Dateien im Browser öffnen, ohne Konto. Der Arbeitsbereich gehört zum Projekt-Plan, den wir mit Ihnen einrichten.',
    cta: 'Viewer öffnen',
    home: 'Start',
    seeAll: 'Alle Videos ansehen',
    lines: {
      ...filmLines('de'),
      launch: 'Der ganze Arbeitsbereich in rund achtzig Sekunden: Dateien, Gate, Kunden-Workflows, Ausschreibung, Suche, Marke und Rollen.',
      gate: 'Jede neue Version wird geprüft und bewertet und wartet unter Ihrem Minimum auf eine Freigabe.',
      files: 'ZIP ablegen, es entpackt sich in Ordner; anheften, mit Notiz zuweisen und ohne Download ansehen.',
      workflow: 'Die IDS oder Excel-Liste des Kunden wird zu Anforderungen, Gate und Checkliste zum Wiederverwenden.',
      tender: 'Jede Klausel mit Quelle und Status, der Nachweis aus dem Modell und eine Compliance-Matrix.',
      brand: 'Ihr Logo und Ihre Farbe auf Berichten, Matrix, BCF-Dateien und der Kundenseite.',
      roles: 'Eine Rolle aus einer Vorlage anlegen und lesen, was jede Person darf und was nicht.',
      search: 'Strg+K findet auf jedem Bildschirm Dateien, Personen, Bereiche und Werkzeuge.',
      'persona-bim-coordinator': 'Eine BIM-Koordinatorin prüft jede Lieferung gegen die Regeln des Kunden, bevor sie beim Kunden ankommt.',
      'persona-contractor': 'Ein Bauunternehmen verfolgt, was jedes Gewerk geliefert hat und was die nächste Phase noch blockiert.',
      'persona-mep-engineer': 'Ein TGA-Ingenieur findet Kollisionen und fehlende Daten im TGA-Modell, bevor er es übergibt.',
      'persona-studio-owner': 'Ein kleines BIM-Büro führt Dateien, Prüfungen und Kundenfreigaben in einem Arbeitsbereich.',
      'persona-asset-owner': 'Ein Eigentümer hält das As-built-Modell und seine Daten für den Betrieb zusammen.',
      'ad-health': 'Eine Note für den Zustand des Modells und die Regeln dahinter.',
      'ad-clash': 'Kollisionen zwischen Disziplinen, gruppiert und bereit zum Zuweisen.',
      'ad-bcf': 'Probleme als BCF, jedes mit der Ansicht, die es zeigt.',
      'ad-ids': 'Prüfen Sie das Modell im Browser gegen die IDS des Kunden.',
      'ad-mep': 'TGA-Modelle geprüft: fehlende Systeme und Typen.',
      'ad-bridge': 'Infrastrukturmodelle in IFC 4.3, geprüft wie Gebäude.',
      'ad-files': 'ZIP ablegen und Ordner, Vorschauen und Zuweisungen erhalten.',
      'ad-search': 'Strg+K findet Dateien, Personen und Werkzeuge von jeder Seite aus.',
      'ad-roles': 'Rollen aus Vorlagen, in klaren Worten.',
      'ad-tender': 'Jede Anforderung der Ausschreibung mit Quelle und Nachweis.',
      'ad-brand': 'Ihr Logo und Ihre Farben auf jedem Bericht.',
      'launch-wow': 'IFC-Modelle, Scans, Kartenebenen und Live-Daten in einer Szene im Browser.',
      'wow-federation': 'Architektur, TGA und Tragwerk mit einem LiDAR-Scan, in einer Ansicht gemessen.',
      'wow-city': 'Acht IFC-Modelle im realen Barcelona, mit Rädern und Ladepunkten aus offenen Daten.',
      'wow-terrain': 'Ein Gebäude auf dem echten Gelände von Vielha, mit Karte und Relief ringsum.',
      'cde-how-it-works': 'Vom hochgeladenen ZIP zur Kundenseite: Dateien, Prüfungen und Aufgaben an einem Ort.',
      'cde-supplier-reception': 'Zulieferer prüfen ihr Modell über einen Link; Sie erhalten, was die Vorgaben erfüllt.',
      'ifc-clear-height-under-duct': 'Klick auf den Boden zeigt die lichte Höhe unter einem Kanal, hier 2,65 m.',
      'ifc-bcf-issue-back-to-view': 'BCF-Thema öffnen und zu seiner Ansicht und seinem Maß zurückkehren.',
      'ifc-steel-profile-row-to-pieces': 'Zeile der Stahltabelle anklicken, und nur ihre Teile bleiben in 3D.',
      'cde-client-updates': 'Das wöchentliche Update entsteht aus echten Projektdaten und Sie geben es frei.',
    },
    fallback: 'Ein kurzer Clip aus dem Arbeitsbereich mit Beispieldaten.',
  },
  fr: {
    title: 'Vidéos de l’espace de travail : CDE, contrôle et offres',
    desc: 'Courtes vidéos de l’espace de travail IFC Viewer Online : fichiers, contrôle qualité, workflows client, appels d’offres, marque, rôles et recherche.',
    nav: 'Vidéos de l’espace de travail',
    kicker: 'Vidéos',
    h1: 'L’espace de travail, vidéo par vidéo',
    lead: 'De courts films montrent la visionneuse sur de vrais fichiers publics ; les autres montrent l’espace de travail sur des données d’exemple. Chacun dure moins d’une demi-minute, sauf les deux premiers.',
    allH: 'Toutes les vidéos',
    allSub: 'Chacune a une version verticale pour les réseaux sociaux.',
    more: 'En savoir plus',
    vertical: 'Version verticale, {shape} ({mb} Mo)',
    secs: '{s} s',
    bottomH: 'La visionneuse reste gratuite',
    bottomP: 'Ouvrez un IFC dans le navigateur, sans compte. L’espace de travail fait partie de l’offre Projet, que nous mettons en place avec vous.',
    cta: 'Ouvrir la visionneuse',
    home: 'Accueil',
    seeAll: 'Voir toutes les vidéos',
    lines: {
      ...filmLines('fr'),
      launch: 'Tout l’espace de travail en quatre-vingts secondes environ : fichiers, contrôle, workflows client, appel d’offres, recherche, marque et rôles.',
      gate: 'Chaque nouvelle version est vérifiée et notée, et sous votre minimum elle attend un valideur.',
      files: 'Déposez un ZIP, il se décompresse en dossiers ; épinglez, assignez avec une note et prévisualisez sans télécharger.',
      workflow: 'L’IDS ou la liste Excel du client devient exigences, contrôle et liste de vérification réutilisables.',
      tender: 'Chaque clause avec sa source et son statut, la preuve issue du modèle et une matrice de conformité.',
      brand: 'Votre logo et votre couleur sur les rapports, la matrice, les fichiers BCF et la page client.',
      roles: 'Créez un rôle depuis un modèle et lisez ce que chaque personne peut faire ou non.',
      search: 'Ctrl+K depuis n’importe quel écran trouve fichiers, personnes, sections et outils.',
      'persona-bim-coordinator': 'Une coordinatrice BIM vérifie chaque livraison selon les règles du client avant qu’elle ne lui parvienne.',
      'persona-contractor': 'Une entreprise générale suit ce que chaque corps d’état a livré et ce qui bloque encore la phase suivante.',
      'persona-mep-engineer': 'Un ingénieur CVC trouve les conflits et les données manquantes dans la maquette fluides avant de la remettre.',
      'persona-studio-owner': 'Un petit bureau BIM gère fichiers, revues et validation client dans un seul espace.',
      'persona-asset-owner': 'Un propriétaire garde ensemble la maquette as-built et ses données pour l’exploitation.',
      'ad-health': 'Une note pour la santé de la maquette, et les règles derrière.',
      'ad-clash': 'Conflits entre disciplines, regroupés et prêts à être assignés.',
      'ad-bcf': 'Problèmes en BCF, chacun avec la vue qui le montre.',
      'ad-ids': 'Vérifiez la maquette selon l’IDS du client, dans le navigateur.',
      'ad-mep': 'Maquettes fluides vérifiées : systèmes et types manquants.',
      'ad-bridge': 'Maquettes d’infrastructure en IFC 4.3, vérifiées comme les bâtiments.',
      'ad-files': 'Déposez un ZIP et obtenez dossiers, aperçus et attributions.',
      'ad-search': 'Ctrl+K trouve fichiers, personnes et outils depuis n’importe quelle page.',
      'ad-roles': 'Des rôles à partir de modèles, en mots simples.',
      'ad-tender': 'Chaque exigence de l’appel d’offres avec sa source et sa preuve.',
      'ad-brand': 'Votre logo et vos couleurs sur chaque rapport.',
      'launch-wow': 'Maquettes IFC, scans, couches de carte et données en direct dans une scène du navigateur.',
      'wow-federation': 'Architecture, CVC et structure avec un scan LiDAR, mesurés dans une seule vue.',
      'wow-city': 'Huit maquettes IFC sur la vraie Barcelone, avec vélos et bornes en données ouvertes.',
      'wow-terrain': 'Un bâtiment sur le terrain réel de Vielha, avec la carte et le relief autour.',
      'cde-how-it-works': 'Du ZIP déposé à la page client : fichiers, contrôles et tâches au même endroit.',
      'cde-supplier-reception': 'Les fournisseurs contrôlent leur maquette par un lien ; vous recevez ce qui est conforme.',
      'ifc-clear-height-under-duct': 'Cliquez sur le sol pour lire la hauteur libre sous une gaine, ici 2,65 m.',
      'ifc-bcf-issue-back-to-view': 'Ouvrez un sujet BCF et retrouvez sa vue et sa mesure.',
      'ifc-steel-profile-row-to-pieces': 'Cliquez sur une ligne du tableau d’acier : seules ses pièces restent en 3D.',
      'cde-client-updates': 'Le point hebdomadaire est rédigé à partir des données réelles et vous le validez.',
    },
    fallback: 'Une courte vidéo de l’espace de travail sur des données d’exemple.',
  },
  pt: {
    title: 'Vídeos do espaço de trabalho: CDE, controlo e concursos',
    desc: 'Vídeos curtos do espaço de trabalho do IFC Viewer Online: ficheiros, controlo de qualidade, fluxos por cliente, concursos, a sua marca, funções e pesquisa.',
    nav: 'Vídeos do espaço de trabalho',
    kicker: 'Vídeos',
    h1: 'O espaço de trabalho, vídeo a vídeo',
    lead: 'Há filmes curtos do visualizador com ficheiros públicos reais; os outros mostram o espaço de trabalho com dados de exemplo. Duram menos de meio minuto, exceto os dois primeiros.',
    allH: 'Todos os vídeos',
    allSub: 'Cada um tem uma versão vertical para redes sociais.',
    more: 'Saber mais',
    vertical: 'Versão vertical, {shape} ({mb} MB)',
    secs: '{s} s',
    bottomH: 'O visualizador continua grátis',
    bottomP: 'Abra um IFC no navegador, sem conta. O espaço de trabalho faz parte do plano Projeto, que pomos a funcionar consigo.',
    cta: 'Abrir o visualizador',
    home: 'Início',
    seeAll: 'Ver todos os vídeos',
    lines: {
      ...filmLines('pt'),
      launch: 'Todo o espaço de trabalho em cerca de oitenta segundos: ficheiros, controlo, fluxos por cliente, concurso, pesquisa, marca e funções.',
      gate: 'Cada nova versão é verificada e pontuada e, abaixo do seu mínimo, espera por um revisor.',
      files: 'Largue um ZIP e ele descompacta-se em pastas; fixe, atribua com uma nota e pré-visualize sem descarregar.',
      workflow: 'O IDS ou o Excel do cliente torna-se requisitos, um controlo e uma checklist que reutiliza.',
      tender: 'Cada cláusula com origem e estado, a evidência do modelo e uma matriz de conformidade.',
      brand: 'O seu logótipo e a sua cor nos relatórios, na matriz, nos ficheiros BCF e na página do cliente.',
      roles: 'Crie uma função a partir de um modelo e leia o que cada pessoa pode e não pode fazer.',
      search: 'Ctrl+K em qualquer ecrã encontra ficheiros, pessoas, secções e ferramentas.',
      'persona-bim-coordinator': 'Uma coordenadora BIM verifica cada entrega com as regras do cliente antes de chegar ao cliente.',
      'persona-contractor': 'Uma construtora acompanha o que cada especialidade entregou e o que ainda trava a fase seguinte.',
      'persona-mep-engineer': 'Um engenheiro de instalações encontra conflitos e dados em falta no modelo antes de o entregar.',
      'persona-studio-owner': 'Um pequeno gabinete BIM gere ficheiros, revisões e aprovação do cliente num só espaço.',
      'persona-asset-owner': 'Um proprietário mantém juntos o modelo as-built e os seus dados para a operação.',
      'ad-health': 'Uma nota para a saúde do modelo e as regras por trás.',
      'ad-clash': 'Conflitos entre disciplinas, agrupados e prontos a atribuir.',
      'ad-bcf': 'Problemas em BCF, cada um com a vista que o mostra.',
      'ad-ids': 'Verifique o modelo com o IDS do cliente no navegador.',
      'ad-mep': 'Modelos de instalações verificados: sistemas e tipos em falta.',
      'ad-bridge': 'Modelos de infraestrutura em IFC 4.3, verificados como edifícios.',
      'ad-files': 'Largue um ZIP e obtenha pastas, pré-visualizações e atribuições.',
      'ad-search': 'Ctrl+K encontra ficheiros, pessoas e ferramentas em qualquer página.',
      'ad-roles': 'Funções a partir de modelos, em palavras simples.',
      'ad-tender': 'Cada requisito do concurso com a sua origem e evidência.',
      'ad-brand': 'O seu logótipo e cores em cada relatório.',
      'launch-wow': 'Modelos IFC, digitalizações, camadas de mapa e dados em direto numa cena do navegador.',
      'wow-federation': 'Arquitetura, MEP e estrutura com um levantamento LiDAR, medidos numa só vista.',
      'wow-city': 'Oito modelos IFC sobre a Barcelona real, com bicicletas e carregadores de dados abertos.',
      'wow-terrain': 'Um edifício sobre o terreno real de Vielha, com mapa e relevo à volta.',
      'cde-how-it-works': 'Do ZIP carregado à página do cliente: ficheiros, verificações e tarefas num só sítio.',
      'cde-supplier-reception': 'Os fornecedores verificam o modelo por um link; você recebe o que cumpre.',
      'ifc-clear-height-under-duct': 'Clique no piso e leia a altura livre sob uma conduta: aqui, 2,65 m.',
      'ifc-bcf-issue-back-to-view': 'Abra uma incidência BCF e volte à sua vista e à sua medida.',
      'ifc-steel-profile-row-to-pieces': 'Clique numa linha da tabela de aço e só as suas peças ficam em 3D.',
      'cde-client-updates': 'A atualização semanal é escrita com dados reais do projeto e você aprova-a.',
    },
    fallback: 'Um vídeo curto do espaço de trabalho com dados de exemplo.',
  },
  it: {
    title: 'Video dello spazio di lavoro: CDE, controllo qualità, gare',
    desc: 'Brevi video dello spazio di lavoro di IFC Viewer Online: file, controllo qualità, flussi per cliente, registro di gara, il tuo marchio, ruoli e ricerca.',
    nav: 'Video dello spazio di lavoro',
    kicker: 'Video',
    h1: 'Lo spazio di lavoro, video per video',
    lead: 'Brevi film mostrano il visualizzatore su file pubblici reali; gli altri mostrano lo spazio di lavoro su dati di esempio. Durano meno di mezzo minuto, tranne i primi due.',
    allH: 'Tutti i video',
    allSub: 'Ognuno ha una versione verticale per i social.',
    more: 'Scopri di più',
    vertical: 'Versione verticale, {shape} ({mb} MB)',
    secs: '{s} s',
    bottomH: 'Il visualizzatore resta gratuito',
    bottomP: 'Apri un IFC nel browser, senza account. Lo spazio di lavoro fa parte del piano Progetto, che avviamo con te.',
    cta: 'Apri il visualizzatore',
    home: 'Home',
    seeAll: 'Guarda tutti i video',
    lines: {
      ...filmLines('it'),
      launch: 'Tutto lo spazio di lavoro in circa ottanta secondi: file, controllo, flussi per cliente, gara, ricerca, marchio e ruoli.',
      gate: 'Ogni nuova versione viene controllata e valutata e, sotto il tuo minimo, aspetta un revisore.',
      files: 'Trascina uno ZIP e si estrae in cartelle; fissa, assegna con una nota e visualizza senza scaricare.',
      workflow: 'L’IDS o l’Excel del cliente diventa requisiti, un controllo e una checklist da riusare.',
      tender: 'Ogni clausola con fonte e stato, l’evidenza dal modello e una matrice di conformità.',
      brand: 'Il tuo logo e il tuo colore su report, matrice, file BCF e pagina del cliente.',
      roles: 'Crea un ruolo da un modello e leggi cosa può e non può fare ogni persona.',
      search: 'Ctrl+K da qualsiasi schermata trova file, persone, sezioni e strumenti.',
      'persona-bim-coordinator': 'Una coordinatrice BIM controlla ogni consegna con le regole del cliente prima che gli arrivi.',
      'persona-contractor': 'Un’impresa segue cosa ha consegnato ogni categoria e cosa blocca ancora la fase successiva.',
      'persona-mep-engineer': 'Un ingegnere impiantista trova interferenze e dati mancanti nel modello impianti prima di consegnarlo.',
      'persona-studio-owner': 'Un piccolo studio BIM gestisce file, revisioni e approvazione del cliente in un solo spazio.',
      'persona-asset-owner': 'Una proprietà tiene insieme il modello as-built e i suoi dati per la gestione.',
      'ad-health': 'Un voto per la salute del modello e le regole dietro.',
      'ad-clash': 'Interferenze tra discipline, raggruppate e pronte da assegnare.',
      'ad-bcf': 'Problemi in BCF, ognuno con la vista che lo mostra.',
      'ad-ids': 'Controlla il modello con l’IDS del cliente nel browser.',
      'ad-mep': 'Modelli impiantistici controllati: sistemi e tipi mancanti.',
      'ad-bridge': 'Modelli infrastrutturali in IFC 4.3, controllati come gli edifici.',
      'ad-files': 'Trascina uno ZIP e ottieni cartelle, anteprime e assegnazioni.',
      'ad-search': 'Ctrl+K trova file, persone e strumenti da qualsiasi pagina.',
      'ad-roles': 'Ruoli da modelli, in parole semplici.',
      'ad-tender': 'Ogni requisito della gara con la sua fonte e la sua prova.',
      'ad-brand': 'Il tuo logo e i tuoi colori su ogni report.',
      'launch-wow': 'Modelli IFC, scansioni, livelli di mappa e dati in tempo reale in una scena nel browser.',
      'wow-federation': 'Architettura, MEP e struttura con una scansione LiDAR, misurati in una sola vista.',
      'wow-city': 'Otto modelli IFC sulla vera Barcellona, con bici e colonnine da dati aperti.',
      'wow-terrain': 'Un edificio sul terreno reale di Vielha, con mappa e rilievo intorno.',
      'cde-how-it-works': 'Dallo ZIP caricato alla pagina del cliente: file, controlli e attività in un solo posto.',
      'cde-supplier-reception': 'I fornitori controllano il modello da un link; tu ricevi ciò che è conforme.',
      'ifc-clear-height-under-duct': 'Fai clic sul pavimento e leggi l’altezza libera sotto un condotto: qui 2,65 m.',
      'ifc-bcf-issue-back-to-view': 'Apri un’issue BCF e torna alla sua vista e alla sua misura.',
      'ifc-steel-profile-row-to-pieces': 'Fai clic su una riga della tabella dell’acciaio: in 3D restano solo i suoi pezzi.',
      'cde-client-updates': 'L’aggiornamento settimanale nasce dai dati reali del progetto e tu lo approvi.',
    },
    fallback: 'Un breve video dello spazio di lavoro su dati di esempio.',
  },
  ca: {
    title: 'Vídeos de l’espai de treball: CDE, control i licitació',
    desc: 'Vídeos curts de l’espai de treball d’IFC Viewer Online: fitxers, control de qualitat, fluxos per client, registre de licitació, la teva marca, rols i cerca.',
    nav: 'Vídeos de l’espai de treball',
    kicker: 'Vídeos',
    h1: 'L’espai de treball, vídeo a vídeo',
    lead: 'Hi ha vídeos curts del visor amb fitxers públics reals; la resta ensenya l’espai de treball amb dades d’exemple. Duren menys de mig minut, tret dels dos primers.',
    allH: 'Tots els vídeos',
    allSub: 'Cadascun té una versió vertical per a xarxes socials.',
    more: 'Més informació',
    vertical: 'Versió vertical, {shape} ({mb} MB)',
    secs: '{s} s',
    bottomH: 'El visor continua gratuït',
    bottomP: 'Obre un IFC al navegador, sense compte. L’espai de treball va amb el pla Projecte, que posem en marxa amb tu.',
    cta: 'Obrir el visor',
    home: 'Inici',
    seeAll: 'Veure tots els vídeos',
    lines: {
      ...filmLines('ca'),
      launch: 'Tot l’espai de treball en uns vuitanta segons: fitxers, control, fluxos per client, licitació, cerca, marca i rols.',
      gate: 'Cada versió nova es comprova i puntua, i si no arriba al teu mínim espera un revisor.',
      files: 'Deixa anar un ZIP i es descomprimeix en carpetes; fixa, assigna amb una nota i previsualitza sense baixar.',
      workflow: 'L’IDS o l’Excel del client es converteix en requisits, un control i una llista que reutilitzes.',
      tender: 'Cada clàusula del plec amb origen i estat, l’evidència del model i una matriu de compliment.',
      brand: 'El teu logo i el teu color als informes, la matriu, els BCF i la pàgina del client.',
      roles: 'Crea un rol des d’una plantilla i llegeix què pot i què no pot fer cada persona.',
      search: 'Ctrl+K des de qualsevol pantalla troba fitxers, persones, seccions i eines.',
      'persona-bim-coordinator': 'Una coordinadora BIM revisa cada lliurament amb les regles del client abans que li arribi.',
      'persona-contractor': 'Una constructora segueix què ha lliurat cada gremi i què encara frena la fase següent.',
      'persona-mep-engineer': 'Un enginyer d’instal·lacions troba conflictes i dades que falten al model abans de lliurar-lo.',
      'persona-studio-owner': 'Un estudi BIM petit porta fitxers, revisions i aprovació del client en un sol espai.',
      'persona-asset-owner': 'Una propietat manté junts el model as-built i les seves dades per a l’explotació.',
      'ad-health': 'Una nota per a la salut del model i les regles que hi ha darrere.',
      'ad-clash': 'Conflictes entre disciplines, agrupats i a punt per assignar.',
      'ad-bcf': 'Incidències en BCF, cadascuna amb la vista que la mostra.',
      'ad-ids': 'Comprova el model amb l’IDS del client al navegador.',
      'ad-mep': 'Models d’instal·lacions revisats: sistemes i tipus que falten.',
      'ad-bridge': 'Models d’infraestructura en IFC 4.3, revisats com els d’edificació.',
      'ad-files': 'Deixa anar un ZIP i obtén carpetes, previsualitzacions i assignacions.',
      'ad-search': 'Ctrl+K troba fitxers, persones i eines des de qualsevol pàgina.',
      'ad-roles': 'Rols a partir de plantilles, en paraules clares.',
      'ad-tender': 'Cada requisit de la licitació amb el seu origen i la seva evidència.',
      'ad-brand': 'El teu logo i els teus colors a cada informe.',
      'launch-wow': 'Models IFC, escanejos, capes de mapa i dades en viu en una escena del navegador.',
      'wow-federation': 'Arquitectura, MEP i estructura amb un escaneig LiDAR, mesurats en una sola vista.',
      'wow-city': 'Vuit models IFC sobre la Barcelona real, amb bicis i carregadors de dades obertes.',
      'wow-terrain': 'Un edifici sobre el terreny real de Vielha, amb mapa i relleu al voltant.',
      'cde-how-it-works': 'Del ZIP pujat a la pàgina del client: fitxers, controls i tasques en un sol lloc.',
      'cde-supplier-reception': 'Els proveïdors comproven el model amb un enllaç; tu reps el que compleix.',
      'ifc-clear-height-under-duct': 'Fes clic a terra i llegeix l’alçada lliure sota un conducte: aquí, 2,65 m.',
      'ifc-bcf-issue-back-to-view': 'Obre una incidència BCF i torna a la seva vista i a la seva mesura.',
      'ifc-steel-profile-row-to-pieces': 'Fes clic a una fila de la taula d’acer i només queden les seves peces en 3D.',
      'cde-client-updates': 'La novetat setmanal es redacta amb dades reals del projecte i tu l’aproves.',
    },
    fallback: 'Un vídeo curt de l’espai de treball amb dades d’exemple.',
  },
  zh: {
    title: 'IFC Viewer Online 工作区视频:CDE、质量关与招标登记',
    desc: 'IFC Viewer Online 工作区短视频:文件、质量关、按客户的工作流、招标登记表、你的品牌、团队角色和搜索。',
    nav: '工作区视频',
    kicker: '视频',
    h1: '逐段看工作区',
    lead: '几段短片用真实的公开文件展示查看器，其余用示例数据展示工作区。除前两段外，每段不到半分钟。',
    allH: '全部视频',
    allSub: '每段都有用于社交媒体的竖版。',
    more: '了解更多',
    vertical: '竖版 {shape}({mb} MB)',
    secs: '{s} 秒',
    bottomH: '查看器依旧免费',
    bottomP: '在浏览器中打开 IFC 文件,无需账户。工作区包含在项目方案中，由我们与您一起启用。',
    cta: '打开查看器',
    home: '首页',
    seeAll: '查看全部视频',
    lines: {
      ...filmLines('zh'),
      launch: '约八十秒看完整个工作区:文件、质量关、客户工作流、招标登记、搜索、品牌和角色。',
      gate: '每个新版本都会被检查并打分,低于你的最低分时等待审核人。',
      files: '拖入 ZIP 即解压为文件夹;可置顶、附备注分配,并在不下载的情况下预览。',
      workflow: '客户的 IDS 或 Excel 清单变成可复用的要求、质量关和检查清单。',
      tender: '每条招标条款附来源和状态、模型中的证据以及符合性矩阵。',
      brand: '你的标志和颜色出现在报告、矩阵、BCF 文件和客户页面上。',
      roles: '从模板创建角色,清楚看到每个人能做什么、不能做什么。',
      search: '在任何界面按 Ctrl+K 即可找到文件、成员、版块和工具。',
      'persona-bim-coordinator': 'BIM 协调员在交付给客户之前，按客户规则检查每次交付。',
      'persona-contractor': '总包方跟踪每个专业已交付的内容以及仍阻碍下一阶段的事项。',
      'persona-mep-engineer': '机电工程师在移交前找出机电模型中的碰撞和缺失数据。',
      'persona-studio-owner': '小型 BIM 工作室在一个工作区中管理文件、审核和客户确认。',
      'persona-asset-owner': '业主将竣工模型及其数据集中保存，用于运营。',
      'ad-health': '一个分数表示模型健康状况，并列出背后的规则。',
      'ad-clash': '专业之间的碰撞，已分组并可直接分配。',
      'ad-bcf': '以 BCF 导出问题，每个问题附带显示它的视图。',
      'ad-ids': '在浏览器中按客户的 IDS 检查模型。',
      'ad-mep': '检查机电模型中缺失的系统和类型。',
      'ad-bridge': 'IFC 4.3 基础设施模型，与建筑一样检查。',
      'ad-files': '拖入 ZIP，即得文件夹、预览和分配。',
      'ad-search': 'Ctrl+K 可从任意页面查找文件、人员和工具。',
      'ad-roles': '基于模板的角色，用简明语言说明。',
      'ad-tender': '每条招标要求及其来源和证据。',
      'ad-brand': '每份报告上都有您的标志和颜色。',
      'launch-wow': 'IFC 模型、扫描、地图图层和实时数据，同在浏览器的一个场景中。',
      'wow-federation': '建筑、机电、结构与 LiDAR 扫描在同一视图中测量。',
      'wow-city': '八个 IFC 模型放在真实的巴塞罗那，单车和充电桩来自开放数据。',
      'wow-terrain': '建筑立于 Vielha 的真实地形上，周围有地图和地貌。',
      'cde-how-it-works': '从上传 ZIP 到客户页面：文件、检查和任务集中在一处。',
      'cde-supplier-reception': '供应商通过链接自查模型，您只收到符合要求的文件。',
      'ifc-clear-height-under-duct': '点击地面，即可读出风管下方的净高，此处为 2.65 m。',
      'ifc-bcf-issue-back-to-view': '打开 BCF 问题，回到它的视图和尺寸。',
      'ifc-steel-profile-row-to-pieces': '点击钢材表中的一行，3D 中只保留对应构件。',
      'cde-client-updates': '每周更新根据真实项目数据起草，由您批准。',
    },
    fallback: '用示例数据展示工作区的短视频。',
  },
  ja: {
    title: 'ワークスペースの動画:CDE、品質ゲート、入札要件',
    desc: 'IFC Viewer Online ワークスペースの短い動画:ファイル、品質ゲート、顧客ごとのワークフロー、入札要件の登録簿、自社ブランド、権限、検索。',
    nav: 'ワークスペースの動画',
    kicker: '動画',
    h1: 'ワークスペースを1本ずつ',
    lead: '短い動画は実際の公開ファイルでビューアーを紹介し、ほかはサンプルデータでワークスペースを紹介します。最初の 2 本を除き、どれも 30 秒以内です。',
    allH: 'すべての動画',
    allSub: 'どの動画にも SNS 用の縦型版があります。',
    more: '詳しく見る',
    vertical: '縦型 {shape}({mb} MB)',
    secs: '{s} 秒',
    bottomH: 'ビューアーは無料のまま',
    bottomP: 'アカウントなしでブラウザーで IFC を開けます。ワークスペースはプロジェクトプランに含まれ、一緒に立ち上げます。',
    cta: 'ビューアーを開く',
    home: 'ホーム',
    seeAll: 'すべての動画を見る',
    lines: {
      ...filmLines('ja'),
      launch: '約80秒でワークスペース全体を紹介:ファイル、ゲート、顧客ワークフロー、入札、検索、ブランド、権限。',
      gate: '新しい版はすべてチェックされスコアが付き、基準を下回るとレビュー待ちになります。',
      files: 'ZIP をドロップするとフォルダーに展開。ピン留め、メモ付きの割り当て、ダウンロードなしのプレビュー。',
      workflow: '顧客の IDS や Excel が、再利用できる要件、ゲート、チェックリストになります。',
      tender: '入札の各条項を出典と状態つきで管理し、モデルの根拠と適合マトリクスを示します。',
      brand: 'ロゴと色がレポート、マトリクス、BCF、顧客ページに反映されます。',
      roles: 'テンプレートから権限を作り、各メンバーができること・できないことを確認できます。',
      search: 'どの画面でも Ctrl+K でファイル、メンバー、セクション、ツールを検索できます。',
      'persona-bim-coordinator': 'BIM コーディネーターが、クライアントに届く前にすべての納品物をクライアントのルールで確認します。',
      'persona-contractor': 'ゼネコンが各工種の納品状況と、次の段階を妨げている事項を追跡します。',
      'persona-mep-engineer': '設備エンジニアが、引き渡し前に設備モデルの干渉と不足データを見つけます。',
      'persona-studio-owner': '小さな BIM 事務所が、ファイル、レビュー、クライアント承認を一つのワークスペースで管理します。',
      'persona-asset-owner': 'オーナーが竣工モデルとそのデータを運用のためにまとめて管理します。',
      'ad-health': 'モデルの健全性を示すスコアと、その根拠となるルール。',
      'ad-clash': '分野間の干渉を、グループ化して割り当て可能に。',
      'ad-bcf': '課題を BCF で出力し、それぞれに該当するビューを付けます。',
      'ad-ids': 'ブラウザでクライアントの IDS に照らしてモデルを確認します。',
      'ad-mep': '設備モデルの不足しているシステムとタイプを確認します。',
      'ad-bridge': 'IFC 4.3 のインフラモデルを建物と同じように確認します。',
      'ad-files': 'ZIP をドロップすると、フォルダー、プレビュー、割り当てができます。',
      'ad-search': 'Ctrl+K でどのページからでもファイル、人、ツールを検索。',
      'ad-roles': 'テンプレートから作るロールを、わかりやすい言葉で。',
      'ad-tender': '入札の各要件を、その出典と根拠とともに。',
      'ad-brand': 'すべてのレポートにあなたのロゴと色を。',
      'launch-wow': 'IFC モデル、スキャン、地図レイヤー、ライブデータをブラウザの 1 つのシーンに。',
      'wow-federation': '意匠・設備・構造と LiDAR スキャンを 1 つのビューで計測。',
      'wow-city': '実際のバルセロナに 8 つの IFC モデル。自転車と充電器はオープンデータ。',
      'wow-terrain': 'Vielha の実際の地形に建つ建物。周囲に地図と起伏を表示。',
      'cde-how-it-works': 'ZIP のアップロードから顧客ページまで、ファイル、チェック、タスクを一か所に。',
      'cde-supplier-reception': '協力会社はリンクからモデルを確認。届くのは要件を満たすものだけ。',
      'ifc-clear-height-under-duct': '床をクリックすると、ダクト下の有効高さが分かります。ここでは 2.65 m です。',
      'ifc-bcf-issue-back-to-view': 'BCF の課題を開くと、そのときのビューと寸法に戻ります。',
      'ifc-steel-profile-row-to-pieces': '鉄骨の表の行をクリックすると、その部材だけが 3D に残ります。',
      'cde-client-updates': '週次の報告は実際のプロジェクトデータから下書きされ、承認するのはあなたです。',
    },
    fallback: 'サンプルデータで見るワークスペースの短い動画です。',
  },
  th: {
    title: 'วิดีโอพื้นที่ทำงาน: CDE ด่านคุณภาพ และงานประมูล',
    desc: 'วิดีโอสั้นของพื้นที่ทำงาน IFC Viewer Online: ไฟล์ ด่านคุณภาพ เวิร์กโฟลว์ตามลูกค้า ทะเบียนงานประมูล แบรนด์ของคุณ บทบาททีม และการค้นหา',
    nav: 'วิดีโอพื้นที่ทำงาน',
    kicker: 'วิดีโอ',
    h1: 'พื้นที่ทำงาน ทีละคลิป',
    lead: 'วิดีโอสั้นแสดงโปรแกรมดูด้วยไฟล์สาธารณะจริง ส่วนที่เหลือแสดงพื้นที่ทำงานด้วยข้อมูลตัวอย่าง แต่ละคลิปไม่ถึงครึ่งนาที ยกเว้นสองคลิปแรก',
    allH: 'ทุกคลิป',
    allSub: 'ทุกคลิปมีเวอร์ชันแนวตั้งสำหรับโซเชียลมีเดีย',
    more: 'อ่านเพิ่มเติม',
    vertical: 'แนวตั้ง {shape} ({mb} MB)',
    secs: '{s} วินาที',
    bottomH: 'ตัวดูยังฟรี',
    bottomP: 'เปิดไฟล์ IFC ในเบราว์เซอร์ ไม่ต้องมีบัญชี พื้นที่ทำงานรวมอยู่ในแผนโครงการ ซึ่งเราเริ่มใช้งานไปพร้อมกับคุณ',
    cta: 'เปิดตัวดู',
    home: 'หน้าแรก',
    seeAll: 'ดูวิดีโอทั้งหมด',
    lines: {
      ...filmLines('th'),
      launch: 'ทั้งพื้นที่ทำงานในราวแปดสิบวินาที: ไฟล์ ด่านคุณภาพ เวิร์กโฟลว์ลูกค้า งานประมูล การค้นหา แบรนด์ และบทบาท',
      gate: 'ทุกเวอร์ชันใหม่ถูกตรวจและให้คะแนน ถ้าต่ำกว่าเกณฑ์จะรอผู้ตรวจอนุมัติ',
      files: 'วาง ZIP แล้วแตกเป็นโฟลเดอร์ ปักหมุด มอบหมายพร้อมโน้ต และดูตัวอย่างโดยไม่ต้องดาวน์โหลด',
      workflow: 'IDS หรือ Excel ของลูกค้ากลายเป็นข้อกำหนด ด่านคุณภาพ และเช็กลิสต์ที่ใช้ซ้ำได้',
      tender: 'ทุกข้อของเอกสารประมูลพร้อมที่มาและสถานะ หลักฐานจากโมเดล และเมทริกซ์ความสอดคล้อง',
      brand: 'โลโก้และสีของคุณบนรายงาน เมทริกซ์ ไฟล์ BCF และหน้าสำหรับลูกค้า',
      roles: 'สร้างบทบาทจากเทมเพลต แล้วอ่านว่าแต่ละคนทำอะไรได้และไม่ได้',
      search: 'กด Ctrl+K จากหน้าใดก็ได้เพื่อค้นหาไฟล์ คน ส่วนต่าง ๆ และเครื่องมือ',
      'persona-bim-coordinator': 'ผู้ประสานงาน BIM ตรวจทุกการส่งมอบตามกฎของลูกค้าก่อนถึงมือลูกค้า',
      'persona-contractor': 'ผู้รับเหมาติดตามว่าแต่ละงานระบบส่งอะไรแล้ว และอะไรยังติดขัดสำหรับขั้นถัดไป',
      'persona-mep-engineer': 'วิศวกรงานระบบพบการชนและข้อมูลที่ขาดในโมเดลงานระบบก่อนส่งมอบ',
      'persona-studio-owner': 'สตูดิโอ BIM ขนาดเล็กจัดการไฟล์ การตรวจ และการอนุมัติของลูกค้าในพื้นที่ทำงานเดียว',
      'persona-asset-owner': 'เจ้าของอาคารเก็บโมเดล as-built และข้อมูลไว้ด้วยกันเพื่อการดำเนินงาน',
      'ad-health': 'คะแนนเดียวสำหรับสุขภาพของโมเดล และกฎเบื้องหลัง',
      'ad-clash': 'การชนระหว่างสาขา จัดกลุ่มแล้วพร้อมมอบหมาย',
      'ad-bcf': 'ปัญหาในรูปแบบ BCF แต่ละรายการพร้อมมุมมองที่แสดงปัญหา',
      'ad-ids': 'ตรวจโมเดลตาม IDS ของลูกค้าในเบราว์เซอร์',
      'ad-mep': 'ตรวจโมเดลงานระบบ: ระบบและประเภทที่ขาด',
      'ad-bridge': 'โมเดลโครงสร้างพื้นฐานใน IFC 4.3 ตรวจเหมือนอาคาร',
      'ad-files': 'วาง ZIP แล้วได้โฟลเดอร์ ตัวอย่าง และการมอบหมาย',
      'ad-search': 'Ctrl+K ค้นหาไฟล์ คน และเครื่องมือได้จากทุกหน้า',
      'ad-roles': 'บทบาทจากเทมเพลต อธิบายด้วยคำง่าย ๆ',
      'ad-tender': 'ทุกข้อกำหนดของงานประมูลพร้อมที่มาและหลักฐาน',
      'ad-brand': 'โลโก้และสีของคุณบนทุกรายงาน',
      'launch-wow': 'โมเดล IFC งานสแกน ชั้นแผนที่ และข้อมูลสด ในฉากเดียวบนเบราว์เซอร์',
      'wow-federation': 'งานสถาปัตย์ งานระบบ และโครงสร้าง พร้อมงานสแกน LiDAR วัดได้ในมุมมองเดียว',
      'wow-city': 'โมเดล IFC แปดตัวบนเมืองบาร์เซโลนาจริง พร้อมจักรยานและจุดชาร์จจากข้อมูลเปิด',
      'wow-terrain': 'อาคารบนภูมิประเทศจริงของ Vielha พร้อมแผนที่และความสูงต่ำโดยรอบ',
      'cde-how-it-works': 'จากไฟล์ ZIP ที่อัปโหลดถึงหน้าลูกค้า: ไฟล์ การตรวจ และงาน อยู่ในที่เดียว',
      'cde-supplier-reception': 'ซัพพลายเออร์ตรวจโมเดลผ่านลิงก์ คุณได้รับเฉพาะงานที่ผ่านข้อกำหนด',
      'ifc-clear-height-under-duct': 'คลิกที่พื้นเพื่ออ่านความสูงว่างใต้ท่อลม ในตัวอย่างนี้คือ 2.65 m',
      'ifc-bcf-issue-back-to-view': 'เปิดประเด็น BCF แล้วกลับไปยังมุมมองและค่าที่วัดไว้',
      'ifc-steel-profile-row-to-pieces': 'คลิกแถวในตารางเหล็ก แล้วจะเหลือเฉพาะชิ้นงานของแถวนั้นใน 3D',
      'cde-client-updates': 'สรุปรายสัปดาห์ร่างจากข้อมูลจริงของโครงการ และคุณเป็นผู้อนุมัติ',
    },
    fallback: 'คลิปสั้นของพื้นที่ทำงานด้วยข้อมูลตัวอย่าง',
  },
}

export const clipLine = (id: string, lang: string): string => {
  const c = VIDEOS_COPY[asVideoLang(lang)]
  return c.lines[id] ?? c.fallback
}
export const secsLabel = (s: number, lang: string): string => VIDEOS_COPY[asVideoLang(lang)].secs.replace('{s}', String(Math.round(s)))
/** What the upright file is, by its own size. */
export const shapeOf = (v: Pick<Cut, 'width' | 'height'>): string => (v.height / v.width < 1.3 ? '4:5' : '9:16')
export const mbLabel = (bytes: number): string => (bytes / 1e6).toFixed(1)
