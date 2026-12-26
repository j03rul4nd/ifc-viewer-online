import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createWoods, markLine, markRing, mask, maskAt } from './alpine-woods'

const square = (r: number) => [{ x: -r, z: -r }, { x: r, z: -r }, { x: r, z: r }, { x: -r, z: r }]
const trees = (w: NonNullable<ReturnType<typeof createWoods>>) => {
  const m = new THREE.Matrix4(), out: THREE.Vector3[] = []
  w.built.group.traverse((o) => {
    if (!o.name.startsWith('ski-tree-canopy')) return
    const mesh = o as THREE.InstancedMesh
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); out.push(new THREE.Vector3().setFromMatrixPosition(m)) }
  })
  return out
}
const wood = (cap: number, blocked = (_x: number, _z: number) => false) => createWoods({ rings: [square(900)], halfM: 1000, blocked, groundAt: () => 0, elevation: { scale: 1, offset: 1700 }, cap, treeLineM: 2300 })!

describe('alpine woods', () => {
  it('lays out the next round over several calls, and keeps the old one until it stands', () => {
    const w = wood(3000)
    w.update(0, 0, 400)
    expect(w.update(300, 0, 400, 0)).toBe(false)
    expect(w.planting).toBe(true)
    expect(w.round.x).toBe(0)
    let calls = 1
    while (!w.update(300, 0, 400, 0)) if (++calls > 500) throw new Error('never done')
    expect(calls).toBeGreaterThan(10)
    expect(w.planting).toBe(false)
    expect(w.round.x).toBe(300)
  })

  it('keeps its trees close together and brings the edge in when there are few', () => {
    for (const cap of [800, 5000]) {
      const w = wood(cap)
      w.update(0, 0, 600)
      const all = trees(w), core = w.round.reach * 0.7, near = all.filter((p) => Math.hypot(p.x, p.z) < core)
      expect(all.length).toBeLessThanOrEqual(cap)
      const m2EachTree = (Math.PI * core * core) / near.length
      expect(m2EachTree).toBeGreaterThan(20)
      expect(m2EachTree).toBeLessThan(40)
      w.built.dispose()
    }
  })
  it('plants nothing on a road, and nothing at all seen from the next valley', () => {
    const road = mask(1000, 2.5)
    markLine(road, [{ x: -500, z: 0 }, { x: 500, z: 40 }], 7)
    const w = wood(4000, (x, z) => maskAt(road, x, z))
    w.update(0, 0, 500)
    expect(trees(w).length).toBeGreaterThan(1000)
    expect(trees(w).some((p) => maskAt(road, p.x, p.z))).toBe(false)
    expect(w.update(0, 0, 4000)).toBe(true)
    expect(w.round.reach).toBe(0)
    expect(trees(w).length).toBe(0)
    w.built.dispose()
  })
  it('marks a ring with its hole left out', () => {
    const m = mask(100, 2)
    markRing(m, square(50)); markRing(m, square(10), 0)
    expect(maskAt(m, 40, 40)).toBe(true)
    expect(maskAt(m, 0, 0)).toBe(false)
    expect(maskAt(m, 80, 0)).toBe(false)
  })
})
