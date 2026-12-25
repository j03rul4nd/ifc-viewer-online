// A wall of four boxes around a hole, and what goes through it, rests on it or crosses it.
import { describe, expect, it } from 'vitest'
import type { ReadElement, ReadFile } from '../round-clash/read'
import { placedFile } from '../round-clash/place'
import { cross } from '../round-clash/cross'
import { measure, wayOf } from './affected'
import { fitsOlder, type Affected, type Lost } from './types'

type V3 = [number, number, number]
type Bit = [at: V3, size: V3]
interface Thing extends Partial<ReadElement> { g: string; bits: Bit[] }
const FACES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
/** Scene axes: y up. */
function file(l: Thing[], far: V3 = [0, 0, 0]): ReadFile {
  const positions: number[] = [], offsets = [0], origins: number[] = []
  for (const { bits } of l) {
    const o = bits[0][0]
    for (const [at, s] of bits) for (const f of FACES) for (const i of [f[0], f[1], f[2], f[0], f[2], f[3]]) positions.push(at[0] - o[0] + (i & 1 ? s[0] : 0), at[1] - o[1] + (i & 2 ? s[1] : 0), at[2] - o[2] + (i & 4 ? s[2] : 0))
    offsets.push(positions.length); origins.push(o[0] + far[0], o[1] + far[1], o[2] + far[2])
  }
  return { elements: l.map(({ bits: _b, ...e }) => ({ n: e.g, c: 'IFCWALL', t: '', s: '', z: null, group: -1, ...e })), positions: Float32Array.from(positions), offsets: Uint32Array.from(offsets), origins: Float64Array.from(origins), noShape: [] }
}
/** 6 m long, 3 high, 20 cm thick, with a hole of 24 cm at x, 2 m up. */
const wall = (dx = 0, o: Partial<Thing> = {}): Thing => ({ g: 'wall', bits: [[[dx, 0, 0], [2, 3, 0.2]], [[dx + 2.24, 0, 0], [3.76, 3, 0.2]], [[dx + 2, 0, 0], [0.24, 2, 0.2]], [[dx + 2, 2.24, 0], [0.24, 0.76, 0.2]]], ...o })
const pipe = (g: string, x: number, y: number, o: Partial<Thing> = {}): Thing => ({ g, c: 'IFCPIPESEGMENT', bits: [[[x - 0.05, y - 0.05, -1], [0.1, 0.1, 2]]], ...o })
const beam = (g: string, x: number, z0 = -2, z1 = 0.2): Thing => ({ g, c: 'IFCBEAM', bits: [[[x, 3, z0], [0.3, 0.4, z1 - z0]]] })
const other = (g: string, at: V3, size: V3): Thing => ({ g, bits: [[at, size]] })
const look = (old: Thing[], now: Thing[], others: Thing[], far?: V3) => measure({ d: 0, stream: 'A', old: file(old, far), now: file(now, far) }, [{ d: 1, stream: 'P', file: file(others, far) }])
const said = (m: { items: Affected['items'] }) => m.items.map((i) => `${i.x.g} ${i.had}>${i.has} ${i.e.g}`)

describe('a wall that moves 20 cm', () => {
  it('which way: the north is at -z, and half up and half aside is no way', () => {
    expect([[1, 0, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, -1], [0, 1, 0], [0.02, -1, 0], [1, 1, 0]].map(wayOf)).toEqual([2, 0, 4, 6, 1, 'up', 'down', null])
  })
  it('its pipe does not go through its hole any more, and it says how much the wall moved', () => {
    const m = look([wall()], [wall(0.2)], [pipe('a', 2.12, 2.12), pipe('far', 20, 2)])
    expect(said(m)).toEqual(['a hole>cross wall']); expect(m.items[0]).toMatchObject({ moved: 0.2, way: 2 }); expect(m.items[0].depth).toBeUndefined(); expect(m.changed).toBe(1)
    expect(m.items[0].at[0]).toBeCloseTo(2.12, 1); expect(m.items[0].at[2]).toBeCloseTo(2.12, 1)
  })
  it('the same far from zero, in the coordinates of a map', () => {
    const m = look([wall()], [wall(0.2)], [pipe('a', 2.12, 2.12)], [431_250.123, 650, -4_582_100.456])
    expect(said(m)).toEqual(['a hole>cross wall']); expect(m.items[0].moved).toBe(0.2); expect(m.items[0].at[1]).toBeCloseTo(4_582_100.356, 1)
  })
  it('what crossed it crosses it, what was solved is a number, and what was not there crosses it now', () => {
    const m = look([wall()], [wall(0.2)], [pipe('always', 4, 1), pipe('solved', 2.32, 2.12), pipe('new', 6.1, 1)])
    expect(said(m)).toEqual(['new none>cross wall']); expect(m.counts).toEqual([{ stream: 'P', solved: 1, same: 1, finish: 0 }]); expect(m.went!.map((x) => [x.x.g || x.x.n, x.e.d, !!x.gone])).toEqual([['solved', 0, false]])
  })
  it('only one side of it changed: how much it measured and how much it does now; with two, nothing is said', () => {
    const thick = (w: number, h = 3): Thing => other('wall', [0, 0, 0], [6, h, w]), near = [pipe('new', 3, 1, { bits: [[[2.9, 0.9, 0.3], [0.2, 0.2, 1]]] })]
    expect(look([thick(0.2)], [thick(0.5)], near).items[0]).toMatchObject({ has: 'cross', side: { was: 0.2, is: 0.5 } })
    expect(look([thick(0.5, 0.5)], [thick(0.5, 3)], near).items[0]).toMatchObject({ side: { was: 0.5, is: 3, up: true } })
    const both = look([thick(0.2)], [thick(0.5, 4)], near).items[0]; expect([both.has, both.side]).toEqual(['cross', undefined])
  })
  it('only the hole moves: the wall is as big and in the same place, and it is seen', () => {
    const m = look([wall()], [{ ...wall(0.2), bits: wall(0.2).bits.map(([a, s], i): Bit => (i === 0 ? [[0, 0, 0], [2.2, 3, 0.2]] : i === 1 ? [a, [3.56, 3, 0.2]] : [a, s])) }], [pipe('a', 2.12, 2.12)])
    expect(said(m)).toEqual(['a hole>cross wall'])
  })
  it('nothing changed: nobody, and nothing is counted as changed', () => {
    expect(look([wall()], [wall()], [pipe('a', 2.12, 2.12), beam('b', 3)])).toMatchObject({ items: [], changed: 0 })
  })
})

describe('what was lost and an open issue waits for', () => {
  const back = (now: Thing[], others: Thing[], had: Lost['had'], g: string) => measure({ d: 0, stream: 'A', old: file([wall(0.2)]), now: file(now) }, [{ d: 1, stream: 'P', file: file(others) }], () => {}, [{ pair: `P|${g}~A|wall`.split('~').sort().join('~'), had }]).again
  it('the wall goes back: the beam rests on it and the pipe has its hole', () => {
    expect(back([wall()], [beam('b', 3)], 'touch', 'b')).toEqual(['A|wall~P|b']); expect(back([wall()], [pipe('a', 2.12, 2.12)], 'hole', 'a')).toEqual(['A|wall~P|a'])
  })
  it('it goes to somewhere else, or the other one is not there: nothing is said', () => {
    expect(back([wall(0.4)], [pipe('a', 2.12, 2.12)], 'hole', 'a')).toBeUndefined(); expect(back([wall()], [beam('b', 3, -2, -0.1)], 'touch', 'b')).toBeUndefined(); expect(back([wall()], [beam('b', 3)], 'touch', 'zz')).toBeUndefined()
  })
})

describe('what held it', () => {
  const away = (z: number): Thing => ({ ...wall(), bits: wall().bits.map(([[x, y, q], s]): Bit => [[x, y, q + z], s]) })
  it('the wall goes away: how far it is, and that nothing else is left', () => {
    const [i] = look([wall()], [away(0.5)], [beam('b', 3)]).items
    expect(i).toMatchObject({ had: 'touch', has: 'apart', gap: 0.3, still: [], moved: 0.5 })
  })
  it('it rested on two walls and one goes away: it is told, with the one it still has', () => {
    const second = other('second', [0, 0, -2], [6, 3, 0.2]), [i] = look([wall(), second], [away(0.5), second], [beam('b', 3)]).items
    expect(i).toMatchObject({ has: 'apart', still: ['second'] })
  })
  it('the wall is deleted: what it was with is gone', () => {
    expect(said(look([wall()], [], [beam('b', 3)]))).toEqual(['b touch>gone wall'])
    expect(said(look([wall()], [], [pipe('a', 2.12, 2.12)]))).toEqual(['a hole>gone wall'])
  })
  it('deleted and drawn again in its place, whole or in two pieces: nobody is told', () => {
    expect(look([wall()], [wall(0, { g: 'again' })], [beam('b', 3), pipe('a', 2.12, 2.12), pipe('x', 4, 1)]).items).toEqual([])
    expect(look([wall()], [other('p1', [0, 0, 0], [2.5, 3, 0.2]), other('p2', [2.5, 0, 0], [3.5, 3, 0.2])], [beam('b', 3)]).items).toEqual([])
  })
  it('drawn again 20 cm away, with another identifier: it is the same wall, moved', () => {
    expect(look([wall()], [wall(0.2, { g: 'again' })], [pipe('a', 2.12, 2.12)]).items).toMatchObject([{ had: 'hole', has: 'cross', moved: 0.2 }])
  })
  it('a finish that loses contact is a number', () => { expect(look([{ ...wall(), c: 'IFCCOVERING' }], [{ ...away(0.5), c: 'IFCCOVERING' }], [beam('b', 3)])).toMatchObject({ items: [], counts: [{ finish: 1 }] }) })
  it('the wall slides under the beam: it still holds it', () => { expect(look([wall()], [wall(0.2)], [beam('b', 3)])).toMatchObject({ items: [], counts: [{ same: 1 }] }) })
})

describe('a joint of its own model, drawn again by another', () => {
  // The structure's wall holds its beam; the architect's is the same wall. The beam is drawn again 10 cm longer.
  const joist = (z0: number, g = 'joist'): Thing => ({ g, c: 'IFCBEAM', bits: [[[4, 1, z0], [0.3, 0.4, 1.9 - z0]]] }), twin = wall(0, { g: 'twin' }), arch = wall(0, { g: 'arch' })
  it('the beam touched the wall both models have and now goes into it: nobody is in its way, as the clashes say', () => {
    const old = [twin, joist(0.2)], now = [twin, joist(0.1)]
    expect(look(old, now, [arch]).items).toEqual([]); expect(cross([{ d: 0, stream: 'S', file: file(now) }, { d: 1, stream: 'A', file: file([arch]) }]).clashes).toEqual([])
  })
  it('it was always in the wall and only the twin goes from there, or comes: that is not a new crossing, nor a solved one', () => {
    const far = wall(0, { g: 'twin', bits: wall().bits.map(([[x, y, z], size]): Bit => [[x, y, z + 0.4], size]) })
    expect(said(look([twin, joist(0.1)], [far, { ...joist(0.1), bits: [[[4.05, 1, 0.1], [0.3, 0.4, 1.8]]] }], [arch]))).toEqual(['arch same>unlike twin'])
    expect(look([joist(0.1)], [twin, joist(0.05)], [arch])).toMatchObject({ items: [], counts: [{ solved: 0, same: 1 }] })
  })
  it('without that twin it is in the way, in both, and in the same place', () => {
    const m = look([joist(0.2)], [joist(0.1)], [arch]), { clashes } = cross([{ d: 0, stream: 'S', file: file([joist(0.1)]) }, { d: 1, stream: 'A', file: file([arch]) }])
    expect(said(m)).toEqual(['arch touch>cross joist']); expect(clashes.map((c) => [c.depth, c.at])).toEqual([[m.items[0].depth, m.items[0].at]])
  })
})

describe('the rest', () => {
  const col = (g: string, x: number): Thing => ({ g, c: 'IFCCOLUMN', bits: [[[x, 0, 0], [0.4, 3, 0.4]]] })
  it('a column both had: one moves, and they are not the same any more', () => {
    expect(look([col('arch', 0)], [col('arch', 0.2)], [col('str', 0)]).items).toMatchObject([{ had: 'same', has: 'unlike', gap: 0.2 }])
    expect(look([col('arch', 0)], [col('arch', 0.01)], [col('str', 0)]).items).toEqual([])
  })
  it('a niche and a pipe beside the end of the wall are not a hole', () => {
    expect(said(look([wall()], [wall(0.2)], [pipe('beside', 6.12, 2)]))).toEqual(['beside none>cross wall'])
  })
  it('all of it turned: how much, the same sides as before, and only what changed besides', () => {
    const many = (w: number): Thing[] => [...Array.from({ length: 9 }, (_, i) => other(`w${i}`, [i * 10, 0, 10 + (i % 3)], [4, 3, 0.2])), wall(w)], at = { dx: 0, dy: 0, dz: 0, turnDeg: 12, pivot: [3, 1] as [number, number] }
    const turned = (w: number) => measure({ d: 0, stream: 'A', old: file(many(0)), now: placedFile(file(many(w)), at) }, [{ d: 1, stream: 'P', file: file([pipe('a', 60, 1)]) }])
    expect(turned(0)).toMatchObject({ whole: { turn: 12, n: 10 }, changed: 0, items: [] }); expect(turned(0.2)).toMatchObject({ whole: { turn: 12, n: 9 }, changed: 1 })
  })
  it('all of it moved the same: one sentence, and only what changed besides', () => {
    const many = (dx: number, w: number): Thing[] => [...Array.from({ length: 9 }, (_, i) => other(`w${i}`, [dx + i * 10, 0, 10], [4, 3, 0.2])), wall(dx + w)]
    const m = look(many(0, 0), many(0.2, 0), [pipe('a', 2.12, 2.12)]), k = look(many(0, 0), many(5, 0.2), [pipe('a', 7.12, 2.12)])
    expect(m).toMatchObject({ whole: { by: [0.2, 0, 0], n: 10 }, changed: 0, items: [] })
    expect(k.whole?.by).toEqual([5, 0, 0]); expect(said(k)).toEqual(['a hole>cross wall']); expect(k.items[0].moved).toBe(0.2)
  })
  it('the important first: what is in the way, then what lost what held it', () => {
    const l = look([wall()], [wall(6.5)], [beam('b', 3), pipe('new', 7, 1)])
    expect(said(l)).toEqual(['new none>cross wall', 'b touch>apart wall'])
  })
  it('the clue asks for three, and four times what was solved', () => {
    const it = (broke: number, solved: number, whole?: Affected['whole']) => fitsOlder({ counts: [{ stream: 'P', solved, same: 0, finish: 0 }], items: Array.from({ length: broke }, () => ({ has: 'cross', x: { d: 1 } })) as Affected['items'], whole }, [{ stream: 'A' }, { stream: 'P' }])
    expect(it(4, 1)).toEqual([{ stream: 'P', broke: 4, solved: 1 }]); expect(it(2, 0)).toEqual([]); expect(it(7, 2)).toEqual([]); expect(it(9, 0, { by: [1, 0, 0], n: 9 })).toEqual([])
  })
})

it('a model put in its place by hand is some millimetres off: nothing of it changed, and nobody is affected', () => {
  const row = (d: V3): Thing[] => [...Array.from({ length: 12 }, (_, i): Thing => ({ g: `w${i}`, bits: [[[i * 7 + d[0], d[1], d[2]], [6, 3, 0.2]]] })), { ...wall(), bits: wall().bits.map(([p, s]): Bit => [[p[0] + d[0], p[1] + d[1], p[2] + 8 + d[2]], s]) }]
  const pipes = [{ ...pipe('a', 2.12, 2.12), bits: [[[2.07, 2.07, 7], [0.1, 0.1, 2]]] as Bit[] }, beam('b', 3, -2, 0.0005)]
  const m = look(row([0, 0, 0]), row([-0.002, 0, 0.001]), pipes)
  expect([m.items, m.changed, m.whole]).toEqual([[], 0, undefined])
  // One of them did move, besides.
  const now = row([-0.002, 0, 0]); now[12] = { ...now[12], bits: now[12].bits.map(([p, s]): Bit => [[p[0] + 0.2, p[1], p[2]], s]) }
  expect(said(look(row([0, 0, 0]), now, pipes))).toEqual(['a hole>cross wall'])
})
