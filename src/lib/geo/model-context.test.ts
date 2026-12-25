import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { explainSuppression, type FacilityKind } from './context-suppression'
import { hiddenByModels, modelFootprintsFor } from './model-context'
import type { ModelGround } from './model-ground'
import type { OsmFeature } from './osm-features'

// Metres are the planar axes: lon is x, lat is y.
const project = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: p.lon, y: p.lat })
const rect = (x0: number, y0: number, x1: number, y1: number): Array<{ x: number; y: number }> => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
/** A station 80 m long under a street, with one stair up to it and nothing else above. */
const station = (more: Partial<ModelGround> = {}): ModelGround => ({
  rings: [{ zone: 'open', by: 'stairs', outer: rect(30, 2, 38, 5), holes: [], areaM2: 24 }],
  mouths: [{ x: 38, y: 3.5 }], above: [], below: [rect(-40, -10, 40, 10)],
  topM: 1, bottomM: -15, minY: -15, box: rect(-40, -10, 40, 10) as ModelGround['box'],
  surfaceAt: () => null, solidAt: () => false, ...more,
})
const whyFor = (g: ModelGround, kind: FacilityKind): ReturnType<typeof explainSuppression> =>
  explainSuppression(modelFootprintsFor(g, kind, 'm1', (p) => new THREE.Vector2(p.x, p.y), 1), project)

const h = { heightM: 18, minHeightM: 0, estimated: false }
const ring = (r: Array<{ x: number; y: number }>): Array<{ lon: number; lat: number }> => r.map((p) => ({ lon: p.x, lat: p.y }))
const f = (o: Record<string, unknown>): OsmFeature => ({ height: h, style: { roofShape: 'flat', roofHeightM: 0 }, ...o }) as unknown as OsmFeature
const tree = (id: string, x: number, y: number): OsmFeature => f({ id, kind: 'tree', point: { lon: x, lat: y } })
const mouth = (id: string, x: number, y: number, lift = false): OsmFeature =>
  f({ id, kind: 'furniture', point: { lon: x, lat: y }, style: { roofShape: 'flat', roofHeightM: 0, access: { lift } } })
const block = (id: string, r: Array<{ x: number; y: number }>): OsmFeature => f({ id, kind: 'building', ring: ring(r) })

describe('what gives way to a model under a street', () => {
  const why = whyFor(station(), 'station')
  it('leaves the buildings and the trees over it standing', () => {
    expect(why(block('w1', rect(-30, -8, -10, 8)))).toBeNull()
    expect(why(tree('n1', 0, 0))).toBeNull()
  })
  it('takes what stands where its stair opens the pavement', () => {
    expect(why(tree('n2', 34, 3.5))).toEqual({ why: 'inside', modelId: 'm1' })
  })
  it('takes the mapped mouth beside its own and leaves the one across the square', () => {
    expect(why(mouth('n3', 41, 6))).toEqual({ why: 'mouth', modelId: 'm1' })
    expect(why(mouth('n4', -36, 14))).toBeNull()
    // Over the hall, where the model has a whole roof: the mapped shaft would come down through it.
    expect(why(mouth('n6', -20, 0))).toEqual({ why: 'mouth', modelId: 'm1' })
  })
  it('takes the track and the passage it contains, never the road tunnel beside them', () => {
    const way = (id: string, kind: string, functional: string): OsmFeature =>
      f({ id, kind, functional, vertical: { structure: 'tunnel', layer: -2 }, ring: ring([{ x: -30, y: 0 }, { x: 0, y: 1 }, { x: 30, y: 0 }]) })
    expect(why(way('w5', 'rail', 'railway'))).toEqual({ why: 'infrastructure', modelId: 'm1' })
    expect(why(way('w6', 'road', 'pedestrian'))?.why).toBe('infrastructure')
    expect(why(way('w7', 'road', 'road'))).toBeNull()
  })
  it('does not take a lift for the stair beside it', () => {
    expect(why(mouth('n5', 42, 7, true))).toBeNull()
  })
})

describe('a model that stands over the street', () => {
  it('replaces the block in its place and not the neighbour', () => {
    const why = whyFor(station({ above: [rect(0, 0, 20, 10)], topM: 16, rings: [], mouths: [] }), 'building')
    expect(why(block('w1', rect(1, 0, 20, 10)))).toEqual({ why: 'same', modelId: 'm1' })
    expect(why(block('w2', rect(20.2, 0, 40, 10)))).toBeNull()
  })
  it('does not replace a block with the parapet of a stair', () => {
    const why = whyFor(station({ above: [rect(29, 1, 39, 6)], topM: 1.1 }), 'station')
    expect(why(block('w1', rect(28, 0, 40, 7)))).toBeNull()
  })
})

describe('the list of what went', () => {
  it('draws again what the user asked back and still lists it', () => {
    const all = [tree('n1', 0, 0), tree('n2', 34, 3.5), mouth('n3', 41, 6)]
    const { kept, hidden } = hiddenByModels(all, whyFor(station(), 'station'), new Set(['n2']))
    expect(kept.map((x) => x.id)).toEqual(['n1', 'n2'])
    expect(hidden.map((x) => [x.id, x.why, x.kept ?? false])).toEqual([['n2', 'inside', true], ['n3', 'mouth', false]])
  })
})
