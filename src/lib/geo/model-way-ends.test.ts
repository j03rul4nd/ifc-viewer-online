import { describe, expect, it } from 'vitest'
import { endWaysAtModels, LAP_M, type ModelReach, type P2 } from './model-way-ends'
import type { OsmFeature } from './osm-features'

const project = (p: { lat: number; lon: number }): P2 => ({ x: p.lon, y: p.lat })
const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const way = (id: string, pts: Array<[number, number]>, o: Record<string, unknown> = {}): OsmFeature => ({ id, kind: 'road', ring: pts.map(([x, y]) => ({ lon: x, lat: y })), style: {}, ...o }) as unknown as OsmFeature
const model = (o: Partial<ModelReach>): ModelReach => ({ floor: [], above: [], below: [], ...o })
const ends = (fs: OsmFeature[]): Array<[string, number, number]> => fs.map((f) => [f.id, Math.round(f.ring![0].lon * 10) / 10, Math.round(f.ring![f.ring!.length - 1].lon * 10) / 10])
const tunnel = { vertical: { structure: 'tunnel', layer: -1 } }

describe('a mapped way that runs into a model of a road', () => {
  const plaza = model({ floor: [rect(0, -10, 100, 10)] })
  it('is cut at both ends of it, a hand inside, and what is outside stays', () => {
    const out = endWaysAtModels([way('w1', [[-200, 0], [50, 0], [300, 0]])], [plaza], project, 1)
    expect(ends(out)).toEqual([['w1', -200, LAP_M], ['w1~1', 100 - LAP_M, 300]])
  })
  it('keeps its own points and its other half when it only starts there', () => {
    const out = endWaysAtModels([way('w1', [[50, 0], [150, 0], [150, 80]])], [plaza], project, 1)
    expect(out).toHaveLength(1); expect(out[0].ring).toHaveLength(3); expect(out[0].id).toBe('w1')
  })
  it('is left whole when it is all inside (the suppressor says why it goes), beside, or asked back', () => {
    const all = [way('w1', [[10, 0], [90, 0]]), way('w2', [[-50, 40], [150, 40]]), way('w3', [[-50, 0], [150, 0]])]
    expect(endWaysAtModels(all, [plaza], project, 1, new Set(['w3']))).toEqual(all)
  })
  it('works in the units of the map', () => {
    const k = 1e-7, out = endWaysAtModels([way('w1', [[-200 * k, 0], [300 * k, 0]])], [model({ floor: [rect(0, -10 * k, 100 * k, 10 * k)] })], project, k)
    expect(out).toHaveLength(2); expect(out[0].ring![1].lon / k).toBeCloseTo(LAP_M, 3)
  })
  it('goes on under a modelled viaduct, whose own deck is the one that ends', () => {
    const bridge = model({ above: [rect(0, -10, 100, 10)] })
    expect(endWaysAtModels([way('w1', [[50, -90], [50, 90]])], [bridge], project, 1)).toHaveLength(1)
    expect(endWaysAtModels([way('w2', [[-50, 0], [150, 0]], { vertical: { structure: 'bridge', layer: 1 } })], [bridge], project, 1)).toHaveLength(2)
  })
})

describe('a mapped tunnel whose mouth is a model', () => {
  const mouth = model({ floor: [rect(0, -8, 60, 8)], below: [rect(40, -8, 200, 8)] })
  it('keeps the other mouth of a long tunnel, and no loose end where the model stops in the hill', () => {
    const out = endWaysAtModels([way('w1', [[-100, 0], [50, 0]]), way('w2', [[50, 0], [2800, 0]], tunnel)], [mouth], project, 1)
    expect(ends(out)[0]).toEqual(['w1', -100, LAP_M])
    expect(out).toHaveLength(2)
    expect(out[1].id).toBe('w2'); expect(ends(out)[1][1]).toBeCloseTo(2400); expect(ends(out)[1][2]).toBeCloseTo(2800)
  })
  it('leaves a bore whole that only crosses a passage of the model', () => {
    const across = way('w5', [[40, -300], [40, 300]], tunnel)
    expect(endWaysAtModels([across], [{ floor: [], above: [], below: [[{ x: 0, y: -5 }, { x: 200, y: -5 }, { x: 200, y: 5 }, { x: 0, y: 5 }]] }], project, 1)).toEqual([across])
  })
  it('leaves the tunnel beside it, and the tracks of a railway beyond', () => {
    const beside = way('w3', [[-10, 40], [2800, 40]], tunnel), rail = way('w4', [[-300, 0], [2800, 0]], { ...tunnel, kind: 'rail' })
    expect(endWaysAtModels([beside], [mouth], project, 1)).toEqual([beside])
    expect(endWaysAtModels([rail], [mouth], project, 1)).toHaveLength(2)
  })
})
