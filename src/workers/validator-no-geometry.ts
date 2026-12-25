// ─── RULE_NO_GEOMETRY: physical elements without a 3D shape ───────────────────
// Read from the file's data, never from what a renderer managed to draw: a shape
// web-ifc cannot draw is still a shape, and must not be blamed on the file.
//
//   no element has a shape   → one file-level error (the file opens empty)
//   some elements lack one   → one warning per element, grouped by rule in the UI
//   more than half lack one  → those warnings and one file-level error, whose
//                              weight in the score grows with the share
//
// Left out on purpose: parts of an element that has a shape, fasteners (see FASTENERS), IfcSpace (a room is not a physical element, and many
// deliveries carry rooms as data) and everything else that is not an IfcElement:
// ports, grids, annotations, alignments, spatial containers, types.

import {
  IFCEARTHWORKSCUT, IFCEDGEFEATURE, IFCCHAMFEREDGEFEATURE, IFCROUNDEDEDGEFEATURE,
  IFCELEMENT, IFCELEMENTASSEMBLY, IFCFASTENER, IFCMECHANICALFASTENER, IFCFEATUREELEMENT, IFCFEATUREELEMENTADDITION,
  IFCFEATUREELEMENTSUBTRACTION, IFCOPENINGELEMENT, IFCOPENINGSTANDARDCASE,
  IFCPROJECTIONELEMENT, IFCRELNESTS, IFCSURFACEFEATURE, IFCVIRTUALELEMENT, IFCVOIDINGFEATURE,
  IFCMAPPEDITEM, IFCGEOMETRICSET, IFCGEOMETRICCURVESET,
  IFCSHAPEREPRESENTATION, InheritanceDef,
  type IfcAPI,
} from 'web-ifc'
import type { ValidationIssue } from '../types'
import { ifcClassNameFromCode } from '../lib/ifc-type-names'
import { NO_SHAPE_AT_ALL } from '../lib/quality-score'

/** Raw STEP argument: a reference is { type: 5, value: id }; a list is an array; $ is null. */
type Arg = { type?: number; value?: unknown } | Arg[] | null | undefined

/** IfcElement subtypes that modify or group other elements and need no shape of their own. */
const NOT_EXPECTED = new Set<number>([
  IFCELEMENTASSEMBLY, IFCVIRTUALELEMENT,
  IFCFEATUREELEMENT, IFCFEATUREELEMENTADDITION, IFCFEATUREELEMENTSUBTRACTION,
  IFCOPENINGELEMENT, IFCOPENINGSTANDARDCASE, IFCVOIDINGFEATURE, IFCPROJECTIONELEMENT,
  IFCSURFACEFEATURE, IFCEARTHWORKSCUT,
  IFCEDGEFEATURE, IFCCHAMFEREDGEFEATURE, IFCROUNDEDEDGEFEATURE,
])

/** Bolts, nuts, welds: correct steel and precast exports often carry them as data
 *  only. Not counted and never reported, but one with a shape is something to draw. */
const FASTENERS = new Set<number>([IFCFASTENER, IFCMECHANICALFASTENER])

/** Below this many elements a share says little: only "none has a shape" is an error. */
const MIN_ELEMENTS_FOR_SHARE = 5

/** Representations that are the element's body, whatever their items are. */
const BODY_IDS = new Set(['body', 'facetation', 'tessellation', 'surface', 'body-fallback'])
/** Representations that never are: helper lines, plan symbols, clearance volumes. */
const HELPER_IDS = new Set(['axis', 'footprint', 'annotation', 'cog', 'clearance', 'reference', 'profile', 'plan'])

/** Curves, points and text: nothing with a surface. Any other item counts as 3D. */
const FLAT_ITEM = /^Ifc(.*(Curve|Curve2D|Curve3D|Polyline|Line|Circle|Ellipse|Clothoid|Spiral|Conic|Point|Direction|Vector|CurveSegment|TextLiteral|TextLiteralWithExtent|AnnotationFillArea|DefinedSymbol|PlanarExtent|PlanarBox)|Placement|Axis[12]Placement.*)$/

const ref = (a: Arg): number | null =>
  a && !Array.isArray(a) && a.type === 5 && typeof a.value === 'number' ? a.value : null
const refs = (a: Arg): number[] =>
  Array.isArray(a) ? a.map(ref).filter((n): n is number => n !== null) : []
const text = (a: Arg): string =>
  a && !Array.isArray(a) && typeof a.value === 'string' ? a.value.trim().toLowerCase() : ''

let elementTypes: Set<number> | null = null
/**
 * Every IfcElement subtype of IFC2x3, IFC4 and IFC4.3. Asking the file for each of
 * these is much cheaper than GetAllTypesOfModel, which tries every IFC class.
 */
function allElementTypes(): Set<number> {
  if (!elementTypes) {
    elementTypes = new Set([IFCELEMENT])
    for (const schema of Object.values(InheritanceDef as Record<string, Record<number, number[]>>)) for (const t of schema[IFCELEMENT] ?? []) elementTypes.add(t)
  }
  return elementTypes
}

/**
 * Whether a product has a 3D shape in the file, whatever any engine makes of it.
 * Throws on a line that cannot be read.
 */
export function shapeReader(api: IfcAPI, modelId: number): (id: number) => boolean {
  const args = (id: number): Arg[] => (api.GetRawLineData(modelId, id)?.arguments ?? []) as Arg[]

  const itemIs3d = (id: number, depth: number): boolean => {
    const type = api.GetLineType(modelId, id) as number
    if (type === IFCMAPPEDITEM) {
      const map = ref(args(id)[0])
      const rep = map === null ? null : ref(args(map)[1])
      return rep !== null && depth < 8 && representationIs3d(rep, depth + 1)
    }
    if (type === IFCGEOMETRICCURVESET) return false
    if (type === IFCGEOMETRICSET) return refs(args(id)[0]).some((i) => itemIs3d(i, depth))
    return !FLAT_ITEM.test(ifcClassNameFromCode(type) ?? '')
  }

  // IfcShapeRepresentation: ContextOfItems, RepresentationIdentifier, RepresentationType, Items
  // Read once each: a mapped shape is shared by every copy of a door or a chair.
  const known = new Map<number, boolean>()
  const representationIs3d = (id: number, depth = 0): boolean => {
    let is3d = known.get(id)
    if (is3d === undefined) known.set(id, (is3d = readRepresentation(id, depth)))
    return is3d
  }
  const readRepresentation = (id: number, depth: number): boolean => {
    if (api.GetLineType(modelId, id) !== IFCSHAPEREPRESENTATION) return false
    const a = args(id)
    const name = text(a[1])
    if (HELPER_IDS.has(name)) return false
    const items = refs(a[3])
    if (BODY_IDS.has(name)) return items.length > 0
    return items.some((i) => itemIs3d(i, depth))
  }

  // IfcProduct.Representation is the 7th attribute in every schema version, and
  // IfcProductDefinitionShape.Representations the 3rd.
  return (id) => {
    const shape = ref(args(id)[6])
    return shape !== null && refs(args(shape)[2]).some((r) => representationIs3d(r))
  }
}

/** Element classes whose own shape a visitor expects to see; fasteners only when asked. */
export function drawableElementTypes({ fasteners = false } = {}): number[] {
  return [...allElementTypes()].filter((t) => !NOT_EXPECTED.has(t) && (fasteners || !FASTENERS.has(t)))
}

export interface NoGeometryContext {
  aggChildren: Map<number, number[]>
  pathOf: (id: number) => string[]
  onUnreadable: () => void
}

export function ruleNoGeometry(api: IfcAPI, modelId: number, ctx: NoGeometryContext): ValidationIssue[] {
  const args = (id: number): Arg[] => (api.GetRawLineData(modelId, id)?.arguments ?? []) as Arg[]
  const hasShape = shapeReader(api, modelId)

  const shaped = new Set<number>()
  const missing: { id: number; type: number }[] = []
  let expected = 0
  let unreadable = 0
  for (const typeID of allElementTypes()) {
    const ids = api.GetLineIDsWithType(modelId, typeID)
    const expects = !NOT_EXPECTED.has(typeID) && !FASTENERS.has(typeID)
    for (let i = 0; i < ids.size(); i++) {
      const id = ids.get(i)
      if (expects) expected++
      try {
        if (hasShape(id)) shaped.add(id)
        else if (expects) missing.push({ id, type: typeID })
      } catch { unreadable++; ctx.onUnreadable() }
    }
  }
  if (missing.length === 0) return []

  // A stair, roof or curtain wall is often only the sum of its parts.
  const nested = new Map<number, number[]>()
  const nests = api.GetLineIDsWithType(modelId, IFCRELNESTS)
  for (let i = 0; i < nests.size(); i++) {
    try {
      // GlobalId, OwnerHistory, Name, Description, RelatingObject, RelatedObjects
      const a = args(nests.get(i))
      const host = ref(a[4])
      if (host !== null) nested.set(host, [...(nested.get(host) ?? []), ...refs(a[5])])
    } catch { ctx.onUnreadable() }
  }
  const partsOf = (id: number): number[] => [...(ctx.aggChildren.get(id) ?? []), ...(nested.get(id) ?? [])]

  // The other way round: some exporters put the body on the assembly and leave
  // the parts as data. A part under a shaped element, at any depth, is covered
  // by it: not reported, not counted. `shaped` holds elements only, so a storey
  // or a building never covers anything.
  const covered = new Set<number>()
  const below = [...shaped]
  for (let id = below.pop(); id !== undefined; id = below.pop()) {
    for (const child of partsOf(id)) if (!covered.has(child)) { covered.add(child); below.push(child) }
  }
  const uncovered = missing.filter((m) => !covered.has(m.id))

  const partsHaveShape = (root: number): boolean => {
    const seen = new Set([root])
    const queue = [root]
    for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
      for (const child of partsOf(id)) {
        if (shaped.has(child)) return true
        if (!seen.has(child)) { seen.add(child); queue.push(child) }
      }
    }
    return false
  }
  // Such a whole is out of both numbers too: its parts already count.
  const found = uncovered.filter((m) => !partsHaveShape(m.id))
  expected -= missing.length - found.length
  if (found.length === 0) return []

  // Openings and other features cut or mark an element; alone they show nothing.
  const anyShape = shaped.size > 0 && [...shaped].some((id) => {
    const type = api.GetLineType(modelId, id) as number
    return !NOT_EXPECTED.has(type) || type === IFCELEMENTASSEMBLY || type === IFCEARTHWORKSCUT
  })
  if (!anyShape && unreadable === 0) {
    return [{
      id: crypto.randomUUID(), ruleId: 'RULE_NO_GEOMETRY', severity: 'error',
      expressId: 0, globalId: null, ifcClass: 'IfcProject', elementName: '(model)',
      message: `${NO_SHAPE_AT_ALL} (${expected} checked), so there is no element to draw. Export it again with 3D geometry, or ignore this if the file is meant to carry data only.`,
      path: [], autoFixable: false, shapelessShare: 1,
    }]
  }

  // Every warning carries the same summary: the count and the most frequent classes.
  const byClass = new Map<string, number>()
  for (const { type } of found) {
    const cls = ifcClassNameFromCode(type) ?? 'IfcElement'
    byClass.set(cls, (byClass.get(cls) ?? 0) + 1)
  }
  const ranked = [...byClass].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const classes = ranked.slice(0, 3).map(([cls, n]) => `${n} ${cls}`).join(', ') + (ranked.length > 3 ? ', …' : '')
  const message = `${found.length} of ${expected} elements ${found.length === 1 ? 'has' : 'have'} no 3D shape: ${classes}. Export again with their geometry, or ignore this if they are meant to carry data only.`

  const share = found.length / expected
  const fileError: ValidationIssue[] = share > 0.5 && expected >= MIN_ELEMENTS_FOR_SHARE ? [{
    id: crypto.randomUUID(), ruleId: 'RULE_NO_GEOMETRY', severity: 'error',
    expressId: 0, globalId: null, ifcClass: 'IfcProject', elementName: '(model)',
    message, path: [], autoFixable: false, shapelessShare: share,
  }] : []

  return [...fileError, ...found.map(({ id, type }) => {
    let globalId = '', name = ''
    try {
      const line = api.GetLine(modelId, id, false) as { GlobalId?: { value?: string }; Name?: { value?: string } | null }
      globalId = line.GlobalId?.value ?? ''
      name = line.Name?.value ?? ''
    } catch { ctx.onUnreadable() }
    const ifcClass = ifcClassNameFromCode(type) ?? 'IfcElement'
    return {
      id: crypto.randomUUID(), ruleId: 'RULE_NO_GEOMETRY', severity: 'warning' as const,
      expressId: id, globalId, ifcClass, elementName: name || '(unnamed)',
      message,
      path: ctx.pathOf(id), autoFixable: false,
    }
  })]
}
