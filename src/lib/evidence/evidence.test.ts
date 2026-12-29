// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GeorefExtraction } from '../geo/geo-types'
import { gridToWgs84, resolveCrs } from '../geo/crs'
import { cameraOf } from './beside'
import { awayOf, clockOff, clockWrong, dateInName, deviceOf, later, lookOf, repeats, sameClock, storeyOf, whenOf, whereOf } from './facts'
import { frameOf } from './frame'
import type { Reading } from './meta'
import { boundsOf, buildingOf, floorsOf, fromAbove, joinPlans, planOf, storeysOf, WHOLE, wholeOf } from './plan'
import { sightOf, wayTo, type Eye } from './sees'
import { houseOf, ROOM } from './test-house'
import type { Proof, Said } from './types'
import { metresApart, namesOf, visitsOf } from './visits'
import { boxOf, coverOf } from './share'
import { jpeg } from './photo-fixture'
import { readPhoto } from './meta'
import { headingOf, stamped } from './write'
import { looksLikePhoto } from './take'
import { metres, spanText } from '../../components/workspace/sections/site/words'

const NOTHING: Reading = { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: null, make: null, model: null, drone: null, pano: null }
const proof = (read: Partial<Reading>, said: Said[] = [], name = 'a.jpg'): Proof => ({ v: 1, id: name, projectId: 'p', kind: 'photo', name, type: 'image/jpeg', bytes: 1, addedAt: '', by: '', read: { ...NOTHING, ...read }, said, kept: { work: true, original: true } })
const by = { id: 's', at: '2026-12-24T12:00:00Z', by: 'Nuria' }

describe('when', () => {
  it('a person, then the file, then the name; and what is undone gives back what there was', () => {
    const at = '2026-12-14T10:31:05', said: Said = { ...by, what: 'when', value: '2026-12-13T10:31:05', how: 'clock-corrected' }
    expect(whenOf(proof({ at }))).toMatchObject({ value: at, from: 'file' })
    expect(whenOf(proof({ at }, [said]))).toMatchObject({ value: '2026-12-13T10:31:05', from: 'person' })
    expect(whenOf(proof({ at }, [{ ...said, undone: '2026-12-24' }]))).toMatchObject({ value: at, from: 'file' })
    expect(whenOf(proof({}, [], 'photo.jpg'))).toBeNull()
  })
  it('the name of a chat is a day and no more, and a number is not a date', () => {
    expect(['IMG-20261224-WA0001.jpg', 'WhatsApp Image 2026-12-24 at 10.31.05.jpeg', 'PXL_20261224_233105123.jpg'].map((n) => dateInName(n)?.value)).toEqual(['2026-12-24', '2026-12-24', '2026-12-24'])
    expect(dateInName('IMG_20261224_103105.jpg')?.value).toBe('2026-12-24T10:31:05')
    expect(['IMG-20261324-WA0001.jpg', '12345678901234.jpg', 'obra 2026.jpg', 'IMG_20260230_101010.jpg'].map(dateInName)).toEqual([null, null, null, null])
  })
  it('the clock against the satellites: exact with the zone, and without it only what is not a zone', () => {
    expect(clockOff(proof({ at: '2026-07-01T12:10:00', zone: '+02:00', gpsAt: '2026-07-01T10:00:00' }))).toEqual({ seconds: 600, sure: true })
    expect(clockOff(proof({ at: '2026-07-01T12:03:00', gpsAt: '2026-07-01T10:00:00Z' }))).toEqual({ seconds: 180, sure: false })
    expect(clockOff(proof({ at: '2020-01-01T00:00:00', gpsAt: '2026-07-01T10:00:00Z' }))?.sure).toBe(false)
  })
})

describe('the world on the plan', () => {
  const none: GeorefExtraction = { status: 'none', rung: null, epsgCode: null, lat: null, lon: null, heightM: null, rotationDeg: 0, eastings: null, northings: null, scale: null, raw: {}, reasons: [], largeWcsOffset: false } as unknown as GeorefExtraction
  const E = 430000, N = 4582000, rot = 30
  const grid = { ...none, status: 'found', epsgCode: 'EPSG:25831', eastings: E, northings: N, scale: 1, rotationDeg: rot } as GeorefExtraction
  /** By hand, the way the standard writes it: turn, then add. */
  const toWorld = (x: number, y: number): { lat: number; lon: number } => {
    const a = (rot * Math.PI) / 180, crs = resolveCrs('EPSG:25831'), r = crs.ok ? gridToWgs84(crs.value, E + x * Math.cos(a) - y * Math.sin(a), N + x * Math.sin(a) + y * Math.cos(a)) : null
    if (!r?.ok) throw new Error('no crs')
    return r.value
  }
  it('a point of the project goes to the world and comes back', () => {
    const f = frameOf(grid)!, w = toWorld(12.5, -40)
    expect(f.toPlan(w.lat, w.lon)!.x).toBeCloseTo(12.5, 3)
    expect(f.toPlan(w.lat, w.lon)!.y).toBeCloseTo(-40, 3)
    // Going to the north on the ground is going to `northDeg` on the plan.
    const o = f.toPlan(w.lat, w.lon)!, up = f.toPlan(w.lat + 0.0005, w.lon)!
    expect(Math.atan2(up.x - o.x, up.y - o.y) * (180 / Math.PI)).toBeCloseTo(f.northDeg, 1)
    expect(Math.abs(f.northDeg - rot)).toBeLessThan(1)
  })
  it('with the place of the site alone: the same, and nobody says how good it is', () => {
    const f = frameOf({ ...none, status: 'partial', lat: 41.4, lon: 2.16, rotationDeg: 90 } as GeorefExtraction)!, p = f.toPlan(41.4 + 10 / 111100, 2.16)!
    // Ten metres to the north; the project is turned a quarter against the clock, so its x points there.
    expect([Math.round(p.x), Math.round(p.y), f.northDeg, f.margin]).toEqual([10, 0, 90, null])
  })
  it('without a place there is none, and nothing is made up', () => {
    expect([frameOf(none), frameOf(null), frameOf({ ...grid, epsgCode: 'nothing' } as GeorefExtraction)]).toEqual([null, null, null])
    const w = proof({ place: { lat: 41, lon: 2, errorM: 5 }, look: { deg: 10, north: 'true' } })
    expect([whereOf(w, null), lookOf(w, null)]).toEqual([null, null])
  })
  it('a wrong clock is put right in all the photos of that device, and not in what was put by hand', () => {
    const at = (h: string, o: Partial<Reading> = {}, said: Said[] = [], name = h): Proof => proof({ at: `2026-12-01T${h}`, make: 'Canon', model: 'Canon EOS 90D', ...o }, said, name), one = at('10:00:30')
    const all = [one, at('10:05:00'), at('11:00:00', { model: 'iPhone 13', make: 'Apple' }), at('12:00:00', {}, [{ ...by, what: 'when', value: '2026-12-02T08:00:00', how: 'by-hand' }]), at('13:00:00', {}, [{ ...by, what: 'when', value: '2026-12-01T12:00:00', how: 'clock-corrected' }])]
    expect(deviceOf(one)).toBe('Canon EOS 90D'); expect(deviceOf(all[2])).toBe('Apple iPhone 13'); expect(deviceOf(proof({}))).toBe('')
    expect(sameClock(one, all).map((p) => p.name)).toEqual(['10:05:00', '13:00:00']); expect(sameClock(proof({ at: one.read.at }), all)).toEqual([])
    expect([later('2026-12-01T23:59:30', 3600), later('2026-03-01T00:10:00', -1200)]).toEqual(['2026-12-02T00:59:30', '2026-02-28T23:50:00'])
  })
  it('what the phone says of its error is not lost when the model does not say its own: it is that or more', () => {
    const f = { toPlan: () => ({ x: 1, y: 2 }), toWorld: () => ({ lat: 41, lon: 2 }), northDeg: 0, margin: null }, w = { lat: 41, lon: 2, altitude: null, errorM: 5 } as unknown as NonNullable<Proof['read']['place']>
    expect(whereOf(proof({ place: w }), f)).toMatchObject({ margin: 5, atLeast: true })
    expect(whereOf(proof({ place: { ...w, errorM: null } }), f)).toEqual({ value: { x: 1, y: 2 }, from: 'file', how: 'device-place', margin: null })
  })
  it('a photo of another place is not on this plan, and it is said how far it is', () => {
    const f = frameOf(grid)!, box = { x0: 0, y0: 0, x1: 20, y1: 10 }, at = (x: number, y: number, errorM: number | null = 5, said: Said[] = []): Proof => proof({ place: { ...toWorld(x, y), errorM } }, said)
    expect([awayOf(at(10, 5), f, box), awayOf(at(60, 5), f, box), awayOf(at(10, 5), f, null)]).toEqual([null, null, null])
    expect(awayOf(at(140, 5), f, box)).toBeCloseTo(120, 0); expect(whereOf(at(140, 5), f, box)).toBeNull()
    // It says itself that it may be off by that much; or somebody put it there.
    expect(awayOf(at(140, 5, 100), f, box)).toBeNull()
    expect(whereOf(at(140, 5, 5, [{ ...by, what: 'where', value: { x: 1, y: 2 }, d: 'v1', margin: 0.5 }]), f, box)).toMatchObject({ value: { x: 1, y: 2 } })
  })
  it('the margins add up, and the direction turns with the model', () => {
    const f = frameOf(grid)!, w = { ...toWorld(3, 4), errorM: 6 }
    expect(whereOf(proof({ place: w }), f)).toMatchObject({ from: 'file', margin: 7 })
    expect(whereOf(proof({ place: { ...w, errorM: null } }), f)?.margin).toBeNull()
    expect(lookOf(proof({ look: { deg: 350, north: 'true' } }), f)!.value).toBeCloseTo((350 + f.northDeg) % 360, 6)
    expect(lookOf(proof({ look: { deg: 0, north: 'magnetic' } }), f)!.margin).toBeGreaterThan(lookOf(proof({ look: { deg: 0, north: 'true' } }), f)!.margin!)
    expect(whereOf(proof({ place: w }, [{ ...by, what: 'where', value: { x: 1, y: 2 }, d: 'v1', margin: 0.5 }]), f)).toMatchObject({ value: { x: 1, y: 2 }, from: 'person', margin: 0.5 })
  })
  it('the storey is the only one, or the one somebody says; never the one of the GPS', () => {
    const one = [{ key: 'G', name: 'G', z: 0 }], two = [...one, { key: '1', name: '1', z: 3 }], high = proof({ altM: 3.2 })
    expect([storeyOf(high, one)?.how, storeyOf(high, two), storeyOf(proof({}, [{ ...by, what: 'storey', value: '1', how: 'whole-visit' }]), two)?.value.z]).toEqual(['only-storey', null, 3])
    // A storey that is not in this version is not another one.
    expect(storeyOf(proof({}, [{ ...by, what: 'storey', value: 'gone', how: 'by-hand' }]), one)).toBeNull()
  })
})

describe('visits', () => {
  const at = (id: string, t: string, lat?: number): Parameters<typeof visitsOf>[0][number] => ({ id, at: t, place: lat === undefined ? null : { lat, lon: 2, errorM: null } })
  const three = [at('a', '2026-12-14T09:00:00', 41), at('b', '2026-12-14T10:20:00', 41), at('c', '2026-12-14T16:00:00', 41), at('d', '2026-12-15T09:00:00', 41), { id: 'e', at: null }]
  it('a day, a gap and a place', () => {
    const r = visitsOf(three)
    expect(r).toMatchObject({ visits: [{ ids: ['a', 'b'] }, { ids: ['c'] }, { ids: ['d'] }], tray: ['e'] })
    expect(visitsOf([...three].reverse())).toEqual(r)
  })
  it('two people in two sites at once are two visits, and not one for each photo', () => {
    expect(visitsOf([at('a', '2026-12-14T09:00:00', 41), at('b', '2026-12-14T09:01:00', 41.02), at('c', '2026-12-14T09:02:00', 41), at('d', '2026-12-14T09:03:00', 41.02)]).visits.map((v) => v.ids)).toEqual([['a', 'c'], ['b', 'd']])
    expect(metresApart({ lat: 41, lon: 2 }, { lat: 41.01, lon: 2 })).toBeCloseTo(1112, 0)
  })
  it('a place that says it may be off by two kilometres is not another place', () => {
    expect(visitsOf([at('a', '2026-12-14T09:00:00', 41), { id: 'b', at: '2026-12-14T09:05:00', place: { lat: 41.015, lon: 2, errorM: 2000 } }]).visits).toHaveLength(1)
  })
  it('of the ones with only a day nobody says the hour', () => {
    expect(visitsOf([...three, at('f', '2026-12-14'), at('g', '2026-12-14')]).visits.filter((v) => v.from === null)).toMatchObject([{ day: '2026-12-14', ids: ['f', 'g'] }])
  })
  it('a photo in the middle joins two, and both names stay', () => {
    const notes = [{ photo: 'b', name: 'Morning', at: '', by: '' }, { photo: 'c', name: 'Afternoon', at: '', by: '' }], more = [...three, at('x', '2026-12-14T11:40:00', 41), at('y', '2026-12-14T13:00:00', 41), at('z', '2026-12-14T14:40:00', 41)]
    const [first] = visitsOf(more).visits
    expect([first.ids, namesOf(first, notes)]).toEqual([['a', 'b', 'x', 'y'], ['Morning']])
    expect(namesOf(visitsOf([...more, at('w', '2026-12-14T13:50:00', 41)]).visits[0], notes)).toEqual(['Morning', 'Afternoon'])
  })
})

describe('the plan and what is seen', () => {
  const house = houseOf([...ROOM, { g: 'upper', from: [0, 0, 3], to: [10, 0.2, 6], s: 'First', z: 3 }]), [ground, first] = storeysOf(house), plan = planOf(house, ground, first.z)
  const eye = (x: number, y: number, deg: number | null, o: Partial<Eye> = {}): Eye => ({ at: { x, y }, deg, field: 60, margin: { metres: 0.5, degrees: 10 }, byHand: true, ...o })
  const see = (e: Eye): Record<string, string> => Object.fromEntries([...sightOf(plan, e)].map(([g, s]) => [g, s.sight]))
  it('cuts what stands at that height, and each line knows its wall', () => {
    expect([ground.name, first.name, plan.cut]).toEqual(['Ground', 'First', 1.2])
    expect(plan.elements.map((e) => e.g).sort()).toEqual(['east-1', 'east-2', 'middle', 'neighbour', 'north', 'south', 'west', 'window'])
    expect(boundsOf(plan)).toMatchObject({ x0: 0, y0: 0, y1: 6 })
  })
  it('opens on the building, and not on the land around it', () => {
    const land = { ...plan, lines: Float32Array.from([...plan.lines, -300, -300, 300, 300]), of: Uint32Array.from([...plan.of, plan.elements.length]), elements: [...plan.elements, { g: 'land', n: '', c: 'IFCSITE' }] }
    expect(boundsOf(land)!.x1).toBeGreaterThan(200); expect(buildingOf(land)).toEqual(buildingOf(plan)); expect(buildingOf({ ...plan, elements: plan.elements.map((e) => ({ ...e, c: 'IFCSLAB' })) })).toEqual(boundsOf(plan))
  })
  it('from the west room, looking to the east: the wall across, and not what is behind it', () => {
    const s = see(eye(2, 2.5, 90))
    expect(s.middle).toBe('seen')
    expect(['east-1', 'window', 'neighbour'].map((g) => s[g])).toEqual([undefined, undefined, undefined])
    expect(sightOf(plan, eye(2, 2.5, 90)).get('middle')!.metres).toBeCloseTo(4, 1)
  })
  it('through the glass it sees the window and what is outside; and not behind its back', () => {
    const s = see(eye(7, 3, 90))
    expect([s.window, s.neighbour, s.middle, s.west]).toEqual(['seen', 'seen', undefined, undefined])
  })
  it('as the phone says, it is only "towards"', () => {
    expect(see(eye(2, 2.5, 90, { byHand: false, margin: { metres: 5, degrees: 20 } })).middle).toBe('towards')
  })
  it('at the edge of the field it is not sure, and it is not said', () => {
    // The north wall is only met by a corner of the field: turned ten degrees it is out.
    const s = see(eye(2, 2.5, 90, { field: 80, margin: { metres: 0.5, degrees: 25 } }))
    expect([s.middle, s.north === 'seen']).toEqual(['seen', false])
  })
  it('a 360 picture looks everywhere, and not through the walls', () => {
    const whole = { field: 360 }, s = see(eye(2, 2.5, null, whole)); expect([s.west, s.middle, s.north, s.south]).toEqual(['seen', 'seen', 'seen', 'seen']); expect(['seen', 'towards']).not.toContain(s['east-1']); expect(['seen', 'towards']).not.toContain(s.neighbour)
    expect(Object.values(see(eye(2, 2.5, null, { ...whole, byHand: false })))).not.toContain('seen'); expect(see(eye(2, 2.5, null, { ...whole, byHand: false })).middle).toBe('towards')
  })
  it('which way to look to have a wall in front', () => { expect(wayTo(plan, { x: 3, y: 2.5 }, 'west')).toBeCloseTo(270, 0); expect(wayTo(plan, { x: 3, y: 2.5 }, 'middle')).toBeCloseTo(90, 0); expect(wayTo(plan, { x: 3, y: 2.5 }, 'none')).toBeNull() })
  it('without a direction, only what is next to it', () => {
    const s = see(eye(1, 3, null))
    expect([s.west, s.middle, s.neighbour]).toEqual(['near', 'near', undefined])
  })
  it('with map coordinates it is the same to the millimetre', () => {
    const far = houseOf(ROOM.map((b) => ({ ...b, from: [b.from[0] + 430000, b.from[1] + 4582000, b.from[2]], to: [b.to[0] + 430000, b.to[1] + 4582000, b.to[2]] }))), p = planOf(far, ground), s = sightOf(p, { ...eye(2, 2.5, 90), at: { x: 430002, y: 4582002.5 } })
    expect([s.get('middle')!.sight, s.get('middle')!.metres.toFixed(3)]).toEqual(['seen', '4.000'])
  })
  it('two disciplines are one plan, although one draws the floor eight centimetres lower', () => {
    const inside = houseOf(ROOM.filter((b) => b.g === 'middle').map((b) => ({ ...b, s: 'Level 0', z: -0.08 }))), outside = houseOf([...ROOM.filter((b) => b.g !== 'middle'), { g: 'upper', from: [0, 0, 3], to: [10, 0.2, 6], s: 'First', z: 3 }])
    const floors = floorsOf([storeysOf(inside), storeysOf(outside)])
    expect(floors.map((f) => [f.name, f.of.map((s) => s?.z ?? null)])).toEqual([['Ground', [-0.08, 0]], ['First', [null, 3]]])
    const one = joinPlans(floors[0], [{ d: 'int', plan: planOf(inside, floors[0].of[0]!) }, { d: 'arc', plan: planOf(outside, floors[0].of[1]!) }]), s = sightOf(one, eye(2, 2.5, 90))
    // With the outside alone, the photo would see the east wall through the one of inside.
    expect([s.get('middle')?.sight, s.get('window'), one.elements.find((e) => e.g === 'middle')?.d]).toEqual(['seen', undefined, 'int'])
    expect(sightOf(planOf(outside, floors[0].of[1]!), eye(2, 2.5, 90)).has('window')).toBe(true)
  })
  it('a storey with nothing standing says it, and shows where it is', () => {
    const flat = houseOf([{ g: 'roof', c: 'IFCSLAB', from: [0, 0, 9], to: [4, 4, 9.3], s: 'Roof', z: 9 }]), p = planOf(flat, storeysOf(flat)[0])
    expect([p.cut, boundsOf(p), sightOf(p, eye(1, 1, 0)).size]).toEqual([null, { x0: 0, y0: 0, x1: 4, y1: 4 }, 0])
  })
  it('a bridge has no storeys, and its plan has its supports and its deck, each with the part it is of', () => {
    const boxes = [{ g: 'pier', c: 'IFCCOLUMN', from: [10, 1, 0], to: [12, 3, 8] }, { g: 'deck', c: 'IFCSLAB', from: [0, 0, 8], to: [30, 4, 8.4] }, { g: 'rail', c: 'IFCRAILING', from: [0, 0, 8.4], to: [30, 0.1, 9.5] }] as const
    const house = houseOf(boxes.map((b) => ({ ...b, from: [...b.from] as [number, number, number], to: [...b.to] as [number, number, number], s: '', z: null }))); Object.assign(house.elements[0], { part: 'P01', pk: 'PIER' }); Object.assign(house.elements[2], { k: 'EXPANSIONJOINT' }); for (const e of house.elements) e.of = 'Puente'
    expect(storeysOf(house)).toEqual([]); const w = wholeOf(house)!
    expect([w.storey, w.plan.elements.map((e) => [e.g, e.part])]).toEqual([{ key: 'Puente', name: 'Puente', z: expect.closeTo(8.4, 5), n: 3 }, [['pier', 'P01'], ['deck', undefined], ['rail', undefined]]])
    expect(w.plan.elements.map((e) => [e.k, e.pk])).toEqual([[undefined, 'PIER'], [undefined, undefined], ['EXPANSIONJOINT', undefined]])
    expect(boundsOf(w.plan)).toEqual({ x0: 0, y0: 0, x1: 30, y1: 4 }); expect(boundsOf(w.plan, (e) => e.g === 'pier')).toEqual({ x0: 10, y0: 1, x1: 12, y1: 3 })
    // Everything is on it, whatever it has over it: a photo is not said to see any of it.
    expect(sightOf(w.plan, eye(5, 2, 90)).size).toBe(0)
    for (const e of house.elements) delete e.of; expect(wholeOf(house)!.storey).toMatchObject({ key: WHOLE, name: '' }); expect(wholeOf(houseOf([]))).toBeNull()
  })
  it('a deck that slopes is all of it, and what stands has its section', () => {
    // 20 m long, it goes up one metre, 0.2 thick: its middle height cuts only a strip of it.
    const top = [[0, 0.2, 0], [20, 1.2, 0], [20, 1.2, -4], [0, 0.2, -4]], low = top.map(([x, y, z]) => [x, y - 0.2, z]), f = (a: number[], b: number[], c: number[]): number[] => [...a, ...b, ...c], out: number[] = []
    fromAbove(Float32Array.from([...f(top[0], top[1], top[2]), ...f(top[0], top[2], top[3]), ...f(low[0], low[2], low[1]), ...f(low[0], low[3], low[2])]), out)
    expect(out.length / 4).toBe(4); const xs = out.filter((_, i) => i % 2 === 0), ys = out.filter((_, i) => i % 2); expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([0, 20, 0, 4])
    const none: number[] = []; fromAbove(Float32Array.from([0, 0, 0, 5, 0, 0, 5, 3, 0]), none); expect(none).toEqual([])
  })
  it('the camera of the model stands there and looks there', () => {
    const c = cameraOf({ x: 2, y: 2.5 }, 90, { v: 50 }, { z: 3 })
    expect(c.eye).toEqual([2, 4.6, -2.5])
    expect([c.target[0] - c.eye[0], c.target[1] - c.eye[1], c.target[2] - c.eye[2]].map((v) => Math.round(v * 100) / 100 + 0)).toEqual([5, 0, 0])
    expect(cameraOf({ x: 0, y: 0 }, 0, { v: 50 }, { z: 0 }).target[2]).toBeCloseTo(-5, 6)
  })
})

describe('a copy to give away', () => {
  it('covers from any corner, never leaves an edge showing, and a click is nothing', () => {
    expect(coverOf(0.5, 0.6, 0.2, 0.1)).toEqual({ x0: 0.2, y0: 0.1, x1: 0.5, y1: 0.6 }); expect(coverOf(0.5, 0.5, 0.501, 0.9)).toBeNull(); expect(coverOf(-1, 0.5, 2, 3)).toEqual({ x0: 0, y0: 0.5, x1: 1, y1: 1 })
    expect(boxOf({ x0: 0.101, y0: 0.101, x1: 0.199, y1: 0.199 }, 100, 100)).toEqual([10, 10, 10, 10])
  })
})

describe('a photo made here', () => {
  it('says its hour, its place and its direction, and our own reader reads them back', async () => {
    const at = new Date(2026, 11, 24, 10, 31, 5), out = new Uint8Array(await (await stamped(new Blob([jpeg({ size: [800, 600] }) as BlobPart]), { at, place: { lat: -33.9249, lon: 18.4241, errorM: 7.5 }, look: 271.25 })).arrayBuffer()), r = readPhoto(out)
    expect(r).toMatchObject({ at: '2026-12-24T10:31:05', look: { deg: 271.25, north: 'magnetic' }, place: { errorM: 7.5 } }); expect(r.zone).toMatch(/^[+-]\d\d:\d\d$/)
    expect(r.place!.lat).toBeCloseTo(-33.9249, 6); expect(r.place!.lon).toBeCloseTo(18.4241, 6)
    expect(readPhoto(new Uint8Array(await (await stamped(new Blob([jpeg({}) as BlobPart]), { at, place: null, look: null })).arrayBuffer()))).toMatchObject({ place: null, look: null })
  })
  it('knows where the camera at the back looks, held upright, lying or tilted, and not to the floor', () => {
    expect([headingOf(0, 90, 0), headingOf(90, 90, 0), headingOf(270, 90, 0), headingOf(180, 70, 0)].map((v) => Math.round(v!) % 360)).toEqual([0, 270, 90, 180])
    expect(headingOf(40, 5, 0)).toBeNull()
  })
  it('one that repeats another takes its place only if a person had put it', () => {
    const put: Said[] = [{ ...by, what: 'where', value: { x: 1, y: 2 }, d: 'v1', margin: 0.5 }, { ...by, what: 'look', value: 90, margin: 10 }, { ...by, what: 'storey', value: 'G', how: 'by-hand' }], again = proof({}, repeats(proof({}, put)).map((x) => ({ ...by, ...x }) as Said))
    expect([whereOf(again, null), lookOf(again, null)]).toMatchObject([{ value: { x: 1, y: 2 }, how: 'repeated', margin: 1 }, { value: 90, how: 'repeated', margin: 15 }])
    expect(repeats(proof({ place: { lat: 41, lon: 2, errorM: 5 } })).map((x) => x.what)).toEqual(['link'])
  })
})

describe('what the exam of 24 December found', () => {
  it('a photo two kilometres away is not two thousand', () => { expect([metres(1994.9, 'es'), metres(116, 'es'), metres(7_455_469, 'en')]).toEqual(['2 km', '116 m', '7,455 km']) })
  it('a clock that its own satellites contradict', () => {
    const at = '2026-12-14T10:31:05', w = (gpsAt: string, zone: string | null) => clockWrong({ read: { ...NOTHING, at, gpsAt, zone } })
    expect(w('2026-12-14T08:31:00Z', '+01:00')).toEqual({ by: 3605 })
    expect(w('2026-12-14T09:31:00Z', '+01:00')).toBeNull(); expect(w('2026-12-14T09:31:00Z', null)).toBeNull()
    expect(w('2026-12-12T09:31:00Z', null)).toEqual({ by: null })
  })
  it('by what it is inside, not by its name', () => {
    const b = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0))
    expect([b('\xff\xd8\xff\xe0'), b('\x89PNG\r\n'), b('RIFF1234WEBPVP8 '), b('\0\0\0\x18ftypheic'), b('\xff\xd8'), b(''), b('Esto no es una foto')].map(looksLikePhoto)).toEqual([true, true, true, true, false, false, false])
  })
  it('hours, minutes and days', () => expect([spanText(3605, 'es'), spanText(7300, 'es'), spanText(172_800, 'es')]).toEqual(['60 minutos', '2 horas', '2 días']))
})
