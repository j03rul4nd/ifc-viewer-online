import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { buildSnowGuns, fanParts, lanceParts } from './snow-guns'
import { fuse } from './lift-parts'
import type { PistePole } from './piste-field'

const spots = (n: number): PistePole[] => Array.from({ length: n }, (_, i) => ({ x: 20, z: i * 72, heading: 0, side: 1, piste: 0, along: i * 72 }))

describe('snow guns beside a run', () => {
  it('stand on the ground outside the edge, lean over the run, and are marked as a guess', () => {
    const g = buildSnowGuns(spots(12), (_, z) => z * 0.2)!
    expect(g.count).toBe(12)
    expect(g.group.userData.estimated).toMatch(/guns/)
    const at = new THREE.Vector3(), m = new THREE.Matrix4(), lean = new THREE.Vector3()
    const mesh = g.group.children.find((c) => c.name === 'ski-gun-lance-far') as THREE.InstancedMesh
    mesh.getMatrixAt(0, m)
    at.setFromMatrixPosition(m)
    lean.set(0, 0, 1).transformDirection(m)
    // Going down +z the right-hand edge is at −x of the run, so the run lies towards +x of it.
    expect(at.y).toBeCloseTo(at.z * 0.2, 5)
    expect(Math.sign(20 - at.x)).toBe(Math.sign(lean.x))
    g.dispose()
  })

  it('draws nothing where there is no edge or no ground', () => {
    expect(buildSnowGuns([], () => 0)).toBeNull()
    expect(buildSnowGuns(spots(3), () => null)).toBeNull()
  })

  it('is cheap from afar', () => {
    const tris = (p: ReturnType<typeof lanceParts>): number => fuse(p).getAttribute('position').count / 3
    expect(tris(lanceParts(false))).toBeLessThan(40)
    expect(tris(fanParts(false))).toBeLessThan(90)
    expect(tris(fanParts(true))).toBeLessThan(1400)
  })
})
