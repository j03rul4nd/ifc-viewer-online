import { describe, expect, it } from 'vitest'
import type { Track } from '../../trains/rail-tracks'
import { runToEnd } from '../steps'
import { solveStationLevels, type StationPart } from '../station-levels'
import { CITY, KIND, lineTone, middleOf, underHeights, underPlanSteps, type UnderInput } from './under-plan'
import { between, roomFor, stationPose, trainPose, type Pose } from './under-pose'

const LAT = 41.38, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const ll = (x: number, y: number) => ({ lat: LAT + y / KY, lon: LON + x / KX })
const toLocal = (p: { lat: number; lon: number }) => ({ x: (p.lon - LON) * KX, y: (p.lat - LAT) * KY })

/** An island platform with a track at each side, a hall over it and a stair to the street. */
const parts: StationPart[] = [
  { id: 'w1', kind: 'platform', area: true, points: [ll(-60, -4), ll(60, -4), ll(60, 4), ll(-60, 4)], levels: [-2], under: true },
  { id: 'w2', kind: 'hall', area: true, points: [ll(-20, -10), ll(20, -10), ll(20, 10), ll(-20, 10)], levels: [-1], under: true },
  { id: 'w3', kind: 'stairs', points: [ll(0, 10), ll(0, 22)], levels: [-1, 0], under: true, steps: 40, climbs: 1 },
  { id: 'w4', kind: 'stairs', points: [ll(0, 0), ll(10, 0)], levels: [-2, -1], under: true, climbs: 1 },
]
const track = (id: string, y: number, z: number, line = 'L3'): Track => {
  const pts = Array.from({ length: 51 }, (_, i) => ({ x: -250 + i * 10, y, z })), s = pts.map((p) => p.x + 250)
  return { id, ways: [id], line, colour: '#1a7f3c', pts, s, length: 500, tunnelM: 500, under: [[0, 500]], runs: 1 }
}
const model = solveStationLevels(parts)
const deep = underHeights(model, toLocal, () => 0)({ x: 0, y: 0 }, model.parts.find((p) => p.part.id === 'w1')!.depthM[0], 0)
const input = (more: Partial<UnderInput> = {}): UnderInput => ({
  model, tracks: [track('a', 5.7, deep - 1), track('b', -5.7, deep - 1)], toLocal, groundM: () => 0,
  streets: [{ pts: [{ x: -100, y: 30 }, { x: 100, y: 30 }], widthM: 8, name: 'Carrer Gran' }], buildings: [[{ x: 40, y: 40 }, { x: 60, y: 40 }, { x: 60, y: 60 }, { x: 40, y: 60 }]],
  roadTunnels: [], places: [{ name: 'Mercat', x: 5, y: 12 }], ...more,
})
const build = (more: Partial<UnderInput> = {}) => runToEnd(underPlanSteps(input(more)))

describe('what is drawn under the street', () => {
  const plan = build()

  it('names the station, counts its floors from the street and says which depth is a guess', () => {
    expect(plan.stations).toHaveLength(1)
    const [s] = plan.stations
    expect(s.name).toBe('Mercat')
    expect(s.levels.map((l) => l.level)).toEqual([-1, -2])
    expect(s.levels.map((l) => l.platform)).toEqual([false, true])
    expect(s.levels.every((l) => typeof l.guess === 'boolean')).toBe(true)
    expect(s.levels[1].z).toBeCloseTo(s.at.z, 1)
    expect(plan.lines.map((l) => l.name)).toEqual(['L3'])
    expect(s.lines).toEqual([0])
  })

  it('opens the tunnel to its platform, and nowhere else', () => {
    // Glass of the tube (kind 1), by where it stands along the track.
    const at = (from: number, to: number): number => { let n = 0; for (let i = 0; i < plan.glass.a.length; i++) if (plan.glass.meta[i * 4] === 1) { const x = plan.glass.pos[i * 3]; if (x > from && x < to) n++ } return n }
    expect(at(120, 200)).toBeGreaterThan(0)
    // The same length beside the platform has less of it: the side towards the platform is gone.
    expect(at(-40, 40)).toBeLessThan(at(120, 200))
    expect(at(-40, 40)).toBeGreaterThan(0)
  })

  it('holds no broken numbers, and as many of each kind', () => {
    for (const s of [plan.solid, plan.glass, plan.edges]) {
      expect(s.pos.every(Number.isFinite) && s.nor.every(Number.isFinite) && s.meta.every(Number.isFinite) && s.a.every(Number.isFinite)).toBe(true)
      expect(s.pos.length / 3).toBe(s.a.length)
      expect(s.meta.length / 4).toBe(s.a.length)
    }
    expect(plan.solid.meta.some((v, i) => i % 4 === 0 && v === KIND.platform)).toBe(true)
  })

  it('leaves the place of a user\'s model to the model', () => {
    const own = build({ skip: () => true })
    expect(own.solid.a).toHaveLength(0)
    expect(own.runs).toHaveLength(0)
    // The city above is still there to say where one is.
    expect(own.edges.meta.filter((_, i) => i % 4 === 2).every((v) => v === CITY)).toBe(true)
  })

  it('keeps a track in the open out of it', () => {
    expect(build({ tracks: [{ ...track('c', 100, 0.2), under: [], tunnelM: 0 }] }).runs).toHaveLength(0)
  })
})

describe('a long platform', () => {
  it('is measured across the way it runs, on the rule its lamps hang by', () => {
    const { pts, along } = middleOf([{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 8 }, { x: 0, y: 8 }])
    expect(Math.abs(along.x)).toBeGreaterThan(0.98)
    for (const p of pts) {
      expect(p.half).toBeGreaterThan(3)
      expect(p.half).toBeLessThan(4.2)
      const s = (p.x * along.x + p.y * along.y) / 6
      expect(Math.abs(s - Math.round(s))).toBeLessThan(1e-6)
    }
  })
})

describe('colours of the lines', () => {
  it('are the mapped ones, and light enough to be seen in the dark', () => {
    const l = (t: readonly number[]) => 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2]
    expect(l(lineTone('#000080'))).toBeGreaterThan(0.08)
    expect(lineTone('#ffcc00')[0]).toBeGreaterThan(lineTone('#ffcc00')[2])
  })
})

describe('the way down', () => {
  const from: Pose = { eye: { x: 0, y: 120, z: 160 }, aim: { x: 0, y: 0, z: 0 } }
  it('ends under the street, on the side one came from', () => {
    const p = stationPose({ at: { x: 0, y: -20, z: 0 }, streetY: 0, along: { x: 1, z: 0 }, halfLengthM: 60, from: from.eye })
    expect(p.eye.y).toBeLessThan(0)
    expect(p.eye.y).toBeGreaterThan(-20)
    expect(p.eye.z).toBeGreaterThan(0)
  })
  it('starts and ends where it should, and never leaves the ground of the two', () => {
    const to = trainPose({ at: { x: 40, y: -18, z: -10 }, ahead: { x: 1, z: 0 }, from: from.eye })
    for (const [k, p] of [[0, from], [1, to]] as const) { const q = between(from, to, k); for (const a of ['x', 'y', 'z'] as const) { expect(q.eye[a]).toBeCloseTo(p.eye[a], 5); expect(q.aim[a]).toBeCloseTo(p.aim[a], 5) } }
    let last = Infinity
    for (let k = 0; k <= 1.0001; k += 0.05) { const y = between(from, to, k).eye.y; expect(y).toBeLessThanOrEqual(last + 1e-9); last = y }
  })
})

describe('names', () => {
  it('never lie over each other, and the more important one stays', () => {
    const kept = roomFor([{ id: 'street', x: 100, y: 100, w: 80, h: 20, rank: 3 }, { id: 'station', x: 110, y: 104, w: 80, h: 20, rank: 0 }, { id: 'far', x: 300, y: 100, w: 80, h: 20, rank: 4 }])
    expect([...kept].sort()).toEqual(['far', 'station'])
  })
})
