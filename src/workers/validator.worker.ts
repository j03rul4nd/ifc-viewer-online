// ─── IFC Validator Web Worker ──────────────────────────────────────────────────
// Runs all validation rules off the main thread using web-ifc IfcAPI directly.
//
// Message protocol
// ─────────────────
// IN   { type: 'validate', id: string, buffer: ArrayBuffer (or disk: IfcOnDisk, answered
//        with { type: 'need-bytes', id } when it cannot be read), rules: RulesConfig }
//
// OUT  { type: 'tree',     id: string, tree: SpatialNode[] }
//      { type: 'partial',  id: string, ruleId: string, issues: ValidationIssue[], progress: number }
//      { type: 'done',     id: string, result: ValidationResult }
//      { type: 'error',    id: string, message: string }

import { IfcAPI } from 'web-ifc'
import type { ValidationIssue, ValidationResult, SpatialNode, SpatialElement, RulesConfig } from '../types'
import { validateIfcBuffer, assertModelId } from '../lib/ifc-guards'
import { defaultUnresolvedAxes } from '../lib/ifc-placement-axes'
import { collectPortedElements } from '../lib/ifc-ports'
import { propertyAssignments } from '../lib/ifc-property-assignments'
import { ifcClassNameFromCode } from '../lib/ifc-type-names'
import { createLogger } from '../lib/logger'
import { normalizeIfcSchema, isIfc4x3 } from '../lib/ifc-schema-version'

const log = createLogger('ValidatorWorker')

// Force single-threaded WASM — nested workers (pthreads) fail inside a worker context
;((): void => {
  const _orig = IfcAPI.prototype.Init
  IfcAPI.prototype.Init = function (locateFile) {
    return _orig.call(this, locateFile, /* forceSingleThread */ true)
  }
})()

// ── IFC type constants (web-ifc numeric hashes) ───────────────────────────────

// Import numeric constants from web-ifc (these are exported as plain numbers)
import {
  IFCPROJECT,
  IFCSITE,
  IFCBUILDING,
  IFCBUILDINGSTOREY,
  IFCSPACE,
  IFCZONE,
  IFCELEMENT,
  IFCWALL,
  IFCWALLSTANDARDCASE,
  IFCSLAB,
  IFCSLABSTANDARDCASE,
  IFCBEAM,
  IFCBEAMSTANDARDCASE,
  IFCCOLUMN,
  IFCCOLUMNSTANDARDCASE,
  IFCDOOR,
  IFCWINDOW,
  IFCROOF,
  IFCSTAIR,
  IFCSTAIRFLIGHT,
  IFCRAILING,
  IFCFOOTING,
  IFCPILE,
  IFCFURNISHINGELEMENT,
  IFCFLOWSEGMENT,
  IFCPIPESEGMENT,
  IFCDUCTSEGMENT,
  IFCMEMBER,
  IFCPLATE,
  IFCCOVERING,
  IFCRELAGGREGATES,
  IFCRELCONTAINEDINSPATIALSTRUCTURE,
  IFCRELDEFINESBYTYPE,
  IFCPROPERTYSET,
  IFCPROPERTYSINGLEVALUE,
  IFCRELASSOCIATESMATERIAL,
  IFCELEMENTQUANTITY,
  IFCQUANTITYAREA,
  IFCQUANTITYVOLUME,
  IFCQUANTITYLENGTH,
  IFCQUANTITYCOUNT,
  IFCRELASSOCIATESCLASSIFICATION,
  IFCMATERIALLAYERSET,
  IFCMATERIALLAYERSETUSAGE,
  IFCFLOWFITTING,
  IFCFLOWTERMINAL,
  IFCFLOWCONTROLLER,
  IFCFLOWMOVINGDEVICE,
  IFCFLOWTREATMENTDEVICE,
  IFCFLOWSTORAGEDEVICE,
  IFCBUILDINGELEMENTPROXY,
  IFCBUILDINGELEMENTPART,
  IFCOPENINGELEMENT,
  IFCRELVOIDSELEMENT,
  IFCPROPERTYENUMERATEDVALUE,
  IFCSIUNIT,
  IFCCONVERSIONBASEDUNIT,
  IFCUNITASSIGNMENT,
  IFCPERSON,
  IFCORGANIZATION,
  IFCFACILITY,
  IFCFACILITYPART,
  IFCFACILITYPARTCOMMON,
  IFCROAD,
  IFCROADPART,
  IFCBRIDGE,
  IFCBRIDGEPART,
  IFCRAILWAY,
  IFCRAILWAYPART,
  IFCMARINEFACILITY,
  IFCMARINEPART,
  IFCALIGNMENT,
  IFCREFERENT,
  IFCCAISSONFOUNDATION,
  IFCMOORINGDEVICE,
  IFCNAVIGATIONELEMENT,
  IFCCONVEYORSEGMENT,
  IFCLIQUIDTERMINAL,
  IFCPIPEFITTING,
  IFCDUCTFITTING,
  IFCDISTRIBUTIONCHAMBERELEMENT,
  IFCCABLESEGMENT,
  IFCCABLECARRIERSEGMENT,
  IFCCOURSE,
  IFCPAVEMENT,
  IFCKERB,
  IFCEARTHWORKSFILL,
  IFCEARTHWORKSCUT,
  IFCREINFORCEDSOIL,
  IFCSIGN,
  IFCSIGNAL,
  IFCRAIL,
  IFCTRACKELEMENT,
  IFCBEARING,
  IFCCIVILELEMENT,
  IFCGEOGRAPHICELEMENT,
  IFCELEMENTASSEMBLY,
  IFCCABLESEGMENTTYPE, IFCCABLECARRIERSEGMENTTYPE,
  IFCRELNESTS, IFCRELCOVERSBLDGELEMENTS, IFCRELCOVERSSPACES,
  IFCRELREFERENCEDINSPATIALSTRUCTURE,
} from 'web-ifc'
import { cobieSheetFor, type CobieSheet } from '../lib/cobie/cobie-mapping'
import { suggestStoreyForZ, type StoreyLevel } from '../lib/autofix/storey'
import { rulePsetBooleanAsText, ruleEmptyPset } from './validator-optional-rules'
import { ruleNoGeometry, drawableElementTypes } from './validator-no-geometry'
import {
  BUILDING_LEVEL_TYPES, COMPONENT_TYPES, FACILITY_OR_PART_TYPES, FACILITY_PART_TYPES, FACILITY_TYPES,
  NEVER_CONTAINED_TYPES, SITE_LEVEL_TYPES, SYSTEM_GROUP_TYPES,
  COORDINATE_OPERATION_TYPES, GROUP_ASSIGNMENT_TYPES, hasTypeClass,
} from './validator-classes'
import { handleProbe, type ProbeMessage } from './probes'
import { handleElementsProbe, type ElementsProbeMessage } from './probes/elements'
import type { CobieRow, CobieExtractResult } from '../lib/worker-schemas'
import { collectContextSummary } from '../lib/context/collect' // E-CONTEXT C-1
import { planOffsetFromMeshCentre, formatOffsetKm } from './coordinate-offset'
import { uniqueIdsAcrossTypes } from './unique-ids'
import { letGo } from '../lib/perf/let-go'
import { openIfc, type IfcJob } from '../lib/perf/from-disk'

// ── Typed IFC entity shapes ───────────────────────────────────────────────────
// web-ifc GetLine returns objects where each attribute is an IfcValue wrapper.

interface IfcStringValue { type: 1; value: string }
interface IfcEnumValue   { type: 2; value: string }
interface IfcRefValue    { type: 5; value: number }

type MaybeString = IfcStringValue | null | undefined
type MaybeRef    = IfcRefValue    | null | undefined

interface IfcBaseEntity {
  expressID: number
  type: number
  GlobalId: IfcStringValue
  Name?: MaybeString
  LongName?: MaybeString
  Description?: MaybeString
  ObjectType?: MaybeString
}

interface IfcRelAgg {
  expressID: number; type: number
  RelatingObject: IfcRefValue
  RelatedObjects: IfcRefValue[]
}

interface IfcRelContained {
  expressID: number; type: number
  RelatingStructure: IfcRefValue
  RelatedElements: IfcRefValue[]
}

interface IfcRelDefByType {
  expressID: number; type: number
  RelatingType: IfcRefValue
  RelatedObjects: IfcRefValue[]
}

interface IfcPSet {
  expressID: number; type: number
  Name?: MaybeString
}

// ── Spatial structure type set ────────────────────────────────────────────────

// IFC4x3 infrastructure facilities and their parts. They are spatial structure
// elements on the same footing as IfcBuilding / IfcBuildingStorey.
const INFRA_SPATIAL_TYPES = [...FACILITY_TYPES, ...FACILITY_PART_TYPES]

const SPATIAL_TYPES = new Set([IFCPROJECT, IFCSITE, IFCBUILDING, IFCBUILDINGSTOREY, IFCSPACE, ...INFRA_SPATIAL_TYPES])

// Physical element types to check for orphan / wrong-container rules
const ELEMENT_TYPES = [
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE,
  IFCBEAM, IFCBEAMSTANDARDCASE, IFCCOLUMN, IFCCOLUMNSTANDARDCASE,
  IFCDOOR, IFCWINDOW, IFCROOF, IFCSTAIR, IFCSTAIRFLIGHT,
  IFCRAILING, IFCFOOTING, IFCPILE, IFCFURNISHINGELEMENT,
  IFCFLOWSEGMENT, IFCPIPESEGMENT, IFCDUCTSEGMENT,
  IFCMEMBER, IFCPLATE, IFCCOVERING,
]

// Containment rules (orphan / wrong container) cover more classes than the
// content rules above: MEP fittings and chambers, infrastructure (IFC4x3
// pavement, kerbs, earthworks, rail, signs, bearings), civil/geographic
// elements and proxies. Adding them to ELEMENT_TYPES would also switch on
// material/type/pset checks for them, which is a separate decision.
const CONTAINMENT_ELEMENT_TYPES = Array.from(new Set([
  ...ELEMENT_TYPES,
  IFCFLOWFITTING, IFCFLOWTERMINAL, IFCFLOWCONTROLLER, IFCBUILDINGELEMENTPROXY,
  IFCPIPEFITTING, IFCDUCTFITTING, IFCDISTRIBUTIONCHAMBERELEMENT,
  IFCCABLESEGMENT, IFCCABLECARRIERSEGMENT,
  IFCCOURSE, IFCPAVEMENT, IFCKERB, IFCEARTHWORKSFILL, IFCEARTHWORKSCUT, IFCREINFORCEDSOIL,
  IFCSIGN, IFCSIGNAL, IFCRAIL, IFCTRACKELEMENT, IFCBEARING,
  IFCCAISSONFOUNDATION, IFCMOORINGDEVICE, IFCNAVIGATIONELEMENT,
  IFCCONVEYORSEGMENT, IFCLIQUIDTERMINAL,
  IFCCIVILELEMENT, IFCGEOGRAPHICELEMENT, IFCELEMENTASSEMBLY,
]))

// Classes that only make sense inside a building. Everything else (pipes,
// drainage, railings, foundations, piles, landscape, external works) is at
// home on the site even when the model also has a building.
const BUILDING_ONLY_TYPES = new Set([
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE,
  IFCDOOR, IFCWINDOW, IFCROOF, IFCSTAIR, IFCSTAIRFLIGHT,
  IFCCOLUMN, IFCCOLUMNSTANDARDCASE, IFCBEAM, IFCBEAMSTANDARDCASE,
  IFCCOVERING, IFCFURNISHINGELEMENT,
])

// IFC class name map (type hash → string used in messages and path)
const TYPE_NAME: Record<number, string> = {
  [IFCPROJECT]: 'IfcProject',
  [IFCSITE]: 'IfcSite',
  [IFCBUILDING]: 'IfcBuilding',
  [IFCBUILDINGSTOREY]: 'IfcBuildingStorey',
  [IFCSPACE]: 'IfcSpace',
  [IFCZONE]: 'IfcZone',
  [IFCFACILITY]: 'IfcFacility',
  [IFCFACILITYPART]: 'IfcFacilityPart',
  [IFCFACILITYPARTCOMMON]: 'IfcFacilityPartCommon',
  [IFCROAD]: 'IfcRoad',
  [IFCROADPART]: 'IfcRoadPart',
  [IFCBRIDGE]: 'IfcBridge',
  [IFCBRIDGEPART]: 'IfcBridgePart',
  [IFCRAILWAY]: 'IfcRailway',
  [IFCRAILWAYPART]: 'IfcRailwayPart',
  [IFCMARINEFACILITY]: 'IfcMarineFacility',
  [IFCMARINEPART]: 'IfcMarinePart',
  [IFCWALL]: 'IfcWall',
  [IFCWALLSTANDARDCASE]: 'IfcWall',
  [IFCSLAB]: 'IfcSlab',
  [IFCSLABSTANDARDCASE]: 'IfcSlab',
  [IFCBEAM]: 'IfcBeam',
  [IFCBEAMSTANDARDCASE]: 'IfcBeam',
  [IFCCOLUMN]: 'IfcColumn',
  [IFCCOLUMNSTANDARDCASE]: 'IfcColumn',
  [IFCDOOR]: 'IfcDoor',
  [IFCWINDOW]: 'IfcWindow',
  [IFCROOF]: 'IfcRoof',
  [IFCSTAIR]: 'IfcStair',
  [IFCSTAIRFLIGHT]: 'IfcStairFlight',
  [IFCRAILING]: 'IfcRailing',
  [IFCFOOTING]: 'IfcFooting',
  [IFCPILE]: 'IfcPile',
  [IFCFURNISHINGELEMENT]: 'IfcFurnishingElement',
  [IFCFLOWSEGMENT]: 'IfcFlowSegment',
  [IFCPIPESEGMENT]: 'IfcPipeSegment',
  [IFCDUCTSEGMENT]: 'IfcDuctSegment',
  [IFCMEMBER]: 'IfcMember',
  [IFCPLATE]: 'IfcPlate',
  [IFCCOVERING]: 'IfcCovering',
  [IFCFLOWFITTING]: 'IfcFlowFitting',
  [IFCFLOWTERMINAL]: 'IfcFlowTerminal',
  [IFCFLOWCONTROLLER]: 'IfcFlowController',
  [IFCFLOWMOVINGDEVICE]: 'IfcFlowMovingDevice',
  [IFCFLOWTREATMENTDEVICE]: 'IfcFlowTreatmentDevice',
  [IFCFLOWSTORAGEDEVICE]: 'IfcFlowStorageDevice',
  [IFCBUILDINGELEMENTPROXY]: 'IfcBuildingElementProxy',
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getStr(val: MaybeString): string {
  return val?.value ?? ''
}

function getRefId(val: MaybeRef): number | null {
  return val?.value ?? null
}

function newIssueId(): string {
  return crypto.randomUUID()
}

function getLine<T>(api: IfcAPI, modelId: number, id: number): T {
  return api.GetLine(modelId, id, false) as unknown as T
}

// ── Spatial index ─────────────────────────────────────────────────────────────

interface SpatialIndex {
  /** child expressId → parent expressId (from IfcRelAggregates) */
  aggParent: Map<number, number>
  /** parent expressId → [child expressIds] (from IfcRelAggregates) */
  aggChildren: Map<number, number[]>
  /** element expressId → container expressId (from IfcRelContainedInSpatialStructure) */
  contained: Map<number, number>
  /** container expressId → [element expressIds] */
  containerElements: Map<number, number[]>
  /** child expressId → host expressId (from IfcRelNests: ports, nested fittings) */
  nestParent: Map<number, number>
  /** covering expressId → the elements and spaces it covers (IfcRelCoversBldgElements, IfcRelCoversSpaces) */
  coverHosts: Map<number, number[]>
  /** host expressId → its nested IfcReferent (stations along an alignment) */
  nestedReferents: Map<number, number[]>
  /** Ground → the cuts taken from it (IfcRelVoidsElement). An IfcEarthworksCut may be contained in nothing,
   *  yet it is an object with a volume that people look for: the tree lists it after its ground, and not as a
   *  part of it: hidden or counted with the ground it would hide the hole or lose its volume. */
  earthCuts: Map<number, number[]>
  /** element expressId → structures it is referenced in (IfcRelReferencedInSpatialStructure) */
  referenced: Map<number, number[]>
  /** occurrence expressId → its IfcTypeObject (IfcRelDefinesByType) */
  typeOf: Map<number, number>
  /** IfcTypeObject expressId → names of its HasPropertySets */
  typePsetNames: Map<number, Set<string>>
  /** expressId → entity type hash */
  entityTypes: Map<number, number>
  /** expressId → GlobalId string */
  globalIds: Map<number, string>
  /** GlobalId → expressId (reverse map for duplicate detection) */
  guidToId: Map<string, number>
  /** expressId → name string */
  names: Map<number, string>
}

function buildSpatialIndex(api: IfcAPI, modelId: number): SpatialIndex {
  const idx: SpatialIndex = {
    aggParent:        new Map(),
    aggChildren:      new Map(),
    contained:        new Map(),
    containerElements: new Map(),
    nestParent:       new Map(),
    coverHosts:       new Map(),
    nestedReferents:  new Map(),
    earthCuts:        new Map(),
    referenced:       new Map(),
    typeOf:           new Map(),
    typePsetNames:    new Map(),
    entityTypes:      new Map(),
    globalIds:        new Map(),
    guidToId:         new Map(),
    names:            new Map(),
  }

  // ── IfcRelAggregates ─────────────────────────────────────────────────
  const aggIds = api.GetLineIDsWithType(modelId, IFCRELAGGREGATES)
  for (let i = 0; i < aggIds.size(); i++) {
    try {
      const rel = getLine<IfcRelAgg>(api, modelId, aggIds.get(i))
      const parentId = getRefId(rel.RelatingObject)
      if (parentId === null) continue

      const children = (rel.RelatedObjects ?? [])
        .map((r) => getRefId(r))
        .filter((id): id is number => id !== null)

      for (const child of children) {
        idx.aggParent.set(child, parentId)
      }

      const existing = idx.aggChildren.get(parentId) ?? []
      idx.aggChildren.set(parentId, [...existing, ...children])
    } catch { skipCorrupt() /* corrupt IfcRelAggregates — skip this relation */ }
  }

  // ── IfcRelContainedInSpatialStructure ────────────────────────────────
  const contIds = api.GetLineIDsWithType(modelId, IFCRELCONTAINEDINSPATIALSTRUCTURE)
  for (let i = 0; i < contIds.size(); i++) {
    try {
      const rel = getLine<IfcRelContained>(api, modelId, contIds.get(i))
      const structId = getRefId(rel.RelatingStructure)
      if (structId === null) continue

      const elems = (rel.RelatedElements ?? [])
        .map((r) => getRefId(r))
        .filter((id): id is number => id !== null)

      for (const elem of elems) {
        idx.contained.set(elem, structId)
      }

      const existing = idx.containerElements.get(structId) ?? []
      idx.containerElements.set(structId, [...existing, ...elems])
    } catch { skipCorrupt() /* corrupt IfcRelContainedInSpatialStructure — skip */ }
  }

  // ── IfcRelNests (host → nested parts) ────────────────────────────────
  const nestIds = api.GetLineIDsWithType(modelId, IFCRELNESTS)
  for (let i = 0; i < nestIds.size(); i++) {
    try {
      const rel = getLine<IfcRelAgg>(api, modelId, nestIds.get(i))
      const hostId = getRefId(rel.RelatingObject)
      if (hostId === null) continue
      for (const r of rel.RelatedObjects ?? []) {
        const child = getRefId(r)
        if (child === null || idx.nestParent.has(child)) continue
        idx.nestParent.set(child, hostId)
        // One that is also contained or aggregated is in the tree already.
        if (idx.contained.has(child) || idx.aggParent.has(child) || api.GetLineType(modelId, child) !== IFCREFERENT) continue
        const siblings = idx.nestedReferents.get(hostId)
        if (siblings) siblings.push(child)
        else idx.nestedReferents.set(hostId, [child])
      }
    } catch { skipCorrupt() /* corrupt IfcRelNests — skip */ }
  }

  // ── IfcRelCoversBldgElements, IfcRelCoversSpaces ─────────────────────
  for (const relType of [IFCRELCOVERSBLDGELEMENTS, IFCRELCOVERSSPACES]) {
    const coverIds = api.GetLineIDsWithType(modelId, relType)
    for (let i = 0; i < coverIds.size(); i++) {
      try {
        // IFC2x3 names the space RelatedSpace, later schemas RelatingSpace.
        const rel = getLine<{ RelatingBuildingElement?: MaybeRef; RelatingSpace?: MaybeRef; RelatedSpace?: MaybeRef; RelatedCoverings?: MaybeRef[] }>(api, modelId, coverIds.get(i))
        const hostId = getRefId(rel.RelatingBuildingElement ?? rel.RelatingSpace ?? rel.RelatedSpace ?? null)
        if (hostId === null) continue
        for (const r of rel.RelatedCoverings ?? []) {
          const covering = getRefId(r)
          if (covering !== null) idx.coverHosts.set(covering, [...(idx.coverHosts.get(covering) ?? []), hostId])
        }
      } catch { skipCorrupt() /* corrupt covering relation — skip */ }
    }
  }

  // ── IfcRelVoidsElement, only of IfcEarthworksCut ─────────────────────
  if (api.GetLineIDsWithType(modelId, IFCEARTHWORKSCUT).size() > 0) {
    const voidIds = api.GetLineIDsWithType(modelId, IFCRELVOIDSELEMENT)
    for (let i = 0; i < voidIds.size(); i++) {
      try {
        const rel = getLine<{ RelatingBuildingElement?: unknown; RelatedOpeningElement?: unknown }>(api, modelId, voidIds.get(i))
        const host = getRefId(rel.RelatingBuildingElement as never), cut = getRefId(rel.RelatedOpeningElement as never)
        if (host === null || cut === null || idx.contained.has(cut) || idx.aggParent.has(cut) || api.GetLineType(modelId, cut) !== IFCEARTHWORKSCUT) continue
        const list = idx.earthCuts.get(host)
        if (list) list.push(cut)
        else idx.earthCuts.set(host, [cut])
      } catch { skipCorrupt() /* corrupt IfcRelVoidsElement — skip */ }
    }
  }

  // ── IfcRelReferencedInSpatialStructure ───────────────────────────────
  const refIds = api.GetLineIDsWithType(modelId, IFCRELREFERENCEDINSPATIALSTRUCTURE)
  for (let i = 0; i < refIds.size(); i++) {
    try {
      const rel = getLine<IfcRelContained>(api, modelId, refIds.get(i))
      const structId = getRefId(rel.RelatingStructure)
      if (structId === null) continue
      for (const r of rel.RelatedElements ?? []) {
        const el = getRefId(r)
        if (el === null) continue
        const list = idx.referenced.get(el) ?? []
        list.push(structId)
        idx.referenced.set(el, list)
      }
    } catch { skipCorrupt() /* corrupt IfcRelReferencedInSpatialStructure — skip */ }
  }

  // ── IfcRelDefinesByType + the type's own property sets ───────────────
  // IFC: an occurrence inherits its type's property sets, material and
  // classification. Exporters (Revit, Tekla, Civil 3D) often write them only
  // on the type, so the rules below look there too.
  const relTypeIdsIdx = api.GetLineIDsWithType(modelId, IFCRELDEFINESBYTYPE)
  for (let i = 0; i < relTypeIdsIdx.size(); i++) {
    try {
      const rel = getLine<IfcRelDefByType>(api, modelId, relTypeIdsIdx.get(i))
      const typeObj = getRefId(rel.RelatingType)
      if (typeObj === null) continue
      for (const r of rel.RelatedObjects ?? []) {
        const occ = getRefId(r)
        if (occ !== null) idx.typeOf.set(occ, typeObj)
      }
      if (!idx.typePsetNames.has(typeObj)) {
        const names = new Set<string>()
        try {
          const t = getLine<{ HasPropertySets?: (IfcRefValue | null)[] | null }>(api, modelId, typeObj)
          for (const ref of t.HasPropertySets ?? []) {
            const psId = getRefId(ref as MaybeRef)
            if (psId === null) continue
            try {
              const n = getStr(getLine<IfcPSet>(api, modelId, psId).Name)
              if (n) names.add(n)
            } catch { skipCorrupt() }
          }
        } catch { skipCorrupt() }
        idx.typePsetNames.set(typeObj, names)
      }
    } catch { skipCorrupt() /* corrupt IfcRelDefinesByType — skip */ }
  }

  // ── Pre-load names and GUIDs for spatial structure elements ──────────
  const spatialTypeList = [IFCPROJECT, IFCSITE, IFCBUILDING, IFCBUILDINGSTOREY, IFCSPACE, ...INFRA_SPATIAL_TYPES]
  for (const typeId of spatialTypeList) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        idx.entityTypes.set(id, typeId)
        const guid = getStr(ent.GlobalId)
        const name = getStr(ent.Name)
        idx.globalIds.set(id, guid)
        idx.names.set(id, name)
        if (guid) idx.guidToId.set(guid, id)
      } catch { skipCorrupt() /* corrupt spatial entity — register type only */ }
    }
  }

  return idx
}

// ── Spatial path ──────────────────────────────────────────────────────────────

function getSpatialPath(expressId: number, idx: SpatialIndex): string[] {
  const path: string[] = []
  // Guard against circular aggregations (which RULE_CIRCULAR_REFERENCE reports):
  // without this, a cyclic aggParent chain would loop forever and hang the worker.
  const visited = new Set<number>([expressId])
  let cur: number | undefined = idx.contained.get(expressId) ?? idx.aggParent.get(expressId)
  while (cur !== undefined && !visited.has(cur)) {
    visited.add(cur)
    path.unshift(idx.names.get(cur) ?? `#${cur}`)
    cur = idx.aggParent.get(cur)
  }
  return path
}

// ── Decomposition map builder ─────────────────────────────────────────────────
// Returns physical-element parent→children pairs from IfcRelAggregates.
// Spatial structure elements (project/site/building/storey/space) are excluded
// because they're already represented in the tree hierarchy.
function buildDecompMap(idx: SpatialIndex): [number, number[]][] {
  const result: [number, number[]][] = []
  for (const [parentId, childIds] of idx.aggChildren) {
    if (SPATIAL_TYPES.has(idx.entityTypes.get(parentId) ?? 0)) continue
    if (childIds.length > 0) result.push([parentId, childIds])
  }
  return result
}

// ── Tree builder ──────────────────────────────────────────────────────────────

function buildTree(api: IfcAPI, modelId: number, idx: SpatialIndex): SpatialNode[] {
  const roots: SpatialNode[] = []

  const projectIds = api.GetLineIDsWithType(modelId, IFCPROJECT)
  for (let i = 0; i < projectIds.size(); i++) {
    const root = buildNode(api, modelId, projectIds.get(i), idx)
    if (root) roots.push(root)
  }

  // Fallback: sites without a project parent
  if (roots.length === 0) {
    const siteIds = api.GetLineIDsWithType(modelId, IFCSITE)
    for (let i = 0; i < siteIds.size(); i++) {
      const node = buildNode(api, modelId, siteIds.get(i), idx)
      if (node) roots.push(node)
    }
  }

  return roots
}

function buildNode(
  api: IfcAPI,
  modelId: number,
  expressId: number,
  idx: SpatialIndex,
  visited: Set<number> = new Set(),
): SpatialNode | null {
  // Guard against circular aggregations: without this, a cyclic aggChildren
  // graph would recurse until the worker's call stack overflows.
  if (visited.has(expressId)) return null
  visited.add(expressId)

  let ent: IfcBaseEntity
  try {
    ent = getLine<IfcBaseEntity>(api, modelId, expressId)
  } catch {
    return null
  }

  const typeHash  = ent.type
  const className = TYPE_NAME[typeHash] ?? ifcClassNameFromCode(typeHash) ?? `Ifc#${typeHash}`
  const name      = getStr(ent.Name) || '(unnamed)'
  const globalId  = getStr(ent.GlobalId)

  // Recursively build spatial children (from aggregation)
  const childIds  = idx.aggChildren.get(expressId) ?? []
  const children: SpatialNode[] = []
  for (const childId of childIds) {
    if (SPATIAL_TYPES.has(idx.entityTypes.get(childId) ?? 0) ||
        api.GetLine(modelId, childId, false) !== null) {
      const child = buildNode(api, modelId, childId, idx, visited)
      if (child) children.push(child)
    }
  }

  // Physical elements directly contained in this spatial structure node
  // and the stations nested under it or under one of those (an IfcAlignment is
  // either a node here, aggregated to the project, or a contained element).
  const referentsOf = (id: number): number[] => idx.nestedReferents.get(id) ?? []
  const rawContained = [
    ...referentsOf(expressId),
    ...(idx.containerElements.get(expressId) ?? []).flatMap((id) => [id, ...referentsOf(id), ...(idx.earthCuts.get(id) ?? [])]),
  ]
  const toElement = (elemId: number): SpatialElement => {
    try {
      const elem = getLine<IfcBaseEntity>(api, modelId, elemId)
      return {
        expressId: elemId,
        globalId:  getStr(elem.GlobalId),
        ifcClass:  TYPE_NAME[elem.type] ?? ifcClassNameFromCode(elem.type) ?? `Ifc#${elem.type}`,
        name:      getStr(elem.Name) || `#${elemId}`,
      }
    } catch {
      return { expressId: elemId, globalId: '', ifcClass: 'IfcElement', name: `#${elemId}` }
    }
  }
  // An element's own parts (IfcRelAggregates below an ELEMENT, not a spatial
  // node), flattened. `seen` guards the cycles RULE_CIRCULAR_REFERENCE reports.
  const partsOf = (elemId: number, seen: Set<number>): SpatialElement[] => {
    const out: SpatialElement[] = []
    for (const k of idx.aggChildren.get(elemId) ?? []) {
      if (seen.has(k)) continue
      seen.add(k)
      out.push(toElement(k), ...partsOf(k, seen))
    }
    return out
  }
  const containedElements: SpatialElement[] = rawContained.map((elemId) => {
    const e = toElement(elemId)
    const parts = partsOf(elemId, new Set([elemId]))
    return parts.length ? { ...e, parts } : e
  })

  return {
    expressId,
    globalId,
    ifcClass: className,
    name,
    longName: getStr(ent.LongName) || undefined,
    description: getStr(ent.Description) || undefined,
    children,
    containedElements,
  }
}

// ── Rule implementations ──────────────────────────────────────────────────────

async function ruleEmptyName(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const allTypes = [
    ...ELEMENT_TYPES,
    IFCSPACE, IFCBUILDINGSTOREY, IFCBUILDING, IFCSITE,
  ]

  for (const typeId of allTypes) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        const name = getStr(ent.Name).trim()
        if (name === '') {
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_EMPTY_NAME',
            // Name is OPTIONAL in the schema: a quality gap, not an invalid file.
            severity: 'warning',
            expressId: id,
            globalId: getStr(ent.GlobalId),
            ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
            elementName: '(empty)',
            message: 'Element has no Name',
            path: getSpatialPath(id, idx),
            autoFixable: false,
          })
        }
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleEmptyLongName(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  // IfcSpace — warning (LongName carries room usage)
  const spaceIds = api.GetLineIDsWithType(modelId, IFCSPACE)
  for (let i = 0; i < spaceIds.size(); i++) {
    const id = spaceIds.get(i)
    try {
      const ent = getLine<IfcBaseEntity>(api, modelId, id)
      if (getStr(ent.LongName).trim() === '') {
        issues.push({
          id: newIssueId(), ruleId: 'RULE_EMPTY_LONGNAME', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId), ifcClass: 'IfcSpace',
          elementName: getStr(ent.Name) || '(unnamed)',
          message: 'IfcSpace has no LongName',
          path: getSpatialPath(id, idx), autoFixable: false,
        })
      }
    } catch { skipCorrupt() /* corrupt entity — skip */ }
  }

  // IfcBuildingStorey + IfcBuilding — info (floor/building label useful for documentation)
  for (const [typeId, className] of [
    [IFCBUILDINGSTOREY, 'IfcBuildingStorey'],
    [IFCBUILDING, 'IfcBuilding'],
  ] as const) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        if (getStr(ent.LongName).trim() === '') {
          issues.push({
            id: newIssueId(), ruleId: 'RULE_EMPTY_LONGNAME', severity: 'info',
            expressId: id, globalId: getStr(ent.GlobalId), ifcClass: className,
            elementName: getStr(ent.Name) || '(unnamed)',
            message: `${className} has no LongName`,
            path: getSpatialPath(id, idx), autoFixable: false,
          })
        }
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }

  return issues
}

async function ruleDuplicateName(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  // Group siblings by parent, find duplicate names
  const siblingGroups = new Map<number, Map<string, number[]>>()

  const allTypes = [...ELEMENT_TYPES, IFCSPACE, IFCBUILDINGSTOREY]
  for (const typeId of allTypes) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      try {
        // Skip elements with no resolved parent: "duplicate name among siblings"
        // is meaningless without a real shared parent, and grouping every orphan
        // under a synthetic key would flag unrelated elements as duplicates.
        // Orphans are reported separately by RULE_ORPHAN_ELEMENT.
        const parent = idx.contained.get(id) ?? idx.aggParent.get(id)
        if (parent === undefined) continue
        const ent  = getLine<IfcBaseEntity>(api, modelId, id)
        const name = getStr(ent.Name).trim()
        if (!name) continue

        if (!siblingGroups.has(parent)) siblingGroups.set(parent, new Map())
        const nameMap = siblingGroups.get(parent)!
        const existing = nameMap.get(name) ?? []
        existing.push(id)
        nameMap.set(name, existing)
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }

  for (const [parent, nameMap] of siblingGroups) {
    for (const [name, ids] of nameMap) {
      if (ids.length < 2) continue
      for (const id of ids) {
        try {
          const ent = getLine<IfcBaseEntity>(api, modelId, id)
          const typeId = ent.type
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_DUPLICATE_NAME',
            severity: 'warning',
            expressId: id,
            globalId: getStr(ent.GlobalId),
            ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
            elementName: name,
            message: `Duplicate Name "${name}" among siblings`,
            path: getSpatialPath(id, idx),
            autoFixable: false,
            // The group is (parent, name). Carrying the parent lets the batch
            // fix keep one member per group; the path holds names only.
            scopeId: parent,
          })
        } catch { skipCorrupt() /* corrupt entity — skip */ }
      }
    }
  }
  return issues
}

async function ruleNamingConvention(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  patterns: Record<string, string>,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const compiled: Array<{ className: string; regex: RegExp }> = []

  for (const [cls, pat] of Object.entries(patterns)) {
    try {
      compiled.push({ className: cls, regex: new RegExp(pat) })
    } catch (err: unknown) {
      log.warn(`RULE_NAMING_CONVENTION: invalid pattern for "${cls}": ${pat}`, err)
    }
  }
  if (compiled.length === 0) return issues

  const allTypes = [...ELEMENT_TYPES, IFCSPACE, IFCZONE]
  for (const typeId of allTypes) {
    const className = TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? ''
    const matchingRules = compiled.filter(
      (r) => r.className === className || r.className === `Ifc${className}`,
    )
    if (matchingRules.length === 0) continue

    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      try {
        const ent  = getLine<IfcBaseEntity>(api, modelId, id)
        const name = getStr(ent.Name).trim()
        for (const rule of matchingRules) {
          if (!rule.regex.test(name)) {
            issues.push({
              id: newIssueId(),
              ruleId: 'RULE_NAMING_CONVENTION',
              severity: 'warning',
              expressId: id,
              globalId: getStr(ent.GlobalId),
              ifcClass: className,
              elementName: name || '(empty)',
              message: `Name "${name}" does not match pattern ${rule.regex.toString()}`,
              path: getSpatialPath(id, idx),
              autoFixable: false,
            })
            break
          }
        }
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleMissingType(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  schema: string | null,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const hasType = new Set<number>()

  const relTypeIds = api.GetLineIDsWithType(modelId, IFCRELDEFINESBYTYPE)
  for (let i = 0; i < relTypeIds.size(); i++) {
    try {
      const rel = getLine<IfcRelDefByType>(api, modelId, relTypeIds.get(i))
      for (const ref of rel.RelatedObjects ?? []) {
        const id = getRefId(ref)
        if (id !== null) hasType.add(id)
      }
    } catch { skipCorrupt() /* corrupt relation — skip */ }
  }

  const vecIds = (typeId: number): number[] => {
    const v = api.GetLineIDsWithType(modelId, typeId)
    const a: number[] = []
    for (let i = 0; i < v.size(); i++) a.push(v.get(i))
    return a
  }
  for (const { typeId, id } of uniqueIdsAcrossTypes(ELEMENT_TYPES.filter((t) => hasTypeClass(api, schema, t)), vecIds)) {
    {
      if (!hasType.has(id)) {
        try {
          const ent = getLine<IfcBaseEntity>(api, modelId, id)
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_MISSING_TYPE',
            severity: 'warning',
            expressId: id,
            globalId: getStr(ent.GlobalId),
            ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
            elementName: getStr(ent.Name) || '(unnamed)',
            message: 'Element has no associated IfcTypeObject',
            path: getSpatialPath(id, idx),
            autoFixable: false,
          })
        } catch { skipCorrupt() /* corrupt entity — skip */ }
      }
    }
  }
  return issues
}

async function ruleDuplicateGuid(
  api: IfcAPI,
  modelId: number,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const seen = new Map<string, number>() // guid → first expressId

  // CONTAINMENT_ELEMENT_TYPES is a superset of ELEMENT_TYPES (MEP terminals,
  // fittings, proxies, infra): a copied IfcFlowTerminal must be caught too.
  const allTypes = [...CONTAINMENT_ELEMENT_TYPES, ...Array.from(SPATIAL_TYPES)]
  for (const typeId of allTypes) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      try {
        const ent  = getLine<IfcBaseEntity>(api, modelId, id)
        const guid = getStr(ent.GlobalId)
        if (!guid) continue

        if (seen.has(guid)) {
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_DUPLICATE_GUID',
            severity: 'error',
            expressId: id,
            globalId: guid,
            ifcClass: TYPE_NAME[ent.type] ?? ifcClassNameFromCode(ent.type) ?? 'IfcElement',
            elementName: getStr(ent.Name) || '(unnamed)',
            message: `Duplicate GlobalId "${guid}" (first seen at #${seen.get(guid)})`,
            path: [],
            autoFixable: true,
          })
        } else {
          seen.set(guid, id)
        }
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleMissingPropertySet(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  requiredPsets: Record<string, string[]>,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  if (Object.keys(requiredPsets).length === 0) return issues

  // Build map: element expressId → set of its pset names
  const elemPsets = new Map<number, Set<string>>()

  for (const { definition: psetId, objects } of propertyAssignments(api, modelId, skipCorrupt)) {
    let psetName = ''
    try {
      const pset = getLine<IfcPSet>(api, modelId, psetId)
      if (pset.type === IFCPROPERTYSET) {
        psetName = getStr(pset.Name)
      }
    } catch (err: unknown) {
      log.debug(`RULE_MISSING_PROPERTY_SET: failed to read pset #${psetId}:`, err)
      continue
    }

    for (const elemId of objects) {
      const set = elemPsets.get(elemId) ?? new Set<string>()
      set.add(psetName)
      elemPsets.set(elemId, set)
    }
  }

  for (const [ifcClassName, psetNames] of Object.entries(requiredPsets)) {
    // Collect every type constant that maps to this class name. Several IFC
    // constants share a name (e.g. IFCWALL and IFCWALLSTANDARDCASE both →
    // 'IfcWall'), so matching only the first would silently skip the *Case
    // variants — which are the default export in many authoring tools.
    const typeIds = Object.entries(TYPE_NAME)
      .filter(([, n]) => n === ifcClassName)
      .map(([k]) => parseInt(k))
    if (typeIds.length === 0) continue

    for (const typeId of typeIds) {
      const ids = api.GetLineIDsWithType(modelId, typeId)
      for (let i = 0; i < ids.size(); i++) {
        const id    = ids.get(i)
        const psets = inheritedPsetNames(elemPsets, id, idx)
        for (const required of psetNames) {
          if (!psets.has(required)) {
            const ent = getLine<IfcBaseEntity>(api, modelId, id)
            issues.push({
              id: newIssueId(),
              ruleId: 'RULE_MISSING_PROPERTY_SET',
              severity: 'warning',
              expressId: id,
              globalId: getStr(ent.GlobalId),
              ifcClass: ifcClassName,
              elementName: getStr(ent.Name) || '(unnamed)',
              message: `Missing required property set "${required}"`,
              path: getSpatialPath(id, idx),
              autoFixable: false,
            })
          }
        }
      }
    }
  }
  return issues
}

/** True when the occurrence or its type object is in `set` (IFC type inheritance). */
function selfOrTypeIn(set: Set<number>, id: number, idx: SpatialIndex): boolean {
  if (set.has(id)) return true
  const t = idx.typeOf.get(id)
  return t !== undefined && set.has(t)
}

/** Each property or quantity set held by a type object that has occurrences (HasPropertySets). */
function* typePropertySets(api: IfcAPI, modelId: number, idx: SpatialIndex): Generator<{ typeObj: number; definition: number }> {
  for (const typeObj of new Set(idx.typeOf.values())) {
    let sets: number[]
    try {
      const t = getLine<{ HasPropertySets?: MaybeRef[] | null }>(api, modelId, typeObj)
      sets = (t.HasPropertySets ?? []).map((r) => getRefId(r)).filter((id): id is number => id !== null)
    } catch { skipCorrupt(); continue }
    for (const definition of sets) yield { typeObj, definition }
  }
}

/** True when something below `root` in the aggregation tree, at any depth, passes `test`. */
function anyDescendant(root: number, idx: SpatialIndex, test: (id: number) => boolean): boolean {
  const seen = new Set([root])
  const queue = [root]
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    for (const child of idx.aggChildren.get(id) ?? []) {
      if (seen.has(child)) continue
      if (test(child)) return true
      seen.add(child)
      queue.push(child)
    }
  }
  return false
}

/** Pset names an occurrence carries, including those inherited from its type. */
function inheritedPsetNames(own: Map<number, Set<string>>, id: number, idx: SpatialIndex): Set<string> {
  const out = new Set(own.get(id) ?? [])
  const t = idx.typeOf.get(id)
  if (t !== undefined) {
    for (const n of own.get(t) ?? []) out.add(n)          // IFC4: rel on the type
    for (const n of idx.typePsetNames.get(t) ?? []) out.add(n) // HasPropertySets
  }
  return out
}

/**
 * The spatial structure an element ends up in: its own containment, or the
 * containment of whatever it is a part of (IfcRelAggregates) or nested in
 * (IfcRelNests) — an assembly's plates, a pipe's ports, a facility part — or
 * of what it covers: IfcCovering needs no containment of its own then.
 * undefined when the chain never reaches a spatial element.
 */
function effectiveContainer(id: number, idx: SpatialIndex, seen = new Set<number>()): number | undefined {
  let cur: number | undefined = id
  while (cur !== undefined && !seen.has(cur)) {
    seen.add(cur)
    const c = idx.contained.get(cur)
    if (c !== undefined) return c
    if (cur !== id && SPATIAL_TYPES.has(idx.entityTypes.get(cur) ?? 0)) return cur
    for (const host of idx.coverHosts.get(cur) ?? []) {
      // A space places its coverings only when it is itself in the building.
      if (idx.entityTypes.get(host) === IFCSPACE) { if (idx.aggParent.has(host)) return host; continue }
      const place = effectiveContainer(host, idx, seen)
      if (place !== undefined) return place
    }
    cur = idx.aggParent.get(cur) ?? idx.nestParent.get(cur)
  }
  return undefined
}

// ── Orphan fix: which storey an element belongs to ───────────────────────────

/** A number out of web-ifc's value wrappers (plain, {value}, or a measure's internals). */
function numOf(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  if (!v || typeof v !== 'object') return undefined
  const o = v as { value?: unknown; _representationValue?: unknown; _internalValue?: unknown }
  for (const c of [o.value, o._representationValue, o._internalValue]) {
    const n = typeof c === 'number' ? c : typeof c === 'string' ? Number(c) : NaN
    if (Number.isFinite(n)) return n
  }
  return undefined
}

interface StoreyFinder {
  /** Storey whose ObjectPlacement is the given IfcLocalPlacement. */
  byPlacement: Map<number, number>
  levels: StoreyLevel[]
  /** IfcLocalPlacement → absolute Z (translations only). */
  zCache: Map<number, number | undefined>
}

/**
 * Absolute Z of an IfcLocalPlacement: the sum of the Z of each Location up the
 * PlacementRelTo chain. Rotations are ignored — storey and element placements
 * are tilted in practice almost never, and a wrong guess only costs a
 * suggestion the user confirms.
 */
function placementZ(api: IfcAPI, modelId: number, placementId: number, cache: Map<number, number | undefined>, depth = 0): number | undefined {
  if (cache.has(placementId)) return cache.get(placementId)
  if (depth > 64) return undefined
  let z: number | undefined
  try {
    const pl = getLine<{ PlacementRelTo?: MaybeRef; RelativePlacement?: MaybeRef }>(api, modelId, placementId)
    const axisId = getRefId(pl.RelativePlacement ?? null)
    let local: number | undefined = 0
    if (axisId !== null) {
      const axis = getLine<{ Location?: MaybeRef }>(api, modelId, axisId)
      const locId = getRefId(axis.Location ?? null)
      if (locId !== null) {
        const pt = getLine<{ Coordinates?: unknown[] }>(api, modelId, locId)
        local = pt.Coordinates && pt.Coordinates.length >= 3 ? numOf(pt.Coordinates[2]) : 0
      }
    }
    const parentId = getRefId(pl.PlacementRelTo ?? null)
    const base = parentId === null ? 0 : placementZ(api, modelId, parentId, cache, depth + 1)
    z = local === undefined || base === undefined ? undefined : base + local
  } catch { z = undefined }
  cache.set(placementId, z)
  return z
}

/** Storeys and their heights; null when a suggestion would be a guess between buildings. */
function buildStoreyFinder(api: IfcAPI, modelId: number): StoreyFinder | null {
  if (api.GetLineIDsWithType(modelId, IFCBUILDING).size() > 1) return null
  const finder: StoreyFinder = { byPlacement: new Map(), levels: [], zCache: new Map() }
  const ids = api.GetLineIDsWithType(modelId, IFCBUILDINGSTOREY)
  for (let i = 0; i < ids.size(); i++) {
    const id = ids.get(i)
    try {
      const st = getLine<{ ObjectPlacement?: MaybeRef; Elevation?: unknown }>(api, modelId, id)
      const plId = getRefId(st.ObjectPlacement ?? null)
      let elevation: number | undefined
      if (plId !== null) {
        finder.byPlacement.set(plId, id)
        elevation = placementZ(api, modelId, plId, finder.zCache)
      }
      elevation ??= numOf(st.Elevation)
      if (elevation !== undefined) finder.levels.push({ id, elevation })
    } catch { skipCorrupt() }
  }
  return finder.levels.length > 0 || finder.byPlacement.size > 0 ? finder : null
}

/**
 * The storey an orphan most likely belongs to: the storey its placement hangs
 * off, else the storey whose elevation range holds its placement height.
 */
function suggestStorey(api: IfcAPI, modelId: number, ent: { ObjectPlacement?: MaybeRef }, finder: StoreyFinder | null): number | undefined {
  if (!finder) return undefined
  let plId = getRefId(ent.ObjectPlacement ?? null)
  if (plId === null) return undefined
  const start = plId
  for (let depth = 0; plId !== null && depth < 64; depth++) {
    const storey = finder.byPlacement.get(plId)
    if (storey !== undefined) return storey
    try { plId = getRefId(getLine<{ PlacementRelTo?: MaybeRef }>(api, modelId, plId).PlacementRelTo ?? null) } catch { break }
  }
  const z = placementZ(api, modelId, start, finder.zCache)
  return z === undefined ? undefined : suggestStoreyForZ(finder.levels, z)
}

async function ruleOrphanElement(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  let finder: StoreyFinder | null | undefined // built on the first orphan only
  for (const typeId of CONTAINMENT_ELEMENT_TYPES) {
    if (NEVER_CONTAINED_TYPES.has(typeId)) continue
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (effectiveContainer(id, idx) === undefined) {
        // Referenced (e.g. a pipe run spanning several road parts) but contained
        // nowhere: placed, yet breaks the one-container rule. Softer than a
        // true orphan.
        const refs = idx.referenced.get(id)
        try {
          const ent = getLine<IfcBaseEntity & { ObjectPlacement?: MaybeRef }>(api, modelId, id)
          if (finder === undefined) finder = buildStoreyFinder(api, modelId)
          const suggested = suggestStorey(api, modelId, ent, finder)
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_ORPHAN_ELEMENT',
            severity: refs ? 'warning' : 'error',
            expressId: id,
            globalId: getStr(ent.GlobalId),
            ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
            elementName: getStr(ent.Name) || '(unnamed)',
            message: refs
              ? `Element is only referenced in ${refs.map((r) => TYPE_NAME[idx.entityTypes.get(r) ?? 0] ?? 'a spatial element').join(', ')} — it should also be contained in exactly one spatial element`
              : 'Element is not contained in any spatial structure element',
            path: refs ? getSpatialPath(refs[0], idx).concat(idx.names.get(refs[0]) || `#${refs[0]}`) : [],
            autoFixable: suggested !== undefined,
            ...(suggested !== undefined ? { suggestedContainerId: suggested } : {}),
          })
        } catch { skipCorrupt() /* corrupt entity — skip */ }
      }
    }
  }
  return issues
}

async function ruleWrongContainer(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  schema: string | null,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  // IFC 4.3: "Instances of IfcAlignment must not be related to spatial elements
  // using IfcRelContainedInSpatialStructure" — an alignment is aggregated to
  // IfcProject and, if needed, referenced from the site or facility.
  if (isIfc4x3(schema)) {
    const ids = api.GetLineIDsWithType(modelId, IFCALIGNMENT)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (!idx.contained.has(id)) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_WRONG_CONTAINER',
          severity: 'warning',
          expressId: id,
          globalId: getStr(ent.GlobalId),
          ifcClass: 'IfcAlignment',
          elementName: getStr(ent.Name) || '(unnamed)',
          message: 'IfcAlignment must not be contained in a spatial element — aggregate it to IfcProject and reference it from the site or facility instead',
          path: getSpatialPath(id, idx),
          autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }

  // Containment in IfcSite is schema-valid in every IFC version (issue #697).
  // What is worth saying depends on what else the model has:
  //  - an infrastructure facility (IfcRoad, IfcBridge…): elements loose on the
  //    site probably belong to it → info. Not for what is at home on the site
  //    anyway (SITE_LEVEL_TYPES: networks, terrain, trees; issue 1087);
  //  - a building, in IFC2x3/IFC4: building-only classes (walls, doors…) loose
  //    on the site → info: a garden wall belongs there, a forgotten storey does
  //    not, and the file cannot tell them apart. Pipes, railings, foundations,
  //    landscape stay quiet;
  //  - neither (civil, drainage-only, landscape models): nothing to say.
  const facilities: number[] = []
  for (const t of FACILITY_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, t)
    for (let i = 0; i < ids.size(); i++) facilities.push(ids.get(i))
  }
  const hasBuilding = api.GetLineIDsWithType(modelId, IFCBUILDING).size() > 0
  const checkBuildingOnly = hasBuilding && !isIfc4x3(schema)
  if (facilities.length === 0 && !checkBuildingOnly) return issues

  const facilityLabel = facilities.length > 0
    ? `${TYPE_NAME[idx.entityTypes.get(facilities[0]) ?? 0] ?? 'IfcFacility'} "${idx.names.get(facilities[0]) || `#${facilities[0]}`}"`
    : ''

  // An assembly is what it is made of: a manhole of chambers and pipes is network.
  const atHomeOnSite = (id: number, typeId: number, seen = new Set<number>()): boolean => {
    if (SITE_LEVEL_TYPES.has(typeId)) return true
    const parts = idx.aggChildren.get(id) ?? []
    if (typeId !== IFCELEMENTASSEMBLY || parts.length === 0 || seen.has(id)) return false
    seen.add(id)
    return parts.every((p) => atHomeOnSite(p, api.GetLineType(modelId, p) as number, seen))
  }

  for (const typeId of CONTAINMENT_ELEMENT_TYPES) {
    if (NEVER_CONTAINED_TYPES.has(typeId)) continue
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      const containerId = idx.contained.get(id)
      if (containerId === undefined || idx.entityTypes.get(containerId) !== IFCSITE) continue

      let message: string
      if (checkBuildingOnly && BUILDING_ONLY_TYPES.has(typeId)) {
        message = 'Element is directly contained in IfcSite while the model has a building — consider placing it in a Building or Storey'
      } else if (facilities.length > 0 && !atHomeOnSite(id, typeId)) {
        message = `Element is directly contained in IfcSite while the model has ${facilityLabel} — consider placing it in that facility or one of its parts`
      } else continue

      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_WRONG_CONTAINER',
          severity: 'info',
          expressId: id,
          globalId: getStr(ent.GlobalId),
          ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
          elementName: getStr(ent.Name) || '(unnamed)',
          message,
          path: getSpatialPath(id, idx),
          autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleBrokenAggregate(
  api: IfcAPI,
  modelId: number,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const aggIds = api.GetLineIDsWithType(modelId, IFCRELAGGREGATES)

  for (let i = 0; i < aggIds.size(); i++) {
    const relId = aggIds.get(i)
    const rel   = getLine<IfcRelAgg>(api, modelId, relId)

    const checkRef = (refId: number, role: string): void => {
      try {
        const ent = api.GetLine(modelId, refId, false)
        if (!ent) throw new Error('null')
      } catch {
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_BROKEN_AGGREGATE',
          severity: 'error',
          expressId: relId,
          globalId: '',
          ifcClass: 'IfcRelAggregates',
          elementName: `IfcRelAggregates #${relId}`,
          message: `Broken IfcRelAggregates: ${role} expressId #${refId} does not exist`,
          path: [],
          autoFixable: false,
        })
      }
    }

    const parentId = getRefId(rel.RelatingObject)
    if (parentId !== null) checkRef(parentId, 'RelatingObject')

    for (const ref of rel.RelatedObjects ?? []) {
      const childId = getRefId(ref)
      if (childId !== null) checkRef(childId, 'RelatedObject')
    }
  }
  return issues
}

// ── New rules ─────────────────────────────────────────────────────────────────

const IFC_GUID_RE = /^[0-9A-Za-z_$]{22}$/

async function ruleInvalidGuidFormat(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const allTypes = [...ELEMENT_TYPES, IFCPROJECT, IFCSITE, IFCBUILDING, IFCBUILDINGSTOREY, IFCSPACE]
  for (const typeId of allTypes) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      try {
        const ent  = getLine<IfcBaseEntity>(api, modelId, id)
        const guid = getStr(ent.GlobalId)
        if (!guid || IFC_GUID_RE.test(guid)) continue
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_INVALID_GUID_FORMAT',
          severity: 'error',
          expressId: id,
          globalId: guid,
          ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
          elementName: getStr(ent.Name) || '(unnamed)',
          message: `GlobalId "${guid}" is not a valid IFC GUID — must be exactly 22 characters from the set [0-9A-Za-z_$].`,
          path: getSpatialPath(id, idx),
          autoFixable: true,
        })
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleSpatialHierarchy(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  // IFC4+ lets an IfcSite be decomposed into sub-sites, and external spaces sit
  // on the site. IFC4x3 adds facilities (IfcRoad, IfcBridge…) and their parts,
  // which may host buildings and spaces. Not asked of the schema name: a file
  // that has them (IFC4X2 bridges) is judged by them, any other has none.
  const infra = INFRA_SPATIAL_TYPES

  const check = (
    typeId: number,
    allowedParentTypes: number[],
    message: string,
    severityUnder: (parentType: number) => 'error' | 'warning' = () => 'error',
  ): void => {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id       = ids.get(i)
      const parentId = idx.aggParent.get(id)
      if (parentId === undefined) continue
      const parentType = idx.entityTypes.get(parentId)
      if (parentType !== undefined && !allowedParentTypes.includes(parentType)) {
        try {
          const ent = getLine<IfcBaseEntity>(api, modelId, id)
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_SPATIAL_HIERARCHY',
            severity: severityUnder(parentType),
            expressId: id,
            globalId: getStr(ent.GlobalId),
            ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? '',
            elementName: getStr(ent.Name) || '(unnamed)',
            message,
            path: getSpatialPath(id, idx),
            autoFixable: false,
          })
        } catch { skipCorrupt() /* corrupt entity — skip */ }
      }
    }
  }

  check(IFCSITE,          [IFCPROJECT, IFCSITE], 'IfcSite must be under IfcProject (or a parent IfcSite).')
  // IfcSite is optional: with no site in the model, a building directly under
  // the project is the normal root (all buildingSMART IFC 4.3 sample models do
  // this). A model that has a site and skips it is odd, but no rule of the
  // standard forbids it: a warning.
  const hasSite = api.GetLineIDsWithType(modelId, IFCSITE).size() > 0
  check(IFCBUILDING,      [IFCSITE, IFCBUILDING, ...infra, ...(hasSite ? [] : [IFCPROJECT])], 'IfcBuilding must be under IfcSite, not directly under IfcProject.',
    (parent) => (parent === IFCPROJECT ? 'warning' : 'error'))
  check(IFCBUILDINGSTOREY,[IFCBUILDING, IFCBUILDINGSTOREY, ...infra], 'IfcBuildingStorey must be under IfcBuilding.')
  check(IFCSPACE,         [IFCBUILDINGSTOREY, IFCSPACE, IFCSITE, IFCBUILDING, ...infra], 'IfcSpace must be under a Site, Building, Storey or another IfcSpace.')

  // The standard asks only for a spatial parent (IfcSpatialStructureElement
  // WR41) and leaves open which one: a railway in a station building (IfcBuilding
  // is itself a facility) or on a bridge deck, a road part on a bridge. A part
  // outside any facility is still broken.
  for (const t of FACILITY_TYPES) {
    check(t, [IFCPROJECT, IFCSITE, ...FACILITY_OR_PART_TYPES],
      `${TYPE_NAME[t]} must be under IfcSite (or IfcProject / another facility).`)
  }
  for (const t of FACILITY_PART_TYPES) {
    check(t, [...FACILITY_OR_PART_TYPES], `${TYPE_NAME[t]} must be part of a facility (or of another facility part).`)
  }

  return issues
}

async function ruleCircularReference(
  _api: IfcAPI,
  _modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const confirmed = new Set<number>()

  for (const [startId] of idx.aggParent) {
    if (confirmed.has(startId)) continue
    const visited = new Set<number>()
    let cur: number | undefined = startId
    while (cur !== undefined) {
      if (visited.has(cur)) {
        confirmed.add(startId)
        const ifcClass = TYPE_NAME[idx.entityTypes.get(startId) ?? -1] ?? ifcClassNameFromCode(idx.entityTypes.get(startId) ?? -1) ?? 'IfcElement'
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_CIRCULAR_REFERENCE',
          severity: 'error',
          expressId: startId,
          globalId: idx.globalIds.get(startId) ?? '',
          ifcClass,
          elementName: idx.names.get(startId) ?? '(unnamed)',
          message: `Circular reference detected — element #${startId} (${ifcClass}) is its own ancestor in the aggregation tree.`,
          path: [],
          autoFixable: false,
        })
        break
      }
      visited.add(cur)
      cur = idx.aggParent.get(cur)
    }
  }
  return issues
}

// Aggregate by (pset-name, property-name) to avoid flooding the panel on
// Revit / ArchiCAD exports where every instance owns a distinct pset copy.
// One issue per distinct (pset, property) pair, with count of affected elements.
const EMPTY_PROP_MAX_KEYS = 50   // max distinct (pset, prop) pairs to surface

async function ruleEmptyPropertyValue(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  // Build psetId → { first elemId, the elements that use this pset instance }.
  // "First" is the lowest express id, not the first one met: the issue is
  // named after that element (its GlobalId is the issue's identity for the run
  // diff and for waivers), and a re-saved file — an export with edits — lists
  // its entities in another order. Same element, same issue, either way.
  // An element is a small number here (its place in `at`), so that counting each
  // one once costs an array and not a Set per property.
  const psetMeta = new Map<number, { first: number; elems: number[] }>()
  const at = new Map<number, number>()
  for (const { definition: psetId, objects } of propertyAssignments(api, modelId, skipCorrupt)) {
    for (const elemId of objects) {
      let k = at.get(elemId)
      if (k === undefined) { k = at.size; at.set(elemId, k) }
      const existing = psetMeta.get(psetId)
      if (existing) { existing.elems.push(k); if (elemId < existing.first) existing.first = elemId }
      else psetMeta.set(psetId, { first: elemId, elems: [k] })
    }
  }

  // Aggregate empty properties by (pset-name, property-name)
  type AggEntry = { psetName: string; propName: string; from: number[][]; firstElemId: number }
  const byKey = new Map<string, AggEntry>()

  const psetIds = api.GetLineIDsWithType(modelId, IFCPROPERTYSET)
  for (let i = 0; i < psetIds.size(); i++) {
    const psetId  = psetIds.get(i)
    const meta    = psetMeta.get(psetId)
    if (!meta) continue

    const pset     = getLine<IfcPSet & { HasProperties?: IfcRefValue[] }>(api, modelId, psetId)
    const psetName = getStr(pset.Name) ?? '(unnamed pset)'

    for (const propRef of pset.HasProperties ?? []) {
      const propId = getRefId(propRef)
      if (propId === null) continue
      try {
        const prop = api.GetLine(modelId, propId, false) as unknown as {
          type: number
          Name?: { type: 1; value: string }
          NominalValue: unknown
          EnumerationValues?: unknown[] | null
        }

        let name = ''
        let isEmpty = false

        if (prop.type === IFCPROPERTYSINGLEVALUE) {
          name = prop.Name?.value ?? ''
          const val = prop.NominalValue
          isEmpty =
            val === null || val === undefined ||
            (typeof val === 'object' && (val as { value?: unknown }).value === null) ||
            (typeof val === 'object' && (val as { value?: unknown }).value === '$') ||
            (typeof val === 'object' && typeof (val as { value?: unknown }).value === 'string' &&
              ((val as { value: string }).value.trim() === '' ||
               (val as { value: string }).value === 'Unknown'))
        } else if (prop.type === IFCPROPERTYENUMERATEDVALUE) {
          name = prop.Name?.value ?? ''
          const ev = prop.EnumerationValues
          isEmpty = ev === null || ev === undefined || (Array.isArray(ev) && ev.length === 0)
        } else {
          continue
        }

        if (!isEmpty) continue

        const key      = `${psetName}||${name}`
        const existing = byKey.get(key)
        if (existing) {
          existing.from.push(meta.elems)
          if (meta.first < existing.firstElemId) existing.firstElemId = meta.first
        } else byKey.set(key, { psetName, propName: name, from: [meta.elems], firstElemId: meta.first })
      } catch (err: unknown) {
        log.debug(`RULE_EMPTY_PROPERTY_VALUE: failed to read property #${propId} in pset #${psetId}:`, err)
        continue
      }
    }
  }

  const issues: ValidationIssue[] = []
  let skipped = 0

  // Most widespread first, then by name: which pairs make the cut, and in what
  // order, must not depend on the order the file happens to list its psets in.
  // An element can carry two psets of the same name, both with it empty (Revit's
  // duct and pipe segments do): it is one element with an empty value, not two.
  const counted = new Uint32Array(at.size)
  let turn = 0
  const ordered = [...byKey.entries()]
    .map(([key, { from, ...agg }]): [string, Omit<AggEntry, 'from'> & { count: number }] => {
      turn++
      let count = 0
      for (const elems of from) for (const k of elems) if (counted[k] !== turn) { counted[k] = turn; count++ }
      return [key, { ...agg, count }]
    })
    .sort(([ka, a], [kb, b]) => b.count - a.count || (ka < kb ? -1 : ka > kb ? 1 : 0))
    .map(([, agg]) => agg)

  for (const agg of ordered) {
    if (issues.length >= EMPTY_PROP_MAX_KEYS) { skipped++; continue }
    const { psetName, propName, count, firstElemId } = agg
    const elem   = getLine<IfcBaseEntity>(api, modelId, firstElemId)
    const suffix = count > 1 ? ` (${count} elements)` : ''
    issues.push({
      id: newIssueId(),
      ruleId: 'RULE_EMPTY_PROPERTY_VALUE',
      severity: 'warning',
      expressId: firstElemId,
      globalId:    getStr(elem.GlobalId),
      ifcClass:    TYPE_NAME[elem.type] ?? ifcClassNameFromCode(elem.type) ?? 'IfcElement',
      elementName: count > 1 ? `(${count} elements)` : (getStr(elem.Name) || '(unnamed)'),
      message:     `Property "${propName}" in Pset "${psetName}" has an empty or null value${suffix}.`,
      path: getSpatialPath(firstElemId, idx),
      autoFixable: false,
    })
  }

  if (skipped > 0) {
    issues.push({
      id: newIssueId(),
      ruleId: 'RULE_EMPTY_PROPERTY_VALUE',
      severity: 'info',
      expressId: 0, globalId: null,
      ifcClass: 'IfcProject', elementName: '(model)',
      message: `${skipped} more distinct empty property field${skipped > 1 ? 's' : ''} found — showing first ${EMPTY_PROP_MAX_KEYS}.`,
      path: [], autoFixable: false,
    })
  }

  return issues
}

// Structural element types that should have materials
const MATERIAL_ELEMENT_TYPES = [
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE,
  IFCBEAM, IFCBEAMSTANDARDCASE, IFCCOLUMN, IFCCOLUMNSTANDARDCASE,
  IFCROOF, IFCFOOTING, IFCPILE, IFCMEMBER, IFCPLATE,
]

/** Parts whose material stands for the whole. */
const MATERIAL_PART_TYPES = new Set([...MATERIAL_ELEMENT_TYPES, IFCBUILDINGELEMENTPART])

async function ruleMissingMaterial(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const hasMaterial = new Set<number>()

  const matIds = api.GetLineIDsWithType(modelId, IFCRELASSOCIATESMATERIAL)
  for (let i = 0; i < matIds.size(); i++) {
    const rel = getLine<{ RelatedObjects?: IfcRefValue[] }>(api, modelId, matIds.get(i))
    for (const ref of rel.RelatedObjects ?? []) {
      const id = getRefId(ref)
      if (id !== null) hasMaterial.add(id)
    }
  }

  for (const typeId of MATERIAL_ELEMENT_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (selfOrTypeIn(hasMaterial, id, idx)) continue
      // A roof made of slabs is the sum of its parts: the material is on them.
      // Only parts that are elements themselves: rebar with its steel says
      // nothing about the wall it is in.
      if (anyDescendant(id, idx, (p) => selfOrTypeIn(hasMaterial, p, idx) && MATERIAL_PART_TYPES.has(api.GetLineType(modelId, p) as number))) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_MISSING_MATERIAL',
          severity: 'warning',
          expressId: id,
          globalId: getStr(ent.GlobalId),
          ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
          elementName: getStr(ent.Name) || '(unnamed)',
          message: `${TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'Element'} has no associated material (IfcRelAssociatesMaterial).`,
          path: getSpatialPath(id, idx),
          autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleElementInBuilding(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  for (const typeId of ELEMENT_TYPES) {
    if (BUILDING_LEVEL_TYPES.has(typeId)) continue
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id          = ids.get(i)
      const containerId = idx.contained.get(id)
      if (containerId === undefined) continue
      if (idx.entityTypes.get(containerId) === IFCBUILDING) {
        // A building without storeys can only hold its elements directly;
        // RULE_MISSING_STOREY already reports that once.
        const hasStorey = anyDescendant(containerId, idx, (c) => idx.entityTypes.get(c) === IFCBUILDINGSTOREY)
        if (!hasStorey) continue
        try {
          const ent = getLine<IfcBaseEntity>(api, modelId, id)
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_ELEMENT_IN_BUILDING',
            severity: 'warning',
            expressId: id,
            globalId: getStr(ent.GlobalId),
            ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
            elementName: getStr(ent.Name) || '(unnamed)',
            message: 'Element is directly contained in IfcBuilding — it should be placed inside an IfcBuildingStorey.',
            path: getSpatialPath(id, idx),
            autoFixable: false,
          })
        } catch { skipCorrupt() /* corrupt entity — skip */ }
      }
    }
  }
  return issues
}

// ── Clash detection ───────────────────────────────────────────────────────────

// Structural/envelope types checked for clashes (exclude MEP and furniture)
const CLASH_ELEMENT_TYPES = [
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE,
  IFCBEAM, IFCBEAMSTANDARDCASE, IFCCOLUMN, IFCCOLUMNSTANDARDCASE,
  IFCROOF, IFCFOOTING, IFCPILE, IFCMEMBER, IFCPLATE,
]
const CLASH_ELEMENT_LIMIT = 800   // max elements to process (bounds O(n²) vertex work)
const CLASH_ISSUE_LIMIT   = 100   // max issues to report
const CLASH_PENETRATION   = 0.05  // min penetration depth in metres to report (5 cm)

interface AABB {
  minX: number; minY: number; minZ: number
  maxX: number; maxY: number; maxZ: number
  expressId: number; typeId: number
  name: string; guid: string
}

function applyMat4(x: number, y: number, z: number, m: ArrayLike<number>): [number, number, number] {
  // column-major 4×4 multiply (same convention as OpenGL / web-ifc flatTransformation)
  return [
    m[0]*x + m[4]*y + m[ 8]*z + m[12],
    m[1]*x + m[5]*y + m[ 9]*z + m[13],
    m[2]*x + m[6]*y + m[10]*z + m[14],
  ]
}

function computeAABB(api: IfcAPI, modelId: number, expressId: number): AABB | null {
  let mesh: ReturnType<IfcAPI['GetFlatMesh']>
  try { mesh = api.GetFlatMesh(modelId, expressId) } catch { return null }
  if (!mesh || mesh.geometries.size() === 0) return null

  let minX = Infinity, minY = Infinity, minZ = Infinity
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity

  for (let gi = 0; gi < mesh.geometries.size(); gi++) {
    const placed = mesh.geometries.get(gi)
    const m = placed.flatTransformation
    let geom: ReturnType<IfcAPI['GetGeometry']>
    try { geom = api.GetGeometry(modelId, placed.geometryExpressID) } catch { continue }
    let verts: Float32Array
    try { verts = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize()) } catch { geom.delete(); continue }
    for (let vi = 0; vi < verts.length; vi += 6) {
      const [wx, wy, wz] = applyMat4(verts[vi], verts[vi + 1], verts[vi + 2], m)
      if (wx < minX) minX = wx; if (wx > maxX) maxX = wx
      if (wy < minY) minY = wy; if (wy > maxY) maxY = wy
      if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz
    }
    geom.delete()
  }

  if (minX === Infinity) return null
  return { minX, minY, minZ, maxX, maxY, maxZ, expressId, typeId: 0, name: '', guid: '' }
}

function aabbsClash(a: AABB, b: AABB, pen: number): boolean {
  // Require penetration > pen in all 3 axes to avoid flagging touching faces
  return a.minX + pen < b.maxX && a.maxX - pen > b.minX &&
         a.minY + pen < b.maxY && a.maxY - pen > b.minY &&
         a.minZ + pen < b.maxZ && a.maxZ - pen > b.minZ
}

type CutRules = NonNullable<NonNullable<ValidationResult['metadata']>['cutRules']>

/** Record that a clash rule's list is not whole, so a comparison does not read a missing clash as fixed. */
function noteCut(cutRules: CutRules, ruleId: string, found: number, sampled: boolean): void {
  if (sampled || found > CLASH_ISSUE_LIMIT) cutRules[ruleId] = { found, ...(sampled ? { sampled } : {}) }
}

async function ruleElementClash(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  cutRules: CutRules,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  // Collect structural element IDs, capped to avoid O(n²) blow-up. The cap is
  // distributed round-robin across element types so a type-heavy model (e.g.
  // thousands of walls) doesn't exhaust the budget before any beam/column/roof
  // is sampled — otherwise inter-type clashes for the later types would never
  // be detected.
  const perType: number[][] = CLASH_ELEMENT_TYPES.map((typeId) => {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    const arr: number[] = []
    for (let i = 0; i < ids.size(); i++) arr.push(ids.get(i))
    return arr
  })

  const candidates: Array<{ id: number; typeId: number }> = []
  for (let cursor = 0, added = true; added && candidates.length < CLASH_ELEMENT_LIMIT; cursor++) {
    added = false
    for (let t = 0; t < perType.length && candidates.length < CLASH_ELEMENT_LIMIT; t++) {
      if (cursor < perType[t].length) {
        candidates.push({ id: perType[t][cursor], typeId: CLASH_ELEMENT_TYPES[t] })
        added = true
      }
    }
  }

  if (candidates.length < 2) return issues

  // Compute AABBs
  const boxes: AABB[] = []
  for (const { id, typeId } of candidates) {
    const box = computeAABB(api, modelId, id)
    if (!box) continue
    try {
      const ent = getLine<IfcBaseEntity>(api, modelId, id)
      box.typeId = typeId
      box.name   = getStr(ent.Name) || `#${id}`
      box.guid   = getStr(ent.GlobalId)
    } catch (err: unknown) {
      log.debug(`RULE_ELEMENT_CLASH: failed to read entity #${id} for AABB metadata:`, err)
    }
    boxes.push(box)
  }

  // O(n²) AABB intersection test — bounded by CLASH_ELEMENT_LIMIT
  const reported = new Set<string>()
  let found = 0
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]
      const b = boxes[j]
      if (!aabbsClash(a, b, CLASH_PENETRATION)) continue
      // Past the cap the clashes are counted, not listed.
      if (issues.length >= CLASH_ISSUE_LIMIT) { found++; continue }

      // Deduplicate: report each pair only once
      const pairKey = `${Math.min(a.expressId, b.expressId)}-${Math.max(a.expressId, b.expressId)}`
      if (reported.has(pairKey)) continue
      reported.add(pairKey)
      found++

      const classA = TYPE_NAME[a.typeId] ?? ifcClassNameFromCode(a.typeId) ?? 'IfcElement'
      const classB = TYPE_NAME[b.typeId] ?? ifcClassNameFromCode(b.typeId) ?? 'IfcElement'
      issues.push({
        id: newIssueId(),
        ruleId: 'RULE_ELEMENT_CLASH',
        severity: 'warning',
        expressId: a.expressId,
        globalId: a.guid,
        ifcClass: classA,
        elementName: a.name,
        message: `${classA} "${a.name}" (#${a.expressId}) clashes with ${classB} "${b.name}" (#${b.expressId})`,
        path: getSpatialPath(a.expressId, idx),
        autoFixable: false,
      })
    }
  }

  noteCut(cutRules, 'RULE_ELEMENT_CLASH', found, perType.reduce((n, ids) => n + ids.length, 0) > CLASH_ELEMENT_LIMIT)
  return issues
}

// ── STEP header parser helpers ────────────────────────────────────────────────

/** Read first 4 KB of the buffer as an uppercase ASCII string (header only). */
function readStepHeaderRaw(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 4096))
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
}

function parseHeaderField(header: string, field: string): string {
  const re = new RegExp(`${field}\\s*\\(\\s*\\(\\s*'([^']*)'`, 'i')
  const m = re.exec(header)
  return m ? m[1].trim() : ''
}

/** Extract the filename from FILE_NAME('name', ...) — field 0 (before the first comma). */
function parseFileNameFromHeader(header: string): string {
  const m = /FILE_NAME\s*\(\s*'([^']*)'/i.exec(header)
  return m ? m[1].trim() : ''
}

function parseFileAuthorFromHeader(header: string): string {
  // FILE_NAME('filename','timestamp',('Author'),('Org'),'preproc','','')
  const m = /FILE_NAME\s*\(\s*'[^']*'\s*,\s*'[^']*'\s*,\s*\(\s*'([^']*)'/i.exec(header)
  return m ? m[1].trim() : ''
}

function parseFileOrgFromHeader(header: string): string {
  const m = /FILE_NAME\s*\(\s*'[^']*'\s*,\s*'[^']*'\s*,\s*\([^)]*\)\s*,\s*\(\s*'([^']*)'/i.exec(header)
  return m ? m[1].trim() : ''
}

// ── Sprint V3 rule implementations ────────────────────────────────────────────

async function ruleMissingProject(
  api: IfcAPI,
  modelId: number,
): Promise<ValidationIssue[]> {
  if (api.GetLineIDsWithType(modelId, IFCPROJECT).size() > 0) return []
  return [{
    id: newIssueId(), ruleId: 'RULE_MISSING_PROJECT', severity: 'error',
    expressId: 0, globalId: null, ifcClass: 'IfcProject', elementName: 'IfcProject',
    message: 'The model contains no IfcProject entity — required root of every IFC file.',
    path: [], autoFixable: false,
  }]
}

async function ruleMissingBuilding(
  api: IfcAPI,
  modelId: number,
  schema: string | null,
): Promise<ValidationIssue[]> {
  if (api.GetLineIDsWithType(modelId, IFCBUILDING).size() > 0) return []
  // IFC4x3 infrastructure models (roads, rail, bridges, drainage) legitimately
  // have no IfcBuilding.
  if (isIfc4x3(schema)) return []
  if (INFRA_SPATIAL_TYPES.some((t) => api.GetLineIDsWithType(modelId, t).size() > 0)) return []
  return [{
    id: newIssueId(), ruleId: 'RULE_MISSING_BUILDING', severity: 'warning',
    expressId: 0, globalId: null, ifcClass: 'IfcBuilding', elementName: 'IfcBuilding',
    message: 'The model contains no IfcBuilding entity.',
    path: [], autoFixable: false,
  }]
}

async function ruleMissingStorey(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const buildingIds = api.GetLineIDsWithType(modelId, IFCBUILDING)
  for (let i = 0; i < buildingIds.size(); i++) {
    const bid = buildingIds.get(i)
    // At any depth: a building complex has its storeys in its part buildings.
    const hasStorey = anyDescendant(bid, idx, (cid) => idx.entityTypes.get(cid) === IFCBUILDINGSTOREY)
    if (!hasStorey) {
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, bid)
        issues.push({
          id: newIssueId(), ruleId: 'RULE_MISSING_STOREY', severity: 'warning',
          expressId: bid, globalId: getStr(ent.GlobalId),
          ifcClass: 'IfcBuilding', elementName: getStr(ent.Name) || '(unnamed)',
          message: 'IfcBuilding has no IfcBuildingStorey — elements cannot be organized by floor.',
          path: getSpatialPath(bid, idx), autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleEmptyStorey(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const storeyIds = api.GetLineIDsWithType(modelId, IFCBUILDINGSTOREY)
  for (let i = 0; i < storeyIds.size(); i++) {
    const sid = storeyIds.get(i)
    // A split storey has them in its partial storeys.
    const filled = (id: number): boolean => (idx.containerElements.get(id) ?? []).length > 0
    if (!filled(sid) && !anyDescendant(sid, idx, (id) => filled(id) || idx.entityTypes.get(id) === IFCSPACE)) {
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, sid)
        issues.push({
          id: newIssueId(), ruleId: 'RULE_EMPTY_STOREY', severity: 'info',
          expressId: sid, globalId: getStr(ent.GlobalId),
          ifcClass: 'IfcBuildingStorey', elementName: getStr(ent.Name) || '(unnamed)',
          message: 'IfcBuildingStorey has no contained elements or spaces.',
          path: getSpatialPath(sid, idx), autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt entity — skip */ }
    }
  }
  return issues
}

async function ruleFileDescriptionMissing(
  buffer: ArrayBuffer,
): Promise<ValidationIssue[]> {
  const header = readStepHeaderRaw(buffer)
  const desc = parseHeaderField(header, 'FILE_DESCRIPTION')
  if (desc) return []
  return [{
    id: newIssueId(), ruleId: 'RULE_FILE_DESCRIPTION_MISSING', severity: 'info',
    expressId: 0, globalId: null, ifcClass: 'FILE_DESCRIPTION', elementName: 'FILE_DESCRIPTION',
    message: 'IFC STEP header FILE_DESCRIPTION is empty — add a delivery description for traceability.',
    path: [], autoFixable: false,
  }]
}

async function ruleFileAuthorMissing(
  buffer: ArrayBuffer,
): Promise<ValidationIssue[]> {
  const header = readStepHeaderRaw(buffer)
  const author = parseFileAuthorFromHeader(header)
  if (author) return []
  return [{
    id: newIssueId(), ruleId: 'RULE_FILE_AUTHOR_MISSING', severity: 'info',
    expressId: 0, globalId: null, ifcClass: 'FILE_NAME', elementName: 'FILE_NAME',
    message: 'IFC STEP header FILE_NAME has no author specified.',
    path: [], autoFixable: false,
  }]
}

async function ruleProjectLongNameMissing(
  api: IfcAPI,
  modelId: number,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const projectIds = api.GetLineIDsWithType(modelId, IFCPROJECT)
  for (let i = 0; i < projectIds.size(); i++) {
    const id = projectIds.get(i)
    try {
      const ent = getLine<IfcBaseEntity>(api, modelId, id)
      if (!getStr(ent.LongName).trim()) {
        issues.push({
          id: newIssueId(), ruleId: 'RULE_PROJECT_LONGNAME_MISSING', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId),
          ifcClass: 'IfcProject', elementName: getStr(ent.Name) || '(unnamed project)',
          message: 'IfcProject has no LongName (official project name) — required for formal deliveries.',
          path: [], autoFixable: false,
        })
      }
    } catch { skipCorrupt() /* corrupt entity — skip */ }
  }
  return issues
}

async function ruleStoreyElevationMissing(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  schema: string | null,
): Promise<ValidationIssue[]> {
  // IFC 4.3 deprecates IfcBuildingStorey.Elevation ("shall no longer be used"):
  // the height is in the placement, and leaving the attribute out is correct.
  if (isIfc4x3(schema)) return []
  const issues: ValidationIssue[] = []
  const storeyIds = api.GetLineIDsWithType(modelId, IFCBUILDINGSTOREY)
  for (let i = 0; i < storeyIds.size(); i++) {
    const sid = storeyIds.get(i)
    try {
      const storey = getLine<IfcBaseEntity & { Elevation?: { type: 4; value: number } | null }>(
        api, modelId, sid,
      )
      if (storey.Elevation == null) {
        issues.push({
          id: newIssueId(), ruleId: 'RULE_STOREY_ELEVATION_MISSING', severity: 'warning',
          expressId: sid, globalId: getStr(storey.GlobalId),
          ifcClass: 'IfcBuildingStorey', elementName: getStr(storey.Name) || '(unnamed)',
          message: 'IfcBuildingStorey has no Elevation defined — required for floor plans and energy analysis.',
          path: getSpatialPath(sid, idx), autoFixable: false,
        })
      }
    } catch { continue }
  }
  return issues
}

async function ruleIso19650ProjectInfo(
  api: IfcAPI,
  modelId: number,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const projectIds = api.GetLineIDsWithType(modelId, IFCPROJECT)
  for (let i = 0; i < projectIds.size(); i++) {
    const id = projectIds.get(i)
    try {
      const ent = getLine<IfcBaseEntity>(api, modelId, id)
      const missing: string[] = []
      if (!getStr(ent.LongName).trim())    missing.push('LongName (project name)')
      if (!getStr(ent.Description).trim()) missing.push('Description (delivery phase)')
      if (!getStr(ent.ObjectType).trim())  missing.push('ObjectType (delivery type)')
      if (missing.length > 0) {
        issues.push({
          id: newIssueId(), ruleId: 'RULE_ISO19650_PROJECT_INFO', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId),
          ifcClass: 'IfcProject', elementName: getStr(ent.Name) || '(unnamed project)',
          message: `IfcProject missing ISO 19650 required fields: ${missing.join(', ')}.`,
          path: [], autoFixable: false,
        })
      }
    } catch { skipCorrupt() /* corrupt entity — skip */ }
  }
  return issues
}

async function ruleIso19650AuthorInfo(
  buffer: ArrayBuffer,
): Promise<ValidationIssue[]> {
  const header = readStepHeaderRaw(buffer)
  const author = parseFileAuthorFromHeader(header)
  const org    = parseFileOrgFromHeader(header)
  if (author || org) return []
  return [{
    id: newIssueId(), ruleId: 'RULE_ISO19650_AUTHOR_INFO', severity: 'info',
    expressId: 0, globalId: null, ifcClass: 'FILE_NAME', elementName: 'FILE_NAME',
    message: 'IFC header has no author or organisation — ISO 19650 requires traceable information responsibility.',
    path: [], autoFixable: false,
  }]
}

async function ruleIso19650Filename(
  buffer: ArrayBuffer,
  customPattern: string | undefined,
): Promise<ValidationIssue[]> {
  const header   = readStepHeaderRaw(buffer)
  const fileName = parseFileNameFromHeader(header)

  // If the header has no filename at all, skip — ruleFileAuthorMissing covers that
  if (!fileName) return []

  // Default ISO 19650 convention: at least 5 underscore-separated fields
  // (e.g. PRJ_ORG_ZZ_M_DR_A_0001 or PRJ-ORG-ZZ-M-DR-A-0001)
  const DEFAULT_ISO_PATTERN = /^[^_-]+[_-][^_-]+[_-][^_-]+[_-][^_-]+[_-][^_-]+/

  if (customPattern) {
    let re: RegExp
    try { re = new RegExp(customPattern) } catch {
      // Invalid regex in config — emit info rather than crashing
      return [{
        id: newIssueId(), ruleId: 'RULE_ISO19650_FILENAME', severity: 'info',
        expressId: 0, globalId: null, ifcClass: 'FILE_NAME', elementName: fileName,
        message: `RULE_ISO19650_FILENAME: invalid regex pattern "${customPattern}" in rules config.`,
        path: [], autoFixable: false,
      }]
    }
    if (!re.test(fileName)) {
      return [{
        id: newIssueId(), ruleId: 'RULE_ISO19650_FILENAME', severity: 'warning',
        expressId: 0, globalId: null, ifcClass: 'FILE_NAME', elementName: fileName,
        message: `Filename "${fileName}" does not match the ISO 19650 naming pattern "${customPattern}".`,
        path: [], autoFixable: false,
      }]
    }
    return []
  }

  // No custom pattern — apply default structural check (info only)
  if (!DEFAULT_ISO_PATTERN.test(fileName)) {
    return [{
      id: newIssueId(), ruleId: 'RULE_ISO19650_FILENAME', severity: 'info',
      expressId: 0, globalId: null, ifcClass: 'FILE_NAME', elementName: fileName,
      message: `Filename "${fileName}" does not follow the ISO 19650 convention (expected ≥5 underscore/hyphen-separated fields).`,
      path: [], autoFixable: false,
    }]
  }
  return []
}

// ── Sprint V4 rules ───────────────────────────────────────────────────────────

// MEP flow element types (all subtypes of IfcDistributionFlowElement)
const MEP_ELEMENT_TYPES = [
  IFCFLOWSEGMENT, IFCPIPESEGMENT, IFCDUCTSEGMENT,
  IFCFLOWFITTING, IFCFLOWTERMINAL, IFCFLOWCONTROLLER,
  IFCFLOWMOVINGDEVICE, IFCFLOWTREATMENTDEVICE, IFCFLOWSTORAGEDEVICE,
]

// Structural types for MEP vs structural clash
const STRUCTURAL_TYPES = [
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE,
  IFCBEAM, IFCBEAMSTANDARDCASE, IFCCOLUMN, IFCCOLUMNSTANDARDCASE,
  IFCFOOTING, IFCPILE, IFCMEMBER, IFCPLATE,
]

// Minimum Psets required per element type at each LOD
const LOD_REQUIRED_PSETS: Record<string, Record<number, string[]>> = {
  IfcWall:   { 200: ['Pset_WallCommon'], 300: ['Pset_WallCommon'], 350: ['Pset_WallCommon'], 400: ['Pset_WallCommon'] },
  IfcSlab:   { 200: ['Pset_SlabCommon'], 300: ['Pset_SlabCommon'], 350: ['Pset_SlabCommon'], 400: ['Pset_SlabCommon'] },
  IfcBeam:   { 300: ['Pset_BeamCommon'], 350: ['Pset_BeamCommon'], 400: ['Pset_BeamCommon'] },
  IfcColumn: { 300: ['Pset_ColumnCommon'], 350: ['Pset_ColumnCommon'], 400: ['Pset_ColumnCommon'] },
  IfcDoor:   { 200: ['Pset_DoorCommon'], 300: ['Pset_DoorCommon'] },
  IfcWindow: { 200: ['Pset_WindowCommon'], 300: ['Pset_WindowCommon'] },
  IfcSpace:  { 100: ['Pset_SpaceCommon'], 200: ['Pset_SpaceCommon'] },
}

interface IfcRelAssociatesClassification {
  expressID: number; type: number
  RelatedObjects: IfcRefValue[]
  RelatingClassification: IfcRefValue
}

interface IfcRelAssignsToGroup {
  expressID: number; type: number
  RelatedObjects: IfcRefValue[]
  RelatingGroup: IfcRefValue
}

async function ruleMissingClassification(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  allowedSystems: string[],
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  // Build set of element expressIDs that have a classification
  const classifiedIds = new Set<number>()
  const relIds = api.GetLineIDsWithType(modelId, IFCRELASSOCIATESCLASSIFICATION)
  for (let i = 0; i < relIds.size(); i++) {
    try {
      const rel = getLine<IfcRelAssociatesClassification>(api, modelId, relIds.get(i))
      if (!rel.RelatedObjects) continue
      // If caller restricts classification systems, check the source name
      if (allowedSystems.length > 0) {
        try {
          // The system's name is on the IfcClassification at the end of the
          // ReferencedSource chain; the reference itself is named after the
          // class ("External walls"). Any of them may carry it.
          let sysName = ''
          let at: number | null = rel.RelatingClassification.value
          for (let depth = 0; at !== null && depth < 32; depth++) {
            // A broken link ends the chain; what was read so far still decides.
            try {
              const c: { Name?: MaybeString; ReferencedSource?: MaybeRef } = getLine(api, modelId, at)
              sysName += `${getStr(c.Name).toLowerCase()}\n`
              at = getRefId(c.ReferencedSource)
            } catch { skipCorrupt(); at = null }
          }
          if (!allowedSystems.some((s) => sysName.includes(s.toLowerCase()))) continue
        } catch { skipCorrupt() /* skip */ }
      }
      for (const ref of rel.RelatedObjects) {
        if (ref?.value != null) classifiedIds.add(ref.value)
      }
    } catch { skipCorrupt() /* corrupt line */ }
  }

  for (const typeId of ELEMENT_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (selfOrTypeIn(classifiedIds, id, idx)) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        issues.push({
          id: newIssueId(), ruleId: 'RULE_MISSING_CLASSIFICATION', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId) || null, ifcClass: TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement',
          elementName: getStr(ent.Name) || `#${id}`,
          message: `${TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement'} has no classification reference${allowedSystems.length > 0 ? ` from ${allowedSystems.join('/')}` : ''}.`,
          path: getSpatialPath(id, idx), autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt */ }
    }
  }
  return issues
}

async function ruleLodPsetMissing(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  lodLevel: number,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  // Build map: elementId → set of its pset names
  const elementPsets = new Map<number, Set<string>>()
  for (const { definition, objects } of propertyAssignments(api, modelId, skipCorrupt)) {
    try {
      const pset = getLine<IfcPSet>(api, modelId, definition)
      const psetName = getStr(pset.Name)
      if (!psetName) continue
      for (const elemId of objects) {
        const existing = elementPsets.get(elemId) ?? new Set<string>()
        existing.add(psetName)
        elementPsets.set(elemId, existing)
      }
    } catch { skipCorrupt() /* corrupt */ }
  }

  const typeMap: Record<number, string> = {
    [IFCWALL]: 'IfcWall', [IFCWALLSTANDARDCASE]: 'IfcWall',
    [IFCSLAB]: 'IfcSlab', [IFCSLABSTANDARDCASE]: 'IfcSlab',
    [IFCBEAM]: 'IfcBeam', [IFCBEAMSTANDARDCASE]: 'IfcBeam',
    [IFCCOLUMN]: 'IfcColumn', [IFCCOLUMNSTANDARDCASE]: 'IfcColumn',
    [IFCDOOR]: 'IfcDoor', [IFCWINDOW]: 'IfcWindow', [IFCSPACE]: 'IfcSpace',
  }

  for (const [typeId, className] of Object.entries(typeMap)) {
    const required = LOD_REQUIRED_PSETS[className]?.[lodLevel]
    if (!required || required.length === 0) continue
    const ids = api.GetLineIDsWithType(modelId, Number(typeId))
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      const elemPsets = inheritedPsetNames(elementPsets, id, idx)
      const missing = required.filter((p) => !elemPsets.has(p))
      if (missing.length === 0) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        issues.push({
          id: newIssueId(), ruleId: 'RULE_LOD_PSET_MISSING', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId) || null, ifcClass: className,
          elementName: getStr(ent.Name) || `#${id}`,
          message: `${className} missing required Pset(s) for LOD ${lodLevel}: ${missing.join(', ')}.`,
          path: getSpatialPath(id, idx), autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt */ }
    }
  }
  return issues
}

// Structural types that need IfcElementQuantity at LOD 300+
const LOD_QUANTITY_TYPES = [
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE,
  IFCBEAM, IFCBEAMSTANDARDCASE, IFCCOLUMN, IFCCOLUMNSTANDARDCASE,
]

async function ruleLodQuantityMissing(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  lodLevel: number,
): Promise<ValidationIssue[]> {
  if (lodLevel < 300) return []
  const issues: ValidationIssue[] = []

  // Build set of elements that have at least one IfcElementQuantity
  const quantifiedIds = new Set<number>()
  for (const { definition, objects } of propertyAssignments(api, modelId, skipCorrupt)) {
    try {
      if (getLine<{ type: number }>(api, modelId, definition).type !== IFCELEMENTQUANTITY) continue
      for (const id of objects) quantifiedIds.add(id)
    } catch { skipCorrupt() /* corrupt */ }
  }

  // Quantities given once on the type are every occurrence's.
  for (const { typeObj, definition } of typePropertySets(api, modelId, idx)) {
    if (api.GetLineType(modelId, definition) === IFCELEMENTQUANTITY) quantifiedIds.add(typeObj)
  }

  for (const typeId of LOD_QUANTITY_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (selfOrTypeIn(quantifiedIds, id, idx)) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        const className = TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement'
        issues.push({
          id: newIssueId(), ruleId: 'RULE_LOD_QUANTITY_MISSING', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId) || null, ifcClass: className,
          elementName: getStr(ent.Name) || `#${id}`,
          message: `${className} has no IfcElementQuantity — required at LOD ${lodLevel}.`,
          path: getSpatialPath(id, idx), autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt */ }
    }
  }
  return issues
}

// Walls and slabs that should have IfcMaterialLayerSetUsage at LOD ≥ 300
const LAYERED_ELEMENT_TYPES = [
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE,
]

async function ruleLodMaterialLayerMissing(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  lodLevel: number,
): Promise<ValidationIssue[]> {
  if (lodLevel < 300) return []
  const issues: ValidationIssue[] = []

  // Build set of elements and types associated with layers (set or usage)
  const layeredIds = new Set<number>()
  const matRelIds = api.GetLineIDsWithType(modelId, IFCRELASSOCIATESMATERIAL)
  for (let i = 0; i < matRelIds.size(); i++) {
    try {
      interface IfcRelAssocMat { RelatedObjects: IfcRefValue[]; RelatingMaterial: IfcRefValue }
      const rel = getLine<IfcRelAssocMat>(api, modelId, matRelIds.get(i))
      if (!rel.RelatingMaterial || !rel.RelatedObjects) continue
      const matLine = getLine<{ type: number }>(api, modelId, rel.RelatingMaterial.value)
      // The layers sit on the wall type as an IfcMaterialLayerSet; the usage on
      // the occurrence only adds how they are laid out.
      if (matLine.type !== IFCMATERIALLAYERSETUSAGE && matLine.type !== IFCMATERIALLAYERSET) continue
      for (const ref of rel.RelatedObjects) {
        if (ref?.value != null) layeredIds.add(ref.value)
      }
    } catch { skipCorrupt() /* corrupt */ }
  }

  for (const typeId of LAYERED_ELEMENT_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (selfOrTypeIn(layeredIds, id, idx)) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        const className = TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcElement'
        issues.push({
          id: newIssueId(), ruleId: 'RULE_LOD_MATERIAL_LAYER_MISSING', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId) || null, ifcClass: className,
          elementName: getStr(ent.Name) || `#${id}`,
          message: `${className} has no IfcMaterialLayerSetUsage — required at LOD ${lodLevel}.`,
          path: getSpatialPath(id, idx), autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt */ }
    }
  }
  return issues
}

async function ruleMepSystemMissing(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  // Build set of MEP elements assigned to at least one IfcSystem via IfcRelAssignsToGroup
  const assignedIds = new Set<number>()
  let systemCount = 0
  const relIds: number[] = []
  for (const relType of GROUP_ASSIGNMENT_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, relType)
    for (let i = 0; i < ids.size(); i++) relIds.push(ids.get(i))
  }
  for (const relId of relIds) {
    try {
      const rel = getLine<IfcRelAssignsToGroup>(api, modelId, relId)
      if (!rel.RelatingGroup || !rel.RelatedObjects) continue
      // Check that the group is an IfcSystem
      const grp = getLine<{ type: number }>(api, modelId, rel.RelatingGroup.value)
      // IfcSystem and its subtypes: IFC4 exporters write IfcDistributionSystem,
      // IFC4x3 adds IfcBuiltSystem. Matching IfcSystem alone flagged
      // every element of a correctly systemised IFC4 MEP model.
      if (!SYSTEM_GROUP_TYPES.has(grp.type)) continue
      systemCount++
      for (const ref of rel.RelatedObjects) {
        if (ref?.value != null) assignedIds.add(ref.value)
      }
    } catch { skipCorrupt() /* corrupt */ }
  }

  // A prefabricated unit assigned as a whole: its pipes are in the system with it.
  const inSystem = (id: number): boolean => {
    const seen = new Set<number>()
    for (let cur: number | undefined = id; cur !== undefined && !seen.has(cur); cur = idx.aggParent.get(cur) ?? idx.nestParent.get(cur)) {
      if (assignedIds.has(cur)) return true
      seen.add(cur)
    }
    return false
  }

  // No system anywhere (typical of civil / drainage exports): one model-level
  // issue instead of one per pipe — the fix is a single export setting.
  if (systemCount === 0) {
    let n = 0
    for (const typeId of MEP_ELEMENT_TYPES) n += api.GetLineIDsWithType(modelId, typeId).size()
    if (n === 0) return issues
    return [{
      id: newIssueId(), ruleId: 'RULE_MEP_SYSTEM_MISSING', severity: 'warning',
      expressId: 0, globalId: null, ifcClass: 'IfcDistributionSystem', elementName: '(model)',
      message: `The model has ${n} distribution element${n === 1 ? '' : 's'} (pipes, ducts, fittings…) but no IfcSystem / IfcDistributionSystem — group them into systems in the authoring tool's export settings.`,
      path: [], autoFixable: false,
    }]
  }
  for (const typeId of MEP_ELEMENT_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (inSystem(id)) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        const className = TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcDistributionFlowElement'
        issues.push({
          id: newIssueId(), ruleId: 'RULE_MEP_SYSTEM_MISSING', severity: 'warning',
          expressId: id, globalId: getStr(ent.GlobalId) || null, ifcClass: className,
          elementName: getStr(ent.Name) || `#${id}`,
          message: `${className} is not assigned to any IfcSystem.`,
          path: getSpatialPath(id, idx), autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt */ }
    }
  }
  return issues
}

async function ruleClashMepStructural(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  cutRules: CutRules,
  onProgress?: (innerPct: number) => void,
): Promise<{ issues: ValidationIssue[]; cap?: { checkedCount: number; totalCount: number } }> {
  const issues: ValidationIssue[] = []

  const countElements = (types: number[]): number => {
    let n = 0
    for (const typeId of types) n += api.GetLineIDsWithType(modelId, typeId).size()
    return n
  }

  const buildBoxes = async (types: number[], limit: number): Promise<AABB[]> => {
    // Round-robin across types so the limit is spread evenly rather than
    // consumed by whichever type comes first — otherwise a type-heavy group
    // would starve the later types out of the sample entirely.
    const idsPerType = types.map((typeId) => {
      const v = api.GetLineIDsWithType(modelId, typeId)
      const arr: number[] = []
      for (let i = 0; i < v.size(); i++) arr.push(v.get(i))
      return arr
    })

    const boxes: AABB[] = []
    for (let cursor = 0, added = true; added && boxes.length < limit; cursor++) {
      added = false
      for (let t = 0; t < idsPerType.length && boxes.length < limit; t++) {
        if (cursor >= idsPerType[t].length) continue
        added = true
        const id  = idsPerType[t][cursor]
        const box = computeAABB(api, modelId, id)
        if (!box) continue
        try {
          const ent = getLine<IfcBaseEntity>(api, modelId, id)
          box.typeId = types[t]
          box.name   = getStr(ent.Name) || `#${id}`
          box.guid   = getStr(ent.GlobalId)
        } catch { /* metadata optional */ }
        boxes.push(box)
      }
    }
    return boxes
  }

  const mepBoxes  = await buildBoxes(MEP_ELEMENT_TYPES, CLASH_ELEMENT_LIMIT)
  const struBoxes = await buildBoxes(STRUCTURAL_TYPES,  CLASH_ELEMENT_LIMIT)
  if (mepBoxes.length === 0 || struBoxes.length === 0) return { issues }

  const wasCapped = mepBoxes.length >= CLASH_ELEMENT_LIMIT || struBoxes.length >= CLASH_ELEMENT_LIMIT
  const cap = wasCapped
    ? {
        checkedCount: mepBoxes.length + struBoxes.length,
        totalCount:   countElements(MEP_ELEMENT_TYPES) + countElements(STRUCTURAL_TYPES),
      }
    : undefined

  const reported = new Set<string>()
  let lastProgressStep = -1
  let found = 0
  for (let mi = 0; mi < mepBoxes.length; mi++) {
    const mep = mepBoxes[mi]
    for (const str of struBoxes) {
      if (!aabbsClash(mep, str, CLASH_PENETRATION)) continue
      // Past the cap the clashes are counted, not listed.
      if (issues.length >= CLASH_ISSUE_LIMIT) { found++; continue }
      const pairKey = `${Math.min(mep.expressId, str.expressId)}-${Math.max(mep.expressId, str.expressId)}`
      if (reported.has(pairKey)) continue
      reported.add(pairKey)
      found++
      const mepClass  = TYPE_NAME[mep.typeId]  ?? ifcClassNameFromCode(mep.typeId) ?? 'IfcFlowElement'
      const struClass = TYPE_NAME[str.typeId] ?? ifcClassNameFromCode(str.typeId) ?? 'IfcElement'
      issues.push({
        id: newIssueId(), ruleId: 'RULE_CLASH_MEP_STRUCTURAL', severity: 'warning',
        expressId: mep.expressId, globalId: mep.guid || null, ifcClass: mepClass,
        elementName: mep.name,
        message: `MEP ${mepClass} "${mep.name}" (#${mep.expressId}) clashes with structural ${struClass} "${str.name}" (#${str.expressId}).`,
        path: getSpatialPath(mep.expressId, idx), autoFixable: false,
      })
    }
    // Emit progress at each ~5 % increment through the MEP element set
    const step = Math.floor(((mi + 1) / mepBoxes.length) * 20)
    if (step > lastProgressStep) {
      lastProgressStep = step
      onProgress?.((mi + 1) / mepBoxes.length)
    }
  }
  noteCut(cutRules, 'RULE_CLASH_MEP_STRUCTURAL', found, wasCapped)
  return { issues, cap }
}

// ── Coordinate offset detection ──────────────────────────────────────────────
// Detects models whose geometry is positioned more than 10 km from the WCS
// origin. Happens when Revit / Tekla / AutoCAD export at "survey point" with
// real-world coordinates instead of project-internal coordinates.
//
// web-ifc GetFlatMesh returns vertices in METRES regardless of the IFC file's
// declared unit, so the 10,000 m threshold applies universally.

const COORD_OFFSET_THRESHOLD_M = 10_000  // 10 km — beyond this, float precision degrades
const COORD_SAMPLE_SIZE        = 20      // max elements sampled for bounding box check

function hasGeoreference(api: IfcAPI, modelId: number): boolean {
  for (const typeId of COORDINATE_OPERATION_TYPES) {
    try {
      if (api.GetLineIDsWithType(modelId, typeId).size() > 0) return true
    } catch { /* IFC2x3 has none of them */ }
  }
  const psets = api.GetLineIDsWithType(modelId, IFCPROPERTYSET)
  for (let i = 0; i < psets.size(); i++) {
    try {
      const ps = getLine<{ Name?: MaybeString }>(api, modelId, psets.get(i))
      if (/^e?pset_mapconversion$/i.test(getStr(ps.Name))) return true
    } catch { skipCorrupt() }
  }
  return false
}

async function ruleCoordinateOffset(
  api: IfcAPI,
  modelId: number,
  thresholdM: number = COORD_OFFSET_THRESHOLD_M,
): Promise<ValidationIssue[]> {
  let sampled = 0
  let offsetX = 0
  let offsetY = 0
  let found = false

  outer: for (const typeId of ELEMENT_TYPES) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) {
      if (sampled >= COORD_SAMPLE_SIZE) break outer
      const id = ids.get(i)
      const box = computeAABB(api, modelId, id)
      if (!box) continue
      sampled++
      const plan = planOffsetFromMeshCentre(
        (box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2, (box.minZ + box.maxZ) / 2)
      if (Math.abs(plan.east) > thresholdM || Math.abs(plan.north) > thresholdM) {
        offsetX = plan.east
        offsetY = plan.north
        found = true
        break outer
      }
    }
  }

  if (!found) return []
  const fmt = formatOffsetKm
  // Georeferenced (IFC4+ IfcMapConversion, IFC2x3 ePset_MapConversion): large
  // coordinates are real map coordinates — a viewer-precision note, not a defect.
  if (hasGeoreference(api, modelId)) {
    return [{
      id: newIssueId(), ruleId: 'RULE_COORDINATE_OFFSET', severity: 'info',
      expressId: 0, globalId: null, ifcClass: 'IfcMapConversion', elementName: '(model)',
      message: `Model geometry sits about ${fmt(offsetX)} E, ${fmt(offsetY)} N from the origin and the file is georeferenced. That is expected for civil and infrastructure models; some viewers lose precision at that distance, so a local origin plus IfcMapConversion offsets is the more portable choice.`,
      path: [], autoFixable: false,
    }]
  }
  return [{
    id: newIssueId(), ruleId: 'RULE_COORDINATE_OFFSET', severity: 'warning',
    expressId: 0, globalId: null, ifcClass: 'IfcProject',
    elementName: '(model)',
    message: `Model geometry is positioned approximately ${fmt(offsetX)} E, ${fmt(offsetY)} N from the WCS origin — large coordinates cause floating-point precision errors. Re-export with a project base point offset, or use IfcMapConversion to retain the real-world reference while centring the model near the origin.`,
    path: [], autoFixable: false,
  }]
}

// ── Proxy element overuse ─────────────────────────────────────────────────────
// Detects models where IfcBuildingElementProxy makes up more than 5% of all
// physical elements. This typically means Revit/ArchiCAD families were not
// converted to proper IFC types — a common export quality failure.
//
// Threshold: proxy% > PROXY_OVERUSE_THRESHOLD OR proxyCount > PROXY_ABSOLUTE_MIN
// The absolute minimum avoids noise on tiny models (< 20 elements).

const PROXY_OVERUSE_THRESHOLD = 0.05  // 5% of total physical elements
const PROXY_ABSOLUTE_MIN      = 5     // ignore files with only 1-4 proxies

/** Elements with a shape of their own, proxies included; no openings, assemblies or components (rebar, bolts). */
function countPhysicalElements(api: IfcAPI, modelId: number): number {
  let n = 0
  for (const typeId of drawableElementTypes()) if (!COMPONENT_TYPES.has(typeId)) n += api.GetLineIDsWithType(modelId, typeId).size()
  return n
}

async function ruleProxyOveruse(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
  thresholdFrac: number = PROXY_OVERUSE_THRESHOLD,
): Promise<ValidationIssue[]> {
  const proxyIds   = api.GetLineIDsWithType(modelId, IFCBUILDINGELEMENTPROXY)
  const proxyCount = proxyIds.size()

  if (proxyCount < PROXY_ABSOLUTE_MIN) return []

  // Every physical class counts, not only the building ones: in a road model
  // the kerbs and courses are the elements, and leaving them out made five
  // proxies among hundreds read as 100 %.
  const totalPhysical = countPhysicalElements(api, modelId)

  if (totalPhysical === 0 || proxyCount / totalPhysical < thresholdFrac) return []

  const pct    = Math.round((proxyCount / totalPhysical) * 100)
  const issues: ValidationIssue[] = []

  for (let i = 0; i < proxyCount; i++) {
    const id = proxyIds.get(i)
    try {
      const ent = getLine<IfcBaseEntity>(api, modelId, id)
      issues.push({
        id:          newIssueId(),
        ruleId:      'RULE_PROXY_OVERUSE',
        severity:    'warning',
        expressId:   id,
        globalId:    getStr(ent.GlobalId),
        ifcClass:    'IfcBuildingElementProxy',
        elementName: getStr(ent.Name) || '(unnamed)',
        message:     `Proxy element not converted to a proper IFC type (${pct}% of model elements are proxies). Re-export from the source application or convert families to typed IFC elements.`,
        path:        getSpatialPath(id, idx),
        autoFixable: false,
      })
    } catch { skipCorrupt() /* corrupt entity — skip */ }
  }
  return issues
}

// ── IFC schema version check ──────────────────────────────────────────────────

const KNOWN_IFC_SCHEMAS: Record<string, { label: string; current: boolean }> = {
  IFC2X3:  { label: 'IFC 2x3',   current: false },
  IFC4:    { label: 'IFC 4',     current: true  },
  IFC4X3:  { label: 'IFC 4.3',   current: true  },
  IFC4X1:  { label: 'IFC 4.1',   current: true  },
  IFC4X2:  { label: 'IFC 4.2',   current: true  },
  IFC2X2:  { label: 'IFC 2x2',   current: false },
  IFC2X:   { label: 'IFC 2x',    current: false },
  IFC1_5_1: { label: 'IFC 1.5.1', current: false },
}

function readIfcSchema(buffer: ArrayBuffer): string | null {
  // Read only the head (8 KB): long FILE_NAME/FILE_DESCRIPTION (Civil 3D, Tekla) push FILE_SCHEMA past 2 KB
  const bytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 8192))
  const header = new TextDecoder('utf-8', { fatal: false }).decode(bytes).toUpperCase()
  const match = /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'\s*\)\s*\)/.exec(header)
  return match ? normalizeIfcSchema(match[1]) : null
}


async function ruleInvalidIfcVersion(
  buffer: ArrayBuffer,
): Promise<ValidationIssue[]> {
  const schema = readIfcSchema(buffer)
  if (!schema) {
    return [{
      id: newIssueId(),
      ruleId: 'RULE_INVALID_IFC_VERSION',
      severity: 'warning',
      expressId: 0,
      globalId: null,
      ifcClass: 'FILE_SCHEMA',
      elementName: 'FILE_SCHEMA',
      message: 'Could not determine the IFC schema version from the file header.',
      path: [],
      autoFixable: false,
    }]
  }

  const info = KNOWN_IFC_SCHEMAS[schema]
  if (!info) {
    return [{
      id: newIssueId(),
      ruleId: 'RULE_INVALID_IFC_VERSION',
      severity: 'info',
      expressId: 0,
      globalId: null,
      ifcClass: 'FILE_SCHEMA',
      elementName: 'FILE_SCHEMA',
      message: `Unrecognised IFC schema version: "${schema}". Expected IFC2X3, IFC4, or IFC4X3.`,
      path: [],
      autoFixable: false,
    }]
  }

  if (!info.current) {
    return [{
      id: newIssueId(),
      ruleId: 'RULE_INVALID_IFC_VERSION',
      severity: 'info',
      expressId: 0,
      globalId: null,
      ifcClass: 'FILE_SCHEMA',
      elementName: 'FILE_SCHEMA',
      message: `File uses ${info.label} schema. Consider upgrading to IFC4 or IFC4X3 for full feature support.`,
      path: [],
      autoFixable: false,
    }]
  }

  return []
}

// ── File size anomaly detection ───────────────────────────────────────────────
// Detects IFC files where the byte-per-physical-element ratio is abnormally
// high — a signal of over-detailed geometry, embedded textures, or duplicate
// geometry instances exported by Revit/ArchiCAD without "simplify geometry".
//
// Threshold: >500 KB per physical element is the heuristic upper bound.
// A typical architectural IFC4 file is 20-80 KB/element. Files at >500 KB/el
// are almost always candidates for re-export with simplified geometry.
//
// We only count physical elements (every class with a shape of its own) to avoid flagging
// small models that are predominantly spatial structure (sites, buildings, storeys).
// Minimum: ANOMALY_MIN_ELEMENTS prevents false positives on tiny test files.

const FILE_SIZE_BYTES_PER_ELEMENT_THRESHOLD = 500_000  // 500 KB/element
const ANOMALY_MIN_ELEMENTS                   = 10        // ignore files with < 10 physical elements

async function ruleFileSizeAnomaly(
  api: IfcAPI,
  modelId: number,
  fileBytes: number,
  thresholdBytes: number = FILE_SIZE_BYTES_PER_ELEMENT_THRESHOLD,
): Promise<ValidationIssue[]> {
  const elementCount = countPhysicalElements(api, modelId)

  if (elementCount < ANOMALY_MIN_ELEMENTS) return []

  const bytesPerElement = fileBytes / elementCount
  if (bytesPerElement <= thresholdBytes) return []

  const mbSize   = (fileBytes / 1_048_576).toFixed(1)
  const kbPerEl  = Math.round(bytesPerElement / 1024)
  return [{
    id: newIssueId(), ruleId: 'RULE_FILE_SIZE_ANOMALY', severity: 'info',
    expressId: 0, globalId: null, ifcClass: 'IfcProject',
    elementName: '(model)',
    message: `File is ${mbSize} MB with ${elementCount} elements — ${kbPerEl} KB per element. Typical IFC files are 20–80 KB/element. Re-export with simplified geometry, disable texture export, and remove duplicate geometry instances to reduce file size.`,
    path: [], autoFixable: false,
  }]
}

// ── Sprint V6 rules ───────────────────────────────────────────────────────────

async function ruleOpeningWithoutHost(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  // Collect openings that are properly hosted via IfcRelVoidsElement
  const hostedIds = new Set<number>()
  const voidRelIds = api.GetLineIDsWithType(modelId, IFCRELVOIDSELEMENT)
  for (let i = 0; i < voidRelIds.size(); i++) {
    try {
      const rel = getLine<{ RelatedOpeningElement?: MaybeRef }>(api, modelId, voidRelIds.get(i))
      const openId = getRefId(rel.RelatedOpeningElement as MaybeRef)
      if (openId !== null) hostedIds.add(openId)
    } catch { skipCorrupt() /* corrupt rel */ }
  }

  const issues: ValidationIssue[] = []
  // A cut in the ground is an opening too: it is nowhere if it is taken from nothing.
  for (const [typeId, ifcClass] of [[IFCOPENINGELEMENT, 'IfcOpeningElement'], [IFCEARTHWORKSCUT, 'IfcEarthworksCut']] as const) {
    const openingIds = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < openingIds.size(); i++) {
      const id = openingIds.get(i)
      if (hostedIds.has(id)) continue
      try {
        const ent = getLine<IfcBaseEntity>(api, modelId, id)
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_OPENING_WITHOUT_HOST',
          severity: 'warning',
          expressId: id,
          globalId: getStr(ent.GlobalId),
          ifcClass,
          elementName: getStr(ent.Name) || '(unnamed)',
          message: `${ifcClass} is not connected to any host element via IfcRelVoidsElement — orphan openings cause geometry errors in viewers and exporters.`,
          path: getSpatialPath(id, idx),
          autoFixable: false,
        })
      } catch { skipCorrupt() /* corrupt entity */ }
    }
  }
  return issues
}

/** The file's length unit in metres; 1 when it declares none. */
function metresPerModelUnit(api: IfcAPI, modelId: number): number {
  try { return readDeclaredUnits(api, modelId).LENGTHUNIT?.factor ?? 1 } catch { return 1 }
}

async function ruleStoreyElevationDuplicate(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const metres = metresPerModelUnit(api, modelId)
  const buildingIds = api.GetLineIDsWithType(modelId, IFCBUILDING)

  for (let bi = 0; bi < buildingIds.size(); bi++) {
    const bid = buildingIds.get(bi)
    const children = idx.aggChildren.get(bid) ?? []
    const storeyIds = children.filter((cid) => idx.entityTypes.get(cid) === IFCBUILDINGSTOREY)
    if (storeyIds.length < 2) continue

    // Map elevation (rounded to nearest mm) → list of storey expressIds
    const elevBuckets = new Map<number, number[]>()
    for (const sid of storeyIds) {
      try {
        const storey = getLine<IfcBaseEntity & { Elevation?: { type: 4; value: number } | null; CompositionType?: IfcEnumValue | null }>(
          api, modelId, sid,
        )
        // Partial storeys are one level split in parts (two wings, two halves).
        if (storey.Elevation == null || storey.CompositionType?.value === 'PARTIAL') continue
        // Round to nearest mm to tolerate floating-point noise between authoring tools
        const elevMm = Math.round(storey.Elevation.value * metres * 1000)
        const bucket = elevBuckets.get(elevMm) ?? []
        bucket.push(sid)
        elevBuckets.set(elevMm, bucket)
      } catch { continue }
    }

    for (const [, ids] of elevBuckets) {
      if (ids.length < 2) continue
      for (const sid of ids) {
        try {
          const storey = getLine<IfcBaseEntity & { Elevation?: { type: 4; value: number } | null }>(
            api, modelId, sid,
          )
          const elevM = ((storey.Elevation?.value ?? 0) * metres).toFixed(3)
          issues.push({
            id: newIssueId(),
            ruleId: 'RULE_STOREY_ELEVATION_DUPLICATE',
            severity: 'warning',
            expressId: sid,
            globalId: getStr(storey.GlobalId),
            ifcClass: 'IfcBuildingStorey',
            elementName: getStr(storey.Name) || '(unnamed)',
            message: `IfcBuildingStorey shares elevation ${elevM} m with another storey in the same building — duplicate elevations indicate a misconfigured level.`,
            path: getSpatialPath(sid, idx),
            autoFixable: false,
          })
        } catch { continue }
      }
    }
  }
  return issues
}

async function ruleUnitConsistency(
  api: IfcAPI,
  modelId: number,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  const unitAssignmentIds = api.GetLineIDsWithType(modelId, IFCUNITASSIGNMENT)
  for (let i = 0; i < unitAssignmentIds.size(); i++) {
    const uaId = unitAssignmentIds.get(i)
    try {
      const ua = getLine<{ expressID: number; type: number; Units: (IfcRefValue | null)[] }>(
        api, modelId, uaId,
      )
      if (!Array.isArray(ua.Units)) continue

      for (const unitRef of ua.Units) {
        const uid = getRefId(unitRef as MaybeRef)
        if (!uid) continue
        try {
          const unit = getLine<{
            expressID: number; type: number
            UnitType?: IfcEnumValue | null
            Prefix?: IfcEnumValue | null
            Name?: MaybeString
          }>(api, modelId, uid)

          // Only flag imperial length units
          if (unit.UnitType?.value !== 'LENGTHUNIT') continue
          if (unit.type !== IFCCONVERSIONBASEDUNIT) continue
          const unitName = unit.Name?.value ?? '?'
          // Imperial units are valid IFC: IfcConversionBasedUnit carries the
          // factor to metres and compliant tools apply it (US civil exports use
          // feet). The real defect is a missing or unusable factor.
          const si = unitFactor(api, modelId, unit)
          const factor = si !== null && si > 0 ? Number(si.toPrecision(10)) : null
          const isImperial = ['FOOT', 'FEET', 'INCH', 'YARD', 'MILE'].some((imp) => unitName.toUpperCase().includes(imp))
          if (factor === null) {
            issues.push({
              id: newIssueId(), ruleId: 'RULE_UNIT_CONSISTENCY', severity: 'warning',
              expressId: uaId, globalId: null, ifcClass: 'IfcUnitAssignment',
              elementName: `LENGTHUNIT = "${unitName}"`,
              message: `Length unit "${unitName}" is a conversion-based unit without a usable conversion factor — other tools cannot tell how long a model unit is.`,
              path: [], autoFixable: false,
            })
          } else if (isImperial) {
            issues.push({
              id: newIssueId(), ruleId: 'RULE_UNIT_CONSISTENCY', severity: 'info',
              expressId: uaId, globalId: null, ifcClass: 'IfcUnitAssignment',
              elementName: `LENGTHUNIT = "${unitName}"`,
              message: `Model length unit is "${unitName}" (1 unit = ${factor} m). This is valid IFC; if dimensions or quantities look off in another tool, check that it applies the unit conversion.`,
              path: [], autoFixable: false,
            })
          }
        } catch { continue }
      }
    } catch { continue }
  }
  return issues
}

async function ruleSpaceAreaMissing(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  const isNetFloorArea = (qRef: IfcRefValue | null, depth = 0): boolean => {
    const qId = getRefId(qRef)
    if (!qId || depth > 5) return false
    try {
      const qty = getLine<{ type: number; Name?: MaybeString; HasQuantities?: (IfcRefValue | null)[] | null }>(api, modelId, qId)
      // IfcPhysicalComplexQuantity: quantities grouped under one name.
      if (qty.HasQuantities) return qty.HasQuantities.some((q) => isNetFloorArea(q, depth + 1))
      return qty.type === IFCQUANTITYAREA && getStr(qty.Name) === 'NetFloorArea'
    } catch { return false }
  }
  const hasNetFloorArea = (definition: number): boolean => {
    try {
      const def = getLine<{ type: number; Quantities?: (IfcRefValue | null)[] | null }>(api, modelId, definition)
      return def.type === IFCELEMENTQUANTITY && (def.Quantities ?? []).some((q) => isNetFloorArea(q))
    } catch { skipCorrupt(); return false }
  }

  // Spaces, and space types, with an IfcElementQuantity containing NetFloorArea
  const spacesWithArea = new Set<number>()
  for (const { definition, objects } of propertyAssignments(api, modelId, skipCorrupt)) {
    if (hasNetFloorArea(definition)) for (const id of objects) spacesWithArea.add(id)
  }
  for (const { typeObj, definition } of typePropertySets(api, modelId, idx)) {
    if (hasNetFloorArea(definition)) spacesWithArea.add(typeObj)
  }

  const spaceIds = api.GetLineIDsWithType(modelId, IFCSPACE)
  if (spaceIds.size() === 0) return issues

  for (let i = 0; i < spaceIds.size(); i++) {
    const sid = spaceIds.get(i)
    if (selfOrTypeIn(spacesWithArea, sid, idx)) continue
    try {
      const space = getLine<IfcBaseEntity>(api, modelId, sid)
      issues.push({
        id: newIssueId(),
        ruleId: 'RULE_SPACE_AREA_MISSING',
        severity: 'warning',
        expressId: sid,
        globalId: getStr(space.GlobalId) || null,
        ifcClass: 'IfcSpace',
        elementName: getStr(space.Name) || getStr(space.LongName) || `#${sid}`,
        message: 'IfcSpace has no NetFloorArea quantity — required for energy analysis, room schedules, and QS workflows.',
        path: getSpatialPath(sid, idx),
        autoFixable: false,
      })
    } catch { skipCorrupt() /* corrupt */ }
  }
  return issues
}

async function ruleConnectedMep(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  // Elements that have at least one IfcDistributionPort. IFC spells that two
  // ways and reading only the older one reported every modern services model as
  // broken — see ifc-ports.ts, where the fix lives so it can be tested.
  const connectedIds = collectPortedElements(api, modelId)

  // IFC2x3 has one class, IfcFlowSegment, for pipes, ducts and cables: its type
  // tells them apart, and this rule is about what carries a flow.
  const isCable = (id: number): boolean => {
    const typeObj = idx.typeOf.get(id)
    const cls = typeObj === undefined ? 0 : api.GetLineType(modelId, typeObj) as number
    return cls === IFCCABLESEGMENTTYPE || cls === IFCCABLECARRIERSEGMENTTYPE
  }
  const segments: { typeId: number; id: number }[] = []
  for (const typeId of [IFCPIPESEGMENT, IFCDUCTSEGMENT, IFCFLOWSEGMENT]) {
    const ids = api.GetLineIDsWithType(modelId, typeId)
    for (let i = 0; i < ids.size(); i++) if (!isCable(ids.get(i))) segments.push({ typeId, id: ids.get(i) })
  }
  // No ports in the whole model: the exporter does not write connectivity
  // (Civil 3D gravity networks, most architectural exports). Say it once;
  // per-segment issues only make sense when some segments are connected and
  // these ones were missed.
  if (connectedIds.size === 0) {
    const n = segments.length
    if (n === 0) return issues
    return [{
      id: newIssueId(), ruleId: 'RULE_CONNECTED_MEP', severity: 'info',
      expressId: 0, globalId: null, ifcClass: 'IfcDistributionPort', elementName: '(model)',
      message: `None of the ${n} pipe/duct segment${n === 1 ? '' : 's'} carries IfcDistributionPort connections — the export has no network connectivity, so flow tracing and system checks are not possible.`,
      path: [], autoFixable: false,
    }]
  }
  for (const { typeId, id } of segments) {
    if (connectedIds.has(id)) continue
    try {
      const ent = getLine<IfcBaseEntity>(api, modelId, id)
      const className = TYPE_NAME[typeId] ?? ifcClassNameFromCode(typeId) ?? 'IfcFlowSegment'
      issues.push({
        id: newIssueId(),
        ruleId: 'RULE_CONNECTED_MEP',
        severity: 'warning',
        expressId: id,
        globalId: getStr(ent.GlobalId) || null,
        ifcClass: className,
        elementName: getStr(ent.Name) || `#${id}`,
        message: `${className} has no IfcDistributionPort connection — isolated MEP segments are excluded from system flow and energy calculations.`,
        path: getSpatialPath(id, idx),
        autoFixable: false,
      })
    } catch { continue }
  }
  return issues
}

// A note, not a warning: IfcRelAggregates.RelatedObjects is a SET, so the
// standard gives storeys no order. Some tools list them as they come.
async function ruleStoreyElevationOrder(
  api: IfcAPI,
  modelId: number,
  idx: SpatialIndex,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []
  const metres = metresPerModelUnit(api, modelId)
  const buildingIds = api.GetLineIDsWithType(modelId, IFCBUILDING)

  for (let bi = 0; bi < buildingIds.size(); bi++) {
    const bid = buildingIds.get(bi)
    const children = idx.aggChildren.get(bid) ?? []
    const storeyIds = children.filter((cid) => idx.entityTypes.get(cid) === IFCBUILDINGSTOREY)
    if (storeyIds.length < 2) continue

    type StoreyEntry = { id: number; elevM: number; name: string }
    const storeys: StoreyEntry[] = []
    for (const sid of storeyIds) {
      try {
        const storey = getLine<IfcBaseEntity & { Elevation?: { type: 4; value: number } | null }>(
          api, modelId, sid,
        )
        if (storey.Elevation == null) continue
        storeys.push({ id: sid, elevM: storey.Elevation.value * metres, name: getStr(storey.Name) || `#${sid}` })
      } catch { continue }
    }
    if (storeys.length < 2) continue

    // Detect any storey whose elevation is lower than the highest elevation seen so far.
    // Comparing against max(predecessors) instead of just the immediate predecessor catches
    // all out-of-order storeys regardless of where the inversion first appears.
    let maxPrevElev = storeys[0].elevM
    for (let i = 1; i < storeys.length; i++) {
      if (storeys[i].elevM < maxPrevElev) {
        issues.push({
          id: newIssueId(),
          ruleId: 'RULE_STOREY_ELEVATION_ORDER',
          severity: 'info',
          expressId: storeys[i].id,
          globalId: null,
          ifcClass: 'IfcBuildingStorey',
          elementName: storeys[i].name,
          message: `IfcBuildingStorey "${storeys[i].name}" (${storeys[i].elevM.toFixed(3)} m) has a lower elevation than an earlier storey in the same building — storeys should be listed in ascending elevation order.`,
          path: getSpatialPath(storeys[i].id, idx),
          autoFixable: false,
        })
      } else {
        maxPrevElev = storeys[i].elevM
      }
    }
  }
  return issues
}

// ── Main validation handler ───────────────────────────────────────────────────

type PostFn = (msg: unknown, transfer?: Transferable[]) => void
const post = self.postMessage.bind(self) as PostFn

async function handleValidate(msg: ValidateMessage): Promise<void> {
  const { id, rules, skipTree } = msg
  const startTime = Date.now()
  // Per run. A worker handles more than one validation in its life, and a
  // counter that carried over would attribute one model's corruption to the next.
  unreadableEntities = 0
  const allIssues: ValidationIssue[] = []

  // ── Pre-flight: validate the IFC buffer before attempting WASM init ────────
  // Uses the shared ifc-guards utility (same checks as the parser worker).
  const bufferCheck = validateIfcBuffer(msg.buffer ?? msg.disk?.samples[0].bytes, 'the model buffer')
  if (!bufferCheck.ok) {
    post({ type: 'error', id, message: bufferCheck.reason! })
    return
  }

  // ── Pre-flight: confirm at least one rule is enabled ──────────────────────
  const enabledRules = Object.entries(rules).filter(([, v]) => v === true)
  if (enabledRules.length === 0) {
    // Nothing to do — emit an empty result rather than initialising WASM for nothing
    post({
      type: 'done',
      id,
      result: {
        issues: [],
        stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} },
        durationMs: 0,
      },
    })
    return
  }

  let api: IfcAPI | null = null
  let modelId = -1

  try {
    api = new IfcAPI()
    // In dev mode Vite serves node_modules directly; in prod WASM is at dist root.
    api.SetWasmPath(
      import.meta.env.DEV
        ? `${import.meta.env.BASE_URL}node_modules/web-ifc/`
        : import.meta.env.BASE_URL,
    )

    try {
      await api.Init()
    } catch (initErr: unknown) {
      throw new Error(
        `WebAssembly (web-ifc) failed to initialise: ${initErr instanceof Error ? initErr.message : String(initErr)}. ` +
        'This can happen on GitHub Pages if WASM files are not correctly served or if the browser lacks SharedArrayBuffer support.',
      )
    }

    // The geometry rules read positions. A file read in pieces keeps its axes as
    // they are, the same as when it was opened (ifc-chunks).
    if (msg.buffer) defaultUnresolvedAxes(new Uint8Array(msg.buffer))

    let opened: ReturnType<typeof openIfc>
    try {
      opened = openIfc(api, msg, post)
    } catch (openErr: unknown) {
      throw new Error(
        `web-ifc could not open the model: ${openErr instanceof Error ? openErr.message : String(openErr)}. ` +
        'The IFC file may be corrupted or use an unsupported schema version.',
      )
    }

    if (!opened) return
    modelId = opened.modelId
    const { head, fileBytes } = opened

    const modelIdError = assertModelId(modelId, 'validation')
    if (modelIdError) {
      throw new Error(modelIdError)
    }

    // ── Build spatial index ──────────────────────────────────────────
    const idx = buildSpatialIndex(api, modelId)
    const fileSchema = readIfcSchema(head)

    // ── Build and stream tree (skipped for secondary pool workers) ──
    if (!skipTree) {
      const tree  = buildTree(api, modelId, idx)
      const decomp = buildDecompMap(idx)
      post({ type: 'tree', id, tree, decomp })
    }

    // ── Define enabled rules ─────────────────────────────────────────
    const totalRules = enabledRules.length
    let completedRules = 0
    const cutRules: CutRules = {}
    let clashCap: { checkedCount: number; totalCount: number } | undefined

    const runRule = async (
      ruleId: string,
      fn: () => Promise<ValidationIssue[]>,
    ): Promise<void> => {
      let issues: ValidationIssue[] = []
      let status: 'ok' | 'failed' = 'ok'
      let error: string | undefined
      try {
        issues = await fn()
      } catch (err: unknown) {
        // Isolate rule failures: one rule throwing must never abort the rest.
        // Report it as 'failed' so the launcher records honest coverage instead
        // of silently treating the rule as a clean pass (which inflates the score).
        status = 'failed'
        error  = (err instanceof Error ? err.message : String(err)).slice(0, 300)
        log.warn(`${ruleId} threw unexpectedly — marking failed:`, err)
      }
      allIssues.push(...issues)
      completedRules++
      const progress = Math.round((completedRules / totalRules) * 100)
      post({ type: 'partial', id, ruleId, issues, progress, status, ...(error !== undefined ? { error } : {}) })
    }

    if (rules.RULE_EMPTY_NAME)
      await runRule('RULE_EMPTY_NAME', () => ruleEmptyName(api!, modelId, idx))

    if (rules.RULE_EMPTY_LONGNAME)
      await runRule('RULE_EMPTY_LONGNAME', () => ruleEmptyLongName(api!, modelId, idx))

    if (rules.RULE_DUPLICATE_NAME)
      await runRule('RULE_DUPLICATE_NAME', () => ruleDuplicateName(api!, modelId, idx))

    if (rules.RULE_NAMING_CONVENTION)
      await runRule('RULE_NAMING_CONVENTION', () =>
        ruleNamingConvention(api!, modelId, idx, rules.namingConventionPatterns ?? {}))

    if (rules.RULE_MISSING_TYPE)
      await runRule('RULE_MISSING_TYPE', () => ruleMissingType(api!, modelId, idx, fileSchema))

    if (rules.RULE_DUPLICATE_GUID)
      await runRule('RULE_DUPLICATE_GUID', () => ruleDuplicateGuid(api!, modelId))

    if (rules.RULE_MISSING_PROPERTY_SET)
      await runRule('RULE_MISSING_PROPERTY_SET', () =>
        ruleMissingPropertySet(api!, modelId, idx, rules.requiredPsets ?? {}))

    if (rules.RULE_ORPHAN_ELEMENT)
      await runRule('RULE_ORPHAN_ELEMENT', () => ruleOrphanElement(api!, modelId, idx))

    if (rules.RULE_WRONG_CONTAINER)
      await runRule('RULE_WRONG_CONTAINER', () => ruleWrongContainer(api!, modelId, idx, fileSchema))

    if (rules.RULE_BROKEN_AGGREGATE)
      await runRule('RULE_BROKEN_AGGREGATE', () => ruleBrokenAggregate(api!, modelId))

    if (rules.RULE_INVALID_GUID_FORMAT)
      await runRule('RULE_INVALID_GUID_FORMAT', () => ruleInvalidGuidFormat(api!, modelId, idx))

    if (rules.RULE_SPATIAL_HIERARCHY)
      await runRule('RULE_SPATIAL_HIERARCHY', () => ruleSpatialHierarchy(api!, modelId, idx))

    if (rules.RULE_CIRCULAR_REFERENCE)
      await runRule('RULE_CIRCULAR_REFERENCE', () => ruleCircularReference(api!, modelId, idx))

    if (rules.RULE_EMPTY_PROPERTY_VALUE)
      await runRule('RULE_EMPTY_PROPERTY_VALUE', () => ruleEmptyPropertyValue(api!, modelId, idx))

    // Optional rules (off by default, outside DEFAULT_RULES)
    if (rules.RULE_PSET_BOOLEAN_AS_TEXT)
      await runRule('RULE_PSET_BOOLEAN_AS_TEXT', async () => rulePsetBooleanAsText(api!, modelId, (id) => getSpatialPath(id, idx)))

    if (rules.RULE_EMPTY_PSET)
      await runRule('RULE_EMPTY_PSET', async () => ruleEmptyPset(api!, modelId, (id) => getSpatialPath(id, idx)))

    if (rules.RULE_MISSING_MATERIAL)
      await runRule('RULE_MISSING_MATERIAL', () => ruleMissingMaterial(api!, modelId, idx))

    if (rules.RULE_ELEMENT_IN_BUILDING)
      await runRule('RULE_ELEMENT_IN_BUILDING', () => ruleElementInBuilding(api!, modelId, idx))

    if (rules.RULE_INVALID_IFC_VERSION)
      await runRule('RULE_INVALID_IFC_VERSION', () => ruleInvalidIfcVersion(head))

    if (rules.RULE_ELEMENT_CLASH)
      await runRule('RULE_ELEMENT_CLASH', () => ruleElementClash(api!, modelId, idx, cutRules))

    // ── Sprint V3 rules ──────────────────────────────────────────────
    if (rules.RULE_MISSING_PROJECT)
      await runRule('RULE_MISSING_PROJECT', () => ruleMissingProject(api!, modelId))

    if (rules.RULE_MISSING_BUILDING)
      await runRule('RULE_MISSING_BUILDING', () => ruleMissingBuilding(api!, modelId, fileSchema))

    if (rules.RULE_MISSING_STOREY)
      await runRule('RULE_MISSING_STOREY', () => ruleMissingStorey(api!, modelId, idx))

    if (rules.RULE_EMPTY_STOREY)
      await runRule('RULE_EMPTY_STOREY', () => ruleEmptyStorey(api!, modelId, idx))

    if (rules.RULE_FILE_DESCRIPTION_MISSING)
      await runRule('RULE_FILE_DESCRIPTION_MISSING', () => ruleFileDescriptionMissing(head))

    if (rules.RULE_FILE_AUTHOR_MISSING)
      await runRule('RULE_FILE_AUTHOR_MISSING', () => ruleFileAuthorMissing(head))

    if (rules.RULE_PROJECT_LONGNAME_MISSING)
      await runRule('RULE_PROJECT_LONGNAME_MISSING', () => ruleProjectLongNameMissing(api!, modelId))

    if (rules.RULE_STOREY_ELEVATION_MISSING)
      await runRule('RULE_STOREY_ELEVATION_MISSING', () => ruleStoreyElevationMissing(api!, modelId, idx, fileSchema))

    if (rules.RULE_ISO19650_PROJECT_INFO)
      await runRule('RULE_ISO19650_PROJECT_INFO', () => ruleIso19650ProjectInfo(api!, modelId))

    if (rules.RULE_ISO19650_AUTHOR_INFO)
      await runRule('RULE_ISO19650_AUTHOR_INFO', () => ruleIso19650AuthorInfo(head))

    if (rules.RULE_ISO19650_FILENAME)
      await runRule('RULE_ISO19650_FILENAME', () =>
        ruleIso19650Filename(head, rules.iso19650FilenamePattern),
      )

    // ── Sprint V4 rules ──────────────────────────────────────────────
    const lodLvl = rules.lodLevel ?? 300
    if (rules.RULE_MISSING_CLASSIFICATION)
      await runRule('RULE_MISSING_CLASSIFICATION', () =>
        ruleMissingClassification(api!, modelId, idx, rules.classificationSystems ?? []),
      )
    if (rules.RULE_LOD_PSET_MISSING)
      await runRule('RULE_LOD_PSET_MISSING', () => ruleLodPsetMissing(api!, modelId, idx, lodLvl))
    if (rules.RULE_LOD_QUANTITY_MISSING)
      await runRule('RULE_LOD_QUANTITY_MISSING', () => ruleLodQuantityMissing(api!, modelId, idx, lodLvl))
    if (rules.RULE_LOD_MATERIAL_LAYER_MISSING)
      await runRule('RULE_LOD_MATERIAL_LAYER_MISSING', () => ruleLodMaterialLayerMissing(api!, modelId, idx, lodLvl))
    if (rules.RULE_MEP_SYSTEM_MISSING)
      await runRule('RULE_MEP_SYSTEM_MISSING', () => ruleMepSystemMissing(api!, modelId, idx))
    if (rules.RULE_CLASH_MEP_STRUCTURAL) {
      const rulesBeforeClash = completedRules
      try {
        const clashResult = await ruleClashMepStructural(api!, modelId, idx, cutRules, (innerPct) => {
          // Emit granular progress during the O(M×N) loop so the UI bar moves smoothly
          const p = Math.round(((rulesBeforeClash + innerPct) / totalRules) * 100)
          post({ type: 'partial', id, ruleId: 'RULE_CLASH_MEP_STRUCTURAL', issues: [], progress: p })
        })
        allIssues.push(...clashResult.issues)
        if (clashResult.cap) clashCap = clashResult.cap
        completedRules++
        post({ type: 'partial', id, ruleId: 'RULE_CLASH_MEP_STRUCTURAL', issues: clashResult.issues, progress: Math.round(completedRules / totalRules * 100), status: 'ok' })
      } catch (err: unknown) {
        // Previously unwrapped: a throw here escaped to the outer catch and turned
        // the ENTIRE run into one error message, discarding every rule that had
        // already passed. Mark just this rule failed and let the rest stand.
        completedRules++
        const error = (err instanceof Error ? err.message : String(err)).slice(0, 300)
        log.warn('RULE_CLASH_MEP_STRUCTURAL threw unexpectedly — marking failed:', err)
        post({ type: 'partial', id, ruleId: 'RULE_CLASH_MEP_STRUCTURAL', issues: [], progress: Math.round(completedRules / totalRules * 100), status: 'failed', error })
      }
    }
    const th = rules.thresholds
    if (rules.RULE_PROXY_OVERUSE)
      await runRule('RULE_PROXY_OVERUSE', () => ruleProxyOveruse(api!, modelId, idx,
        th?.proxyOverusePct != null ? th.proxyOverusePct / 100 : undefined))
    if (rules.RULE_COORDINATE_OFFSET)
      await runRule('RULE_COORDINATE_OFFSET', () => ruleCoordinateOffset(api!, modelId,
        th?.coordinateOffsetKm != null ? th.coordinateOffsetKm * 1000 : undefined))
    if (rules.RULE_FILE_SIZE_ANOMALY)
      await runRule('RULE_FILE_SIZE_ANOMALY', () => ruleFileSizeAnomaly(api!, modelId, fileBytes,
        th?.fileSizePerElementKB != null ? th.fileSizePerElementKB * 1000 : undefined))
    // ── Sprint V6 rules ──────────────────────────────────────────────
    if (rules.RULE_OPENING_WITHOUT_HOST)
      await runRule('RULE_OPENING_WITHOUT_HOST', () => ruleOpeningWithoutHost(api!, modelId, idx))
    if (rules.RULE_STOREY_ELEVATION_DUPLICATE)
      await runRule('RULE_STOREY_ELEVATION_DUPLICATE', () => ruleStoreyElevationDuplicate(api!, modelId, idx))
    if (rules.RULE_UNIT_CONSISTENCY)
      await runRule('RULE_UNIT_CONSISTENCY', () => ruleUnitConsistency(api!, modelId))
    if (rules.RULE_SPACE_AREA_MISSING)
      await runRule('RULE_SPACE_AREA_MISSING', () => ruleSpaceAreaMissing(api!, modelId, idx))
    if (rules.RULE_CONNECTED_MEP)
      await runRule('RULE_CONNECTED_MEP', () => ruleConnectedMep(api!, modelId, idx))
    if (rules.RULE_STOREY_ELEVATION_ORDER)
      await runRule('RULE_STOREY_ELEVATION_ORDER', () => ruleStoreyElevationOrder(api!, modelId, idx))
    if (rules.RULE_NO_GEOMETRY)
      await runRule('RULE_NO_GEOMETRY', async () => ruleNoGeometry(api!, modelId, {
        aggChildren: idx.aggChildren, pathOf: (id) => getSpatialPath(id, idx), onUnreadable: skipCorrupt,
      }))

    // ── Compile final result ─────────────────────────────────────────
    const byRule: Record<string, number> = {}
    let errors = 0, warnings = 0, info = 0
    for (const issue of allIssues) {
      byRule[issue.ruleId] = (byRule[issue.ruleId] ?? 0) + 1
      if (issue.severity === 'error')   errors++
      else if (issue.severity === 'warning') warnings++
      else info++
    }

    const result: ValidationResult = {
      issues: allIssues,
      stats: { total: allIssues.length, errors, warnings, info, byRule },
      durationMs: Date.now() - startTime,
      // Entities this run could not read. Zero on a healthy file; on a corrupt
      // one it is what stops the score being presented as though the whole model
      // had been seen.
      unreadableEntities,
      ...(clashCap || Object.keys(cutRules).length > 0
        ? { metadata: { ...(clashCap ? { clashCapped: clashCap } : {}), cutRules } } : {}),
      // E-CONTEXT C-1: small capped model summary, primary worker only.
      ...(!skipTree ? { contextSummary: collectContextSummary({ api: api!, modelId, buffer: head, fileBytes, schema: fileSchema }) } : {}),
    }

    post({ type: 'done', id, result })

  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : String(err)
    post({ type: 'error', id, message: `Validation failed: ${raw}` })
  } finally {
    if (api && modelId !== -1) {
      try { api.CloseModel(modelId) } catch (err: unknown) { log.debug('handleValidate: CloseModel failed:', err) }
    }
  }
}

// ── Build-tree-only handler ───────────────────────────────────────────────────

async function handleBuildTree(msg: BuildTreeMessage): Promise<void> {
  const { id } = msg

  const bufferCheck = validateIfcBuffer(msg.buffer ?? msg.disk?.samples[0].bytes, 'the model buffer')
  if (!bufferCheck.ok) {
    post({ type: 'error', id, message: bufferCheck.reason! })
    return
  }

  let api: IfcAPI | null = null
  let modelId = -1

  try {
    api = new IfcAPI()
    api.SetWasmPath(
      import.meta.env.DEV
        ? `${import.meta.env.BASE_URL}node_modules/web-ifc/`
        : import.meta.env.BASE_URL,
    )
    await api.Init()
    const opened = openIfc(api, msg, post)
    if (!opened) return
    modelId = opened.modelId

    const idx   = buildSpatialIndex(api, modelId)
    const tree  = buildTree(api, modelId, idx)
    const decomp = buildDecompMap(idx)
    post({ type: 'tree',      id, tree, decomp })
    post({ type: 'tree-done', id })

  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : String(err)
    post({ type: 'error', id, message: `Tree build failed: ${raw}` })
  } finally {
    if (api && modelId !== -1) {
      try { api.CloseModel(modelId) } catch (err: unknown) { log.debug('handleBuildTree: CloseModel failed:', err) }
    }
  }
}

// ── Quantity takeoff handler ──────────────────────────────────────────────────

// Human-readable labels for IFC classes in the takeoff panel
const TAKEOFF_LABEL: Record<string, string> = {
  IfcWall: 'Walls', IfcSlab: 'Slabs', IfcBeam: 'Beams', IfcColumn: 'Columns',
  IfcDoor: 'Doors', IfcWindow: 'Windows', IfcRoof: 'Roofs',
  IfcStair: 'Stairs', IfcStairFlight: 'Stair Flights', IfcRailing: 'Railings',
  IfcFooting: 'Footings', IfcPile: 'Piles', IfcMember: 'Members',
  IfcPlate: 'Plates', IfcCovering: 'Coverings',
  IfcFurnishingElement: 'Furniture', IfcFlowSegment: 'MEP',
  IfcPipeSegment: 'Pipes', IfcDuctSegment: 'Ducts',
  IfcSpace: 'Spaces', IfcBuildingStorey: 'Storeys',
}

interface NumericValue { type: 4; value: number }
type MaybeNum = NumericValue | null | undefined

function getNum(val: MaybeNum): number | null {
  return (val && val.type === 4) ? val.value : null
}

import type { TakeoffResult, TakeoffGroup, TakeoffQuantity } from '../types'
import { quantityInSi, readDeclaredUnits, unitFactor } from './ifc-units'

async function handleComputeTakeoff(msg: ComputeTakeoffMessage): Promise<void> {
  const { id, buffer } = msg
  const startTime = Date.now()

  const bufferCheck = validateIfcBuffer(buffer, 'the model buffer')
  if (!bufferCheck.ok) {
    post({ type: 'error', id, message: bufferCheck.reason! })
    return
  }

  let api: IfcAPI | null = null
  let modelId = -1

  try {
    api = new IfcAPI()
    api.SetWasmPath(
      import.meta.env.DEV
        ? `${import.meta.env.BASE_URL}node_modules/web-ifc/`
        : import.meta.env.BASE_URL,
    )
    await api.Init()
    modelId = api.OpenModel(new Uint8Array(buffer))
    letGo(buffer)

    // ── Count elements per class ─────────────────────────────────────
    const elementCounts = new Map<string, number>()
    for (const [hash, className] of Object.entries(TYPE_NAME)) {
      if (['IfcProject', 'IfcSite', 'IfcBuilding', 'IfcBuildingStorey', 'IfcZone'].includes(className)) continue
      const ids = api.GetLineIDsWithType(modelId, Number(hash))
      if (ids.size() > 0) {
        elementCounts.set(className, (elementCounts.get(className) ?? 0) + ids.size())
      }
    }

    // ── Read IfcElementQuantity via IfcRelDefinesByProperties ────────
    // Map: elementExpressId → accumulated quantities per name+unit, in SI
    type Qty = Omit<TakeoffQuantity, 'name'>
    const declared = readDeclaredUnits(api, modelId)
    const elemQtys = new Map<number, Map<string, Qty>>()

    for (const { definition: defId, objects } of propertyAssignments(api, modelId)) {
      let def: { type: number; Quantities?: MaybeRef[] }
      try { def = api.GetLine(modelId, defId, false) as typeof def } catch { continue }
      if (def.type !== IFCELEMENTQUANTITY) continue

      // Collect quantity key → { value, unit }
      const qtyMap = new Map<string, Qty>()
      for (const qRef of def.Quantities ?? []) {
        const qId = getRefId(qRef as MaybeRef)
        if (qId === null) continue
        try {
          const q = api.GetLine(modelId, qId, false) as {
            type: number
            Name?: MaybeString
            CountValue?:  MaybeNum
          }
          const name = getStr(q.Name)
          if (!name) continue
          let qty: Qty | null = null
          if (q.type === IFCQUANTITYCOUNT) {
            const n = getNum(q.CountValue)
            if (n !== null) qty = { value: n, unit: '' }
          } else if (q.type === IFCQUANTITYAREA || q.type === IFCQUANTITYVOLUME || q.type === IFCQUANTITYLENGTH) {
            const si = quantityInSi(api, modelId, q, declared)
            if (si) qty = { value: si.value, unit: si.unit ?? '', ...(si.issue ? { unitIssue: si.issue } : {}) }
          }
          if (qty) qtyMap.set(`${name}|${qty.unit}|${qty.unitIssue ?? ''}`, qty)
        } catch { continue }
      }

      // Apply to all related objects
      for (const elemId of objects) {
        if (!elemQtys.has(elemId)) elemQtys.set(elemId, new Map())
        const existing = elemQtys.get(elemId)!
        for (const [key, qty] of qtyMap) {
          const prev = existing.get(key)
          existing.set(key, { ...qty, value: (prev?.value ?? 0) + qty.value })
        }
      }
    }

    // ── Aggregate quantities by IFC class ────────────────────────────
    // Map: className → Map<key, { value, unit }>
    const classQtys = new Map<string, Map<string, Qty>>()

    for (const [elemId, qtys] of elemQtys) {
      let elemLine: { type: number }
      try { elemLine = api.GetLine(modelId, elemId, false) as typeof elemLine } catch { continue }
      const className = TYPE_NAME[elemLine.type]
      if (!className) continue
      if (!classQtys.has(className)) classQtys.set(className, new Map())
      const dest = classQtys.get(className)!
      for (const [key, qty] of qtys) {
        const prev = dest.get(key)
        dest.set(key, { ...qty, value: (prev?.value ?? 0) + qty.value })
      }
    }

    // ── Build result groups ──────────────────────────────────────────
    const groups: TakeoffGroup[] = []
    for (const [className, count] of elementCounts) {
      const quantities: TakeoffQuantity[] = []
      const qMap = classQtys.get(className)
      if (qMap) {
        for (const [key, { value, ...rest }] of qMap) {
          const name = key.split('|')[0]
          quantities.push({ name, value: Math.round(value * 100) / 100, ...rest })
        }
        // Sort: area first, then volume, then length, then others
        const ORDER = ['m²', 'm³', 'm', '']
        const rank = (u: string): number => (ORDER.indexOf(u) + ORDER.length + 1) % (ORDER.length + 1)
        quantities.sort((a, b) => rank(a.unit) - rank(b.unit))
      }
      groups.push({
        ifcClass: className,
        label: TAKEOFF_LABEL[className] ?? className,
        count,
        quantities,
      })
    }
    // Sort groups: largest count first
    groups.sort((a, b) => b.count - a.count)

    const result: TakeoffResult = { groups, durationMs: Date.now() - startTime }
    post({ type: 'takeoff-done', id, result })

  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : String(err)
    post({ type: 'error', id, message: `Takeoff computation failed: ${raw}` })
  } finally {
    if (api && modelId !== -1) {
      try { api.CloseModel(modelId) } catch (err: unknown) { log.debug('handleComputeTakeoff: CloseModel failed:', err) }
    }
  }
}

// ── Worker message handler ────────────────────────────────────────────────────

// ── COBie extraction (F5 P2) ──────────────────────────────────────────────────
// Same open→walk→close skeleton as handleComputeTakeoff: this worker already
// owns the WASM + traversal, so COBie is a message type, NOT a 9th worker
// (each worker costs ~3-4 MB of WASM — T-F5 pinned decision). Coverage grows
// with TYPE_NAME: classes the validator does not map yet are simply not rows.
async function handleExtractCobie(msg: ExtractCobieMessage): Promise<void> {
  const { id, buffer } = msg
  const startTime = Date.now()

  const bufferCheck = validateIfcBuffer(buffer, 'the model buffer')
  if (!bufferCheck.ok) {
    post({ type: 'error', id, message: bufferCheck.reason! })
    return
  }

  let api: IfcAPI | null = null
  let modelId = -1

  try {
    api = new IfcAPI()
    api.SetWasmPath(
      import.meta.env.DEV
        ? `${import.meta.env.BASE_URL}node_modules/web-ifc/`
        : import.meta.env.BASE_URL,
    )
    await api.Init()
    modelId = api.OpenModel(new Uint8Array(buffer))
    letGo(buffer)

    const rows: CobieRow[] = []
    const pushLines = (typeHash: number, ifcClass: string, sheet: CobieSheet): void => {
      const ids = api!.GetLineIDsWithType(modelId, typeHash)
      for (let i = 0; i < ids.size(); i++) {
        const eid = ids.get(i)
        try {
          const line = api!.GetLine(modelId, eid, false) as {
            GlobalId?: MaybeString
            Name?: MaybeString
            /** IfcPerson has no Name — identify by FamilyName/Identification. */
            FamilyName?: MaybeString
            Identification?: MaybeString
          }
          const name = getStr(line.Name) || getStr(line.FamilyName) || getStr(line.Identification) || null
          rows.push({
            sheet,
            expressId: eid,
            ifcClass,
            globalId: getStr(line.GlobalId) || null,
            name,
          })
        } catch { skipCorrupt() /* malformed line — skip, never abort the extraction */ }
      }
    }

    for (const [hash, className] of Object.entries(TYPE_NAME)) {
      const sheet = cobieSheetFor(className)
      if (sheet) pushLines(Number(hash), className, sheet)
    }
    // Contacts come from header entities, outside TYPE_NAME's element map.
    pushLines(IFCPERSON, 'IfcPerson', 'Contact')
    pushLines(IFCORGANIZATION, 'IfcOrganization', 'Contact')

    // Per-sheet honesty counters (the FM-readiness badge aggregates these —
    // it is NOT a new validator rule; the canonical rule count stays put).
    const counts: Record<string, { rows: number; named: number; withGuid: number }> = {}
    for (const r of rows) {
      const c = (counts[r.sheet] ??= { rows: 0, named: 0, withGuid: 0 })
      c.rows++
      if (r.name) c.named++
      if (r.globalId) c.withGuid++
    }

    post({ type: 'cobie-done', id, result: { rows, counts, durationMs: Date.now() - startTime } })
  } catch (err: unknown) {
    post({ type: 'error', id, message: err instanceof Error ? err.message : 'COBie extraction failed' })
  } finally {
    if (api && modelId !== -1) {
      try { api.CloseModel(modelId) } catch (err: unknown) { log.debug('handleExtractCobie: CloseModel failed:', err) }
    }
  }
}

/**
 * How many entities this run could not read.
 *
 * The rules below wrap every per-entity read in `catch { skipCorrupt() }`, and
 * that is deliberate: one unreadable line must never abort a validation of the
 * other 400 000. What was NOT deliberate is that it happened silently. Thirty
 * nine of these sites swallowed a corrupt entity and the run then reported a
 * Health Score as though it had seen the whole model.
 *
 * On a healthy file this is zero and nothing changes. On a corrupt one — which
 * is exactly the file a validator exists for — it is the difference between a
 * score and a score computed on whatever happened to parse.
 */
let unreadableEntities = 0

/** Record an entity we could not read. Called from every skip site. */
function skipCorrupt(): void {
  unreadableEntities++
}

self.onmessage = (e: MessageEvent<ValidateMessage | BuildTreeMessage | ComputeTakeoffMessage | ExtractCobieMessage | ProbeMessage | ElementsProbeMessage>): void => {
  if (e.data.type === 'validate')        void handleValidate(e.data as ValidateMessage)
  if (e.data.type === 'build-tree')      void handleBuildTree(e.data as BuildTreeMessage)
  if (e.data.type === 'compute-takeoff') void handleComputeTakeoff(e.data as ComputeTakeoffMessage)
  if (e.data.type === 'extract-cobie')   void handleExtractCobie(e.data as ExtractCobieMessage)
  if (e.data.type === 'probe')           void handleProbe(e.data as ProbeMessage, (m) => self.postMessage(m)) // F4 confirm previews
  if (e.data.type === 'project-probe')   void handleElementsProbe(e.data as ElementsProbeMessage, (m) => self.postMessage(m)) // E-PROJECT P7
}

// ── Message types ─────────────────────────────────────────────────────────────

interface ValidateMessage extends IfcJob {
  type: 'validate'
  rules: RulesConfig
  /** When true, skip spatial tree building (used for worker-pool secondary workers). */
  skipTree?: boolean
}

interface BuildTreeMessage extends IfcJob {
  type: 'build-tree'
}

interface ExtractCobieMessage {
  type: 'extract-cobie'
  id: string
  buffer: ArrayBuffer
}

interface ComputeTakeoffMessage {
  type: 'compute-takeoff'
  id: string
  buffer: ArrayBuffer
}

export type ValidatorOutMessage =
  | { type: 'tree';         id: string; tree: SpatialNode[]; decomp?: [number, number[]][] }
  | { type: 'tree-done';    id: string }
  | { type: 'partial';      id: string; ruleId: string; issues: ValidationIssue[]; progress: number; status?: 'ok' | 'failed'; error?: string }
  | { type: 'done';         id: string; result: ValidationResult }
  | { type: 'takeoff-done'; id: string; result: TakeoffResult }
  | { type: 'cobie-done';   id: string; result: CobieExtractResult }
  | { type: 'error';        id: string; message: string }
