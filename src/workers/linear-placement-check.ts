// ─── linear-placement-check ───────────────────────────────────────────────────
// IFC 4.3 places things "425 m along this curve" (IfcLinearPlacement). web-ifc
// 0.0.77 gets some of those curves wrong and says nothing: the element lands at
// the origin, or thousands of metres up. This finds those placements from the
// file, so the converter can leave the element out instead of drawing it where
// it is not. test/fixtures/web-ifc-upstream has a minimal file per fault.
//
//   track curve with cant (IfcSegmentedReferenceCurve) → always at the origin
//   segment length typed IfcNonNegativeLengthMeasure   → read as 0
//   height along an IfcGradientCurve                   → wrong or right, depending
//       on how the file writes its arcs and where the plan has vertices: the
//       height web-ifc computed is compared with the one the file's own
//       segments give at that distance
//
// Anything this cannot work out counts as misread: better listed than misplaced.

import {
  IFCAXIS2PLACEMENTLINEAR, IFCCOMPOSITECURVE, IFCCONVERSIONBASEDUNIT, IFCGRADIENTCURVE, IFCINDEXEDPOLYCURVE, IFCLINE, IFCLINEARPLACEMENT,
  IFCLOCALPLACEMENT, IFCNONNEGATIVELENGTHMEASURE, IFCPARAMETERVALUE, IFCPOINTBYDISTANCEEXPRESSION, IFCPOLYLINE,
  IFCSIUNIT, IFCUNITASSIGNMENT,
  type IfcAPI,
} from 'web-ifc'

/** Raw STEP argument, as GetRawLineData gives it; a typed measure carries its `typecode`. */
type Arg = { type?: number; typecode?: number; value?: unknown } | Arg[] | null | undefined

const ref = (a: Arg): number | null => (a && !Array.isArray(a) && a.type === 5 && typeof a.value === 'number' ? a.value : null)
const refs = (a: Arg): number[] => (Array.isArray(a) ? a.map(ref).filter((n): n is number => n !== null) : [])
const typecode = (a: Arg): number | undefined => (a && !Array.isArray(a) ? a.typecode : undefined)
/** A number, 0 for an omitted one, NaN for anything else. */
const num = (a: Arg): number => {
  if (a === null || a === undefined) return 0
  if (Array.isArray(a) || a.value === undefined || a.value === null || a.value === '') return NaN
  return Number(a.value)
}

const text = (a: Arg): string => (a && !Array.isArray(a) && typeof a.value === 'string' ? a.value : '')
const PREFIX: Readonly<Record<string, number>> = { '': 1, KILO: 1000, DECI: 0.1, CENTI: 0.01, MILLI: 0.001 }

/** Metres web-ifc's height may differ from the file's. */
const HEIGHT_TOLERANCE = 0.1
/** Slope above which the parabola used for an arc is no longer close enough. */
const MAX_SLOPE = 0.2

interface Vertical { x: number; z: number; slope: number; line: boolean }

/**
 * Tells whether the object placement `id` depends on a linear placement web-ifc
 * misreads. Null when the file has no linear placement (almost every file).
 */
export function misreadPlacementCheck(api: IfcAPI, modelId: number): ((placementId: number) => boolean) | null {
  if (api.GetLineIDsWithType(modelId, IFCLINEARPLACEMENT).size() === 0) return null

  const args = (id: number): Arg[] => (api.GetRawLineData(modelId, id)?.arguments ?? []) as Arg[]
  const typeOf = (id: number): number => api.GetLineType(modelId, id) as number

  /** Metres in an IfcSIUnit or IfcConversionBasedUnit of length, else null. */
  const lengthUnit = (id: number): number | null => {
    const a = args(id), type = typeOf(id)
    // An IfcSIUnit's first argument is always `*`, which web-ifc leaves out.
    if (type === IFCSIUNIT) return text(a[0]) === 'LENGTHUNIT' ? PREFIX[text(a[1])] ?? null : null
    const factor = type === IFCCONVERSIONBASEDUNIT && text(a[1]) === 'LENGTHUNIT' ? ref(a[3]) : null
    if (factor === null) return null
    const [value, unit] = args(factor), base = ref(unit)
    return base === null ? null : num(value) * (lengthUnit(base) ?? NaN)
  }
  let scale = 0
  /** Read once and only when a height is compared. 1 when the file does not say. */
  const metresPerUnit = (): number => {
    if (scale > 0) return scale
    const sets = api.GetLineIDsWithType(modelId, IFCUNITASSIGNMENT)
    const found = sets.size() === 0 ? undefined : refs(args(sets.get(0))[0]).map(lengthUnit).find((n) => n !== null && n > 0)
    return (scale = found ?? 1)
  }

  /** Parent curve of a segment, or null when web-ifc reads its start or length as 0. */
  const segmentParent = (id: number): number | null => {
    const a = args(id)
    for (const m of [a[2], a[3]]) if (typecode(m) === IFCNONNEGATIVELENGTHMEASURE && num(m) !== 0) return null
    return ref(a[4])
  }

  const planCurves = new Map<number, boolean>()
  /** A curve in plan web-ifc walks correctly. */
  const planIsRead = (id: number): boolean => {
    let ok = planCurves.get(id)
    if (ok === undefined) {
      const type = typeOf(id)
      ok = type === IFCPOLYLINE || type === IFCINDEXEDPOLYCURVE
        || (type === IFCCOMPOSITECURVE && refs(args(id)[0]).every((s) => segmentParent(s) !== null))
      planCurves.set(id, ok)
    }
    return ok
  }

  const profiles = new Map<number, Vertical[] | null>()
  /** Vertical segments of a gradient curve, or null when one cannot be read. */
  const profileOf = (id: number): Vertical[] | null => {
    let out = profiles.get(id)
    if (out !== undefined) return out
    out = []
    for (const s of refs(args(id)[0])) {
      const parent = segmentParent(s)
      const { location, direction } = placement2d(ref(args(s)[1]))
      const slope = direction ? direction[1] / direction[0] : 0
      if (parent === null || !location || !Number.isFinite(location[0] + location[1] + slope)) { out = null; break }
      out.push({ x: location[0], z: location[1], slope, line: typeOf(parent) === IFCLINE })
    }
    if (out && (out.length === 0 || Math.abs(out[0].x) > 1e-6)) out = null
    profiles.set(id, out)
    return out
  }
  /** IfcAxis2Placement2D: Location, RefDirection. */
  function placement2d(id: number | null): { location: number[] | null; direction: number[] | null } {
    const a = id === null ? [] : args(id)
    const pair = (r: number | null): number[] | null => {
      if (r === null) return null
      const list = args(r)[0]
      return Array.isArray(list) ? list.map(num) : null
    }
    return { location: pair(ref(a[0])), direction: pair(ref(a[1])) }
  }

  /** Height of the profile at a distance, in file units; null when it cannot be told. */
  const heightAt = (profile: Vertical[], d: number): number | null => {
    let i = profile.length - 1
    while (i > 0 && profile[i].x > d) i--
    const s = profile[i], next = profile[i + 1], dx = d - s.x
    if (dx < 0) return null
    if (s.line || dx < 1e-6) return s.z + s.slope * dx
    // An arc, a parabola or a transition: its two ends must agree with the
    // parabola between their slopes, or the shape is not what this assumes.
    if (!next || Math.max(Math.abs(s.slope), Math.abs(next.slope)) > MAX_SLOPE) return null
    const length = next.x - s.x, bend = (next.slope - s.slope) / (2 * length)
    if (Math.abs(s.z + s.slope * length + bend * length * length - next.z) > Math.max(1e-3, Math.abs(length) * 1e-3)) return null
    return s.z + s.slope * dx + bend * dx * dx
  }

  const linearIsRead = (id: number): boolean => {
    const a = args(id), axis = ref(a[1])
    if (axis === null || typeOf(axis) !== IFCAXIS2PLACEMENTLINEAR) return false
    const point = ref(args(axis)[0])
    if (point === null || typeOf(point) !== IFCPOINTBYDISTANCEEXPRESSION) return false
    const p = args(point), curve = ref(p[4])
    if (curve === null) return false
    if (typeOf(curve) !== IFCGRADIENTCURVE) return planIsRead(curve)

    const base = ref(args(curve)[2])
    const profile = profileOf(curve)
    if (base === null || !planIsRead(base) || !profile) return false

    if (typecode(p[0]) === IFCPARAMETERVALUE) return false
    const height = heightAt(profile, num(p[0]))
    if (height === null) return false
    const parent = ref(a[0])
    const own = api.GetWorldTransformMatrix(modelId, id)
    const up = parent === null ? null : api.GetWorldTransformMatrix(modelId, parent)
    if (up && Math.abs(up[10] - 1) > 1e-6) return false // tilted parent: heights do not add up
    // Both in file units: web-ifc scales the geometry, not these matrices.
    const expected = height + num(p[2]) + (up ? up[14] : 0)
    return Math.abs(own[14] - expected) * metresPerUnit() <= HEIGHT_TOLERANCE
  }

  const known = new Map<number, boolean>()
  const isMisread = (id: number): boolean => {
    const chain: number[] = []
    let misread = false
    for (let at: number | null = id; at !== null; at = ref(args(at)[0])) {
      const seen = known.get(at)
      if (seen !== undefined) { misread = seen; break }
      if (chain.includes(at)) break
      chain.push(at)
      const type = typeOf(at)
      if (type === IFCLINEARPLACEMENT) {
        let read = false
        try { read = linearIsRead(at) } catch { /* unreadable counts as misread */ }
        if (!read) { misread = true; break }
      } else if (type !== IFCLOCALPLACEMENT) break // IfcGridPlacement and others: not on a curve
    }
    known.set(id, misread)
    return misread
  }
  return isMisread
}

