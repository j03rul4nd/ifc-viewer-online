import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { explainSuppression, type FacilityKind } from './context-suppression'
import { modelFootprintsFor } from './model-context'
import type { ModelGround } from './model-ground'
import type { OsmFeature } from './osm-features'

// Metres are the planar axes: lon is x, lat is y.
type Rect = Array<{ x: number; y: number }>
const project = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: p.lon, y: p.lat })
const rect = (x0: number, y0: number, x1: number, y1: number): Rect => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
/** A garden of 60 x 80 m with its own floor, and nothing over the street. */
const garden: ModelGround = {
  rings: [{ zone: 'floor', by: 'plate', outer: rect(0, 0, 60, 80), holes: [], areaM2: 4800 }], mouths: [], above: [], below: [], own: [rect(0, 0, 60, 80)],
  topM: 1.5, bottomM: -2, minY: -2, box: rect(0, 0, 60, 80) as ModelGround['box'], surfaceAt: () => null, solidAt: () => false,
} as unknown as ModelGround
const why = (kind: FacilityKind, g = garden): ReturnType<typeof explainSuppression> =>
  explainSuppression(modelFootprintsFor(g, kind, 'm1', (p) => new THREE.Vector2(p.x, p.y), 1), project)
const mapped = (id: string, r: Rect, o: Record<string, unknown> = {}, style: Record<string, unknown> = {}): OsmFeature => ({
  id, kind: 'road', ring: r.map((p) => ({ lon: p.x, lat: p.y })), height: { heightM: 0, minHeightM: 0, estimated: true }, style: { roofShape: 'flat', roofHeightM: 0, ...style }, ...o,
}) as unknown as OsmFeature
const court = (id: string, r: Rect): OsmFeature => mapped(id, r, {}, { court: true, sport: 'padel' })

describe('courts on the ground of a model', () => {
  it('gives way to the court the model has drawn there, and says it is the same', () => {
    expect(why('building')(court('w1', rect(20, 50, 30, 70)))).toEqual({ why: 'same', modelId: 'm1' })
  })
  it('leaves the court beside it, and one it only touches', () => {
    expect(why('building')(court('w2', rect(70, 50, 80, 70)))).toBeNull()
    expect(why('building')(court('w3', rect(55, 50, 75, 60)))).toBeNull()
  })
  it('never takes a street or a path across the plot', () => {
    expect(why('building')(mapped('w4', rect(10, 10, 14, 60)))).toBeNull()
  })
  it('leaves the playground a small model stands on', () => {
    const kiosk = { ...garden, rings: [{ ...garden.rings[0], outer: rect(20, 20, 26, 26), areaM2: 36 }], own: [rect(20, 20, 26, 26)], box: rect(20, 20, 26, 26) } as unknown as ModelGround
    expect(why('building', kiosk)(court('w5', rect(15, 15, 32, 32)))).toBeNull()
  })
  it('is not for a flat or a road', () => {
    expect(why('flat')(court('w1', rect(20, 50, 30, 70)))).toBeNull()
  })
  it('knows the ground of a garden in terraces, where no level is the street of the map', () => {
    expect(why('building', { ...garden, rings: [] })(court('w1', rect(20, 50, 30, 70)))?.why).toBe('same')
  })
  it('takes the mapped pool with it', () => {
    expect(why('building')(mapped('w6', rect(30, 20, 45, 35), { kind: 'furniture' }))?.why).toBe('same')
  })
})
