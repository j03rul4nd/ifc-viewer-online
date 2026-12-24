import { describe, expect, it } from 'vitest'
import soldeu from './__fixtures__/ski/soldeu-base.json'
import baqueira from './__fixtures__/ski/baqueira-base.json'
import gracia from './__fixtures__/barcelona-eixample.json'
import {
  DOCK_REACH_M, extractSkiContext, isSkiArea, pisteColor, pisteConvention, skiReplacedBy, typicalPisteWidthM, withoutFarSki,
} from './ski-context'
import type { LonLat } from '../ski/ski-data'

/** A square plan round a point, metres. */
const square = (at: LonLat, half: number, east = 0): LonLat[] => {
  const kx = 111_320 * Math.cos((at[1] * Math.PI) / 180)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [at[0] + (x * half + east) / kx, at[1] + (y * half) / 110_574] as LonLat)
}

describe('ski area read from the district reply', () => {
  it('finds pistes and lifts with their pylons at a real base', () => {
    const ski = extractSkiContext(soldeu)!
    expect(isSkiArea(ski)).toBe(true)
    const gondola = ski.lifts.find((l) => l.kind === 'gondola')!
    // The rest of its pylons are past the crop.
    expect(gondola.pylons!.length).toBeGreaterThan(2)
    // A pylon is a vertex between the ends, never an end.
    for (const i of gondola.pylons!) { expect(i).toBeGreaterThan(0); expect(i).toBeLessThan(gondola.line.length - 1) }
    expect(ski.pistes.some((p) => p.area)).toBe(true)
    expect(ski.pistes.some((p) => !p.area)).toBe(true)
  })

  it('draws no ski area in a city', () => {
    expect(extractSkiContext(gracia)).toBeNull()
    expect(isSkiArea(null)).toBe(false)
  })

  it('leaves the buildings and woods of the far lifts out of the district', () => {
    const at = { south: 42.5765, west: 1.6675, north: 42.577, east: 1.668 }
    const all = soldeu.elements as unknown as Array<{ tags?: Record<string, string> }>
    const kept = (withoutFarSki(soldeu, at) as { elements: typeof all }).elements
    const count = (l: typeof all, key: string): number => l.filter((e) => e.tags?.[key]).length
    expect(count(kept, 'building')).toBeLessThan(count(all, 'building'))
    expect(count(kept, 'aerialway')).toBe(count(all, 'aerialway'))
    expect(count(kept, 'piste:type')).toBe(count(all, 'piste:type'))
  })
})

describe('the signs of the country', () => {
  it('reads one grade in three conventions', () => {
    const p = { type: 'downhill', difficulty: 'intermediate' } as const
    expect(pisteConvention(45.4, 6.6)).toBe('europe')
    expect(pisteConvention(39.6, -106.4)).toBe('north-america')
    expect(pisteConvention(36.7, 137.8)).toBe('japan')
    const colours = [pisteColor(p, 'europe'), pisteColor(p, 'north-america')]
    expect(colours[0]).not.toBe(colours[1])
    // An American "intermediate" is a blue square, a European "easy" a blue run.
    expect(colours[1]).toBe(pisteColor({ type: 'downhill', difficulty: 'easy' }, 'europe'))
  })

  it('gives ungroomed routes no surface', () => {
    expect(typicalPisteWidthM({ type: 'skitour', difficulty: 'unknown' })).toBe(0)
    expect(typicalPisteWidthM({ type: 'downhill', difficulty: 'novice' })).toBeGreaterThan(typicalPisteWidthM({ type: 'downhill', difficulty: 'expert' }))
  })
})

describe('what a model of a station replaces', () => {
  const ski = extractSkiContext(baqueira)!
  const lift = ski.lifts.find((l) => l.kind === 'gondola')!

  it('takes the end of the line it stands on, and only that end', () => {
    const r = skiReplacedBy({ lifts: [lift], stations: ski.stations }, [square(lift.line[0], 15)])
    expect(r.liftEnds).toEqual([{ liftId: lift.id, end: 'first' }])
  })

  it('reaches a line that ends just short of the walls, not one far off', () => {
    const near = skiReplacedBy({ lifts: [lift], stations: [] }, [square(lift.line[0], 10, 10 + DOCK_REACH_M - 5)])
    expect(near.liftEnds.length).toBe(1)
    const far = skiReplacedBy({ lifts: [lift], stations: [] }, [square(lift.line[0], 10, 10 + DOCK_REACH_M + 20)])
    expect(far.liftEnds).toEqual([])
  })

  it('leaves both stations of a lift that only passes over', () => {
    const [a, b] = [lift.line[0], lift.line[lift.line.length - 1]]
    const mid: LonLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const long = { ...lift, line: [a, mid, b].map((p, i) => [p[0] + (i - 1) * 0.01, p[1]] as LonLat) }
    expect(skiReplacedBy({ lifts: [long], stations: [] }, [square(mid, 15)]).liftEnds).toEqual([])
  })

  it('takes the mapped station building under it and gives everything back without a model', () => {
    const s = { id: 'w1', name: null, kind: 'station_building' as const, at: lift.line[0], footprint: square(lift.line[0], 9), heightM: null }
    expect(skiReplacedBy({ lifts: [], stations: [s] }, [square(lift.line[0], 5, 6)]).stationIds).toEqual(['w1'])
    expect(skiReplacedBy({ lifts: ski.lifts, stations: ski.stations }, [])).toEqual({ stationIds: [], liftEnds: [] })
  })
})
