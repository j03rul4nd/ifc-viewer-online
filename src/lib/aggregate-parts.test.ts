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

  it('a storey or a system stands for its elements only when asked, without the rooms', async () => {
    // 1 site with terrain > 2 storey > wall 10, stair 11 (flight 12), room 13; 20 a system with 10; 30 a storey with a room only
    const src: AggregateSource = {
      ...source([1, 10, 12, 13, 31], {
        1: { IsDecomposedBy: [2] }, 11: { IsDecomposedBy: [12] },
        2: { IsDecomposedBy: [13], ContainsElements: [10, 11] } as never,
        20: { IsGroupedBy: [10] } as never, 30: { IsDecomposedBy: [31] },
      }),
      isRoom: (id) => id === 13 || id === 31,
      isContainer: (id) => id === 1 || id === 2 || id === 30,
    }
    const x = createAggregateExpander(() => src)
    const inside = async (id: number) => (await x.expand('m', [id], { contained: true })).sort((a, b) => a - b)
    expect(await inside(2)).toEqual([10, 12])
    expect(await inside(1)).toEqual([1, 10, 12])
    expect(await inside(20)).toEqual([10])
    expect(await inside(30)).toEqual([31])       // nothing else to show
    expect(await inside(13)).toEqual([13])
    // An issue about the storey: not its elements.
    expect(await x.expand('m', [20])).toEqual([20])
    expect(await x.expand('m', [1])).toEqual([1])
    expect(await x.drawn('m', [2, 10, 99])).toEqual([10])
  })
})
