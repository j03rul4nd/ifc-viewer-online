import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createSuppressor } from './context-suppression'
import type { OsmFeature } from './osm-features'
import { sharedByCount } from './plan-share'

type P = [number, number]
const pts = (r: P[]): Array<{ x: number; y: number }> => r.map(([x, y]) => ({ x, y }))
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
/** The land of an estate: a bar along the street and a garden behind it, houses in both notches. */
const T: P[] = [[0, 14], [76, 14], [76, 32], [64, 32], [64, 95], [11, 95], [11, 32], [0, 32]]
const project = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: p.lon, y: p.lat })
const house = (r: P[]): OsmFeature => ({
  id: 'w1', kind: 'building', ring: r.map(([lon, lat]) => ({ lon, lat })), height: { heightM: 18, minHeightM: 0, estimated: false }, style: { roofShape: 'flat', roofHeightM: 0 },
}) as unknown as OsmFeature
const draws = (plan: P[], r: P[]): boolean =>
  createSuppressor([{ polygon: plan.map(([x, y]) => new THREE.Vector2(x, y)), kind: 'building', marginN: 0.5 }], project)(house(r))

describe('ground two plans share', () => {
  it('counts what lies in both, not in the hull', () => {
    expect(sharedByCount(pts(rect(0, 0, 10, 10)), pts(rect(5, 0, 20, 10)))).toBeCloseTo(50, 0)
    expect(sharedByCount(pts(rect(65, 33, 76, 93)), pts(T))).toBe(0)
    expect(sharedByCount(pts(rect(0, 0, 1, 1)), pts(rect(5, 5, 6, 6)))).toBe(0)
  })
  it('leaves the houses that stand in the notches of a model', () => {
    expect(draws(T, rect(65, 33, 76, 93))).toBe(true)
    expect(draws(T, rect(0, 33, 10, 93))).toBe(true)
  })
  it('still takes what overlaps the model itself, notch or no notch', () => {
    expect(draws(T, rect(8, 36, 30, 80))).toBe(false)
    expect(draws(rect(0, 0, 20, 10), rect(12, -4, 34, 9))).toBe(false)
  })
  it('does not take the house in a courtyard for having the middle of the model in it', () => {
    const U: P[] = [[0, 0], [60, 0], [60, 50], [50, 50], [50, 10], [10, 10], [10, 50], [0, 50]]
    expect(draws(U, rect(18, 14, 42, 40))).toBe(true)
  })
})
