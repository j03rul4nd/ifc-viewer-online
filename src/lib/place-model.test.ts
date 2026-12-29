import * as THREE from 'three'
import type { ModelTransform } from '../types'
import { describe, expect, it } from 'vitest'
import { placed } from './evidence/fit'
import { placedFile } from './workspace/round-clash/place'
import { fromIfcAxes } from './measure/measure-math'
import { placeAll, readPlacing, shiftFor, transformOf } from './place-model'

const P = { dx: -12.205, dy: 23.548, dz: 0.12, turnDeg: -12, pivot: [-94, -52] as [number, number] }
describe('a model where somebody said it goes', () => {
  it('is drawn in the same point where it is measured, also when the loader had moved it', () => {
    for (const c of [{ x: 0, y: 0, z: 0 }, { x: -431000, y: -12, z: 4581000 }]) {
      const t = transformOf(P, c), g = new THREE.Object3D(); g.position.set(t.position!.x, t.position!.y, t.position!.z); g.rotation.y = (t.rotation!.y * Math.PI) / 180; g.updateMatrixWorld()
      for (const q of [[3, 4, 5], [-94, -52, 0]] as const) {
        const at = (x: number, y: number, z: number): THREE.Vector3 => { const v = fromIfcAxes({ x, y, z }); return new THREE.Vector3(v.x + c.x, v.y + c.y, v.z + c.z) }, [x, y] = placed(P, q[0], q[1])
        expect(at(q[0], q[1], q[2]).applyMatrix4(g.matrixWorld).distanceTo(at(x, y, q[2] + P.dz))).toBeLessThan(1e-6)
      }
    }
  })
  it('a file in local metres beside one of the map is drawn beside it, not hundreds of kilometres away', () => {
    const c0 = { x: -450_000, y: -30, z: 4_580_000 }, p = { dx: 450_010, dy: 4_580_020, dz: 30, turnDeg: 90, pivot: [0, 0] as [number, number] }, t = transformOf(p, { x: 0, y: 0, z: 0 }, shiftFor(p, { x: 0, y: 0, z: 0 }, [c0]))
    expect(t.position).toEqual({ x: 10, y: 0, z: -20 })
    // Until the one of the map arrives, it is alone: near zero too.
    expect(shiftFor(p, { x: 0, y: 0, z: 0 }, [])).toEqual({ x: -450_010, y: -30, z: 4_580_020 }); expect(shiftFor({ ...P, pivot: [450_000, 4_580_000] }, c0, [])).toBe(c0)
  })
  it('when the one it goes with arrives after it, it goes to it; and one that somebody moved since stays', () => {
    const at = new Map<string, Required<ModelTransform>>(), cs: Record<string, { x: number; y: number; z: number }> = { map: { x: -450_000, y: 0, z: 0 } }, z = { x: 0, y: 0, z: 0 }
    const api = { getModelCoordination: (id: string) => cs[id] ?? null, getModelTransform: (id: string) => at.get(id) ?? { position: z, rotation: z, scale: 1 }, setModelTransform: (t: ModelTransform, id: string) => { at.set(id, { position: z, rotation: z, scale: 1, ...t }) } }, p = { dx: 450_010, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] as [number, number] }
    placeAll(api, ['loc'], { id: 'loc', p }); expect(at.get('loc')!.position.x).toBeCloseTo(0, 6)
    expect(placeAll(api, ['loc', 'map']).map(([id, t]) => [id, t.position!.x])).toEqual([['loc', 10]]); expect(placeAll(api, ['loc', 'map'])).toEqual([])
    at.set('loc', { position: { x: 5, y: 0, z: 0 }, rotation: z, scale: 1 }); expect(placeAll(api, ['loc'])).toEqual([]); expect(at.get('loc')!.position.x).toBe(5)
  })
  it('the triangles that are crossed go to the same point', () => {
    const f = { elements: [{ z: 3 }], positions: Float32Array.of(1, 2, 3), offsets: Uint32Array.of(0, 3), origins: Float64Array.of(431000, 10, -4581000), noShape: [] } as never as Parameters<typeof placedFile>[0]
    const g = placedFile(f, P), [x, y] = placed(P, 431001, 4580997)
    expect(g.origins[0] + g.positions[0]).toBeCloseTo(x, 4); expect(-(g.origins[2] + g.positions[2])).toBeCloseTo(y, 4); expect(g.origins[1] + g.positions[1]).toBeCloseTo(12.12, 4); expect(g.elements[0].z).toBeCloseTo(3.12, 6)
  })
  it('what is not a placing is not obeyed', () => { expect([null, {}, { ...P, dx: 'a' }, { ...P, pivot: [1] }, { ...P, dz: Infinity }].map(readPlacing)).toEqual([null, null, null, null, null]); expect(readPlacing(P)).toEqual(P) })
})
