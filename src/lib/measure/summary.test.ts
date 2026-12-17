import { describe, expect, it } from 'vitest'
import { summarize, worthShowing } from './summary'
import type { MeasureItem } from './measure-types'

const base = { id: 'a', seq: 1, name: null, visible: true }
const p = (x: number, y: number, z: number) => ({ x, y, z })
const distance = (value: number, extra = {}) => ({ ...base, kind: 'distance', value, points: [p(0, 0, 0), p(value, 0, 0)], perpendicular: false, components: { dx: value, dy: 0, dz: 0, horizontal: value }, ...extra }) as MeasureItem
const area = (value: number, extrusion: number | null = null) => ({ ...base, kind: 'area', value, perimeter: 1, planar: true, source: 'polygon', points: [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1)], extrusion }) as MeasureItem

describe('summarize', () => {
  it('adds lengths, areas and volumes apart, and leaves dimensions out', () => {
    const dim = { ...base, kind: 'dimension', mode: 'aligned', value: 99, parts: [99], points: [p(0, 0, 0), p(99, 0, 0)] } as MeasureItem
    const s = summarize([distance(2), distance(3.5), area(10, 0.2), area(4), dim])
    expect(s.length).toEqual({ total: 5.5, count: 2 })
    expect(s.area).toEqual({ total: 14, count: 2 })
    expect(s.volume.total).toBeCloseTo(2)
    expect(s.volume.count).toBe(1)
    expect(s.count).toBe(5)
  })
  it('counts requirements met and failed', () => {
    const req = { op: 'min', target: 'value', min: 1.2, max: null } as const
    const s = summarize([distance(1, { requirement: req }), distance(2, { requirement: req })])
    expect(s.checks).toEqual({ pass: 1, fail: 1 })
  })
  it('has nothing to say about a single distance', () => {
    expect(worthShowing(summarize([distance(2)]))).toBe(false)
    expect(worthShowing(summarize([distance(2), distance(1)]))).toBe(true)
  })
})
