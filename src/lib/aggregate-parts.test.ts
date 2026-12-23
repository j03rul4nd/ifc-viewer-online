import { describe, it, expect, vi } from 'vitest'
import { createAggregateExpander, type AggregateSource } from './aggregate-parts'

function source(geometry: number[], tree: Record<number, { IsDecomposedBy?: number[]; IsNestedBy?: number[] }>) {
  const relations = vi.fn(async (ids: number[]) => {
    const m = new Map<number, { data: Record<string, number[]> }>()
    for (const id of ids) if (tree[id]) m.set(id, { data: tree[id] as Record<string, number[]> })
    return m
  })
  const idsWithGeometry = vi.fn(async () => geometry)
  return { relations, idsWithGeometry } satisfies AggregateSource
}

describe('createAggregateExpander', () => {
  it('returns an element with geometry as itself without reading relations', async () => {
    const src = source([1, 2], {})
    const x = createAggregateExpander(() => src)
    expect(await x.expand('m', [1])).toEqual([1])
    expect(src.relations).not.toHaveBeenCalled()
  })

  it('expands an aggregate to its parts (the Revit wall case)', async () => {
    const src = source([54212, 54267, 54319], { 54160: { IsDecomposedBy: [54212, 54267, 54319] } })
    const x = createAggregateExpander(() => src)
    expect((await x.expand('m', [54160])).sort()).toEqual([54212, 54267, 54319])
  })

  it('follows nested aggregates and IfcRelNests', async () => {
    const src = source([4, 5, 6], { 1: { IsDecomposedBy: [2, 6] }, 2: { IsDecomposedBy: [3], IsNestedBy: [5] }, 3: { IsDecomposedBy: [4] } })
    const x = createAggregateExpander(() => src)
    expect((await x.expand('m', [1])).sort()).toEqual([4, 5, 6])
  })

  it('returns unknown / other-model ids unchanged and survives cycles', async () => {
    const src = source([1], { 7: { IsDecomposedBy: [8] }, 8: { IsDecomposedBy: [7] } })
    const x = createAggregateExpander(() => src)
    expect(await x.expand('m', [999])).toEqual([999])
    expect(await x.expand('m', [7])).toEqual([7])
  })

  it('passes ids through when the geometry read fails, and retries next time', async () => {
    const src = source([2], { 1: { IsDecomposedBy: [2] } })
    src.idsWithGeometry.mockRejectedValueOnce(new Error('loading'))
    const x = createAggregateExpander(() => src)
    expect(await x.expand('m', [1])).toEqual([1])
    expect(await x.expand('m', [1])).toEqual([2])
    expect(src.idsWithGeometry).toHaveBeenCalledTimes(2)
  })

  it('does not cache an empty geometry set (model not loaded yet)', async () => {
    const src = source([], {})
    const x = createAggregateExpander(() => src)
    expect(await x.expand('m', [4])).toEqual([4])
    await x.expand('m', [4])
    expect(src.idsWithGeometry).toHaveBeenCalledTimes(2)
  })

  it('caches per model and keys by modelId', async () => {
    const a = source([2], { 1: { IsDecomposedBy: [2] } })
    const b = source([3], { 1: { IsDecomposedBy: [3] } })
    const x = createAggregateExpander((id) => (id === 'a' ? a : b))
    expect(await x.expand('a', [1])).toEqual([2])
    expect(await x.expand('a', [1])).toEqual([2])
    expect(await x.expand('b', [1])).toEqual([3])
    expect(a.idsWithGeometry).toHaveBeenCalledTimes(1)
    expect(a.relations).toHaveBeenCalledTimes(1)
    x.forget('a')
    await x.expand('a', [1])
    expect(a.idsWithGeometry).toHaveBeenCalledTimes(2)
  })

  it('passes ids through when the model is unknown', async () => {
    const x = createAggregateExpander(() => undefined)
    expect(await x.expand('z', [5])).toEqual([5])
  })
})
