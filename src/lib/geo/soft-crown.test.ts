import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { softenCrownNormals } from './osm-scene'
import { canopyGeometry } from './tree-geometry'

describe('stylized crown normals (T-364)', () => {
  it('bends leaf normals outward from the crown centre and leaves bark alone', () => {
    const geo = new THREE.BoxGeometry(2, 2, 2).toNonIndexed()
    const n0 = Array.from(geo.getAttribute('normal').array as Float32Array)
    const leaf = new Float32Array(geo.getAttribute('position').count).fill(1)
    leaf[0] = 0
    softenCrownNormals(geo, leaf)
    const p = geo.getAttribute('position'), n = geo.getAttribute('normal')
    for (let i = 1; i < p.count; i++) {
      const out = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize()
      expect(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)).dot(out)).toBeGreaterThan(0.9)
    }
    expect([n.getX(0), n.getY(0), n.getZ(0)]).toEqual(n0.slice(0, 3))
  })

  it('builds authored crowns without normals instead of skipping them', () => {
    const geo = new THREE.SphereGeometry(1, 6, 4)
    geo.deleteAttribute('normal')
    softenCrownNormals(geo, new Float32Array(geo.getAttribute('position').count).fill(1))
    expect(geo.getAttribute('normal')).toBeDefined()
  })

  it('gives the procedural broadleaf soft, mostly outward normals', () => {
    const g = canopyGeometry('broadleaf')
    g.computeBoundingBox()
    const c = g.boundingBox!.getCenter(new THREE.Vector3())
    const p = g.getAttribute('position'), n = g.getAttribute('normal')
    let outward = 0
    for (let i = 0; i < p.count; i++) {
      const d = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(c).normalize()
      if (new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)).dot(d) > 0) outward++
    }
    expect(outward / p.count).toBeGreaterThan(0.9)
  })
})
