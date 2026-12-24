import { describe, expect, it } from 'vitest'
import { Plates } from './entrance-plates'

const add = (p: Plates, ref: string, name?: string): boolean => p.add({ glyph: 'train', ref, name }, false, [0, 0, 0], [1, 0, 0], [0, 0, 1])

describe('the words on station mouths', () => {
  it('draws the same words once, and every plate in one mesh', () => {
    const p = new Plates()
    for (let i = 0; i < 10; i++) add(p, 'A1', 'Harbour')
    const uv = p.mesh()!.geometry.getAttribute('uv')
    expect(p.triangles).toBe(20)
    expect(Array.from(uv.array.slice(0, 12))).toEqual(Array.from(uv.array.slice(12, 24)))
  })

  it('leaves no plate out where there are more than the picture holds', () => {
    const p = new Plates()
    for (let i = 0; i < 200; i++) expect(add(p, String(i), `Exit ${i}`)).toBe(true)
    const uv = p.mesh()!.geometry.getAttribute('uv'), first = (i: number): string => `${uv.getX(i * 6)},${uv.getY(i * 6)}`
    expect(new Set(Array.from({ length: 125 }, (_, i) => first(i))).size).toBe(125)
    // From there on they all share the train.
    expect(new Set(Array.from({ length: 75 }, (_, i) => first(125 + i))).size).toBe(1)
    for (let i = 0; i < uv.count; i++) for (const v of [uv.getX(i), uv.getY(i)]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1) }
  })
})
