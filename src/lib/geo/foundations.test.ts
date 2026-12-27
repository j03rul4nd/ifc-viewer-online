import { describe, expect, it, vi } from 'vitest'
import { FoundationDepth, foundationItems } from './foundations'

const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
const part = (...ys: number[]): number[] => ys.flatMap((y) => [0, y, 0])
const lift = (parts: Array<[string, number, number[]]>, items?: Set<number>, cut = false): number => {
  const d = new FoundationDepth(items)
  for (const [c, id, p] of parts) d.add(c, id, p, I)
  if (cut) d.incomplete()
  return d.liftM
}

describe('how far a model only stands in the ground', () => {
  it('counts neither piles, footings nor the columns that go down to them', () => {
    expect(lift([['IFCPILE', 1, part(-20, -4)], ['IFCFOOTING', 2, part(-4, -2)], ['IFCCOLUMN', 3, part(-2, 3)], ['IFCSLAB', 4, part(0, 0.3)]])).toBe(20)
  })
  it('counts the floor and the walls of a basement, piles under it or not', () => {
    expect(lift([['IFCSLAB', 1, part(-8, -7.7)], ['IFCWALL', 2, part(-8, 0)], ['IFCCOLUMN', 3, part(-7.7, 9)]])).toBe(0)
    expect(lift([['IFCPILE', 1, part(-20, -8)], ['IFCSLAB', 2, part(-8, -7.7)]])).toBe(12)
  })
  it('leaves a file of nothing but foundations where it is, and one that was not read whole', () => {
    expect(lift([['IFCPILE', 1, part(-20, -4)], ['IFCFOOTING', 2, part(-4, -2)]])).toBe(0)
    expect(lift([['IFCPILE', 1, part(-20, -4)], ['IFCSLAB', 2, part(0, 1)]], undefined, true)).toBe(0)
  })
  it('takes the part of the bridge at its word, whatever is in it', async () => {
    const types = ['FOUNDATION', 'DECK', 'PIER'], relations: Record<number, Record<string, number[]>> = { 1: { ContainsElements: [10] }, 3: { ContainsElements: [30] }, 10: { IsDecomposedBy: [11] } }
    const items = await foundationItems({
      getItemsOfCategories: async () => ({ IFCBRIDGEPART: [1, 2, 3] }),
      getItemsData: async () => types.map((value) => ({ PredefinedType: { value } })),
      getRelations: async (ids) => new Map(ids.map((id) => [id, { data: relations[id] ?? {} }])),
    })
    expect([...items].sort()).toEqual([10, 11, 30])
    expect(lift([['IFCWALL', 11, part(-9, -2)], ['IFCSLAB', 20, part(3, 4)]], items)).toBe(12)
  })
  it('asks a file without such parts one question only', async () => {
    const getItemsData = vi.fn()
    expect((await foundationItems({ getItemsOfCategories: async () => ({}), getItemsData })).size).toBe(0)
    expect(getItemsData).not.toHaveBeenCalled()
  })
})
