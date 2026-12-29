// ─── site-report/model ────────────────────────────────────────────────────────
// The site report as data (ADR D-343, schema `ifcvo.site-report/1`): terrain,
// official flood, simulated flood/hazard, solar with the DEM horizon. Every
// row points at a provenance record (source, date, resolution, CRS, vertical
// datum, method, limitations, label), so a number in the JSON, the CSV or the
// PDF can always say what it rests on. Pure, worker-safe, no DOM.

import type { Provenance, ProvenanceLabel } from '../geo/elevation/types'
import type { CutFill } from '../geo/analysis/cut-fill'
import type { Profile } from '../geo/analysis/profile'
import type { SlopeStats } from '../geo/analysis/slope-aspect'
import type { ContourCollection } from '../geo/analysis/contours'
import type { FloodOfficialResult, FloodRow, DepthStats } from '../geo/flood-official/snczi'
import type { GswResult } from '../geo/flood-official/jrc-gsw'
import { ASPECT_BINS } from '../geo/analysis/slope-aspect'
import { solarPosition } from '../solar/solar-position'
import { belowHorizon, horizonSkyView, type HorizonMask } from '../solar-analysis/horizon'
import type { RoofSunResult } from './roof-sun'

export const SITE_REPORT_SCHEMA = 'ifcvo.site-report/1' as const
export const PROVENANCE_LABELS: readonly ProvenanceLabel[] = ['official', 'observed', 'dem-derived', 'simulated']

export type FootprintMethod = 'aabb' | 'projected-hull' | 'projected-outline'
export type FootprintBasis = 'ground-floor' | 'whole-plan' | 'bbox'
export type SectionId = 'terrain' | 'floodOfficial' | 'floodSimulated' | 'hazardSimulated' | 'solar' | 'solarRoofs'
export const SECTION_IDS: readonly SectionId[] = ['terrain', 'floodOfficial', 'floodSimulated', 'hazardSimulated', 'solar', 'solarRoofs']
export type SectionStatus = 'ok' | 'no-data' | 'not-run' | 'error'
export type Value = number | string | boolean | null

/** One reported number. `prov` indexes `SiteReport.sources`. */
export interface ReportRow {
  metric: string
  value: Value
  unit: string
  guid?: string
  prov: number
}

export interface ReportSection {
  status: SectionStatus
  /** Why there is no result (outside-coverage, service-unavailable, flag-off…). */
  reason?: string
  /** Index into `sources`: the section's main provenance. Always present. */
  prov: number
  rows: ReportRow[]
}

export interface TerrainSection extends ReportSection {
  /** Profile samples (d, z), downsampled to ≤ 200. */
  profile?: { line4326: [number, number][]; samples: Array<[number, number]> }
  /** Contours inside the analysis window, GeoJSON (lon/lat). */
  contours?: ContourCollection
}

export interface SolarSection extends ReportSection {
  /** Horizon elevation per azimuth step (degrees). */
  horizon?: { stepDeg: number; elevDeg: number[] }
}

export interface SiteReport {
  schema: typeof SITE_REPORT_SCHEMA
  meta: {
    createdAt: string
    appVersion: string
    model: { name: string; siteGuid: string | null; georef: { lat: number; lon: number; source: string } }
    inputs: { platformZ: number | null; profileBearingDeg: number; profileLengthM: number; demSourceId: string }
  }
  footprint: {
    polygon4326: Array<Array<[number, number]>>; areaM2: number; method: FootprintMethod; /** Why the projected footprint was not used. */ reason?: string
    /** What the outline is: the ground floor (structure in the lowest 1.5 m), the plan of the whole model, or its bounding box. */
    basis?: FootprintBasis
  }
  /** Deduplicated provenance records. */
  sources: Provenance[]
  sections: {
    terrain: TerrainSection
    floodOfficial: ReportSection
    floodSimulated: ReportSection
    hazardSimulated: ReportSection
    solar: SolarSection
    solarRoofs: ReportSection
  }
}

// ── Inputs ────────────────────────────────────────────────────────────────────

export interface TerrainResult {
  /** Provenance of the height grid itself (the provider card). */
  grid: Provenance
  cutFill: CutFill | null
  slope: SlopeStats | null
  profile: (Profile & { line4326: [number, number][] }) | null
  contours: ContourCollection | null
}

export interface SolarResult {
  mask: HorizonMask
  lat: number
  lon: number
  year: number
}

export interface SiteReportInput {
  createdAt?: Date
  appVersion: string
  model: SiteReport['meta']['model']
  inputs: SiteReport['meta']['inputs']
  footprint: SiteReport['footprint']
  terrain?: TerrainResult | { error: string; grid?: Provenance } | null
  floodOfficial?: { flood: FloodOfficialResult | null; gsw: GswResult | null; error?: string } | null
  solar?: SolarResult | { error: string } | null
  /** Sun per roof (by GUID) with and without the terrain occluder. */
  solarRoofs?: RoofSunResult | { error: string } | null
  /** Build flags of the simulations. Off ⇒ "not run". */
  simulated: { flood: boolean; hazard: boolean }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Placeholder provenance for a section that produced nothing (still says what it would rest on). */
export function stubProvenance(sourceId: string, sourceLabel: string, label: ProvenanceLabel, method: string, limitations: string[], at: Date): Provenance {
  return {
    sourceId, sourceLabel, licence: '—', attribution: '—', retrievedAt: at.toISOString(), sourceDate: '—',
    resolutionM: 0, crs: 4326, verticalDatum: 'unknown', surface: 'mixed', method, limitations, label,
  }
}

class Sources {
  list: Provenance[] = []
  private keys = new Map<string, number>()
  add(p: Provenance): number {
    const k = JSON.stringify([p.sourceId, p.sourceDate, p.method, p.label, p.resolutionM, p.retrievedAt, p.limitations])
    const hit = this.keys.get(k)
    if (hit !== undefined) return hit
    this.list.push(p)
    this.keys.set(k, this.list.length - 1)
    return this.list.length - 1
  }
}

const r1 = (v: number, d = 2): number => Math.round(v * 10 ** d) / 10 ** d
const num = (v: number | null | undefined, d = 2): number | null => (v === null || v === undefined || !Number.isFinite(v) ? null : r1(v, d))

/** Annual sun-up hours at a site, astronomical and with the horizon mask (hourly, mid-hour). */
export function sunHoursWithHorizon(mask: Pick<HorizonMask, 'stepDeg' | 'elevDeg'>, lat: number, lon: number, year: number): { astronomical: number; withHorizon: number } {
  let astronomical = 0, withHorizon = 0
  const t0 = Date.UTC(year, 0, 1, 0, 30)
  const t1 = Date.UTC(year + 1, 0, 1)
  for (let t = t0; t < t1; t += 3_600_000) {
    const p = solarPosition(t, lat, lon)
    if (p.altitudeDeg <= 0) continue
    astronomical++
    if (!belowHorizon(mask, p.azimuthDeg, p.altitudeDeg)) withHorizon++
  }
  return { astronomical, withHorizon }
}

function depthRows(add: (m: string, v: Value, u: string) => void, prefix: string, d: DepthStats | undefined): void {
  if (!d) return
  add(`${prefix}_depth_median`, num(d.medianM), 'm')
  add(`${prefix}_depth_max`, num(d.maxM), 'm')
  add(`${prefix}_depth_points_with_data`, d.nWithData, 'count')
  add(`${prefix}_depth_points_sampled`, d.nSampled, 'count')
}

/**
 * The scene adapter takes the ground band (structure within 1.5 m of the
 * lowest floor) when it holds ≥ 30 % of the whole plan, else the plan of the
 * whole model, and says so in `reason`.
 */
export function footprintBasis(fp: { method: FootprintMethod; reason?: string }): FootprintBasis {
  if (fp.method === 'aabb') return 'bbox'
  if (fp.reason && /plan of the whole model|projection produced no footprint/.test(fp.reason)) return 'whole-plan'
  return 'ground-floor'
}

// ── Build ─────────────────────────────────────────────────────────────────────

export function buildSiteReport(input: SiteReportInput): SiteReport {
  const at = input.createdAt ?? new Date()
  const src = new Sources()
  const guid = input.model.siteGuid ?? undefined

  // Terrain.
  let terrain: TerrainSection
  const tIn = input.terrain
  if (!tIn) {
    terrain = { status: 'not-run', prov: src.add(stubProvenance('dem', 'Elevation model', 'dem-derived', 'not run', [], at)), rows: [] }
  } else if ('error' in tIn) {
    terrain = { status: 'error', reason: tIn.error, prov: src.add(tIn.grid ?? stubProvenance('dem', 'Elevation model', 'dem-derived', 'failed', [tIn.error], at)), rows: [] }
  } else {
    const rows: ReportRow[] = []
    const gp = src.add(tIn.grid)
    const push = (p: number) => (metric: string, value: Value, unit: string): void => { rows.push({ metric, value, unit, guid, prov: p }) }
    push(gp)('dem_resolution', tIn.grid.resolutionM, 'm')
    push(gp)('dem_surface', tIn.grid.surface, '')
    if (tIn.cutFill) {
      const c = tIn.cutFill, a = push(src.add(c.provenance))
      a('terrain_min_z', num(c.minZ), 'm'); a('terrain_max_z', num(c.maxZ), 'm'); a('terrain_mean_z', num(c.meanZ), 'm')
      a('platform_z', num(c.platformZ), 'm'); a('platform_balanced', c.balanced, '')
      a('cut_volume', num(c.cutM3, 1), 'm3'); a('fill_volume', num(c.fillM3, 1), 'm3'); a('net_volume', num(c.netM3, 1), 'm3')
      a('footprint_area_dem', num(c.areaM2, 1), 'm2')
    }
    if (tIn.slope) {
      const s = tIn.slope, a = push(src.add(s.provenance))
      a('slope_mean', num(s.meanDeg), 'deg'); a('slope_p95', num(s.p95Deg), 'deg'); a('slope_max', num(s.maxDeg), 'deg')
      a('slope_threshold', s.thresholdDeg, 'deg'); a('slope_area_above_threshold', num(s.areaAboveM2, 1), 'm2')
      a('flat_area', num(s.flatAreaM2, 1), 'm2')
      ASPECT_BINS.forEach((b, i) => a(`aspect_${b}_area`, num(s.aspectHistogramM2[i], 1), 'm2'))
    }
    let profile: TerrainSection['profile']
    if (tIn.profile) {
      const p = tIn.profile, a = push(src.add(p.provenance))
      a('profile_length', num(p.lengthM, 1), 'm'); a('profile_min_z', num(p.minZ), 'm'); a('profile_max_z', num(p.maxZ), 'm')
      a('profile_gain', num(p.gainM), 'm'); a('profile_loss', num(p.lossM), 'm'); a('profile_step', num(p.stepM), 'm')
      const n = p.samples.length, k = Math.max(1, Math.ceil(n / 200))
      const samples: Array<[number, number]> = []
      for (let i = 0; i < n; i += k) samples.push([r1(p.samples[i].d, 1), r1(p.samples[i].z)])
      if (n && (n - 1) % k) samples.push([r1(p.samples[n - 1].d, 1), r1(p.samples[n - 1].z)])
      profile = { line4326: p.line4326, samples }
    }
    if (tIn.contours) {
      const a = push(src.add(tIn.contours.provenance))
      a('contour_lines', tIn.contours.features.length, 'count')
      const lv = [...new Set(tIn.contours.features.map((f) => f.properties.elev))].sort((x, y) => x - y)
      a('contour_interval', lv.length > 1 ? r1(lv[1] - lv[0]) : null, 'm')
    }
    terrain = { status: 'ok', prov: gp, rows, profile, contours: tIn.contours ?? undefined }
  }

  // Official flood (SNCZI) + observed surface water (JRC).
  let floodOfficial: ReportSection
  const fIn = input.floodOfficial
  if (!fIn) {
    floodOfficial = { status: 'not-run', prov: src.add(stubProvenance('snczi', 'SNCZI', 'official', 'not run', [], at)), rows: [] }
  } else {
    const rows: ReportRow[] = []
    const f = fIn.flood
    const fp = src.add(f?.provenance ?? stubProvenance('snczi', 'SNCZI', 'official', 'failed', fIn.error ? [fIn.error] : [], at))
    if (f) {
      for (const row of f.rows as FloodRow[]) {
        const a = (m: string, v: Value, u: string): void => { rows.push({ metric: `${row.period}_${m}`, value: v, unit: u, guid, prov: fp }) }
        a('hit', row.hit, ''); a('area_in_footprint', num(row.areaM2, 1), 'm2'); a('pct_footprint', num(row.pctFootprint, 1), '%')
        a('plot_area', num(row.plotAreaM2, 1), 'm2'); a('plot_pct', num(row.plotPct, 1), '%')
        depthRows(a, 'building', row.depthBuilding)
        if (row.depthPlot) { a('plot_depth_max', num(row.depthPlot.maxM), 'm'); a('plot_depth_points_with_data', row.depthPlot.nWithData, 'count'); a('plot_depth_points_sampled', row.depthPlot.nSampled, 'count') }
      }
    }
    if (fIn.gsw) {
      const gp = src.add(fIn.gsw.provenance)
      rows.push({ metric: 'jrc_occurrence_max', value: num(fIn.gsw.maxPct, 1), unit: '%', guid, prov: gp })
      rows.push({ metric: 'jrc_occurrence_mean', value: num(fIn.gsw.meanPct, 1), unit: '%', guid, prov: gp })
    }
    floodOfficial = {
      status: fIn.error && !f ? 'error' : f?.status === 'ok' ? 'ok' : 'no-data',
      reason: fIn.error ?? f?.reason, prov: fp, rows,
    }
  }

  // Simulations: only ever labelled `simulated`; with the flags off they never ran.
  const sim = (id: string, label: string, on: boolean): ReportSection => ({
    status: 'not-run', reason: on ? 'not-run' : 'flag-off',
    prov: src.add(stubProvenance(id, label, 'simulated', 'not run in this report', ['Simulated scenario, not an official hazard map'], at)),
    rows: [],
  })
  const floodSimulated = sim('ifcvo-flood-sim', 'Rain flood simulation', input.simulated.flood)
  const hazardSimulated = sim('ifcvo-hazard-sim', 'Rain-triggered slope hazard', input.simulated.hazard)

  // Solar: horizon from the DEM.
  let solar: SolarSection
  const sIn = input.solar
  if (!sIn) solar = { status: 'not-run', prov: src.add(stubProvenance('dem-horizon', 'DEM horizon', 'dem-derived', 'not run', [], at)), rows: [] }
  else if ('error' in sIn) solar = { status: 'error', reason: sIn.error, prov: src.add(stubProvenance('dem-horizon', 'DEM horizon', 'dem-derived', 'failed', [sIn.error], at)), rows: [] }
  else {
    const m = sIn.mask
    // What ran here: the mask and hourly sun positions, no shadow map.
    const p = src.add({ ...m.provenance, method: `DEM horizon mask; annual sun-up hours from hourly sun positions ${sIn.year}; no building shading` })
    const el = Array.from(m.elevDeg, (v) => r1(v))
    const hours = sunHoursWithHorizon(m, sIn.lat, sIn.lon, sIn.year)
    const a = (metric: string, value: Value, unit: string): void => { rows.push({ metric, value, unit, guid, prov: p }) }
    const rows: ReportRow[] = []
    a('horizon_max_elevation', r1(Math.max(...el)), 'deg')
    a('horizon_mean_elevation', r1(el.reduce((x, y) => x + y, 0) / el.length), 'deg')
    a('sky_view_factor', r1(horizonSkyView(m), 3), '')
    a('sun_hours_astronomical', hours.astronomical, 'h/yr')
    a('sun_hours_with_horizon', hours.withHorizon, 'h/yr')
    a('sun_hours_lost_to_horizon', hours.astronomical ? r1((1 - hours.withHorizon / hours.astronomical) * 100, 1) : null, '%')
    a('observer_elevation', r1(m.observerElevationM), 'm')
    a('horizon_year', sIn.year, '')
    solar = { status: 'ok', prov: p, rows, horizon: { stepDeg: m.stepDeg, elevDeg: el } }
  }

  // Sun per roof, with and without the far terrain.
  let solarRoofs: ReportSection
  const rIn = input.solarRoofs
  const maskProv = sIn && !('error' in sIn) ? sIn.mask.provenance : null
  if (!rIn) solarRoofs = { status: 'not-run', prov: src.add(stubProvenance('roof-sun', 'Sun per roof', 'dem-derived', 'not run', [], at)), rows: [] }
  else if ('error' in rIn) solarRoofs = { status: 'error', reason: rIn.error, prov: src.add(stubProvenance('roof-sun', 'Sun per roof', 'dem-derived', 'failed', [rIn.error], at)), rows: [] }
  else {
    const base = maskProv ?? stubProvenance('roof-sun', 'Sun per roof', 'dem-derived', '', [], at)
    const p = src.add({ ...base, method: rIn.method, limitations: [...base.limitations, ...rIn.limitations], label: 'dem-derived' })
    const rows: ReportRow[] = []
    for (const r of rIn.roofs) {
      const a = (metric: string, value: Value, unit: string): void => { rows.push({ metric, value, unit, guid: r.guid, prov: p }) }
      a('roof_area', r.areaM2, 'm2'); a('roof_tilt', r.tiltDeg, 'deg'); a('roof_azimuth', r.azimuthDeg, 'deg')
      a('roof_sun_hours_open', r.sunHoursOpen, 'h/yr'); a('roof_sun_hours_terrain', r.sunHoursTerrain, 'h/yr')
      a('roof_irradiation_open', r.kWhM2Open, 'kWh/m2/yr'); a('roof_irradiation_terrain', r.kWhM2Terrain, 'kWh/m2/yr')
      a('roof_terrain_loss', r.kWhM2Open ? r1((1 - r.kWhM2Terrain / r.kWhM2Open) * 100, 1) : null, '%')
    }
    solarRoofs = { status: rIn.roofs.length ? 'ok' : 'no-data', reason: rIn.roofs.length ? undefined : 'no-roofs', prov: p, rows }
  }

  return {
    schema: SITE_REPORT_SCHEMA,
    meta: { createdAt: at.toISOString(), appVersion: input.appVersion, model: input.model, inputs: input.inputs },
    footprint: { ...input.footprint, basis: input.footprint.basis ?? footprintBasis(input.footprint) },
    sources: src.list,
    sections: { terrain, floodOfficial, floodSimulated, hazardSimulated, solar, solarRoofs },
  }
}

// ── JSON Schema + validator ───────────────────────────────────────────────────

const PROV_SCHEMA = {
  type: 'object',
  required: ['sourceId', 'sourceLabel', 'licence', 'attribution', 'retrievedAt', 'sourceDate', 'resolutionM', 'crs', 'verticalDatum', 'surface', 'method', 'limitations', 'label'],
  properties: {
    sourceId: { type: 'string' }, sourceLabel: { type: 'string' }, licence: { type: 'string' }, attribution: { type: 'string' },
    retrievedAt: { type: 'string' }, sourceDate: { type: 'string' }, resolutionM: { type: 'number' }, crs: { type: 'number' },
    verticalDatum: { enum: ['EGM2008', 'EGM96', 'REDNAP', 'NAP', 'unknown'] }, surface: { enum: ['DSM', 'DTM', 'mixed'] },
    method: { type: 'string' }, limitations: { type: 'array', items: { type: 'string' } },
    label: { enum: PROVENANCE_LABELS }, requestUrl: { type: 'string' },
  },
} as const

const SECTION_SCHEMA = {
  type: 'object',
  required: ['status', 'prov', 'rows'],
  properties: {
    status: { enum: ['ok', 'no-data', 'not-run', 'error'] },
    reason: { type: 'string' },
    prov: { type: 'integer', minimum: 0 },
    rows: {
      type: 'array',
      items: {
        type: 'object', required: ['metric', 'value', 'unit', 'prov'],
        properties: { metric: { type: 'string' }, value: { type: ['number', 'string', 'boolean', 'null'] }, unit: { type: 'string' }, guid: { type: 'string' }, prov: { type: 'integer', minimum: 0 } },
      },
    },
  },
} as const

/** JSON Schema (draft 2020-12) of `ifcvo.site-report/1`. */
export const SITE_REPORT_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://ifcvieweronline.eu/schemas/ifcvo.site-report-1.json',
  title: SITE_REPORT_SCHEMA,
  type: 'object',
  required: ['schema', 'meta', 'footprint', 'sources', 'sections'],
  properties: {
    schema: { const: SITE_REPORT_SCHEMA },
    meta: { type: 'object', required: ['createdAt', 'appVersion', 'model', 'inputs'] },
    footprint: { type: 'object', required: ['polygon4326', 'areaM2', 'method'], properties: { method: { enum: ['aabb', 'projected-hull', 'projected-outline'] }, reason: { type: 'string' }, basis: { enum: ['ground-floor', 'whole-plan', 'bbox'] } } },
    sources: { type: 'array', items: PROV_SCHEMA },
    sections: { type: 'object', required: SECTION_IDS, additionalProperties: false, properties: Object.fromEntries(SECTION_IDS.map((k) => [k, SECTION_SCHEMA])) },
  },
} as const

/** Structural check of a parsed report. Returns the list of problems (empty = valid). */
export function validateSiteReport(x: unknown): string[] {
  const errs: string[] = []
  const o = x as Partial<SiteReport> | null
  if (!o || typeof o !== 'object') return ['not an object']
  if (o.schema !== SITE_REPORT_SCHEMA) errs.push(`schema must be ${SITE_REPORT_SCHEMA}`)
  if (!o.meta || typeof o.meta.createdAt !== 'string' || !o.meta.model || !o.meta.inputs) errs.push('meta incomplete')
  const fp = o.footprint
  if (!fp || !Array.isArray(fp.polygon4326) || typeof fp.areaM2 !== 'number' || !['aabb', 'projected-hull', 'projected-outline'].includes(fp.method)) errs.push('footprint invalid')
  const sources = Array.isArray(o.sources) ? o.sources : (errs.push('sources missing'), [])
  sources.forEach((p, i) => {
    for (const k of PROV_SCHEMA.required) if (!(k in (p ?? {}))) errs.push(`sources[${i}].${k} missing`)
    if (p && !PROVENANCE_LABELS.includes(p.label)) errs.push(`sources[${i}].label invalid`)
    if (p && !Array.isArray(p.limitations)) errs.push(`sources[${i}].limitations not an array`)
  })
  const okProv = (i: unknown): boolean => Number.isInteger(i) && (i as number) >= 0 && (i as number) < sources.length
  if (!o.sections) errs.push('sections missing')
  else {
    for (const id of SECTION_IDS) {
      const s = o.sections[id] as ReportSection | undefined
      if (!s) { errs.push(`sections.${id} missing`); continue }
      if (!['ok', 'no-data', 'not-run', 'error'].includes(s.status)) errs.push(`sections.${id}.status invalid`)
      if (!okProv(s.prov)) errs.push(`sections.${id} has no provenance`)
      if (!Array.isArray(s.rows)) { errs.push(`sections.${id}.rows missing`); continue }
      s.rows.forEach((r, j) => {
        if (typeof r.metric !== 'string' || typeof r.unit !== 'string') errs.push(`sections.${id}.rows[${j}] malformed`)
        if (!okProv(r.prov)) errs.push(`sections.${id}.rows[${j}] has no provenance`)
      })
    }
    for (const id of ['floodSimulated', 'hazardSimulated'] as const) {
      const s = o.sections[id]
      if (s && okProv(s.prov) && sources[s.prov].label !== 'simulated') errs.push(`sections.${id} must be labelled simulated`)
    }
  }
  return errs
}

export interface PsetProp { name: string; value: Value; unit: string; /** null: metadata, not a measured value. */ label: ProvenanceLabel | null }

/** `Pset_IfcvoSite` per GUID (viewer overlay, never written to the file): the site summary on the IfcSite, sun figures on each roof. */
export function siteReportPset(r: SiteReport): Record<string, PsetProp[]> {
  const pick: Record<string, string> = {
    terrain_mean_z: 'TerrainMeanElevation', terrain_min_z: 'TerrainMinElevation', terrain_max_z: 'TerrainMaxElevation',
    platform_z: 'PlatformLevel', cut_volume: 'CutVolume', fill_volume: 'FillVolume',
    slope_mean: 'SlopeMean', slope_p95: 'SlopeP95',
    T10_hit: 'FloodZoneT10', T100_hit: 'FloodZoneT100', T500_hit: 'FloodZoneT500',
    T100_building_depth_max: 'FloodDepthT100Max', jrc_occurrence_max: 'SurfaceWaterOccurrenceMax',
    sun_hours_with_horizon: 'SunHoursWithHorizon', sky_view_factor: 'SkyViewFactor',
  }
  const roofPick: Record<string, string> = {
    roof_sun_hours_terrain: 'RoofSunHoursWithTerrain', roof_sun_hours_open: 'RoofSunHoursNoTerrain',
    roof_irradiation_terrain: 'RoofIrradiationWithTerrain', roof_irradiation_open: 'RoofIrradiationNoTerrain',
  }
  const out: Record<string, PsetProp[]> = {}
  const site = r.meta.model.siteGuid
  if (site) {
    const list: PsetProp[] = []
    for (const id of SECTION_IDS) {
      if (id === 'solarRoofs') continue
      for (const row of r.sections[id].rows) {
        const name = pick[row.metric]
        if (name) list.push({ name, value: row.value, unit: row.unit, label: r.sources[row.prov].label })
      }
    }
    list.push({ name: 'DemSource', value: r.sources[r.sections.terrain.prov]?.sourceLabel ?? null, unit: '', label: null })
    list.push({ name: 'ReportDate', value: r.meta.createdAt.slice(0, 10), unit: '', label: null })
    out[site] = list
  }
  for (const row of r.sections.solarRoofs.rows) {
    const name = roofPick[row.metric]
    if (!name || !row.guid || row.guid.startsWith('local:')) continue
    ;(out[row.guid] ??= []).push({ name, value: row.value, unit: row.unit, label: r.sources[row.prov].label })
  }
  return out
}
