// ─── Spatial tree from fragments ──────────────────────────────────────────────
// A converted model (`/?frag=`) arrives without its IFC, so the validator
// worker has nothing to parse. Fragments keep the spatial structure, the names
// and the GlobalIds: this reads them into the same SpatialNode[] + parts map
// the worker answers with, so the tree, the selection path, storey tools and
// isolation work as for any other model.

import type { SpatialElement, SpatialNode } from '../../types'
import type { SpatialItemLike } from '../site/storey-index'
import { ifcClassNameFromUpper } from '../ifc-class-names'

export interface TreeFragmentsLike {
  getSpatialStructure(): Promise<unknown>
  getItemsData(ids: number[], config: unknown): Promise<unknown[]>
}

export interface FragmentsTree {
  tree: SpatialNode[]
  /** Element → its own parts (IfcRelAggregates below an element). */
  decomp: [number, number[]][]
}

/** The worker's SPATIAL_TYPES: nodes of the tree. Everything else is an element. */
const SPATIAL = new Set([
  'IFCPROJECT', 'IFCSITE', 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCSPACE',
  'IFCFACILITY', 'IFCFACILITYPART', 'IFCROAD', 'IFCROADPART', 'IFCBRIDGE', 'IFCBRIDGEPART',
  'IFCRAILWAY', 'IFCRAILWAYPART', 'IFCMARINEFACILITY', 'IFCMARINEPART',
])
const BATCH = 2000

interface Item { id: number; cls: string; children: Item[] }

/** Drop the category GROUP nodes (no id): their children take the group's category. */
function itemsOf(node: SpatialItemLike, group: string | null): Item[] {
  const cls = (node.category ?? group ?? '').toUpperCase()
  const children = node.children ?? []
  if (node.localId === null || node.localId === undefined) return children.flatMap((c) => itemsOf(c, cls))
  return [{ id: node.localId, cls, children: children.flatMap((c) => itemsOf(c, null)) }]
}

function text(row: unknown, key: string): string {
  const v = (row as Record<string, { value?: unknown } | undefined> | null | undefined)?.[key]?.value
  return typeof v === 'string' || typeof v === 'number' ? String(v) : ''
}

export async function treeFromFragments(model: TreeFragmentsLike): Promise<FragmentsTree> {
  const root = await model.getSpatialStructure() as SpatialItemLike | null
  const roots = root ? itemsOf(root, null) : []

  const ids: number[] = []
  const collect = (i: Item): void => { ids.push(i.id); i.children.forEach(collect) }
  roots.forEach(collect)
  const rows = new Map<number, unknown>()
  for (let i = 0; i < ids.length; i += BATCH) {
    const chunk = ids.slice(i, i + BATCH)
    const data = await model.getItemsData(chunk, { attributesDefault: false, attributes: ['Name', 'LongName', 'Description'] })
    chunk.forEach((id, k) => rows.set(id, data[k]))
  }

  const decomp: [number, number[]][] = []
  // The worker files a *StandardCase under its base class; so does this.
  const className = (cls: string): string => {
    const base = cls.replace(/^(IFC(?:WALL|SLAB|BEAM|COLUMN))STANDARDCASE$/, '$1')
    return ifcClassNameFromUpper(base) ?? (cls || 'IfcElement')
  }
  const element = (i: Item): SpatialElement => ({
    expressId: i.id,
    globalId: text(rows.get(i.id), '_guid'),
    ifcClass: className(i.cls),
    name: text(rows.get(i.id), 'Name') || `#${i.id}`,
  })
  const partsOf = (i: Item): SpatialElement[] => {
    if (i.children.length === 0) return []
    decomp.push([i.id, i.children.map((c) => c.id)])
    return i.children.flatMap((c) => [element(c), ...partsOf(c)])
  }
  const node = (i: Item): SpatialNode => {
    const row = rows.get(i.id)
    return {
      expressId: i.id,
      globalId: text(row, '_guid'),
      ifcClass: className(i.cls),
      name: text(row, 'Name') || '(unnamed)',
      longName: text(row, 'LongName') || undefined,
      description: text(row, 'Description') || undefined,
      children: i.children.filter((c) => SPATIAL.has(c.cls)).map(node),
      containedElements: i.children.filter((c) => !SPATIAL.has(c.cls)).map((c) => {
        const parts = partsOf(c)
        return parts.length ? { ...element(c), parts } : element(c)
      }),
    }
  }
  return { tree: roots.map(node), decomp }
}
