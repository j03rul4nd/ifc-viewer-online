import { describe, expect, it } from 'vitest'
import { appendElevatedGardens } from './chinese-elevated'
import { appendGreatSpan, spanLine } from './bridge-spans'
import { bridgeForm } from './bridge-form'
import { runToEnd } from './steps'
import { StructureSink } from './road-structures'
import type { Deck, DeckPoint } from './bridge-decks'

const sinkOf = (): StructureSink => new StructureSink({ mToN: 1, detailed: true, z: (e: number) => e, roadZ: (e: number) => e, groundZ: () => 0 } as unknown as ConstructorParameters<typeof StructureSink>[0])
const deck = (over: Partial<Deck> = {}, x = 0): Deck => {
  const points = [0, 40, 80].map((s): DeckPoint => ({ s, x, y: s, e: 10, g: 0, half: 8, nx: -1, ny: 0, below: 0, water: false, low: 0 }))
  return { ids: ['w1'], points, lengthM: 80, functional: 'road', highway: 'motorway', layer: 1, kind: 'box', metal: false, estimated: true, ends: ['bank', 'bank'], runs: [{ from: 0, to: 80, solid: false, depthM: 2, supports: [] }], hung: [], drawn: true, half0: 8, ...over }
}

describe('the garden along an elevated road', () => {
  it('hangs outside both barriers, over the edge of the deck', () => {
    const s = sinkOf()
    expect(runToEnd(appendElevatedGardens(s, [deck()], () => 0))).toBe(62)
    const p = runToEnd(s.positions.toFloat32Steps()), xs = Array.from(p).filter((_, i) => i % 3 === 0), zs = Array.from(p).filter((_, i) => i % 3 === 2)
    expect(Math.min(...xs.map(Math.abs))).toBeGreaterThan(8)
    expect(Math.max(...xs)).toBeLessThan(8.8); expect(Math.min(...xs)).toBeGreaterThan(-8.8)
    expect(Math.max(...zs)).toBeLessThan(11.6)
  })
  it('not between two decks side by side, nor on a ramp by the kerb, a footbridge or a railway', () => {
    expect(runToEnd(appendElevatedGardens(sinkOf(), [deck(), deck({ ids: ['w2'] }, 16.6)], () => 0))).toBe(62)
    const low = deck(); low.points.forEach((p) => { p.e = 2 })
    expect(runToEnd(appendElevatedGardens(sinkOf(), [low, deck({ functional: 'railway', highway: undefined }), deck({ highway: 'residential' })], () => 0))).toBe(0)
  })
})

describe('an old truss over a creek', () => {
  const said = [{ structure: 'truss', old: true }]
  it('has its sides over the road where there is no room under it', () => {
    expect(bridgeForm(said, 105, 4)).toMatchObject({ kind: 'truss', through: true })
    expect(bridgeForm(said, 105, 18).through).toBeUndefined()
    expect(bridgeForm([{ structure: 'truss' }], 105, 4).through).toBeUndefined()
  })
  it('leaves the lorries their height, and stays between the banks', () => {
    const s = sinkOf(), slices = [0, 50, 100].map((x) => ({ s: x / 100, a: { x, y: -8 }, b: { x, y: 8 }, e: 0, g: 0 }))
    appendGreatSpan(s, { kind: 'truss', metal: true, through: true }, spanLine({ slices, lengthM: 100 }, () => ({ z: 6, low: 0 })))
    const p = runToEnd(s.positions.toFloat32Steps())
    let top = 0
    for (let i = 0; i < p.length; i += 3) {
      expect(p[i]).toBeGreaterThan(-1); expect(p[i]).toBeLessThan(101)
      top = Math.max(top, p[i + 2])
      if (Math.abs(p[i + 1]) < 4 && p[i + 2] > 6.4) expect(p[i + 2]).toBeGreaterThan(6 + 4.4)
    }
    expect(top).toBeGreaterThan(14); expect(top).toBeLessThan(18)
    expect(s.triangles).toBeLessThan(4500)
  })
})
