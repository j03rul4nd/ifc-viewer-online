// ─── ifc-property-assignments ─────────────────────────────────────────────────
// IfcRelDefinesByProperties, read once and in full.
//
// Since IFC4 the relation may carry several property sets at once, and files spell
// that in two ways, which web-ifc's GetLine hands over differently:
//   IFCPROPERTYSETDEFINITIONSET((#1,#2))   `value` is a list of ids
//   (#1,#2)                                `value` is missing: only the raw line has them
// A reader that takes `value` for one id loses all of those sets and reports data
// that is in the file as missing. So nobody reads the attribute by hand: this
// file does.
import { IFCRELDEFINESBYPROPERTIES, IFCRELOVERRIDESPROPERTIES, type IfcAPI } from 'web-ifc'

/** Express ids in RelatingPropertyDefinition, typed or raw: none, one or several. */
export function definitionIdsOf(attribute: unknown): number[] {
  const v = attribute && typeof attribute === 'object' && 'value' in attribute ? (attribute as { value: unknown }).value : attribute
  if (Array.isArray(v)) return v.flatMap(definitionIdsOf)
  return typeof v === 'number' ? [v] : []
}

/** The sets a relation gives, whichever way they are written. `rel` is its GetLine. */
export function definitionsOf(api: IfcAPI, modelId: number, relId: number, rel: { RelatingPropertyDefinition?: unknown }): number[] {
  const attribute = rel.RelatingPropertyDefinition as { value?: unknown } | null | undefined
  return definitionIdsOf(attribute && attribute.value === undefined ? api.GetRawLineData(modelId, relId)?.arguments?.[5] : attribute)
}

export interface PropertyAssignment {
  /** The IfcPropertySet, IfcElementQuantity or predefined set. */
  definition: number
  /** What it is given to. */
  objects: number[]
}

/** Every (definition, objects) pair of the model. `onUnreadable` hears of each relation that cannot be read. */
export function* propertyAssignments(api: IfcAPI, modelId: number, onUnreadable?: () => void): Generator<PropertyAssignment> {
  // IfcRelOverridesProperties: the IFC2x3 subtype, which web-ifc lists apart.
  for (const relType of [IFCRELDEFINESBYPROPERTIES, IFCRELOVERRIDESPROPERTIES]) {
    const ids = api.GetLineIDsWithType(modelId, relType)
    for (let i = 0; i < ids.size(); i++) {
      let definitions: number[], objects: number[]
      try {
        const rel = api.GetLine(modelId, ids.get(i), false) as { RelatingPropertyDefinition?: unknown; RelatedObjects?: ({ value?: unknown } | null)[] | null }
        definitions = definitionsOf(api, modelId, ids.get(i), rel)
        objects = (rel.RelatedObjects ?? []).map((r) => r?.value).filter((id): id is number => typeof id === 'number')
      } catch { onUnreadable?.(); continue }
      for (const definition of definitions) yield { definition, objects }
    }
  }
}
