import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildModelGround, lidTriangles, PAVING_M } from './model-ground-mesh'
import type { ModelGround } from './model-ground'
import { GROUND_LID } from './road-structures'

const rect = (x0: number, y0: number, x1: number, y1: number): Array<{ x: number; y: number }> => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const ground = (x: number): number => 40 + x * 0.1
const stair: ModelGround = {
  rings: [{ zone: 'open', by: 'stairs', outer: rect(0, 0, 9, 3), holes: [], areaM2: 27 }],
  mouths: [{ x: 9, y: 1.5 }], above: [], below: [rect(-5, -3, 20, 6)], topM: 1, bottomM: -6, minY: 34,
  box: rect(-5, -3, 20, 6) as ModelGround['box'], surfaceAt: (x, z) => (x > 0 && x < 9 && z > 0 && z < 3 ? 34 + x * 0.6 : null), solidAt: () => false,
}
const areaOf = (t: Array<{ x: number; y: number }>): number => Math.abs((t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[1].y - t[0].y) * (t[2].x - t[0].x)) / 2

describe('the lid over an opening', () => {
  it('covers the opening once, holes left out', () => {
    const l = lidTriangles(rect(0, 0, 30, 20), [rect(5, 5, 10, 10)])
    expect(l.reduce((a, t) => a + areaOf(t), 0)).toBeCloseTo(575, 3)
  })
  it('has no crack: an edge inside it is shared by exactly two triangles', () => {
    const seen = new Map<string, number>(), k = (p: { x: number; y: number }): string => `${p.x.toFixed(4)},${p.y.toFixed(4)}`
    for (const t of lidTriangles(rect(0, 0, 30, 20), [rect(5, 5, 10, 10)])) t.forEach((a, i) => {
      const e = [k(a), k(t[(i + 1) % 3])].sort().join('|'); seen.set(e, (seen.get(e) ?? 0) + 1)
    })
    const alone = [...seen].filter(([, n]) => n === 1)
    // Only the rim is alone: 100 m of outside and 20 m of hole.
    const length = alone.reduce((s, [e]) => { const [a, b] = e.split('|').map((q) => q.split(',').map(Number)); return s + Math.hypot(a[0] - b[0], a[1] - b[1]) }, 0)
    expect(length).toBeCloseTo(120, 3)
    expect([...seen.values()].every((n) => n <= 2)).toBe(true)
  })
})

describe('the street opened at a model', () => {
  const built = buildModelGround([stair], ground, false)!
  const mesh = (name: string): THREE.Mesh => built.object.children.find((c) => c.name === name) as THREE.Mesh
  const points = (m: THREE.Mesh): THREE.Vector3[] => { const p = m.geometry.getAttribute('position'); return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).add(m.position)) }

  it('lays the lid on the paving of a sloping street, facing up', () => {
    const p = points(mesh(`${GROUND_LID}-model`))
    for (const v of p) {
      expect(v.y - ground(v.x) - PAVING_M).toBeGreaterThan(0.029)
      expect(v.y - ground(v.x) - PAVING_M).toBeLessThan(0.13)
    }
    for (let i = 0; i < p.length; i += 3) expect(new THREE.Vector3().crossVectors(p[i + 1].clone().sub(p[i]), p[i + 2].clone().sub(p[i])).y).toBeGreaterThan(0)
  })
  it('clears a kerb that crosses the opening', () => {
    const kerbed = (x: number): number => ground(x) + (x > 4.3 ? 0.33 : 0.15)
    const b = buildModelGround([stair], ground, false, kerbed)!, p = points(b.object.children.find((c) => c.name === `${GROUND_LID}-model`) as THREE.Mesh)
    const v = new THREE.Vector3()
    for (let i = 0; i < p.length; i += 3) for (const [s, t] of [[0.2, 0.2], [0.6, 0.2], [0.2, 0.6], [0.34, 0.33], [0.5, 0.5]]) {
      v.copy(p[i]).multiplyScalar(1 - s - t).addScaledVector(p[i + 1], s).addScaledVector(p[i + 2], t)
      expect(v.y).toBeGreaterThan(kerbed(v.x))
    }
  })
  it('lies close to a steep hillside, and over its brow', () => {
    // 45 degrees, then level: the lid used to hang a metre over the slope, with the sky in the gap.
    const hill = (x: number): number => 40 + Math.min(x, 4.3), v = new THREE.Vector3()
    const p = points(buildModelGround([stair], hill, false)!.object.children.find((c) => c.name === `${GROUND_LID}-model`) as THREE.Mesh)
    for (let i = 0; i < p.length; i += 3) for (const [s, t] of [[0, 0], [1, 0], [0, 1], [0.5, 0], [0, 0.5], [0.5, 0.5], [0.34, 0.33]]) {
      v.copy(p[i]).multiplyScalar(1 - s - t).addScaledVector(p[i + 1], s).addScaledVector(p[i + 2], t)
      expect(v.y).toBeGreaterThan(hill(v.x) + PAVING_M)
      if (v.x < 2.5 || v.x > 6) expect(v.y).toBeLessThan(hill(v.x) + PAVING_M + 0.05)
    }
  })
  it('draws the hillside again behind an opening in a slope, under itself, and not in a flat street', () => {
    const named = (h: (x: number) => number): THREE.Mesh | undefined => buildModelGround([stair], h, false)!.object.children.find((c) => c.name === 'model-ground-hill') as THREE.Mesh | undefined
    expect(named(() => 40)).toBeUndefined()
    const hill = (x: number): number => 40 - x * 0.4, p = points(named(hill)!)
    const under = (v: THREE.Vector3): number => hill(v.x) - v.y, near = p.filter((v) => Math.abs(v.x - 4.5) < 40 && Math.abs(v.z - 1.5) < 8)
    expect(near.length).toBeGreaterThan(300)
    for (const v of near) expect(under(v)).toBeCloseTo(0.25, 2)
    expect(p.length / 3).toBeLessThan(30_000)
    for (let i = 0; i < p.length; i += 3) {
      expect(new THREE.Vector3().crossVectors(p[i + 1].clone().sub(p[i]), p[i + 2].clone().sub(p[i])).y).toBeGreaterThan(0)
      const x = (p[i].x + p[i + 1].x + p[i + 2].x) / 3, z = (p[i].z + p[i + 1].z + p[i + 2].z) / 3
      expect(x > 0.01 && x < 8.99 && z > 0.01 && z < 2.99).toBe(false)
    }
    expect(p.reduce((m, v) => Math.max(m, v.x), 0)).toBeGreaterThan(300)
  })
  it('leaves the mouth of a tunnel free of the hillside drawn again', () => {
    // A road at 40 m goes into a hill at x = 9; the ground climbs over the tube, 8 m high, within 12 m.
    const hill = (x: number): number => 40 + Math.max(0, Math.min(x - 9, 60)) * 0.9
    const tunnel: ModelGround = {
      ...stair, rings: [{ zone: 'open', by: 'ramp', outer: rect(0, 0, 9, 9), holes: [], areaM2: 81 }], box: rect(-5, -3, 60, 12) as ModelGround['box'],
      boreRoadAt: (x, z) => (x > 9 && x < 60 && z > -2 && z < 11 ? 40 : null), peakAt: (x, z) => (x > 9 && x < 60 && z > 0 && z < 9 ? 48 : null),
    }
    const at = (...g: ModelGround[]): THREE.Vector3[] => points(buildModelGround(g, hill, false)!.object.children.find((c) => c.name === 'model-ground-hill') as THREE.Mesh)
    const inside = (p: THREE.Vector3[]): number => p.filter((v) => v.x > 10 && v.x < 58 && v.z > 0.5 && v.z < 8.5 && v.y < 47.9).length
    expect(inside(at({ ...tunnel, boreRoadAt: undefined }))).toBeGreaterThan(20)
    expect(inside(at(tunnel))).toBe(0)
    // Nor does the hill round the next file, a toll with a dip of its own, stand in it.
    const toll: ModelGround = { ...stair, rings: [{ zone: 'open', by: 'ramp', outer: rect(-30, 0, -21, 6), holes: [], areaM2: 54 }], box: rect(-35, -3, 12, 9) as ModelGround['box'] }
    expect(inside(at(toll))).toBeGreaterThan(20)
    expect(inside(at(toll, tunnel))).toBe(0)
    // Over the vault and at both sides the hill is still there.
    expect(at(tunnel).some((v) => v.x > 25 && v.x < 55 && v.z > 1 && v.z < 8 && v.y > 48)).toBe(true)
    expect(at(tunnel).some((v) => v.x > 12 && v.x < 18 && v.z > 14)).toBe(true)
  })
  it('hides the hillside from a room under it too: a second lid below the ground, facing down', () => {
    const hill = (x: number): number => 40 - x * 0.4
    const all = buildModelGround([stair], hill, false)!.object.children as THREE.Mesh[]
    const [over, under] = ['model', 'under'].map((n) => points(all.find((c) => c.name === `${GROUND_LID}-${n}`)!))
    expect(under.length).toBe(over.length)
    for (const v of under) expect(hill(v.x) - v.y).toBeCloseTo(0.12, 3)
    for (let i = 0; i < under.length; i += 3) expect(new THREE.Vector3().crossVectors(under[i + 1].clone().sub(under[i]), under[i + 2].clone().sub(under[i])).y).toBeLessThan(0)
  })
  it('lines the edge from the paving down, with no gap to the lid', () => {
    const tops = points(mesh('model-ground-edge'))
    for (const x of [0, 4.5, 9]) expect(tops.some((v) => Math.abs(v.x - x) < 0.6 && Math.abs(v.y - (ground(v.x) + PAVING_M)) < 0.03)).toBe(true)
    expect(Math.min(...tops.map((v) => v.y))).toBeLessThan(35)
  })
  it('hangs no wall across the hall where the roof of the model comes up to the opening', () => {
    const roofed = buildModelGround([{ ...stair, surfaceAt: (x, z) => (x > 0 && x < 9 && z > 0 && z < 3 ? 34 + x * 0.6 : 39) }], ground, false)!
    const low = Math.min(...points(roofed.object.children.find((c) => c.name === 'model-ground-edge') as THREE.Mesh).map((v) => v.y))
    expect(low).toBeGreaterThan(38.4)
  })
  it('keeps the earth behind the model under the water where a river runs past it', () => {
    // Street at 40, bed at 34 from x = 14 on, water at 36.
    const river = buildModelGround([stair], (x) => (x < 14 ? 40 : 34), false)!
    const p = points(river.object.children.find((c) => c.name === 'model-ground-earth') as THREE.Mesh), v = new THREE.Vector3()
    for (let i = 0; i < p.length; i += 3) for (const [s, k] of [[0, 0], [1, 0], [0, 1], [0.5, 0], [0, 0.5], [0.5, 0.5], [0.33, 0.33]]) {
      v.copy(p[i]).multiplyScalar(1 - s - k).addScaledVector(p[i + 1], s).addScaledVector(p[i + 2], k)
      if (v.x > 14) expect(v.y).toBeLessThan(36)
    }
    expect(Math.max(...p.map((q) => q.y))).toBeCloseTo(39.7, 5)
  })
  it('builds nothing for a model that never meets the street', () => {
    expect(buildModelGround([{ ...stair, rings: [] }], ground, false)).toBeNull()
  })
})
