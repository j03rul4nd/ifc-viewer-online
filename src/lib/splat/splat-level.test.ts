import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { looseSplatFrame, seatLooseSplat, symmetricEigen3 } from './splat-level'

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

describe('seatLooseSplat', () => {
  // The site hangs 40 below its first camera, as aerial captures do.
  const cases: Array<[string, THREE.Vector3, number]> = [
    ['upside-down and tilted', new THREE.Vector3(0.3, -1, 0.2).normalize(), 1],
    ['scaled', new THREE.Vector3(0.3, -1, 0.2).normalize(), 2.5],
  ]
  it('does not move a splat that arrives level: its frame may be the IFC\'s', () => {
    const pts = site(new THREE.Vector3(0, 1, 0))
    for (let i = 1; i < pts.length; i += 3) pts[i] -= 3.5
    const o = new THREE.Object3D()
    seatLooseSplat(o, looseSplatFrame(pts)!)
    expect(o.position.toArray()).toEqual([0, 0, 0])
    expect(o.quaternion.equals(new THREE.Quaternion())).toBe(true)
  })

  it.each(cases)('stands a %s site on the floor', (_n, up, scale) => {
    const pts = site(up)
    for (let i = 0; i < pts.length; i += 3) { pts[i] -= up.x * 40; pts[i + 1] -= up.y * 40; pts[i + 2] -= up.z * 40 }
    const o = new THREE.Object3D()
    o.scale.setScalar(scale)
    seatLooseSplat(o, looseSplatFrame(pts)!)
    const ys: number[] = []
    for (let i = 0; i < pts.length; i += 3) ys.push(new THREE.Vector3(pts[i], pts[i + 1], pts[i + 2]).applyMatrix4(o.matrixWorld).y)
    ys.sort((a, b) => a - b)
    // The levelling leaves a slight tilt: within 4% of the 100-wide site, against 40 unseated.
    expect(Math.abs(ys[Math.floor(ys.length / 2)])).toBeLessThan(4 * scale)
    expect(ys[0]).toBeGreaterThan(-4 * scale)
    expect(ys[ys.length - 1]).toBeGreaterThan(20 * scale)
  })
})
