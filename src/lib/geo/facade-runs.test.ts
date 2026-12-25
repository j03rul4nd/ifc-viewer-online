import { describe, expect, it } from 'vitest'
import { facadeRuns, insetRing } from './facade-runs'

const no = () => false
/** Counter-clockwise: a 20 × 12 m block whose south-east corner is an arc of 2 m chords. */
function roundedBlock(): Array<{ x: number; y: number }> {
  const ring = [{ x: 0, y: 0 }, { x: 14, y: 0 }]
  for (let i = 1; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); ring.push({ x: 14 + 6 * Math.sin(a), y: 6 - 6 * Math.cos(a) }) }
  ring.push({ x: 20, y: 12 }, { x: 0, y: 12 })
  return ring
}

describe('facade runs', () => {
  it('gives a square four faces of its own', () => {
    const r = facadeRuns([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], 1, no)
    expect(r.map((e) => [e.u0, e.lengthM])).toEqual([[0, 10], [0, 10], [0, 10], [0, 10]])
    expect(r[0].n0).toEqual(r[0].n1)
    expect(r[0].n0.y).toBeCloseTo(-1)
  })
  it('measures a rounded front as one wall, and shades the curve smoothly', () => {
    const r = facadeRuns(roundedBlock(), 1, no)
    // South wall, five chords and the east wall: one face, no blank chord.
    const face = r.slice(0, 7)
    expect(new Set(face.map((e) => e.lengthM.toFixed(6))).size).toBe(1)
    for (let i = 1; i < face.length; i++) expect(face[i].u0).toBeGreaterThan(face[i - 1].u0)
    expect(face[2].n1).toEqual(face[3].n0)
    expect(face[2].n0.x).not.toBeCloseTo(face[2].n1.x, 3)
    // The back walls meet at real corners.
    expect(r[7].u0).toBe(0)
    expect(r[8].u0).toBe(0)
  })
  it('stops at a party wall', () => {
    const ring = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]
    const r = facadeRuns(ring, 1, (i) => i === 0)
    expect(r[0].lengthM).toBeCloseTo(5)
    expect(r[1].lengthM).toBeCloseTo(5)
    expect(r[1].party).toBe(false)
  })
  it('closes round a tower with no corner at all', () => {
    const n = 24, ring = Array.from({ length: n }, (_, i) => ({ x: 8 * Math.cos((i / n) * 2 * Math.PI), y: 8 * Math.sin((i / n) * 2 * Math.PI) }))
    const r = facadeRuns(ring, 1, no)
    expect(new Set(r.map((e) => e.lengthM.toFixed(6))).size).toBe(1)
    expect(Math.max(...r.map((e) => e.u0))).toBeLessThan(r[0].lengthM)
    expect(r[n - 1].n1).toEqual(r[0].n0)
  })
  it('survives a repeated point', () => {
    const r = facadeRuns([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], 1, no)
    for (const e of r) expect(Number.isFinite(e.n0.x + e.n1.y + e.u0 + e.lengthM)).toBe(true)
  })
})

describe('inset ring', () => {
  it('moves every wall inwards by the thickness', () => {
    const q = insetRing([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], 0.3)
    expect(q.map((p) => [+p.x.toFixed(6), +p.y.toFixed(6)])).toEqual([[0.3, 0.3], [9.7, 0.3], [9.7, 9.7], [0.3, 9.7]])
  })
  it('does not shoot out of a needle corner', () => {
    const q = insetRing([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 1 }], 0.3)
    q.forEach((p, i) => expect(Math.hypot(p.x - [0, 20, 20][i], p.y - [0, 0, 1][i])).toBeLessThan(0.61))
  })
})
