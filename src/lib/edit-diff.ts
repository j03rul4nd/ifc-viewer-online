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
