import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { placeBesideModel } from './import'

function stub(min: THREE.Vector3, max: THREE.Vector3) {
  const object = new THREE.Group()
  const local = new THREE.Box3(min, max)
  const world = () => { object.updateMatrixWorld(true); return local.clone().applyMatrix4(object.matrixWorld) }
  return { object, bounds: world, subjectBounds: world }
}

describe('placeBesideModel', () => {
  it('moves a capture that cuts through the model to its side, floor on floor', () => {
    const model = new THREE.Box3(new THREE.Vector3(-10, 0, -5), new THREE.Vector3(10, 8, 5))
    const layer = stub(new THREE.Vector3(-1, -3, -1), new THREE.Vector3(1, -1, 1))
    const b = placeBesideModel(layer, model)
    expect(b.intersectsBox(model)).toBe(false)
    expect(b.min.x).toBeGreaterThan(model.max.x)
    expect(b.min.y).toBeCloseTo(model.min.y, 6)
    // Scaled to the model's plan size.
    expect(b.max.x - b.min.x).toBeCloseTo(20, 6)
  })

  it('stays clear of captures placed before it', () => {
    const model = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 5, 10))
    const occupied = model.clone().union(new THREE.Box3(new THREE.Vector3(12, 0, 0), new THREE.Vector3(30, 5, 10)))
    const b = placeBesideModel(stub(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1)), model, occupied)
    expect(b.min.x).toBeGreaterThan(30)
  })
})
