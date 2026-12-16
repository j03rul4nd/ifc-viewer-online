/**
 * A local-frame footprint onto the map: normalized planar coords (the frame
 * context-suppression works in) and WGS84 (EPSG:4326) lon/lat.
 *
 * The world→normalized conversion is the caller's (geo-system derives it from
 * geoRoot, which already carries placement, yaw and scale), so this module
 * owns no georeferencing of its own. No geometry → the AABB, via the existing
 * footprintFromBounds, flagged `method: 'aabb'`.
 */
import * as THREE from 'three'
import { footprintFromBounds, type FacilityKind, type ModelFootprint } from '../context-suppression'
import { normalizedToLatLon } from '../geo-math'
import type { Footprint, FootprintMethod, Pt } from './project-footprint'

export interface MapFootprint {
  /** Outer rings for suppression (holes are not needed to hide OSM). */
  footprints: ModelFootprint[]
  /** Every ring (outers + holes) as [lon, lat] pairs, closed. */
  rings4326: Array<Array<[number, number]>>
  areaM2: number
  method: FootprintMethod
}

type ToNormalized = (worldX: number, worldZ: number) => { x: number; y: number }

function ringToMap(ring: ReadonlyArray<Pt>, toN: ToNormalized): THREE.Vector2[] {
  return ring.map((p) => {
    const n = toN(p.x, p.y)
    return new THREE.Vector2(n.x, n.y)
  })
}

function to4326(poly: ReadonlyArray<{ x: number; y: number }>): Array<[number, number]> {
  const out = poly.map((p): [number, number] => {
    const ll = normalizedToLatLon(p.x, p.y)
    return [ll.lon, ll.lat]
  })
  if (out.length) out.push([out[0][0], out[0][1]])
  return out
}

export function footprintToMap(
  footprint: Footprint | null,
  bounds: { center: { x: number; y: number; z: number }; size: { x: number; y: number; z: number } },
  toNormalized: ToNormalized,
  kind: FacilityKind,
  marginN: number,
): MapFootprint {
  if (!footprint || footprint.method === 'aabb') {
    const box = footprintFromBounds(bounds, toNormalized, kind, marginN)
    return {
      footprints: [box],
      rings4326: [to4326(box.polygon)],
      areaM2: Math.abs(bounds.size.x * bounds.size.z),
      method: 'aabb',
    }
  }
  const outers = footprint.method === 'hull'
    ? [footprint.hull]
    : footprint.outline.filter((r) => signed(r) > 0)
  const all = footprint.method === 'hull' ? [footprint.hull] : footprint.outline
  return {
    footprints: outers.map((r) => ({ polygon: ringToMap(r, toNormalized), kind, marginN })),
    rings4326: all.map((r) => to4326(ringToMap(r, toNormalized))),
    areaM2: footprint.areaM2,
    method: footprint.method,
  }
}

function signed(r: ReadonlyArray<Pt>): number {
  let t = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) t += r[j].x * r[i].y - r[i].x * r[j].y
  return t / 2
}
