import { describe, expect, it } from 'vitest'
import { buildRiverStones, riverStones } from './river-stones'

const river = [{ x: -200, z: -4 }, { x: 200, z: -4 }, { x: 200, z: 4 }, { x: -200, z: 4 }]

describe('river stones', () => {
  it('lie along the banks, not under a bridge, and never more than asked', () => {
    const s = riverStones([river], (x) => Math.abs(x) < 10, 500, 1000)
    expect(s.length).toBeGreaterThan(80)
    expect(s.every((p) => Math.abs(Math.abs(p.z) - 4) < 1.3 || Math.abs(Math.abs(p.x) - 200) < 1.3)).toBe(true)
    expect(s.some((p) => Math.abs(p.x) < 10)).toBe(false)
    expect(riverStones([river], () => false, 500, 40)).toHaveLength(40)
  })
  it('sit in the ground and are one draw call', () => {
    const mesh = buildRiverStones([{ x: 1, z: 2, r: 1, turn: 0, sink: 0.4 }], () => 50)!
    expect(mesh.instanceMatrix.array[13]).toBeCloseTo(50.28, 2)
    expect(buildRiverStones([], () => 0)).toBeNull()
  })
})
