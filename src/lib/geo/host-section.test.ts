import { describe, expect, it } from 'vitest'
import { onCut, openHall, planBox, sectionFace, shopFront, WALK_M, widen, netArea, porchCeiling, walkRail } from './host-section'
import { openHosts, type FlatOnMap, type HostView } from './host-building'
import { createSuppressor } from './context-suppression'
import { modelKind, type KindNode } from './model-kind'
import type { OsmFeature } from './osm-features'
import * as THREE from 'three'

type P = { x: number; y: number }
type House = OsmFeature & { ring: NonNullable<OsmFeature['ring']> }
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const hall = (r: P[], heightM: number, estimated = false, style: object = { mall: true }): House => ({
  id: 'w1', kind: 'building', ring: r.map((p) => ({ lat: p.y, lon: p.x })), height: { heightM, minHeightM: 0, estimated, basis: 'levels' }, style: style as OsmFeature['style'],
})
const open = (f: House[], flats: FlatOnMap[], floorM: number, topM: number, view: HostView = 'open') =>
  openHosts(f, flats, view, (q) => ({ ring: q.ring.map((p) => ({ x: p.lon, y: p.lat })), holes: (q.holes ?? []).map((h) => h.map((p) => ({ x: p.lon, y: p.lat }))), groundM: 5, floorM, topM }), (p) => ({ lat: p.y, lon: p.x }))
const net = (f: House): number => netArea({ ring: f.ring.map((p) => ({ x: p.lon, y: p.lat })), holes: (f.holes ?? []).map((h) => h.map((p) => ({ x: p.lon, y: p.lat }))) })
const mall = hall(rect(0, 0, 120, 80), 12), shop: FlatOnMap = { modelId: 's', plan: [rect(50, 30, 60, 45)] }

describe('a shop in a hall', () => {
  it('leaves the hall as it was but for a well over the shop', () => {
    const { features, hosts } = open([mall], [shop], 0.05, 4.9)
    const rest = features.filter((f) => f.host?.piece === 'rest')
    expect(hosts).toMatchObject([{ id: 'w1', heightM: 12 }])
    expect(rest).toHaveLength(1)
    expect(rest[0].height).toMatchObject({ minHeightM: 0, heightM: 12 })
    expect(rest[0].holes).toHaveLength(1)
    // Two floors over it, stepping back: a sixteenth of the roof goes.
    expect(net(rest[0])).toBeGreaterThan(9600 * 0.94)
    const steps = features.filter((f) => f.host?.piece === 'beside').map((f) => f.height.heightM)
    expect(steps).toHaveLength(2)
    expect(steps[1]).toBeGreaterThan(steps[0] + 2)
    expect(Math.max(...steps)).toBeLessThan(12)
  })
  it('has the floor of the storey under a shop upstairs', () => {
    const { features } = open([mall], [shop], 5.4, 10.3)
    expect(features.find((f) => f.host?.piece === 'under')!.height.heightM).toBeCloseTo(5.37)
  })
  it('clears a walk before the shop window', () => {
    const plain = openHall({ ring: rect(0, 0, 120, 80), holes: [], box: rect(50, 30, 60, 45), minM: 0, topM: 5, footM: 0, headM: 4.9 })
    const walk = openHall({ ring: rect(0, 0, 120, 80), holes: [], box: rect(50, 30, 60, 45), front: { x: 0, y: -1 }, minM: 0, topM: 5, footM: 0, headM: 4.9 })
    expect(netArea(plain[0]) - netArea(walk[0])).toBeCloseTo(10 * WALK_M, 0)
  })
  it('opens to the street where the shop stands on it', () => {
    const { features } = open([mall], [{ modelId: 's', plan: [rect(50, 0, 60, 15)] }], 0.05, 4.9)
    const rest = features.find((f) => f.host?.piece === 'rest')!
    expect(rest.holes ?? []).toHaveLength(0)
    expect(net(rest)).toBeLessThan(9600 - 150)
  })
  it('keeps what is over it when the whole is asked for', () => {
    const { features } = open([mall], [shop], 0.05, 4.9, 'whole')
    expect(features.map((f) => f.host?.piece).sort()).toEqual(['over', 'rest', 'under'])
    expect(net(features.find((f) => f.host?.piece === 'rest')!) + net(features.find((f) => f.host?.piece === 'over')!)).toBeCloseTo(9600, 0)
  })
  it('puts a guessed height right, never a mapped one', () => {
    const low = (est: boolean) => open([hall(rect(0, 0, 120, 80), 7, est)], [shop], 5.4, 10.3).features.find((f) => f.host?.piece === 'rest')!.height.heightM
    expect(low(true)).toBeGreaterThan(10.3)
    expect(low(false)).toBe(7)
  })
  it('opens for a gallery once, and its shops stand in it', () => {
    const gallery: FlatOnMap = { modelId: 'g', plan: [rect(20, 10, 70, 60)], gallery: true }
    const { features, hosts } = open([mall], [shop, gallery], 0.05, 10.8)
    expect(hosts).toMatchObject([{ modelId: 'g' }, { modelId: 's', within: 'g' }])
    expect(features.filter((f) => f.host?.piece === 'rest')).toHaveLength(1)
    expect(net(features.find((f) => f.host?.piece === 'rest')!)).toBeCloseTo(9600 - 50.06 * 50.06, 0)
  })
  it('opens two shops of one hall, each with its own well', () => {
    const { features } = open([mall], [shop, { modelId: 't', plan: [rect(90, 30, 100, 45)] }], 0.05, 4.9)
    expect(features.filter((f) => f.host?.piece === 'rest').map((f) => f.holes?.length)).toEqual([2])
  })
  it('does not touch a block of flats this way, nor open one for a gallery', () => {
    const block = hall(rect(0, 0, 120, 80), 12, false, {})
    expect(open([block], [shop], 0.05, 4.9).features.some((f) => f.host?.piece === 'rest')).toBe(false)
    expect(open([block], [{ ...shop, gallery: true }], 0.05, 4.9).features).toEqual([block])
  })
})

describe('the parts of a cut', () => {
  it('has a box with its corners in order, whatever way the plan is turned', () => {
    const t = 0.3, turn = (p: P): P => ({ x: p.x * Math.cos(t) - p.y * Math.sin(t), y: p.x * Math.sin(t) + p.y * Math.cos(t) })
    const box = planBox([rect(0, 0, 10, 6).map(turn)])
    expect(netArea({ ring: box, holes: [] })).toBeCloseTo(60)
    expect(netArea({ ring: widen(box, 1), holes: [] })).toBeCloseTo(12 * 8)
  })
  it('knows the side with the shop window, and says nothing of four equal sides', () => {
    const pane = (a: P, b: P): number[] => [a.x, 0, a.y, b.x, 0, b.y, b.x, 3, b.y, a.x, 0, a.y, b.x, 3, b.y, a.x, 3, a.y]
    const box = rect(0, 0, 10, 15), s = (k: number): number[] => pane(box[k], box[(k + 1) % 4])
    expect(shopFront([{ ifcClass: 'IFCCURTAINWALL', tris: s(0) }, { ifcClass: 'IFCWALL', tris: s(2) }], box, (x, y) => ({ x, y }))).toMatchObject({ y: -1 })
    expect(shopFront([0, 2].map((k) => ({ ifcClass: 'IFCWINDOW', tris: s(k) })), box, (x, y) => ({ x, y }))).toBeNull()
  })
  it('draws floors on the walls along the cut and on no other', () => {
    const cut = [rect(10, 10, 20, 20)]
    expect(onCut({ x: 20, y: 10 }, { x: 10, y: 10 }, cut)).toBe(true)
    expect(onCut({ x: 0, y: 0 }, { x: 30, y: 0 }, cut)).toBe(false)
    const z = { from: 0, to: 12, footM: 0, headM: 4.9 }
    expect(sectionFace(rect(0, 0, 30, 30), cut, z).pos).toHaveLength(0)
    const face = sectionFace(rect(10, 10, 20, 20).reverse(), cut, z)
    expect(face.pos.length).toBeGreaterThan(0)
    expect(face.fa.length).toBe((face.pos.length / 3) * 4)
  })
})

describe('what a model of a shop or a gallery is', () => {
  const node = (ifcClass: string, name: string, children: KindNode[] = [], n = 0): KindNode => ({ ifcClass, name, children, containedElements: Array.from({ length: n }, () => ({ ifcClass: 'IFCWALL' })) })
  const file = (building: string, storeys: string[]): KindNode[] => [node('IFCPROJECT', 'P', [node('IFCSITE', 'S', [node('IFCBUILDING', building, storeys.map((s) => node('IFCBUILDINGSTOREY', s, [], 9)))])])]
  it.each([['Shop unit B-04', ['Ground floor'], 'flat'], ['Local comercial 12', ['Planta baja', 'Altillo'], 'flat'], ['Botiga al centre comercial', ['PB'], 'flat'], ['Shopping centre gallery', ['0', '1', '2'], 'mall'], ['Centro comercial', ['PB'], 'mall'], ['Shop building', ['0', '1', '2', '3'], 'building']] as const)('%s', (name, storeys, kind) => {
    expect(modelKind(file(name, [...storeys])).kind).toBe(kind)
  })
  it('leaves the hall standing round a gallery, and replaces a centre the model is all of', () => {
    const plan = (r: P[]) => r.map((p) => new THREE.Vector2(p.x, p.y)), project = (p: { lat: number; lon: number }) => ({ x: p.lon, y: p.lat })
    const draws = (r: P[], f = mall) => createSuppressor([{ polygon: plan(r), kind: 'mall', marginN: 0 }], project)(f)
    expect(draws(rect(20, 10, 70, 60))).toBe(true)
    expect(draws(rect(5, 5, 115, 75))).toBe(false)
    // A block of flats is not opened for one: it goes, as ever.
    expect(draws(rect(20, 10, 70, 60), hall(rect(0, 0, 120, 80), 12, false, {}))).toBe(false)
  })
})

describe('a shop with a building over it, or over the street', () => {
  const box = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
  const hall = { ring: box(0, 0, 80, 60), holes: [], front: { x: 0, y: -1 } }

  it('keeps the upper storeys of a tall centre over a shop on the street, and gives it a porch', () => {
    const got = openHall({ ...hall, box: box(30, 0, 44, 16), minM: 0, topM: 38, footM: 0, headM: 4.9 })
    const over = got.filter((p) => p.piece === 'over')
    expect(over).toHaveLength(1)
    expect(over[0].to).toBe(38)
    expect(over[0].from).toBeGreaterThan(4.9 + 5)
    expect(porchCeiling(over[0].ring, over[0].openings, over[0].from).pos.length).toBeGreaterThan(0)
  })
  it('opens it to the sky for a look inside, and when nothing much is over it', () => {
    expect(openHall({ ...hall, box: box(30, 0, 44, 16), minM: 0, topM: 38, footM: 0, headM: 4.9, sky: true }).some((p) => p.piece === 'over')).toBe(false)
    expect(openHall({ ...hall, box: box(30, 0, 44, 16), minM: 0, topM: 12, footM: 0, headM: 4.9 }).some((p) => p.piece === 'over')).toBe(false)
  })
  it('puts a rail where the walk before an upper shop ends in the air, and nowhere else', () => {
    const up = openHall({ ...hall, box: box(30, 4.6, 44, 18), minM: 0, topM: 9.5, footM: 4.7, headM: 8.9 })
    const rails = up.flatMap((p) => p.rails ?? [])
    expect(rails).toHaveLength(1)
    expect(Math.max(...rails[0].map((p) => p.y))).toBeLessThan(0.2)
    expect(walkRail(rails, 4.7).pos.length).toBeGreaterThan(300)
    // On the ground, and deep in the hall, there is no drop.
    for (const q of [{ box: box(30, 4.6, 44, 18), footM: 0, headM: 4.9 }, { box: box(30, 30, 44, 44), footM: 4.7, headM: 8.9 }]) expect(openHall({ ...hall, ...q, minM: 0, topM: 9.5 }).flatMap((p) => p.rails ?? [])).toHaveLength(0)
  })
})
