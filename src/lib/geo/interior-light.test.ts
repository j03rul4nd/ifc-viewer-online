import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createInteriorLight, INTERIOR_GLOW } from './interior-light'

const model = (material: THREE.Material, minY: number, maxY: number) => {
  const object = new THREE.Group()
  object.add(new THREE.Mesh(new THREE.BufferGeometry(), material))
  return { object, box: new THREE.Box3(new THREE.Vector3(-10, minY, -10), new THREE.Vector3(10, maxY, 10)) }
}
const street = (): number => 0

describe('interior light', () => {
  it('lights a station by night and puts it back by day', () => {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff })
    const light = createInteriorLight()
    light.sweep([model(m, -18, 4)], street, 1)
    expect(m.emissive.r).toBeCloseTo(INTERIOR_GLOW)
    light.sweep([model(m, -18, 4)], street, 0)
    expect(m.emissive.r).toBe(0)
  })

  it('leaves a building with a basement alone, and what it shares with a station', () => {
    const shared = new THREE.MeshLambertMaterial({ color: 0xffffff }), only = new THREE.MeshLambertMaterial({ color: 0xff0000 })
    const station = model(shared, -18, 4)
    station.object.add(new THREE.Mesh(new THREE.BufferGeometry(), only))
    createInteriorLight().sweep([station, model(shared, -8, 40)], street, 1)
    expect(shared.emissive.r).toBe(0)
    expect(only.emissive.r).toBeCloseTo(INTERIOR_GLOW)
  })

  it('does nothing where the map has no ground', () => {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff })
    createInteriorLight().sweep([model(m, -18, 4)], () => null, 1)
    expect(m.emissive.r).toBe(0)
  })
})
