// CityGML 1.0 / 2.0 / 3.0 buildings → 3D faces. National LoD2 sets (Germany,
// PLATEAU in Japan) are published this way. Scanned as text, not through a DOM:
// the tiles run to tens of MB and this also works inside a worker.

import { normalizeEpsgCode } from '../../geo/crs'
import { MAX_FEATURES, planCrs, type FileLayer, type GeoJsonFeature, type Position } from './types'

export const looksLikeCityGml = (text: string): boolean => /<(?:\w+:)?CityModel[\s>]/.test(text.slice(0, 8000))

/** Codes whose coordinates come latitude first (JGD2011 2D/3D, WGS84, ETRS89 geographic). */
const LAT_FIRST = new Set([6697, 6668, 4326, 4979, 4258, 4937])

export function readCityGml(name: string, text: string): FileLayer {
  const srs = /srsName\s*=\s*"([^"]+)"/.exec(text)?.[1] ?? ''
  const code = normalizeEpsgCode(srs)
  const epsg = code ? Number(code.slice(5)) : 0
  const latFirst = LAT_FIRST.has(epsg)
  const crs = latFirst ? 'EPSG:4326' : epsg ? planCrs(epsg) : null

  const features: GeoJsonFeature[] = []
  let truncated = 0
  const members = text.split(/<(?:\w+:)?(?:cityObjectMember|featureMember)[\s>]/)
  for (let i = 1; i < members.length; i++) {
    const m = members[i]
    const head = /<(?:\w+:)?([A-Z]\w*)[^>]*?(?:gml:)?id\s*=\s*"([^"]+)"/.exec(m)
    const faces = facesOf(m, latFirst)
    if (!faces.length) continue
    if (features.length >= MAX_FEATURES) { truncated++; continue }
    const properties: Record<string, unknown> = { type: head?.[1] }
    for (const a of m.matchAll(/<(?:\w+:)?(\w+)Attribute\s+name\s*=\s*"([^"]+)"\s*>\s*<(?:\w+:)?value[^>]*>([^<]*)</g)) {
      properties[a[2]] = /^(double|int|measure)$/.test(a[1]) ? Number(a[3]) : a[3].trim()
    }
    for (const tag of ['measuredHeight', 'function', 'usage', 'roofType', 'storeysAboveGround', 'yearOfConstruction']) {
      const v = new RegExp(`<(?:\\w+:)?${tag}[^>]*>([^<]+)<`).exec(m)?.[1].trim()
      if (v) properties[tag] = tag !== 'function' && Number.isFinite(Number(v)) ? Number(v) : v
    }
    features.push({ type: 'Feature', id: head?.[2] ?? i, properties, geometry: { type: 'MultiPolygon', coordinates: faces } })
  }
  return { name, crs, features, ...(truncated ? { truncated } : {}) }
}

/** Faces of the most detailed level present: files often repeat a building per LoD. */
function facesOf(chunk: string, latFirst: boolean): Position[][][] {
  const byLod = new Map<number, Position[][][]>()
  let lod = 0
  const re = /<(?:\w+:)?lod(\d)\w*|<(?:\w+:)?Polygon[\s>][\s\S]*?<\/(?:\w+:)?Polygon>/g
  for (let m = re.exec(chunk); m; m = re.exec(chunk)) {
    if (m[1] !== undefined) { lod = Number(m[1]); continue }
    const rings: Position[][] = []
    for (const p of m[0].matchAll(/<(?:\w+:)?LinearRing[\s>][\s\S]*?<\/(?:\w+:)?LinearRing>/g)) {
      const nums = [...p[0].matchAll(/<(?:\w+:)?pos(?:List)?[^>]*>([^<]*)</g)].flatMap((x) => x[1].trim().split(/\s+/).map(Number))
      const ring: Position[] = []
      for (let i = 0; i + 2 < nums.length; i += 3) ring.push(latFirst ? [nums[i + 1], nums[i], nums[i + 2]] : [nums[i], nums[i + 1], nums[i + 2]])
      if (ring.length >= 4) rings.push(ring)
    }
    if (!rings.length) continue
    const list = byLod.get(lod)
    if (list) list.push(rings); else byLod.set(lod, [rings])
  }
  // LoD4 is interiors: thousands of faces nobody sees from outside.
  const best = [...byLod.keys()].filter((l) => l <= 3).sort((a, b) => b - a)[0]
  return best === undefined ? [] : byLod.get(best)!
}
