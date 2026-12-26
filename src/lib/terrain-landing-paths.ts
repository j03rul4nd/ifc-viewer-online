// Where the "IFC on 3D terrain" page lives in each language, and its short
// name for links. The page itself is written by
// scripts/seo/generate-terrain-landing.ts; the home links to it from here.

export type TerrainLang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

/** Path of the page, without slashes at the ends. */
export const TERRAIN_SLUG: Record<TerrainLang, string> = {
  en: 'ifc-on-3d-terrain',
  es: 'es/ifc-sobre-terreno-3d',
  de: 'de/ifc-auf-3d-gelaende',
  fr: 'fr/ifc-sur-terrain-3d',
  pt: 'pt/ifc-sobre-terreno-3d',
  it: 'it/ifc-su-terreno-3d',
  ca: 'ca/ifc-sobre-terreny-3d',
  zh: 'zh/ifc-on-3d-terrain',
  ja: 'ja/ifc-on-3d-terrain',
  th: 'th/ifc-on-3d-terrain',
}

/** Link text from the home's map section. */
export const TERRAIN_LINK: Record<TerrainLang, string> = {
  en: 'See an IFC on mountain terrain',
  es: 'Ver un IFC sobre terreno de montaña',
  de: 'Ein IFC auf Berggelände ansehen',
  fr: 'Voir un IFC sur un relief de montagne',
  pt: 'Ver um IFC sobre terreno de montanha',
  it: 'Vedi un IFC su un terreno di montagna',
  ca: 'Veure un IFC sobre terreny de muntanya',
  zh: '查看山地地形上的 IFC',
  ja: '山岳地形上の IFC を見る',
  th: 'ดู IFC บนภูมิประเทศภูเขา',
}

export function terrainPath(lang: string): string {
  const l = (lang in TERRAIN_SLUG ? lang : 'en') as TerrainLang
  return `/${TERRAIN_SLUG[l]}/`
}

/** The mountain scene: FZK-Haus (IfcSite moved to Vielha) on terrain + buildings, Presentation look. */
// The camera stands in the open meadow: on the other side is the wood OpenStreetMap maps 12 m from the house.
export const TERRAIN_SCENE_QUERY = '?model=/models/fzk-haus/AC20-FZK-Haus-vielha.ifc&map=terrain,buildings,showcase&look=golden&validate=0&camera=-14,9,-34,6,3,-5'

/** The scene in the viewer, tagged for the funnel (utm values survive analytics-url.ts). */
export function terrainSceneHref(lang: string, source: string, medium: string): string {
  const app = lang in TERRAIN_SLUG && lang !== 'en' ? `/${lang}/` : '/'
  return `${app}${TERRAIN_SCENE_QUERY}&utm_source=${source}&utm_medium=${medium}`
}
