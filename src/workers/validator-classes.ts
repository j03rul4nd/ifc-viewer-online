// ─── IFC class groups the validator rules share ───────────────────────────────
// Derived from the schema (web-ifc's InheritanceDef), never typed out by hand.
// Issues #697 and #1087 were the same mistake twice: a rule kept its own list of
// classes, the list was short, and valid models got a warning. A rule that must
// treat a family of classes alike takes the family from here.

import {
  InheritanceDef,
  IFCBUILDING, IFCDISTRIBUTIONELEMENT, IFCEARTHWORKSCUT, IFCELEMENT, IFCELEMENTCOMPONENT, IFCFACILITY,
  IFCFACILITYPART, IFCFOOTING, IFCFURNISHINGELEMENT, IFCGEOGRAPHICELEMENT, IFCPILE,
  IFCSIGNAL, IFCSTRUCTURALANALYSISMODEL, IFCSYSTEM, IFCZONE,
} from 'web-ifc'

/** The class and every subtype of it, over IFC2x3, IFC4 and IFC4.3. */
export function subtypesOf(root: number): Set<number> {
  const out = new Set([root])
  for (const schema of Object.values(InheritanceDef as Record<string, Record<number, number[]>>)) {
    for (const t of schema[root] ?? []) out.add(t)
  }
  return out
}

function without(set: Set<number>, ...drop: number[]): Set<number> {
  const out = new Set(set)
  for (const t of drop) out.delete(t)
  return out
}

export const ALL_ELEMENT_TYPES: ReadonlySet<number> = subtypesOf(IFCELEMENT)

/** Rebar, bolts, plates of a joint: what an element is made of, not elements to count beside it. */
export const COMPONENT_TYPES: ReadonlySet<number> = subtypesOf(IFCELEMENTCOMPONENT)

/** Pipes, ducts, cables, valves, tanks, chambers… A signal belongs to its road or railway. */
export const NETWORK_TYPES: ReadonlySet<number> = without(subtypesOf(IFCDISTRIBUTIONELEMENT), IFCSIGNAL)

/**
 * At home on the site even when the model has a road or a bridge: networks run
 * past it, and terrain, trees and site furniture are not part of it.
 */
export const SITE_LEVEL_TYPES: ReadonlySet<number> = new Set([
  ...NETWORK_TYPES, ...subtypesOf(IFCGEOGRAPHICELEMENT), ...subtypesOf(IFCFURNISHINGELEMENT),
])

/** At home in the building even when it has storeys: risers cross them, foundations sit below them. */
export const BUILDING_LEVEL_TYPES: ReadonlySet<number> = new Set([
  ...NETWORK_TYPES, ...subtypesOf(IFCFOOTING), ...subtypesOf(IFCPILE),
])

/**
 * IfcFeatureElement.NotContained (IFC 4.3): a cut lives through the ground it is
 * taken from and must not be contained in a spatial element.
 */
export const NEVER_CONTAINED_TYPES: ReadonlySet<number> = new Set([IFCEARTHWORKSCUT])

/** IFC 4.3 facilities other than IfcBuilding, which is one too but has rules of its own. */
export const FACILITY_TYPES: readonly number[] = [...without(subtypesOf(IFCFACILITY), IFCBUILDING)]
export const FACILITY_PART_TYPES: readonly number[] = [...subtypesOf(IFCFACILITYPART)]
/** What a facility or a facility part may be a part of. */
export const FACILITY_OR_PART_TYPES: readonly number[] = [...FACILITY_TYPES, ...FACILITY_PART_TYPES, IFCBUILDING]

/** IfcSystem and its subtypes, less the two that do not group a network. */
export const SYSTEM_GROUP_TYPES: ReadonlySet<number> = without(subtypesOf(IFCSYSTEM), IFCZONE, IFCSTRUCTURALANALYSISMODEL)
