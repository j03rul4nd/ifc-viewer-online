// ─── National map services ────────────────────────────────────────────────────
// Official mapping agencies publish sharper imagery and maps of their own
// country than any worldwide source: 10–30 cm orthophotos, survey-grade
// topography. Each entry says where it has data (`coverage`), so the panel
// offers the ones that fit the site first.
//
// Entry rules: read straight from the browser (CORS checked with our origin,
// 2026-12-16), no key, commercial use allowed, attribution shown verbatim.
// Left out on purpose:
//   • Spanish Cadastre WMS — its capabilities forbid tiled requests.
//   • Finland (Kapsi) — no CORS.
//   • Great Britain, Denmark, New Zealand — a personal key is needed; those go
//     in as the user's own source.

import type { MapProvider } from './geo-types'

const WMTS = 'request=GetTile&service=WMTS&version=1.0.0&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}'
const geopf = (layer: string, format: string): string =>
  `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=normal&FORMAT=${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`
const wms = (url: string, layers: string, format: string): string =>
  `${url}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${layers}&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=${format}`

/** [west, south, east, north] boxes. */
const SPAIN = [[-9.5, 35.9, 4.6, 43.9], [-18.3, 27.5, -13.3, 29.5]]
const FRANCE = [[-5.3, 41.3, 9.7, 51.2]]
const GERMANY = [[5.8, 47.2, 15.1, 55.1]]
const JAPAN = [[122.9, 24.0, 146.0, 45.6]]
const USA = [[-125, 24.4, -66.9, 49.4], [-179.2, 51, -129.9, 71.5], [-160.3, 18.8, -154.7, 22.3]]

type Entry = [id: string, name: string, country: string, kind: 'satellite' | 'topo', coverage: number[][], maxZoom: number, urlTemplate: string, attribution: string, homepage: string]

const ENTRIES: Entry[] = [
  ['es-pnoa', 'PNOA · ortofoto', 'ES', 'satellite', SPAIN, 19, `https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&${WMTS}`, 'PNOA cedido por © Instituto Geográfico Nacional de España (CC BY 4.0 scne.es)', 'https://pnoa.ign.es'],
  ['es-mtn', 'IGN · MTN topográfico', 'ES', 'topo', SPAIN, 18, `https://www.ign.es/wmts/mapa-raster?layer=MTN&${WMTS}`, '© Instituto Geográfico Nacional de España (CC BY 4.0 ign.es)', 'https://www.ign.es'],
  ['cat-orto', 'ICGC · ortofoto', 'ES-CT', 'satellite', [[0.15, 40.5, 3.35, 42.9]], 19, 'https://geoserveis.icgc.cat/icc_mapesmultibase/noutm/wmts/orto/GRID3857/{z}/{x}/{y}.jpeg', '© Institut Cartogràfic i Geològic de Catalunya (ICGC, CC BY 4.0)', 'https://www.icgc.cat'],
  ['cat-topo', 'ICGC · topogràfic', 'ES-CT', 'topo', [[0.15, 40.5, 3.35, 42.9]], 19, 'https://geoserveis.icgc.cat/icc_mapesmultibase/noutm/wmts/topo/GRID3857/{z}/{x}/{y}.jpeg', '© Institut Cartogràfic i Geològic de Catalunya (ICGC, CC BY 4.0)', 'https://www.icgc.cat'],
  ['fr-ortho', 'IGN · BD ORTHO', 'FR', 'satellite', FRANCE, 19, geopf('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg'), '© IGN – Géoplateforme (Licence Ouverte 2.0)', 'https://geoservices.ign.fr'],
  ['fr-plan', 'Plan IGN', 'FR', 'topo', FRANCE, 19, geopf('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png'), '© IGN – Géoplateforme (Licence Ouverte 2.0)', 'https://geoservices.ign.fr'],
  ['ch-image', 'SWISSIMAGE', 'CH', 'satellite', [[5.9, 45.8, 10.6, 47.9]], 20, 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg', '© swisstopo', 'https://www.swisstopo.admin.ch'],
  ['ch-topo', 'swisstopo · Landeskarte', 'CH', 'topo', [[5.9, 45.8, 10.6, 47.9]], 18, 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg', '© swisstopo', 'https://www.swisstopo.admin.ch'],
  ['de-basemap', 'basemap.de', 'DE', 'topo', GERMANY, 19, 'https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_farbe/default/GLOBAL_WEBMERCATOR/{z}/{y}/{x}.png', '© GeoBasis-DE / BKG 2026 CC BY 4.0', 'https://basemap.de'],
  ['de-nw-dop', 'NRW · Luftbild (DOP)', 'DE-NW', 'satellite', [[5.86, 50.32, 9.47, 52.54]], 20, wms('https://www.wms.nrw.de/geobasis/wms_nw_dop', 'nw_dop_rgb', 'image/jpeg'), 'Geobasis NRW (Datenlizenz Deutschland – Zero – 2.0)', 'https://www.bezreg-koeln.nrw.de/geobasis-nrw'],
  ['nl-luchtfoto', 'PDOK · Luchtfoto', 'NL', 'satellite', [[3.3, 50.7, 7.3, 53.6]], 19, 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg', 'Luchtfoto © Beeldmateriaal Nederland, PDOK (CC BY 4.0)', 'https://www.pdok.nl'],
  ['nl-brt', 'PDOK · BRT', 'NL', 'topo', [[3.3, 50.7, 7.3, 53.6]], 19, 'https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/standaard/EPSG:3857/{z}/{x}/{y}.png', '© Kadaster, PDOK (CC BY 4.0)', 'https://www.pdok.nl'],
  ['at-ortho', 'basemap.at · Orthofoto', 'AT', 'satellite', [[9.5, 46.3, 17.2, 49.1]], 19, 'https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg', 'Datenquelle: basemap.at (CC BY 4.0)', 'https://www.basemap.at'],
  ['at-basemap', 'basemap.at', 'AT', 'topo', [[9.5, 46.3, 17.2, 49.1]], 19, 'https://mapsneu.wien.gv.at/basemap/geolandbasemap/normal/google3857/{z}/{y}/{x}.png', 'Datenquelle: basemap.at (CC BY 4.0)', 'https://www.basemap.at'],
  ['no-topo', 'Kartverket · topo', 'NO', 'topo', [[4.0, 57.8, 31.5, 71.3]], 18, 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png', '© Kartverket (CC BY 4.0)', 'https://www.kartverket.no'],
  ['us-imagery', 'USGS · Imagery', 'US', 'satellite', USA, 16, 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', 'USGS The National Map: Orthoimagery', 'https://www.usgs.gov/programs/national-geospatial-program/national-map'],
  ['us-topo', 'USGS · Topo', 'US', 'topo', USA, 16, 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', 'USGS The National Map', 'https://www.usgs.gov/programs/national-geospatial-program/national-map'],
  ['jp-photo', '地理院タイル 写真', 'JP', 'satellite', JAPAN, 18, 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', '出典：国土地理院（地理院タイル・全国最新写真）', 'https://maps.gsi.go.jp/development/ichiran.html'],
  ['jp-std', '地理院タイル 標準地図', 'JP', 'topo', JAPAN, 18, 'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png', '出典：国土地理院（地理院タイル・標準地図）', 'https://maps.gsi.go.jp/development/ichiran.html'],
]

export interface NationalProvider extends MapProvider {
  /** The service's own name: never translated. */
  name: string
  /** ISO 3166 code, with the region when it covers one. */
  country: string
  coverage: number[][]
}

export const NATIONAL_PROVIDERS: readonly NationalProvider[] = ENTRIES.map(
  ([id, name, country, kind, coverage, maxZoom, urlTemplate, attribution, homepage]) => ({
    id: `nat-${id}`, name, country, kind, coverage, maxZoom, urlTemplate, attribution, homepage,
    tileDimension: urlTemplate.includes('WIDTH=512') ? 512 : 256,
    requiresTermsNotice: false, lastReviewed: '2026-12',
  }),
)

export const isNationalProviderId = (id: string): boolean => id.startsWith('nat-')

/** The services with data at a point, the most local first (a region before its country). */
export function nationalProvidersAt(lon: number, lat: number): NationalProvider[] {
  return NATIONAL_PROVIDERS
    .filter((p) => p.coverage.some(([w, s, e, n]) => lon >= w && lon <= e && lat >= s && lat <= n))
    .sort((a, b) => area(a) - area(b))
}

const area = (p: NationalProvider): number => p.coverage.reduce((sum, [w, s, e, n]) => sum + (e - w) * (n - s), 0)
