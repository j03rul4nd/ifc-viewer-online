// ─── Diff application for the IFC export ──────────────────────────────────────
// Writes non-destructive EditDiffs into an open web-ifc model. Kept apart from
// export.worker.ts so it can run in node against a real IfcAPI: the worker
// module installs `self.onmessage` on import, which a node test cannot load.
// Pure apart from the `api` argument.
//
// Two things about web-ifc 0.0.77's writer that this module works around, both
// measured in export-apply.test.ts against the real library:
//
//  1. Text encoding is only half done. SaveModel doubles a quote and writes
//     BMP non-ASCII as \X2\…\X0\, but writes a backslash RAW (which the STEP
//     reader then takes as the start of an escape, so the name reads back
//     wrong or empty) and aborts the whole save on a character outside the
//     BMP (an emoji in a storey name). Reading decodes all of these, so every
//     text value on a line we rewrite — not only the one we changed — goes back
//     through `encodeStepText` first.
//  2. Reading a line back after writing it is not faithful: once a value with a
//     quote has been written, GetLine returns that value as ''. A second diff on
//     the same element (a GUID fix after a rename to "O'Brien") would then
//     write the empty Name into the file. `applyDiffs` keeps its own copy of
//     every line it wrote and reads from that instead.
//  3. Reading the ORIGINAL file is not faithful either for text that is not
//     valid STEP: a backslash that starts no escape ('a\b', an unescaped
//     Windows path in a Description) reads back as ''. Rewriting such a line
//     to change its Name would write that '' and silently blank the other
//     text. `findLossyLines` spots those lines from the file bytes, and
//     `applyDiffs` skips (and counts) a diff on one, so the loss shows up as
//     "N edits could not be written" instead of vanishing. REPARENT rewrites
//     relationship lines found while applying, which this does not cover.

import {
  IFCOWNERHISTORY, IFCPROJECT, IFCPROPERTYSET, IFCPROPERTYSINGLEVALUE, IFCRELAGGREGATES,
  IFCRELCONTAINEDINSPATIALSTRUCTURE, IFCRELDEFINESBYPROPERTIES, type IfcAPI,
  IFCWALL, IFCSLAB, IFCBEAM, IFCCOLUMN, IFCMEMBER, IFCPLATE, IFCCOVERING, IFCRAILING, IFCSTAIR,
  IFCROOF, IFCDOOR, IFCWINDOW, IFCFURNISHINGELEMENT, IFCBUILDINGELEMENTPROXY, IFCRELDEFINESBYTYPE,
  IFCBUILDINGELEMENTPROXYTYPE, IFCWALLTYPE, IFCSLABTYPE, IFCBEAMTYPE, IFCCOLUMNTYPE, IFCMEMBERTYPE, IFCPLATETYPE,
  IFCCOVERINGTYPE, IFCRAILINGTYPE, IFCSTAIRTYPE, IFCROOFTYPE, IFCDOORTYPE, IFCWINDOWTYPE, IFCFURNISHINGELEMENTTYPE,
  IFCAXIS2PLACEMENT3D, IFCBUILDINGSTOREY, IFCCARTESIANPOINT, IFCMAPCONVERSION, IFCPROJECTEDCRS, IFCSITE,
  IFCGEOMETRICREPRESENTATIONCONTEXT, IFCUNITASSIGNMENT, IFCSIUNIT, IFCELEMENTQUANTITY,
  IFCQUANTITYLENGTH, IFCQUANTITYAREA, IFCQUANTITYVOLUME, IFCQUANTITYWEIGHT,
} from 'web-ifc'
import { tailFor, typeSpecFor, type ProxyTarget } from '../lib/autofix/proxy'
import { parseIfcValue, valueKind, valueTypeFor } from '../lib/ifc-value'
import { degreesToCompoundAngle } from '../lib/geo/geo-math'
import type { EditDiff } from '../types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLine = any

/** Lines one export has written so far, keyed by expressId, as decoded text. */
export type WrittenLines = Map<number, AnyLine>

/** web-ifc's value tag for STRING (IfcLabel, IfcText, IfcIdentifier…). */
const STRING_TAG = 1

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

function encodeValue(v: AnyLine): AnyLine {
  if (v && typeof v === 'object' && v.type === STRING_TAG && typeof v.value === 'string') {
    return { ...v, value: encodeStepText(v.value) }
  }
  return v
}

/** A copy of `line` with every text value encoded for the writer. */
function encodeLineText(line: AnyLine): AnyLine {
  const out: AnyLine = { ...line }
  for (const key of Object.keys(out)) {
    const v = out[key]
    out[key] = Array.isArray(v) ? v.map(encodeValue) : encodeValue(v)
  }
  return out
}

/** `text` as a NominalValue of `type`. The select needs its type name, or the save throws. */
function nominalValue(api: IfcAPI, modelId: number, text: string, type: string): AnyLine {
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
function copyLine(v: AnyLine): AnyLine {
  if (Array.isArray(v)) return v.map(copyLine)
  if (!v || typeof v !== 'object') return v
  const out = Object.create(Object.getPrototypeOf(v))
  for (const k of Object.keys(v)) out[k] = copyLine(v[k])
  return out
}

function readLine(api: IfcAPI, modelId: number, expressId: number, written?: WrittenLines): AnyLine {
  const mine = written?.get(expressId)
  // A copy, so a diff that throws half way leaves the stored line as written.
  return mine ? copyLine(mine) : api.GetLine(modelId, expressId, false)
}

function writeLine(api: IfcAPI, modelId: number, line: AnyLine, written?: WrittenLines): void {
  api.WriteLine(modelId, encodeLineText(line))
  written?.set(line.expressID, line)
}

/**
 * Apply one diff. Pass the same `written` map for every diff of one export —
 * `applyDiffs` does — or a later diff on the same element can undo an earlier one.
 */
export function applyDiff(api: IfcAPI, modelId: number, diff: EditDiff, written?: WrittenLines): void {
  if (diff.type === 'RENAME') {
    const line: AnyLine = readLine(api, modelId, diff.expressId, written)
    const strVal = { type: STRING_TAG, value: diff.newValue }
    if      (diff.field === 'Name')        line.Name        = strVal
    else if (diff.field === 'LongName')    line.LongName    = strVal
    else if (diff.field === 'Description') line.Description = strVal
    writeLine(api, modelId, line, written)

  } else if (diff.type === 'FIX_GUID') {
    const line: AnyLine = readLine(api, modelId, diff.expressId, written)
    line.GlobalId = { type: STRING_TAG, value: diff.newGuid }
    writeLine(api, modelId, line, written)

  } else if (diff.type === 'SET_PROPERTY') {
    const line: AnyLine = readLine(api, modelId, diff.propExpressId, written)
    if (line?.type !== IFCPROPERTYSINGLEVALUE) throw new Error(`#${diff.propExpressId} is not an IfcPropertySingleValue`)
    // The type the diff names (what the panel showed), else the one in the
    // file: an edit changes the value, never IFCBOOLEAN into IFCLABEL.
    const type = valueTypeFor(diff.valueType ?? line.NominalValue?.name, diff.psetName, diff.propName)
    line.NominalValue = nominalValue(api, modelId, diff.newValue, type)
    writeLine(api, modelId, line, written)

  } else if (diff.type === 'DELETE') {
    // Detach the pset from each rel first: a rel that defines only this pset
    // goes with it, one that also defines others (IFC4 set) keeps the rest.
    // Read RAW: web-ifc's typed GetLine drops an IFC4 set of psets here.
    for (const relId of diff.relIds) {
      const raw = api.GetRawLineData(modelId, relId)
      const def: AnyLine = raw?.arguments?.[5]
      if (Array.isArray(def)) {
        const rest = def.filter((r: AnyLine) => r?.value !== diff.expressId)
        if (rest.length === def.length) continue
        if (rest.length > 0) {
          const args = [...raw.arguments]
          args[5] = rest
          api.WriteRawLineData(modelId, { ...raw, arguments: args })
          written?.delete(relId)
          continue
        }
      } else if (def?.value !== diff.expressId) {
        continue
      }
      api.DeleteLine(modelId, relId)
      written?.delete(relId)
    }
    api.DeleteLine(modelId, diff.expressId)
    written?.delete(diff.expressId)

  } else if (diff.type === 'SET_GEOREF') {
    // Value shapes here are NOT interchangeable — web-ifc's serializer reads
    // `type` (and, for NumberHandle-derived measures, `name`) off each value,
    // so a plausible-looking wrapper silently throws during SaveModel:
    //   RefLatitude/RefLongitude — IfcCompoundPlaneAngleMeasure: ONE object
    //     wrapping the whole integer list, `{ type: 10, value: number[] }`.
    //     (An array of per-element tagged values is the intuitive guess and is
    //     wrong — verified against web-ifc's own class definitions.)
    //   RefElevation — IfcLengthMeasure, through `real()`: with `value` alone
    //     the writer saves `nan`.
    // Existing objects are mutated in place where present, so anything the
    // schema carries that we do not model survives the round-trip.
    const line: AnyLine = readLine(api, modelId, diff.expressId, written)
    const lat = degreesToCompoundAngle(diff.lat)
    const lon = degreesToCompoundAngle(diff.lon)
    if (!lat || !lon) throw new Error('invalid georeference coordinates')

    const setCompound = (field: 'RefLatitude' | 'RefLongitude', parts: number[]): void => {
      const existing = line[field]
      if (existing && typeof existing === 'object' && !Array.isArray(existing)) existing.value = parts
      else line[field] = { type: 10, value: parts }
    }
    setCompound('RefLatitude', lat)
    setCompound('RefLongitude', lon)

    if (diff.elevationM !== null) {
      line.RefElevation = { ...real(diff.elevationM), name: 'IFCLENGTHMEASURE' }
    }
    writeLine(api, modelId, line, written)

  } else if (diff.type === 'REPARENT') {
    const aggIds  = api.GetLineIDsWithType(modelId, IFCRELAGGREGATES)
    const contIds = api.GetLineIDsWithType(modelId, IFCRELCONTAINEDINSPATIALSTRUCTURE)

    // Remove from old aggregation
    for (let i = 0; i < aggIds.size(); i++) {
      const rel: AnyLine = readLine(api, modelId, aggIds.get(i), written)
      if (rel.RelatingObject?.value !== diff.oldParentExpressId) continue
      const before: AnyLine[] = rel.RelatedObjects ?? []
      const after = before.filter((r: AnyLine) => r?.value !== diff.expressId)
      if (after.length === before.length) continue
      rel.RelatedObjects = after
      writeLine(api, modelId, rel, written)
      break
    }

    // Remove from old containment
    for (let i = 0; i < contIds.size(); i++) {
      const rel: AnyLine = readLine(api, modelId, contIds.get(i), written)
      if (rel.RelatingStructure?.value !== diff.oldParentExpressId) continue
      const before: AnyLine[] = rel.RelatedElements ?? []
      const after = before.filter((r: AnyLine) => r?.value !== diff.expressId)
      if (after.length === before.length) continue
      rel.RelatedElements = after
      writeLine(api, modelId, rel, written)
      break
    }

    // Add to new parent — try aggregation first (unless the diff asks for
    // containment only), then containment
    let added = false
    for (let i = 0; diff.relation !== 'contain' && i < aggIds.size(); i++) {
      const rel: AnyLine = readLine(api, modelId, aggIds.get(i), written)
      if (rel.RelatingObject?.value !== diff.newParentExpressId) continue
      rel.RelatedObjects = [...(rel.RelatedObjects ?? []), { type: 5, value: diff.expressId }]
      writeLine(api, modelId, rel, written)
      added = true
      break
    }
    if (!added) {
      for (let i = 0; i < contIds.size(); i++) {
        const rel: AnyLine = readLine(api, modelId, contIds.get(i), written)
        if (rel.RelatingStructure?.value !== diff.newParentExpressId) continue
        rel.RelatedElements = [...(rel.RelatedElements ?? []), { type: 5, value: diff.expressId }]
        writeLine(api, modelId, rel, written)
        added = true
        break
      }
    }
    if (!added && diff.relation === 'contain') {
      createContainment(api, modelId, diff.newParentExpressId, diff.expressId, diff.newRelGuid, written)
    }

  } else if (diff.type === 'RECLASSIFY') {
    applyReclassify(api, modelId, diff, written)
  } else if (diff.type === 'SET_PLACEMENT_LOCATION') {
    applyPlacementLocation(api, modelId, diff, written)
  } else if (diff.type === 'SET_MAP_CONVERSION') {
    applyMapConversion(api, modelId, diff, written)
  } else if (diff.type === 'SET_LENGTH_UNIT') {
    applyLengthUnit(api, modelId, diff, written)
  } else if (diff.type === 'ADD_QTO') {
    applyAddQto(api, modelId, diff, written)
  } else if (diff.type === 'SET_STOREY_ELEVATION') {
    applyStoreyElevation(api, modelId, diff, written)
  }
}

// ── F4 confirm fixes (D-444) ─────────────────────────────────────────────────
// These write RAW lines (WriteRawLineData), which takes the STEP argument list
// as-is and so avoids the typed writer's select-type pitfalls. Two traps of the
// raw writer, measured in export-apply-f4.test.ts against web-ifc 0.0.77:
//  - a REAL reads `internalValue`, not `value`: `{ type: 4, value: 1.5 }` is
//    saved as `nan`. `real()` sets both.
//  - a derived attribute ('*', IfcSIUnit.Dimensions) cannot be written raw;
//    IfcSIUnit goes through the typed WriteLine, which writes the '*'.
// A RECLASSIFY is NOT visible to GetLineIDsWithType on the same open model
// (web-ifc keeps its type index); after SaveModel → OpenModel it is.

type Diff<T extends EditDiff['type']> = Extract<EditDiff, { type: T }>

const REF = 5
const ENUM = 3
const ref = (value: number): AnyLine => ({ type: REF, value })
const enumOf = (value: string): AnyLine => ({ type: ENUM, value })
const str = (value: string): AnyLine => ({ type: STRING_TAG, value: encodeStepText(value) })
const real = (value: number): AnyLine => {
  if (!Number.isFinite(value)) throw new Error(`${value} is not a finite number`)
  return { type: 4, value, internalValue: value }
}

const CLASS_CODE: Record<ProxyTarget, number> = {
  IFCWALL, IFCSLAB, IFCBEAM, IFCCOLUMN, IFCMEMBER, IFCPLATE, IFCCOVERING,
  IFCRAILING, IFCSTAIR, IFCROOF, IFCDOOR, IFCWINDOW, IFCFURNISHINGELEMENT,
}

const TYPE_CODE: Record<ProxyTarget, number> = {
  IFCWALL: IFCWALLTYPE, IFCSLAB: IFCSLABTYPE, IFCBEAM: IFCBEAMTYPE, IFCCOLUMN: IFCCOLUMNTYPE,
  IFCMEMBER: IFCMEMBERTYPE, IFCPLATE: IFCPLATETYPE, IFCCOVERING: IFCCOVERINGTYPE, IFCRAILING: IFCRAILINGTYPE,
  IFCSTAIR: IFCSTAIRTYPE, IFCROOF: IFCROOFTYPE, IFCDOOR: IFCDOORTYPE, IFCWINDOW: IFCWINDOWTYPE,
  IFCFURNISHINGELEMENT: IFCFURNISHINGELEMENTTYPE,
}

function schemaOf(api: IfcAPI, modelId: number): 'IFC2X3' | 'IFC4' | 'IFC4X3' | 'UNKNOWN' {
  const s = (api.GetModelSchema(modelId) ?? '').toUpperCase()
  return s.startsWith('IFC2X3') ? 'IFC2X3' : s.startsWith('IFC4X3') ? 'IFC4X3' : s.startsWith('IFC4') ? 'IFC4' : 'UNKNOWN'
}

function rawArgs(api: IfcAPI, modelId: number, id: number): AnyLine[] {
  const raw = api.GetRawLineData(modelId, id)
  if (!raw || !Array.isArray(raw.arguments)) throw new Error(`#${id} not found`)
  return raw.arguments
}

/** Text in raw arguments goes through encodeStepText (see point 1 at the top). */
function encodeRawArgs(args: AnyLine): AnyLine {
  if (Array.isArray(args)) return args.map(encodeRawArgs)
  if (args && typeof args === 'object' && args.type === STRING_TAG && typeof args.value === 'string') {
    return { ...args, value: encodeStepText(args.value) }
  }
  return args
}

function writeRaw(api: IfcAPI, modelId: number, id: number, type: number, args: AnyLine[], written?: WrittenLines): void {
  api.WriteRawLineData(modelId, { ID: id, type, arguments: args } as AnyLine)
  written?.delete(id) // the typed copy (if any) is stale now
}

/** A fresh express ID: GetMaxExpressID follows every line written so far. */
const nextId = (api: IfcAPI, modelId: number): number => api.GetMaxExpressID(modelId) + 1

/** The element's own OwnerHistory, else the file's first one (mandatory in IFC2x3). */
function ownerHistoryFor(api: IfcAPI, modelId: number, elementId: number): AnyLine {
  try {
    const oh = rawArgs(api, modelId, elementId)[1]
    if (oh?.type === REF) return ref(oh.value)
  } catch { /* fall through */ }
  const ids = api.GetLineIDsWithType(modelId, IFCOWNERHISTORY)
  return ids.size() > 0 ? ref(ids.get(0)) : null
}

/** Ids of the related objects in a rel's raw argument (single ref or list). */
function refsIn(arg: AnyLine): number[] {
  if (Array.isArray(arg)) return arg.filter((r: AnyLine) => r?.type === REF).map((r: AnyLine) => r.value)
  return arg?.type === REF ? [arg.value] : []
}

function idsOfType(api: IfcAPI, modelId: number, type: number): number[] {
  const v = api.GetLineIDsWithType(modelId, type)
  const out: number[] = []
  for (let i = 0; i < v.size(); i++) out.push(v.get(i))
  return out
}

// GetRawLineData keeps returning the OLD class of a line rewritten with
// WriteRawLineData in the same open model, so the classes this export has
// rewritten are tracked here (per `written` store, i.e. per export).
const rewrittenClass = new WeakMap<WrittenLines, Map<number, number>>()

function classOf(api: IfcAPI, modelId: number, id: number, written?: WrittenLines): number | undefined {
  return (written && rewrittenClass.get(written)?.get(id)) ?? api.GetRawLineData(modelId, id)?.type
}

function noteClass(written: WrittenLines | undefined, id: number, type: number): void {
  if (!written) return
  const m = rewrittenClass.get(written) ?? new Map<number, number>()
  m.set(id, type)
  rewrittenClass.set(written, m)
}

function applyReclassify(api: IfcAPI, modelId: number, diff: Diff<'RECLASSIFY'>, written?: WrittenLines): void {
  const raw = api.GetRawLineData(modelId, diff.expressId)
  if (!raw || classOf(api, modelId, diff.expressId, written) !== IFCBUILDINGELEMENTPROXY) throw new Error(`#${diff.expressId} is not an IfcBuildingElementProxy`)
  const schema = schemaOf(api, modelId)
  const tail = tailFor(diff.toClass, schema)
  if (!tail) throw new Error(`cannot reclassify to ${diff.toClass} in this schema`)
  // Types of this proxy, and everything each of them defines.
  const typesOf = new Set<number>()
  const relatedOfType = new Map<number, number[]>()
  for (const relId of idsOfType(api, modelId, IFCRELDEFINESBYTYPE)) {
    const args = rawArgs(api, modelId, relId)
    const typeId = refsIn(args[5])[0]
    const related = refsIn(args[4])
    if (typeId === undefined) continue
    relatedOfType.set(typeId, [...(relatedOfType.get(typeId) ?? []), ...related])
    if (related.includes(diff.expressId)) typesOf.add(typeId)
  }
  let typeWrite: { id: number; args: AnyLine[] } | null = null
  if (typesOf.size > 0) {
    if (diff.typeId === undefined) {
      throw new Error(`#${diff.expressId} has a type (IfcRelDefinesByType); reclassifying would contradict it`)
    }
    if (typesOf.size > 1 || !typesOf.has(diff.typeId)) throw new Error(`#${diff.expressId} is not typed by #${diff.typeId} alone`)
    const spec = typeSpecFor(diff.toClass, schema)
    if (!spec) throw new Error(`no type class for ${diff.toClass} in this schema`)
    const type = api.GetRawLineData(modelId, diff.typeId)
    const targetCode = CLASS_CODE[diff.toClass]
    // Every object the type defines must end up in the same class.
    for (const id of relatedOfType.get(diff.typeId) ?? []) {
      const t = classOf(api, modelId, id, written)
      if (t !== IFCBUILDINGELEMENTPROXY && t !== targetCode) {
        throw new Error(`type #${diff.typeId} also defines #${id}, which is neither a proxy nor ${diff.toClass}`)
      }
    }
    const typeClass = classOf(api, modelId, diff.typeId, written)
    if (type && typeClass === IFCBUILDINGELEMENTPROXYTYPE) {
      const a = type.arguments as AnyLine[]
      const elementType = a[8]?.value
      const predefined = a[9]?.value === 'USERDEFINED' && typeof elementType === 'string' && elementType.trim() ? 'USERDEFINED' : 'NOTDEFINED'
      const typeTail = spec.tail(predefined).map((v) => (v.k === 'enum' ? enumOf(v.v) : null))
      typeWrite = { id: diff.typeId, args: [...encodeRawArgs(a.slice(0, 9)), ...typeTail] }
    } else if (typeClass !== TYPE_CODE[diff.toClass]) {
      // Not a proxy type, or already rewritten to another class by a sibling.
      throw new Error(`type #${diff.typeId} is not an IfcBuildingElementProxyType of this class`)
    }
  }
  if (typeWrite) {
    writeRaw(api, modelId, typeWrite.id, TYPE_CODE[diff.toClass], typeWrite.args, written)
    noteClass(written, typeWrite.id, TYPE_CODE[diff.toClass])
  }
  const tailRaw = tail.map((v) => (v.k === 'enum' ? enumOf(v.v) : null))
  writeRaw(api, modelId, diff.expressId, CLASS_CODE[diff.toClass], [...encodeRawArgs(raw.arguments.slice(0, 8)), ...tailRaw], written)
  noteClass(written, diff.expressId, CLASS_CODE[diff.toClass])
}

function applyPlacementLocation(api: IfcAPI, modelId: number, diff: Diff<'SET_PLACEMENT_LOCATION'>, written?: WrittenLines): void {
  const raw = api.GetRawLineData(modelId, diff.axisPlacementId)
  if (!raw || raw.type !== IFCAXIS2PLACEMENT3D) throw new Error(`#${diff.axisPlacementId} is not an IfcAxis2Placement3D`)
  // Always a NEW point: the old one may be shared with other placements.
  const pointId = nextId(api, modelId)
  writeRaw(api, modelId, pointId, IFCCARTESIANPOINT, [diff.newCoords.map(real)])
  const args = [...raw.arguments]
  args[0] = ref(pointId)
  writeRaw(api, modelId, diff.axisPlacementId, IFCAXIS2PLACEMENT3D, args, written)
}

/** IfcBuildingStorey.Elevation is the 10th argument (IFC2x3, IFC4, IFC4x3). Raw rewrite keeps every other argument. */
function applyStoreyElevation(api: IfcAPI, modelId: number, diff: Diff<'SET_STOREY_ELEVATION'>, written?: WrittenLines): void {
  const raw = api.GetRawLineData(modelId, diff.expressId)
  if (!raw || raw.type !== IFCBUILDINGSTOREY) throw new Error(`#${diff.expressId} is not an IfcBuildingStorey`)
  const args = encodeRawArgs([...raw.arguments])
  while (args.length < 10) args.push(null)
  args[9] = real(diff.newValue)
  writeRaw(api, modelId, diff.expressId, IFCBUILDINGSTOREY, args, written)
}

const MAP_PROPS = ['Eastings', 'Northings', 'OrthogonalHeight', 'XAxisAbscissa', 'XAxisOrdinate', 'Scale'] as const

function mapValues(diff: Diff<'SET_MAP_CONVERSION'>): Array<number | null> {
  return [diff.eastings, diff.northings, diff.orthogonalHeight, diff.xAxisAbscissa, diff.xAxisOrdinate, diff.scale]
}

function applyMapConversion(api: IfcAPI, modelId: number, diff: Diff<'SET_MAP_CONVERSION'>, written?: WrittenLines): void {
  if (schemaOf(api, modelId) === 'IFC2X3') { applyMapConversionPsets(api, modelId, diff, written); return }
  const ctx = api.GetRawLineData(modelId, diff.contextId)
  if (!ctx || ctx.type !== IFCGEOMETRICREPRESENTATIONCONTEXT) throw new Error(`#${diff.contextId} is not a geometric representation context`)
  const existing = idsOfType(api, modelId, IFCMAPCONVERSION)
    .find((id) => rawArgs(api, modelId, id)[0]?.value === diff.contextId)
  const values = mapValues(diff).map((v) => (v === null ? null : real(v)))

  if (existing === undefined) {
    if (diff.mode === 'update') throw new Error(`context #${diff.contextId} has no IfcMapConversion to update`)
    const crsId = nextId(api, modelId)
    writeRaw(api, modelId, crsId, IFCPROJECTEDCRS, [str(diff.crsName), null, null, null, null, null, null])
    writeRaw(api, modelId, crsId + 1, IFCMAPCONVERSION, [ref(diff.contextId), ref(crsId), ...values])
    return
  }
  if (diff.mode === 'create') throw new Error(`context #${diff.contextId} already has IfcMapConversion #${existing}`)
  const args = rawArgs(api, modelId, existing)
  // Keep anything past Scale (IFC4x3 additions) as it was.
  writeRaw(api, modelId, existing, IFCMAPCONVERSION, [...encodeRawArgs(args.slice(0, 2)), ...values, ...encodeRawArgs(args.slice(8))])
  const crsId = args[1]?.type === REF ? args[1].value : undefined
  if (crsId !== undefined) {
    const crs = api.GetRawLineData(modelId, crsId)
    if (crs?.type === IFCPROJECTEDCRS) {
      const crsArgs = encodeRawArgs([...crs.arguments])
      crsArgs[0] = str(diff.crsName)
      writeRaw(api, modelId, crsId, IFCPROJECTEDCRS, crsArgs, written)
    }
  }
}

/** IFC2x3 has no IfcMapConversion: the bSI ePset_MapConversion / ePset_ProjectedCRS on the IfcSite. */
function applyMapConversionPsets(api: IfcAPI, modelId: number, diff: Diff<'SET_MAP_CONVERSION'>, written?: WrittenLines): void {
  const site = api.GetRawLineData(modelId, diff.siteId)
  if (!site || site.type !== IFCSITE) throw new Error(`#${diff.siteId} is not an IfcSite`)
  const length = (v: number): AnyLine => ({ ...real(v), name: 'IFCLENGTHMEASURE' })
  const mapProps: Array<[string, AnyLine]> = mapValues(diff).flatMap((v, i): Array<[string, AnyLine]> => {
    if (v === null) return []
    const name = MAP_PROPS[i]
    return [[name, i < 3 ? length(v) : { ...real(v), name: 'IFCREAL' }]]
  })
  const crsProps: Array<[string, AnyLine]> = [['Name', { type: STRING_TAG, value: encodeStepText(diff.crsName), name: 'IFCLABEL' }]]

  const existing = findSitePsets(api, modelId, diff.siteId)
  if (existing.size > 0) {
    if (diff.mode === 'create') throw new Error(`#${diff.siteId} already carries ePset_MapConversion`)
    setPsetProps(api, modelId, existing.get('ePset_MapConversion'), mapProps, written)
    setPsetProps(api, modelId, existing.get('ePset_ProjectedCRS'), crsProps, written)
    return
  }
  if (diff.mode === 'update') throw new Error(`#${diff.siteId} has no ePset_MapConversion to update`)
  if (!diff.guids) throw new Error('an IFC2x3 map conversion needs GUIDs for its property sets')
  const owner = ownerHistoryFor(api, modelId, diff.siteId)
  if (!owner) throw new Error('IFC2x3 needs an OwnerHistory and the file has none')
  createPset(api, modelId, diff.siteId, 'ePset_MapConversion', mapProps, diff.guids.psetMap, diff.guids.rel, owner)
  createPset(api, modelId, diff.siteId, 'ePset_ProjectedCRS', crsProps, diff.guids.psetCrs, diff.guids.relCrs, owner)
}

/** psetName → pset id, for the ePsets of a site (one pass over the property rels). */
function findSitePsets(api: IfcAPI, modelId: number, siteId: number): Map<string, number> {
  const out = new Map<string, number>()
  for (const relId of idsOfType(api, modelId, IFCRELDEFINESBYPROPERTIES)) {
    const args = rawArgs(api, modelId, relId)
    if (!refsIn(args[4]).includes(siteId)) continue
    for (const psetId of refsIn(args[5])) {
      const pset = api.GetRawLineData(modelId, psetId)
      const name = pset?.type === IFCPROPERTYSET ? pset.arguments?.[2]?.value : undefined
      if (name === 'ePset_MapConversion' || name === 'ePset_ProjectedCRS') out.set(name, psetId)
    }
  }
  return out
}

function propertyLine(id: number, name: string, value: AnyLine): AnyLine {
  return { expressID: id, type: IFCPROPERTYSINGLEVALUE, Name: { type: STRING_TAG, value: name }, Description: null, NominalValue: value, Unit: null }
}

/** Overwrite (or add) single values in an existing pset. */
function setPsetProps(api: IfcAPI, modelId: number, psetId: number | undefined, props: Array<[string, AnyLine]>, written?: WrittenLines): void {
  if (psetId === undefined) return
  const pset: AnyLine = readLine(api, modelId, psetId, written)
  const has: AnyLine[] = [...(pset.HasProperties ?? [])]
  const byName = new Map<string, number>()
  for (const h of has) {
    const p = api.GetRawLineData(modelId, h.value)
    if (p?.type === IFCPROPERTYSINGLEVALUE) byName.set(p.arguments?.[0]?.value, h.value)
  }
  let added = false
  for (const [name, value] of props) {
    const id = byName.get(name) ?? nextId(api, modelId)
    api.WriteLine(modelId, propertyLine(id, name, value))
    written?.delete(id)
    if (!byName.has(name)) { has.push(ref(id)); added = true }
  }
  if (added) { pset.HasProperties = has; writeLine(api, modelId, pset, written) }
}

function createPset(
  api: IfcAPI, modelId: number, elementId: number, name: string,
  props: Array<[string, AnyLine]>, psetGuid: string, relGuid: string, owner: AnyLine,
): void {
  const propIds: number[] = []
  for (const [pname, value] of props) {
    const id = nextId(api, modelId)
    api.WriteLine(modelId, propertyLine(id, pname, value))
    propIds.push(id)
  }
  const psetId = nextId(api, modelId)
  api.WriteLine(modelId, {
    expressID: psetId, type: IFCPROPERTYSET,
    GlobalId: { type: STRING_TAG, value: psetGuid }, OwnerHistory: owner,
    Name: { type: STRING_TAG, value: name }, Description: null,
    HasProperties: propIds.map(ref),
  } as AnyLine)
  writeRaw(api, modelId, nextId(api, modelId), IFCRELDEFINESBYPROPERTIES,
    [str(relGuid), owner, null, null, [ref(elementId)], ref(psetId)])
}

function applyLengthUnit(api: IfcAPI, modelId: number, diff: Diff<'SET_LENGTH_UNIT'>, written?: WrittenLines): void {
  const ua = api.GetRawLineData(modelId, diff.unitAssignmentId)
  if (!ua || ua.type !== IFCUNITASSIGNMENT) throw new Error(`#${diff.unitAssignmentId} is not an IfcUnitAssignment`)
  const units: AnyLine[] = Array.isArray(ua.arguments[0]) ? [...ua.arguments[0]] : []
  const unitLine = (id: number): AnyLine => ({
    expressID: id, type: IFCSIUNIT, Dimensions: null,
    UnitType: enumOf('LENGTHUNIT'), Prefix: diff.prefix ? enumOf(diff.prefix) : null, Name: enumOf('METRE'),
  })
  // The current length unit: the one named, else the first LENGTHUNIT found.
  const isLength = (id: number): boolean => {
    const raw = api.GetRawLineData(modelId, id)
    return !!raw && raw.arguments?.some((a: AnyLine) => a?.type === ENUM && a.value === 'LENGTHUNIT')
  }
  const current = diff.oldUnitId ?? units.map((u) => u?.value).find((id) => typeof id === 'number' && isLength(id))
  const currentRaw = current !== undefined && current !== null ? api.GetRawLineData(modelId, current) : undefined
  if (currentRaw?.type === IFCSIUNIT) {
    // Same SI unit, only the prefix changes: update it in place.
    api.WriteLine(modelId, unitLine(current as number) as AnyLine)
    written?.delete(current as number)
    return
  }
  const newId = nextId(api, modelId)
  api.WriteLine(modelId, unitLine(newId) as AnyLine)
  const rest = units.filter((u) => u?.value !== current)
  writeRaw(api, modelId, diff.unitAssignmentId, IFCUNITASSIGNMENT, [[...rest, ref(newId)]], written)
}

const QUANTITY_CODE = { length: IFCQUANTITYLENGTH, area: IFCQUANTITYAREA, volume: IFCQUANTITYVOLUME, weight: IFCQUANTITYWEIGHT } as const

/** qto names already on an element: element id → names, built once per export. */
const qtoIndexes = new WeakMap<object, Map<number, Set<string>>>()

function qtoNamesOf(api: IfcAPI, modelId: number, elementId: number, written?: WrittenLines): Set<string> {
  let index = written ? qtoIndexes.get(written) : undefined
  if (!index) {
    index = new Map()
    for (const relId of idsOfType(api, modelId, IFCRELDEFINESBYPROPERTIES)) {
      const args = rawArgs(api, modelId, relId)
      for (const defId of refsIn(args[5])) {
        const def = api.GetRawLineData(modelId, defId)
        if (def?.type !== IFCELEMENTQUANTITY) continue
        const name = def.arguments?.[2]?.value
        if (typeof name !== 'string') continue
        for (const el of refsIn(args[4])) {
          const set = index.get(el) ?? new Set<string>()
          set.add(name)
          index.set(el, set)
        }
      }
    }
    if (written) qtoIndexes.set(written, index)
  }
  let set = index.get(elementId)
  if (!set) { set = new Set(); index.set(elementId, set) }
  return set
}

function applyAddQto(api: IfcAPI, modelId: number, diff: Diff<'ADD_QTO'>, written?: WrittenLines): void {
  if (!api.GetRawLineData(modelId, diff.expressId)) throw new Error(`#${diff.expressId} not found`)
  if (diff.quantities.length === 0) throw new Error('no quantities to write')
  const names = qtoNamesOf(api, modelId, diff.expressId, written)
  if (names.has(diff.qtoName)) throw new Error(`#${diff.expressId} already has ${diff.qtoName}; measured data is never overwritten`)
  const ifc2x3 = schemaOf(api, modelId) === 'IFC2X3'
  const owner = ownerHistoryFor(api, modelId, diff.expressId)
  if (ifc2x3 && !owner) throw new Error('IFC2x3 needs an OwnerHistory and the file has none')

  const qIds: number[] = []
  for (const q of diff.quantities) {
    const id = nextId(api, modelId)
    // Name, Description, Unit, Value (+ Formula in IFC4).
    const args: AnyLine[] = [str(q.name), null, null, real(q.value)]
    if (!ifc2x3) args.push(null)
    writeRaw(api, modelId, id, QUANTITY_CODE[q.kind], args)
    qIds.push(id)
  }
  const qtoId = nextId(api, modelId)
  writeRaw(api, modelId, qtoId, IFCELEMENTQUANTITY,
    [str(diff.qtoGuid), owner, str(diff.qtoName), null, str(diff.method), qIds.map(ref)])
  writeRaw(api, modelId, nextId(api, modelId), IFCRELDEFINESBYPROPERTIES,
    [str(diff.relGuid), owner, null, null, [ref(diff.expressId)], ref(qtoId)])
  names.add(diff.qtoName)
}

/**
 * Write a new IfcRelContainedInSpatialStructure holding `elementId` in
 * `structureId` (a storey with no containment yet). The OwnerHistory is the
 * structure's own, else the file's first one (mandatory in IFC2x3).
 */
function createContainment(
  api: IfcAPI, modelId: number, structureId: number, elementId: number,
  guid: string | undefined, written?: WrittenLines,
): void {
  if (!guid) throw new Error(`#${structureId} has no containment relationship and the edit carries no GUID for a new one`)
  const structure: AnyLine = readLine(api, modelId, structureId, written)
  let ownerHistory: AnyLine = structure?.OwnerHistory?.value ? { type: 5, value: structure.OwnerHistory.value } : null
  if (!ownerHistory) {
    const ids = api.GetLineIDsWithType(modelId, IFCOWNERHISTORY)
    if (ids.size() > 0) ownerHistory = { type: 5, value: ids.get(0) }
  }
  const rel: AnyLine = {
    expressID: api.GetMaxExpressID(modelId) + 1,
    type: IFCRELCONTAINEDINSPATIALSTRUCTURE,
    GlobalId: { type: STRING_TAG, value: guid },
    OwnerHistory: ownerHistory,
    Name: null,
    Description: null,
    RelatedElements: [{ type: 5, value: elementId }],
    RelatingStructure: { type: 5, value: structureId },
  }
  writeLine(api, modelId, rel, written)
}

// ── Lines web-ifc cannot read back whole ─────────────────────────────────────

/**
 * The text-bearing line a diff rewrites, when it is known up front (REPARENT,
 * SET_MAP_CONVERSION and SET_LENGTH_UNIT find their own; ADD_QTO only adds lines).
 */
export function targetLineOf(diff: EditDiff): number | undefined {
  switch (diff.type) {
    case 'RENAME':
    case 'FIX_GUID':
    case 'SET_GEOREF':    return diff.expressId
    case 'RECLASSIFY':    return diff.expressId
    case 'SET_PLACEMENT_LOCATION': return diff.axisPlacementId
    case 'SET_STOREY_ELEVATION': return diff.expressId
    case 'SET_PROPERTY':  return diff.propExpressId
    default:              return undefined
  }
}

/** Every line `diffs` rewrite that is known up front. */
export function lineIdsOf(diffs: readonly EditDiff[]): Set<number> {
  const ids = new Set<number>()
  for (const d of diffs) {
    const id = targetLineOf(d)
    if (id !== undefined) ids.add(id)
    if (d.type === 'RECLASSIFY' && d.typeId !== undefined) ids.add(d.typeId)
  }
  return ids
}

/** Text values among raw line arguments: strings and typed text (IFCLABEL('x')), never enums. */
function textValues(args: unknown, out: string[] = []): string[] {
  if (Array.isArray(args)) {
    for (const a of args) textValues(a, out)
  } else if (args && typeof args === 'object') {
    const v = args as { type?: unknown; value?: unknown }
    if ((v.type === 1 || v.type === 2) && typeof v.value === 'string') out.push(v.value)
    else if (Array.isArray(v.value)) textValues(v.value, out)
  }
  return out
}

/** Quoted literals with something between the quotes, in one instance's STEP text. */
export function nonEmptyLiterals(text: string): number {
  let count = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "'") continue
    let length = 0
    i++
    while (i < text.length) {
      if (text[i] === "'") {
        if (text[i + 1] === "'") { length++; i += 2; continue } // '' is an escaped quote
        break
      }
      length++
      i++
    }
    if (length > 0) count++
  }
  return count
}

const latin1 = new TextDecoder('latin1')

interface Span { from: number; to: number }

/**
 * Where each wanted instance ("#12=IFCWALL(…);") sits in the file, found in
 * one pass over the bytes. Strings and comments are skipped as such, so a ';'
 * or a '#' inside them never starts or ends an instance.
 */
export function instanceSpans(bytes: Uint8Array, ids: ReadonlySet<number>): Map<number, Span> {
  const out = new Map<number, Span>()
  if (ids.size === 0) return out
  const n = bytes.length
  let inString = false
  let atStatement = true // just after ';' (or at the start), whitespace aside
  let i = 0
  while (i < n) {
    const c = bytes[i]
    if (inString) {
      if (c === 0x27) inString = false // a doubled quote closes and reopens: same result
      i++
      continue
    }
    if (c === 0x27) { inString = true; atStatement = false; i++; continue }
    if (c === 0x2f && bytes[i + 1] === 0x2a) { // /* comment */
      i += 2
      while (i < n && !(bytes[i] === 0x2a && bytes[i + 1] === 0x2f)) i++
      i += 2
      continue
    }
    if (c === 0x3b) { atStatement = true; i++; continue }
    if (atStatement && c === 0x23) { // '#' opening an instance
      let j = i + 1
      let id = 0
      while (j < n && bytes[j] >= 0x30 && bytes[j] <= 0x39) { id = id * 10 + (bytes[j] - 0x30); j++ }
      atStatement = false
      if (j > i + 1 && ids.has(id)) {
        let k = j
        let str = false
        while (k < n) {
          const d = bytes[k]
          if (str) { if (d === 0x27) str = false }
          else if (d === 0x27) str = true
          else if (d === 0x3b) break
          k++
        }
        out.set(id, { from: i, to: Math.min(n, k + 1) })
        if (out.size === ids.size) break
        i = k + 1
        atStatement = true
        continue
      }
      i = j
      continue
    }
    if (c !== 0x20 && c !== 0x0a && c !== 0x0d && c !== 0x09) atStatement = false
    i++
  }
  return out
}

/** The STEP text of each wanted instance, read straight from the file bytes. */
export function instanceTexts(bytes: Uint8Array, ids: ReadonlySet<number>): Map<number, string> {
  const out = new Map<number, string>()
  for (const [id, { from, to }] of instanceSpans(bytes, ids)) out.set(id, latin1.decode(bytes.subarray(from, to)))
  return out
}

// ── Leaving the rest of the file alone ───────────────────────────────────────

/**
 * Record the expressID of every line written or deleted through `api` from now
 * on. Returns the live set and a function that stops recording.
 */
export function trackWrites(api: IfcAPI): { touched: Set<number>; stop: () => void } {
  const touched = new Set<number>()
  const { WriteLine, WriteRawLineData, DeleteLine } = api
  api.WriteLine = function (this: IfcAPI, modelId: number, line: AnyLine) {
    if (typeof line?.expressID === 'number' && line.expressID >= 0) touched.add(line.expressID)
    return WriteLine.call(this, modelId, line)
  } as typeof api.WriteLine
  api.WriteRawLineData = function (modelId, line) {
    touched.add(line.ID)
    return WriteRawLineData.call(this, modelId, line)
  }
  api.DeleteLine = function (modelId, id) {
    touched.add(id)
    return DeleteLine.call(this, modelId, id)
  }
  return { touched, stop: () => Object.assign(api, { WriteLine, WriteRawLineData, DeleteLine }) }
}

/** Offset of the ENDSEC that closes the data section, or -1. */
function lastEndsec(bytes: Uint8Array): number {
  const mark = [0x45, 0x4e, 0x44, 0x53, 0x45, 0x43] // ENDSEC
  for (let i = bytes.length - mark.length; i >= 0; i--) {
    if (mark.every((c, j) => bytes[i + j] === c)) return i
  }
  return -1
}

/**
 * One line as web-ifc saved it, with two things put right: the 'true' /
 * 'false' escape of `encodeStepText`, and a REAL without its decimal point
 * ("1E+21"), which ISO 10303-21 does not allow.
 */
function tidyLine(bytes: Uint8Array): Uint8Array {
  const text = latin1.decode(bytes)
  const tidy = text
    .replace(/'\\X\\74rue'/g, "'true'")
    .replace(/'\\X\\66alse'/g, "'false'")
    .replace(/'(?:[^']|'')*'|(?<![\w.])(\d+)(?=E[+-]?\d)/g, (m, digits?: string) => (digits ? `${digits}.` : m))
  // ASCII in, ASCII out: web-ifc escapes everything else.
  return tidy === text ? bytes : new TextEncoder().encode(tidy)
}

/**
 * The original file with only the touched lines taken from `saved`. SaveModel
 * writes every line again — in another order, without comments, with its own
 * header — so what nobody edited would differ from what was delivered. Here
 * those bytes are copied. Null when the original has no data section to splice.
 */
export function spliceEdits(original: Uint8Array, saved: Uint8Array, touched: ReadonlySet<number>): Uint8Array | null {
  const end = lastEndsec(original)
  if (end < 0) return null
  const before = instanceSpans(original, touched)
  const after = instanceSpans(saved, touched)

  const eol = original.includes(0x0d) ? [0x0d, 0x0a] : [0x0a]
  const parts: Uint8Array[] = []
  let at = 0
  for (const [id, { from, to }] of [...before].sort((a, b) => a[1].from - b[1].from)) {
    parts.push(original.subarray(at, from))
    at = to
    const now = after.get(id)
    if (now) { parts.push(tidyLine(saved.subarray(now.from, now.to))); continue }
    // Deleted: its line break goes with it.
    if (original[at] === 0x0d) at++
    if (original[at] === 0x0a) at++
  }
  parts.push(original.subarray(at, end))
  for (const id of [...touched].sort((a, b) => a - b)) {
    const now = before.has(id) ? undefined : after.get(id)
    if (now) parts.push(tidyLine(saved.subarray(now.from, now.to)), new Uint8Array(eol))
  }
  parts.push(original.subarray(end))

  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let offset = 0
  for (const p of parts) { out.set(p, offset); offset += p.length }
  return out
}

/**
 * The lines among `ids` whose text web-ifc read as '' although the file holds
 * something there (see point 3 at the top). Only lines with an empty text
 * value are looked up in the bytes, so a file without any costs one
 * GetRawLineData per edited line and no scan at all.
 */
export function findLossyLines(api: IfcAPI, modelId: number, bytes: Uint8Array, ids: Iterable<number>): Set<number> {
  const decodedNonEmpty = new Map<number, number>()
  for (const id of ids) {
    let values: string[]
    try { values = textValues(api.GetRawLineData(modelId, id)?.arguments) } catch { continue }
    if (!values.includes('')) continue // nothing read as empty: nothing lost
    decodedNonEmpty.set(id, values.filter((v) => v !== '').length)
  }
  const lossy = new Set<number>()
  if (decodedNonEmpty.size === 0) return lossy
  for (const [id, text] of instanceTexts(bytes, new Set(decodedNonEmpty.keys()))) {
    if (nonEmptyLiterals(text) > (decodedNonEmpty.get(id) ?? 0)) lossy.add(id)
  }
  return lossy
}

/**
 * Apply every diff of one export in order, sharing one line store between
 * them. A diff web-ifc refuses is skipped and counted, never fatal: the rest
 * of the edits still reach the file. Diffs are not deduplicated; the last one
 * on a field wins, as the editor history means it to.
 *
 * `lossy` (from findLossyLines) names lines a rewrite would damage: a diff on
 * one is skipped and counted the same way.
 */
export function applyDiffs(
  api: IfcAPI,
  modelId: number,
  diffs: readonly EditDiff[],
  onSkip?: (diff: EditDiff, err: unknown) => void,
  lossy?: ReadonlySet<number>,
): number {
  const written: WrittenLines = new Map()
  let skipped = 0
  for (const diff of diffs) {
    try {
      const target = targetLineOf(diff)
      const extra = diff.type === 'RECLASSIFY' ? diff.typeId : undefined
      if (extra !== undefined && lossy?.has(extra)) {
        throw new Error(`#${extra} holds text the IFC reader cannot read back; rewriting it would blank that text`)
      }
      if (target !== undefined && lossy?.has(target)) {
        throw new Error(`#${target} holds text the IFC reader cannot read back; rewriting it would blank that text`)
      }
      applyDiff(api, modelId, diff, written)
    } catch (err) {
      skipped++
      onSkip?.(diff, err)
    }
  }
  return skipped
}

// ── Audit trail ───────────────────────────────────────────────────────────────

/** What the verified-fix loop records in the file it wrote. */
export interface AutoFixAudit {
  /** ISO 8601 timestamp of the run. */
  appliedAt: string
  fixCount: number
  rulesFixed: string[]
  toolVersion: string
  /** GlobalIds for the new IfcPropertySet and its IfcRelDefinesByProperties. */
  psetGuid: string
  relGuid: string
}

export const AUTOFIX_PSET_NAME = 'IFCVO_AutoFix'

/**
 * Create an IfcPropertySet "IFCVO_AutoFix" attached to the IfcProject, so the
 * file itself says which fixes were applied, when, and by what. Only new lines
 * are written; nothing existing is touched. Returns the pset's expressID, or
 * null when the file has no IfcProject to hang it on.
 */
export function appendAuditPset(api: IfcAPI, modelId: number, audit: AutoFixAudit): number | null {
  const projects = api.GetLineIDsWithType(modelId, IFCPROJECT)
  if (projects.size() === 0) return null
  const projectId = projects.get(0)
  const project: AnyLine = api.GetLine(modelId, projectId)
  let ownerHistory: AnyLine = project?.OwnerHistory?.value ? { type: 5, value: project.OwnerHistory.value } : null
  if (!ownerHistory) {
    const ids = api.GetLineIDsWithType(modelId, IFCOWNERHISTORY)
    if (ids.size() > 0) ownerHistory = { type: 5, value: ids.get(0) }
  }
  // IFC2x3 makes OwnerHistory mandatory on IfcRoot: with none to reuse, a
  // pset would be invalid, so the audit is skipped rather than written with $.
  if (!ownerHistory && /^IFC2X3/i.test(api.GetModelSchema(modelId) ?? '')) return null

  let next = api.GetMaxExpressID(modelId) + 1
  const text = (value: string, name: string): AnyLine => ({ type: STRING_TAG, value: encodeStepText(value), name })
  const props: Array<[string, AnyLine]> = [
    ['AppliedAt', text(audit.appliedAt, 'IFCLABEL')],
    ['FixCount', { type: 10, value: audit.fixCount, name: 'IFCINTEGER' }],
    ['RulesFixed', text(audit.rulesFixed.join(','), 'IFCTEXT')],
    ['ToolVersion', text(audit.toolVersion, 'IFCLABEL')],
  ]
  const propIds: number[] = []
  for (const [name, value] of props) {
    const id = next++
    api.WriteLine(modelId, {
      expressID: id, type: IFCPROPERTYSINGLEVALUE,
      Name: { type: STRING_TAG, value: name }, Description: null, NominalValue: value, Unit: null,
    } as AnyLine)
    propIds.push(id)
  }
  const psetId = next++
  api.WriteLine(modelId, {
    expressID: psetId, type: IFCPROPERTYSET,
    GlobalId: { type: STRING_TAG, value: audit.psetGuid }, OwnerHistory: ownerHistory,
    Name: { type: STRING_TAG, value: AUTOFIX_PSET_NAME }, Description: null,
    HasProperties: propIds.map((value) => ({ type: 5, value })),
  } as AnyLine)
  // Raw: the typed writer throws on IFC4's select-typed RelatingPropertyDefinition.
  api.WriteRawLineData(modelId, {
    ID: next++, type: IFCRELDEFINESBYPROPERTIES,
    arguments: [
      { type: STRING_TAG, value: audit.relGuid }, ownerHistory, null, null,
      [{ type: 5, value: projectId }], { type: 5, value: psetId },
    ],
  } as AnyLine)
  return psetId
}

// ── One export ────────────────────────────────────────────────────────────────

/**
 * Write `diffs` (and the audit pset) into the open model and return the file.
 * Only the lines written here come from web-ifc; every other byte is the
 * original's.
 */
export function writeEdits(
  api: IfcAPI,
  modelId: number,
  bytes: Uint8Array,
  diffs: readonly EditDiff[],
  audit?: AutoFixAudit | null,
  onSkip?: (diff: EditDiff, err: unknown) => void,
): { saved: Uint8Array; skippedDiffs: number } {
  // Lines whose text the reader drops ('a\b'): a rewrite would blank it, so
  // their diffs are skipped and counted rather than written.
  const lossy = findLossyLines(api, modelId, bytes, lineIdsOf(diffs))
  const { touched, stop } = trackWrites(api)
  try {
    const skippedDiffs = applyDiffs(api, modelId, diffs, onSkip, lossy)
    if (audit) appendAuditPset(api, modelId, audit)
    if (touched.size === 0) return { saved: bytes, skippedDiffs }
    const rewritten = api.SaveModel(modelId)
    return { saved: spliceEdits(bytes, rewritten, touched) ?? rewritten, skippedDiffs }
  } finally { stop() }
}
