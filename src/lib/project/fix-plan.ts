// E-PROJECT P9 (D-446): optional cross-model confirm fixes. PURE: reads two geo
// probes (src/workers/probes/geo.ts), the model to fix and the reference model,
// and plans diffs for ONE model. Nothing here touches web-ifc.
//
//  - X-02 alignGeoref  copy the reference IfcMapConversion + IfcProjectedCRS
//                      (SET_MAP_CONVERSION, F4a). Scale is rescaled when the two
//                      models use different length units.
//  - X-01 alignStoreys correct storey Elevation attributes that disagree with
//                      their own placement Z (placement already at the reference
//                      level). A real 3D offset is never "fixed": explained only.
// X-03..X-07 are report-only: no planner here on purpose.

import type { EditDiff } from '../../types'
import type { FixerBatch } from '../autofix/verify-loop'
import type { GeoProbeResult } from '../../workers/probes/geo'
import { normStoreyName } from './relations'

export type ProjectFixId = 'alignGeoref' | 'alignStoreys'
export type ProjectFixCheck = 'X-01' | 'X-02'

export type ProjectFixRefusal =
  | 'noReferenceGeoref' | 'scaledConversion' | 'noModelContext' | 'noSite'
  | 'alreadyAligned' | 'noStoreys' | 'unmatchedStoreys' | 'notUniform' | 'noPlacement' | 'physicalOffset'

export interface ProjectFixChange {
  /** i18n key suffix under project:fix.field.* , or a storey name (`label`). */
  field: 'eastings' | 'northings' | 'height' | 'rotation' | 'scale' | 'crs' | 'storey'
  label?: string
  before: string
  after: string
}

export interface ProjectFixProposal {
  id: ProjectFixId
  check: ProjectFixCheck
  diffs: EditDiff[]
  changes: ProjectFixChange[]
  /** Moves where the model appears in other tools. */
  moves: boolean
  /** X-01: the common offset in metres (target minus reference). */
  offsetM?: number
}

export type ProjectFixPlan = { ok: true; fix: ProjectFixProposal } | { ok: false; reason: ProjectFixRefusal; offsetM?: number }

/** Same offset for every storey within this tolerance (metres). */
export const UNIFORM_TOL_M = 1e-3
const EQ_TOL = 1e-6

const fmt = (v: number | null | undefined, digits = 3): string =>
  v === null || v === undefined ? '—' : String(Number(v.toFixed(digits)))
const clean = (v: number): number => (Math.abs(v) < 1e-12 ? 0 : Number(v.toPrecision(12)))
const rotDeg = (a: number | null, o: number | null): number | null =>
  a === null && o === null ? null : (Math.atan2(o ?? 0, a ?? 1) * 180) / Math.PI
const near = (a: number | null | undefined, b: number | null | undefined, tol: number) =>
  Math.abs((a ?? 0) - (b ?? 0)) <= tol

/** X-02: make `target` carry the reference model's MapConversion and CRS. */
export function planGeorefAlign(
  target: GeoProbeResult, reference: GeoProbeResult, generateGuid?: () => string,
): ProjectFixPlan {
  const rmc = reference.mapConversion
  if (!rmc || rmc.eastings === null || rmc.northings === null || !rmc.crsName) return { ok: false, reason: 'noReferenceGeoref' }
  if (rmc.scaled) return { ok: false, reason: 'scaledConversion' }
  const tmc = target.mapConversion
  if (tmc?.scaled) return { ok: false, reason: 'scaledConversion' }

  const fr = reference.unit.factor || 1
  const ft = target.unit.factor || 1
  const refScale = rmc.scale ?? 1
  const scaleRaw = clean((refScale * ft) / fr)
  const scale = rmc.scale === null && Math.abs(scaleRaw - 1) < 1e-12 ? null : scaleRaw
  const after = {
    eastings: rmc.eastings, northings: rmc.northings, orthogonalHeight: rmc.orthogonalHeight ?? 0,
    xAxisAbscissa: rmc.xAxisAbscissa, xAxisOrdinate: rmc.xAxisOrdinate, scale, crsName: rmc.crsName,
  }

  if (tmc && tmc.crsName === after.crsName && near(tmc.eastings, after.eastings, EQ_TOL) && near(tmc.northings, after.northings, EQ_TOL)
    && near(tmc.orthogonalHeight, after.orthogonalHeight, EQ_TOL) && near(tmc.scale ?? 1, after.scale ?? 1, 1e-9)
    && near(rotDeg(tmc.xAxisAbscissa, tmc.xAxisOrdinate), rotDeg(after.xAxisAbscissa, after.xAxisOrdinate), 1e-6)) {
    return { ok: false, reason: 'alreadyAligned' }
  }

  const is2x3 = target.schema.toUpperCase() === 'IFC2X3'
  const siteId = target.site?.expressId ?? null
  let diff: EditDiff
  if (tmc) {
    const contextId = tmc.source === 'entity' ? tmc.contextId : 0
    if (tmc.source === 'entity' && contextId === null) return { ok: false, reason: 'noModelContext' }
    if (tmc.source === 'epset' && siteId === null) return { ok: false, reason: 'noSite' }
    diff = {
      type: 'SET_MAP_CONVERSION', contextId: contextId ?? 0, siteId: siteId ?? 0, mode: 'update', ...after,
      old: {
        eastings: tmc.eastings ?? 0, northings: tmc.northings ?? 0, orthogonalHeight: tmc.orthogonalHeight ?? 0,
        scale: tmc.scale, crsName: tmc.crsName ?? '',
      },
    }
  } else {
    if (is2x3 ? siteId === null : target.modelContextId === null) return { ok: false, reason: is2x3 ? 'noSite' : 'noModelContext' }
    const gen = generateGuid
    diff = {
      type: 'SET_MAP_CONVERSION', contextId: target.modelContextId ?? 0, siteId: siteId ?? 0, mode: 'create', ...after, old: null,
      ...(is2x3 && gen ? { guids: { psetMap: gen(), psetCrs: gen(), rel: gen(), relCrs: gen() } } : {}),
    }
  }

  const changes: ProjectFixChange[] = [
    { field: 'crs', before: tmc?.crsName ?? '—', after: after.crsName },
    { field: 'eastings', before: fmt(tmc?.eastings), after: fmt(after.eastings) },
    { field: 'northings', before: fmt(tmc?.northings), after: fmt(after.northings) },
    { field: 'height', before: fmt(tmc?.orthogonalHeight), after: fmt(after.orthogonalHeight) },
    { field: 'rotation', before: tmc ? `${fmt(rotDeg(tmc.xAxisAbscissa, tmc.xAxisOrdinate) ?? 0, 4)}°` : '—', after: `${fmt(rotDeg(after.xAxisAbscissa, after.xAxisOrdinate) ?? 0, 4)}°` },
    { field: 'scale', before: tmc ? (tmc.scale === null ? '— (1)' : fmt(tmc.scale, 6)) : '—', after: scale === null ? '— (1)' : fmt(scale, 6) },
  ]
  return { ok: true, fix: { id: 'alignGeoref', check: 'X-02', diffs: [diff], changes, moves: true } }
}

/**
 * X-01: correct storey Elevation attributes when the storey's own placement Z
 * already matches the reference storey's placement Z: only the attribute
 * disagrees, so rewriting it to the reference value is truthful. When the
 * placement moved by the same amount as Elevation the model is physically offset
 * in 3D: no fix, the user re-exports from the authoring tool ('physicalOffset').
 */
export function planStoreyAlign(target: GeoProbeResult, reference: GeoProbeResult): ProjectFixPlan {
  const ts = target.storeys ?? []
  const rs = reference.storeys ?? []
  if (ts.length === 0 || rs.length === 0) return { ok: false, reason: 'noStoreys' }
  const ft = target.unit.factor || 1
  const fr = reference.unit.factor || 1
  const refByName = new Map<string, { elevM: number; placeM: number | null }>()
  const dupNames = new Set<string>()
  for (const s of rs) {
    const k = normStoreyName(s.name)
    if (refByName.has(k)) dupNames.add(k)
    refByName.set(k, { elevM: s.elevation * fr, placeM: s.placementZ == null ? null : s.placementZ * fr })
  }
  /** dPlaceM: storey placement Z minus the reference storey's placement Z (metres). */
  type Pair = { id: number; name: string; beforeM: number; afterM: number; before: number; dPlaceM: number | null }
  const pairs: Pair[] = []
  for (const s of ts) {
    const k = normStoreyName(s.name)
    const r = dupNames.has(k) ? undefined : refByName.get(k)
    if (r === undefined) return { ok: false, reason: 'unmatchedStoreys' }
    const dPlaceM = s.placementZ == null || r.placeM === null ? null : s.placementZ * ft - r.placeM
    pairs.push({ id: s.id, name: s.name, beforeM: s.elevation * ft, afterM: r.elevM, before: s.elevation, dPlaceM })
  }
  const off = pairs.filter((p) => Math.abs(p.beforeM - p.afterM) > UNIFORM_TOL_M)
  if (off.length === 0) return { ok: false, reason: 'alreadyAligned' }
  if (off.some((p) => p.dPlaceM === null)) return { ok: false, reason: 'noPlacement' }
  // Attribute wrong: the placement already sits at the reference level, Elevation does not.
  const attributeWrong = (p: Pair) => Math.abs(p.dPlaceM!) <= UNIFORM_TOL_M
  if (off.every(attributeWrong)) {
    const diffs: EditDiff[] = off.map((p) => ({
      type: 'SET_STOREY_ELEVATION', expressId: p.id, oldValue: p.before, newValue: clean(p.afterM / ft),
    }))
    const changes: ProjectFixChange[] = off.map((p) => ({ field: 'storey', label: p.name, before: `${fmt(p.beforeM)} m`, after: `${fmt(p.afterM)} m` }))
    return { ok: true, fix: { id: 'alignStoreys', check: 'X-01', diffs, changes, moves: false, offsetM: Number((off[0].beforeM - off[0].afterM).toFixed(3)) } }
  }
  // Elevation agrees with the placement: the storeys really are offset in 3D.
  if (off.every((p) => Math.abs(p.dPlaceM! - (p.beforeM - p.afterM)) <= UNIFORM_TOL_M)) {
    const d = off.map((p) => p.beforeM - p.afterM)
    if (d.every((x) => Math.abs(x - d[0]) <= UNIFORM_TOL_M)) return { ok: false, reason: 'physicalOffset', offsetM: Number(d[0].toFixed(3)) }
  }
  return { ok: false, reason: 'notUniform' }
}

/** The planner for a cross-model finding; null for the report-only checks. */
export function planCrossModelFix(
  check: string, target: GeoProbeResult, reference: GeoProbeResult, generateGuid?: () => string,
): ProjectFixPlan | null {
  if (check === 'X-02') return planGeorefAlign(target, reference, generateGuid)
  if (check === 'X-01') return planStoreyAlign(target, reference)
  return null
}

/** Checks that offer "Review and fix". */
export const FIXABLE_CHECKS: readonly string[] = ['X-01', 'X-02']

/** One batch for the verified loop (rolled back as a whole if the score regresses). */
export function crossFixBatches(fix: ProjectFixProposal): FixerBatch[] {
  return fix.diffs.length ? [{ ruleId: `PROJECT_${fix.check.replace('-', '')}`, diffs: fix.diffs }] : []
}
