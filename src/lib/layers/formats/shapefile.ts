// ESRI Shapefile: geometry (.shp), attributes (.dbf), CRS as WKT (.prj) and
// text encoding (.cpg). Z shapes keep their heights and MultiPatch — how ArcGIS
// exports 3D buildings — becomes 3D faces.

import { MAX_FEATURES, type FileLayer, type GeoJsonFeature, type GeoJsonGeometry, type Position } from './types'

export interface ShapefileParts { shp: Uint8Array; dbf?: Uint8Array; prj?: string; cpg?: string }

const viewOf = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength)

export function readShapefile(name: string, parts: ShapefileParts): FileLayer {
  const dv = viewOf(parts.shp)
  if (parts.shp.length < 100 || dv.getInt32(0) !== 9994) throw new Error('notShapefile')
  const attributes = parts.dbf ? readDbf(parts.dbf, parts.cpg) : []
  const features: GeoJsonFeature[] = []
  let truncated = 0
  for (let at = 100, i = 0; at + 12 <= parts.shp.length; i++) {
    const length = dv.getInt32(at + 4) * 2
    if (length < 4 || at + 8 + length > parts.shp.length) break
    if (features.length >= MAX_FEATURES) truncated++
    else features.push({ type: 'Feature', id: i, properties: attributes[i] ?? {}, geometry: readShape(dv, at + 8, length) })
    at += 8 + length
  }
  const epsg = parts.prj ? epsgOfPrj(parts.prj) : null
  return { name, crs: epsg, wkt: parts.prj?.trim() || undefined, features, ...(truncated ? { truncated } : {}) }
}

/** The outermost AUTHORITY of a WKT, when it carries one (QGIS writes it, ArcGIS does not). */
export function epsgOfPrj(wkt: string): string | null {
  const m = /AUTHORITY\["EPSG",\s*"?(\d+)"?\]\]\s*$/i.exec(wkt.trim())
  if (m) return `EPSG:${m[1]}`
  const utm = /^PROJCS\["(ETRS_?1989|WGS_?1984)_UTM_Zone_(\d{1,2})([NS])/i.exec(wkt.trim())
  if (!utm) return null
  const zone = Number(utm[2])
  if (/^ETRS/i.test(utm[1])) return zone >= 28 && zone <= 38 ? `EPSG:${25800 + zone}` : null
  return `EPSG:${(utm[3].toUpperCase() === 'S' ? 32700 : 32600) + zone}`
}

function readShape(dv: DataView, at: number, length: number): GeoJsonGeometry | null {
  const type = dv.getInt32(at, true)
  const end = at + length
  const f = (o: number): number => dv.getFloat64(o, true)
  const n = (o: number): number => dv.getInt32(o, true)
  const kind = type % 10
  const z3 = type > 10 && type < 20
  try {
    if (kind === 1 && type < 30) {
      const p = [f(at + 4), f(at + 12)]
      if (z3) p.push(f(at + 20))
      return { type: 'Point', coordinates: p }
    }
    if (kind === 8) {
      const count = n(at + 36)
      const zAt = at + 40 + count * 16 + 16
      return { type: 'MultiPoint', coordinates: points(at + 40, count, z3 && zAt + count * 8 <= end ? zAt : 0) }
    }
    if (kind !== 3 && kind !== 5 && type !== 31) return null
    const partCount = n(at + 36), count = n(at + 40)
    const starts = Array.from({ length: partCount }, (_, i) => n(at + 44 + i * 4))
    const patch = type === 31
    const typesAt = at + 44 + partCount * 4
    const xyAt = typesAt + (patch ? partCount * 4 : 0)
    const zAt = xyAt + count * 16 + 16
    const all = points(xyAt, count, (z3 || patch) && zAt + count * 8 <= end ? zAt : 0)
    const pieces = starts.map((s, i) => all.slice(s, starts[i + 1] ?? count))
    if (patch) return multipatch(pieces, starts.map((_, i) => n(typesAt + i * 4)))
    if (kind === 3) return pieces.length === 1 ? { type: 'LineString', coordinates: pieces[0] } : { type: 'MultiLineString', coordinates: pieces }
    return polygonsOf(pieces)
  } catch { return null }

  function points(xy: number, count: number, z: number): Position[] {
    return Array.from({ length: count }, (_, i) => {
      const p = [f(xy + i * 16), f(xy + i * 16 + 8)]
      if (z) p.push(f(z + i * 8))
      return p
    })
  }
}

const signedArea = (r: Position[]): number => {
  let a = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1])
  return a / 2
}

function inside(p: Position, ring: Position[]): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

/** Outer rings run clockwise, holes counter-clockwise; holes follow in any order. */
function polygonsOf(rings: Position[][]): GeoJsonGeometry {
  const outers: Position[][][] = []
  const holes: Position[][] = []
  for (const r of rings) { if (signedArea(r) <= 0) outers.push([r]); else holes.push(r) }
  for (const h of holes) {
    const owner = outers.find((o) => inside(h[0], o[0]))
    // Written with the winding reversed: an area, not a hole in nothing.
    if (owner) owner.push(h); else outers.push([h])
  }
  return outers.length === 1 ? { type: 'Polygon', coordinates: outers[0] } : { type: 'MultiPolygon', coordinates: outers }
}

function multipatch(pieces: Position[][], types: number[]): GeoJsonGeometry {
  const faces: Position[][][] = []
  pieces.forEach((p, i) => {
    if (types[i] === 0) for (let k = 2; k < p.length; k++) faces.push([[p[k - 2], p[k - 1], p[k], p[k - 2]]])
    else if (types[i] === 1) for (let k = 2; k < p.length; k++) faces.push([[p[0], p[k - 1], p[k], p[0]]])
    else if (types[i] === 3 && faces.length) faces[faces.length - 1].push(p)
    else faces.push([p])
  })
  return { type: 'MultiPolygon', coordinates: faces }
}

export function readDbf(bytes: Uint8Array, cpg?: string): Array<Record<string, unknown>> {
  const dv = viewOf(bytes)
  const count = dv.getUint32(4, true), headerSize = dv.getUint16(8, true), rowSize = dv.getUint16(10, true)
  let decoder: TextDecoder
  try { decoder = new TextDecoder(cpg?.trim().replace(/^(\d{4})$/, 'windows-$1') || 'windows-1252') } catch { decoder = new TextDecoder('windows-1252') }
  const fields: Array<{ name: string; type: string; at: number; size: number }> = []
  let at = 1
  for (let o = 32; o + 32 <= headerSize && bytes[o] !== 0x0d; o += 32) {
    const zero = bytes.subarray(o, o + 11).indexOf(0)
    const size = bytes[o + 16]
    fields.push({ name: decoder.decode(bytes.subarray(o, o + (zero < 0 ? 11 : zero))), type: String.fromCharCode(bytes[o + 11]), at, size })
    at += size
  }
  const rows: Array<Record<string, unknown>> = []
  for (let i = 0; i < Math.min(count, MAX_FEATURES); i++) {
    const r = headerSize + i * rowSize
    if (r + rowSize > bytes.length) break
    const row: Record<string, unknown> = {}
    for (const f of fields) {
      const s = decoder.decode(bytes.subarray(r + f.at, r + f.at + f.size)).replace(/\0/g, '').trim()
      if (f.type === 'N' || f.type === 'F') row[f.name] = s === '' || s.startsWith('*') ? null : Number(s)
      else if (f.type === 'L') row[f.name] = /^[YyTt]$/.test(s) ? true : /^[NnFf]$/.test(s) ? false : null
      else if (f.type === 'D') row[f.name] = s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : null
      else row[f.name] = s || null
    }
    rows.push(row)
  }
  return rows
}
