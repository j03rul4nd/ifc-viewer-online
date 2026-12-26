import type { EditDiff } from '../types'

/**
 * The element (or line) a diff is about: its expressId, or for the F4 diffs
 * that carry none, the placement / site / unit assignment they rewrite.
 * Kept out of types/index.ts so a worker can import it without the rule tables.
 */
export function diffTargetId(d: EditDiff): number {
  switch (d.type) {
    case 'SET_PLACEMENT_LOCATION': return d.axisPlacementId
    case 'SET_MAP_CONVERSION':     return d.siteId
    case 'SET_LENGTH_UNIT':        return d.unitAssignmentId
    default:                       return d.expressId
  }
}

/** Key of a property edited on one element: the same property line can sit in two of its sets. */
export const propertyEditKey = (psetName: string, propExpressId: number): string => `${psetName}|${propExpressId}`

/** What `edits` holds for a property: the element's own edit, else the fix of the property itself (keyed by its id alone). */
export function propertyEdit(edits: ReadonlyMap<string, string>, psetName: string, propExpressId: number): string | undefined {
  return edits.get(propertyEditKey(psetName, propExpressId)) ?? edits.get(String(propExpressId))
}
