// ─── Reading and writing single lines of an open web-ifc model ────────────────
// The helpers behind every export edit. What web-ifc gets wrong, and why each
// of these exists, is explained at the top of export-apply.ts.

import { IFCOWNERHISTORY, type IfcAPI } from 'web-ifc'
import { parseIfcValue, valueKind } from '../lib/ifc-value'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLine = any

/** Lines one export has written so far, keyed by expressId, as decoded text. */
export type WrittenLines = Map<number, AnyLine>

/** web-ifc's value tag for STRING (IfcLabel, IfcText, IfcIdentifier…). */
export const STRING_TAG = 1

/**
 * Encode the part of STEP string escaping web-ifc leaves undone: the
 * backslash, and characters outside the BMP (\X4\). Quotes and BMP non-ASCII
 * are left alone because the writer does those itself — encoding them here as
 * well would put the escape sequence into the file as literal text.
 */
export function encodeStepText(s: string): string {
  // web-ifc writes the text 'true' as 'T' and 'false' as 'F'. Its first letter
  // goes out as an escape instead, which `tidyLine` turns back.
  if (s === 'true') return '\\X\\74rue'
  if (s === 'false') return '\\X\\66alse'
  let out = ''
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0
    if (ch === '\\') out += '\\\\'
    else if (cp > 0xffff) out += `\\X4\\${cp.toString(16).toUpperCase().padStart(8, '0')}\\X0\\`
    else out += ch
  }
  return out
}

export function encodeValue(v: AnyLine): AnyLine {
  if (v && typeof v === 'object' && v.type === STRING_TAG && typeof v.value === 'string') {
    return { ...v, value: encodeStepText(v.value) }
  }
  return v
}

/** A copy of `line` with every text value encoded for the writer. */
export function encodeLineText(line: AnyLine): AnyLine {
  const out: AnyLine = { ...line }
  for (const key of Object.keys(out)) {
    const v = out[key]
    out[key] = Array.isArray(v) ? v.map(encodeValue) : encodeValue(v)
  }
  return out
}

/** `text` as a NominalValue of `type`. The select needs its type name, or the save throws. */
export function nominalValue(api: IfcAPI, modelId: number, text: string, type: string): AnyLine {
  const parsed = parseIfcValue(text, type)
  if (!parsed.ok) throw new Error(`"${text}" is not a valid ${type} (${parsed.problem})`)
  const { value } = parsed
  if (value === null) return null
  switch (valueKind(type)) {
    case 'boolean':
    case 'logical': return { type: ENUM, value: value === true ? 'T' : value === false ? 'F' : 'U', name: type }
    case 'integer':
      // IfcCountMeasure is a NUMBER (written "5.") until IFC4.3 makes it an INTEGER.
      if (type === 'IFCCOUNTMEASURE' && schemaOf(api, modelId) !== 'IFC4X3') return { ...real(value as number), name: type }
      return { type: 10, value, name: type }
    case 'real': return { ...real(value as number), name: type }
    default: return { type: STRING_TAG, value, name: type }
  }
}

/**
 * A copy of a line that keeps each value's prototype: web-ifc's numbers are
 * class instances whose `value` is a getter, and structuredClone drops it.
 */
export function copyLine(v: AnyLine): AnyLine {
  if (Array.isArray(v)) return v.map(copyLine)
  if (!v || typeof v !== 'object') return v
  const out = Object.create(Object.getPrototypeOf(v))
  for (const k of Object.keys(v)) out[k] = copyLine(v[k])
  return out
}

export function readLine(api: IfcAPI, modelId: number, expressId: number, written?: WrittenLines): AnyLine {
  const mine = written?.get(expressId)
  // A copy, so a diff that throws half way leaves the stored line as written.
  if (mine) return copyLine(mine)
  const line: AnyLine = api.GetLine(modelId, expressId, false)
  const texts = written && rawTexts.get(written)?.get(expressId)
  if (line && texts) {
    TEXT_KEYS.forEach((keys, i) => {
      const key = keys.find((k) => k in line)
      if (key && typeof texts[i] === 'string') line[key] = { type: STRING_TAG, value: texts[i] }
    })
  }
  return line
}

export function writeLine(api: IfcAPI, modelId: number, line: AnyLine, written?: WrittenLines): void {
  api.WriteLine(modelId, encodeLineText(line))
  written?.set(line.expressID, line)
}

export const REF = 5
export const ENUM = 3
export const ref = (value: number): AnyLine => ({ type: REF, value })
export const enumOf = (value: string): AnyLine => ({ type: ENUM, value })
export const str = (value: string): AnyLine => ({ type: STRING_TAG, value: encodeStepText(value) })
export const real = (value: number): AnyLine => {
  if (!Number.isFinite(value)) throw new Error(`${value} is not a finite number`)
  return { type: 4, value, internalValue: value }
}

export function schemaOf(api: IfcAPI, modelId: number): 'IFC2X3' | 'IFC4' | 'IFC4X3' | 'UNKNOWN' {
  const s = (api.GetModelSchema(modelId) ?? '').toUpperCase()
  return s.startsWith('IFC2X3') ? 'IFC2X3' : s.startsWith('IFC4X3') ? 'IFC4X3' : s.startsWith('IFC4') ? 'IFC4' : 'UNKNOWN'
}

export function rawArgs(api: IfcAPI, modelId: number, id: number): AnyLine[] {
  const raw = api.GetRawLineData(modelId, id)
  if (!raw || !Array.isArray(raw.arguments)) throw new Error(`#${id} not found`)
  return raw.arguments
}

/** The attributes of an IfcRoot that hold text, by argument position. */
const TEXT_KEYS: string[][] = [
  ['GlobalId'], [], ['Name'], ['Description'], ['ObjectType', 'ApplicableOccurrence'], [], [], ['Tag', 'LongName'], ['ElementType'],
]

/** Text of the lines written raw, by argument: a value with a quote in it reads back as ''. */
const rawTexts = new WeakMap<WrittenLines, Map<number, Array<string | undefined>>>()

/** Undo `encodeStepText`. */
function decodeStepText(s: string): string {
  if (s === '\\X\\74rue') return 'true'
  if (s === '\\X\\66alse') return 'false'
  return s.replace(/\\\\|\\X4\\([0-9A-F]{8})\\X0\\/g, (_, code?: string) => (code ? String.fromCodePoint(parseInt(code, 16)) : '\\'))
}

/** An IfcRoot's raw arguments with the text this export wrote, not what web-ifc reads back of it. */
export function currentArgs(api: IfcAPI, modelId: number, id: number, written: WrittenLines | undefined): AnyLine[] {
  const args = [...rawArgs(api, modelId, id)]
  const typed = written?.get(id)
  const texts = written && rawTexts.get(written)?.get(id)
  TEXT_KEYS.forEach((keys, i) => {
    const key = typed && keys.find((k) => k in typed)
    if (key) args[i] = typed[key] ?? null
    else if (!typed && typeof texts?.[i] === 'string') args[i] = { type: STRING_TAG, value: texts[i] }
  })
  return args
}

/** Text in raw arguments goes through encodeStepText (see point 1 at the top). */
export function encodeRawArgs(args: AnyLine): AnyLine {
  if (Array.isArray(args)) return args.map(encodeRawArgs)
  if (args && typeof args === 'object' && args.type === STRING_TAG && typeof args.value === 'string') {
    return { ...args, value: encodeStepText(args.value) }
  }
  return args
}

export function writeRaw(api: IfcAPI, modelId: number, id: number, type: number, args: AnyLine[], written?: WrittenLines): void {
  api.WriteRawLineData(modelId, { ID: id, type, arguments: args } as AnyLine)
  if (!written) return
  written.delete(id) // the typed copy (if any) is stale now
  const lines = rawTexts.get(written) ?? new Map<number, Array<string | undefined>>()
  rawTexts.set(written, lines.set(id, args.map((a) => (a?.type === STRING_TAG && typeof a.value === 'string' ? decodeStepText(a.value) : undefined))))
}

/** A fresh express ID: GetMaxExpressID follows every line written so far. */
export const nextId = (api: IfcAPI, modelId: number): number => api.GetMaxExpressID(modelId) + 1

/** The element's own OwnerHistory, else the file's first one (mandatory in IFC2x3). */
export function ownerHistoryFor(api: IfcAPI, modelId: number, elementId: number): AnyLine {
  try {
    const oh = rawArgs(api, modelId, elementId)[1]
    if (oh?.type === REF) return ref(oh.value)
  } catch { /* fall through */ }
  const ids = api.GetLineIDsWithType(modelId, IFCOWNERHISTORY)
  return ids.size() > 0 ? ref(ids.get(0)) : null
}

/** Ids of the related objects in a rel's raw argument (single ref or list). */
export function refsIn(arg: AnyLine): number[] {
  if (Array.isArray(arg)) return arg.filter((r: AnyLine) => r?.type === REF).map((r: AnyLine) => r.value)
  return arg?.type === REF ? [arg.value] : []
}

export function idsOfType(api: IfcAPI, modelId: number, type: number): number[] {
  const v = api.GetLineIDsWithType(modelId, type)
  const out: number[] = []
  for (let i = 0; i < v.size(); i++) out.push(v.get(i))
  return out
}
