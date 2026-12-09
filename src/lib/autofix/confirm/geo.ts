// Georeference + units confirm fixer (F4a, D-444). PURE: reads the geo probe
// (src/workers/probes/geo.ts) and plans diffs; nothing here touches web-ifc.
//
// Fixes (each one optional, the user ticks them in GeoFixPreview):
//  - epsgPrefix       "epsg 25831" / "25831" / "urn:ogc:def:crs:EPSG::25831" -> "EPSG:25831"
//  - mapScale         millimetre/centimetre model, metre CRS, Scale missing or 1 -> 0.001 / 0.01
//  - lengthUnit       missing/incoherent length unit inferred from storey heights (or wall heights)
//  - doubleOffset     site Location repeats the MapConversion E/N (Revit "shared coordinates")
//  - createMapConversion  huge site offset, no georeference -> IfcMapConversion (IFC2x3: ePsets)
// What cannot be fixed safely comes back as a report (re-export, feet, Scaled conversion…).
//
// Paid candidates (metadata only, no gating until billing opens, D-437/D-444):
// creating LoGeoRef 50 and the double offset. EPSG, Scale and unit are free.

import type { EditDiff } from '../../../types'
import type { ConfirmFixer } from '../types'
import type { FixerBatch } from '../verify-loop'
import type { GeoProbeResult } from '../../../workers/probes/geo'

export type GeoFixId = 'epsgPrefix' | 'mapScale' | 'lengthUnit' | 'doubleOffset' | 'createMapConversion'
export type GeoReportId =
  | 'offsetInGeometry' | 'crsNotMetre' | 'scaledConversion' | 'feetDetected' | 'noUnitAssignment' | 'needsEpsg' | 'noModelContext'

export const GEO_RULE_OFFSET = 'RULE_COORDINATE_OFFSET'
export const GEO_RULE_UNIT = 'RULE_UNIT_CONSISTENCY'

export interface GeoChange {
  /** i18n key suffix under autofix-geo:field.* */
  field: 'eastings' | 'northings' | 'height' | 'scale' | 'crs' | 'siteLocation' | 'unit' | 'originDistance'
  before: string
  after: string
}

export interface GeoFixProposal {
  id: GeoFixId
  ruleId: string
  diffs: EditDiff[]
  changes: GeoChange[]
  /** Moves where the model appears (in this viewer or other tools). */
  moves: boolean
  paidCandidate: boolean
}

export interface GeoPlan {
  fixes: GeoFixProposal[]
  reports: GeoReportId[]
  /** Inferred unit, when the storeys/walls gave a signal. */
  inferredUnit: UnitGuess | null
}

export interface GeoPlanInput {
  /** EPSG typed by the user (any spelling normalizeEpsg accepts). */
  epsg?: string | null
  /** Fixes the user kept: later fixes are planned on top of them (unit first). */
  selected?: readonly GeoFixId[]
  generateGuid?: () => string
}

export interface GeoSelection {
  fixes: GeoFixId[]
  epsg: string | null
}

// ── EPSG ──────────────────────────────────────────────────────────────────────

/** Any common spelling of an EPSG code -> "EPSG:<code>", or null if not recognised. */
export function normalizeEpsg(raw: string | null | undefined): string | null {
  if (!raw) return null
  const s = raw.trim()
  const patterns = [
    /^(\d{4,6})$/,
    /^epsg\s*[:\s_-]*\s*(\d{4,6})$/i,
    /^urn:ogc:def:crs:epsg:[\d.]*:(\d{4,6})$/i,
    /^https?:\/\/www\.opengis\.net\/def\/crs\/epsg\/[\d.]+\/(\d{4,6})$/i,
  ]
  for (const p of patterns) {
    const m = p.exec(s)
    if (m) return `EPSG:${Number(m[1])}`
  }
  return null
}

/**
 * EPSG ranges whose axes are in feet (US survey / international): NAD83 and
 * NAD27 State Plane feet grids and their HARN variants. Conservative: a code
 * not listed is treated as metric (every UTM / European national grid is).
 */
const FEET_EPSG_RANGES: ReadonlyArray<readonly [number, number]> = [
  [2222, 2289],   // NAD83 State Plane, ft / ftUS
  [3417, 3438],   // NAD83(HARN) State Plane, ftUS
  [26729, 26799], // NAD27 State Plane, ftUS
  [32001, 32060], // NAD27 State Plane, ftUS
]

/** False when the CRS is known to be in feet (EPSG range, or a name saying so). */
export function crsIsMetric(crsName: string | null | undefined): boolean {
  if (crsName && /\b(ftUS|US survey foot|feet|foot)\b|\(ft\)/i.test(crsName)) return false
  const norm = normalizeEpsg(crsName)
  if (!norm) return true
  const code = Number(norm.slice(5))
  return !FEET_EPSG_RANGES.some(([a, b]) => code >= a && code <= b)
}

const clean = (v: number): number => (Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(9)))

// ── Units ─────────────────────────────────────────────────────────────────────

export type UnitGuess = 'METRE' | 'MILLI' | 'CENTI' | 'FOOT'
const GUESS_FACTOR: Record<UnitGuess, number> = { METRE: 1, MILLI: 0.001, CENTI: 0.01, FOOT: 0.3048 }

function median(xs: readonly number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Storey-to-storey height (project units) -> the unit it implies. */
export function classifyStoreyHeight(h: number | null): UnitGuess | null {
  if (h === null || !(h > 0)) return null
  if (h >= 2.4 && h <= 6) return 'METRE'
  if (h >= 2400 && h <= 6000) return 'MILLI'
  if (h >= 240 && h <= 600) return 'CENTI'
  if (h >= 8 && h <= 20) return 'FOOT'
  return null
}

export function inferLengthUnit(probe: Pick<GeoProbeResult, 'storeyElevations' | 'wallHeights'>): UnitGuess | null {
  const levels = [...new Set(probe.storeyElevations)].sort((a, b) => a - b)
  if (levels.length >= 2) {
    const gaps = levels.slice(1).map((v, i) => v - levels[i]).filter((g) => g > 0)
    return classifyStoreyHeight(median(gaps))
  }
  return classifyStoreyHeight(median(probe.wallHeights))
}

function currentGuess(u: GeoProbeResult['unit']): UnitGuess | null {
  if (u.unitId === null) return null
  if (u.conversionBased) return Math.abs(u.factor - 0.3048) < 1e-3 ? 'FOOT' : null
  if (u.prefix === null) return 'METRE'
  if (u.prefix === 'MILLI' || u.prefix === 'CENTI') return u.prefix
  return null
}

const unitLabel = (g: UnitGuess | null, u?: GeoProbeResult['unit']): string => {
  if (g === 'METRE') return 'm'
  if (g === 'MILLI') return 'mm'
  if (g === 'CENTI') return 'cm'
  if (g === 'FOOT') return 'ft'
  if (u && u.unitId !== null) return `${u.prefix ?? ''}${u.name ?? '?'}`
  return '—'
}

// ── Formatting ────────────────────────────────────────────────────────────────

const fmt = (v: number | null | undefined, digits = 3): string =>
  v === null || v === undefined ? '—' : String(Number(v.toFixed(digits)))
const fmtXYZ = (p: readonly number[] | null): string => (p ? `(${p.map((v) => fmt(v)).join(', ')})` : '—')
const fmtKm = (m: number): string => (m >= 1000 ? `${fmt(m / 1000, 2)} km` : `${fmt(m, 1)} m`)

/** Median distance of the sample from the origin, metres. */
export function originDistance(centres: readonly (readonly number[])[]): number | null {
  return median(centres.map(([x, y]) => Math.hypot(x, y)))
}

// ── Planner ───────────────────────────────────────────────────────────────────

/** Site Location within this distance of the MapConversion E/N = the offset is applied twice. */
const DOUBLE_OFFSET_TOL_M = 1
/** Huge-coordinate fix only if this share of the sample sits near the site origin. */
const NEAR_SITE_SHARE = 0.95
const NEAR_SITE_M = 1000
/** A site Location this far away (metres) counts as "huge coordinates". */
const HUGE_M = 10_000

export function planGeoFixes(probe: GeoProbeResult, input: GeoPlanInput = {}): GeoPlan {
  const fixes: GeoFixProposal[] = []
  const reports: GeoReportId[] = []
  const selected = new Set(input.selected ?? [])
  const mc = probe.mapConversion
  const is2x3 = probe.schema.toUpperCase() === 'IFC2X3'

  // 1. Length unit (planned first: the other fixes use the resulting factor).
  const inferred = inferLengthUnit(probe)
  const current = currentGuess(probe.unit)
  let factor = probe.unit.factor
  let unitPrefix: string | null = probe.unit.unitId === null ? null : probe.unit.prefix
  if (inferred === 'FOOT' && current !== 'FOOT') reports.push('feetDetected')
  else if (inferred && inferred !== 'FOOT' && inferred !== current) {
    if (probe.unit.unitAssignmentId === null) reports.push('noUnitAssignment')
    else {
      const prefix = inferred === 'METRE' ? null : inferred
      fixes.push({
        id: 'lengthUnit', ruleId: GEO_RULE_UNIT, moves: true, paidCandidate: false,
        diffs: [{ type: 'SET_LENGTH_UNIT', unitAssignmentId: probe.unit.unitAssignmentId, oldUnitId: probe.unit.unitId, prefix }],
        changes: [{ field: 'unit', before: unitLabel(current, probe.unit), after: unitLabel(inferred) }],
      })
      if (selected.has('lengthUnit')) { factor = GUESS_FACTOR[inferred]; unitPrefix = prefix }
    }
  }

  const site = probe.site
  const siteLoc = site?.location ?? null
  // Absolute position (PlacementRelTo chain); the diff still rewrites the local Location.
  const siteAbs = site?.absolute ?? siteLoc
  const siteM = siteAbs ? siteAbs.map((v) => v * factor) as [number, number, number] : null
  /** Local Location that puts the site's absolute position at `target` (project units). */
  const localFor = (target: readonly number[]): [number, number, number] => {
    const d = [0, 1, 2].map((k) => target[k] - siteAbs![k])
    const ax = site?.parentAxes
    const dl = ax ? ax.map((a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) : d
    return [0, 1, 2].map((k) => clean(siteLoc![k] + dl[k])) as [number, number, number]
  }

  if (mc) {
    const mapUnit = mc.mapUnitScale || 1
    // 2. EPSG spelling.
    const norm = normalizeEpsg(mc.crsName)
    const crsName = norm ?? mc.crsName ?? ''
    if (norm && norm !== mc.crsName) {
      const diffs: EditDiff[] = mc.source === 'entity' && mc.crsId !== null
        ? [{ type: 'RENAME', expressId: mc.crsId, field: 'Name', oldValue: mc.crsName ?? '', newValue: norm }]
        : []
      // The ePset path (and a Scale fix on the same entity) rewrites through SET_MAP_CONVERSION below.
      if (diffs.length === 0 && mc.source === 'epset' && site) diffs.push(mapUpdate(probe, mc, { crsName: norm }))
      if (diffs.length > 0) {
        fixes.push({
          id: 'epsgPrefix', ruleId: GEO_RULE_OFFSET, moves: false, paidCandidate: false, diffs,
          changes: [{ field: 'crs', before: mc.crsName ?? '—', after: norm }],
        })
      }
    }

    // 3. Scale for mm/cm models on a metre CRS.
    if (mc.scaled) reports.push('scaledConversion')
    else if ((unitPrefix === 'MILLI' || unitPrefix === 'CENTI') && mapUnit === 1 && (mc.scale === null || Math.abs(mc.scale - 1) < 1e-9)) {
      const scale = unitPrefix === 'MILLI' ? 0.001 : 0.01
      const name = selected.has('epsgPrefix') ? crsName : (mc.crsName ?? '')
      if (mc.source === 'epset' ? site : mc.contextId !== null) {
        fixes.push({
          id: 'mapScale', ruleId: GEO_RULE_OFFSET, moves: true, paidCandidate: false,
          diffs: [mapUpdate(probe, mc, { scale, crsName: name })],
          changes: [{ field: 'scale', before: mc.scale === null ? '— (1)' : fmt(mc.scale, 6), after: fmt(scale, 6) }],
        })
      }
    }

    // 4. Double offset: the site Location repeats E/N.
    if (site?.axisPlacementId != null && siteLoc && siteM && mc.eastings !== null && mc.northings !== null) {
      const enM = [mc.eastings * mapUnit, mc.northings * mapUnit]
      const s = mc.scale && mc.scale > 0 ? mc.scale : 1
      const enLocal = [mc.eastings / s, mc.northings / s]
      const abs = siteAbs!
      const nearM = Math.hypot(siteM[0] - enM[0], siteM[1] - enM[1]) < DOUBLE_OFFSET_TOL_M
      const nearLocal = Math.hypot(abs[0] - enLocal[0], abs[1] - enLocal[1]) * factor < DOUBLE_OFFSET_TOL_M
      const xyDoubled = (nearM || nearLocal) && Math.hypot(enM[0], enM[1]) > DOUBLE_OFFSET_TOL_M
      // Height doubled too: the site Z repeats OrthogonalHeight.
      const h = mc.orthogonalHeight ?? 0
      const zDoubled = Math.abs(h * mapUnit) > DOUBLE_OFFSET_TOL_M &&
        (Math.abs(siteM[2] - h * mapUnit) < DOUBLE_OFFSET_TOL_M || Math.abs(abs[2] - h / s) * factor < DOUBLE_OFFSET_TOL_M)
      if (xyDoubled || zDoubled) {
        const after = localFor([xyDoubled ? 0 : abs[0], xyDoubled ? 0 : abs[1], zDoubled ? 0 : abs[2]])
        const before = originDistance(probe.sampleCentres)
        fixes.push({
          id: 'doubleOffset', ruleId: GEO_RULE_OFFSET, moves: true, paidCandidate: true,
          diffs: [{ type: 'SET_PLACEMENT_LOCATION', axisPlacementId: site.axisPlacementId, oldCoords: siteLoc, newCoords: after }],
          changes: [
            { field: 'siteLocation', before: fmtXYZ(siteLoc), after: fmtXYZ(after) },
            ...(before !== null ? [{ field: 'originDistance' as const, before: fmtKm(before), after: fmtKm(shiftedDistance(probe, siteM) ?? 0) }] : []),
          ],
        })
      }
    }
  } else if (siteM && site?.axisPlacementId != null && Math.hypot(siteM[0], siteM[1]) > HUGE_M) {
    // 5. Huge coordinates in the site placement, no georeference.
    const centres = probe.sampleCentres
    const near = centres.filter(([x, y]) => Math.hypot(x - siteM[0], y - siteM[1]) < NEAR_SITE_M).length
    if (centres.length === 0 || near / centres.length < NEAR_SITE_SHARE) reports.push('offsetInGeometry')
    else if (!is2x3 && probe.modelContextId === null) reports.push('noModelContext')
    else {
      const epsg = normalizeEpsg(input.epsg)
      if (!epsg) reports.push('needsEpsg')
      // Never write metre E/N on a feet grid (US State Plane…): report only.
      else if (!crsIsMetric(epsg)) { reports.push('crsNotMetre'); return { fixes, reports, inferredUnit: inferred } }
      const gen = input.generateGuid
      const guids = is2x3 && gen ? { psetMap: gen(), psetCrs: gen(), rel: gen(), relCrs: gen() } : undefined
      const after = localFor([0, 0, 0])
      const before = originDistance(centres)
      fixes.push({
        id: 'createMapConversion', ruleId: GEO_RULE_OFFSET, moves: true, paidCandidate: true,
        diffs: epsg ? [
          {
            type: 'SET_MAP_CONVERSION', contextId: probe.modelContextId ?? 0, siteId: site.expressId, mode: 'create',
            eastings: siteM[0], northings: siteM[1], orthogonalHeight: siteM[2],
            xAxisAbscissa: null, xAxisOrdinate: null, scale: factor === 1 ? null : factor, crsName: epsg, old: null,
            ...(guids ? { guids } : {}),
          },
          { type: 'SET_PLACEMENT_LOCATION', axisPlacementId: site.axisPlacementId, oldCoords: siteLoc!, newCoords: after },
        ] : [],
        changes: [
          { field: 'eastings', before: '—', after: fmt(siteM[0]) },
          { field: 'northings', before: '—', after: fmt(siteM[1]) },
          { field: 'height', before: '—', after: fmt(siteM[2]) },
          { field: 'scale', before: '—', after: factor === 1 ? '— (1)' : fmt(factor, 6) },
          { field: 'crs', before: '—', after: epsg ?? '?' },
          { field: 'siteLocation', before: fmtXYZ(siteLoc), after: fmtXYZ(after) },
          ...(before !== null ? [{ field: 'originDistance' as const, before: fmtKm(before), after: fmtKm(shiftedDistance(probe, siteM) ?? 0) }] : []),
        ],
      })
    }
  }

  return { fixes, reports, inferredUnit: inferred }
}

/** Median sample distance from the origin once the site offset is removed. */
function shiftedDistance(probe: GeoProbeResult, siteM: readonly number[]): number | null {
  return originDistance(probe.sampleCentres.map(([x, y, z]) => [x - siteM[0], y - siteM[1], z]))
}

function mapUpdate(
  probe: GeoProbeResult,
  mc: NonNullable<GeoProbeResult['mapConversion']>,
  over: { scale?: number; crsName?: string },
): EditDiff {
  const old = {
    eastings: mc.eastings ?? 0, northings: mc.northings ?? 0, orthogonalHeight: mc.orthogonalHeight ?? 0,
    scale: mc.scale, crsName: mc.crsName ?? '',
  }
  return {
    type: 'SET_MAP_CONVERSION', contextId: mc.contextId ?? 0, siteId: probe.site?.expressId ?? 0, mode: 'update',
    eastings: old.eastings, northings: old.northings, orthogonalHeight: old.orthogonalHeight,
    xAxisAbscissa: mc.xAxisAbscissa, xAxisOrdinate: mc.xAxisOrdinate,
    scale: over.scale ?? mc.scale, crsName: over.crsName ?? old.crsName, old,
  }
}

/** The diffs for the user's selection, one batch per rule. */
export function planGeoBatches(probe: GeoProbeResult, selection: GeoSelection, generateGuid?: () => string): FixerBatch[] {
  const plan = planGeoFixes(probe, { epsg: selection.epsg, selected: selection.fixes, generateGuid })
  const chosen = plan.fixes.filter((f) => selection.fixes.includes(f.id))
  // Scale rewrites the CRS name too when EPSG is also chosen: drop the RENAME then.
  const scaleWritesName = chosen.some((f) => f.id === 'mapScale') && chosen.some((f) => f.id === 'epsgPrefix')
  const byRule = new Map<string, EditDiff[]>()
  for (const f of chosen) {
    if (f.id === 'epsgPrefix' && scaleWritesName) continue
    const list = byRule.get(f.ruleId) ?? []
    list.push(...f.diffs)
    byRule.set(f.ruleId, list)
  }
  return [...byRule].map(([ruleId, diffs]) => ({ ruleId, diffs })).filter((b) => b.diffs.length > 0)
}

export const GEO_CONFIRM_FIXER: ConfirmFixer<GeoProbeResult, GeoSelection> = {
  kind: 'geo',
  ruleIds: [GEO_RULE_OFFSET, GEO_RULE_UNIT],
  // LoGeoRef 50 creation and the double offset are the paid candidates; EPSG,
  // Scale and unit stay free (GeoFixProposal.paidCandidate). Metadata only.
  paidCandidate: true,
  // Model-level probe: the issues carry no element ids.
  probeIds: () => undefined,
  planConfirmed: (probe, selection, ctx) => planGeoBatches(probe, selection, ctx.generateGuid),
}

export const GEO_CONFIRM_FIXERS: readonly ConfirmFixer[] = [GEO_CONFIRM_FIXER as ConfirmFixer]
