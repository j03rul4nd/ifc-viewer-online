// @vitest-environment node
// What is where a photo is pressed, which corner is under the pointer and what a photo sees, over the house
// of boxes: known by hand.
import { describe, expect, it } from 'vitest'
import type { P3, PhotoCamera } from './camera'
import { inPhoto, rayOf } from './camera'
import { sightWith, type Sight, type Sight3 } from './sees'
import { cornerNear, cornersIn, firstHit, moved, poses, pressed, sightIn, solidOf } from './solid'
import { houseOf, ROOM, type Box } from './test-house'

const shot = (x: Partial<PhotoCamera> = {}): PhotoCamera => ({ eye: [2, 2.5, 1.6], look: 0, tilt: 0, roll: 0, field: 65, shape: 4 / 3, pairs: [], px: 1, metres: 0.05, degrees: 0.3, free: 'known', ...x })
const house = (boxes: Box[] = ROOM, move = null as Parameters<typeof solidOf>[0][number]['move']) => solidOf([{ d: 'v1', file: houseOf(boxes), move }])
const h = house(), at = (c: PhotoCamera, p: P3): [number, number] => { const m = inPhoto(c, p)!; return [m.u, m.v] }

describe('a ray', () => {
  it('meets the same as going through all the triangles one by one', () => {
    let seed = 5; const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    const boxes = Array.from({ length: 200 }, (_, i): Box => { const a: P3 = [rnd() * 20, rnd() * 20, rnd() * 9]; return { g: `b${i}`, from: a, to: a.map((x) => x + 0.1 + rnd() * 2) as P3 } }), s = house(boxes)
    /** Into a box, by its faces. */
    const into = (b: Box, o: P3, d: P3): number => { let lo = 0.02, hi = Infinity; for (let k = 0; k < 3; k++) { const p = (b.from[k] - o[k]) / d[k], q = (b.to[k] - o[k]) / d[k]; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)) } return lo > hi ? Infinity : lo > 0.02 ? lo : hi }
    for (let i = 0; i < 400; i++) { const o: P3 = [rnd() * 20, rnd() * 20, rnd() * 9], d = rayOf(shot({ look: rnd() * 360, tilt: rnd() * 160 - 80 }), 0.5, 0.5), best = Math.min(...boxes.map((b) => into(b, o, d))), hit = firstHit(s, o, d); expect(hit?.metres ?? Infinity).toBeCloseTo(best, 3) }
  })
  it('a model with the numbers of a map loses nothing', () => {
    const far = house(ROOM.map((b) => ({ ...b, from: [b.from[0] + 430000, b.from[1] + 4582000, b.from[2]], to: [b.to[0] + 430000, b.to[1] + 4582000, b.to[2]] })))
    expect(pressed(far, shot({ eye: [430002, 4582002.5, 1.6] }), 0.5, 0.5)).toMatchObject({ piece: { g: 'north' }, metres: expect.closeTo(3.3, 3) })
  })
})

describe('what is pressed in a photo', () => {
  it('the piece, its storey and how far', () => { expect(pressed(h, shot(), 0.5, 0.5)).toMatchObject({ piece: { g: 'north', s: 'Ground', d: 'v1' }, metres: expect.closeTo(3.3, 3), or: [], behind: null }) })
  it('the sky is nothing of the model', () => { expect(pressed(h, shot({ tilt: 80 }), 0.5, 0.5)).toBeNull() })
  it('by the edge of a wall it says which other one it could be', () => {
    const c = shot({ look: 90, eye: [3, 4, 1.6] }), [u, v] = at(c, [6, 4.79, 1.6]), p = pressed(h, c, u, v)!
    expect(p.piece.g).toBe('middle'); expect(p.or.map((x) => x.g)).toEqual(['north']); expect(pressed(h, c, 0.5, 0.5)!.or).toEqual([])
  })
  it('by the top of a wall it may be nothing of the model, and that is not sure', () => {
    const open = house(ROOM.filter((b) => b.g === 'north')), c = shot(), [u, v] = at(c, [2, 5.8, 2.98]), p = pressed(open, c, u, v)!
    expect(p).toMatchObject({ piece: { g: 'north' }, or: [], gap: true }); expect(pressed(open, c, 0.5, 0.5)).toMatchObject({ gap: false })
  })
  it('the eye and the direction go together, as the pairs let them', () => {
    // The same margin, with its pairs and without them: with them less is in doubt, and by the edge there is still a doubt.
    const own = shot({ metres: 0.4, degrees: 3 }), corners: P3[] = [[0.2, 5.8, 0], [0.2, 5.8, 3], [3.5, 5.8, 0], [3.5, 5.8, 2.1], [2, 5.8, 2.1], [3, 5.8, 1]], paired = { ...own, pairs: corners.flatMap((p) => { const m = inPhoto(own, p); return m ? [{ u: m.u, v: m.v, at: p }] : [] }) }
    const most = (c: PhotoCamera): number => Math.max(...poses(c).flatMap((p) => paired.pairs.map((q) => { const m = inPhoto(p, q.at)!; return Math.hypot(m.u - q.u, m.v - q.v) })))
    expect(poses(paired)).toHaveLength(31); expect(most(paired)).toBeLessThan(most(own))
  })
  it('a wall behind whoever took it is not one of the ones it can be, however much the photo may be off', () => {
    // Ten centimetres from the south wall, looking north, and off by half a metre.
    const c = shot({ eye: [2, 0.3, 1.6], metres: 0.5 }), p = pressed(h, c, 0.5, 0.5)!; expect([p.piece.g, p.or.map((x) => x.g), p.gap]).toEqual(['north', [], false])
    expect(sightIn(h, c).find((x) => x.g === 'north')!.sight).toBe('seen')
  })
  it('of a window, the window and what is seen through it', () => { expect(pressed(h, shot({ eye: [7, 3, 1.6], look: 90 }), 0.5, 0.5)).toMatchObject({ piece: { g: 'window' }, behind: { g: 'neighbour' } }) })
  it('a discipline that was moved is pressed where it is', () => { expect(pressed(house(ROOM, { dx: 0, dy: 1, dz: 0, turnDeg: 0, pivot: [0, 0] }), shot(), 0.5, 0.5)?.metres).toBeCloseTo(4.3, 3) })
})

describe('the corner under the pointer', () => {
  const c = shot({ look: 40 }), corner: P3 = [6, 4.8, 3], [u, v] = at(shot({ look: 40, tilt: 15 }), corner), view = { ...c, tilt: 15 }
  it('is caught from near, whole, and not from far', () => {
    expect(cornerNear(h, view, u + 0.01, v - 0.01, [0.03, 0.03])).toMatchObject({ at: corner.map((x) => expect.closeTo(x, 5)), g: 'middle', d: 'v1' })
    expect(cornerNear(h, view, u + 0.05, v, [0.03, 0.03])).toBeNull()
  })
  it('the ones that are shown are corners that can be pressed, apart from each other', () => {
    const out = shot({ eye: [-6, -7, 6], look: 45, tilt: -20, field: 80 }), l = cornersIn(h, out, [0.05, 0.05]); expect(l.length).toBeGreaterThan(1)
    for (const c of l) { const x = cornerNear(h, out, c.u, c.v, [0.045, 0.045]); expect(x).toMatchObject({ u: expect.closeTo(c.u, 6), v: expect.closeTo(c.v, 6) }); expect(x!.two).toBeUndefined() }
    l.forEach((a, i) => l.slice(i + 1).forEach((b) => expect(Math.hypot((a.u - b.u) / 0.05, (a.v - b.v) / 0.05)).toBeGreaterThanOrEqual(1)))
    expect(cornersIn(h, out, [0.05, 0.05], 1)).toHaveLength(1)
  })
  it('one that is behind a wall is not', () => { const back = at(view, [9.8, 5.8, 3]), hid = at({ ...view, look: 90 }, [9.8, 2, 3]); expect(cornerNear(h, { ...view, look: 90 }, ...hid, [0.01, 0.01])).toBeNull(); expect(back).toBeTruthy() })
  it('two that fall together from far are not one', () => {
    // The end of the wall of the middle, 20 cm thick, from 60 m.
    const c = shot({ eye: [6.1, 60, 30], look: 180, tilt: -25, field: 65 }), m = at(c, [6, 4.8, 3]); expect(cornerNear(h, c, ...m, [0.03, 0.04])).toMatchObject({ two: true })
    expect(cornerNear(h, view, u, v, [0.03, 0.03])).not.toHaveProperty('two')
  })
  it('a point in the middle of a face is not a corner', () => { const m = at(view, [4, 5.8, 1.5]); expect(cornerNear(h, view, ...m, [0.05, 0.05])).toBeNull() })
})

describe('what a photo sees', () => {
  const seen = (c: PhotoCamera) => new Map(sightIn(h, c).map((x) => [x.g, x.sight]))
  it('what is before it, and not what a wall hides', () => { const l = seen(shot()); expect(l.get('north')).toBe('seen'); expect([l.has('neighbour'), l.has('east-1'), l.has('south')]).toEqual([false, false, false]) })
  it('through the glass too', () => { const l = seen(shot({ eye: [7, 3, 1.6], look: 90 })); expect([l.get('window'), l.get('neighbour')]).toEqual(['seen', 'seen']) })
  it('looking down it does not see what the plan alone would say', () => { const l = seen(shot({ tilt: -85, eye: [3, 3, 1.6] })); expect([...l.keys()]).toEqual(['slab']) })
  it('what would go with the doubt of the photo is not sure', () => {
    // The end of the wall of the middle, by a hair.
    const edge = shot({ eye: [3, 5.3, 1.6], look: 90, field: 40, metres: 0.6, degrees: 4 }), l = seen(edge)
    expect(l.get('east-2')).toBe('towards')
  })
})

describe('corners that went elsewhere', () => {
  const pairs = [{ u: 0, v: 0, at: [6, 4.8, 3] as P3, g: 'middle' }, { u: 0, v: 0, at: [0, 6, 3] as P3, g: 'north' }]
  it('none in the same version, and which ones and how far in another', () => {
    expect(moved(h, pairs)).toEqual([])
    const later = house(ROOM.map((b) => (b.g === 'middle' ? { ...b, to: [6.2, 4.5, 3] } : b))); expect(moved(later, pairs)).toEqual([{ i: 0, by: expect.closeTo(0.3, 3) }])
    expect(moved(house(ROOM.filter((b) => b.g !== 'north')), pairs)).toEqual([{ i: 1, by: null }])
  })
})

describe('the photos of an element, one of them laid over the model', () => {
  const plan = new Map<string, { sight: Sight; metres: number }>([['wall', { sight: 'seen', metres: 3 }], ['hidden', { sight: 'seen', metres: 4 }], ['new', { sight: 'seen', metres: 5 }], ['side', { sight: 'near', metres: 1 }]])
  const three: Sight3 = { has: new Set(['wall', 'hidden', 'side']), seen: new Map([['wall', { sight: 'seen', metres: 3.1, d: 'v1' }]]) }
  it('while it is looked at nothing is sure', () => { const l = sightWith(plan, undefined); expect(l.get('wall')?.sight).toBe('towards'); expect(l.get('side')?.sight).toBe('near') })
  it('what the models of that day had is as they say; one that came later has the plan, and is not sure', () => {
    const l = sightWith(plan, three); expect(l.get('wall')).toEqual({ sight: 'seen', metres: 3.1, d: 'v1' }); expect(l.has('hidden')).toBe(false); expect(l.get('new')).toEqual({ sight: 'towards', metres: 5 })
  })
  it('with models that could not be read, the plan stays as it was', () => { expect([...sightWith(plan, null)]).toEqual([...plan]) })
})
