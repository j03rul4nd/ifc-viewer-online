// ─── quantity-units ───────────────────────────────────────────────────────────
// The one place that turns a quantity written in a file's unit into m, m², m³,
// kg or s. Pure: no web-ifc, no viewer.
//
// A file states its units once (IfcUnitAssignment) and a quantity may state its
// own, which wins. The two readers hand over what they have:
//   • lib/ifc-item-data (panels): the unit's symbol, "mm", "ft²"
//   • workers/ifc-units (web-ifc): the factor the file itself gives
// Three outcomes, never a guess: converted; no unit declared (the number stays
// as written and has no unit); a unit we cannot read (the number keeps it).

export type MeasureKind = 'length' | 'area' | 'volume' | 'weight' | 'time'

export const SI_UNIT: Record<MeasureKind, string> = { length: 'm', area: 'm²', volume: 'm³', weight: 'kg', time: 's' }

/** The project unit type (key of ProjectUnits) each kind is measured in. */
export const UNIT_TYPE_OF: Record<MeasureKind, string> = {
  length: 'LENGTHUNIT', area: 'AREAUNIT', volume: 'VOLUMEUNIT', weight: 'MASSUNIT', time: 'TIMEUNIT',
}

const FT = 0.3048
const IN = 0.0254
const YD = 0.9144

const LENGTH: Record<string, number> = {
  m: 1, metre: 1, meter: 1, metres: 1, meters: 1,
  mm: 0.001, millimetre: 0.001, millimeter: 0.001, millimetres: 0.001, millimeters: 0.001,
  cm: 0.01, centimetre: 0.01, centimeter: 0.01, centimetres: 0.01, centimeters: 0.01,
  dm: 0.1, decimetre: 0.1, decimeter: 0.1, km: 1000, kilometre: 1000, kilometer: 1000,
  in: IN, inch: IN, inches: IN, '"': IN, ft: FT, foot: FT, feet: FT, "'": FT,
  'us survey foot': 1200 / 3937, yd: YD, yard: YD, mi: 1609.344, mile: 1609.344,
}
const AREA: Record<string, number> = {
  'm²': 1, 'square metre': 1, 'square meter': 1, 'mm²': 1e-6, 'square millimetre': 1e-6, 'square millimeter': 1e-6,
  'cm²': 1e-4, 'square centimetre': 1e-4, 'square centimeter': 1e-4, 'dm²': 1e-2, 'km²': 1e6, ha: 1e4, hectare: 1e4,
  'in²': 6.4516e-4, 'square inch': 6.4516e-4, 'ft²': 0.09290304, 'square foot': 0.09290304, 'square feet': 0.09290304,
  'yd²': YD * YD, 'square yard': YD * YD, ac: 4046.8564224, acre: 4046.8564224,
}
const VOLUME: Record<string, number> = {
  'm³': 1, 'cubic metre': 1, 'cubic meter': 1, 'mm³': 1e-9, 'cubic millimetre': 1e-9, 'cubic millimeter': 1e-9,
  'cm³': 1e-6, 'cubic centimetre': 1e-6, 'cubic centimeter': 1e-6, 'dm³': 1e-3, l: 1e-3, litre: 1e-3, liter: 1e-3,
  'in³': 1.6387064e-5, 'cubic inch': 1.6387064e-5, 'ft³': 0.028316846592, 'cubic foot': 0.028316846592, 'cubic feet': 0.028316846592,
  'yd³': 0.764554857984, 'cubic yard': 0.764554857984, gal: 0.003785411784,
}
const WEIGHT: Record<string, number> = {
  kg: 1, kilogram: 1, g: 0.001, gram: 0.001, mg: 1e-6, t: 1000, tonne: 1000, ton: 1000, Mg: 1000, lb: 0.45359237, pound: 0.45359237,
}
const TIME: Record<string, number> = { s: 1, second: 1, min: 60, minute: 60, h: 3600, hour: 3600, d: 86400, day: 86400 }

const TABLE: Record<MeasureKind, Record<string, number>> = { length: LENGTH, area: AREA, volume: VOLUME, weight: WEIGHT, time: TIME }

/** SI per unit for a unit's symbol or name; null for one we do not know. */
export function siFactor(kind: MeasureKind, unit: string | null | undefined): number | null {
  const u = unit?.trim().replace(/\.$/, '')
  if (!u) return null
  const own = (key: string): number | undefined => (Object.prototype.hasOwnProperty.call(TABLE[kind], key) ? TABLE[kind][key] : undefined)
  // "Mg" is a tonne and "mg" a milligram: as written first, then forgiving.
  const loose = u.toLowerCase().replace(/_/g, ' ').replace(/\^?2$/, '²').replace(/\^?3$/, '³')
  return own(u) ?? own(loose) ?? null
}

/** Why a quantity is not in SI: nobody declared its unit, or it is one we cannot read. */
export type UnitIssue = 'undeclared' | 'unknown'

export interface SiQuantity {
  value: number
  /** What `value` is in: the SI unit, the file's own when we cannot read it, null when none is declared. */
  unit: string | null
  issue?: UnitIssue
}

/** `value` times the unit's SI factor. `factor` null = a unit we cannot read, undefined = none declared. */
export function applyFactor(kind: MeasureKind, value: number, factor: number | null | undefined, unitName: string | null = null): SiQuantity {
  if (factor === undefined) return { value, unit: null, issue: 'undeclared' }
  if (factor === null || !Number.isFinite(factor) || factor <= 0) return { value, unit: unitName, issue: 'unknown' }
  // Metres in, the same number out: not even a rounding in the last bit.
  return { value: factor === 1 ? value : value * factor, unit: SI_UNIT[kind] }
}

/** A quantity in SI, from the symbol of its own unit, else the project's. */
export function toSi(kind: MeasureKind, value: number, ownUnit: string | null | undefined, projectUnit?: string | null): SiQuantity {
  const unit = ownUnit?.trim() || projectUnit?.trim() || null
  return applyFactor(kind, value, unit === null ? undefined : siFactor(kind, unit), unit)
}
