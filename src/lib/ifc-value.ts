// ─── ifc-value ────────────────────────────────────────────────────────────────
// An edited property keeps the IFC type it had: IFCBOOLEAN(.T.) edited to
// "false" is IFCBOOLEAN(.F.), never IFCLABEL('false'). This is the one place
// that says what a type accepts, shared by the properties panel (which refuses
// a value beside the field) and the export (which writes it). Pure.

export type IfcValueKind = 'boolean' | 'logical' | 'integer' | 'real' | 'text' | 'unsupported'

/** Why a typed value does not fit. Also the i18n key: sidebar `valueProblem.*`. */
export type ValueProblem = 'number' | 'ambiguous' | 'integer' | 'boolean' | 'positive' | 'notNegative' | 'ratio' | 'tooLong'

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

/** Interface languages that write 2.5; the others write 2,5. */
const POINT_LANGUAGES = new Set(['en', 'ja', 'zh', 'th'])
export const usesDecimalComma = (language: string): boolean => !POINT_LANGUAGES.has(language.slice(0, 2).toLowerCase())

/**
 * A number as people type it, or why it is not one. Nothing is guessed:
 * "1,234.5", "1.234,5" and "12,345,678" can only mean one number, but "1,234"
 * is 1234 to an English reader and 1.234 to a Spanish one, so it is
 * 'ambiguous' unless the language writes decimals with a comma. "1.234" is
 * always 1.234: that is how the panel itself shows a value.
 */
export function parseDecimal(text: string, decimalComma = false): number | 'ambiguous' | null {
  let s = text.trim()
  if (!decimalComma && /^[+-]?[1-9]\d{0,2},\d{3}(e[+-]?\d+)?$/i.test(s)) return 'ambiguous'
  const grouped = /^[+-]?[1-9]\d{0,2}(?:(?:,\d{3})+\.\d*|(?:,\d{3}){2,}|(?:\.\d{3})+,\d*|(?:\.\d{3}){2,})$/.test(s)
  if (grouped) {
    const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'))
    const both = s.includes(',') && s.includes('.')
    s = both ? `${s.slice(0, last).replace(/[.,]/g, '')}.${s.slice(last + 1)}` : s.replace(/[.,]/g, '')
  } else {
    s = s.replace(',', '.')
  }
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const bad = (problem: ValueProblem): ParsedValue => ({ ok: false, problem })

/** Read `text` as a value of `type`; `decimalComma` as in `parseDecimal`. Empty text on a non-text type clears it. */
export function parseIfcValue(text: string, type: string, decimalComma = false): ParsedValue {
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
  const n = parseDecimal(s, decimalComma)
  if (typeof n !== 'number') return bad(kind === 'integer' ? 'integer' : n ?? 'number')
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

const TRUE_WORDS = new Set(['yes', 'true', '1', 'si', 'sí', 'ja', 'oui'])
const FALSE_WORDS = new Set(['no', 'false', '0', 'nein', 'non'])

/** Parse yes/no text in the languages tools export ("Sí", "NEIN", "1"); undefined if not boolean-like. */
export function parseBooleanText(text: string): boolean | undefined {
  const v = text.trim().toLowerCase()
  if (TRUE_WORDS.has(v)) return true
  if (FALSE_WORDS.has(v)) return false
  return undefined
}

/**
 * An edit's text as a value of the type a fix gives its property: "No" typed in
 * a label becomes "false" once the property is an IfcBoolean. Null when it
 * cannot be read as one, and the edit then stays as it was typed.
 */
export function retypedText(text: string, type: string): string | null {
  const parsed = parseIfcValue(text, type)
  if (parsed.ok) return parsed.text
  if (valueKind(type) !== 'boolean') return null
  const word = parseBooleanText(text)
  return word === undefined ? null : String(word)
}
