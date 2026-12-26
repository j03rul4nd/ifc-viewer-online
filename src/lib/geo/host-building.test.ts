import { describe, expect, it } from 'vitest'
import { floorOf, openHosts, storeyFloorM, storeyNumber, type FlatOnMap, type HostView } from './host-building'
import { modelKind, type KindNode } from './model-kind'
import { ModelParts } from './model-ground'
import { ReliefKit, reliefOf } from './house-relief'
import type { OsmFeature } from './osm-features'

type P = { x: number; y: number }
/** A building always has its outline. */
type House = OsmFeature & { ring: NonNullable<OsmFeature['ring']> }
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
/** Plan metres kept as latitude and longitude, so a ring reads back as itself. */
const building = (id: string, r: P[], heightM = 20, more: Partial<House> = {}): House => ({
  id, kind: 'building', ring: r.map((p) => ({ lat: p.y, lon: p.x })), height: { heightM, minHeightM: 0, estimated: false, basis: 'levels' }, style: {} as OsmFeature['style'], ...more,
})
const area = (f: House): number => {
  const r = f.ring
  return Math.abs(r.reduce((a, p, i) => a + p.lon * r[(i + 1) % r.length].lat - r[(i + 1) % r.length].lon * p.lat, 0)) / 2
}
const open = (features: House[], plan: P[], floorM: number, view: HostView = 'open', flats: FlatOnMap[] = [{ modelId: 'm', plan: [plan] }]) =>
  openHosts(features, flats, view, (f) => ({ ring: f.ring.map((p) => ({ x: p.lon, y: p.lat })), holes: [], groundM: 5, floorM, topM: floorM + 3.2 }), (p) => ({ lat: p.y, lon: p.x }))

describe('a building opened for one of its flats', () => {
  const house = building('w1', rect(0, 0, 11, 16)), next = building('w2', rect(11, 0, 22, 16))
  const flat = rect(0.1, 0, 10.9, 9)

  it('keeps what is under it, the rest of its storey, and the neighbours as they were', () => {
    const { features, hosts } = open([house, next], flat, 10.9)
    expect(hosts).toMatchObject([{ id: 'w1', heightM: 20 }])
    expect(features.map((f) => f.host?.piece)).toEqual(['under', 'beside', undefined])
    expect(features[2]).toBe(next)
    const [under, beside] = features
    expect(under.height.heightM).toBeCloseTo(10.87)
    expect(area(under)).toBeCloseTo(176)
    expect([beside.height.minHeightM, beside.height.heightM]).toEqual([expect.closeTo(10.87), expect.closeTo(14.1)])
    // The back of the plot, and no slivers along the walls the two share.
    expect(area(beside)).toBeGreaterThan(70)
    expect(area(beside)).toBeLessThan(80)
  })
  it('draws the storeys over it when the whole building is asked for', () => {
    const { features } = open([house], flat, 10.9, 'whole')
    expect(features.map((f) => f.host?.piece)).toEqual(['under', 'beside', 'over'])
    expect(features[2].height).toMatchObject({ minHeightM: expect.closeTo(14.1), heightM: 20 })
  })
  it('has nothing under a ground floor', () => {
    expect(open([house], flat, 0.1).features.map((f) => f.host?.piece)).toEqual(['beside'])
  })
  it('believes the flat when the map has the building lower', () => {
    const low = open([building('w1', rect(0, 0, 11, 16), 9)], flat, 10.9, 'whole').features
    expect(low.map((f) => [f.host?.piece, Math.round(f.height.heightM)])).toEqual([['under', 11], ['beside', 14]])
  })
  it('leaves everything alone where no building holds the flat', () => {
    const { features, hosts } = open([house, next], rect(40, 0, 50, 9), 10.9)
    expect(hosts).toEqual([])
    expect(features).toEqual([house, next])
  })
  it('opens a building twice for two flats of it', () => {
    const flats = [{ modelId: 'a', plan: [flat] }, { modelId: 'b', plan: [flat] }]
    const { features, hosts } = openHosts([house], flats, 'whole',
      (f, m) => ({ ring: f.ring.map((p) => ({ x: p.lon, y: p.lat })), holes: [], groundM: 5, floorM: m.modelId === 'a' ? 10.9 : 4.3, topM: m.modelId === 'a' ? 14.1 : 7.5 }), (p) => ({ lat: p.y, lon: p.x }))
    expect(hosts).toHaveLength(2)
    expect(features.map((f) => Math.round(f.height.minHeightM * 10) / 10).sort((a, b) => a - b)).toEqual([0, 4.3, 7.5, 10.9, 14.1])
  })
})

describe('where a flat is', () => {
  it('reads its floor, not the bracket of its balcony', () => {
    const model = new ModelParts(), I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    const plate = (s: number, y: number) => [0, y, 0, s, y, 0, s, y, s, 0, y, 0, s, y, s, 0, y, s]
    model.add('IFCSLAB', plate(9, 10.68), null, I); model.add('IFCSLAB', plate(9, 10.88), null, I); model.add('IFCCOVERING', plate(8.7, 10.9), null, I)
    model.add('IFCSLAB', plate(1, 10.4), null, I); model.add('IFCFURNITURE', plate(2, 11.6), null, I)
    expect(Math.abs(floorOf(model)! - 10.9)).toBeLessThan(0.05)
  })
  it.each([['planta 3', 3], ['pis 3r 1a', 3], ['3r pis', 3], ['level 02', 2], ['2 og', 2], ['3階', 2], ['2f', 1], ['tercera planta', 3], ['reforma', null], ['planta baja', null]] as const)('%s', (name, n) => {
    expect(storeyNumber(name)).toBe(n)
  })
  it('counts storeys up from the street', () => {
    expect(storeyFloorM(0, null)).toBe(0)
    const at = (n: number): number => storeyFloorM(n, { heightM: 20 })
    expect(at(1)).toBeGreaterThan(at(2) - at(1))
    expect(at(6)).toBeLessThanOrEqual(21)
  })
})

describe('a file that is one flat', () => {
  const node = (ifcClass: string, name: string, children: KindNode[] = [], n = 0): KindNode => ({ ifcClass, name, children, containedElements: Array.from({ length: n }, () => ({ ifcClass: 'IFCWALL' })) })
  const file = (building: string, storeys: Array<[string, number]>, rooms: string[] = []): KindNode[] =>
    [node('IFCPROJECT', 'P', [node('IFCSITE', 'S', [node('IFCBUILDING', building, storeys.map(([s, n]) => node('IFCBUILDINGSTOREY', s, rooms.map((r) => node('IFCSPACE', r)), n)))])])]
  it.each([
    ["Reforma d'un pis", [['Planta 3', 40]], [], 'flat'],
    ['Wohnung Müller', [['EG', 0], ['2. OG', 30]], [], 'flat'],
    ['マンション 改修', [['5階', 20]], [], 'flat'],
    ['Obra 12', [['Planta 2', 30]], ['Dormitori 1', 'Bany', 'Cuina', 'Sala'], 'flat'],
    ['Edificio de pisos', [['PB', 20], ['P1', 20], ['P2', 20]], ['Dormitorio', 'Cocina', 'Baño'], 'building'],
    ['Vivienda unifamiliar', [['Planta 1', 20]], ['Dormitorio', 'Cocina', 'Baño'], 'building'],
    ['House', [['Ground floor', 20]], ['Bedroom', 'Kitchen', 'Bathroom'], 'building'],
  ] as Array<[string, Array<[string, number]>, string[], string]>)('%s', (name, storeys, rooms, kind) => {
    expect(modelKind(file(name, storeys, rooms)).kind).toBe(kind)
  })
})

describe('an old town front', () => {
  it('has shallow balconies inside the wall it stands on, and one street door', () => {
    const kit = new ReliefKit()
    kit.from(0, 0, 0)
    reliefOf(kit, {
      a: { x: 0, y: 0 }, b: { x: 7, y: 0 }, u0: 0, lengthM: 7, bayM: 2.33, windowM: 1, groundM: 4, storeyM: 3, topM: 17, wallTopM: 17, style: 0,
      balconies: true, flatRoof: true, wall: [0.6, 0.5, 0.4], seed: 'w7', family: 'old-town', front: true,
    })
    expect(kit.balconies.length).toBeGreaterThan(6 * 12)
    for (let i = 0; i < kit.balconies.length; i += 12) {
      expect(kit.balconies[i + 6]).toBeLessThanOrEqual(0.5)
      expect(kit.balconies[i]).toBeGreaterThan(0.6)
      expect(kit.balconies[i]).toBeLessThan(6.4)
    }
    // Nothing is thrown further out than the washing on the line.
    for (const list of [kit.fine, kit.bold]) for (let i = 0; i < list.length; i += 11) expect(list[i + 1]).toBeGreaterThan(-0.7)
  })
})
