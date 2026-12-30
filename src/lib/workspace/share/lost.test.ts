import { describe, expect, it } from 'vitest'
import { bothTexts, goneFrom, holds, once } from './lost'

describe('two texts in one', () => {
  const both = (theirs: string, mine: string, base?: string): string => bothTexts({ theirs, mine, base })
  it('what they share is there once', () => {
    expect(both('The slab is wet. Call the plumber.', 'The slab is wet. Take a photo.')).toBe('The slab is wet. Call the plumber.\n\nTake a photo.')
    expect(both('One\nTwo\nAna', 'One\nTwo\nBruno')).toBe('One\nTwo\nAna\n\nBruno')
    // Both went on from what was there, in the same sentence.
    expect(both('The slab is wet, and Ana calls', 'The slab is wet and Bruno waits', 'The slab is wet')).toBe('The slab is wet, and Ana calls\n\nand Bruno waits')
    expect(both('墙是湿的。打电话。', '墙是湿的。拍照。')).toBe('墙是湿的。打电话。\n\n拍照。')
  })
  it('one that has the other is enough, and two that share nothing go whole', () => {
    expect(both('A crack', 'A crack in the slab')).toBe('A crack in the slab'); expect(both('A crack in the slab', 'A crack')).toBe('A crack in the slab'); expect(both('', 'Mine')).toBe('Mine')
    expect(both('What Ana says', 'What Bruno says')).toBe('What Ana says\n\nWhat Bruno says'); expect(both('The wall. Yes', 'The walls are bad', 'The wall')).toBe('The wall. Yes\n\nThe walls are bad')
  })
  it('nothing of either is missing', () => {
    const t = 'Uno. Dos! Tres?\n\n- cuatro 3.5 m\n- cinco', m = 'Cero. Dos! Seis 2.4 m\n- cinco\n- siete.', r = both(t, m)
    for (const x of ['Uno.', 'Dos!', 'Tres?', '- cuatro 3.5 m', '- cinco', 'Cero.', 'Seis 2.4 m', '- siete.']) { expect(r).toContain(x); expect(r.split(x)).toHaveLength(2) }
  })
})
describe('words that are not there', () => {
  it('are told from the ones that are', () => { expect(holds('The slab  is\nwet today', 'slab is wet')).toBe(true); expect(holds('It is now', 'no')).toBe(false); expect(holds('No, it is', 'No')).toBe(true); expect(holds('x', '')).toBe(true) })
  const e = (at: string, more: object) => ({ at, what: 'title', by: 'Bruno', ...more })
  it('are said to whoever wrote them while nothing came after, and not to who was asked', () => {
    const l = [e('1', { was: 'Mine', of: 'Ana Ferrer' })]
    expect(goneFrom(l, 'title', 'His', 'Ana Ferrer')).toBe(l[0]); expect(goneFrom(l, 'title', 'His', 'Bruno')).toBeUndefined(); expect(goneFrom(l, 'title', 'Mine', 'Ana Ferrer')).toBeUndefined()
    expect(goneFrom([e('1', { was: 'Mine', of: 'Ana', seen: true })], 'title', 'His', 'Ana Ferrer')).toBeUndefined(); expect(goneFrom([...l, e('2', { was: 'His' })], 'title', 'New', 'Ana Ferrer')).toBeUndefined()
  })
  it('kept twice are read once', () => { expect(once([e('1', { was: 'A', of: 'Ana' }), e('2', { was: 'A' }), e('3', { was: 'B' }), e('4', { was: 'B' })])).toEqual([e('2', { was: 'A', of: 'Ana' }), e('3', { was: 'B' }), e('4', { was: 'B' })]) })
})
