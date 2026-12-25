import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { drawnTopSteps } from './drawn-top'

const run = (meshes: THREE.Mesh[], ground = (): number => 0): ((x: number, z: number) => number | null) => {
  const it = drawnTopSteps(meshes, [{ x0: -5, x1: 5, z0: -5, z1: 5 }], ground)
  for (;;) { const r = it.next(); if (r.done) return r.value }
}
/** A sheet 40 m wide laid flat at a height, in a parent turned and scaled as the map is. */
const sheet = (y: number, size = 40): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size / 100, size / 100)), root = new THREE.Group()
  root.rotation.x = -Math.PI / 2; root.scale.setScalar(100); root.position.y = y; root.add(m)
  root.updateMatrixWorld(true)
  return m
}

describe('how high the street is drawn', () => {
  it('reads the highest surface laid on the relief', () => {
    const at = run([sheet(0.16), sheet(0.31)])
    expect(at(1.2, -3.4)).toBeCloseTo(0.31, 4)
    expect(at(-4.4, 4.1)).toBeCloseTo(0.31, 4)
  })
  it('does not take a deck over the street, nor a tunnel under it, for the street', () => {
    const at = run([sheet(0.3), sheet(5), sheet(-4)])
    expect(at(0.3, 0.3)).toBeCloseTo(0.3, 4)
  })
  it('says nothing where nothing is laid', () => {
    expect(run([sheet(0.3, 2)])(4, 4)).toBeNull()
  })
})
