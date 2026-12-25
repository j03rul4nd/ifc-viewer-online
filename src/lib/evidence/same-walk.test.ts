import { describe, expect, it } from 'vitest'
import type { Leg, Walked } from './route'
import { alikeWay, footLike, LOOKS_SAME, sideBySide, toldBefore } from './same-walk'

/** A place is a picture of bars; the camera may look elsewhere, and there is a little noise. */
const seen = (place: number, turn = 0, noise = 0): Uint8Array => Uint8Array.from({ length: 48 * 24 }, (_, k) => { const x = (k + turn) % 48; return Math.max(0, Math.min(255, 128 + 70 * Math.sin(x * 0.13 * (1 + place)) + 40 * Math.cos((x + 7 * place) * 0.4) + noise * (((k * 7919) % 13) / 6 - 1))) })
const legs: Leg[] = [{ level: 'a', via: null, path: [[0, 0], [10, 0]] }, { level: null, via: 'E1', path: [] }, { level: 'b', via: null, path: [[10, 5], [30, 5]] }]
const walk = (id: string, day: string, places: number[], pins: Walked['pins'], more: Partial<Walked> = {}): Walked => ({ id, name: '', day, set: null, shots: places.map((_, k) => ({ proof: `${id}${k}`, t: k * 10 })), legs, pins, still: null, north: null, ...more })

describe('what another night already knows', () => {
  // It stops at 2 for a while the second time, and begins later.
  const first = [0, 1, 2, 3, 4, 5], second = [0, 0, 1, 2, 2, 2, 3, 4, 5]
  const old = walk('o', '2026-12-16', first, [{ t: 20, leg: 1, s: 0 }, { t: 35, leg: 1, s: 1 }]), r = walk('n', '2026-12-23', second, [])
  const olds = first.map((p) => seen(p)), news = second.map((p, k) => seen(p, k * 5, 6))
  it('the picture where the stair began is found, although it stopped elsewhere and looked to another side', () => {
    const a = footLike(old, olds, r, news, { leg: 1, end: 0 })!; expect(second[a.at]).toBe(2); expect(a).toMatchObject({ from: 2, between: false })
    const b = footLike(old, olds, r, news, { leg: 1, end: 1 })!; expect(second[b.at]).toBe(3); expect(b.between).toBe(true)
  })
  it('nothing is proposed when it is another place, or when it goes against what was said tonight', () => {
    expect(footLike(old, olds, r, second.map((p) => seen(p + 9)), { leg: 1, end: 0 })).toBeNull()
    expect(footLike(old, olds, { ...r, pins: [{ t: 10, leg: 1, s: 1 }] }, news, { leg: 1, end: 0 })).toBeNull()
    expect(footLike(old, olds.map(() => null), r, news, { leg: 1, end: 0 })).toBeNull(); expect(footLike({ ...old, pins: [] }, olds, r, news, { leg: 1, end: 0 })).toBeNull()
  })
  it('only from a walk with the same levels and stairs, the nearest one, and one that says something', () => {
    const other = walk('x', '2026-12-22', first, old.pins, { legs: [legs[0]] }), silent = walk('y', '2026-12-22', first, []), far = walk('z', '2026-11-01', first, old.pins)
    expect(toldBefore(r, [r, other, silent, far, old])?.id).toBe('o'); expect(toldBefore(r, [r, silent])).toBeNull()
    expect(alikeWay({ legs }, { legs: legs.map((l) => ({ ...l, path: [] })) })).toBe(true)
  })
  it('laid in order: one that is alike but goes before is not taken', () => {
    const c = [[0, 9, 9, 9], [9, 0, 9, 9], [0, 9, 9, 1]]; expect(sideBySide(c).map((x) => x.at)).toEqual([0, 1, 3]); expect(sideBySide([])).toEqual([])
  })
  it('a video of hundreds of pictures does not stop the page', () => {
    const many = Array.from({ length: 240 }, (_, k) => k), t = performance.now()
    footLike(walk('o', '', many, old.pins), many.map((k) => seen(k % 6)), walk('n', '', many, []), many.map((k) => seen(k % 6, 3)), { leg: 1, end: 0 }); expect(performance.now() - t).toBeLessThan(6000)
  })
  it('knows what it was measured with', () => expect(LOOKS_SAME).toBe(0.65))
})
