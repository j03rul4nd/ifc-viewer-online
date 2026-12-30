import { describe, expect, it } from 'vitest'
import type { ClashCause, ClashElement, ClashRun } from './types'
import { copiesIn, levelOf, placesOf } from './where'

const el = (d: number, g: string, c: string, s?: string): ClashElement => ({ d, g, n: g, c, ...(s ? { s } : {}) })
const pipe = (g: string, s?: string): ClashElement => el(1, g, 'IFCPIPESEGMENT', s), slab = el(0, 'S', 'IFCSLAB', 'Level 6')
const run = (...l: Array<[ClashElement, ClashElement]>): ClashRun => ({ clashes: l.map(([a, b]) => ({ a, b })) }) as unknown as ClashRun
const cause = (o: Partial<ClashCause>): ClashCause => ({ kind: 'same-pair', clashes: [0], storeys: ['Level 4'], ...o }) as ClashCause

describe('on which level a clash is', () => {
  it('a pipe that starts two floors below is told where the slab is', () => {
    expect(levelOf({ a: pipe('P', 'Level 4'), b: slab } as never)).toBe('Level 6')
    expect(levelOf({ a: slab, b: pipe('P', 'Level 4') } as never)).toBe('Level 6')
    expect(placesOf(cause({ kind: 'one-element', main: slab }), run([pipe('P', 'Level 4'), slab]))).toEqual(['Level 6'])
    expect(placesOf(cause({ clashes: [0, 1] }), run([pipe('P', 'Level 4'), slab], [pipe('Q', 'Level 1'), el(0, 'T', 'IFCSLAB', 'Level 2')]))).toEqual(['Level 6', 'Level 2'])
  })
  it('a pipe through forty walls is on the levels of the walls', () => {
    expect(placesOf(cause({ kind: 'one-element', main: pipe('P', 'Level 1'), clashes: [0, 1] }), run([pipe('P', 'Level 1'), el(0, 'W', 'IFCWALL', 'Level 2')], [pipe('P', 'Level 1'), el(0, 'X', 'IFCWALL', 'Level 3')]))).toEqual(['Level 2', 'Level 3'])
  })
  it('without a level on what stays, the one of the other; between two that run, the first', () => {
    expect(levelOf({ a: pipe('P', 'Level 4'), b: el(0, 'S', 'IFCSLAB') } as never)).toBe('Level 4')
    expect(levelOf({ a: pipe('P', 'Level 4'), b: el(2, 'D', 'IFCDUCTSEGMENT', 'Level 5') } as never)).toBe('Level 4')
    expect(levelOf({ a: pipe('P'), b: el(0, 'S', 'IFCSLAB') } as never)).toBe('')
  })
  it('what repeats storey after storey keeps its storeys', () => expect(placesOf(cause({ kind: 'repeated', storeys: ['L1', 'L2'] }), run([pipe('P', 'Level 4'), slab]))).toEqual(['L1', 'L2']))
  it('one inside its own model is a copy', () => expect(copiesIn(run([pipe('P'), pipe('Q')], [pipe('P'), slab]))).toBe(1))
})
