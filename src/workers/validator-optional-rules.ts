// ─── Optional validator rules (OFF by default) ────────────────────────────────
// RULE_PSET_BOOLEAN_AS_TEXT and RULE_EMPTY_PSET. Not part of DEFAULT_RULES, so
// they never change RULE_COUNT or the certificate version; a profile turns them
// on. Kept apart from validator.worker.ts so they can be read and tested alone.

import {
  IFCPROPERTYSET,
  IFCPROPERTYSINGLEVALUE,
  IFCRELDEFINESBYPROPERTIES,
  type IfcAPI,
} from 'web-ifc'
import type { ValidationIssue } from '../types'
import { ifcClassNameFromCode } from '../lib/ifc-type-names'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLine = any

/** Cap per rule, so a file with one bad pset copied per instance does not flood the panel. */
export const OPTIONAL_RULE_MAX_ISSUES = 500

const TRUE_WORDS = new Set(['yes', 'true', '1', 'si', 'sí', 'ja', 'oui'])
const FALSE_WORDS = new Set(['no', 'false', '0', 'nein', 'non'])

/** Parse yes/no text in the languages tools export ("Sí", "NEIN", "1"); undefined if not boolean-like. */
export function parseBooleanText(text: string): boolean | undefined {
  const v = text.trim().toLowerCase()
  if (TRUE_WORDS.has(v)) return true
  if (FALSE_WORDS.has(v)) return false
  return undefined
}

/** Pset_*Common properties whose schema type is IfcBoolean. */
export const COMMON_BOOLEAN_PROPS = new Set([
  'IsExternal', 'LoadBearing', 'FireExit', 'IsLandmarked', 'Combustible',
  'HandicapAccessible', 'HasSoundAttenuation', 'HasDrive', 'SmokeStop',
  'Compartmentation', 'ExtendToStructure', 'HasNonSkidSurface', 'HasAntiStaticSurface',
  'IsPotable', 'PubliclyAccessible', 'IsDemountable', 'NaturalVentilation',
  'MechanicalVentilation', 'SprinklerProtection', 'SprinklerProtectionAutomatic',
  'SelfClosing',
])

const COMMON_PSET = /^Pset_\w*Common$/i

function refId(v: AnyLine): number | null {
  return v && typeof v === 'object' && typeof v.value === 'number' ? v.value : null
}

function str(v: AnyLine): string | null {
  return v && typeof v === 'object' && typeof v.value === 'string' ? v.value : null
}

/**
 * RelatingPropertyDefinition as a list of ids, from the RAW line: IFC4 allows
 * a set of psets there, and web-ifc's typed GetLine drops such a set.
 */
export function definitionIds(api: IfcAPI, modelId: number, relId: number): number[] {
  const d = api.GetRawLineData(modelId, relId)?.arguments?.[5] as AnyLine
  const list = Array.isArray(d) ? d : [d]
  return list.map(refId).filter((x: number | null): x is number => x !== null)
}

interface PsetUse { rels: number[]; firstElem: number | null }

/** psetId → rels defining it + lowest element id it is attached to. */
function psetUses(api: IfcAPI, modelId: number): Map<number, PsetUse> {
  const uses = new Map<number, PsetUse>()
  const ids = api.GetLineIDsWithType(modelId, IFCRELDEFINESBYPROPERTIES)
  for (let i = 0; i < ids.size(); i++) {
    const relId = ids.get(i)
    let rel: AnyLine
    try { rel = api.GetLine(modelId, relId, false) } catch { continue }
    let first: number | null = null
    for (const r of rel.RelatedObjects ?? []) {
      const id = refId(r)
      if (id !== null && (first === null || id < first)) first = id
    }
    let defs: number[]
    try { defs = definitionIds(api, modelId, relId) } catch { continue }
    for (const psetId of defs) {
      const u = uses.get(psetId) ?? { rels: [], firstElem: null }
      u.rels.push(relId)
      if (first !== null && (u.firstElem === null || first < u.firstElem)) u.firstElem = first
      uses.set(psetId, u)
    }
  }
  return uses
}

type PathOf = (expressId: number) => string[]

function subject(api: IfcAPI, modelId: number, id: number): { globalId: string | null; ifcClass: string; name: string } {
  try {
    const l: AnyLine = api.GetLine(modelId, id, false)
    return {
      globalId: str(l.GlobalId),
      ifcClass: ifcClassNameFromCode(l.type) ?? 'IfcRoot',
      name: str(l.Name) || '(unnamed)',
    }
  } catch {
    return { globalId: null, ifcClass: 'IfcRoot', name: '(unreadable)' }
  }
}

function capIssue(ruleId: string, skipped: number): ValidationIssue {
  return {
    id: crypto.randomUUID(), ruleId, severity: 'info', expressId: 0, globalId: null,
    ifcClass: 'IfcProject', elementName: '(model)',
    message: `${skipped} more found — showing first ${OPTIONAL_RULE_MAX_ISSUES}.`,
    path: [], autoFixable: false,
  }
}

/** Pset_*Common boolean properties written as IfcLabel/IfcText "yes"/"no"/… */
export function rulePsetBooleanAsText(api: IfcAPI, modelId: number, pathOf: PathOf = () => []): ValidationIssue[] {
  const uses = psetUses(api, modelId)
  const issues: ValidationIssue[] = []
  const seen = new Set<number>()
  let skipped = 0
  const psetIds = api.GetLineIDsWithType(modelId, IFCPROPERTYSET)
  for (let i = 0; i < psetIds.size(); i++) {
    const psetId = psetIds.get(i)
    let pset: AnyLine
    try { pset = api.GetLine(modelId, psetId, false) } catch { continue }
    const psetName = str(pset.Name) ?? ''
    if (!COMMON_PSET.test(psetName)) continue
    for (const ref of pset.HasProperties ?? []) {
      const propId = refId(ref)
      if (propId === null || seen.has(propId)) continue
      let prop: AnyLine
      try { prop = api.GetLine(modelId, propId, false) } catch { continue }
      if (prop?.type !== IFCPROPERTYSINGLEVALUE) continue
      const propName = str(prop.Name) ?? ''
      if (!COMMON_BOOLEAN_PROPS.has(propName)) continue
      const nv = prop.NominalValue
      const typeName = typeof nv?.name === 'string' ? nv.name.toUpperCase() : ''
      if (nv?.type !== 1 || (typeName !== 'IFCLABEL' && typeName !== 'IFCTEXT')) continue
      const parsed = parseBooleanText(nv.value)
      if (parsed === undefined) continue
      seen.add(propId)
      if (issues.length >= OPTIONAL_RULE_MAX_ISSUES) { skipped++; continue }
      const target = uses.get(psetId)?.firstElem ?? psetId
      const s = subject(api, modelId, target)
      issues.push({
        id: crypto.randomUUID(),
        ruleId: 'RULE_PSET_BOOLEAN_AS_TEXT',
        severity: 'info',
        expressId: target,
        globalId: s.globalId,
        ifcClass: s.ifcClass,
        elementName: s.name,
        message: `"${propName}" in ${psetName} is text "${nv.value}" — should be IfcBoolean ${parsed ? 'TRUE' : 'FALSE'}.`,
        path: pathOf(target),
        autoFixable: true,
        propertyId: propId,
        psetName,
        propName,
        rawValue: nv.value,
        parsedBoolean: parsed,
      })
    }
  }
  if (skipped > 0) issues.push(capIssue('RULE_PSET_BOOLEAN_AS_TEXT', skipped))
  return issues
}

function collectRefs(v: AnyLine, wanted: Set<number>, out: Set<number>): void {
  if (Array.isArray(v)) { for (const x of v) collectRefs(x, wanted, out); return }
  if (v && typeof v === 'object') {
    if (v.type === 5 && typeof v.value === 'number') { if (wanted.has(v.value)) out.add(v.value) }
    else if (Array.isArray(v.value)) collectRefs(v.value, wanted, out)
  }
}

/**
 * Psets among `wanted` referenced by any line that is NOT an
 * IfcRelDefinesByProperties (a type's HasPropertySets, IfcRelDefinesByTemplate,
 * anything). Deleting those would leave a dangling reference. Walks every raw
 * line, so it only runs when the file has an empty pset.
 */
function psetsReferencedElsewhere(api: IfcAPI, modelId: number, wanted: Set<number>): Set<number> {
  const out = new Set<number>()
  if (wanted.size === 0) return out
  const ids = api.GetAllLines(modelId)
  for (let i = 0; i < ids.size(); i++) {
    const id = ids.get(i)
    if (wanted.has(id)) continue
    let raw: AnyLine
    try { raw = api.GetRawLineData(modelId, id) } catch { continue }
    if (!raw || raw.type === IFCRELDEFINESBYPROPERTIES) continue
    collectRefs(raw.arguments, wanted, out)
    if (out.size === wanted.size) break
  }
  return out
}

/** IfcPropertySet with zero HasProperties. */
export function ruleEmptyPset(api: IfcAPI, modelId: number, pathOf: PathOf = () => []): ValidationIssue[] {
  const uses = psetUses(api, modelId)
  const issues: ValidationIssue[] = []
  let skipped = 0
  const psetIds = api.GetLineIDsWithType(modelId, IFCPROPERTYSET)
  const empty: [number, AnyLine][] = []
  for (let i = 0; i < psetIds.size(); i++) {
    const psetId = psetIds.get(i)
    let pset: AnyLine
    try { pset = api.GetLine(modelId, psetId, false) } catch { continue }
    const props = pset.HasProperties
    if (Array.isArray(props) && props.length > 0) continue
    empty.push([psetId, pset])
  }
  // Types are scanned only when there is an empty pset: deleting one a type
  // still lists would leave a dangling reference, so those are report-only.
  const onTypes = psetsReferencedElsewhere(api, modelId, new Set(empty.map(([id]) => id)))
  for (const [psetId, pset] of empty) {
    if (issues.length >= OPTIONAL_RULE_MAX_ISSUES) { skipped++; continue }
    const use = uses.get(psetId)
    const relIds = use?.rels ?? []
    const psetName = str(pset.Name) ?? '(unnamed pset)'
    issues.push({
      id: crypto.randomUUID(),
      ruleId: 'RULE_EMPTY_PSET',
      severity: 'info',
      expressId: psetId,
      globalId: str(pset.GlobalId),
      ifcClass: 'IfcPropertySet',
      elementName: psetName,
      message: `Property set "${psetName}" has no properties.`,
      path: use?.firstElem != null ? pathOf(use.firstElem) : [],
      // Report-only when something else references it, or no rel reaches it.
      autoFixable: relIds.length > 0 && !onTypes.has(psetId),
      psetId,
      relIds,
      psetName,
    })
  }
  if (skipped > 0) issues.push(capIssue('RULE_EMPTY_PSET', skipped))
  return issues
}
