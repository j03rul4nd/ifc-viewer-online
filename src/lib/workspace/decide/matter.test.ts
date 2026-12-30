import { describe, expect, it } from 'vitest'
import type { ClashRun } from '../round-clash/types'
import { alikeOf, matterOf } from './matter'
import type { ReviewItem } from './types'

const run = { causes: ['one-element', 'same-pair', 'single', 'duplicates', 'moved-model', 'single'].map((kind) => ({ kind })) } as unknown as ClashRun
const item = (cause: number, ends: Array<[string, string]>, o: Partial<ReviewItem> = {}): ReviewItem => ({ id: `c${cause}`, about: 'cause', cause, actions: ['assign', 'accept', 'later'], prints: ends.map(([a, b]) => ({ k: 'clash', a: { s: a.split(':')[0], g: 'x', n: '', c: a.split(':')[1] }, b: { s: b.split(':')[0], g: 'y', n: '', c: b.split(':')[1] }, kind: 'hard' })), ...o }) as unknown as ReviewItem
const FIN = 'A:IfcCovering', FIX = 'S:IfcMechanicalFastener'

describe('decisions about the same matter', () => {
  it('the same two kinds of the same two models, whichever comes first and however they were grouped', () => {
    const l = [item(0, [[FIN, FIX], [FIN, FIX]]), item(1, [[FIX, FIN.toUpperCase().replace('A:', 'A:')]]), item(2, [['A:IfcWall', FIX]]), item(5, [[FIN, FIX]])]
    expect(alikeOf(l[0], l, run).map((x) => x.id)).toEqual(['c0', 'c1', 'c5']); expect(alikeOf(l[2], l, run)).toEqual([])
  })
  it('a thing drawn twice, a model that moved and one of several kinds do not go with them', () => {
    const l = [item(0, [[FIN, FIX]]), item(3, [[FIN, FIX]]), item(4, [[FIN, FIX]]), item(5, [[FIN, FIX], ['A:IfcWall', FIX]])]
    expect(alikeOf(l[0], l, run)).toEqual([]); expect(matterOf(l[2], run)).toBe(''); expect(matterOf(l[3], run)).toBe('')
  })
  it('what is decided already, and what cannot be given, is left out; and without clashes there is none', () => {
    const l = [item(0, [[FIN, FIX]]), item(1, [[FIN, FIX]], { done: { what: 'accept', at: '', by: 'Ana' } }), item(5, [[FIN, FIX]], { actions: ['close'] })]
    expect(alikeOf(l[0], l, run)).toEqual([]); expect(alikeOf(item(0, [[FIN, FIX]]), l, null)).toEqual([])
  })
})
