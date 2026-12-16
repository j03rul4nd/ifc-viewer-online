// ─── Real storey of every item ────────────────────────────────────────────────
// parseItemData's `storey` is the immediate spatial container, which for
// furniture or anything placed in a room is the IfcSpace ("A102"), not the
// floor. Walking the spatial structure (project → site → building → storey →
// space → elements) gives each item the IfcBuildingStorey above it.

export interface SpatialItemLike { category?: string | null; localId?: number | null; children?: SpatialItemLike[] }

export interface StoreyIndexFragmentsLike {
  getSpatialStructure?: () => Promise<unknown>
  getItemsData(ids: number[], config: unknown): Promise<unknown[]>
}

/**
 * expressId → expressId of the storey above it. Fragments returns category
 * GROUP nodes (no id) whose children inherit the category; handled as in
 * viewer.walkSpatial. Iterative, so deep trees cannot blow the stack.
 */
export function storeyIdsOf(root: SpatialItemLike | null | undefined): Map<number, number> {
  const out = new Map<number, number>()
  if (!root) return out
  const stack: Array<{ node: SpatialItemLike; group: string | null; storey: number | undefined }> = [{ node: root, group: null, storey: undefined }]
  while (stack.length) {
    const { node, group, storey } = stack.pop()!
    const id = node.localId
    if (id === null || id === undefined) {
      for (const c of node.children ?? []) stack.push({ node: c, group: node.category ?? group, storey })
      continue
    }
    const cls = (node.category ?? group ?? '').toUpperCase()
    if (storey !== undefined) out.set(id, storey)
    const inner = cls === 'IFCBUILDINGSTOREY' ? id : storey
    for (const c of node.children ?? []) stack.push({ node: c, group: null, storey: inner })
  }
  return out
}

function nameOf(d: unknown): string {
  const r = d as Record<string, { value?: unknown } | undefined> | undefined
  const pick = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
  return pick(r?.Name?.value) || pick(r?.LongName?.value)
}

/** expressId → storey name for one model; empty map when the model cannot tell. */
export async function readStoreyNames(fragments: StoreyIndexFragmentsLike): Promise<Map<number, string>> {
  const out = new Map<number, string>()
  if (typeof fragments.getSpatialStructure !== 'function') return out
  try {
    const ids = storeyIdsOf(await fragments.getSpatialStructure() as SpatialItemLike)
    const storeys = [...new Set(ids.values())]
    if (!storeys.length) return out
    const data = await fragments.getItemsData(storeys, { attributesDefault: false, attributes: ['Name', 'LongName'] })
    const names = new Map(storeys.map((s, i) => [s, nameOf(data[i]) || `#${s}`]))
    for (const [id, s] of ids) out.set(id, names.get(s) as string)
  } catch { /* fall back to the immediate container */ }
  return out
}
