// The units a file declares, as SI factors, read with web-ifc: IfcSIUnit with
// its prefix, and IfcConversionBasedUnit through the factor the file gives (not
// through its name). Worker side of lib/quantity-units.
import {
  type IfcAPI,
  IFCPROJECT, IFCSIUNIT, IFCCONVERSIONBASEDUNIT, IFCCONVERSIONBASEDUNITWITHOFFSET, IFCMEASUREWITHUNIT,
  IFCQUANTITYAREA, IFCQUANTITYLENGTH, IFCQUANTITYVOLUME, IFCQUANTITYWEIGHT, IFCQUANTITYTIME,
} from 'web-ifc'
import { applyFactor, UNIT_TYPE_OF, type MeasureKind, type SiQuantity } from '../lib/quantity-units'

const PREFIX: Record<string, number> = {
  EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 1e2, DECA: 1e1,
  DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6, NANO: 1e-9, PICO: 1e-12,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLine = any

export const val = (x: AnyLine): AnyLine => (x && typeof x === 'object' && 'value' in x ? x.value : x)

export function line(api: IfcAPI, modelId: number, id: number | undefined | null): AnyLine {
  if (!id) return null
  try { return api.GetLine(modelId, id, false) } catch { return null }
}

/** SI factor of one named unit (IfcSIUnit or a conversion-based one), or null. */
export function unitFactor(api: IfcAPI, modelId: number, u: AnyLine, depth = 0): number | null {
  if (!u || depth > 3) return null
  if (u.type === IFCSIUNIT) {
    const p = val(u.Prefix)
    const f = p ? PREFIX[String(p)] ?? 1 : 1
    const kind = String(val(u.UnitType))
    const power = kind === 'AREAUNIT' ? 2 : kind === 'VOLUMEUNIT' ? 3 : 1
    // The SI base of mass is the kilogram, written GRAM with prefix KILO.
    const base = String(val(u.Name)) === 'GRAM' ? 1e-3 : 1
    return Math.pow(f, power) * base
  }
  if (u.type === IFCCONVERSIONBASEDUNIT || u.type === IFCCONVERSIONBASEDUNITWITHOFFSET) {
    const mwu = line(api, modelId, val(u.ConversionFactor))
    if (!mwu || mwu.type !== IFCMEASUREWITHUNIT) return null
    const n = Number(val(val(mwu.ValueComponent)))
    const inner = unitFactor(api, modelId, line(api, modelId, val(mwu.UnitComponent)), depth + 1)
    return Number.isFinite(n) && inner !== null ? n * inner : null
  }
  return null
}

export interface DeclaredUnit { factor: number | null; name: string | null }
/** Unit type → what the project assigns it. A type that is absent is not declared. */
export type DeclaredUnits = Partial<Record<string, DeclaredUnit>>

function describe(api: IfcAPI, modelId: number, u: AnyLine): DeclaredUnit {
  const f = unitFactor(api, modelId, u)
  const name = val(u?.Name)
  return { factor: f !== null && f > 0 ? f : null, name: name ? String(name) : null }
}

export function readDeclaredUnits(api: IfcAPI, modelId: number): DeclaredUnits {
  const out: DeclaredUnits = {}
  const projects = api.GetLineIDsWithType(modelId, IFCPROJECT)
  if (projects.size() === 0) return out
  const project = line(api, modelId, projects.get(0))
  const assignment = line(api, modelId, val(project?.UnitsInContext))
  for (const ref of assignment?.Units ?? []) {
    const u = line(api, modelId, val(ref))
    const type = u ? val(u.UnitType) : null
    if (type) out[String(type)] = describe(api, modelId, u)
  }
  return out
}

const QUANTITY: Record<number, { kind: MeasureKind; attr: string }> = {
  [IFCQUANTITYLENGTH]: { kind: 'length', attr: 'LengthValue' },
  [IFCQUANTITYAREA]: { kind: 'area', attr: 'AreaValue' },
  [IFCQUANTITYVOLUME]: { kind: 'volume', attr: 'VolumeValue' },
  [IFCQUANTITYWEIGHT]: { kind: 'weight', attr: 'WeightValue' },
  [IFCQUANTITYTIME]: { kind: 'time', attr: 'TimeValue' },
}

/** An IfcPhysicalSimpleQuantity line in SI; null when it is not a measure or has no value. */
export function quantityInSi(api: IfcAPI, modelId: number, q: AnyLine, declared: DeclaredUnits): (SiQuantity & { kind: MeasureKind }) | null {
  const def = QUANTITY[q?.type]
  if (!def) return null
  const raw = val(q[def.attr])
  const value = Number(raw)
  if (raw === null || raw === undefined || !Number.isFinite(value)) return null
  let unit = declared[UNIT_TYPE_OF[def.kind]]
  const ownId = val(q.Unit)
  if (ownId) {
    // The quantity's own unit wins, but a length unit on an area is no area unit.
    const own = line(api, modelId, ownId)
    unit = describe(api, modelId, own)
    if (String(val(own?.UnitType)) !== UNIT_TYPE_OF[def.kind]) unit.factor = null
  }
  return { kind: def.kind, ...applyFactor(def.kind, value, unit?.factor, unit?.name ?? null) }
}
