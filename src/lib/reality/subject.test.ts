import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { opticalFocus, subjectBox } from './subject'
import { frustumSizeFor } from './reality-layer'
import { SRGB_TO_LINEAR } from './sparse-points'
import { boxesOverlap } from './cinematic'
import type { CameraPose, SparsePointCloud, Vec3 } from './types'

/** n cameras on a circle of radius r around `c`, at height h, looking at c. */
function ring(n: number, r: number, c: Vec3 = [0, 0, 0], h = 5): CameraPose[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 1.5
    const pos = new THREE.Vector3(c[0] + r * Math.cos(a), c[1] + h, c[2] + r * Math.sin(a))
    const m = new THREE.Matrix4().lookAt(pos, new THREE.Vector3(...c), new THREE.Vector3(0, 1, 0))
    const q = new THREE.Quaternion().setFromRotationMatrix(m)
    return { name: `f${i}`, position: pos.toArray() as Vec3, quaternion: [q.x, q.y, q.z, q.w] }
  })
}

function cloud(core: number, outliers: number, c: Vec3): SparsePointCloud {
  const pts: number[] = []
  let s = 7
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  for (let i = 0; i < core; i++) pts.push(c[0] + (rnd() - 0.5) * 4, c[1] + rnd() * 6, c[2] + (rnd() - 0.5) * 4)
  for (let i = 0; i < outliers; i++) pts.push(c[0] + 500 + rnd() * 100, c[1] - 300, c[2] + 800)
  return { positions: new Float32Array(pts), colors: new Uint8Array(pts.length).fill(128) }
}

describe('subject of a capture', () => {
  it('finds where an orbit of cameras looks', () => {
    const f = opticalFocus(ring(40, 20, [3, 1, -2]))!
    expect(f[0]).toBeCloseTo(3, 3); expect(f[1]).toBeCloseTo(1, 3); expect(f[2]).toBeCloseTo(-2, 3)
  })
  it('has no focus for parallel cameras', () => {
    const p = ring(1, 10)[0]
    expect(opticalFocus([p, { ...p, position: [p.position[0] + 1, p.position[1], p.position[2]] }])).toBeNull()
  })
  it('crops far outliers: the box is the building, not the halo', () => {
    const b = subjectBox(ring(40, 20, [0, 0, 0], 3), cloud(2000, 300, [0, 0, 0]))
    expect(b.radius).toBeLessThan(6)
    expect(b.max[0]).toBeLessThan(3); expect(b.min[1]).toBeGreaterThan(-1)
  })
  it('falls back to the camera centres without points', () => {
    const b = subjectBox(ring(8, 10), null)
    expect(b.radius).toBeGreaterThan(5)
  })
  it('frustum size is ~5 % of the subject, floored for dense video paths', () => {
    const far: Vec3[] = [[0, 0, 0], [10, 0, 0], [20, 0, 0], [30, 0, 0]]
    expect(frustumSizeFor(10, far)).toBeCloseTo(0.5)
    const dense: Vec3[] = Array.from({ length: 50 }, (_, i) => [i * 0.01, 0, 0] as Vec3)
    expect(frustumSizeFor(10, dense)).toBeCloseTo(0.4)
  })
  it('COLMAP sRGB colours are linearised for three', () => {
    expect(SRGB_TO_LINEAR[0]).toBe(0)
    expect(SRGB_TO_LINEAR[255]).toBeCloseTo(1, 5)
    expect(SRGB_TO_LINEAR[128]).toBeCloseTo(0.2158, 3)
  })
  it('a splat of another place does not overlap the subject', () => {
    const subject = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 10, 10))
    expect(boxesOverlap(subject, new THREE.Box3(new THREE.Vector3(5, 5, 5), new THREE.Vector3(6, 6, 6)))).toBe(true)
    expect(boxesOverlap(subject, new THREE.Box3(new THREE.Vector3(100, 0, 0), new THREE.Vector3(101, 1, 1)))).toBe(false)
  })
})
