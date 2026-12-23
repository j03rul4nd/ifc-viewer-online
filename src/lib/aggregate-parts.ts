// Turns element IDs into the IDs that actually draw something.
//
// Some elements own no geometry: theirs lives in aggregated children
// (IfcRelAggregates — a Revit IfcWall split into IfcBuildingElementPart, an
// IfcElementAssembly, a stair made of flights) or nested ones (IfcRelNests).
// Highlighting, framing or isolating such an element by its own ID does
// nothing, so every path that hands IDs to the renderer runs them through
// `expand()` first. The element itself stays the selection; only the IDs that
// reach the renderer change.
//
// Cost: per model, the set of IDs with geometry is read once and the children
// of an element are fetched only the first time it is expanded, then cached.
// Nothing scans the whole model per click. `forget(modelId)` frees it all.

export interface AggregateSource {
  /** Every local ID that has geometry of its own. Read once per model. */
  idsWithGeometry(): Promise<Iterable<number>>
  /** Relations of these items, as fragments' `getRelations` returns them. */
  relations(ids: number[]): Promise<Map<number, { data: Record<string, number[] | undefined> }>>
}

export interface AggregateExpander {
  /** Renderable IDs for `ids`: each one with geometry as is, each one without
   *  replaced by its geometric descendants (recursively). If that finds
   *  nothing, the input IDs come back unchanged. */
  expand(modelId: string, ids: readonly number[]): Promise<number[]>
  forget(modelId: string): void
}

const CHILD_RELATIONS = ['IsDecomposedBy', 'IsNestedBy'] as const
const MAX_DEPTH = 32

interface ModelCache {
  geometry: Promise<Set<number>>
  children: Map<number, number[]>
}

export function createAggregateExpander(getSource: (modelId: string) => AggregateSource | undefined): AggregateExpander {
  const caches = new Map<string, ModelCache>()

  function cacheFor(modelId: string, src: AggregateSource): ModelCache {
    let c = caches.get(modelId)
    if (!c) {
      c = {
        geometry: src.idsWithGeometry().then((ids) => new Set(ids)),
        children: new Map(),
      }
      caches.set(modelId, c)
    }
    return c
  }

  return {
    async expand(modelId, ids) {
      if (ids.length === 0) return []
      const src = getSource(modelId)
      if (!src) return [...ids]
      const cache = cacheFor(modelId, src)
      let geometry: Set<number>
      try { geometry = await cache.geometry } catch { geometry = new Set() }
      // A failed read, or a model still loading, must not stick for the session.
      if (geometry.size === 0) {
        if (caches.get(modelId) === cache) caches.delete(modelId)
        return [...ids]
      }
      // Fast path: everything draws itself — exactly the old behaviour.
      if (ids.every((id) => geometry.has(id))) return [...ids]

      const out = new Set<number>()
      const seen = new Set<number>()
      let frontier: number[] = []
      for (const id of ids) {
        if (geometry.has(id)) out.add(id)
        else if (!seen.has(id)) { seen.add(id); frontier.push(id) }
      }
      for (let depth = 0; frontier.length && depth < MAX_DEPTH; depth++) {
        const missing = frontier.filter((id) => !cache.children.has(id))
        if (missing.length) {
          let rels: Map<number, { data: Record<string, number[] | undefined> }>
          try { rels = await src.relations(missing) } catch { rels = new Map() }
          for (const id of missing) {
            const data = rels.get(id)?.data
            const kids: number[] = []
            if (data) for (const key of CHILD_RELATIONS) for (const k of data[key] ?? []) kids.push(k)
            cache.children.set(id, kids)
          }
        }
        const next: number[] = []
        for (const id of frontier) {
          for (const kid of cache.children.get(id) ?? []) {
            if (geometry.has(kid)) out.add(kid)
            else if (!seen.has(kid)) { seen.add(kid); next.push(kid) }
          }
        }
        frontier = next
      }
      // Nothing renderable found (another model's id, unknown id): hand the
      // IDs back as they were, which is what the renderer got before.
      return out.size ? [...out] : [...ids]
    },
    forget(modelId) {
      caches.delete(modelId)
    },
  }
}
