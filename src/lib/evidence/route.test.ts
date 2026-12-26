import { describe, expect, it } from 'vitest'
import type { Joined } from './connectors'
import type { LevelFloor } from './levels'
import { WALKS } from './station-walks.fixture'
import type { Row } from './rows'
import { AIM_MAX, aimError, addCorner, agreed, begun, centresOf, crossed, doubtful, dropCorner, goingAt, northBy, northFor, onWay, pinsOn, routesOf, sameWay, takeJoin, turnWalk, withPin, DRAWN_M, lengthOf, missingFeet, moving, placeAt, SMALL, stillOf, unlike, type Route } from './route'

const floor = (key: string): LevelFloor => ({ key, name: key, z: 0, of: [], ids: [key], text: key }), M4 = { id: 'm4', at: [{ level: 'd', x: 30, y: 0, floor: floor('d') }, { level: 'h', x: 20, y: 0, floor: floor('h') }] } as unknown as Joined
const shots = (...t: number[]): Route['shots'] => t.map((x) => ({ proof: `p${x}`, t: x })), r = (o: Partial<Route>): Route => ({ name: '', day: '', set: null, shots: shots(0, 50, 100), legs: [{ level: 'h', via: null, path: [[0, 0], [20, 0]] }], pins: [], still: [], north: null, ...o })
const legs: Route['legs'] = [{ level: 'h', via: null, path: [[0, 0], [20, 0]] }, { level: null, via: 'm4', path: [] }, { level: 'd', via: null, path: [[30, 0], [30, 40]] }]

describe('a walk by its hours', () => {
  it('the stops that are found after it begins count', () => {
    const row = { v: 1, id: 'rt1', projectId: 'p', kind: 'route', said: [{ id: 'a', at: '2026-01-01T10:00:00Z', by: 'S', from: 'person', set: begun('2026-01-01', null, shots(0, 50)) }, { id: 'b', at: '2026-01-01T10:00:02Z', by: '', from: 'deduced', set: { still: [[10, 20]] } }] } as unknown as Row
    expect(routesOf([row])[0].still).toEqual([[10, 20]])
  })
  it('nothing drawn, nothing said', () => { expect(placeAt(r({ legs: [] }))).toBeNull() })
  it('from the first picture to the last one, and which way it goes', () => { const at = placeAt(r({}))!; expect([at(0).at, at(50).at, at(100).at, at(50).going]).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, 90]) })
  it('the seconds it was still are not way', () => { const at = placeAt(r({ still: [[50, 90]] }))!; expect(at(50).at!.x).toBeCloseTo(16.67, 1); expect(at(90).at!.x).toBeCloseTo(16.67, 1); expect(moving([[50, 90]], 100)).toBe(60) })
  it('goes down the escalator, also when a level has no height', () => {
    const at = placeAt(r({ legs, pins: [{ t: 20, leg: 1, s: 0 }, { t: 60, leg: 1, s: 1 }] }), [M4])!
    expect(at(10)).toMatchObject({ level: 'h', at: { x: 10, y: 0 } }); expect(at(40)).toMatchObject({ level: null, via: 'm4', part: 0.5, at: { x: 25, y: 0 }, going: null }); expect(at(80)).toMatchObject({ level: 'd', at: { x: 30, y: 20 }, going: 0 })
  })
  it('the margin grows away from an hour that was said, and is never less than what one draws', () => { const at = placeAt(r({ pins: [{ t: 50, leg: 0, s: 10 }] }))!; expect(at(50).margin).toBe(DRAWN_M); expect(at(25).margin).toBeGreaterThan(at(45).margin) })
  it('the picture that somebody put is where they pressed, and the ones beside it go a little that way', () => {
    const at = placeAt(r({ shots: shots(0, 25, 50, 75, 100), pins: [{ t: 50, leg: 0, s: 10, at: [10, 2.7], on: 'h' }] }))!
    expect(at(50).at).toEqual({ x: 10, y: 2.7 }); expect(at(50).margin).toBe(0.5); expect(at(25).margin).toBeGreaterThan(4.5); expect(at(25).at!.y).toBeCloseTo(1.35); expect(at(75).at!.y).toBeCloseTo(1.35); expect(at(0).at).toEqual({ x: 0, y: 0 }); expect(at(100).at).toEqual({ x: 20, y: 0 })
  })
  it('all the pictures of a stop are where one of them was put', () => { const at = placeAt(r({ still: [[40, 60]], pins: [{ t: 50, leg: 0, s: 10, at: [10, 2], on: 'h' }] }))!; for (const t of [40, 45, 50, 55, 60]) { expect(at(t).at!.x).toBeCloseTo(10); expect(at(t).at!.y).toBeCloseTo(2) } })
  it('it does not go through a stair, nor to another level after the way is drawn again', () => {
    const pin = { t: 10, leg: 0, s: 10, at: [10, 3] as [number, number], on: 'h' }, feet = [{ t: 20, leg: 1, s: 0 }, { t: 60, leg: 1, s: 1 }]
    const at = placeAt(r({ legs, pins: [pin, ...feet] }), [M4])!; expect(at(10).at).toEqual({ x: 10, y: 3 }); expect(at(40).at).toEqual({ x: 25, y: 0 }); expect(at(80).at).toEqual({ x: 30, y: 20 })
    expect(placeAt(r({ pins: [{ ...pin, t: 50, on: 'd' }] }))!(50).at).toEqual({ x: 10, y: 0 })
  })
  it('what is pressed where a level begins does not move the one before, and a stair that nobody marked is not free', () => {
    const l: Route['legs'] = [{ level: 'h', via: null, path: [[0, 0], [20, 0]] }, { level: 'd', via: null, path: [[30, 0], [30, 40]] }], at = placeAt(r({ shots: shots(0, 40, 45, 50, 100), legs: l, pins: [{ t: 50, leg: 1, s: 0, at: [26, -3], on: 'd' }] }))!
    expect(at(50)).toMatchObject({ level: 'd', at: { x: 26, y: -3 }, margin: 0.5 }); expect([at(20).at!.y, at(35).at!.y, at(45).level]).toEqual([0, 0, 'd']); expect(at(45).margin).toBeGreaterThan(DRAWN_M + 3); expect(at(40).at).toEqual({ x: 20, y: 0 }); expect(at(40).margin).toBeGreaterThan(DRAWN_M + 4)
    const same = r({ legs: [l[0], { level: 'h', via: null, path: [[20, 0], [40, 0]] }] }); expect(placeAt(same)!(50).at!.x).toBe(20)
  })
  it('before the first and after the last it does not go out of the way', () => { const at = placeAt(r({}))!; expect([at(-10).at!.x, at(500).at!.x]).toEqual([0, 20]) })
  it('two hours that go against the way', () => { expect(crossed(r({ pins: [{ t: 20, leg: 0, s: 15 }, { t: 40, leg: 0, s: 5 }] })).map((p) => p.t)).toEqual([40]) })
  it('asks for the feet of what it goes down', () => { expect(missingFeet(r({ legs, pins: [{ t: 20, leg: 1, s: 0 }] }))).toEqual([{ leg: 1, end: 1 }]) })
  it('and for the picture it knows least of', () => { const l = r({ legs: [{ level: 'h', via: null, path: [[0, 0], [200, 0]] }] }); expect(doubtful(l)?.proof).toBe('p50'); expect(doubtful(r({}), [], 8)).toBeNull(); expect(lengthOf(l.legs[0])).toBe(200) })
})
it('on a stair, the way it went just before; at the beginning, the first that is known', () => {
  const g = (...l: Array<number | null>) => l.map((going) => ({ going })); expect(goingAt(g(90, null, 0), 1)).toBe(90); expect(goingAt(g(null, null, 45), 0)).toBe(45); expect(goingAt(g(null), 0)).toBeNull()
})
describe('stops, by the pictures', () => {
  const pic = (seed: number, turn = 0): Uint8Array => Uint8Array.from({ length: SMALL.w * SMALL.h }, (_, i) => { const x = ((i % SMALL.w) + turn) % SMALL.w, y = Math.floor(i / SMALL.w); return 128 + 90 * Math.sin((x * seed) / 3) * Math.cos((y * seed) / 5) })
  it('the same place looking another way is the same place', () => { expect(unlike(pic(1), pic(1, 13))).toBeLessThan(1); expect(unlike(pic(1), pic(2))).toBeGreaterThan(20) })
  it('three in a row are one stop', () => { expect(stillOf([[0, 1], [10, 2], [20, 2], [40, 2], [50, 3]].map(([t, s]) => ({ t, small: pic(s, t) })), 8)).toEqual([[10, 40]]) })
})

describe('the station, against its truth', () => {
  const at2 = (id: string, a: string, ax: number, ay: number, b: string, bx: number, by: number): Joined => ({ id, at: [{ level: b, x: bx, y: by, floor: floor(b) }, { level: a, x: ax, y: ay, floor: floor(a) }] }) as unknown as Joined
  const joined = [at2('e1', 'Calle', 5, 10, 'Vestíbulo', 14.9, 10), at2('m4', 'Vestíbulo', 30, 13.45, 'Andén', 41.4, 13.45)]
  /** Drawn by somebody who misses each corner by up to a metre and a half, with the hour of the picture nearest to each foot. */
  const run = (still: boolean, wide = 3, /** Nobody marked the stair, and the picture at its foot was put by hand. */ bare = false): { errors: number[]; inside: number } => {
    const errors: number[] = []; let inside = 0
    for (const w of WALKS) for (let seed = 1; seed < 30; seed++) {
      let k = seed * 7919; const miss = (): number => ((k = (k * 48271) % 2147483647) / 2147483647 - 0.5) * wide
      const legs = w.legs.map(([level, ...l]): Route['legs'][number] => (level ? { level, via: null, path: (l as Array<[number, number]>).map(([x, y]) => [x + miss(), y + miss()]) } : { level: null, via: l[0] as string, path: [] })), vias = legs.flatMap((g, i) => (g.via ? [i] : []))
      const near = (t: number): number => w.seen.map((x) => x[0]).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0]
      if (bare) {
        const cut = vias[0], drawn = legs.filter((_, i) => i !== cut), foot = near(w.feet[1]), [, x, y] = w.seen.find((q) => q[0] === foot)!, on = onWay(drawn, ['Vestíbulo'], { x, y }, null)!
        const known = placeAt({ legs: drawn, still: still ? w.still : null, shots: w.seen.map(([t]) => ({ proof: `${t}`, t })), pins: [{ t: foot, leg: on.leg, s: on.s, at: [x, y], on: 'Vestíbulo' }, ...w.feet.slice(2).map((t, i) => ({ leg: vias[1] - 1, s: i % 2, t: near(t) }))] }, joined)!
        for (const [t, u, v] of w.seen) { const a = known(t), e = Math.hypot(a.at!.x - u, a.at!.y - v); errors.push(e); if (e <= a.margin) inside++ }
        continue
      }
      const at = placeAt({ legs, still: still ? w.still : null, shots: w.seen.map(([t]) => ({ proof: `${t}`, t })), pins: w.feet.map((t, i) => ({ leg: vias[i >> 1], s: i % 2, t: near(t) })) }, joined)!
      for (const [t, x, y] of w.seen) { const a = at(t), e = Math.hypot(a.at!.x - x, a.at!.y - y); errors.push(e); if (e <= a.margin) inside++ }
    }
    return { errors: errors.sort((a, b) => a - b), inside: inside / errors.length }
  }
  it('with the stops known, half are within 1.5 m and nearly all inside their margin', () => { const { errors: e, inside } = run(true); expect(e[e.length >> 1]).toBeLessThan(1.5); expect(e[Math.floor(e.length * 0.9)]).toBeLessThan(4); expect(inside).toBeGreaterThan(0.97) })
  it('also for somebody who draws the corners up to four metres off', () => { expect(run(true, 6).inside).toBeGreaterThan(0.99); expect(run(false, 6).inside).toBeGreaterThan(0.98) })
  it('without the stair, and with the picture at its foot put by hand', () => { expect(run(true, 3, true).inside).toBeGreaterThan(0.97); expect(run(false, 3, true).inside).toBeGreaterThan(0.93) })
  it('when nobody has looked for the stops it may be much farther, and it is said', () => { const { errors: e, inside } = run(false); expect(e[Math.floor(e.length * 0.9)]).toBeGreaterThan(5); expect(inside).toBeGreaterThan(0.93) })
})
describe('drawing the way', () => {
  const E1 = { id: 'e1', at: [{ level: 'h', x: 9, y: 1, floor: floor('h') }, { level: 's', x: 5, y: 1, floor: floor('s') }] } as unknown as Joined
  it('corners, a stair in one press, and back again', () => {
    const a = addCorner(addCorner([], 's', { x: 0, y: 0 }), 's', { x: 5, y: 0 }), b = takeJoin(a, E1, 's', 'h')
    expect(b).toEqual([{ level: 's', via: null, path: [[0, 0], [5, 0], [5, 1]] }, { level: null, via: 'e1', path: [] }, { level: 'h', via: null, path: [[9, 1]] }])
    expect(dropCorner(addCorner(b, 'h', { x: 20, y: 1 }))).toEqual(b); expect(dropCorner(b)).toEqual(a); expect(dropCorner(addCorner([], 's', { x: 0, y: 0 }))).toEqual([]); expect(takeJoin(a, E1, 's', 'zz')).toEqual(a)
  })
  it('an hour goes with its way, and each second has one', () => { const l = [{ level: 's', via: null, path: [[0, 0], [5, 0]] as Array<[number, number]> }]; expect(pinsOn(l, [{ t: 1, leg: 0, s: 4 }, { t: 2, leg: 0, s: 9 }, { t: 3, leg: 1, s: 0 }])).toEqual([{ t: 1, leg: 0, s: 4 }]); expect(withPin([{ t: 1, leg: 0, s: 4 }], { t: 1, leg: 0, s: 2 })).toEqual([{ t: 1, leg: 0, s: 2 }]) })
  it('a new hour wins over the ones against it', () => { const l = [{ level: 's', via: null, path: [[0, 0], [50, 0]] as Array<[number, number]> }]; expect(agreed(l, [{ t: 10, leg: 0, s: 30 }, { t: 40, leg: 0, s: 45 }], { t: 20, leg: 0, s: 20 })).toEqual({ pins: [{ t: 20, leg: 0, s: 20 }, { t: 40, leg: 0, s: 45 }], off: 1 }) })
  it('in a lift the picture is still, and it goes', () => { const at = placeAt(r({ legs, still: [[20, 60]], pins: [{ t: 20, leg: 1, s: 0 }, { t: 60, leg: 1, s: 1 }] }), [M4])!; expect(at(40).part).toBeCloseTo(0.5) })
  it('pressed where it goes twice, it is the time that was thought of', () => { const l = [{ level: 's', via: null, path: [[0, 0], [20, 0], [20, 0.5], [0, 0.5]] as Array<[number, number]> }]; expect(onWay(l, ['s'], { x: 5, y: 0.3 }, { leg: 0, s: 3 })!.s).toBeCloseTo(5, 5); expect(onWay(l, ['s'], { x: 5, y: 0.3 }, { leg: 0, s: 38 })!.s).toBeCloseTo(35.5, 5); expect(onWay(l, ['h'], { x: 0, y: 0 }, null)).toBeNull() })
})
describe('which way it looks', () => {
  const going = [0, 90, 90, 180, 180, null, 270]
  it('the camera and the way agree on the north, or nothing is said', () => { expect(northBy(going.map((g) => (g === null ? 10 : g - 30)), going)).toBe(30); expect(northBy([0, 200, 20, 300, 100, 5, 170], going)).toBeNull(); expect(northBy([0, 90], [0, 90])).toBeNull() })
  it('with no compass, it looked where it went; on a stair, as before it', () => { const s = shots(0, 1, 2); expect(centresOf(r({ shots: s }), [null, null, null], [90, null, 180], null)).toEqual([{ deg: 90, by: 'going' }, { deg: 90, by: 'going' }, { deg: 180, by: 'going' }]) })
  it('turned by itself or with all, only what a person said of a picture is told to be said by a person', () => {
    const w = r({ shots: shots(0, 1, 2), north: null }), [a, b, c] = w.shots.map((x) => x.proof), ways = [90, 90, 90]
    const all = { ...w, ...turnWalk(w, b, 100, { head: null, going: 90 }) }; expect(centresOf(all, [null, null, null], ways, null).map((x) => [x.deg, x.by])).toEqual([[100, 'corrected'], [100, 'said'], [100, 'corrected']])
    // Another one later: what was said of the first one stays.
    const more = { ...all, ...turnWalk(all, c, 270, { head: null, going: 90 }) }; expect(centresOf(more, [null, null, null], ways, null).map((x) => [x.deg, x.by])).toEqual([[270, 'corrected'], [100, 'said'], [270, 'said']])
    const one = { ...w, ...turnWalk(w, a, 10, null) }; expect(centresOf(one, [null, null, null], ways, null).map((x) => x.by)).toEqual(['said', 'going', 'going'])
  })
  it('put to look as one that nobody knows is not known, until somebody says it of itself', () => {
    const s = shots(0, 1), a = r({ shots: s, ...turnWalk({}, 'p0', 40, null, false) }), by = (x: Route): string[] => centresOf(x, [null, null], [90, 180], null).map((c) => c.by)
    expect([a.alike, by(a)]).toEqual([['p0'], ['alike', 'going']]); const b = { ...a, ...turnWalk(a, 'p0', 50, null) }; expect([b.alike, by(b)]).toEqual([[], ['said', 'going']]); expect(turnWalk({}, 'p0', 5, null)).toEqual({ looks: { p0: 5 } })
  })
  it('one is put right and all turn with it', () => { const s = shots(0, 1), n = northFor(100, null, 90); expect(centresOf(r({ shots: s, north: n }), [null, null], [90, 180], null).map((x) => x.deg)).toEqual([100, 190]) })
})

describe('the way of another day', () => {
  const w = (id: string, day: string, legs: Route['legs']) => ({ id, name: '', day, set: null, shots: [{ proof: id, t: 0 }], legs, pins: [], still: null, north: null })
  const way: Route['legs'] = [{ level: 'a', via: null, path: [[0, 0], [5, 0]] }, { level: null, via: 'm4', path: [] }, { level: 'b', via: null, path: [[5, 0], [9, 0]] }], stairs = [{ id: 'm4', code: 'M4', type: 'escalator', at: [], out: null } as unknown as Joined]
  const me = w('new', '2026-12-23', []), old = w('old', '2026-12-09', way), last = w('last', '2026-12-16', way)
  it('is the nearest in time that was drawn', () => { expect(sameWay(me, [me, old, last, w('bare', '2026-12-22', [])], new Set(['a', 'b']), stairs)?.id).toBe('last') })
  it('is not offered when a level or a stair of it is gone', () => { expect(sameWay(me, [me, last], new Set(['a']), stairs)).toBeNull(); expect(sameWay(me, [me, last], new Set(['a', 'b']), [])).toBeNull() })
})

it('from a place that may be 9.9 m off, a column 8 m away says nothing of where it looks; from one that somebody pressed, it does', () => {
  expect(aimError(9.9, 8)).toBe(180); expect(aimError(9.9, 14)).toBeGreaterThan(AIM_MAX); expect(aimError(1.5, 4)).toBeGreaterThan(AIM_MAX)
  expect(aimError(0.5, 4)).toBeLessThan(AIM_MAX); expect(aimError(1.5, 10)).toBeLessThan(AIM_MAX); expect(aimError(0, 0)).toBe(0)
})
