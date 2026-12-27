// The late Catastro pass (T-355c).
//
// On a first visit the Catastro WFS rarely answers inside the worker's grace
// window, so the scene goes out without it. When it does answer, the worker
// re-runs the fusion against the same OSM/Overture data and sends only the
// buildings that changed: `diffBuildingFeatures` computes that patch, and
// `applyBuildingPatch` lays it over the features the host already holds.
// Both are pure, so the worker and the host agree by construction.

import type { OsmFeature, FeatureKind } from './osm-features'
import type { ProvenanceSource } from './provenance'
import type { CatastroStatus } from './catastro-source'

/** The worker's second reply: the buildings the late Catastro pass changed. */
export interface CatastroUpdate {
  type: 'catastro-update'
  id: string
  /** Buildings that are new or whose tags, height or provenance changed. */
  upsert: OsmFeature[]
  /** Building ids that no longer exist (e.g. an Overture footprint fused away). */
  removed: string[]
  /** The full provenance table: the first reply's, with Catastro appended. */
  sources: ProvenanceSource[]
  counts: Record<FeatureKind, number>
  overture: number
  catastro: { added: number; fused: number }
  /** Barcelona inventory trees that arrived in this late pass (T-359c). */
  bcnTrees?: { added: number; deduped: number }
  /** How Catastro ended (T-361), so a silent miss is named in the panel. */
  catastroStatus?: CatastroStatus
  /** Another update of the same request follows: the cadastre is still answering. */
  more?: boolean
}

/** Two updates that arrived one after the other, as one: the later word on a building counts. */
export function joinUpdates(first: CatastroUpdate | null, next: CatastroUpdate): CatastroUpdate {
  if (!first) return next
  const again = new Set(next.upsert.map((f) => f.id)), gone = new Set(next.removed)
  return {
    ...next,
    upsert: [...first.upsert.filter((f) => !again.has(f.id) && !gone.has(f.id)), ...next.upsert],
    removed: [...first.removed.filter((id) => !again.has(id) && !gone.has(id)), ...next.removed],
    bcnTrees: next.bcnTrees ?? first.bcnTrees,
  }
}

/**
 * Kinds a late pass may change: Catastro's buildings and, since T-359c, the
 * Barcelona inventory trees (and the OSM trees they replace as duplicates).
 */
export const LATE_KINDS: ReadonlySet<FeatureKind> = new Set<FeatureKind>(['building', 'tree'])
/** With the plots come gardens, pools, walls and hedges too. */
export const PLOT_KINDS: ReadonlySet<FeatureKind> = new Set<FeatureKind>(['building', 'tree', 'green', 'water', 'barrier', 'road', 'furniture'])

/** What changed among the buildings between two parses of the same area. */
export function diffBuildingFeatures(
  before: readonly OsmFeature[],
  after: readonly OsmFeature[],
  kinds: ReadonlySet<FeatureKind> = LATE_KINDS,
): { upsert: OsmFeature[]; removed: string[] } {
  const old = new Map<string, string>()
  for (const f of before) if (kinds.has(f.kind)) old.set(f.id, JSON.stringify(f))
  const upsert: OsmFeature[] = []
  const seen = new Set<string>()
  for (const f of after) {
    if (!kinds.has(f.kind) || seen.has(f.id)) continue
    seen.add(f.id)
    if (old.get(f.id) !== JSON.stringify(f)) upsert.push(f)
  }
  const removed = [...old.keys()].filter((id) => !seen.has(id))
  return { upsert, removed }
}

/**
 * The host's features with the patch applied: changed buildings replaced in
 * place, removed ones dropped, new ones appended. Idempotent — applying the
 * same patch twice yields the same list, never a duplicate.
 */
export function applyBuildingPatch(
  features: readonly OsmFeature[],
  patch: { upsert: readonly OsmFeature[]; removed: readonly string[] },
  kinds: ReadonlySet<FeatureKind> = LATE_KINDS,
): OsmFeature[] {
  const byId = new Map(patch.upsert.map((f) => [f.id, f]))
  const gone = new Set(patch.removed)
  const placed = new Set<string>()
  const out: OsmFeature[] = []
  for (const f of features) {
    if (kinds.has(f.kind)) {
      if (gone.has(f.id) || placed.has(f.id)) continue
      const next = byId.get(f.id)
      if (next) { out.push(next); placed.add(f.id); continue }
    }
    out.push(f)
  }
  for (const f of patch.upsert) if (!placed.has(f.id)) { out.push(f); placed.add(f.id) }
  return out
}

/**
 * Whether a late update still describes what the host is showing: the same
 * request, the same area, and a scene that is still mounted. Anything else
 * (the user moved, the map closed, buildings were toggled) drops it.
 */
export function lateUpdateApplies(
  update: { id: string },
  host: { requestId: string | null; requestKey: string; currentKey: string | null; mounted: boolean },
): boolean {
  return host.mounted && host.requestId === update.id && host.currentKey === host.requestKey
}
