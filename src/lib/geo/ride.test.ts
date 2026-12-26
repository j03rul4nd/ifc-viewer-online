import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildFeaturesQuery, parseOsmFeatures } from './osm-features'
import { runToEnd } from './steps'
import { rideHeightM, rideTagsOf } from './ride-tags'
import { crossingsOf, joinRideWays, planRide, type P, type RideWay } from './ride-line'
import { CLEAR_M, IN_LOOP, racing, solveCircuits, type CircuitInput } from './ride-circuit'
import { slideFallM, slideKind, slideTrack } from './ride-slides'
import { rideSteps } from './ride-layer'
import { builtThing } from './map-object-built'

const LAT = 48, LON = 11, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 110_574
const at = (p: P): { lat: number; lon: number } => ({ lat: LAT + p.y / KY, lon: LON + p.x / KX })
let ids = 1
const way = (pts: P[], tags: Record<string, string>): object => ({ type: 'way', id: ids++, tags, geometry: pts.map(at) })
const node = (p: P, tags: Record<string, string>): object => ({ type: 'node', id: ids++, tags, ...at(p) })
const layer = (elements: object[]): THREE.Group | null => runToEnd(rideSteps(parseOsmFeatures({ elements }), { anchorLat: LAT, anchorLon: LON }))
const box = (x: number, y: number, w: number, h: number): P[] => [{ x: x - w / 2, y: y - h / 2 }, { x: x + w / 2, y: y - h / 2 }, { x: x + w / 2, y: y + h / 2 }, { x: x - w / 2, y: y + h / 2 }, { x: x - w / 2, y: y - h / 2 }]

/** An eight 240 m long that crosses itself in its middle, its first point at the bottom of the left bow. */
const EIGHT: P[] = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * 2 * Math.PI; return { x: 120 * Math.sin(a), y: 55 * Math.sin(2 * a) } })
const ring = [...EIGHT, EIGHT[0]]
const track = (pts: P[], more: Partial<RideWay['ride']> = {}): RideWay => ({ id: `w${ids++}`, pts, ride: { form: 'coaster', ...more } })
const input = (ways: RideWay[], more: Partial<CircuitInput> = {}): CircuitInput => { const chain = joinRideWays(ways)[0]; return { chain, plan: planRide(chain), wood: false, groundAt: () => 0, ...more } }

describe('what the map says of a ride', () => {
  it('reads tracks, slides and the rides whose shape follows from the word', () => {
    expect(rideTagsOf({ roller_coaster: 'track', layer: '2', material: 'wood' }, 'way')).toMatchObject({ form: 'coaster', layer: 2, wood: true })
    expect(rideTagsOf({ attraction: 'water_slide', water_slide: 'speed_slide', covered: 'yes', colour: 'red' }, 'way')).toMatchObject({ form: 'slide', slide: 'speed', covered: true })
    expect(rideTagsOf({ attraction: 'big_wheel' }, 'node')?.form).toBe('wheel')
    expect(rideTagsOf({ attraction: 'carousel', building: 'yes' }, 'way')?.form).toBe('carousel')
  })
  it('leaves alone what nobody described', () => {
    for (const t of [{ attraction: 'amusement_ride', building: 'yes' }, { attraction: 'animal' }, { attraction: 'maze' }, { tourism: 'theme_park' }, { attraction: 'roller_coaster', building: 'yes' }] as Record<string, string>[]) expect(rideTagsOf(t, 'way')).toBeNull()
    expect(rideTagsOf({ roller_coaster: 'track', indoor: 'yes' }, 'way')).toBeNull()
  })
  it('takes a height only from a tag that is one', () => {
    expect(rideHeightM({ height: '45 m' })).toBe(45)
    expect(rideHeightM({ roller_coaster: 'track', maxheight: '8.5' })).toBe(8.5)
    expect(rideHeightM({ maxheight: '4' })).toBeUndefined()
  })
  it('is asked for in the one query', () => {
    const q = buildFeaturesQuery({ south: 1, west: 1, north: 1.01, east: 1.01 })
    expect(q).toContain('way["roller_coaster"~"^(track|station)$"]')
    expect(q.match(/out:json/g)).toHaveLength(1)
  })
})

describe('a circuit in pieces', () => {
  it('joins them whatever their order, and rides the way most of it is drawn', () => {
    const pieces = [track(ring.slice(20, 41)), track(ring.slice(0, 21)), track([...ring.slice(40, 61)].reverse())]
    const [c, ...rest] = joinRideWays(pieces)
    expect(rest).toHaveLength(0)
    expect(c.closed).toBe(true)
    expect(c.ways).toHaveLength(3)
    const p = planRide(c)
    expect(p.lengthM).toBeCloseTo(planRide(joinRideWays([track(ring)])[0]).lengthM, -1)
    // Counter to the reversed third of it: x grows out of the start.
    const i = p.pts.findIndex((q) => Math.hypot(q.x, q.y) < 1.5)
    expect(i).toBeGreaterThanOrEqual(0)
  })
  it('keeps an open line open', () => { expect(joinRideWays([track(ring.slice(0, 30)), track(ring.slice(29, 40))]).map((c) => c.closed)).toEqual([false]) })
})

describe('how high it goes', () => {
  it('stays over the ground, tops out once and clears itself where it crosses', () => {
    const ground = (x: number): number => x * 0.04
    const c = input([track(ring)], { groundAt: ground }), [t] = solveCircuits([c])
    for (const p of t.pos) expect(p[2] - ground(p[0])).toBeGreaterThan(0.95)
    expect(t.topM).toBeGreaterThan(12)
    const [x] = crossingsOf([{ pts: t.pos.map((p) => ({ x: p[0], y: p[1] })), closed: true }])
    expect(Math.abs(t.pos[x.a][2] - t.pos[x.b][2])).toBeGreaterThan(CLEAR_M - 0.7)
  })
  it('puts on top the pass the map puts on top', () => {
    for (const [first, second] of [[1, 0], [0, 1]]) {
      // The crossing is the middle: passed at the start of the line and half way.
      const c = input([track(ring.slice(10, 26)), track(ring.slice(25, 36), { layer: second }), track(ring.slice(35, 51)), track([...ring.slice(50, 60), ...ring.slice(0, 11)], { layer: first })]), [t] = solveCircuits([c])
      const mid = t.pos.map((p, i) => ({ i, d: Math.hypot(p[0], p[1]) })).filter((q) => q.d < 2), high = mid.reduce((a, b) => (t.pos[b.i][2] > t.pos[a.i][2] ? b : a))
      expect(c.chain.ways[t.of[high.i]].ride.layer).toBe(1)
    }
  })
  it('takes a tagged height as it is', () => { expect(solveCircuits([input([track(ring)], { heightM: 31 })])[0].topM).toBeCloseTo(31, 0) })
  it('gives its height over the ground below, not over the foot of the hill', () => {
    const hill = (x: number): number => 60 + x * 0.1, [t] = solveCircuits([input([track(ring)], { groundAt: hill, heightM: 20 })])
    expect(t.topM).toBeGreaterThan(18); expect(t.topM).toBeLessThan(26)
  })
  it('makes a loop where the line doubles back on itself, and nowhere else', () => {
    // A long oval, with a fold of fourteen metres in its far straight.
    const oval: P[] = [...Array.from({ length: 16 }, (_, i) => ({ x: -150 + i * 20, y: 0 })), { x: 170, y: 15 }, { x: 178, y: 35 }, { x: 170, y: 55 }, { x: 150, y: 70 }]
    const back = (fold: boolean): P[] => [...oval, { x: 60, y: 70 }, ...(fold ? [{ x: 23, y: 70 }, { x: 23, y: 71 }, { x: 37, y: 71.2 }, { x: 37, y: 72.2 }] : []), { x: -20, y: 72 }, { x: -150, y: 70 }, { x: -170, y: 55 }, { x: -178, y: 35 }, { x: -170, y: 15 }, { x: -150, y: 0 }]
    const [plain] = solveCircuits([input([track(back(false))])]), [looped] = solveCircuits([input([track(back(true))])])
    expect(plain.up.every((u) => u[2] > 0.2)).toBe(true)
    expect(looped.up.some((u) => u[2] < -0.9)).toBe(true)
    looped.up.forEach((u, i) => { if (u[2] < -0.5) expect(looped.flags.slice(Math.max(0, i - 14), i + 14).some((f) => f & IN_LOOP)).toBe(true) })
    // Riders never leave the line: no jump between two points.
    for (const t of [plain, looped]) t.pos.forEach((p, i) => { const q = t.pos[(i + 1) % t.pos.length]; expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeLessThan(3.2) })
  })
  it('sees two circuits that race', () => {
    const off = (d: number): P[] => ring.map((p, i) => { const q = ring[(i + 1) % 60], l = Math.hypot(q.x - p.x, q.y - p.y) || 1; return { x: p.x - ((q.y - p.y) / l) * d, y: p.y + ((q.x - p.x) / l) * d } })
    const plan = (pts: P[]): ReturnType<typeof planRide> => planRide(joinRideWays([track([...pts.slice(0, 60), pts[0]])])[0])
    expect(racing(plan(ring), plan(off(3)))).toBe(true)
    expect(racing(plan(ring), plan(off(30)))).toBe(false)
  })
})

describe('a water slide', () => {
  const winding = planRide(joinRideWays([{ ...track(Array.from({ length: 40 }, (_, i) => ({ x: i * 2, y: 9 * Math.sin(i / 4) }))), ride: { form: 'slide' } }])[0])
  it('is higher the straighter it is', () => {
    const straight = planRide(joinRideWays([track([{ x: 0, y: 0 }, { x: 80, y: 0 }])])[0])
    expect(slideKind(undefined, straight)).toBe('racer')
    expect(slideKind(undefined, winding)).toBe('body')
    expect(slideFallM('speed', 80)).toBeGreaterThan(slideFallM('body', 80))
  })
  it('only goes down', () => {
    const t = slideTrack({ plan: winding, kind: 'body', tone: [1, 1, 1], tube: [], fallM: 9 }, 9.4, 0.4)
    expect(t.pos[0][2]).toBeCloseTo(9.4); expect(t.pos[t.pos.length - 1][2]).toBeCloseTo(0.4)
    for (let i = 1; i < t.pos.length; i++) expect(t.pos[i][2]).toBeLessThanOrEqual(t.pos[i - 1][2] + 1e-9)
  })
})

describe('the park as built', () => {
  const house = { building: 'yes' }
  const park = [
    way(ring, { roller_coaster: 'track' }), way(box(0, 0, 26, 40), { ...house, attraction: 'roller_coaster' }), way(box(200, 0, 8, 6), { ...house, 'building:levels': '4' }), way([{ x: 203, y: 0 }, { x: 240, y: 6 }, { x: 280, y: 0 }], { attraction: 'water_slide' }),
    way(box(0, 200, 20, 20), house), node({ x: 200, y: 200 }, { attraction: 'big_wheel', height: '50' }), way(box(260, 200, 12, 12), { attraction: 'carousel', building: 'yes' }), way([{ x: -140, y: 30 }, { x: 140, y: 30 }], { highway: 'footway' }),
  ]
  const f = parseOsmFeatures({ elements: park })
  it('turns the houses that rides run through into stations and towers, and no others', () => {
    expect(f.filter((q) => q.kind === 'building')).toHaveLength(1)
    expect(f.flatMap((q) => (q.style.infra?.ride ? [q.style.infra.ride.form] : [])).sort()).toEqual(['carousel', 'coaster', 'slide', 'slideTower', 'station', 'wheel'])
  })
  it('reads the outline of a station as its building, not as a track', () => {
    const of = (more: Record<string, string>): string[] => parseOsmFeatures({ elements: [way(ring, { roller_coaster: 'track' }), way(box(0, 0, 26, 40), { roller_coaster: 'station', ...more })] }).map((q) => q.style.infra?.ride?.form ?? q.kind)
    expect(of(house)).toEqual(['coaster', 'station']); expect(of({})).toEqual(['coaster', 'station'])
    expect(parseOsmFeatures({ elements: [way(box(0, 0, 26, 40), { roller_coaster: 'station' })] }).filter((q) => q.style.infra)).toEqual([])
  })
  const g = layer(park)!
  it('builds whole meshes that face outwards, and few of them', () => {
    let draws = 0, bad = 0, inside = 0
    g.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      draws++
      const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal'), ix = m.geometry.getIndex()!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3()
      for (let i = 0; i < ix.count; i += 3) {
        a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)).sub(a); c.fromBufferAttribute(p, ix.getX(i + 2)).sub(a); v.fromBufferAttribute(n, ix.getX(i)).add(new THREE.Vector3().fromBufferAttribute(n, ix.getX(i + 1)))
        const d = b.cross(c)
        if (!Number.isFinite(d.x + d.y + d.z)) bad++
        else if (d.length() > 1e-7 && d.dot(v) < 0) inside++
      }
    })
    expect(bad).toBe(0); expect(inside).toBe(0); expect(draws).toBeLessThan(24)
    expect(g.userData.estimated).toContain('not measured')
  })
  it('says which heights are the map\'s and which are worked out', () => {
    const own = parseOsmFeatures({ elements: park })
    runToEnd(rideSteps(own, { anchorLat: LAT, anchorLon: LON }))
    const of = (form: string): ReturnType<typeof builtThing> => builtThing(own.find((q) => q.style.infra?.ride?.form === form)!)
    expect(of('wheel')).toMatchObject({ type: 'bigWheel', h: 50, tagged: true })
    expect(of('coaster')).toMatchObject({ type: 'rollerCoaster', form: 'line', tagged: false, solved: true })
    expect(of('slideTower')).toMatchObject({ h: 12, solved: true })
  })
  it('ends a slide on the water of its pool, not on the bottom', () => {
    const own = parseOsmFeatures({ elements: park }), built = runToEnd(rideSteps(own, { anchorLat: LAT, anchorLon: LON }, (x) => (x > 270 ? { z: 0.9, wet: true } : null)))!
    const p = (built.getObjectByName('osm-ride-steel') as THREE.Mesh).geometry.getAttribute('position')
    let low = Infinity
    for (let i = 0; i < p.count; i++) if (p.getX(i) > 279 && p.getY(i) < 20) low = Math.min(low, p.getZ(i))
    expect(low).toBeGreaterThan(0.85); expect(low).toBeLessThan(1.1)
  })
  it('goes over the railway it crosses, and stands beside it', () => {
    const rail = way([{ x: 60, y: -150 }, { x: 60, y: 150 }], { railway: 'narrow_gauge' }), p = layer([way(ring, { roller_coaster: 'track' }), rail])!.getObjectByName('osm-ride-steel') as THREE.Mesh, pos = p.geometry.getAttribute('position')
    let low = Infinity
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getX(i) - 60) < 1.2) low = Math.min(low, pos.getZ(i))
    expect(low).toBeGreaterThan(3)
  })
  it('costs a city without rides nothing', () => { expect(layer([way(box(0, 0, 20, 20), house)])).toBeNull() })
})
