// ─── model-courts ─────────────────────────────────────────────────────────────
// A building's file may bring its grounds: a garden with its pool, courts and playground.
//
// To the map a hard court or a playground floor is a paved area, of the kind of streets,
// and a building never takes a street. So the mapped court was drawn through the model's
// own, with two sets of lines. A court is not a way: it goes from nowhere to nowhere, and
// one that lies inside the model's own ground is the court the model has drawn there.
//
// Only what lies INSIDE goes (the suppressor's share of corners). A court that holds the
// model or overlaps it stays: a kiosk on a playground is not the playground.
//
// PURE.

import type { FacilityKind } from './context-suppression'
import type { OsmFeature } from './osm-features'

/** Kinds that stand on a plot and may bring its grounds. One flat has none, and a road or a line of track no courts. */
export const HAS_GROUNDS: ReadonlySet<FacilityKind> = new Set(['building', 'unknown', 'mall', 'car-park', 'station', 'underground', 'ski-station'])

export const isCourt = (f: Pick<OsmFeature, 'kind' | 'style'>): boolean => f.kind === 'road' && f.style?.court === true
