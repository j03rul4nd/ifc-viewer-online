import { describe, expect, it } from 'vitest'
import { ringTester } from './pond-carve'
import { pointInPolygon } from './context-suppression'

let seed = 7
const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647

/** A long, wavy strip in the map's own tiny numbers, like the plan of a viaduct. */
function strip(n: number, tilt: number): Array<{ x: number; y: number }> {
  const side = (o: number): Array<{ x: number; y: number }> => Array.from({ length: n }, (_, i) => {
    const t = i / n
    return { x: 0.5 + t * 1e-4 + rnd() * 1e-7, y: 0.37 + tilt * t * 1e-4 + Math.sin(t * 20) * 4e-6 + o + rnd() * 1e-7 }
  })
  return [...side(0), ...side(2e-6).reverse()]
}

describe('ringTester on the plan of a long model', () => {
  it('answers what the plain walk answers, corners and edges included', () => {
    for (const ring of [strip(8, 1), strip(900, 0), strip(900, 1), strip(3000, -3)]) {
      const inside = ringTester(ring)
      const points = [...ring, ...ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } })]
      for (let i = 0; i < 3000; i++) points.push({ x: 0.49999 + rnd() * 1.2e-4, y: 0.3696 + rnd() * 8e-4 })
      for (let i = 0; i < 2000; i++) { const p = ring[Math.floor(rnd() * ring.length)]; points.push({ x: p.x + (rnd() - 0.5) * 4e-6, y: p.y + (rnd() - 0.5) * 4e-6 }) }
      let yes = 0
      for (const p of points) { const plain = pointInPolygon(p, ring); if (plain) yes++; if (inside(p.x, p.y) !== plain) throw new Error(`${p.x},${p.y}`) }
      expect(yes).toBeGreaterThan(0)
    }
  })
  it('survives a ring with nothing in it', () => {
    expect(ringTester([])(0, 0)).toBe(false)
    expect(ringTester(Array.from({ length: 40 }, (_, i) => ({ x: i, y: 1 })))(3, 1)).toBe(false)
    expect(ringTester(Array.from({ length: 40 }, () => ({ x: NaN, y: NaN })))(3, 1)).toBe(false)
  })
  it('meets a small part of a long ring only', () => {
    let reads = 0
    const ring = strip(3000, 3).map((p) => ({ x: p.x, get y() { reads++; return p.y } }))
    const inside = ringTester(ring)
    reads = 0
    for (let i = 0; i < 200; i++) inside(0.50005, 0.37 + i * 1.5e-6)
    expect(reads).toBeLessThan(200 * ring.length * 0.1)
  })
})
