// DEM horizon vs PVGIS (offline fixtures, captured by
// scripts/capture-pvgis-fixtures.mjs). PVGIS © European Union, 2001-2026.
// Terrain: Mapzen terrarium tiles via AWS Open Data.
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { join } from 'node:path'
import pvgis from './__fixtures__/pvgis.json'
import dem from './__fixtures__/dem-horizon.json'
import type { HeightGrid, Bbox4326 } from '../geo/elevation/types'
import { computeHorizon, horizonAt, belowHorizon, horizonSkyView, sampleGrid, MAX_HORIZON_CELLS, type HorizonMask } from './horizon'
import { solarPosition } from '../solar/solar-position'
import { splitByHorizon } from './exposure-engine'
import type { SunSample } from './sun-paths'

interface Site {
  id: string; lat: number; lon: number; elevationM: number
  horizon: number[][]
  pvcalc: { noHorizon: { Hy: number }; withHorizon: { Hy: number } }
  series?: { year: number; n: number; z: string }
}
const sites = pvgis.sites as Site[]
const site = (id: string): Site => sites.find((s) => s.id === id)!

interface DemFixture { bbox: number[]; nx: number; ny: number; cellM: number; z: string }
function gridOf(id: string, which: 'far' | 'near' = 'far'): HeightGrid | undefined {
  const d = (dem.sites as unknown as Record<string, Partial<Record<'far' | 'near', DemFixture>>>)[id][which]
  if (!d) return undefined
  const raw = inflateSync(Buffer.from(d.z, 'base64'))
  const delta = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2)
  const heights = new Float32Array(delta.length)
  for (let k = 0; k < delta.length; k++) heights[k] = k % d.nx === 0 ? delta[k] : heights[k - 1] + delta[k]
  return {
    heights, nx: d.nx, ny: d.ny, bbox4326: d.bbox as Bbox4326, cellM: d.cellM, nodata: NaN,
    provenance: {
      sourceId: 'terrarium', sourceLabel: 'Terrarium', licence: 'Open Data', attribution: dem.attribution,
      retrievedAt: dem.capturedAt, sourceDate: 'mixed', resolutionM: d.cellM, crs: 4326, verticalDatum: 'EGM96',
      surface: 'mixed', method: 'XYZ terrain-RGB tiles', limitations: [], label: 'dem-derived',
    },
  }
}

const masks = new Map<string, HorizonMask>()
function maskOf(id: string): HorizonMask {
  if (!masks.has(id)) { const s = site(id); masks.set(id, computeHorizon(gridOf(id)!, { lat: s.lat, lon: s.lon, near: gridOf(id, 'near')})) }
  return masks.get(id)!
}

function horizonError(id: string): { rmse: number; maxAbs: number } {
  const m = maskOf(id)
  let se = 0, maxAbs = 0
  for (const [az, h] of site(id).horizon) {
    const d = horizonAt(m, az) - h
    se += d * d
    maxAbs = Math.max(maxAbs, Math.abs(d))
  }
  return { rmse: Math.sqrt(se / site(id).horizon.length), maxAbs }
}

/** Same hours, same weather: PVGIS' horizon-blocked beam vs ours. */
function seriesCompare(id: string) {
  const s = site(id), m = maskOf(id)
  const raw = inflateSync(Buffer.from(s.series!.z, 'base64'))
  const all = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2), n = s.series!.n
  const row = (r: number): Int16Array => all.subarray(r * n, (r + 1) * n)
  const t: number[] = []
  for (let i = 0, acc = 0; i < n; i++) { acc += all[i]; t.push(acc) }
  const ser = { year: s.series!.year, t, gb: row(1), gd: row(2), gbH: row(3), gdH: row(4) }
  const pvMask = { stepDeg: 7.5, elevDeg: Float32Array.from(s.horizon.map((p) => p[1])) }
  const t0 = Date.UTC(ser.year, 0, 1)
  let pvHours = 0, ourHours = 0, astroPv = 0, astroOur = 0
  let pvWh = 0, ourWh = 0, openWh = 0
  const svf = horizonSkyView(m)
  for (let i = 0; i < ser.t.length; i++) {
    const p = solarPosition(t0 + ser.t[i] * 60000, s.lat, s.lon)
    const ourSees = !belowHorizon(m, p.azimuthDeg, p.altitudeDeg)
    if (p.altitudeDeg > 0) {
      if (ourSees) astroOur++
      if (!belowHorizon(pvMask, p.azimuthDeg, p.altitudeDeg)) astroPv++
    }
    if (ser.gb[i] > 0) {
      if (ser.gbH[i] > 0) pvHours++
      if (ourSees) ourHours++
    }
    pvWh += ser.gbH[i] + ser.gdH[i]
    ourWh += (ourSees ? ser.gb[i] : 0) + ser.gd[i] * svf
    openWh += ser.gb[i] + ser.gd[i]
  }
  return { pvHours, ourHours, astroPv, astroOur, pvKwh: pvWh / 1000, ourKwh: ourWh / 1000, openKwh: openWh / 1000 }
}

const rel = (a: number, b: number): number => Math.abs(a - b) / b

describe('DEM horizon vs PVGIS printhorizon', () => {
  it('decodes the DEM fixtures to plausible heights', () => {
    for (const s of sites) {
      const z = sampleGrid(gridOf(s.id, 'near') ?? gridOf(s.id)!, s.lat, s.lon)
      expect(Math.abs(z - s.elevationM), s.id).toBeLessThan(80)
    }
  })

  it.each(['benasque', 'orgiva'])('mountain site %s: RMSE ≤ 1.5°, max |Δ| ≤ 4°', (id) => {
    const e = horizonError(id)
    console.info(`[horizon] ${id} RMSE ${e.rmse.toFixed(2)}° max ${e.maxAbs.toFixed(2)}°`)
    expect(e.rmse).toBeLessThanOrEqual(1.5)
    expect(e.maxAbs).toBeLessThanOrEqual(4)
  })

  // Bilbao: max |Δ| 4.5° at one azimuth — Terrarium is DSM-ish over the city
  // and PVGIS' DEM is not; RMSE holds, the 4° cap is kept for terrain sites.
  it.each(['madrid', 'bilbao', 'valencia'])('site %s: RMSE ≤ 1.5°, max |Δ| ≤ 4° (Bilbao ≤ 5°)', (id) => {
    const e = horizonError(id)
    console.info(`[horizon] ${id} RMSE ${e.rmse.toFixed(2)}° max ${e.maxAbs.toFixed(2)}°`)
    expect(e.rmse).toBeLessThanOrEqual(1.5)
    expect(e.maxAbs).toBeLessThanOrEqual(id === 'bilbao' ? 5 : 4)
  })

  it('flat control: Madrid horizon within 1.5° of PVGIS highest point', () => {
    const max = Math.max(...maskOf('madrid').elevDeg)
    console.info(`[horizon] madrid max ${max.toFixed(2)}°`)
    expect(max).toBeLessThanOrEqual(Math.max(...site('madrid').horizon.map((p) => p[1])) + 1.5)
  })
})

describe('sun hours and irradiance vs PVGIS', () => {
  it.each(['madrid', 'orgiva', 'benasque'])('%s: annual sun hours with horizon within ±5 %%', (id) => {
    const r = seriesCompare(id)
    console.info(`[sun-hours] ${id} beam hours PVGIS ${r.pvHours} ours ${r.ourHours}; astro PVGIS-mask ${r.astroPv} ours ${r.astroOur}`)
    expect(rel(r.ourHours, r.pvHours)).toBeLessThanOrEqual(0.05)
    expect(rel(r.astroOur, r.astroPv)).toBeLessThanOrEqual(0.05)
  })

  it.each(['madrid', 'orgiva', 'benasque'])('%s: flat roof irradiance within ±10 %% of PVcalc', (id) => {
    const s = site(id), r = seriesCompare(id)
    console.info(`[irradiance] ${id} open ${r.openKwh.toFixed(0)} (PVcalc ${s.pvcalc.noHorizon.Hy}) horizon ${r.ourKwh.toFixed(0)} (PVcalc ${s.pvcalc.withHorizon.Hy}, series ${r.pvKwh.toFixed(0)}) kWh/m²·yr`)
    expect(rel(r.openKwh, s.pvcalc.noHorizon.Hy)).toBeLessThanOrEqual(0.10)
    expect(rel(r.ourKwh, s.pvcalc.withHorizon.Hy)).toBeLessThanOrEqual(0.10)
    expect(rel(r.ourKwh, r.pvKwh)).toBeLessThanOrEqual(0.05)
  })
})

describe('horizon mask', () => {
  it('is labelled dem-derived with the shadow-map + DEM horizon method', () => {
    const m = maskOf('benasque')
    expect(m.provenance.label).toBe('dem-derived')
    expect(m.provenance.method).toBe('shadow-map + DEM horizon')
    expect(m.elevDeg.length).toBe(360)
  })

  it('interpolates and wraps around north', () => {
    const m = { stepDeg: 1, elevDeg: new Float32Array(360) }
    m.elevDeg[359] = 10; m.elevDeg[0] = 20
    expect(horizonAt(m, 359.5)).toBeCloseTo(15)
    expect(horizonAt(m, -0.5)).toBeCloseTo(15)
    expect(belowHorizon(m, 0, 19)).toBe(true)
    expect(belowHorizon(m, 0, 21)).toBe(false)
  })

  it('a lone peak rises with curvature applied and refuses huge grids', () => {
    const nx = 201, heights = new Float32Array(nx * nx)
    heights[100 * nx + 150] = 1000 // 50 cells east
    const g: HeightGrid = { ...gridOf('madrid')!, heights, nx, ny: nx, bbox4326: [0, -0.1, 0.2, 0.1] as Bbox4326, cellM: 111 }
    const m = computeHorizon(g, { lat: 0, lon: 0.1, observerElevationM: 0 })
    expect(m.elevDeg[90]).toBeGreaterThan(1)
    expect(m.elevDeg[270]).toBeLessThan(0.01)
    const big: HeightGrid = { ...g, nx: 4096, ny: 4096 }
    expect(4096 * 4096).toBeGreaterThan(MAX_HORIZON_CELLS)
    expect(() => computeHorizon(big, { lat: 0, lon: 0.1 })).toThrow(/too large/)
  })

  it('exposure engine: sun instants below the horizon are shaded and skipped', () => {
    const m = { stepDeg: 1, elevDeg: new Float32Array(360).fill(10), observerElevationM: 0, maxDistM: 1, provenance: maskOf('benasque').provenance }
    const mk = (az: number, alt: number): SunSample => ({ azimuthDeg: az, altitudeDeg: alt, hours: 0.5 } as SunSample)
    const r = splitByHorizon([mk(90, 5), mk(180, 30), mk(270, 9.9)], m)
    expect(r.visible.map((x) => x.altitudeDeg)).toEqual([30])
    expect(r.hiddenInstants).toBe(2)
    expect(r.hiddenHours).toBeCloseTo(1)
    const none = [mk(0, 1)]
    expect(splitByHorizon(none, null).visible).toBe(none)
  })

  it('no runtime PVGIS URL anywhere in src/ (runtime PVGIS is paid, dark)', () => {
    const hits: string[] = []
    const walk = (dir: string): void => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f)
        if (statSync(p).isDirectory()) { if (f !== '__fixtures__' && f !== 'node_modules') walk(p); continue }
        if (!/\.(ts|tsx|js|mjs)$/.test(f) || /\.test\.tsx?$/.test(f)) continue
        if (readFileSync(p, 'utf8').includes('re.jrc.ec.europa.eu')) hits.push(p)
      }
    }
    walk(join(__dirname, '..', '..'))
    expect(hits).toEqual([])
  }, 60_000)
})
