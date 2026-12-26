// What stands along a motorway, on cropped OpenStreetMap data (© contributors,
// ODbL) of an interchange and on two carriageways made for the purpose.

import { describe, expect, it } from 'vitest'
import type { EarthWay } from './earthworks'
import { WayGrid } from './bridge-decks'
import { motorwaySignColour, planMotorwaySteps, type MotorwayPlan, type MotorwayTags } from './road-furniture-motorway'
import { parseOsmFeatures } from './osm-features'
import { groundFrameFor, solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { sceneEarthworks } from './street-earthworks'
import { runToEnd } from './steps'
import kinds from './__fixtures__/city/bridges-kinds.json'

const way = (id: string, line: Array<[number, number]>, over: Partial<EarthWay> = {}): EarthWay => {
  let s = 0
  return { id, drawn: true, functional: 'road', structure: 'ground', halfWidthM: 5.5, points: line.map(([x, y]) => ({ x, y })),
    stationM: line.map(([x, y], i) => (i ? (s += Math.hypot(x - line[i - 1][0], y - line[i - 1][1])) : 0)), elevationM: line.map(() => 10), groundM: line.map(() => 10), ...over } as EarthWay
}
const plan = (ways: EarthWay[], tags: Record<string, MotorwayTags>): MotorwayPlan => {
  const grid = new WayGrid(ways)
  return runToEnd(planMotorwaySteps(ways, (id) => tags[id] ?? {}, (x, y) => grid.near(x, y), () => false))
}
const M: MotorwayTags = { highway: 'motorway', oneway: true, lanes: 3 }
const up = way('up', [[0, 0], [400, 0]]), down = way('down', [[400, 13], [0, 13]])

describe('a motorway', () => {
  it('has one barrier between its carriageways and a rail on each outer side', () => {
    const p = plan([up, down], { up: M, down: M })
    expect(p.medians.length).toBe(1)
    for (const q of p.medians[0]) expect(q.y).toBeCloseTo(6.5, 1)
    expect(p.rails.length).toBe(2)
    expect(p.rails.map((r) => Math.round(r[4].y)).sort((a, b) => a - b)).toEqual([-6, 19])
  })
  it('opens its rail where a slip road leaves', () => {
    const slip = way('slip', [[200, 0], [260, -9], [330, -40]], { halfWidthM: 2.5 })
    const p = plan([up, down, slip], { up: M, down: M, slip: { ...M, link: true, lanes: 1 } })
    const south = p.rails.filter((r) => r.every((q) => Math.abs(q.y + 5.95) < 0.2))
    expect(south.length).toBe(2)
  })
  it('has lamps and gantries only where the map has', () => {
    const none = plan([up, down], { up: M, down: M })
    expect([none.lamps.length, none.gantries.length]).toEqual([0, 0])
    const both = plan([up, down], { up: { ...M, lit: true, signed: true }, down: { ...M, lit: true } })
    expect(both.lamps.length).toBeGreaterThan(5)
    expect(both.gantries).toHaveLength(1)
    // Its legs are off the asphalt.
    expect(Math.min(both.gantries[0].leftM, both.gantries[0].rightM)).toBeGreaterThan(up.halfWidthM + 0.5)
  })
  it('a street is not one', () => {
    const p = plan([up], { up: { highway: 'primary', oneway: true, lit: true, signed: true } })
    expect([p.rails.length, p.medians.length, p.lamps.length, p.gantries.length]).toEqual([0, 0, 0, 0])
  })
})

it('in a real interchange nothing stands in a carriageway', () => {
  const features = parseOsmFeatures(kinds.pregerson), opts: LayerMeshOptions = { anchorLat: 33.9286, anchorLon: -118.281, quality: 'detailed', anchorElevationM: 20 }
  groundFrameFor(opts)
  opts.vertical = solveSceneVertical(features, opts)
  const works = sceneEarthworks(features, opts, 'road')!, grid = new WayGrid(works.ways), byId = new Map(features.map((f) => [f.id, f.style]))
  const p = runToEnd(planMotorwaySteps(works.ways, (id) => { const s = byId.get(id); return s ? { highway: s.highway, link: s.link, oneway: s.oneway, lit: s.lit, signed: s.signed, lanes: s.lanes, turnLanes: s.turnLanes } : {} }, (x, y) => grid.near(x, y), () => false))
  const all = [...p.rails.flat(), ...p.medians.flat(), ...p.lamps.map((l) => ({ ...l.at, e: l.e }))]
  expect(all.length).toBeGreaterThan(40)
  let inside = 0
  for (const q of all) for (const o of grid.near(q.x, q.y)) if (o.way.functional === 'road' && Math.abs(o.e - q.e) < 1.2 && o.d < o.way.halfWidthM - 0.8) { inside++; break }
  expect(inside / all.length).toBeLessThan(0.01)
})

it('signs are blue in Europe and green in the Americas, in Asia and in Italy', () => {
  const [spain, france, california, japan, italy] = [[41.4, 2.2], [48.9, 2.3], [33.9, -118.3], [35.7, 139.7], [45.4, 9.2]].map(([a, o]) => motorwaySignColour(a, o))
  expect(france).toEqual(spain)
  expect(california).not.toEqual(spain)
  expect(japan).toEqual(california)
  expect(italy).toEqual(california)
})
