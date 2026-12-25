// ─── ifc-value ────────────────────────────────────────────────────────────────
// An edited property keeps the IFC type it had: IFCBOOLEAN(.T.) edited to
// "false" is IFCBOOLEAN(.F.), never IFCLABEL('false'). This is the one place
// that says what a type accepts, shared by the properties panel (which refuses
// a value beside the field) and the export (which writes it). Pure.

export type IfcValueKind = 'boolean' | 'logical' | 'integer' | 'real' | 'text' | 'unsupported'

/** Why a typed value does not fit. Also the i18n key: sidebar `valueProblem.*`. */
export type ValueProblem = 'number' | 'integer' | 'boolean' | 'positive' | 'notNegative' | 'ratio' | 'tooLong'

export type ParsedValue =
  /** `value: null` writes `$` (no value). `text` is how the edit is stored. */
  | { ok: true; value: string | number | boolean | 'unknown' | null; text: string }
  | { ok: false; problem: ValueProblem }

const TEXT_TYPES = new Set([
  'IFCLABEL', 'IFCTEXT', 'IFCIDENTIFIER', 'IFCDESCRIPTIVEMEASURE', 'IFCGLOBALLYUNIQUEID',
  'IFCDATE', 'IFCDATETIME', 'IFCTIME', 'IFCDURATION', 'IFCURIREFERENCE',
])
// A count is a NUMBER up to IFC4 and an INTEGER in IFC4.3: whole in all three.
const INTEGER_TYPES = new Set(['IFCINTEGER', 'IFCPOSITIVEINTEGER', 'IFCTIMESTAMP', 'IFCCOUNTMEASURE', 'IFCDIMENSIONCOUNT'])
/** Lists and binaries: one text field cannot hold them. */
const UNSUPPORTED = new Set(['IFCCOMPLEXNUMBER', 'IFCCOMPOUNDPLANEANGLEMEASURE', 'IFCBINARY'])

const POSITIVE = new Set(['IFCPOSITIVEINTEGER', 'IFCPOSITIVELENGTHMEASURE', 'IFCPOSITIVEPLANEANGLEMEASURE', 'IFCPOSITIVERATIOMEASURE'])
const NOT_NEGATIVE = new Set(['IFCNONNEGATIVELENGTHMEASURE', 'IFCTHERMODYNAMICTEMPERATUREMEASURE'])

/** Pset_*Common properties whose schema type is IfcBoolean. */
export const COMMON_BOOLEAN_PROPS = new Set([
  'IsExternal', 'LoadBearing', 'FireExit', 'IsLandmarked', 'Combustible',
  'HandicapAccessible', 'HasSoundAttenuation', 'HasDrive', 'SmokeStop',
  'Compartmentation', 'ExtendToStructure', 'HasNonSkidSurface', 'HasAntiStaticSurface',
  'IsPotable', 'PubliclyAccessible', 'IsDemountable', 'NaturalVentilation',
  'MechanicalVentilation', 'SprinklerProtection', 'SprinklerProtectionAutomatic',
  'SelfClosing',
])

export const COMMON_PSET = /^Pset_\w*Common$/i

/** The type to write: the one the value has, else the standard set's, else text. */
export function valueTypeFor(type: string | null | undefined, psetName: string, propName: string): string {
  if (type) return type.toUpperCase()
  return COMMON_PSET.test(psetName) && COMMON_BOOLEAN_PROPS.has(propName) ? 'IFCBOOLEAN' : 'IFCLABEL'
}

export function valueKind(type: string): IfcValueKind {
  const t = type.toUpperCase()
  if (t === 'IFCBOOLEAN') return 'boolean'
  if (t === 'IFCLOGICAL') return 'logical'
  if (TEXT_TYPES.has(t)) return 'text'
  if (INTEGER_TYPES.has(t)) return 'integer'
  if (UNSUPPORTED.has(t)) return 'unsupported'
  return t === 'IFCREAL' || t === 'IFCPARAMETERVALUE' || /MEASURE$/.test(t) ? 'real' : 'unsupported'
}

const TRUE = new Set(['true', 't', '.t.'])
const FALSE = new Set(['false', 'f', '.f.'])
const UNKNOWN = new Set(['unknown', 'u', '.u.'])

/**
 * A number as people type it: decimal point or decimal comma. "1.234,5" and
 * "1,234,567" are refused rather than guessed.
 */
export function parseDecimal(text: string): number | null {
  const s = text.trim().replace(',', '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const bad = (problem: ValueProblem): ParsedValue => ({ ok: false, problem })

/** Read `text` as a value of `type`. Empty text on a non-text type clears it. */
export function parseIfcValue(text: string, type: string): ParsedValue {
  const t = type.toUpperCase()
  const kind = valueKind(t)
  if (kind === 'text') {
    if ((t === 'IFCLABEL' || t === 'IFCIDENTIFIER') && [...text].length > 255) return bad('tooLong')
    return { ok: true, value: text, text }
  }
  const s = text.trim()
  if (s === '') return { ok: true, value: null, text: '' }
  if (kind === 'boolean' || kind === 'logical') {
    const w = s.toLowerCase()
    if (TRUE.has(w)) return { ok: true, value: true, text: 'true' }
    if (FALSE.has(w)) return { ok: true, value: false, text: 'false' }
    if (kind === 'logical' && UNKNOWN.has(w)) return { ok: true, value: 'unknown', text: 'unknown' }
    return bad('boolean')
  }
  const n = parseDecimal(s)
  if (n === null) return bad(kind === 'integer' ? 'integer' : 'number')
  // web-ifc holds an INTEGER in 32 bits.
  if (kind === 'integer' && (!Number.isInteger(n) || Math.abs(n) > 0x7fffffff)) return bad('integer')
  if (POSITIVE.has(t) && n <= 0) return bad('positive')
  if (NOT_NEGATIVE.has(t) && n < 0) return bad('notNegative')
  if (t === 'IFCNORMALISEDRATIOMEASURE' && (n < 0 || n > 1)) return bad('ratio')
  return { ok: true, value: n, text: String(n) }
}

/** A pending edit as a value of its type again, for display and JSON export. */
export function typedValue(text: string, type: string): string | number | boolean | null {
  const p = parseIfcValue(text, type)
  return p.ok ? p.value : text
}
