import { describe, expect, it } from 'vitest'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { pictureScene } from './picture-scene'

const el = (d: number, g: string) => ({ d, g, c: 'IfcWall', n: g }), run = { sides: [{ stream: '', deliveryId: 'a1' }, { stream: 'S', deliveryId: 's1' }], clashes: [{ a: el(0, 'w1'), b: el(1, 'p1'), at: [1, 2, 3] }, { a: el(0, 'w1'), b: el(1, 'p2'), at: [1, 2, 4] }], causes: [{ clashes: [0, 1] }] } as unknown as ClashRun
const issue = (o: object) => ({ guid: 'i', elements: [], ...o }) as unknown as Parameters<typeof pictureScene>[0]

describe('the picture of an issue that nobody looked at', () => {
  it('of a crossing: the two, with the others of the same cause, and where it is', () => {
    const s = pictureScene(issue({ clash: { pairs: ['S|p1~|w1'], versions: { '': 'a1', S: 's1' } } }), run)!
    expect([s.at, s.show, s.parts.map((p) => [p.d, p.ids, p.more])]).toEqual([[1, 2, 3], ['a1', 's1'], [['a1', ['w1'], undefined], ['s1', ['p1'], ['p2']]]])
  })
  it('of many crossings, the deepest: it is the one its words measure', () => {
    const deep = { ...run, clashes: [{ ...run.clashes[0], depth: 0.02 }, { ...run.clashes[1], depth: 0.15 }] } as ClashRun
    expect(pictureScene(issue({ clash: { pairs: ['S|p1~|w1', 'S|p2~|w1'], versions: { '': 'a1', S: 's1' } } }), deep)!.at).toEqual([1, 2, 4])
  })
  it('of a search with other versions, the place is not taken from this one', () => {
    const s = pictureScene(issue({ clash: { pairs: ['S|p1~|w1'], versions: { '': 'a0', S: 's1' } } }), run)!; expect(s.at).toBeUndefined(); expect(s.show.sort()).toEqual(['a0', 's1'])
  })
  it('of a problem, its elements in the version it was found in; with nothing to look at, none', () => {
    expect(pictureScene(issue({ origin: { deliveryId: 'a1' }, elements: [{ g: 'w1' }, { g: '' }] }), null)).toMatchObject({ parts: [{ d: 'a1', ids: ['w1'] }], show: ['a1'] }); expect(pictureScene(issue({}), run)).toBeNull()
  })
  it('the first colour is of the first one that its words name', () => {
    const x = { pairs: ['S|p1~|w1'], versions: { '': 'a0', S: 's1' } }, first = (elements: Array<{ g: string }>, r: ClashRun | null) => pictureScene(issue({ clash: x, elements }), r)!.parts[0].ids
    // Without the search it was made in: as its elements were written.
    expect([first([{ g: 'w1' }, { g: 'p1' }], null), first([{ g: 'p1' }, { g: 'w1' }], null)]).toEqual([['w1'], ['p1']])
    // A later search that has the same two knows which one the sentence names first.
    const main = { ...run, causes: [{ clashes: [0, 1], main: el(1, 'p1') }] } as unknown as ClashRun
    expect([first([], run), first([{ g: 'w1' }, { g: 'p1' }], main)]).toEqual([['w1'], ['p1']])
  })
})
