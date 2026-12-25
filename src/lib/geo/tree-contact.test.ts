import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildTreeContact } from './tree-contact'

const inst = (name: string, at: Array<[number, number, number, number]>): THREE.InstancedMesh => {
  const m = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), at.length)
  m.name = name
  at.forEach(([x, y, z, r], i) => m.setMatrixAt(i, new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r, 1))))
  return m
}
const placed = (d: THREE.InstancedMesh) => Array.from({ length: d.count }, (_, i) => {
  const m = new THREE.Matrix4(); d.getMatrixAt(i, m)
  const p = new THREE.Vector3(), s = new THREE.Vector3(); m.decompose(p, new THREE.Quaternion(), s)
  return { p, r: s.x }
})

describe('buildTreeContact', () => {
  it('lies at the foot of the trunk and as wide as the crown, in one draw', () => {
    const g = new THREE.Group()
    g.add(inst('osm-trunks-broadleaf', [[1, 2, 5, 0.2], [8, 2, 6, 0.2]]), inst('osm-trees-broadleaf', [[1, 2, 9, 4], [8, 2, 10, 3]]),
      inst('osm-trees-palm-authored', [[0, 0, 1, 2]]))
    const d = buildTreeContact(g, 0.05)!
    const all = placed(d)
    expect(d.count).toBe(3)
    expect(all[0].p.z).toBeCloseTo(5.05); expect(all[1].p.z).toBeCloseTo(6.05); expect(all[2].p.z).toBeCloseTo(1.05)
    expect(all[0].r).toBeGreaterThan(all[1].r)
    expect(d.userData.noShadow).toBe(true)
  })
  it('leaves alone the trees that already have one, and an empty layer', () => {
    const g = new THREE.Group()
    g.add(inst('osm-trees-oak-authored', [[0, 0, 0, 1]]), inst('osm-trees-oak-authored-contact', [[0, 0, 0, 1]]))
    expect(buildTreeContact(g, 0.05)).toBeNull()
    expect(buildTreeContact(new THREE.Group(), 0.05)).toBeNull()
  })
})
