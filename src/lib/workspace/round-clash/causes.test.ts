import { describe, expect, it } from 'vitest'
import { causesOf } from './causes'
import type { MovedModel } from './moved'
import type { ClashCause, ClashElement, ClashSide, RoundClash } from './types'

const SIDES: ClashSide[] = ['A', 'S', 'M'].map((stream) => ({ deliveryId: `d${stream}`, stream, label: 'v1', fileName: `${stream}.ifc` }))
const el = (d: number, g: string, c: string, o: Partial<ClashElement> = {}): ClashElement => ({ d, g, n: g, c, ...o })
const beam = (g: string, o: Partial<ClashElement> = {}): ClashElement => el(1, g, 'IFCBEAM', { s: 'P1', z: 3, t: 'HEB', ...o })
const duct = (g: string, o: Partial<ClashElement> = {}): ClashElement => el(2, g, 'IFCDUCTSEGMENT', { s: 'L1', z: 3.1, t: 'D200', ...o })
const hit = (a: ClashElement, b: ClashElement, o: Partial<RoundClash> = {}): RoundClash => ({ a, b, kind: 'hard', depth: 0.1, at: [0, 0, 6], ...o })
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const shuffle = <T,>(l: readonly T[], seed: number): T[] => l.map((x, i) => ({ x, k: Math.sin((i + 1) * seed) })).sort((p, q) => p.k - q.k).map((p) => p.x)

/** Every crossing once, and `show` is one of its own. */
function whole(clashes: readonly RoundClash[], causes: readonly ClashCause[]): void {
  expect(causes.flatMap((c) => c.clashes).sort((p, q) => p - q)).toEqual(range(clashes.length))
  for (const c of causes) expect(c.clashes).toContain(c.show)
}

describe('causes of the clashes', () => {
  it('nothing in, nothing out', () => expect(causesOf([], SIDES)).toEqual([]))

  it('one beam against 14 ducts is one decision, about the beam', () => {
    const l = range(14).map((i) => hit(beam('V12'), duct(`d${i}`, { t: `T${i}` }), { depth: i === 9 ? 0.4 : 0.1 })), [c, ...rest] = causesOf(l, SIDES)
    expect(rest).toEqual([]); whole(l, [c])
    expect(c).toMatchObject({ kind: 'one-element', main: { g: 'V12' }, classes: ['IFCBEAM', 'IFCDUCTSEGMENT'], show: 9, storeys: ['P1'] })
    expect(c.params).toMatchObject({ n: 14, a: 1, b: 14, kindsB: 1, sideA: 1, sideB: 2 })
  })
  it('the one element can be of the second model: its class still goes first', () => {
    const [c] = causesOf(range(5).map((i) => hit(beam(`b${i}`, { t: `T${i}` }), duct('D1'))), SIDES)
    expect(c).toMatchObject({ kind: 'one-element', main: { g: 'D1' }, classes: ['IFCDUCTSEGMENT', 'IFCBEAM'], params: { a: 1, b: 5, sideA: 2, sideB: 1 } })
  })
  it('no single element is blamed when the ones it crosses cross as much', () => {
    // 4 beams × 4 ducts, all with all: nobody stands out.
    const l = range(4).flatMap((i) => range(4).map((k) => hit(beam(`b${i}`), duct(`d${k}`)))), causes = causesOf(l, SIDES)
    expect(causes.map((c) => c.kind)).toEqual(['same-pair']); whole(l, causes)
  })
  it('three crossings are not enough to blame one element', () => {
    expect(causesOf(range(3).map((i) => hit(beam('V12'), duct(`d${i}`))), SIDES).map((c) => c.kind)).toEqual(['same-pair'])
  })
  it('a tie between two elements is settled by id, not by order', () => {
    const l = ['V2', 'V1'].flatMap((g) => range(4).map((i) => hit(beam(g), duct(`${g}-${i}`)))), got = causesOf(l, SIDES), back = causesOf([...l].reverse(), SIDES)
    expect(got.map((c) => c.main?.g).sort()).toEqual(['V1', 'V2'])
    expect(back.map((c) => [c.id, c.main?.g])).toEqual(got.map((c) => [c.id, c.main?.g]))
  })
  it('its crossings with two other models are two decisions: two people', () => {
    const l = [...range(4).map((i) => hit(el(0, `w${i}`, 'IFCWALL'), beam('V12'))), ...range(5).map((i) => hit(beam('V12'), duct(`d${i}`)))], causes = causesOf(l, SIDES)
    expect(causes.map((c) => [c.kind, c.clashes.length])).toEqual([['one-element', 5], ['one-element', 4]]); whole(l, causes)
  })

  const column = (storey: number, o: Partial<RoundClash> = {}, k = 0): RoundClash => hit(beam(`b${storey}-${k}`, { s: `P${storey}`, z: storey * 3 }), duct(`d${storey}-${k}`, { s: `L${storey}`, z: storey * 3 + 0.1 }), { at: [storey * 40, 0, storey * 3 + 2.5], ...o })
  it('the same two types at the same height, storey after storey', () => {
    const l = [1, 2, 3].map((s) => column(s)), [c, ...rest] = causesOf(l, SIDES)
    expect(rest).toEqual([])
    expect(c).toMatchObject({ kind: 'repeated', storeys: ['P1', 'P2', 'P3'], params: { n: 3, storeys: 3, where: 'height', height: 2.5, typeA: 'HEB', typeB: 'D200' } })
  })
  it('at the foot and at the head of each frame: one height for the slabs, one decision', () => {
    const slab = (n: number): ClashElement => el(2, `s${n}`, 'IFCSLAB', { s: `L${n}`, z: n * 3.2, t: 'SLB' }), frame = (n: number): ClashElement => beam(`f${n}`, { s: `P${n}`, z: n * 3.2 })
    const l = [1, 2, 3, 4].flatMap((n) => [n, n + 1].map((k) => hit(frame(n), slab(k), { at: [n * 20, 0, k * 3.2 - 0.1] }))), causes = causesOf(l, SIDES)
    expect(causes).toHaveLength(1); expect(causes[0]).toMatchObject({ kind: 'repeated', params: { n: 8, height: -0.1 } }); whole(l, causes)
  })
  it('at the same place in plan when the height changes: a riser', () => {
    const [c] = causesOf([1, 2, 3].map((s) => column(s, { at: [10 + s * 0.1, 5, s * 3 + s * 0.6] })), SIDES)
    expect(c).toMatchObject({ kind: 'repeated', params: { where: 'plan', storeys: 3 } })
  })
  it('neither the height nor the place: it is not repeated', () => {
    expect(causesOf([1, 2, 3].map((s) => column(s, { at: [s * 40, 0, s * 3 + s * 0.6] })), SIDES).map((c) => c.kind)).toEqual(['single', 'single', 'single'])
  })
  it('without types it is not said that a detail repeats', () => {
    const bare = [1, 2, 3].map((s) => { const c = column(s); return { ...c, a: { ...c.a, t: undefined } } })
    expect(causesOf(bare, SIDES).every((c) => c.kind === 'single')).toBe(true)
  })
  it('all on one storey is not "storey after storey"', () => {
    expect(causesOf(range(3).map((k) => column(1, {}, k)), SIDES).map((c) => c.kind)).toEqual(['same-pair'])
  })

  it('the storey is the height and not the name', () => {
    // Two names 15 cm apart, one storey; one name at two heights, two storeys.
    const a = hit(beam('b1', { s: 'Nivel 2', z: 6, t: 'x' }), duct('d1')), b = hit(beam('b2', { s: 'N2 forjado', z: 5.85, t: 'y' }), duct('d2'))
    const [c, ...rest] = causesOf([a, b], SIDES)
    expect(rest).toEqual([]); expect(c).toMatchObject({ kind: 'same-pair', storeys: ['N2 forjado'] })
    expect(causesOf([a, hit(beam('b3', { s: 'Nivel 2', z: 12, t: 'y' }), duct('d2'))], SIDES)).toHaveLength(2)
  })

  it('the copies of one model are one cleaning', () => {
    const l = [...range(3).map((i) => hit(beam(`b${i}`), beam(`c${i}`), { kind: 'duplicate', depth: undefined })), hit(duct('d1'), duct('d2'), { kind: 'duplicate', depth: undefined })], causes = causesOf(l, SIDES)
    expect(causes.map((c) => [c.kind, c.clashes.length])).toEqual([['duplicates', 3], ['duplicates', 1]]); whole(l, causes)
  })

  it('a model out of place comes first, and only with what was proven', () => {
    const l = range(6).map((i) => hit(beam('V12'), duct(`d${i}`))), moved: MovedModel[] = [{ a: 1, b: 2, by: [0.3, 0.4, 0], twins: 20, clashes: [0, 1] }]
    const causes = causesOf(l, SIDES, moved)
    whole(l, causes)
    expect(causes.find((c) => c.kind === 'moved-model')).toMatchObject({ clashes: [0, 1], params: { by: 0.5, x: 0.3, y: 0.4, twins: 20 } })
    expect(causes.find((c) => c.kind === 'one-element')?.clashes).toHaveLength(4)
    expect(causesOf(l, SIDES).some((c) => c.kind === 'moved-model')).toBe(false)
  })

  it('the order of the list changes nothing, and neither does one model more', () => {
    const l = [
      ...range(9).map((i) => hit(beam('V12'), duct(`d${i}`))), ...range(4).flatMap((s) => range(3).map((k) => column(s, {}, k))),
      ...range(5).map((i) => hit(el(0, `w${i % 2}`, 'IFCWALL', { s: 'PB', z: 0 }), duct(`x${i}`), { depth: 0.1 * i })), hit(beam('z1'), beam('z2'), { kind: 'duplicate' }), hit(el(0, '', 'IFCDOOR', { n: 'P-1' }), beam('q'), { at: [1, 2, 3] }),
    ]
    const base = causesOf(l, SIDES); whole(l, base)
    const seen = (list: readonly RoundClash[], causes: readonly ClashCause[]): unknown => causes.map((c) => [c.id, c.kind, c.classes, c.storeys, c.params, list[c.show].b.g])
    for (const seed of [3, 17, 101]) { const s = shuffle(l, seed); expect(seen(s, causesOf(s, SIDES))).toEqual(seen(l, base)) }
    // One more discipline before them: every index moves, no id does.
    const later = l.map((c) => ({ ...c, a: { ...c.a, d: c.a.d + 1 }, b: { ...c.b, d: c.b.d + 1 } }))
    expect(causesOf(later, [{ ...SIDES[0], stream: '0' }, ...SIDES]).map((c) => c.id).sort()).toEqual(base.map((c) => c.id).sort())
  })
  it('two crossings of the same pair of elements stay two', () => {
    const l = [hit(beam('b'), duct('d')), hit(beam('b'), duct('d'), { at: [5, 5, 5] })]
    whole(l, causesOf(l, SIDES))
  })
  it('twenty thousand crossings take a moment, not a minute', () => {
    const l = range(20_000).map((i) => hit(beam(`b${i % 900}`, { z: (i % 7) * 3, t: `T${i % 5}` }), duct(`d${i % 7000}`), { at: [i % 50, i % 31, (i % 7) * 3 + (i % 9) * 0.3] })), t = performance.now()
    whole(l, causesOf(l, SIDES)); expect(performance.now() - t).toBeLessThan(10_000)
  })
})
