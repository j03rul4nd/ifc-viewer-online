import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { shrinkLayer } from './city-lod-budget'
import { shareOutInstances, squareShapes } from './city-levels'
import { packObjectsSteps } from './city-batches'
import { canopyGeometry, trunkGeometry } from './tree-geometry'
import { budgetGate } from './scene-budget'
import { runSliced } from './render-scheduler'

const M = 1 / 40_000_000
const SITE = { x: 0.5, y: 0.37 }

function trees(n: number): THREE.Group {
  const g = new THREE.Group()
  g.position.set(SITE.x, SITE.y, 0)
  g.scale.setScalar(M)
  for (const [name, geo] of [['osm-trees-broadleaf', canopyGeometry('broadleaf')], ['osm-trunks-broadleaf', trunkGeometry('broadleaf')]] as const) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial(), n)
    mesh.name = name
    const m = new THREE.Matrix4()
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, m.makeTranslation(((i * 137) % 1400) - 700, ((i * 911) % 1400) - 700, 3))
    g.add(mesh)
  }
  return g
}
const count = (o: THREE.Object3D, name: string): number => {
  let n = 0
  o.traverse((x) => { if ((x as THREE.InstancedMesh).isInstancedMesh && x.name === name) n += (x as THREE.InstancedMesh).count })
  return n
}

describe('city-lod-budget', () => {
  it('plainer far trees first, then a shorter reach, crowns with their trunks', () => {
    const full = 3_000 * (180 + 10)
    const a = [trees(3_000) as THREE.Object3D]
    shareOutInstances(a, M)
    const plainer = shrinkLayer(a, full * 0.8, SITE, M)!
    expect(plainer.radiusM).toBeNull()
    expect(plainer.triangles).toBeLessThanOrEqual(full * 0.8)
    expect(count(a[0], 'osm-trees-broadleaf')).toBe(3_000)

    const b = [trees(3_000) as THREE.Object3D]
    shareOutInstances(b, M)
    const shorter = shrinkLayer(b, full * 0.25, SITE, M)!
    expect(shorter.radiusM).toBeGreaterThan(250)
    expect(shorter.radiusM).toBeLessThan(900)
    expect(shorter.triangles).toBeLessThanOrEqual(full * 0.25)
    const crowns = count(b[0], 'osm-trees-broadleaf')
    expect(crowns).toBeGreaterThan(0)
    expect(crowns).toBeLessThan(3_000)
    expect(count(b[0], 'osm-trunks-broadleaf')).toBe(crowns)
    // One square's cap is not another's.
    const shapes = new Set<number>()
    b[0].traverse((o) => { const s = squareShapes(o); if (s && o.name === 'osm-trees-broadleaf') shapes.add(s.length) })
    expect(shapes.has(3)).toBe(true)
  })

  it('touches nothing when what would be left is not worth drawing', () => {
    const a = [trees(3_000) as THREE.Object3D]
    shareOutInstances(a, M)
    expect(shrinkLayer(a, 5_000, SITE, M)).toBeNull()
    expect(count(a[0], 'osm-trees-broadleaf')).toBe(3_000)
    // In one piece, never shared out: all or nothing, as before.
    expect(shrinkLayer([trees(500)], 5_000, SITE, M)).toBeNull()
  })

  it('cuts a packed sheet short round the site', async () => {
    const n = 220, pos: number[] = []
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = (i - n / 2) * 6, y = (j - n / 2) * 6
      pos.push(x, y, 0, x + 6, y, 0, x, y + 6, 0)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.map((v) => v * M)), 3))
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial())
    mesh.name = 'osm-green'
    mesh.position.set(SITE.x, SITE.y, 0)
    const objects: THREE.Object3D[] = [mesh]
    await runSliced(packObjectsSteps(objects, M, true))
    expect(objects[0].children.length).toBeGreaterThan(4)
    const small = shrinkLayer(objects, 30_000, SITE, M)!
    expect(small.triangles).toBeLessThanOrEqual(30_000)
    expect(small.radiusM).toBeGreaterThan(250)
  })

  it('the gate says what room there is', () => {
    const gate = budgetGate(1_000)
    expect(gate.fits(5_000)).toBe(true)
    gate.admit(700)
    expect(gate.room).toBe(300)
    expect(gate.fits(301)).toBe(false)
    expect(gate.used).toBe(700)
  })
})
