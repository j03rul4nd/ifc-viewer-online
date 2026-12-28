import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { flattenProperties } from '../twin/flatten-props'
import { invertLine, shaftGeometry, shaftOf, tubeGeometry, tubeOf, type TubeStyle, guessShaft, guessTube, guessUnitM } from './pipes'
import { buildVectorLayer, DEFAULT_STYLE } from './vector-mesh'
import type { ProjectedFeature } from './geojson'

const S: TubeStyle = { widthField: 'w', heightField: 'h', unitM: 0.001, startField: 'a', endField: 'b' }
const row = (p: Record<string, unknown>) => flattenProperties(p as never)

describe('what a record says of its pipe', () => {
  it('reads millimetres and both invert levels', () => {
    expect(tubeOf(row({ w: 400, h: 600, a: -2.31, b: '-2,45' }), S)).toEqual({ widthM: 0.4, heightM: 0.6, startM: -2.31, endM: -2.45 })
  })
  it('is round without a height, and level with one end only', () => {
    expect(tubeOf(row({ w: 300, a: 1.2 }), S)).toEqual({ widthM: 0.3, heightM: 0.3, startM: 1.2, endM: 1.2 })
  })
  it('is no pipe without a level or a width, nor with the numbers that stand for "not known"', () => {
    expect(tubeOf(row({ w: 300 }), S)).toBeNull()
    expect(tubeOf(row({ a: 1, b: 1 }), S)).toBeNull()
    expect(tubeOf(row({ w: 0, a: 1, b: 1 }), S)).toBeNull()
    expect(tubeOf(row({ w: 300, a: -999, b: 9999 }), S)).toBeNull()
  })
})

describe('the tube', () => {
  it('falls evenly over all its parts', () => {
    const l = invertLine([[{ x: 0, y: 9, z: 0 }, { x: 10, y: 9, z: 0 }], [{ x: 10, y: 9, z: 0 }, { x: 10, y: 9, z: 30 }]], 4, 2)
    expect(l.map((p) => p.map((q) => q.y))).toEqual([[4, 3.5], [3.5, 2]])
  })
  it('stands on its invert, as wide and as high as stated, and is wound outwards', () => {
    const { pos, idx } = tubeGeometry([{ x: 0, y: -2, z: 0 }, { x: 10, y: -2, z: 0 }], 0.4, 0.6, 12)
    const ys = pos.filter((_, i) => i % 3 === 1), zs = pos.filter((_, i) => i % 3 === 2)
    expect(Math.min(...ys)).toBeCloseTo(-2, 6)
    expect(Math.max(...ys)).toBeCloseTo(-1.4, 6)
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(0.4, 6)
    const v = (i: number): THREE.Vector3 => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [v(idx[t]), v(idx[t + 1]), v(idx[t + 2])]
      const n = b.clone().sub(a).cross(c.clone().sub(a)), m = a.clone().add(b).add(c).divideScalar(3)
      expect(n.dot(new THREE.Vector3(0, m.y + 1.7, m.z))).toBeGreaterThan(0)
    }
  })
  it('keeps its width through a bend', () => {
    const { pos } = tubeGeometry([{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 10, y: 0, z: 10 }], 1, 1, 8)
    const mid = pos.slice(8 * 3, 16 * 3), xs = mid.filter((_, i) => i % 3 === 0)
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1, 3) // the mitre, seen along either length
  })
})

describe('a pit', () => {
  const P = { widthField: 'w', depthField: 'd', unitM: 0.001, topField: 't' }
  it('needs its width, its depth and the level of its cover', () => {
    expect(shaftOf(row({ w: 800, d: 1190, t: 0.16 }), P)).toEqual({ widthM: 0.8, depthM: 1.19, topM: 0.16 })
    expect(shaftOf(row({ w: 800, t: 0.16 }), P)).toBeNull()
    expect(shaftOf(row({ w: 800, d: 1190 }), P)).toBeNull()
  })
  it('is wound outwards, floor included', () => {
    const { pos, idx } = shaftGeometry(0, 0, 1, 0, 1, 12)
    const v = (i: number): THREE.Vector3 => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [v(idx[t]), v(idx[t + 1]), v(idx[t + 2])]
      const n = b.clone().sub(a).cross(c.clone().sub(a)), m = a.clone().add(b).add(c).divideScalar(3)
      expect(n.dot(m.y < 0.01 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(m.x, 0, m.z))).toBeGreaterThan(0)
    }
  })
  it('is drawn instead of its symbol, from its cover down', () => {
    const p: ProjectedFeature = { id: 'p', type: 'point', lists: [[{ x: 3, y: 0, z: 0 }]], ringCounts: [], extrusionM: 0, properties: {} }
    const { group, stats } = buildVectorLayer({
      style: DEFAULT_STYLE, heightMode: 'relative', anchorY: 0, ground: () => 5, features: [p, { ...p, id: 'q' }],
      shafts: [{ widthM: 1, depthM: 2, topM: 0 }, null], levelY: (m) => 100 + m,
    })
    expect(stats).toMatchObject({ pipes: 1, points: 1 })
    const b = new THREE.Box3().setFromObject(group.getObjectByName('vector-pipes')!)
    expect([b.min.y, b.max.y]).toEqual([98, 100])
  })
})

describe('a layer of pipes', () => {
  const f = (id: string): ProjectedFeature => ({ id, type: 'line', lists: [[{ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }]], ringCounts: [], extrusionM: 0, properties: {} })
  const base = { style: DEFAULT_STYLE, heightMode: 'relative' as const, anchorY: 0, ground: () => 5 }
  it('is drawn at its own levels, and the feature without them stays on the ground', () => {
    const { group, stats } = buildVectorLayer({
      ...base, features: [f('a'), f('b')],
      tubes: [{ widthM: 0.5, heightM: 0.5, startM: -2, endM: -2.1 }, null], levelY: (m) => 100 + m,
    })
    expect(stats).toMatchObject({ pipes: 1, ribbons: 1 })
    const box = (n: string): THREE.Box3 => new THREE.Box3().setFromObject(group.getObjectByName(n)!)
    expect(box('vector-pipes').min.y).toBeCloseTo(97.9, 5)
    expect(box('vector-pipes').max.y).toBeCloseTo(98.5, 5)
    expect(box('vector-ribbons').min.y).toBeCloseTo(5.15, 5)
  })
  it('is all ribbons where the ground has no level of its own (the flat map)', () => {
    const { stats } = buildVectorLayer({ ...base, features: [f('a')], tubes: [{ widthM: 0.5, heightM: 0.5, startM: -2, endM: -2 }] })
    expect(stats).toMatchObject({ pipes: 0, ribbons: 1 })
  })
})

describe('which field is which', () => {
  const f = (field: string, ...values: number[]) => ({ field, numeric: values.length > 0, values })
  it('knows the names of the Dutch, German and English registers', () => {
    expect(guessTube([f('type'), f('lengte', 30), f('breedteLeiding', 400), f('bobBeginpuntLeiding', -1.7), f('bobEindpuntLeiding', -1.45)]))
      .toEqual({ widthField: 'breedteLeiding', heightField: null, unitM: 0.001, startField: 'bobBeginpuntLeiding', endField: 'bobEindpuntLeiding' })
    expect(guessTube([f('Nennweite', 300), f('Sohle_oben', 45.2), f('Sohle_unten', 44.9)])).toMatchObject({ widthField: 'Nennweite', startField: 'Sohle_oben', endField: 'Sohle_unten' })
    expect(guessTube([f('DIAMETER', 0.3, 0.45), f('INVERT_UP', 12), f('INVERT_DOWN', 11.6)])).toMatchObject({ widthField: 'DIAMETER', unitM: 1, startField: 'INVERT_UP', endField: 'INVERT_DOWN' })
    expect(guessShaft([f('breedtePut', 800), f('hoogtePut', 2070), f('maaiveldhoogte', 0.34)])).toEqual({ widthField: 'breedtePut', depthField: 'hoogtePut', unitM: 0.001, topField: 'maaiveldhoogte' })
  })
  it('leaves empty what it does not find', () => {
    expect(guessTube([f('name'), f('speed', 50)])).toMatchObject({ widthField: null, startField: null, endField: null })
    expect(guessUnitM([])).toBe(0.001)
  })
})
