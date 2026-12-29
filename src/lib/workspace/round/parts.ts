// What changed, and how it is divided: what is built, and what is only data. The
// page of a version and its minutes count with this, so they say the same.

import type { ChangeKind } from '../../compare/revision-types'
import type { Round, RoundChange } from './types'

export const KINDS: ReadonlyArray<Exclude<ChangeKind, 'unchanged'>> = ['added', 'removed', 'moved', 'reshaped', 'type_changed', 'properties_changed', 'relations_changed']
export const kindCounts = (r: Pick<Round, 'model'>): Array<{ kind: Exclude<ChangeKind, 'unchanged'>; n: number }> => KINDS.flatMap((kind) => { const n = r.model.byKind[kind] ?? 0; return n ? [{ kind, n }] : [] })
export const changesIn = (r: Pick<Round, 'model'>): number => kindCounts(r).reduce((n, k) => n + k.n, 0)
/** What is not a piece that somebody builds: the frame of the model, its holes, that are seen in the wall they cut, and the points where a duct joins another. */
const NOT_PIECE = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|SPATIALZONE|FACILITY|FACILITYPART.*|BRIDGE|BRIDGEPART|ROAD|ROADPART|RAILWAY|RAILWAYPART|MARINEFACILITY|MARINEPART|ZONE|OPENINGELEMENT|OPENINGSTANDARDCASE|(DISTRIBUTION)?PORT|ANNOTATION|GRID|VIRTUALELEMENT|POSITIONINGELEMENT|REFERENT|ALIGNMENT.*|PRODUCT|PROXY)$/i
export const isPiece = (ifcClass: string): boolean => !NOT_PIECE.test(ifcClass)
const BUILT: ReadonlySet<ChangeKind> = new Set(['added', 'removed', 'moved', 'reshaped'])
/** It came, went, moved or has another shape: one with another type can have moved too. */
export const isBuilt = (c: RoundChange): boolean => BUILT.has(c.kind) || c.kinds.some((k) => BUILT.has(k))
/** How many of them. Null: not all of them are listed, and it is not known. */
export const builtIn = (r: Pick<Round, 'model'>): number | null => (r.model.changes.length < changesIn(r) ? null : r.model.changes.filter(isBuilt).length)
/** What is built and what is only data, when there is some of each: the first goes first, and the other is said with its number. Null: they are not told apart. */
export function partsOf(r: Pick<Round, 'model'>): { built: number; data: number } | null {
  const built = builtIn(r), data = changesIn(r) - (built ?? 0)
  return built && data > 0 ? { built, data } : null
}
/** The same division, kind by kind. `data` is empty when they are not told apart. */
export function partCounts(r: Pick<Round, 'model'>): { first: ReturnType<typeof kindCounts>; data: ReturnType<typeof kindCounts> } {
  if (!partsOf(r)) return { first: kindCounts(r), data: [] }
  const of = (built: boolean) => KINDS.flatMap((kind) => { const n = r.model.changes.filter((c) => c.kind === kind && isBuilt(c) === built).length; return n ? [{ kind, n }] : [] })
  return { first: of(true), data: of(false) }
}
