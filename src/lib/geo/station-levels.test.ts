import { describe, expect, it } from 'vitest'
import kingscross from './__fixtures__/city/station-kingscross.json'
import sants from './__fixtures__/city/station-sants.json'
import { buildFeaturesQuery, parseOsmFeatures } from './osm-features'
import { LEVEL_DEFAULTS, readStationParts, solveStationLevels, stationAt, stationLevelSteps, stationPartsOf, type StationModel } from './station-levels'
import { buildStationXray, levelTone } from './station-xray'
import { levelKeys } from './underground-layer'

const LAT = 41.3752, LON = 2.1502
const KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const ll = (x: number, y: number) => ({ lat: LAT + y / 111_132, lon: LON + x / KX })
let id = 1
const way = (pts: number[][], tags: Record<string, string>) => ({ type: 'way', id: id++, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const node = (x: number, y: number, tags: Record<string, string>) => ({ type: 'node', id: id++, ...ll(x, y), tags })
const solve = (...els: unknown[]): StationModel => solveStationLevels(readStationParts(els))
const part = (m: StationModel, el: { id: number }) => m.parts.find((p) => p.part.id === `w${el.id}`)!
const level = (m: StationModel, n: number) => m.stations[0].levels.find((l) => l.level === n)!
const slab = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]

describe('the levels of a station', () => {
  it('reads a depth off what climbs it: counted steps, then an escalator', () => {
    const hall = way([[20, 0], [60, 0]], { highway: 'corridor', level: '-1', tunnel: 'yes' })
    const stairs = way([[0, 0], [20, 0]], { highway: 'steps', level: '0;-1', incline: 'down', step_count: '40' })
    const belt = way([[60, 0], [95, 0]], { highway: 'steps', conveying: 'yes', level: '-1;-2', incline: 'down' })
    const quay = way(slab(95, -3, 200, 3), { railway: 'platform', level: '-2', tunnel: 'yes' })
    const m = solve(hall, stairs, belt, quay)
    expect(level(m, -1).depthM).toBeCloseTo(40 * LEVEL_DEFAULTS.riserM, 3)
    // Thirty-two metres of run between its combs, at thirty degrees.
    expect(level(m, -2).depthM - level(m, -1).depthM).toBeCloseTo(32 * LEVEL_DEFAULTS.escalatorGrade, 1)
    expect(m.stations[0].levels.map((l) => [l.order, l.depth])).toEqual([['mapped', 'deduced'], ['mapped', 'deduced']])
    // Its two ends are on the floors they join.
    expect(part(m, stairs).depthM[0]).toBe(0)
    expect(part(m, stairs).depthM[1]).toBeCloseTo(level(m, -1).depthM, 6)
    expect(part(m, belt).depthM[0]).toBeCloseTo(level(m, -1).depthM, 6)
  })

  it('works a station out of `layer` and what touches what, and says it is a guess', () => {
    const entrance = node(0, 0, { railway: 'subway_entrance' })
    const stairs = way([[0, 0], [9, 0]], { highway: 'steps' })
    const passage = way([[9, 0], [50, 0]], { highway: 'footway', tunnel: 'yes' })
    const quay = way(slab(50, -4, 140, 4), { railway: 'platform', layer: '-2' })
    const line = way([[30, 6], [200, 6]], { railway: 'subway', tunnel: 'yes', layer: '-2' })
    const m = solve(entrance, stairs, passage, quay, line)
    expect(m.stations).toHaveLength(1)
    expect(level(m, -2)).toMatchObject({ order: 'deduced', depth: 'typical', platform: true })
    expect(part(m, stairs).depthM[0]).toBe(0)
    expect(part(m, stairs).depthM[1]).toBeCloseTo(part(m, passage).depthM[0], 6)
    // The track runs a platform's height below its platform.
    const track = part(m, line)
    expect(Math.min(...track.depthM.map((d) => Math.abs(d - level(m, -2).depthM - LEVEL_DEFAULTS.platformM)))).toBeLessThan(1e-6)
  })

  it('hangs the landing between two flights where their lengths put it', () => {
    const a = way([[0, 0], [8, 0]], { highway: 'steps', level: '0;-1', incline: 'down' })
    const b = way([[8, 0], [8, 8]], { highway: 'steps', level: '0;-1', incline: 'down' })
    const street = way([[-20, 0], [0, 0]], { highway: 'footway', level: '0', indoor: 'no' })
    const hall = way([[8, 8], [40, 8]], { highway: 'corridor', level: '-1', tunnel: 'yes' })
    const m = solve(a, b, street, hall)
    const deep = level(m, -1).depthM
    expect(part(m, a).depthM[1]).toBeCloseTo(part(m, b).depthM[0], 6)
    expect(part(m, a).depthM[1]).toBeGreaterThan(deep * 0.3)
    expect(part(m, a).depthM[1]).toBeLessThan(deep * 0.7)
  })

  it('puts a line under the one it crosses, and takes nothing from a stair in the street', () => {
    const over = way([[-300, 0], [300, 0]], { railway: 'subway', tunnel: 'yes', layer: '-1' })
    const below = way([[0, -300], [0, 300]], { railway: 'subway', tunnel: 'yes', layer: '-2' })
    const outdoors = way([[500, 0], [509, 0]], { highway: 'steps', incline: 'up' })
    const m = solve(over, below, outdoors)
    expect(m.parts.map((p) => p.part.kind)).toEqual(['track', 'track'])
    expect(Math.max(...part(m, below).depthM) - Math.min(...part(m, over).depthM)).toBeGreaterThan(5.5)
  })

  it.each([['King’s Cross', kingscross], ['Sants', sants]])('holds together on the real %s', (_, data) => {
    const m = solveStationLevels(readStationParts(data.elements))
    for (const s of m.stations) {
      // Levels in order, each with room for people, and for trains where they stop.
      let above = 0
      for (const l of s.levels) {
        expect(l.depthM - above).toBeGreaterThanOrEqual(l.platform ? LEVEL_DEFAULTS.minPlatformGapM * 0.6 : LEVEL_DEFAULTS.minGapM * 0.6)
        above = l.depthM
      }
    }
    for (const p of m.parts) {
      expect(p.depthM.every(Number.isFinite)).toBe(true)
      if (p.part.kind !== 'track' || !p.part.under) continue
      // A tunnel leaves room for its train and a roof under the street.
      expect(Math.min(...p.depthM)).toBeGreaterThanOrEqual(LEVEL_DEFAULTS.mouthM - 0.01)
    }
    // Whatever order the reply came in, the same station.
    const again = solveStationLevels(readStationParts([...data.elements].reverse()))
    expect(again.stations).toEqual(m.stations)
  })

  it('knows the deep lines of King’s Cross lie far under its ticket hall', () => {
    const s = solveStationLevels(readStationParts(kingscross.elements)).stations
      .find((x) => x.levels.some((l) => l.level === -3))!
    const at = (n: number) => s.levels.find((l) => l.level === n)!
    // Joined by escalators some thirty metres long: no storey is that tall.
    expect(at(-3).depthM - at(-2).depthM).toBeGreaterThan(9)
    expect(at(-3).depth).toBe('deduced')
  })

  it('tells which mapped parts belong to the station near a point', () => {
    const features = parseOsmFeatures({ elements: kingscross.elements })
    const m = solveStationLevels(stationPartsOf(features))
    const near = stationAt(m, { lat: 51.5308, lon: -0.1238 })!
    expect(near.station.name).toMatch(/King|Pancras/)
    expect(near.mouths.length).toBeGreaterThan(3)
    expect(near.corridors.length).toBeGreaterThan(10)
    expect(near.platforms.length).toBeGreaterThan(3)
    expect(near.tracks.length).toBeGreaterThan(3)
    expect(stationAt(m, { lat: 51.6, lon: -0.1238 })).toBeNull()
  })

  it('asks for names, and for the halls that are not footways', () => {
    const groups = buildFeaturesQuery({ south: 41.3, west: 2.1, north: 41.4, east: 2.2 }).split('out geom')
    expect(groups.some((g) => g.includes('|station|train_station_entrance'))).toBe(true)
    expect(groups.find((g) => g.includes('way["indoor"~'))).toContain('[!"highway"]')
  })

  it('names a floor by its `level:ref`, and places it by it where nothing else does', () => {
    const hall = way([[20, 0], [60, 0]], { highway: 'corridor', level: '-1', 'level:ref': 'B1F', tunnel: 'yes' })
    const stairs = way([[60, 0], [70, 0]], { highway: 'steps', level: '-1;-2', incline: 'down' })
    // No `level` at all: only its name says how far down it is.
    const lower = way([[70, 0], [95, 0]], { highway: 'corridor', 'level:ref': 'B2F', tunnel: 'yes' })
    const quay = way(slab(95, -3, 200, 3), { railway: 'platform', level: '-2', tunnel: 'yes' })
    const m = solve(hall, stairs, lower, quay)
    expect(level(m, -1).floor).toBe('B1F'); expect(level(m, -2).floor).toBe('B2F')
    expect(part(m, lower).from).toBe(-2)
  })

  it('solves a little at a time, to the same answer', () => {
    const parts = stationPartsOf(parseOsmFeatures(kingscross)), steps = stationLevelSteps(parts)
    let pieces = 0, r = steps.next()
    while (!r.done) { pieces++; r = steps.next() }
    expect(pieces).toBeGreaterThan(10)
    expect(r.value.parts.map((p) => p.part.id)).toEqual(solveStationLevels(parts).parts.map((p) => p.part.id))
  })

  it('gives each storey one colour and one line in the legend, highest first', () => {
    const keys = levelKeys(solveStationLevels(stationPartsOf(parseOsmFeatures(kingscross))))
    expect(keys.length).toBeGreaterThan(2)
    expect(keys.map((k) => k.level)).toEqual([...keys].map((k) => k.level).sort((a, b) => b - a))
    expect(new Set(keys.map((k) => k.color)).size).toBe(Math.min(keys.length, 7))
    for (const k of keys) { expect(Number.isInteger(k.level)).toBe(true); expect(k.toM).toBeGreaterThanOrEqual(k.fromM) }
    // A mezzanine belongs with the storey under it.
    expect(levelTone(-1.5)).toBe(levelTone(-2))
    expect(levelKeys(null)).toEqual([])
  })
})
