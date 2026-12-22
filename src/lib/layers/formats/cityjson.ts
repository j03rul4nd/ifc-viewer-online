// CityJSON 1.x / 2.0 (and the CityJSONFeature lines of a .city.jsonl): city
// objects as 3D faces. The most detailed geometry of each object is used.

import { normalizeEpsgCode } from '../../geo/crs'
import { MAX_FEATURES, planCrs, type FileLayer, type GeoJsonFeature, type Position } from './types'

interface CityGeometry { type: string; lod?: string | number; boundaries?: unknown }
interface CityObject { type?: string; attributes?: Record<string, unknown>; geometry?: CityGeometry[]; parents?: string[] }
interface CityDoc {
  type?: string
  transform?: { scale: number[]; translate: number[] }
  metadata?: { referenceSystem?: string }
  CityObjects?: Record<string, CityObject>
  vertices?: number[][]
}

export const looksLikeCityJson = (text: string): boolean => /"type"\s*:\s*"CityJSON(Feature)?"/.test(text.slice(0, 4000)) || /"CityObjects"\s*:/.test(text.slice(0, 4000))

export function readCityJson(name: string, text: string): FileLayer {
  let docs: CityDoc[]
  try { docs = [JSON.parse(text) as CityDoc] } catch {
    docs = text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as CityDoc)
  }
  const head = docs[0]
  if (head?.type !== 'CityJSON') throw new Error('notCityJson')
  const { scale: s, translate: t } = head.transform ?? { scale: [1, 1, 1], translate: [0, 0, 0] }
  const features: GeoJsonFeature[] = []
  let truncated = 0
  for (const doc of docs) {
    const vertices = doc.vertices ?? []
    const objects = doc.CityObjects ?? {}
    for (const [id, o] of Object.entries(objects)) {
      const best = (o.geometry ?? []).filter((g) => /Surface|Solid/.test(g.type)).sort((a, b) => Number(b.lod ?? 0) - Number(a.lod ?? 0))[0]
      if (!best) continue
      if (features.length >= MAX_FEATURES) { truncated++; continue }
      const faces: Position[][][] = []
      collectFaces(best.boundaries, (rings) => faces.push(rings.map((r) => {
        const ring = r.map((i) => vertices[i]).filter(Boolean).map((v) => [v[0] * s[0] + t[0], v[1] * s[1] + t[1], v[2] * s[2] + t[2]])
        if (ring.length) ring.push(ring[0]) // CityJSON leaves rings open
        return ring
      })))
      // A part carries the geometry, its building the attributes.
      const inherited = o.parents?.reduce<Record<string, unknown>>((a, p) => ({ ...a, ...objects[p]?.attributes }), {})
      features.push({ type: 'Feature', id, properties: { type: o.type, ...inherited, ...o.attributes }, geometry: { type: 'MultiPolygon', coordinates: faces } })
    }
  }
  const code = normalizeEpsgCode(head.metadata?.referenceSystem)
  return { name, crs: code ? planCrs(Number(code.slice(5))) : null, features, ...(truncated ? { truncated } : {}) }
}

/** Solids nest shells around faces around rings: a face is an array of arrays of numbers. */
function collectFaces(b: unknown, emit: (rings: number[][]) => void): void {
  if (!Array.isArray(b) || b.length === 0) return
  if (Array.isArray(b[0]) && typeof b[0][0] === 'number') emit(b as number[][])
  else for (const x of b) collectFaces(x, emit)
}
