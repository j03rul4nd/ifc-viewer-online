// @vitest-environment node
import { expect, it } from 'vitest'
import { chosenOf, freeName, groupsOf, pressGroup, type ModelOf } from './groups'

const m = (stream: string, trade: string, place = ''): ModelOf => ({ stream, name: stream, trade, tradeName: `T${trade}`, place })
const all = [m('S', 'S', 'A'), m('S~p2', 'S', 'B'), m('A', 'A', 'A'), m('M', 'M', 'B'), m('X', '')]

it('makes the ones of more than one model, by discipline and by building', () => {
  expect(groupsOf(all).map((g) => [g.id, g.name, g.streams])).toEqual([['discipline:S', 'TS', ['S', 'S~p2']], ['place:A', 'A', ['S', 'A']], ['place:B', 'B', ['S~p2', 'M']]])
  expect(groupsOf([m('S', 'S', 'A'), m('S~p2', 'S', 'A')])).toEqual([])
})
it('keeps the ones made by hand, also when a model of theirs is not here', () => {
  const g = groupsOf(all, [{ id: 'g1', name: 'Torre', streams: ['S', 'gone'], gone: false }, { id: 'g2', name: 'x', streams: ['S'], gone: true }])
  expect(g[0]).toMatchObject({ id: 'g1', streams: ['S'], lost: 1 }); expect(g.filter((x) => x.by === 'hand')).toHaveLength(1)
})
it('says what is chosen by its name', () => {
  const g = groupsOf(all), of = (...l: string[]): string => { const c = chosenOf(all, g, new Set(l)); return c.is === 'group' ? c.group.name : c.is }
  expect([of(...all.map((x) => x.stream)), of(), of('S', 'S~p2'), of('S', 'M')]).toEqual(['all', 'none', 'TS', 'some'])
})
it('leaves a group alone, and brings the rest back', () => {
  const g = groupsOf(all)[0], a = pressGroup(g, new Set(['S', 'A']), null, all), b = pressGroup(g, a.on, a.before, all)
  expect([...a.on]).toEqual(['S', 'S~p2']); expect([...b.on]).toEqual(['S', 'A'])
  // Without anything to go back to, all of them.
  expect(pressGroup(g, new Set(g.streams), null, all).on.size).toBe(all.length)
})
it('two groups are not called the same', () => { const g = groupsOf(all); expect(freeName(g, 'ts')).toBe(false); expect(freeName(g, ' ')).toBe(false); expect(freeName(g, 'Obra')).toBe(true) })
