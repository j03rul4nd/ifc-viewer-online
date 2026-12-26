import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildPlatform, insidePlatform, platformFrom, platformHeight } from './snow-platform'

// A river along z = 0 between two banks, the south one three metres higher.
const ground = (_x: number, z: number) => (Math.abs(z) < 12 ? 90 : z > 0 ? 103 : 100)
const ring = [{ x: -30, z: -20 }, { x: 30, z: -20 }, { x: 30, z: 20 }, { x: -30, z: 20 }]

describe('snow platform', () => {
  const p = platformFrom([...ring, ring[0]], ground)!
  it('rests on both banks and slopes evenly from one to the other', () => {
    expect(platformHeight(p, 0, -19.9)).toBeCloseTo(100.35, 1)
    expect(platformHeight(p, 0, 19.9)).toBeCloseTo(103.35, 1)
    expect(platformHeight(p, 0, 0)).toBeCloseTo(101.85, 1)
    expect(insidePlatform(p, 0, 0)).toBe(true)
    expect(insidePlatform(p, 0, 25)).toBe(false)
  })
  it('never lets the ground through, and leaves a footbridge to the bridges', () => {
    const g = buildPlatform(p, ground), deck = (g.children[0] as THREE.Mesh).geometry.getAttribute('position')
    for (let i = 0; i < deck.count; i++) expect(deck.getY(i)).toBeGreaterThan(ground(deck.getX(i), deck.getZ(i)))
    expect(platformFrom([{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: 30, z: 3 }, { x: 0, z: 3 }], ground)).toBeNull()
  })
})
