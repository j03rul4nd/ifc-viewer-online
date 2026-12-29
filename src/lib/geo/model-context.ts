// ─── model-context ────────────────────────────────────────────────────────────
// What of the map gives way to a model, level by level, and the list of it.
//
// model-ground measures how a model meets the street; this turns that into the
// outlines the suppressor compares with, and keeps every decision with its
// reason, so the user can read what went and ask for any of it back.
//
// PURE: outlines and features in, features and a list out.

import type * as THREE from 'three'
import type { FacilityKind, ModelFootprint, Suppressed, SuppressionReason } from './context-suppression'
import { DEFAULT_MARGIN_M, MOUTH_REACH_M } from './context-suppression'
import { HAS_GROUNDS } from './model-courts'
import type { FeatureKind, OsmFeature } from './osm-features'
import type { ModelGround } from './model-ground'

/** Kinds whose file is the piece of network itself: their whole plan speaks, as it always has. */
const ALIGNMENT: ReadonlySet<FacilityKind> = new Set(['bridge', 'road', 'railway'])
/** Kinds that are the tunnel, the platform or the hall OSM may also have down there. */
const UNDERGROUND: ReadonlySet<FacilityKind> = new Set(['tunnel', 'railway', 'station', 'metro-entrance', 'underground'])

export function modelFootprintsFor(
  g: ModelGround, kind: FacilityKind, modelId: string,
  toNormalized: (p: { x: number; y: number }) => THREE.Vector2, mToN: number,
): ModelFootprint[] {
  // Up in its building: the street under it is not its street.
  if (kind === 'flat') return []
  const out: ModelFootprint[] = [], base = { kind, modelId, riseM: Math.max(0, g.topM) }
  const rings = (list: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>, more: Partial<ModelFootprint> & { marginN: number }): void => {
    for (const r of list) if (r.length >= 3) out.push({ ...base, ...more, polygon: r.map(toNormalized) })
  }
  const skirt = DEFAULT_MARGIN_M * mToN
  if (ALIGNMENT.has(kind)) rings([...g.above, ...g.rings.map((r) => r.outer)], { marginN: skirt })
  // A tunnel's own cutting and mouth, in the open: the mapped road ends there too (model-way-ends).
  else if (kind === 'tunnel') rings([...g.above, ...g.rings.map((r) => r.outer)], { kind: 'road', level: 'street', marginN: 0.5 * mToN })
  else {
    // A parapet is no building: from about a storey up a model can be one.
    if (g.topM > 2) rings(g.above, { level: 'above', marginN: skirt })
    rings([...g.above, ...g.rings.map((r) => r.outer)], { level: 'street', marginN: 0.5 * mToN })
    if (HAS_GROUNDS.has(kind)) rings(g.own ?? [], { level: 'street', marginN: 0.5 * mToN, courtsOnly: true })
  }
  // No house stands on a carriageway: a mapped building there is the toll's or the station's own roof.
  if (kind === 'road' || kind === 'tunnel') rings(g.rings.map((r) => r.outer), { kind: 'building', level: 'above', marginN: 0, riseM: undefined })
  if (UNDERGROUND.has(kind)) rings(g.below, { kind: 'tunnel', level: 'below', marginN: skirt, noRoads: kind !== 'tunnel' })
  if (g.mouths.length > 0) out.push({ ...base, polygon: [], marginN: 0, mouths: g.mouths.map(toNormalized), mouthReachN: MOUTH_REACH_M * mToN })
  return out
}

/** One mapped thing a model stands in for. */
export interface HiddenByModel {
  id: string
  kind: FeatureKind
  why: SuppressionReason
  modelId?: string
  name?: string
  label?: string
  /** Asked back by the user: drawn, and still listed so it can go again. */
  kept?: boolean
}

export function hiddenByModels(
  all: ReadonlyArray<OsmFeature>, why: (f: OsmFeature) => Suppressed | null, keep: ReadonlySet<string>,
): { kept: OsmFeature[]; hidden: HiddenByModel[] } {
  const kept: OsmFeature[] = [], hidden: HiddenByModel[] = []
  for (const f of all) {
    const s = why(f)
    if (!s) { kept.push(f); continue }
    const kept_ = keep.has(f.id)
    if (kept_) kept.push(f)
    hidden.push({ id: f.id, kind: f.kind, why: s.why, modelId: s.modelId, name: f.name, label: f.label, ...(kept_ ? { kept: true } : {}) })
  }
  return { kept, hidden }
}
