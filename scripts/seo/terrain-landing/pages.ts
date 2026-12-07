// The "IFC on 3D terrain" page written by scripts/seo/generate-terrain-landing.ts:
// where it lives in each language, which captures it shows, who the data in
// them belongs to, and the live scene it opens.

import type { Lang } from './types'
export { TERRAIN_SLUG as SLUGS } from '../../../src/lib/terrain-landing-paths'

export const SITE = 'https://www.ifcvieweronline.eu'
export const LANGS: Lang[] = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
export const LASTMOD = '2026-12-07'

export const IMAGE_DIR = 'images/gis/'

export interface Shot { file: string; width: number; height: number; webp: number[] }
const s = (file: string, width = 1600, height = 900, webp = [800, 1600]): Shot => ({ file, width, height, webp })

// Captures of the viewer (Presentation look unless named Simple), FZK-Haus
// placed on a slope above Vielha (42.69914, 0.79765) on the IGN MDT relief.
export const HERO = s('fzk-haus-ifc-house-wildflower-meadow-3d-terrain-vielha')
/** The before/after slider: the same view, Simple then Presentation. */
export const COMPARE: [Shot, Shot] = [s('fzk-haus-vielha-3d-terrain-simple-look'), s('fzk-haus-vielha-3d-terrain-presentation-look')]
/** Gallery, in the order of the copy's gallery.shots. */
export const GALLERY: Shot[] = [
  s('pyrenees-ridges-rock-faces-aerial-haze-3d-terrain-vielha'),
  s('fzk-haus-ifc-house-flowering-meadow-trees-3d-terrain'),
  s('fzk-haus-ifc-house-on-ign-dem-terrain-pyrenees-slope-elevation-source', 1600, 958),
]
export const OG = s('og-ifc-on-3d-mountain-terrain', 1200, 630, [])

/** The live scene: FZK-Haus, its IfcSite moved to Vielha, on terrain + buildings in Presentation. */
export const LIVE_QUERY = '?model=/models/fzk-haus/AC20-FZK-Haus-vielha.ifc&map=terrain,buildings,showcase&look=golden&validate=0&camera=-24,17,33,6,3,-5'

export const OSM = 'map data © OpenStreetMap contributors'
export const KIT = 'FZK-Haus IFC model © IAI / Karlsruhe Institute of Technology (KIT), free for unrestricted use'
export const IGN = 'elevation MDT © Instituto Geográfico Nacional (CC BY 4.0)'
export const IMAGE_CREDIT = `IFC Viewer Online · ${OSM} · ${IGN} · ${KIT}`
export const IMAGE_COPYRIGHT = `© 2026 IFC Viewer Online · ${OSM} (ODbL) · ${IGN} · ${KIT}`
