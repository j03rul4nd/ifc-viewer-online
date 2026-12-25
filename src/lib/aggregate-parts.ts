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
  /** IfcSpace: a volume over the elements, left out of what a storey stands for. */
  isRoom?(id: number): boolean
  /** A site or building may have a shape (the terrain) and still stand for what is in it. */
  isContainer?(id: number): boolean
}

export interface ExpandOptions {
  /** A storey, building, site or group stands for the elements in it. */
  contained?: boolean
}

export interface AggregateExpander {
  /** Renderable IDs for `ids`: each one with geometry as is, each one without
   *  replaced by its geometric descendants (recursively). If that finds
   *  nothing, the input IDs come back unchanged. */
  expand(modelId: string, ids: readonly number[], opts?: ExpandOptions): Promise<number[]>
  /** Those of `ids` that draw something; all of them while the model cannot tell. */
  drawn(modelId: string, ids: readonly number[]): Promise<number[]>
  forget(modelId: string): void
}

const CHILD_RELATIONS = ['IsDecomposedBy', 'IsNestedBy'] as const
const CONTENT_RELATIONS = [...CHILD_RELATIONS, 'ContainsElements', 'IsGroupedBy'] as const
const MAX_DEPTH = 32

interface ModelCache {
  geometry: Promise<Set<number>>
  children: Map<number, number[]>
  contents: Map<number, number[]>
}

export function createAggregateExpander(getSource: (modelId: string) => AggregateSource | undefined): AggregateExpander {
  const caches = new Map<string, ModelCache>()

  function cacheFor(modelId: string, src: AggregateSource): ModelCache {
    let c = caches.get(modelId)
    if (!c) {
      c = {
        geometry: src.idsWithGeometry().then((ids) => new Set(ids)),
        children: new Map(),
        contents: new Map(),
      }
      caches.set(modelId, c)
    }
    return c
  }

  return {
    async expand(modelId, ids, opts) {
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
      const contained = opts?.contained === true
      const opens = (id: number): boolean => !geometry.has(id) || (contained && !!src.isContainer?.(id))
      if (!ids.some(opens)) return [...ids]
      const children = contained ? cache.contents : cache.children

      const out = new Set<number>()
      const seen = new Set<number>()
      let frontier: number[] = []
      for (const id of ids) {
        if (geometry.has(id)) out.add(id)
        if (opens(id) && !seen.has(id)) { seen.add(id); frontier.push(id) }
      }
      const rooms: number[] = []
      for (let depth = 0; frontier.length && depth < MAX_DEPTH; depth++) {
        const missing = frontier.filter((id) => !children.has(id))
        if (missing.length) {
          let rels: Map<number, { data: Record<string, number[] | undefined> }>
          try { rels = await src.relations(missing) } catch { rels = new Map() }
          for (const id of missing) {
            const data = rels.get(id)?.data
            const kids: number[] = []
            if (data) for (const key of contained ? CONTENT_RELATIONS : CHILD_RELATIONS) for (const k of data[key] ?? []) kids.push(k)
            children.set(id, kids)
          }
        }
        const next: number[] = []
        for (const id of frontier) {
          for (const kid of children.get(id) ?? []) {
            if (geometry.has(kid)) { if (contained && src.isRoom?.(kid)) rooms.push(kid); else out.add(kid) }
            if (opens(kid)) if (!seen.has(kid)) { seen.add(kid); next.push(kid) }
          }
        }
        frontier = next
      }
      // A zone, or a storey with only rooms: those are all there is to show.
      if (out.size === 0) for (const id of rooms) out.add(id)
      // Nothing renderable found (another model's id, unknown id): hand the
      // IDs back as they were, which is what the renderer got before.
      return out.size ? [...out] : [...ids]
    },
    async drawn(modelId, ids) {
      const src = getSource(modelId)
      if (!src) return []
      let geometry: Set<number>
      try { geometry = await cacheFor(modelId, src).geometry } catch { return [...ids] }
      return geometry.size ? ids.filter((id) => geometry.has(id)) : [...ids]
    },
    forget(modelId) {
      caches.delete(modelId)
    },
  }
}
