// Well-known binary → GeoJSON geometry. ISO (type + 1000/2000/3000) and EWKB
// (high-bit flags) dimensions. Polyhedral surfaces, TINs and triangles — how 3D
// building solids are stored — become a MultiPolygon whose faces keep their z.
// Curves are not approximated: the geometry is skipped (null).

import type { GeoJsonGeometry, Position } from './types'

export function readWkb(bytes: Uint8Array, offset = 0): GeoJsonGeometry | null {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = offset

  const geometry = (): GeoJsonGeometry | null => {
    const le = dv.getUint8(at) === 1
    at += 1
    const u32 = (): number => { const v = dv.getUint32(at, le); at += 4; return v }
    const f64 = (): number => { const v = dv.getFloat64(at, le); at += 8; return v }
    const raw = u32()
    if (raw & 0x20000000) at += 4 // EWKB carries the SRID here
    const iso = raw & 0x0fffffff
    const dim = Math.floor(iso / 1000)
    const type = iso % 1000
    const hasZ = !!(raw & 0x80000000) || dim === 1 || dim === 3
    const hasM = !!(raw & 0x40000000) || dim === 2 || dim === 3

    const position = (): Position => {
      const p = [f64(), f64()]
      if (hasZ) { const z = f64(); if (Number.isFinite(z)) p.push(z) }
      if (hasM) at += 8
      return p
    }
    /** A damaged count must fail, not allocate billions of entries. */
    const count = (): number => {
      const n = u32()
      if (n > bytes.length) throw new Error('corrupt')
      return n
    }
    const line = (): Position[] => Array.from({ length: count() }, position)
    const rings = (): Position[][] => Array.from({ length: count() }, line)
    const children = (): Array<GeoJsonGeometry | null> => Array.from({ length: count() }, geometry)

    switch (type) {
      case 1: { const p = position(); return Number.isFinite(p[0]) ? { type: 'Point', coordinates: p } : null }
      case 2: return { type: 'LineString', coordinates: line() }
      case 3: case 17: return { type: 'Polygon', coordinates: rings() }
      case 4: return { type: 'MultiPoint', coordinates: children().flatMap((g) => (g?.type === 'Point' ? [g.coordinates] : [])) }
      case 5: return { type: 'MultiLineString', coordinates: children().flatMap((g) => (g?.type === 'LineString' ? [g.coordinates] : [])) }
      case 6: case 15: case 16:
        return { type: 'MultiPolygon', coordinates: children().flatMap((g) => (g?.type === 'Polygon' ? [g.coordinates] : [])) }
      case 7: return { type: 'GeometryCollection', geometries: children().filter((g): g is GeoJsonGeometry => !!g) }
      default: throw new Error('unsupportedGeometry')
    }
  }

  try { return geometry() } catch { return null }
}
