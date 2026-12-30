// ─── site-report/roof-sun ─────────────────────────────────────────────────────
// Sun on each roof, by GUID, with and without the far terrain (DEM horizon).
// Per roof: its upward faces grouped into planes (normal in east/north/up,
// area). Hourly over a year: sun position (NOAA), irradiance from the site's
// typical sky (NASA POWER monthly-hourly means) when cached, else Ineichen–Perez
// clear sky; beam × cos θ where the sun is above the plane and — "with
// terrain" — above the DEM horizon; isotropic diffuse × (1 + cos β)/2, times
// the horizon's sky view "with terrain". No building or neighbour shading:
// the method text says so. Pure, worker-safe.

import { solarPosition } from '../solar/solar-position'
import { clearSkyIrradiance } from '../solar-analysis/irradiance'
import { skyAt, type TypicalSky } from '../solar-analysis/climate'
import { belowHorizon, horizonSkyView, type HorizonMask } from '../solar-analysis/horizon'

export interface RoofPlane {
  /** Unit normal: east, north, up. */
  e: number
  n: number
  u: number
  areaM2: number
}

export interface RoofInput {
  guid: string
  name: string
  ifcClass: string
  planes: RoofPlane[]
}

export interface RoofSun {
  guid: string
  name: string
  ifcClass: string
  areaM2: number
  tiltDeg: number
  azimuthDeg: number
  sunHoursOpen: number
  sunHoursTerrain: number
  kWhM2Open: number
  kWhM2Terrain: number
}

export interface RoofSunResult {
  roofs: RoofSun[]
  sky: 'observed-typical' | 'clear-sky'
  method: string
  limitations: string[]
}

const DEG = Math.PI / 180

export function roofSun(roofs: RoofInput[], mask: Pick<HorizonMask, 'stepDeg' | 'elevDeg'>, lat: number, lon: number, year: number, sky: TypicalSky | null, elevationM = 0): RoofSunResult {
  const svf = horizonSkyView(mask)
  const acc = roofs.map((r) => ({ area: r.planes.reduce((a, p) => a + p.areaM2, 0), hO: 0, hT: 0, whO: 0, whT: 0 }))
  const t0 = Date.UTC(year, 0, 1, 0, 30)
  const t1 = Date.UTC(year + 1, 0, 1)
  for (let t = t0; t < t1; t += 3_600_000) {
    const p = solarPosition(t, lat, lon)
    if (p.altitudeDeg <= 0) continue
    const doy = Math.floor((t - Date.UTC(year, 0, 1)) / 86_400_000) + 1
    const irr = sky ? skyAt(sky, t) : clearSkyIrradiance(p.altitudeDeg, { dayOfYear: doy, elevationM })
    const blocked = belowHorizon(mask, p.azimuthDeg, p.altitudeDeg)
    const ca = Math.cos(p.altitudeDeg * DEG)
    const se = ca * Math.sin(p.azimuthDeg * DEG), sn = ca * Math.cos(p.azimuthDeg * DEG), su = Math.sin(p.altitudeDeg * DEG)
    roofs.forEach((r, i) => {
      const a = acc[i]
      if (!a.area) return
      let lit = 0, beam = 0, diff = 0
      for (const pl of r.planes) {
        const c = pl.e * se + pl.n * sn + pl.u * su
        const w = pl.areaM2 / a.area
        if (c > 0) { lit += w; beam += w * irr.dni * c }
        diff += w * irr.dhi * (1 + pl.u) / 2
      }
      a.hO += lit
      a.whO += beam + diff
      if (!blocked) { a.hT += lit; a.whT += beam }
      a.whT += diff * svf
    })
  }
  const out: RoofSun[] = roofs.map((r, i) => {
    const a = acc[i]
    let e = 0, n = 0, u = 0
    for (const p of r.planes) { e += p.e * p.areaM2; n += p.n * p.areaM2; u += p.u * p.areaM2 }
    const len = Math.hypot(e, n, u) || 1
    const tilt = Math.acos(Math.max(-1, Math.min(1, u / len))) / DEG
    const az = ((Math.atan2(e, n) / DEG) + 360) % 360
    const r1 = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d
    return {
      guid: r.guid, name: r.name, ifcClass: r.ifcClass, areaM2: r1(a.area), tiltDeg: r1(tilt), azimuthDeg: tilt < 1 ? 0 : r1(az),
      sunHoursOpen: Math.round(a.hO), sunHoursTerrain: Math.round(a.hT), kWhM2Open: r1(a.whO / 1000), kWhM2Terrain: r1(a.whT / 1000),
    }
  })
  const skyText = sky ? 'typical sky (NASA POWER monthly-hourly means)' : 'Ineichen–Perez clear sky, Linke 3'
  return {
    roofs: out,
    sky: sky ? 'observed-typical' : 'clear-sky',
    method: `Per-roof planes from IFC geometry; hourly sun positions ${year}; ${skyText}; DEM horizon blocks the beam and scales the isotropic diffuse by its sky view`,
    limitations: [
      'No shading by the building itself or by neighbouring buildings',
      sky ? 'Typical-sky means, not a specific year' : 'Clear sky: an upper bound, clouds not counted',
      'Reflected light from the ground not counted',
    ],
  }
}

/**
 * One entry per roof GUID. A roof often reaches us as several items with the
 * same GUID (an IfcRoof and its aggregated slabs mapped to the parent, or
 * one element split over several fragments): their planes are pooled, the
 * planes with the same normal summed. Order: largest roof first.
 */
export function mergeRoofsByGuid(list: RoofInput[]): RoofInput[] {
  const out = new Map<string, { r: RoofInput; planes: Map<string, RoofPlane> }>()
  for (const r of list) {
    let g = out.get(r.guid)
    if (!g) { g = { r: { ...r, planes: [] }, planes: new Map() }; out.set(r.guid, g) }
    if (r.ifcClass === 'IFCROOF') g.r.ifcClass = 'IFCROOF'
    if (!g.r.name && r.name) g.r.name = r.name
    for (const p of r.planes) {
      const k = `${Math.round(p.e * 20)},${Math.round(p.n * 20)},${Math.round(p.u * 20)}`
      const q = g.planes.get(k)
      if (q) q.areaM2 += p.areaM2
      else g.planes.set(k, { ...p })
    }
  }
  const area = (r: RoofInput): number => r.planes.reduce((s, p) => s + p.areaM2, 0)
  return [...out.values()].map(({ r, planes }) => ({ ...r, planes: [...planes.values()] })).sort((x, y) => area(y) - area(x))
}

/** Number of distinct roofs (GUIDs) in the solarRoofs rows — each roof has several rows. */
export function roofCount(rows: ReadonlyArray<{ guid?: string }>): number {
  return new Set(rows.map((r) => r.guid ?? '-')).size
}
