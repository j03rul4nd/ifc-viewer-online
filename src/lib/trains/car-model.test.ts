import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { buildCar, WIRE_M, type Grade } from './car-model'
import { CAR_SPECS, carKindOf, type CarKind } from './car-types'
import { joinTracks, platformsBeside, type RailWay } from './rail-tracks'
import { createTrainMeshes } from './train-mesh'

const kinds = Object.keys(CAR_SPECS) as CarKind[]
const triangles = (g: THREE.BufferGeometry): number => g.getAttribute('position').count / 3

describe('car models', () => {
  it.each(kinds)('%s keeps its measures in every grade', (kind) => {
    const spec = CAR_SPECS[kind]
    for (const cab of [false, true]) {
      const n = ([0, 1, 2] as Grade[]).map((grade) => {
        const { solid, glass } = buildCar(spec, cab, grade), p = solid.getAttribute('position')
        let wide = 0, high = 0, low = 9
        for (let i = 0; i < p.count; i++) {
          if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) high = NaN
          if (p.getZ(i) > 0.9) wide = Math.max(wide, Math.abs(p.getY(i)))
          high = Math.max(high, p.getZ(i)); low = Math.min(low, p.getZ(i))
        }
        // Nothing stands out past the platform edge a train is given (station-platforms).
        expect(wide).toBeLessThanOrEqual(spec.half + 0.04)
        expect(high).toBeLessThanOrEqual(WIRE_M + 0.01)
        expect(low).toBeGreaterThan(-0.04)
        return triangles(solid) + triangles(glass)
      })
      expect(n[0]).toBeLessThan(700); expect(n[1]).toBeLessThan(8000); expect(n[2]).toBeLessThan(60000)
    }
  }, 60_000)
  it('stands on the rails: the lowest tread is at their top', () => {
    const p = buildCar(CAR_SPECS.commuter, false, 2).solid.getAttribute('position')
    let tread = 9
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) > 1.067 / 2 + 0.01 && Math.abs(p.getY(i)) < 0.65) tread = Math.min(tread, p.getZ(i))
    expect(tread).toBeCloseTo(0, 2)
  })
  it('picks the kind from what the map says, and the plain one when it says nothing', () => {
    expect(carKindOf({})).toBe('commuter')
    expect(carKindOf({ system: 'tram' })).toBe('tram')
    expect(carKindOf({ system: 'subway' })).toBe('metro')
    expect(carKindOf({ system: 'subway', carM: 16.6 })).toBe('smallMetro')
    expect(carKindOf({ system: 'rail', line: '東海道新幹線' })).toBe('highSpeed')
    expect(carKindOf({ system: 'rail', line: '小田急小田原線' })).toBe('private')
    expect(carKindOf({ system: 'rail', line: '山手線' })).toBe('commuter')
  })
  it('draws a car finely only near the eye', () => {
    const m = createTrainMeshes(), cars = [0, 1, 2].map((i) => ({ x: i * 200, y: 0, z: 0, yaw: 0, pitch: 0, first: false, last: false }))
    m.draw([{ colour: new THREE.Color('red'), cars }], { x: 0, y: 0, z: 0 })
    const drawn = m.group.children.filter((c) => !/glass|shade/.test(c.name)).map((c) => [c.name, (c as THREE.InstancedMesh).count])
    expect(drawn).toEqual([['moving-trains-commuter-mid-2', 1], ['moving-trains-commuter-mid-1', 1], ['moving-trains-commuter-mid-0', 1]])
    m.dispose()
  })
})

describe('platforms beside a track', () => {
  it('knows the side, the stretch and the height', () => {
    const line: RailWay = { id: 'a', pts: [{ x: 0, y: 0, z: 5 }, { x: 0, y: 400, z: 5 }] }
    const [t] = joinTracks([line]), ring = [[1.6, 100], [1.6, 300], [8, 300], [8, 100]].map(([x, y]) => ({ x, y, z: 6.1 }))
    const [b, ...rest] = platformsBeside(t, [ring])
    expect(rest).toHaveLength(0)
    expect(b.up).toBeCloseTo(1.1); expect(b.to - b.from).toBeGreaterThan(185)
    // East of a line that runs north is its right.
    expect(b.side).toBe(t.pts[0].y < t.pts[1].y ? -1 : 1)
  })
})
