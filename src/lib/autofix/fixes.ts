// ─── IFC auto-fix ─────────────────────────────────────────────────────────────
// Rewrites an IFC file so the most frequent Health Score findings disappear:
//
//   RULE_MISSING_TYPE    → create one IfcXxxType per (class, type name) group
//                          and link the occurrences with IfcRelDefinesByType.
//   RULE_DUPLICATE_NAME  → make sibling names unique (suffix with the Tag —
//                          the authoring tool's element id — or a counter).
//   RULE_ORPHAN_ELEMENT  → contain uncontained elements, but only where the
//                          answer is unambiguous: the structure they are
//                          already referenced in, the model's only storey, or
//                          (no building) the model's only site.
//   RULE_ELEMENT_IN_BUILDING → move elements from a building that has exactly
//                          one storey into that storey.
//
// Conservative by design: only classes whose type entity we can write
// correctly for the file's schema are touched; everything else is reported as
// "left as is". Pure and isomorphic (see step.ts).

import {
  readStep, writeStep, writeEntity, replaceEntity, appendEntities, nextId, strValue,
  type StepEntity, type StepFile, type StepValue,
} from './step'
import { suggestProxies, reclassifyProxies, PROXY_TARGET_LABEL, type ProxySuggestion, type ProxyTarget } from './proxy'

export interface AutoFixReport {
  schema: StepFile['schema']
  missingType: { typesCreated: number; elementsLinked: number; skippedClasses: Record<string, number> }
  duplicateName: { renamed: number; groups: number }
  /** Containment fixes: elements newly contained, elements moved building → storey, orphans left (ambiguous target). */
  containment: { contained: number; moved: number; leftAmbiguous: number }
  /** Proxy groups we could reclassify — applied only when the user confirms them. */
  proxySuggestions: ProxySuggestion[]
  proxiesReclassified: number
  /** Human-readable list of what changed, for the before/after view. */
  changes: string[]
}

export interface AutoFixOptions {
  fixMissingType?: boolean
  fixDuplicateName?: boolean
  fixContainment?: boolean
  /** Proxy groups the user confirmed: rewrite these ids as `target`. */
  reclassify?: { ids: number[]; target: ProxyTarget }[]
  /** Injectable for deterministic tests. */
  newGuid?: () => string
}

// ── Type entities we can write safely ─────────────────────────────────────────
// Occurrence class → [type class, schemas, extra trailing args after PredefinedType].
// IfcBuildingElementType subtypes share the layout
//   (GlobalId, OwnerHistory, Name, Description, ApplicableOccurrence,
//    HasPropertySets, RepresentationMaps, Tag, ElementType, PredefinedType)
// in both IFC2X3 and IFC4. Doors/windows use IfcDoorStyle/IfcWindowStyle in
// IFC2X3, which carry construction data we cannot invent, so they are IFC4-only.

type Schema = StepFile['schema']
interface TypeSpec { type: string; label: string; schemas: Schema[]; extra: StepValue[] }

const NOTDEFINED: StepValue = { k: 'enum', v: 'NOTDEFINED' }
const NULL: StepValue = { k: 'null' }
const BOTH: Schema[] = ['IFC2X3', 'IFC4', 'IFC4X3']
const IFC4UP: Schema[] = ['IFC4', 'IFC4X3']

const TYPE_FOR: Record<string, TypeSpec> = {
  IFCWALL: { type: 'IFCWALLTYPE', label: 'IfcWallType', schemas: BOTH, extra: [] },
  IFCWALLSTANDARDCASE: { type: 'IFCWALLTYPE', label: 'IfcWallType', schemas: BOTH, extra: [] },
  IFCSLAB: { type: 'IFCSLABTYPE', label: 'IfcSlabType', schemas: BOTH, extra: [] },
  IFCBEAM: { type: 'IFCBEAMTYPE', label: 'IfcBeamType', schemas: BOTH, extra: [] },
  IFCCOLUMN: { type: 'IFCCOLUMNTYPE', label: 'IfcColumnType', schemas: BOTH, extra: [] },
  IFCMEMBER: { type: 'IFCMEMBERTYPE', label: 'IfcMemberType', schemas: BOTH, extra: [] },
  IFCPLATE: { type: 'IFCPLATETYPE', label: 'IfcPlateType', schemas: BOTH, extra: [] },
  IFCCOVERING: { type: 'IFCCOVERINGTYPE', label: 'IfcCoveringType', schemas: BOTH, extra: [] },
  IFCRAILING: { type: 'IFCRAILINGTYPE', label: 'IfcRailingType', schemas: BOTH, extra: [] },
  IFCSTAIRFLIGHT: { type: 'IFCSTAIRFLIGHTTYPE', label: 'IfcStairFlightType', schemas: BOTH, extra: [] },
  IFCDOOR: { type: 'IFCDOORTYPE', label: 'IfcDoorType', schemas: IFC4UP, extra: [NOTDEFINED, NULL, NULL] }, // OperationType, ParameterTakesPrecedence, UserDefinedOperationType
  IFCWINDOW: { type: 'IFCWINDOWTYPE', label: 'IfcWindowType', schemas: IFC4UP, extra: [NOTDEFINED, NULL, NULL] },
  IFCSTAIR: { type: 'IFCSTAIRTYPE', label: 'IfcStairType', schemas: IFC4UP, extra: [] },
  IFCROOF: { type: 'IFCROOFTYPE', label: 'IfcRoofType', schemas: IFC4UP, extra: [] },
  IFCFOOTING: { type: 'IFCFOOTINGTYPE', label: 'IfcFootingType', schemas: IFC4UP, extra: [] },
}

/** Physical elements the Health Score looks at (IfcElement subtypes we care about). */
const ELEMENT_CLASSES = new Set([
  ...Object.keys(TYPE_FOR),
  'IFCBUILDINGELEMENTPROXY', 'IFCFURNISHINGELEMENT', 'IFCFLOWSEGMENT', 'IFCFLOWTERMINAL', 'IFCFLOWFITTING',
  'IFCCURTAINWALL', 'IFCRAMP', 'IFCFOOTING', 'IFCPILE', 'IFCSTAIRFLIGHT', 'IFCRAMPFLIGHT',
])

// IfcRoot-derived occurrences: 0 GlobalId, 1 OwnerHistory, 2 Name, 3 Description, 4 ObjectType, …, Tag at 7.
const A_OWNER = 1, A_NAME = 2, A_OBJTYPE = 4, A_TAG = 7

/** "Basic Wall:Generic 200mm:348120" → "Basic Wall:Generic 200mm" (Revit appends the element id). */
export function typeNameFor(e: StepEntity): string {
  // Revit writes "Family:Type:<type element id>" into ObjectType too.
  const objectType = strValue(e.args[A_OBJTYPE]).replace(/:\d+$/, '').trim()
  if (objectType) return objectType
  const name = strValue(e.args[A_NAME]).trim()
  const stripped = name.replace(/:\d+$/, '').trim()
  if (stripped) return stripped
  return `${e.type.replace(/^IFC/, '').toLowerCase()} (untyped)`
}

const IFC_B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
function randomGuid(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  // 128 bits → 22 chars: first char carries 2 bits, then 21 × 6 bits.
  let n = 0n
  for (const b of bytes) n = (n << 8n) | BigInt(b)
  let out = ''
  for (let i = 0; i < 22; i++) { out = IFC_B64[Number(n & 63n)] + out; n >>= 6n }
  return out
}

function fixMissingType(f: StepFile, guid: () => string, report: AutoFixReport): void {
  const typed = new Set<number>()
  for (const e of f.entities.values()) {
    if (e.type !== 'IFCRELDEFINESBYTYPE') continue
    const related = e.args[4]
    if (related?.k === 'list') for (const r of related.items) if (r.k === 'ref') typed.add(r.id)
  }

  // Group untyped occurrences by (type class, type name).
  const groups = new Map<string, { spec: TypeSpec; name: string; members: StepEntity[] }>()
  for (const e of f.entities.values()) {
    if (!ELEMENT_CLASSES.has(e.type) || typed.has(e.id)) continue
    const spec = TYPE_FOR[e.type]
    if (!spec || !spec.schemas.includes(f.schema)) {
      report.missingType.skippedClasses[e.type] = (report.missingType.skippedClasses[e.type] ?? 0) + 1
      continue
    }
    const name = typeNameFor(e)
    const key = `${spec.type}|${name}`
    const g = groups.get(key) ?? { spec, name, members: [] }
    g.members.push(e)
    groups.set(key, g)
  }

  const out: string[] = []
  for (const g of groups.values()) {
    const owner = g.members[0].args[A_OWNER] ?? NULL
    const typeId = nextId(f)
    out.push(writeEntity(typeId, g.spec.type, [
      { k: 'str', v: guid() }, owner, { k: 'str', v: g.name }, NULL, NULL, NULL, NULL, NULL, NULL, NOTDEFINED, ...g.spec.extra,
    ]))
    const relId = nextId(f)
    out.push(writeEntity(relId, 'IFCRELDEFINESBYTYPE', [
      { k: 'str', v: guid() }, owner, NULL, NULL,
      { k: 'list', items: g.members.map((m) => ({ k: 'ref', id: m.id }) as StepValue) },
      { k: 'ref', id: typeId },
    ]))
    report.missingType.typesCreated++
    report.missingType.elementsLinked += g.members.length
    report.changes.push(`Created ${g.spec.label} "${g.name}" for ${g.members.length} element${g.members.length === 1 ? '' : 's'}`)
  }
  if (out.length) appendEntities(f, out)
}

function fixDuplicateNames(f: StepFile, report: AutoFixReport): void {
  // Parent of each element: its spatial container, else its aggregate.
  const parent = new Map<number, number>()
  for (const e of f.entities.values()) {
    if (e.type === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') {
      const related = e.args[4], structure = e.args[5]
      if (related?.k === 'list' && structure?.k === 'ref') for (const r of related.items) if (r.k === 'ref') parent.set(r.id, structure.id)
    }
  }
  for (const e of f.entities.values()) {
    if (e.type === 'IFCRELAGGREGATES') {
      const whole = e.args[4], parts = e.args[5]
      if (whole?.k === 'ref' && parts?.k === 'list') for (const r of parts.items) if (r.k === 'ref' && !parent.has(r.id)) parent.set(r.id, whole.id)
    }
  }

  const groups = new Map<string, StepEntity[]>()
  for (const e of f.entities.values()) {
    if (!ELEMENT_CLASSES.has(e.type) && e.type !== 'IFCSPACE') continue
    const p = parent.get(e.id)
    const name = strValue(e.args[A_NAME]).trim()
    if (p === undefined || !name) continue
    const key = `${p}|${name}`
    const g = groups.get(key) ?? []
    g.push(e)
    groups.set(key, g)
  }

  for (const [key, members] of groups) {
    if (members.length < 2) continue
    report.duplicateName.groups++
    const name = key.slice(key.indexOf('|') + 1)
    const used = new Set<string>()
    members.forEach((e, i) => {
      if (i === 0) { used.add(name); return }
      const tag = strValue(e.args[A_TAG]).trim()
      let candidate = tag ? `${name} [${tag}]` : `${name} (${i + 1})`
      let n = i + 1
      while (used.has(candidate)) candidate = `${name} (${++n})`
      used.add(candidate)
      const args = [...e.args]
      args[A_NAME] = { k: 'str', v: candidate }
      replaceEntity(f, e, args)
      report.duplicateName.renamed++
    })
    report.changes.push(`Made ${members.length} elements named "${name}" unique`)
  }
}

// Classes the validator's containment rules look at (IfcElement occurrences,
// incl. MEP and IFC 4.3 infrastructure). Not IfcEarthworksCut: the standard
// forbids containing it (IfcFeatureElement.NotContained).
const CONTAINABLE = new Set([
  ...ELEMENT_CLASSES,
  'IFCWALL', 'IFCWALLSTANDARDCASE', 'IFCSLAB', 'IFCSLABSTANDARDCASE', 'IFCBEAM', 'IFCBEAMSTANDARDCASE',
  'IFCCOLUMN', 'IFCCOLUMNSTANDARDCASE', 'IFCDOOR', 'IFCWINDOW', 'IFCROOF', 'IFCSTAIR', 'IFCRAILING',
  'IFCMEMBER', 'IFCPLATE', 'IFCCOVERING', 'IFCFLOWCONTROLLER', 'IFCFLOWMOVINGDEVICE',
  'IFCFLOWTREATMENTDEVICE', 'IFCFLOWSTORAGEDEVICE',
  'IFCPIPESEGMENT', 'IFCPIPEFITTING', 'IFCDUCTSEGMENT', 'IFCDUCTFITTING', 'IFCDISTRIBUTIONCHAMBERELEMENT',
  'IFCCABLESEGMENT', 'IFCCABLECARRIERSEGMENT', 'IFCCOURSE', 'IFCPAVEMENT', 'IFCKERB',
  'IFCEARTHWORKSFILL', 'IFCREINFORCEDSOIL', 'IFCSIGN', 'IFCSIGNAL', 'IFCRAIL',
  'IFCTRACKELEMENT', 'IFCBEARING', 'IFCCIVILELEMENT', 'IFCGEOGRAPHICELEMENT', 'IFCELEMENTASSEMBLY',
])

// Fine directly in the building, so not moved to its storey: networks cross
// storeys and foundations sit below them. validator-schema-coverage.test.ts
// checks this against BUILDING_LEVEL_TYPES, which needs web-ifc.
const BUILDING_LEVEL = new Set([
  'IFCFOOTING', 'IFCPILE',
  'IFCFLOWSEGMENT', 'IFCFLOWTERMINAL', 'IFCFLOWFITTING', 'IFCFLOWCONTROLLER', 'IFCFLOWMOVINGDEVICE',
  'IFCFLOWTREATMENTDEVICE', 'IFCFLOWSTORAGEDEVICE',
  'IFCPIPESEGMENT', 'IFCPIPEFITTING', 'IFCDUCTSEGMENT', 'IFCDUCTFITTING', 'IFCDISTRIBUTIONCHAMBERELEMENT',
  'IFCCABLESEGMENT', 'IFCCABLECARRIERSEGMENT',
])

const refsOf = (v: StepValue | undefined): number[] =>
  v?.k === 'list' ? v.items.flatMap((r) => (r.k === 'ref' ? [r.id] : [])) : []

function fixContainment(f: StepFile, guid: () => string, report: AutoFixReport): void {
  const contained = new Map<number, number>()      // element → structure
  const relFor = new Map<number, StepEntity>()      // structure → its first containment rel
  const referenced = new Map<number, number>()     // element → first referencing structure
  const partOf = new Set<number>()                  // parts of an aggregate / nested items
  const covers = new Map<number, number[]>()        // covering → the elements and spaces it covers
  const aggChildren = new Map<number, number[]>()
  const byType = (t: string) => [...f.entities.values()].filter((e) => e.type === t)

  for (const e of f.entities.values()) {
    if (e.type === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') {
      const s = e.args[5]
      if (s?.k !== 'ref') continue
      if (!relFor.has(s.id)) relFor.set(s.id, e)
      for (const id of refsOf(e.args[4])) contained.set(id, s.id)
    } else if (e.type === 'IFCRELREFERENCEDINSPATIALSTRUCTURE') {
      const s = e.args[5]
      if (s?.k === 'ref') for (const id of refsOf(e.args[4])) if (!referenced.has(id)) referenced.set(id, s.id)
    } else if (e.type === 'IFCRELCOVERSBLDGELEMENTS' || e.type === 'IFCRELCOVERSSPACES') {
      const host = e.args[4]
      if (host?.k === 'ref') for (const id of refsOf(e.args[5])) covers.set(id, [...(covers.get(id) ?? []), host.id])
    } else if (e.type === 'IFCRELAGGREGATES' || e.type === 'IFCRELNESTS') {
      const whole = e.args[4]
      const parts = refsOf(e.args[5])
      for (const id of parts) partOf.add(id)
      if (e.type === 'IFCRELAGGREGATES' && whole?.k === 'ref') {
        aggChildren.set(whole.id, [...(aggChildren.get(whole.id) ?? []), ...parts])
      }
    }
  }

  // The one place an uncontained element can go without guessing.
  const storeys = byType('IFCBUILDINGSTOREY')
  const buildings = byType('IFCBUILDING')
  const sites = byType('IFCSITE')
  const defaultTarget = storeys.length === 1 ? storeys[0].id
    : buildings.length === 0 && storeys.length === 0 && sites.length === 1 ? sites[0].id
    : undefined

  const additions = new Map<number, number[]>()   // structure → elements to add
  const removals = new Map<number, Set<number>>()  // rel id → elements to drop
  const add = (structure: number, id: number) => additions.set(structure, [...(additions.get(structure) ?? []), id])

  // A covering is where the thing it covers is. A loose wall is placed below; a loose space is not.
  const placedByHost = (id: number): boolean => (covers.get(id) ?? []).some((host) => {
    const type = f.entities.get(host)?.type ?? ''
    return type === 'IFCSPACE' ? partOf.has(host) : contained.has(host) || partOf.has(host) || CONTAINABLE.has(type)
  })

  for (const e of f.entities.values()) {
    if (!CONTAINABLE.has(e.type) || contained.has(e.id) || partOf.has(e.id) || placedByHost(e.id)) continue
    const target = referenced.get(e.id) ?? defaultTarget
    if (target === undefined) { report.containment.leftAmbiguous++; continue }
    add(target, e.id)
    report.containment.contained++
  }

  // Building → its only storey.
  for (const b of buildings) {
    const onlyStorey = (aggChildren.get(b.id) ?? []).filter((c) => f.entities.get(c)?.type === 'IFCBUILDINGSTOREY')
    if (onlyStorey.length !== 1) continue
    const rel = relFor.get(b.id)
    if (!rel) continue
    const movable = refsOf(rel.args[4]).filter((id) => {
      const type = f.entities.get(id)?.type ?? ''
      return CONTAINABLE.has(type) && !BUILDING_LEVEL.has(type)
    })
    if (movable.length === 0) continue
    removals.set(rel.id, new Set(movable))
    for (const id of movable) add(onlyStorey[0], id)
    report.containment.moved += movable.length
  }

  for (const [relId, drop] of removals) {
    const rel = f.entities.get(relId)!
    const keep = refsOf(rel.args[4]).filter((id) => !drop.has(id))
    const args = [...rel.args]
    args[4] = { k: 'list', items: keep.map((id) => ({ k: 'ref', id }) as StepValue) }
    replaceEntity(f, rel, args)
  }

  const out: string[] = []
  for (const [structure, ids] of additions) {
    const rel = relFor.get(structure)
    if (rel && !removals.has(rel.id)) {
      const args = [...rel.args]
      args[4] = { k: 'list', items: [...refsOf(rel.args[4]), ...ids].map((id) => ({ k: 'ref', id }) as StepValue) }
      replaceEntity(f, rel, args)
    } else {
      const owner = f.entities.get(ids[0])?.args[A_OWNER] ?? NULL
      out.push(writeEntity(nextId(f), 'IFCRELCONTAINEDINSPATIALSTRUCTURE', [
        { k: 'str', v: guid() }, owner, NULL, NULL,
        { k: 'list', items: ids.map((id) => ({ k: 'ref', id }) as StepValue) },
        { k: 'ref', id: structure },
      ]))
    }
  }
  if (out.length) appendEntities(f, out)

  // A containment rel must relate at least one element: drop emptied ones.
  for (const relId of removals.keys()) {
    const rel = f.entities.get(relId)
    if (rel && refsOf(rel.args[4]).length === 0) {
      f.lines[rel.line] = ''   // blank, not spliced: other entities keep their line index
      f.entities.delete(rel.id)
    }
  }

  const { contained: c, moved: m, leftAmbiguous: l } = report.containment
  if (c) report.changes.push(`Placed ${c} uncontained element${c === 1 ? '' : 's'} in a spatial container`)
  if (m) report.changes.push(`Moved ${m} element${m === 1 ? '' : 's'} from the building into its only storey`)
  if (l) report.changes.push(`Left ${l} uncontained element${l === 1 ? '' : 's'} as is — more than one possible container`)
}

export function autoFixIfc(text: string, opts: AutoFixOptions = {}): { text: string; report: AutoFixReport } {
  const f = readStep(text)
  const report: AutoFixReport = {
    schema: f.schema,
    missingType: { typesCreated: 0, elementsLinked: 0, skippedClasses: {} },
    duplicateName: { renamed: 0, groups: 0 },
    containment: { contained: 0, moved: 0, leftAmbiguous: 0 },
    proxySuggestions: [],
    proxiesReclassified: 0,
    changes: [],
  }
  // Confirmed reclassifications first, so the new classes also get their types.
  for (const r of opts.reclassify ?? []) {
    const n = reclassifyProxies(f, r.ids, r.target)
    if (n) {
      report.proxiesReclassified += n
      report.changes.push(`Reclassified ${n} proxy element${n === 1 ? '' : 's'} as ${PROXY_TARGET_LABEL[r.target]}`)
    }
  }
  // Types first: grouping reads the original names (Revit's "Family:Type:id").
  if (opts.fixMissingType !== false) fixMissingType(f, opts.newGuid ?? randomGuid, report)
  if (opts.fixDuplicateName !== false) fixDuplicateNames(f, report)
  if (opts.fixContainment !== false) fixContainment(f, opts.newGuid ?? randomGuid, report)
  report.proxySuggestions = suggestProxies(f)
  return { text: writeStep(f), report }
}

