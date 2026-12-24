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
    for (const v of p) expect(v.y - ground(v.x) - PAVING_M).toBeCloseTo(0.03, 3)
    for (let i = 0; i < p.length; i += 3) expect(new THREE.Vector3().crossVectors(p[i + 1].clone().sub(p[i]), p[i + 2].clone().sub(p[i])).y).toBeGreaterThan(0)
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
  it('builds nothing for a model that never meets the street', () => {
    expect(buildModelGround([{ ...stair, rings: [] }], ground, false)).toBeNull()
  })
})
