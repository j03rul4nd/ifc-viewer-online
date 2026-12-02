import { describe, it, expect } from 'vitest'
import type { HeightGrid, Provenance } from '../geo/elevation/types'
import type { FloodOfficialResult } from '../geo/flood-official/snczi'
import type { GswResult } from '../geo/flood-official/jrc-gsw'
import type { HorizonMask } from '../solar-analysis/horizon'
import { buildSiteReport, SECTION_IDS, SITE_REPORT_JSON_SCHEMA, SITE_REPORT_SCHEMA, siteReportPset, sunHoursWithHorizon, validateSiteReport, type SiteReportInput } from './model'
import { parseCsv, siteReportCsv, SITE_REPORT_CSV_HEADER } from './csv'
import { runTerrain, autoInterval, profileLine } from './terrain-run'
import { loadSiteProject, saveSiteProject, siteProjectKey, applySitePsetOverlay, type KvBackend } from './project-store'
import { useSitePsetOverlay } from './pset-overlay'
import { composeSiteReport, textKey, type CanvasLike } from '../report/site-report-pdf'
import { roofSun, type RoofInput } from './roof-sun'

const ROOF: RoofInput = { guid: '1roofGuid0000000000000', name: 'Roof', ifcClass: 'IFCROOF', planes: [{ e: 0, n: -Math.sin(Math.PI / 6), u: Math.cos(Math.PI / 6), areaM2: 100 }] }

const AT = new Date('2026-12-01T10:00:00Z')
const prov = (over: Partial<Provenance> = {}): Provenance => ({
  sourceId: 'ign-mdt', sourceLabel: 'IGN MDT', licence: 'CC BY 4.0', attribution: '© IGN', retrievedAt: AT.toISOString(),
  sourceDate: '2015-2021', resolutionM: 5, crs: 25830, verticalDatum: 'REDNAP', surface: 'DTM', method: 'WCS GetCoverage',
  limitations: [], label: 'official', ...over,
})

// A plane rising 10 % to the east, 200 × 200 m around Paiporta.
const LAT = 39.4285, LON = -0.4175
function planeGrid(): HeightGrid {
  const nx = 100, ny = 100
  const dLon = 200 / (111_320 * Math.cos((LAT * Math.PI) / 180)), dLat = 200 / 110_574
  const bbox: [number, number, number, number] = [LON - dLon / 2, LAT - dLat / 2, LON + dLon / 2, LAT + dLat / 2]
  const h = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = 20 + (i + 0.5) * 2 * 0.1
  return { heights: h, nx, ny, bbox4326: bbox, cellM: 2, nodata: NaN, provenance: prov() }
}
function square(halfM: number): Array<Array<[number, number]>> {
  const dLon = halfM / (111_320 * Math.cos((LAT * Math.PI) / 180)), dLat = halfM / 110_574
  return [[[LON - dLon, LAT - dLat], [LON + dLon, LAT - dLat], [LON + dLon, LAT + dLat], [LON - dLon, LAT + dLat]]]
}

const floodProv = prov({ sourceId: 'snczi', sourceLabel: 'SNCZI', crs: 4326, resolutionM: 1, verticalDatum: 'unknown', surface: 'mixed', method: 'WMS GetMap + GetFeatureInfo' })
const flood: FloodOfficialResult = {
  status: 'ok', rows: [{
    period: 'T100', layer: 'x', hit: true, areaM2: 400, pctFootprint: 100, plotAreaM2: 900, plotPct: 80,
    depthBuilding: { medianM: 0.6, maxM: 0.8, nWithData: 20, nSampled: 25 }, depthPlot: { medianM: 0.7, maxM: 1.4, nWithData: 25, nSampled: 25 },
  }],
  plotBbox4326: null, footprintAreaM2: 400, cellM: 1, grid: null, provenance: floodProv,
}
const gsw: GswResult = { status: 'ok', maxPct: 12, meanPct: 3, samples: 10, zoom: 12, provenance: prov({ sourceId: 'jrc', sourceLabel: 'JRC GSW', label: 'observed', limitations: ['Surface water seen by satellite, not flood hazard'] }) }
const mask: HorizonMask = { stepDeg: 1, elevDeg: new Float32Array(360).fill(2), observerElevationM: 22, maxDistM: 20000, provenance: prov({ sourceId: 'dem-horizon', method: 'shadow-map + DEM horizon', label: 'dem-derived' }) }

function input(over: Partial<SiteReportInput> = {}): SiteReportInput {
  const rings = square(10)
  return {
    createdAt: AT, appVersion: '2.0.0',
    model: { name: 'Paiporta.ifc', siteGuid: '2O2Fr$t4X7Zf8NOew3FLOH', georef: { lat: LAT, lon: LON, source: 'manual' } },
    inputs: { platformZ: 30, profileBearingDeg: 90, profileLengthM: 120, demSourceId: 'ign-mdt' },
    footprint: { polygon4326: rings, areaM2: 400, method: 'projected-outline' },
    terrain: runTerrain(planeGrid(), rings, { platformZ: 30, bearingDeg: 90, lengthM: 120 }),
    floodOfficial: { flood, gsw },
    solar: { mask, lat: LAT, lon: LON, year: 2025 },
    simulated: { flood: false, hazard: false },
    ...over,
  }
}
const val = (r: ReturnType<typeof buildSiteReport>, sec: keyof typeof r.sections, metric: string) => r.sections[sec].rows.find((x) => x.metric === metric)?.value

describe('site report model', () => {
  it('builds every section with provenance and validates', () => {
    const r = buildSiteReport(input())
    expect(r.schema).toBe(SITE_REPORT_SCHEMA)
    expect(validateSiteReport(r)).toEqual([])
    for (const id of SECTION_IDS) {
      const s = r.sections[id]
      expect(r.sources[s.prov]).toBeTruthy()
      for (const row of s.rows) {
        const p = r.sources[row.prov]
        expect(p.sourceLabel && p.method && p.label && p.verticalDatum && typeof p.resolutionM === 'number' && p.crs).toBeTruthy()
      }
    }
  })

  it('terrain numbers follow the plane (10 % slope, cut/fill at the given level)', () => {
    const r = buildSiteReport(input())
    const t = r.sections.terrain
    expect(t.status).toBe('ok')
    expect(val(r, 'terrain', 'slope_mean') as number).toBeCloseTo(Math.atan(0.1) * 180 / Math.PI, 1)
    expect(val(r, 'terrain', 'platform_z')).toBe(30)
    const mean = val(r, 'terrain', 'terrain_mean_z') as number
    expect(mean).toBeGreaterThan(29); expect(mean).toBeLessThan(31)
    expect(val(r, 'terrain', 'aspect_E_area') as number).toBe(0)
    expect((val(r, 'terrain', 'aspect_W_area') as number)).toBeGreaterThan(300)
    expect(val(r, 'terrain', 'profile_length') as number).toBeCloseTo(120, 0)
    expect(val(r, 'terrain', 'profile_gain') as number).toBeCloseTo(12, 0)
    expect(t.profile!.samples.length).toBeLessThanOrEqual(201)
    expect(t.contours!.type).toBe('FeatureCollection')
    expect(t.contours!.features.length).toBeGreaterThan(5)
    expect(r.sources[t.prov].sourceLabel).toBe('IGN MDT')
    expect(r.sources[t.rows.find((x) => x.metric === 'slope_mean')!.prov].label).toBe('dem-derived')
  })

  it('official flood: building median/max, n with data / n sampled, plot max; JRC observed', () => {
    const r = buildSiteReport(input())
    expect(val(r, 'floodOfficial', 'T100_hit')).toBe(true)
    expect(val(r, 'floodOfficial', 'T100_building_depth_median')).toBe(0.6)
    expect(val(r, 'floodOfficial', 'T100_building_depth_max')).toBe(0.8)
    expect(val(r, 'floodOfficial', 'T100_building_depth_points_with_data')).toBe(20)
    expect(val(r, 'floodOfficial', 'T100_building_depth_points_sampled')).toBe(25)
    expect(val(r, 'floodOfficial', 'T100_plot_depth_max')).toBe(1.4)
    const jrc = r.sections.floodOfficial.rows.find((x) => x.metric === 'jrc_occurrence_max')!
    expect(r.sources[jrc.prov].label).toBe('observed')
    expect(r.sources[r.sections.floodOfficial.prov].label).toBe('official')
  })

  it('outside coverage stays "no data", never 0', () => {
    const r = buildSiteReport(input({ floodOfficial: { flood: { ...flood, status: 'no-data', reason: 'outside-coverage', rows: [] }, gsw: null } }))
    expect(r.sections.floodOfficial.status).toBe('no-data')
    expect(r.sections.floodOfficial.reason).toBe('outside-coverage')
    expect(r.sections.floodOfficial.rows).toEqual([])
  })

  it('simulations are "not run", labelled simulated, with flags off', () => {
    const r = buildSiteReport(input())
    for (const id of ['floodSimulated', 'hazardSimulated'] as const) {
      expect(r.sections[id].status).toBe('not-run')
      expect(r.sections[id].reason).toBe('flag-off')
      expect(r.sources[r.sections[id].prov].label).toBe('simulated')
    }
  })

  it('solar: horizon reduces sun hours; a flat mask keeps them', () => {
    const r = buildSiteReport(input())
    const astro = val(r, 'solar', 'sun_hours_astronomical') as number
    const withH = val(r, 'solar', 'sun_hours_with_horizon') as number
    expect(astro).toBeGreaterThan(4300); expect(astro).toBeLessThan(4500)
    expect(withH).toBeLessThan(astro)
    const flat = sunHoursWithHorizon({ stepDeg: 1, elevDeg: new Float32Array(360).fill(-1) }, LAT, LON, 2025)
    expect(flat.withHorizon).toBe(flat.astronomical)
    expect(r.sections.solar.horizon!.elevDeg).toHaveLength(360)
  })

  it('errors and missing inputs still carry provenance', () => {
    const r = buildSiteReport(input({ terrain: { error: 'WCS 503' }, solar: { error: 'timeout' }, floodOfficial: null }))
    expect(validateSiteReport(r)).toEqual([])
    expect(r.sections.terrain.status).toBe('error')
    expect(r.sections.solar.status).toBe('error')
    expect(r.sections.floodOfficial.status).toBe('not-run')
  })

  it('validator rejects a section without provenance and a simulated section labelled official', () => {
    const r = JSON.parse(JSON.stringify(buildSiteReport(input())))
    r.sections.terrain.rows[0].prov = 999
    expect(validateSiteReport(r).some((e) => e.includes('no provenance'))).toBe(true)
    const r2 = JSON.parse(JSON.stringify(buildSiteReport(input())))
    r2.sources[r2.sections.floodSimulated.prov].label = 'official'
    expect(validateSiteReport(r2).some((e) => e.includes('simulated'))).toBe(true)
  })

  it('JSON survives a round trip and matches the schema shape', () => {
    const r = buildSiteReport(input())
    const back = JSON.parse(JSON.stringify(r))
    expect(validateSiteReport(back)).toEqual([])
    expect(SITE_REPORT_JSON_SCHEMA.properties.schema.const).toBe(SITE_REPORT_SCHEMA)
    expect([...SITE_REPORT_JSON_SCHEMA.properties.sections.required]).toEqual([...SECTION_IDS])
    for (const k of SITE_REPORT_JSON_SCHEMA.required) expect(back).toHaveProperty(k)
  })

  it('pset: site summary on IfcSite (metadata unlabelled), sun on each roof GUID', () => {
    const r = buildSiteReport(input({ solarRoofs: roofSun([ROOF], mask, LAT, LON, 2025, null) }))
    const ps = siteReportPset(r)
    const site = ps[r.meta.model.siteGuid!]
    expect(site.find((p) => p.name === 'FloodZoneT100')).toMatchObject({ value: true, label: 'official' })
    expect(site.find((p) => p.name === 'SunHoursWithHorizon')!.label).toBe('dem-derived')
    expect(site.find((p) => p.name === 'DemSource')!.label).toBeNull()
    expect(site.find((p) => p.name === 'ReportDate')!.label).toBeNull()
    expect(ps[ROOF.guid].map((p) => p.name)).toContain('RoofSunHoursWithTerrain')
  })

  it('sun per roof: terrain lowers hours and irradiation; method says what ran', () => {
    const res = roofSun([ROOF, { ...ROOF, guid: 'north', planes: [{ e: 0, n: Math.sin(0.5), u: Math.cos(0.5), areaM2: 50 }] }], { stepDeg: 1, elevDeg: new Float32Array(360).fill(10) }, LAT, LON, 2025, null)
    const [south, north] = res.roofs
    expect(south.sunHoursTerrain).toBeLessThan(south.sunHoursOpen)
    expect(south.kWhM2Terrain).toBeLessThan(south.kWhM2Open)
    expect(south.kWhM2Open).toBeGreaterThan(north.kWhM2Open)
    expect(south.azimuthDeg).toBeCloseTo(180, 0)
    expect(south.tiltDeg).toBeCloseTo(30, 0)
    expect(res.method).toMatch(/clear sky/)
    expect(res.limitations.join(' ')).toMatch(/No shading by the building/)
    const r = buildSiteReport(input({ solarRoofs: res }))
    expect(validateSiteReport(r)).toEqual([])
    const row = r.sections.solarRoofs.rows.find((x) => x.metric === 'roof_sun_hours_terrain' && x.guid === ROOF.guid)!
    expect(r.sources[row.prov].method).toBe(res.method)
    expect(r.sources[r.sections.solar.prov].method).toMatch(/^DEM horizon mask/)
  })

  it('every provenance text and metric of a full report has a translation key (es)', async () => {
    const es = (await import('../../locales/es/geo.json')).default as { siteReport: { txt: Record<string, string>; m: Record<string, string> } }
    const r = buildSiteReport(input({ solarRoofs: roofSun([ROOF], mask, LAT, LON, 2025, null) }))
    const texts = new Set<string>()
    for (const p of r.sources) { texts.add(p.method); p.limitations.forEach((l) => texts.add(l)) }
    for (const s of texts) {
      if (['WCS GetCoverage', 'WMS GetMap + GetFeatureInfo', 'shadow-map + DEM horizon', 'Surface water seen by satellite, not flood hazard'].includes(s) && !es.siteReport.txt[textKey(s).key.slice(15)]) continue // test fixtures
      const k = textKey(s).key.replace('siteReport.txt.', '')
      expect(es.siteReport.txt[k], s).toBeTruthy()
    }
    for (const id of SECTION_IDS) for (const row of r.sections[id].rows) {
      const m = row.metric.replace(/^(T10|T100|T500|MarinaT100)_/, '').replace(/^aspect_[A-Z]+_area$/, 'aspect_area')
      expect(es.siteReport.m[m], row.metric).toBeTruthy()
    }
  })

  it('helpers: auto interval and profile line', () => {
    expect(autoInterval(10, 20)).toBe(0.5)
    expect(autoInterval(0, 300)).toBe(20)
    const [a, b] = profileLine(square(10), 90, 100)
    expect(a[1]).toBeCloseTo(b[1], 9)
    expect(b[0]).toBeGreaterThan(a[0])
  })
})

describe('site report CSV', () => {
  it('long format: header, one row per metric, provenance on every row', () => {
    const r = buildSiteReport(input())
    const rows = parseCsv(siteReportCsv(r))
    expect(rows[0]).toEqual([...SITE_REPORT_CSV_HEADER])
    const body = rows.slice(1)
    const expected = SECTION_IDS.reduce((n, id) => n + Math.max(1, r.sections[id].rows.length), 0)
    expect(body).toHaveLength(expected)
    for (const row of body) {
      expect(row).toHaveLength(SITE_REPORT_CSV_HEADER.length)
      expect(['official', 'observed', 'dem-derived', 'simulated']).toContain(row[5])
      expect(row[6]).not.toBe('')
    }
    const sim = body.filter((x) => x[0] === 'floodSimulated')
    expect(sim).toHaveLength(1)
    expect(sim[0][2]).toBe('not-run: flag-off')
    expect(sim[0][5]).toBe('simulated')
    expect(body.find((x) => x[1] === 'T100_hit')![2]).toBe('true')
  })
})

describe('site report project store', () => {
  const memKv = (): KvBackend & { m: Map<string, unknown> } => {
    const m = new Map<string, unknown>()
    return { m, get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)) }, delete: async (k) => { m.delete(k) } }
  }
  it('saves and restores report, DEM choice and inputs', async () => {
    const kv = memKv()
    const r = buildSiteReport(input())
    const key = siteProjectKey('Paiporta.ifc', r.meta.model.siteGuid)
    expect(await saveSiteProject({ key, savedAt: r.meta.createdAt, report: r, dem: { id: 'ign-mdt' }, inputs: { platformZ: 30, bearingDeg: 90, lengthM: 120 } }, kv)).toBe(true)
    const back = await loadSiteProject(key, kv)
    expect(back!.dem).toEqual({ id: 'ign-mdt' })
    expect(back!.inputs.platformZ).toBe(30)
    expect(back!.report).toEqual(JSON.parse(JSON.stringify(r)))
    expect(await loadSiteProject('other', kv)).toBeNull()
  })
  it('refuses a stored report that no longer validates', async () => {
    const kv = memKv()
    kv.m.set('k', { key: 'k', report: { schema: 'nope' } })
    expect(await loadSiteProject('k', kv)).toBeNull()
  })
  it('overlay: Pset on the IfcSite GUID', () => {
    const r = buildSiteReport(input())
    applySitePsetOverlay(r)
    expect(useSitePsetOverlay.getState().byGuid[r.meta.model.siteGuid!].length).toBeGreaterThan(5)
  })
})

describe('site report PDF', () => {
  const fakeCanvas = (w: number, h: number): CanvasLike => {
    const ctx = new Proxy({} as Record<string | symbol, unknown>, {
      get: (o, k) => (k === 'measureText' ? (s: string) => ({ width: s.length * 10 }) : k in o ? o[k] : () => undefined),
      set: (o, k, v) => { o[k] = v; return true },
    }) as unknown as CanvasRenderingContext2D
    return { width: w, height: h, getContext: () => ctx, toBlob: (cb) => cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' })) }
  }
  it('produces a valid PDF with a simulated page and the sources', async () => {
    const r = buildSiteReport(input())
    const blob = await composeSiteReport({ report: r, locale: 'en', t: (k, v) => (v && 'defaultValue' in v ? String(v.defaultValue) : k), makeCanvas: fakeCanvas })
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(text).toMatch(/startxref\s+\d+/)
    const pages = (text.match(/\/Type\s*\/Page[^s]/g) ?? []).length
    expect(pages).toBeGreaterThanOrEqual(6)
    const hex = (x: string) => Array.from(x, (c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase()
    expect(text).toContain(hex('siteReport.simulatedTitle'))
    expect(text).toContain(hex('SNCZI'))
    expect(text).toContain(hex('JRC GSW'))
  })
})
