import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { cabinSize, liftSpec, liftType } from './lift-types'
import { cabinParts, chairParts, fuse, headParts, shaftParts, towParts } from './lift-parts'
import { mouthParts, stationParts } from './lift-stations'
import { buildLifts3d, padLevel, wallCrossing } from './ski-lifts3d'
import type { SkiLift } from './ski-data'

const lift = (over: Partial<SkiLift>): SkiLift => ({ id: 'l', name: null, kind: 'chair_lift', ref: null, line: [[0, 0], [600, 0]], ...over })
const tris = (g: THREE.BufferGeometry): number => g.getAttribute('position').count / 3

describe('what machine a mapped lift is', () => {
  it('reads the grip from the tag, the seats, the ride time, in that order', () => {
    expect(liftType(lift({ detachable: false, occupancy: 6 }))).toBe('chair-fixed')
    expect(liftType(lift({ occupancy: 6 }))).toBe('chair')
    expect(liftType(lift({ occupancy: 2 }))).toBe('chair-fixed')
    // 1.1 km in four minutes: 4.6 m/s, which no fixed grip does.
    const line: SkiLift['line'] = [[1.6, 42.5], [1.6, 42.51]]
    expect(liftType(lift({ occupancy: 4, line, durationMin: 4 }))).toBe('chair')
    expect(liftType(lift({ occupancy: 4, line, durationMin: 8 }))).toBe('chair-fixed')
  })

  it('tells one rope from three, and a cable car from both', () => {
    expect(liftType(lift({ kind: 'gondola', occupancy: 10 }))).toBe('gondola')
    expect(liftType(lift({ kind: 'gondola', occupancy: 28 }))).toBe('tricable')
    expect(liftType(lift({ kind: 'gondola', occupancy: 10, capacity: 600 }))).toBe('pulsed')
    // `capacity=10` on a gondola is its cabin, not its people per hour.
    expect(liftType(lift({ kind: 'gondola', capacity: 10 }))).toBe('gondola')
    expect(liftType(lift({ kind: 'cable_car', occupancy: 125 }))).toBe('tram')
    expect(['t-bar', 'j-bar', 'platter', 'drag_lift', 'rope_tow', 'magic_carpet', 'mixed_lift', 'goods'].map((kind) => liftType(lift({ kind }))))
      .toEqual(['tbar', 'jbar', 'platter', 'platter', 'rope', 'carpet', 'mixed', 'goods'])
  })

  it('spaces vehicles by people per hour, else as such machines are', () => {
    // 5 m/s × 3600 × 4 / 2400 p/h = 30 m.
    expect(liftSpec(lift({ occupancy: 4, capacity: 2400, detachable: true })).spacingM).toBeCloseTo(30)
    expect(liftSpec(lift({ occupancy: 3 })).spacingM).toBe(15)
    expect(liftSpec(lift({ kind: 'magic_carpet', capacity: 1000 })).spacingM).toBe(0)
  })

  it('sizes a cabin for the people in it', () => {
    const small = cabinSize({ type: 'gondola', seats: 8 }), tram = cabinSize({ type: 'tram', seats: 125 })
    expect(small.w).toBeGreaterThan(1.7); expect(small.w).toBeLessThan(2.3)
    expect((tram.w * tram.d) / 125).toBeGreaterThan(0.17)
    expect(cabinSize({ type: 'tram', seats: 12 }).d).toBeLessThan(3)
  })
})

describe('the shapes of a lift', () => {
  it('costs little from afar', () => {
    const cabin = cabinSize({ type: 'gondola', seats: 8 })
    expect(tris(fuse(cabinParts(cabin, 'gondola', false)))).toBeLessThan(130)
    expect(tris(fuse(chairParts(6, false, true)))).toBeLessThan(40)
    expect(tris(fuse(chairParts(6, true, true)))).toBeLessThan(700)
    for (const kind of ['gondola', 'chair_lift', 't-bar']) expect(tris(fuse(headParts(liftSpec(lift({ kind })), false)))).toBeLessThan(110)
    expect(tris(fuse(shaftParts('tube', false)))).toBeLessThan(12)
  })

  it('hangs everything under the rope', () => {
    for (const parts of [cabinParts(cabinSize({ type: 'gondola', seats: 8 }), 'gondola', true), chairParts(4, true, true), towParts('tbar', 4.8)]) {
      const g = fuse(parts); g.computeBoundingBox()
      expect(g.boundingBox!.max.y).toBeLessThan(0.6)
      expect(g.boundingBox!.min.y).toBeLessThan(-3)
    }
  })

  it('leaves room for what rides under each station', () => {
    for (const kind of ['gondola', 'chair_lift', 'cable_car', 't-bar', 'platter', 'rope_tow', 'goods', 'mixed_lift']) for (const end of ['load', 'unload', 'mid'] as const) {
      const spec = liftSpec(lift({ kind }))
      const g = fuse(stationParts(spec, end))
      expect([...(g.getAttribute('position').array as Float32Array)].every(Number.isFinite)).toBe(true)
      expect(tris(g)).toBeLessThan(2600)
      // The bay in a mapped wall: whole, and deep enough for the wheel and its cabins.
      const bay = fuse(mouthParts(spec)); bay.computeBoundingBox()
      expect(bay.boundingBox!.min.z).toBeLessThan(-spec.trackM)
    }
  })
})

describe('stations on a slope', () => {
  // One in five, rising north (−z).
  const proj = { project: (x: number, z: number) => ({ x, z }), groundAt: (_: number, z: number) => -z / 5 }

  it('stand level with the highest ground they cover, but never on stilts', () => {
    const y = padLevel(proj, 0, 0, Math.PI, { ahead: 14, behind: 5, half: 4 })
    expect(y).toBeGreaterThan(0.8); expect(y).toBeLessThanOrEqual(1.2)
    expect(padLevel({ ...proj, groundAt: () => 7 }, 0, 0, 0, { ahead: 14, behind: 5, half: 4 })).toBe(7)
  })

  it('opens the wall of a mapped building where the line goes through it', () => {
    const ring = [{ x: -8, z: -6 }, { x: 8, z: -6 }, { x: 8, z: 6 }, { x: -8, z: 6 }]
    const w = wallCrossing(ring, { x: 0, y: 5, z: 0 }, { x: 40, y: 20, z: 3 })!
    expect(w.x).toBeCloseTo(8)
    // Out of the east wall: +x.
    expect(Math.sin(w.heading)).toBeCloseTo(1)
    const square: [number, number][] = [[-8, -6], [8, -6], [8, 6], [-8, 6], [-8, -6]]
    const built = buildLifts3d([lift({ kind: 'gondola' })], [{ id: 'w1', name: null, kind: 'station_building', at: [0, 0], footprint: square, heightM: null }], proj, { buildingsElsewhere: true })
    expect(built.stats.mouths).toBe(1)
    // The wheel turns just behind the opening, and the rope is level until it is outside.
    const sup = built.supports.get('l')!, wheel = sup.find((p) => p.station)!, exit = sup.find((p) => p.exit)!
    expect(Math.max(Math.abs(wheel.x) / 8, Math.abs(wheel.z) / 6)).toBeLessThan(1)
    expect(Math.hypot(exit.x - wheel.x, exit.z - wheel.z)).toBeLessThan(6.5)
    expect(Math.abs(exit.y - wheel.y)).toBeLessThanOrEqual(2.2)
    built.dispose()
  })

  it('draws a cable car as two cabins and a planned machine not at all', () => {
    const built = buildLifts3d([lift({ kind: 'cable_car', occupancy: 100 })], [], proj)
    expect(built.stats.vehicles).toBe(2)
    built.dispose()
  })
})
