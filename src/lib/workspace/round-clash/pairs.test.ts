import { describe, expect, it } from 'vitest'
import { cut, endsOf, idsIn, joined, streamsOf } from './pairs'

// The chain of a model that is apart has the same sign that joins the two ends.
const G = '1D1cL$f$HBfwxt3jUgphZG', H = '11yoxPihj9kQ_fCU6ooGPP'
describe('the pair of a clash', () => {
  it.each([['', '~p2'], ['~p2', ''], ['S', 'S~oB'], ['S~oB', 'M'], ['~p2', '~p3'], ['S~p2~oB', 'A~p2'], ['A', 'S']])('gives back the two elements of %j and %j', (a, b) => {
    const pair = joined(`${a}|${G}`, `${b}|${H}`)
    expect(endsOf(pair)!.map((e) => `${e.stream}|${e.g}`).sort()).toEqual([`${a}|${G}`, `${b}|${H}`].sort())
    expect(streamsOf([pair])).toEqual([a, b].sort())
    expect([idsIn([pair], a), idsIn([pair], b)]).toEqual([[G], [H]])
  })
  it.each(['Pipe:20', 'Pipe ~ 20', 'A@b', 'x|y ~p2', 'Pipe@1.00,2.00,3.00 ~ b'])('one without an identifier, called %j, is told from the other', (name) => {
    for (const s of ['S', '~p2', 'S~oB']) {
      const bare = `${s}|${name}@1.50,-2.00,300.25`, full = `M~p3|${H}`, both = cut(joined(bare, full))!
      expect([...both].sort()).toEqual([bare, full].sort())
      expect(idsIn([joined(bare, full)], 'M~p3')).toEqual([H])
      expect(idsIn([joined(bare, full)], s)).toEqual([])
    }
  })
  it('what is not a pair is nothing', () => { for (const x of ['', '~', 'a~b', 'S|a', '|']) expect(endsOf(x)).toBeNull() })
})
