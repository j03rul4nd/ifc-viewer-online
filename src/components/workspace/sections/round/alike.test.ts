import { describe, expect, it } from 'vitest'
import { alikeChange, alikeItem, bundles, canSeeChange, firstChange, helperChange, lookAtAll } from './alike'
import type { RoundChange, RoundItem } from '../../../../lib/workspace/round/types'

const el = (g: string, n: string, storey = '1') => ({ g, n, c: 'IFCWALL', storey })
const ch = (g: string, n: string, over: Partial<RoundChange> = {}): RoundChange => ({ kind: 'added', kinds: ['added'], el: el(g, n), match: { method: 'guid', confidence: 1 }, summary: { key: 'added', params: { n: g } }, ...over }) as RoundChange
const it_ = (g: string, n: string, over: Partial<RoundItem> = {}): RoundItem => ({ id: `i${g}`, state: 'new', rule: 'R', severity: 'error', el: el(g, n), m: `Name "${n}" is repeated`, ...over }) as RoundItem

describe('rows that read the same are one', () => {
  it('the number a program puts at the end of a name does not tell two apart; another storey or class does', () => {
    const rows = [ch('a', 'Basic Wall:PL15:101'), ch('z', 'Other:X:9'), ch('b', 'Basic Wall:PL15:102'), ch('c', 'Basic Wall:PL15:103', { el: el('c', 'Basic Wall:PL15:103', '2') })]
    expect(bundles(rows, alikeChange).map((b) => b.map((c) => c.el.g))).toEqual([['a', 'b'], ['z'], ['c']])
  })
  it('what is built goes before the holes, grids and ports, however many they are', () => {
    const hole = (g: string, c = 'IFCOPENINGELEMENT') => ch(g, 'Hole', { el: { ...el(g, 'Hole'), c } }), rows = [hole('a'), hole('b'), hole('p', 'IfcDistributionPort'), ch('grille', 'BPL')]
    expect(bundles(rows, alikeChange, helperChange).map((b) => b[0].el.g)).toEqual(['grille', 'a', 'p'])
    expect(firstChange({ model: { changes: rows, byKind: { added: 4 } } } as unknown as Parameters<typeof firstChange>[0], ['added'])?.now).toEqual(['grille'])
  })
  it('what happened to each one keeps them apart', () => {
    const p = (g: string, after: string) => ch(g, 'W:P:1', { kind: 'properties_changed', summary: { key: 'property_changed', params: { key: 'Fire', before: 'A', after } } })
    expect(bundles([p('a', 'B'), p('b', 'B'), p('c', 'C')], alikeChange).map((b) => b.length)).toEqual([2, 1])
  })
  it('problems: the same message, the same reason; what is of the file or is a count is always alone', () => {
    const rows = [it_('a', 'W:P:1'), it_('b', 'W:P:2'), it_('c', 'W:P:3', { again: true }), it_('d', '', { el: null, m: 'x' }), it_('e', '', { el: null, m: 'x' })]
    expect(bundles(rows, (i) => alikeItem(i)).map((b) => b.length)).toEqual([2, 1, 1, 1])
  })
  it('shows all of them, or the only one there is to see', () => {
    expect(lookAtAll([ch('a', 'x'), ch('b', 'x')], canSeeChange)).toMatchObject({ now: ['a', 'b'], before: [], side: 'after' })
    expect(lookAtAll([ch('', 'x'), ch('b', 'x')], canSeeChange)).toEqual(canSeeChange(ch('b', 'x')))
    expect(lookAtAll([ch('', 'x')], canSeeChange)).toBeNull()
  })
})
