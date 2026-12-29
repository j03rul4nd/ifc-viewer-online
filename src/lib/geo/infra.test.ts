import { describe, expect, it } from 'vitest'
import { infraOf, megawatts, voltageKV } from './infra-tags'
import { buildFeaturesQuery, parseOsmFeatures } from './osm-features'
import { planPowerLines } from './power-lines'
import { streetDirectionSteps } from './power-poles'
import { turbineSize, prevailingWindDeg } from './wind-turbine'
import { infraLayerSteps } from './infra-layer'
import { runToEnd } from './steps'
import { damFootprint, damSurfaceM, planDam, underDams } from './dam-plan'
import { damSteps } from './dam-mesh'
import { monumentGeometry, monumentShape } from './monument-shapes'
import { planSolar, solarRow } from './solar-field'
import { planYard } from './power-yard'
import { tankRoof } from './industrial-tanks'
import type * as THREE from 'three'

const LAT = 41.4, LON = 2.2
const KY = 111_320, KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const at = (x: number, y: number): { lat: number; lon: number } => ({ lat: LAT + y / KY, lon: LON + x / KX })
const local = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: (p.lon - LON) * KX, y: (p.lat - LAT) * KY })

/** A line of towers every 300 m. */
function line(tags: Record<string, string>, tower: Record<string, string> = {}, xs = [0, 300, 600, 900]): unknown {
  return { elements: [
    { type: 'way', id: 1, tags: { power: 'line', ...tags }, geometry: xs.map((x) => at(x, 0)) },
    ...xs.map((x, i) => ({ type: 'node', id: 10 + i, ...at(x, 0), tags: { power: 'tower', ...tower } })),
  ] }
}

describe('what the tags say', () => {
  it('reads voltages and powers', () => {
    expect(voltageKV('220000;110000')).toBe(220)
    expect(voltageKV('hv')).toBeUndefined()
    expect(megawatts('2.3 MW')).toBeCloseTo(2.3)
    expect(megawatts('850 kW')).toBeCloseTo(0.85)
    expect(megawatts('yes')).toBeUndefined()
  })
  it('leaves out what is buried, on a roof, or a building', () => {
    expect(infraOf({ power: 'line', location: 'underground' }, 'way')).toBeNull()
    expect(infraOf({ power: 'cable' }, 'way')).toBeNull()
    expect(infraOf({ power: 'substation', building: 'yes' }, 'way')).toBeNull()
    expect(infraOf({ power: 'generator', 'generator:source': 'solar', location: 'roof' }, 'way')).toBeNull()
    expect(infraOf({ man_made: 'pipeline', location: 'underground' }, 'way')).toBeNull()
    expect(infraOf({ man_made: 'mast', 'tower:type': 'lighting' }, 'node')).toBeNull()
  })
  it('is asked for in the one query', () => {
    const q = buildFeaturesQuery({ south: 41, west: 2, north: 41.01, east: 2.01 })
    expect(q).toContain('node["power"~"^(tower|pole|portal|transformer)$"]')
    expect(q).toContain('"generator:source"="wind"')
  })
  it('keeps the wall of a substation as a wall', () => {
    const ring = [at(0, 0), at(60, 0), at(60, 40), at(0, 40), at(0, 0)]
    const f = parseOsmFeatures({ elements: [{ type: 'way', id: 5, tags: { power: 'substation', barrier: 'wall', voltage: '220000' }, geometry: ring }] })
    expect(f.map((x) => x.kind).sort()).toEqual(['barrier', 'furniture'])
    expect(new Set(f.map((x) => x.id)).size).toBe(2)
  })
})

describe('an overhead line', () => {
  const plan = (json: unknown, groundZ = (_x: number, _y: number): number => 0, roofM?: (x: number, y: number) => number) =>
    planPowerLines(parseOsmFeatures(json), local, { groundZ, roofM }, { lat: LAT, lon: LON })

  it('stands a support at every point and says its height is a guess', () => {
    const p = plan(line({ voltage: '220000', cables: '6' }))
    expect(p.supports).toHaveLength(4)
    expect(p.supports.every((s) => s.estimated)).toBe(true)
    expect(p.supports[1].heightM).toBeGreaterThan(35)
    expect(p.spans).toBe(3)
  })
  it('believes a tagged height', () => {
    const p = plan(line({ voltage: '220000' }, { height: '52' }))
    expect(p.supports[0]).toMatchObject({ heightM: 52, estimated: false })
  })
  it('hangs the wires between the arms and never on the ground', () => {
    const p = plan(line({ voltage: '220000', cables: '6' }))
    for (const w of p.wires) for (const q of w.line) expect(q[2]).toBeGreaterThan(7)
    const mid = p.wires[0].line[Math.floor(p.wires[0].line.length / 2)][2]
    expect(mid).toBeLessThan(Math.min(p.wires[0].line[0][2], p.wires[0].line[p.wires[0].line.length - 1][2]))
  })
  it('does not cross the wires of the two sides', () => {
    const p = plan(line({ voltage: '220000', cables: '6' }))
    for (const w of p.wires) { const s = w.line.map((q) => Math.sign(Math.round(q[1] * 10))); expect(new Set(s.filter((v) => v !== 0)).size).toBeLessThanOrEqual(1) }
  })
  it('clears a hill and a roof on the way', () => {
    const hill = (x: number): number => 22 * Math.exp(-(((x - 450) / 60) ** 2))
    const p = plan(line({ voltage: '220000', cables: '6' }), hill, (x) => (Math.abs(x - 150) < 20 ? 15 : 0))
    for (const w of p.wires) for (const q of w.line) if (q[0] > 5 && q[0] < 895) {
      expect(q[2] - hill(q[0])).toBeGreaterThan(6)
      if (Math.abs(q[0] - 150) < 20) expect(q[2]).toBeGreaterThan(18)
    }
  })
  it('holds a corner with strings in line with the wires, joined under the arm', () => {
    const json = line({ voltage: '132000', cables: '3' }) as { elements: Array<{ geometry?: unknown[] }> }
    json.elements[0].geometry = [at(0, 0), at(300, 0), at(500, 200)]
    const p = plan(json)
    expect(p.supports[1].strain).toBe(true)
    // Three wires, two spans, one loop each at the corner and the earth wires.
    expect(p.wires).toHaveLength(3 * 2 + 3 + 2)
  })
  it('draws two circuits on the same towers once', () => {
    const json = line({ voltage: '132000', cables: '3' }) as { elements: Array<Record<string, unknown>> }
    json.elements.push({ ...json.elements[0], id: 2 })
    const p = plan(json)
    expect(p.spans).toBe(3)
    expect(p.supports[0].shape.holds).toHaveLength(6)
  })
})

describe('poles whose wires nobody mapped', () => {
  it('stand across their street with no wire made up between them, and keep the lamp of one', () => {
    const pole = (id: number, x: number, y: number, more = {}): unknown => ({ type: 'node', id, ...at(x, y), tags: { power: 'pole', ...more } })
    const f = parseOsmFeatures({ elements: [
      { type: 'way', id: 1, tags: { highway: 'residential' }, geometry: [at(-20, 0), at(120, 0)] },
      pole(2, 0, 3, { highway: 'street_lamp' }), pole(3, 30, 3.4), pole(4, 60, 3), pole(5, 30, -4), pole(6, 118, 3),
    ] })
    expect(f.filter((x) => x.id.startsWith('n2')).map((x) => x.id).sort()).toEqual(['n2', 'n2#infra'])
    const along = runToEnd(streetDirectionSteps(f, local))
    const p = planPowerLines(f, local, { groundZ: () => 0, along }, { lat: LAT, lon: LON })
    expect(p.supports).toHaveLength(5)
    expect(p.wires).toHaveLength(0)
    expect(Math.abs(along(local(f.find((x) => x.id === 'n3')!.point!))!.x)).toBeCloseTo(1, 3)
  })
})

describe('a wind turbine', () => {
  it('takes its size from its power when nobody tagged one', () => {
    expect(turbineSize({ mw: 2.3 }).rotorM).toBeCloseTo(92.5, 0)
    expect(turbineSize({ mw: 2.3 }).estimated).toBe(true)
    expect(turbineSize({ hubM: 65, rotorM: 93 })).toEqual({ hubM: 65, rotorM: 93, estimated: false })
    // `height` as the tip: the hub is half a rotor below.
    expect(turbineSize({ heightM: 125, rotorM: 90 }).hubM).toBeCloseTo(80)
  })
  it('faces the westerlies in the middle latitudes', () => { expect(prevailingWindDeg(55)).toBe(240) })
})

it('builds everything there is in one pass', () => {
  const json = line({ voltage: '220000', cables: '6' }) as { elements: unknown[] }
  json.elements.push({ type: 'node', id: 50, ...at(0, 200), tags: { power: 'generator', 'generator:source': 'wind' } })
  const out = runToEnd(infraLayerSteps(parseOsmFeatures(json), { anchorLat: LAT, anchorLon: LON })) as THREE.Object3D[]
  expect(out.map((o) => o.name)).toEqual(['osm-power-lines', 'osm-wind-turbines'])
  let bad = 0
  for (const o of out) o.traverse((m) => { const p = (m as THREE.Mesh).geometry?.getAttribute('position'); if (p) for (const v of p.array as Float32Array) if (!Number.isFinite(v)) bad++ })
  expect(bad).toBe(0)
})

it('keeps what is seen from kilometres away at the simple level, and leaves out the rest', () => {
  const json = line({ voltage: '220000', cables: '6' }) as { elements: unknown[] }
  json.elements.push({ type: 'node', id: 50, ...at(0, 200), tags: { power: 'generator', 'generator:source': 'wind' } },
    { type: 'way', id: 51, tags: { leisure: 'swimming_pool' }, geometry: [at(300, 0), at(310, 0), at(310, 6), at(300, 6), at(300, 0)] })
  const all = parseOsmFeatures(json), names = (quality: string) => (runToEnd(infraLayerSteps(all, { anchorLat: LAT, anchorLon: LON, quality } as never)) as THREE.Object3D[]).map((o) => o.name)
  expect(names('simple')).toEqual(['osm-power-lines', 'osm-wind-turbines'])
  expect(names('detailed').length).toBeGreaterThan(2)
})

describe('a dam', () => {
  /** A valley running south: a lake at 100 m north of y = 0, the river at 60 m south of it. */
  const ground = (x: number, y: number): number => (Math.abs(x) > 90 ? 120 : y > 0 ? 100 : Math.max(60, 100 + y * 1.1))
  const wet = (x: number, y: number): boolean => Math.abs(x) <= 90 && y > 4
  const crest = Array.from({ length: 19 }, (_, i) => ({ x: -90 + i * 10, y: 0 }))

  it('falls away from the lake whichever way its line was drawn', () => {
    for (const line of [crest, [...crest].reverse()]) {
      const p = planDam('w1', { dam: 'gravity' }, line, false, { groundM: ground, wet })!
      expect(p.stations[20].ny).toBeCloseTo(-1)
      expect(p.crestM).toBeGreaterThan(101)
      const mid = p.stations[Math.floor(p.stations.length / 2)]
      expect(p.crestM - mid.footM).toBeGreaterThan(22)
      expect(damSurfaceM(p, mid, 0)).toBe(p.crestM)
      expect(damSurfaceM(p, mid, mid.reachM)).toBeCloseTo(mid.footM)
    }
  })
  it('reads the lake side of an outline, and an arch from its bow', () => {
    // A ring: bowed north against the lake, 50 m thick.
    const top = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (0.15 + (0.7 * i) / 12); return { x: 100 * Math.cos(a), y: 100 * Math.sin(a) - 70 } })
    const low = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (0.85 - (0.7 * i) / 12); return { x: 55 * Math.cos(a), y: 55 * Math.sin(a) - 70 } })
    const p = planDam('w2', {}, [...top, ...low, top[0]], true, { groundM: (x, y) => (Math.hypot(x, y + 70) > 98 ? 160 : 60), wet: (x, y) => Math.hypot(x, y + 70) > 101 && y > -30 })!
    expect(p.type).toBe('arch')
    expect(p.heldM).toBe(160)
    const mid = p.stations[Math.floor(p.stations.length / 2)]
    expect(mid.ny).toBeLessThan(-0.95)
    expect(mid.reachM).toBeGreaterThan(35)
    expect(mid.footM).toBeCloseTo(60, 0)
  })
  it('is as wide as the road it carries, and stands under it when its line was drawn along a parapet', () => {
    const y = crest[0].y, plan = (off: number) => planDam('w1', { dam: 'gravity' }, crest, false, { groundM: ground, wet, road: { pts: Array.from({ length: 12 }, (_, i) => ({ x: crest[0].x + ((crest[crest.length - 1].x - crest[0].x) * (i + 3)) / 18, y: y + off })), halfM: 3 } })!
    for (const off of [0, -5]) {
      const p = plan(off), s = p.stations[20]
      expect(p.widthM).toBeCloseTo(12.4, 0)
      expect(s.y + (s.ny * p.widthM) / 2).toBeCloseTo(y + off, 0)
    }
  })
  it('cuts the relief only behind its own face', () => {
    const p = planDam('w1', { dam: 'gravity' }, crest, false, { groundM: ground, wet })!
    for (const q of damFootprint(p)) {
      const s = p.stations.reduce((a, b) => (Math.hypot(b.x - q.x, b.y - q.y) < Math.hypot(a.x - q.x, a.y - q.y) ? b : a)), d = (q.x - s.x) * s.nx + (q.y - s.y) * s.ny
      expect(d).toBeGreaterThan(0); expect(d).toBeLessThan(s.reachM - 1)
    }
  })
  it('keeps the ground inside its body, and the road on its crest', () => {
    const p = planDam('w1', { dam: 'gravity' }, crest, false, { groundM: ground, wet })!, under = underDams([p])!, mid = p.stations[Math.floor(p.stations.length / 2)]
    const at = (d: number): number => under(mid.x + mid.nx * d, mid.y + mid.ny * d, 101)
    expect(at(p.widthM / 2)).toBeCloseTo(p.crestM, 0)
    for (let d = p.widthM + 1; d < mid.reachM - 1; d += 2) expect(at(d)).toBeLessThan(damSurfaceM(p, mid, d))
    expect(under(500, 500, 12)).toBe(12)
  })
  /** The same valley as elevation tiles give it: the wall a ramp of 70 m, bulging over the crest. */
  const smeared = (x: number, y: number): number => (Math.abs(x) > 90 ? 120 : y > 0 ? 100 : y > -70 ? Math.max(40, 104 + y * 0.92) : 40)
  it('stands on the floor of the valley and not on the smear of itself', () => {
    const p = planDam('w1', { dam: 'gravity' }, crest, false, { groundM: smeared, wet })!, mid = p.stations[Math.floor(p.stations.length / 2)], under = underDams([p])!
    expect(mid.ny).toBeCloseTo(-1)
    expect(mid.footM).toBeCloseTo(40, 0)
    expect(p.clearM).toBeGreaterThan(55)
    // Nothing left of the ramp before the foot, and the valley beyond untouched.
    for (let d = mid.reachM + 1; d < mid.reachM + 8; d += 2) expect(under(mid.x, mid.y - d, smeared(0, mid.y - d))).toBeLessThan(43)
    expect(under(0, -160, 40)).toBe(40)
  })
  it('keeps the lake on the side whose water is mapped when the smear stands higher than it', () => {
    const p = planDam('w1', {}, crest, false, { groundM: (x, y) => (y < 0 && y > -45 ? 104 : smeared(x, y)), wet })!
    expect(p.stations[20].ny).toBeCloseTo(-1); expect(p.heldM).toBe(100)
  })
  it('lets the floods over only where a river starts right under a gravity dam', () => {
    const river = (x: number, y: number): boolean => wet(x, y) || (Math.abs(x) < 30 && y < -40)
    const make = (dam: 'gravity' | 'arch' | 'buttress', w = river) => planDam('w1', { dam }, crest, false, { groundM: smeared, wet: w })!
    expect(make('gravity').spill!.bays).toBeGreaterThanOrEqual(2)
    expect(make('gravity', wet).spill).toBeUndefined()
    expect(make('arch').spill).toBeUndefined()
    expect(make('buttress').type).toBe('buttress')
    expect(make('arch').stations[20].reachM).toBeLessThan(make('gravity').stations[20].reachM / 2 + 5)
  })
  it('builds every type without a bad number and within its triangles', () => {
    for (const dam of ['gravity', 'arch', 'buttress', 'embankment'] as const) {
      const plan = planDam('w1', { dam }, crest, false, { groundM: smeared, wet: (x, y) => wet(x, y) || (Math.abs(x) < 30 && y < -40) })!
      const g = runToEnd(damSteps([plan], { anchorLat: 41, anchorLon: 1, anchorElevationM: 40, sampleGroundM: () => 40 } as never))!, mesh = g.children[0] as THREE.Mesh, p = mesh.geometry.getAttribute('position').array as Float32Array
      expect(p.every(Number.isFinite)).toBe(true)
      expect(mesh.geometry.getIndex()!.count / 3).toBeLessThan(9000)
    }
  })
  it('is not drawn where neither the relief nor the water says which way it falls', () => {
    expect(planDam('w3', {}, crest, false, { groundM: () => 10, wet: () => false })).toBeNull()
  })
})

describe('a storage tank', () => {
  it('floats the roof of a wide one and closes that of a small one', () => {
    expect(tankRoof(false, 40, 20)).toBe('floating')
    expect(tankRoof(false, 5, 9)).toBe('cone')
    expect(monumentShape({ man_made: 'storage_tank', building: 'yes', content: 'LNG' })).toBe('gas-tank')
  })
  it('has its deck under the rim and stays within its foundation', () => {
    const ring = Array.from({ length: 24 }, (_, i) => [40 * Math.cos((i / 24) * 2 * Math.PI), 40 * Math.sin((i / 24) * 2 * Math.PI)] as const)
    const s = monumentGeometry('tank', ring, 20)
    let far = 0, high = 0
    for (let i = 0; i < s.positions.length; i += 3) { far = Math.max(far, Math.hypot(s.positions[i], s.positions[i + 1])); high = Math.max(high, s.positions[i + 2]) }
    expect(far).toBeLessThan(46)
    expect(high).toBeLessThan(22)
    expect(s.positions.length / 9).toBeLessThan(2500)
    expect(s.positions.every(Number.isFinite)).toBe(true)
  })
})

describe('a substation', () => {
  const ring = [{ x: 0, y: 0 }, { x: 150, y: 0 }, { x: 150, y: 100 }, { x: 0, y: 100 }]
  it('fills its yard with bays of its voltage and keeps off what is mapped', () => {
    const hut = (p: { x: number; y: number }, clear: number): boolean => p.x < 50 + clear && p.y < 40 + clear
    const y = planYard('w1', ring, 220, [], hut)!
    expect(y.gantries.length).toBeGreaterThan(8)
    expect(y.breakers).toHaveLength(y.gantries.length * 3)
    expect(y.transformers.every((t) => t.guess)).toBe(true)
    for (const p of [...y.breakers, ...y.gantries, ...y.posts, ...y.transformers]) {
      expect(p.x > 1 && p.x < 149 && p.y > 1 && p.y < 99).toBe(true)
      expect(hut(p, 0)).toBe(false)
    }
  })
  it('uses the transformers of the map, and none of its own beside them', () => {
    const y = planYard('w1', ring, 132, [{ x: 75, y: 50 }], () => false)!
    expect(y.transformers).toEqual([expect.objectContaining({ x: 75, y: 50, guess: false })])
    expect(y.breakers.every((b) => Math.hypot(b.x - 75, b.y - 50) > 4)).toBe(true)
  })
  it('does not fit a great yard in a small one', () => {
    expect(planYard('w1', [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 22 }, { x: 0, y: 22 }], 220, [], () => false)!.cls.busM).toBeLessThan(4)
    expect(planYard('w1', [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 8 }, { x: 0, y: 8 }], 220, [], () => false)).toBeNull()
  })
})

describe('works that are a point or a line', () => {
  it('builds a chimney, a mast and a pipeline, and marks what it guessed', () => {
    const json = { elements: [
      { type: 'node', id: 1, ...at(0, 0), tags: { man_made: 'chimney', height: '60' } }, { type: 'node', id: 2, ...at(50, 0), tags: { man_made: 'mast', 'tower:type': 'communication' } },
      { type: 'way', id: 3, tags: { man_made: 'pipeline', location: 'overground' }, geometry: [at(0, 40), at(100, 40)] },
      { type: 'way', id: 4, tags: { highway: 'residential' }, geometry: [at(50, -40), at(50, 80)] },
    ] }
    const out = runToEnd(infraLayerSteps(parseOsmFeatures(json), { anchorLat: LAT, anchorLon: LON })) as THREE.Object3D[]
    expect(out.map((o) => o.name)).toEqual(['osm-industrial'])
    expect(out[0].userData.works).toEqual([{ id: 'n1', kind: 'chimney', heightM: 60, estimated: false }, { id: 'n2', kind: 'mast', heightM: 24, estimated: true }])
    let bad = 0, low = Infinity
    out[0].traverse((m) => { const p = (m as THREE.Mesh).geometry?.getAttribute('position'); if (p) for (const v of p.array as Float32Array) if (!Number.isFinite(v)) bad++; if (p && m.name === 'osm-pipelines') for (let i = 0; i < p.count; i++) low = Math.min(low, p.getZ(i)) })
    expect(bad).toBe(0)
    // It dives under the road.
    expect(low).toBeLessThan(-0.4)
  })
})

describe('a solar farm', () => {
  it('has rows inside its outline, further apart where the winter sun is low', () => {
    const ring = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 60 }], p = planSolar([ring], 41, (q) => q.x < 60)
    expect(p.at.length).toBeGreaterThan(20)
    expect(p.at.every((q) => q.x > 4 && q.x < 60 && q.y > 2 && q.y < 58)).toBe(true)
    expect(solarRow(52).pitchM).toBeGreaterThan(solarRow(20).pitchM)
  })
})
