import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { looseSplatFrame, symmetricEigen3 } from './splat-level'

/** A flat ground 100×100 with a few towers rising along `up`, in a tilted frame. */
function site(up: THREE.Vector3): Float32Array {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.clone().normalize())
  const out: number[] = []
  let seed = 1
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let i = 0; i < 4000; i++) {
    const tower = i % 20 === 0
    const p = new THREE.Vector3((rnd() - 0.5) * 100, tower ? rnd() * 30 : rnd() * 0.5, (rnd() - 0.5) * 100)
    if (tower) { p.x = p.x * 0.1 + 10; p.z = p.z * 0.1 - 10 }
    p.applyQuaternion(q)
    out.push(p.x, p.y, p.z)
  }
  return new Float32Array(out)
}

describe('looseSplatFrame', () => {
  it('levels a COLMAP-style upside-down, tilted site so its ground faces +Y', () => {
    const up = new THREE.Vector3(0.3, -1, 0.2).normalize()
    const f = looseSplatFrame(site(up))!
    expect(f).not.toBeNull()
    const levelled = up.clone().applyQuaternion(f.quaternion)
    expect(levelled.y).toBeGreaterThan(0.99)
  })

  it('leaves an already levelled splat as it is', () => {
    const f = looseSplatFrame(site(new THREE.Vector3(0, 1, 0)))!
    expect(f.quaternion.equals(new THREE.Quaternion())).toBe(true)
    expect(f.crop.radius).toBeGreaterThan(0)
  })

  it('does not touch a cloud that is not a flat site', () => {
    const out: number[] = []
    for (let i = 0; i < 3000; i++) out.push(Math.sin(i) * 10, Math.cos(i * 1.3) * 10, Math.sin(i * 0.7) * 10)
    expect(looseSplatFrame(new Float32Array(out))).toBeNull()
  })

  it('symmetricEigen3 recovers a diagonal', () => {
    const { values } = symmetricEigen3([[3, 0, 0], [0, 1, 0], [0, 0, 2]])
    expect([...values].sort()).toEqual([1, 2, 3])
  })
})
