// How a tile template becomes a request. One function for every place that
// fetches map tiles (3D map, terrain drape, 2D minimap), so a WMS works in all
// of them. Import-free: the terrain worker uses it.

const HALF_WORLD_M = 20037508.342789244

/** The box placeholder of a WMS GetMap template — the name MapLibre and Mapbox use. */
export const BBOX_TOKEN = '{bbox-epsg-3857}'

export const isBboxTemplate = (template: string): boolean => template.includes(BBOX_TOKEN)

/** Fill {z} {x} {y} {s}, or {bbox-epsg-3857} for a WMS. */
export function expandTileTemplate(template: string, z: number, x: number, y: number): string {
  const size = (2 * HALF_WORLD_M) / 2 ** z
  const west = -HALF_WORLD_M + x * size, north = HALF_WORLD_M - y * size
  return template
    .replace(BBOX_TOKEN, () => [west, north - size, west + size, north].map((v) => v.toFixed(3)).join(','))
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
    .replace('{s}', 'a')
}

/**
 * For libraries that only know {z}/{x}/{y}: the numbers travel in the fragment
 * and `fromFragment` turns the URL into the real one just before the request.
 */
export function viaFragment(template: string): string {
  return isBboxTemplate(template) ? `${template}#{z}/{x}/{y}` : template
}

export function fromFragment(url: string): string {
  const m = /#(\d+)\/(\d+)\/(\d+)$/.exec(url)
  return m ? expandTileTemplate(decodeBbox(url.slice(0, m.index)), Number(m[1]), Number(m[2]), Number(m[3])) : url
}

/** URL resolution may have percent-encoded the braces on the way. */
const decodeBbox = (url: string): string => url.replace(/%7Bbbox-epsg-3857%7D/i, BBOX_TOKEN)
