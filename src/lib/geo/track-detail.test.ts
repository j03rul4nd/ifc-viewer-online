import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { appendRailDetail } from './rail-detail'
import { createTrackDetail, type SleeperAt } from './track-detail'
import { mastForm, CARRIER_M } from './mast-form'

const U = 1e-7
const lay = (length: number): SleeperAt[] => {
  const out: SleeperAt[] = []
  appendRailDetail({ push: () => 0 } as never, { push: () => 0 } as never, [new THREE.Vector2(0, 0), new THREE.Vector2(length * U, 0)], U, () => 0, 1.067, true, undefined, true, false, (x, y, z, yaw) => out.push({ x, y, z, yaw, gauge: 1.067, stone: true }))
  return out
}
const look = (g: THREE.Group, x: number): Record<string, number> => {
  const camera = new THREE.PerspectiveCamera(); camera.position.set(x * U, 2 * U, 2 * U); camera.updateMatrixWorld()
  const asks = g.children.find((c) => c.name === 'osm-track-sleepers') as THREE.InstancedMesh
  asks.onBeforeRender(null as never, null as never, camera, null as never, null as never, null as never)
  return Object.fromEntries(g.children.map((c) => [c.name.replace('osm-track-', ''), (c as THREE.InstancedMesh).count]))
}

describe('track detail near the eye', () => {
  it('dresses the sleepers there are, and only those round the eye', () => {
    const all = lay(3000), g = createTrackDetail(all, U)!
    expect(all).toHaveLength(5000)
    const near = look(g, 1500)
    expect(near.sleepers).toBeGreaterThan(250); expect(near.sleepers).toBeLessThan(280)
    expect(near.rails).toBe(near.sleepers * 2); expect(near.fastenings).toBe(near.stones * 2)
    const m = new THREE.Matrix4(), p = new THREE.Vector3()
    ;(g.children.find((c) => c.name === 'osm-track-sleepers') as THREE.InstancedMesh).getMatrixAt(0, m); p.setFromMatrixPosition(m)
    expect(Math.abs(p.x / U - 1500)).toBeLessThan(0.7)
    expect(look(g, 9000).sleepers).toBe(0)
  })
  it('is nothing where no track lies', () => { expect(createTrackDetail([], U)).toBeNull() })
  it('reaches the wire with the arm of the mast', () => {
    const g = mastForm(3.4); g.computeBoundingBox()
    expect(g.boundingBox!.max.x).toBeGreaterThan(3.4); expect(g.boundingBox!.max.z).toBeGreaterThan(CARRIER_M)
  })
})
