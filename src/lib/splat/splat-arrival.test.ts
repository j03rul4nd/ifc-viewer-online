import { describe, expect, it, vi } from 'vitest'

vi.mock('@sparkjsdev/spark', () => ({}))
import * as THREE from 'three'
import { arrivalViewOf, robustBounds } from './splat-layer'

describe('robustBounds', () => {
  it('ignores floaters far from the subject', () => {
    const xs: number[] = [], ys: number[] = [], zs: number[] = []
    for (let i = 0; i < 1000; i++) { xs.push(i / 100); ys.push(0); zs.push(-(i / 100)) }
    xs.push(5000); ys.push(5000); zs.push(-5000)   // one stray splat
    const b = robustBounds(xs, ys, zs)!
    expect(b.max[0]).toBeLessThan(11)
    expect(b.min[2]).toBeGreaterThan(-11)
  })
  it('is null for nothing or nothing finite', () => {
    expect(robustBounds([], [], [])).toBeNull()
    expect(robustBounds([NaN], [NaN], [NaN])).toBeNull()
  })
})

describe('arrivalViewOf', () => {
  it('looks at the floater crop of a levelled photo capture, not the wide ground around it', async () => {
    // 2000 splats spread over 200 m of ground, the subject (crop) 10 m across at (5, 0, 5).
    const pts: number[][] = []
    for (let i = 0; i < 2000; i++) pts.push([(i % 50) * 4 - 100, 0, Math.floor(i / 50) * 5 - 100])
    const obj = Object.assign(new THREE.Object3D(), {
      forEachSplat(cb: (i: number, c: THREE.Vector3) => void) { pts.forEach((p, i) => cb(i, new THREE.Vector3(p[0], p[1], p[2]))) },
    })
    const wide = (await arrivalViewOf({ object: obj, count: pts.length }))!
    obj.userData.realityCrop = { center: new THREE.Vector3(5, 0, 5), radius: 10 }
    const near = (await arrivalViewOf({ object: obj, count: pts.length }))!
    expect(near.target.toArray()).toEqual([5, 0, 5])
    expect(near.position.distanceTo(near.target)).toBeLessThan(20)
    expect(wide.position.distanceTo(wide.target)).toBeGreaterThan(100)
  })
})
