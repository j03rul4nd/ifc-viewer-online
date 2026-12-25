// ─── What a takeoff measures ──────────────────────────────────────────────────
// A selection holds rows: elements, but also storeys and buildings, which carry
// no quantities of their own. Here a container becomes the elements inside it,
// each counted once.
//
// ASSEMBLIES. A stair and its flight, a curtain wall and its panels, often both
// carry the same volume or area. The assembly counts as ONE element with its own
// quantities, as the tree lists it; only when it has none are its parts read in
// its place (see readTakeoff). A part picked together with its assembly is dropped.
//
// ROOMS are not elements inside a storey: their floor area and air volume would
// be added to walls and slabs. A room picked by itself is measured.

import type { SpatialNode } from '../../types'
import type { IFCItemData } from '../ifc-item-data'
import { invertDecomposition, type ModelTreeSource } from '../spatial-tree'
import type { TakeoffElement } from './takeoff'

export type DecompMap = Map<number, number[]>

export interface TakeoffScope {
  byModel: Map<string, number[]>
  /** Elements to measure: what the button says. */
  count: number
}

// Trees are replaced, never edited, so the index of one lives as long as it does.
const nodeIndex = new WeakMap<SpatialNode[], Map<number, SpatialNode>>()

function spatialNodes(tree: SpatialNode[]): Map<number, SpatialNode> {
  let index = nodeIndex.get(tree)
  if (!index) {
    index = new Map()
    const stack = [...tree]
    for (let n = stack.pop(); n; n = stack.pop()) {
      index.set(n.expressId, n)
      for (const c of n.children) stack.push(c)
    }
    nodeIndex.set(tree, index)
  }
  return index
}

const isRoom = (n: SpatialNode): boolean => /^IfcSpace$/i.test(n.ifcClass)

export function takeoffScope(
  selection: readonly { modelId?: string | null; expressId: number }[],
  trees: readonly ModelTreeSource[],
  decompMaps: Readonly<Record<string, DecompMap | undefined>>,
): TakeoffScope {
  const treeOf = new Map(trees.map((t) => [t.modelId, t.tree]))
  const wanted = new Map<string, Set<number>>()
  const seenNodes = new Set<SpatialNode>()

  for (const ref of selection) {
    // Without a model the number is only unambiguous when one file is loaded.
    const modelId = ref.modelId ?? (trees.length === 1 ? trees[0].modelId : null)
    if (!modelId) continue
    let ids = wanted.get(modelId)
    if (!ids) wanted.set(modelId, ids = new Set())
    const tree = treeOf.get(modelId)
    const node = tree && spatialNodes(tree).get(ref.expressId)
    if (!node || isRoom(node)) { ids.add(ref.expressId); continue }
    const stack = [node]
    for (let n = stack.pop(); n; n = stack.pop()) {
      if (seenNodes.has(n)) continue
      seenNodes.add(n)
      for (const e of n.containedElements) ids.add(e.expressId)
      for (const c of n.children) stack.push(c)
    }
  }

  const byModel = new Map<string, number[]>()
  let count = 0
  for (const [modelId, ids] of wanted) {
    const decomp = decompMaps[modelId]
    const hostOf = decomp && ids.size > 1 ? invertDecomposition(decomp) : null
    const insideAnother = (id: number): boolean => {
      const seen = new Set([id])
      for (let host = hostOf?.get(id); host !== undefined && !seen.has(host); host = hostOf?.get(host)) {
        if (ids.has(host)) return true
        seen.add(host)
      }
      return false
    }
    const list = hostOf ? [...ids].filter((id) => !insideAnother(id)) : [...ids]
    if (list.length === 0) continue
    byModel.set(modelId, list)
    count += list.length
  }
  return { byModel, count }
}

export type ItemRow = { expressId: number; data: Pick<IFCItemData, 'ifcClass' | 'typeName' | 'storey' | 'quantitySets'> | null }

export interface ReadOptions {
  model: string
  partsOf?: DecompMap
  /** Elements per read: small enough that the page keeps answering between two. */
  batch?: number
  cancelled(): boolean
  onRead?(elements: number): void
}

const hasQuantities = (e: TakeoffElement): boolean => e.quantitySets.some((s) => s.quantities.length > 0)

/** The elements' takeoff data, or null when cancelled half way. */
export async function readTakeoff(
  ids: readonly number[],
  read: (ids: number[]) => Promise<ItemRow[]>,
  opts: ReadOptions,
): Promise<TakeoffElement[] | null> {
  const seen = new Set(ids)
  const batch = opts.batch ?? 250

  // `top`: which of the ids asked for a row belongs to, once parts replace it.
  const level = async (wanted: readonly number[], report: boolean): Promise<Array<{ top: number; el: TakeoffElement }> | null> => {
    const out: Array<{ top: number; el: TakeoffElement }> = []
    for (let i = 0; i < wanted.length; i += batch) {
      const slice = wanted.slice(i, i + batch)
      const rows = await read(slice)
      if (opts.cancelled()) return null
      const bare = new Map<number, TakeoffElement>()
      const wholeOf = new Map<number, number>()
      for (const { expressId, data } of rows) {
        if (!data) continue
        const el: TakeoffElement = {
          ifcClass: data.ifcClass, typeName: data.typeName, storey: data.storey, model: opts.model, quantitySets: data.quantitySets,
        }
        const parts = hasQuantities(el) ? [] : (opts.partsOf?.get(expressId) ?? []).filter((p) => !seen.has(p))
        if (parts.length === 0) { out.push({ top: expressId, el }); continue }
        bare.set(expressId, el)
        for (const p of parts) { seen.add(p); wholeOf.set(p, expressId) }
      }
      if (bare.size > 0) {
        const parts = await level([...wholeOf.keys()], false)
        if (!parts) return null
        const measured = new Set(parts.filter((p) => hasQuantities(p.el)).map((p) => wholeOf.get(p.top)!))
        for (const [id, el] of bare) if (!measured.has(id)) out.push({ top: id, el })
        for (const p of parts) {
          const whole = wholeOf.get(p.top)!
          // A part is not contained in the storey itself; its assembly is.
          if (measured.has(whole)) out.push({ top: whole, el: { ...p.el, storey: p.el.storey ?? bare.get(whole)!.storey } })
        }
      }
      if (report) opts.onRead?.(slice.length)
      await new Promise((done) => setTimeout(done, 0))
      if (opts.cancelled()) return null
    }
    return out
  }

  const rows = await level(ids, true)
  return rows && rows.map((r) => r.el)
}
