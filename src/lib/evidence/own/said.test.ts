import { describe, expect, it } from 'vitest'
import { frameAt } from '../frame'
import type { Row } from '../rows'
import { besideOf, cutTo, drawingsOf, laidOn, NO_CUT, placeSaid, type Pin } from './said'

const say = (id: string, ...sets: object[]): Row => ({ id: `brought:${id}`, kind: 'brought', said: sets.map((set, i) => ({ at: `2026-12-27T10:0${i}:00Z`, by: 'M', from: 'person', set })) }) as unknown as Row
const C = [[41.4, 2.17], [41.4, 2.172], [41.399, 2.172], [41.399, 2.17]].map(([lat, lon]) => ({ lat, lon }))
describe('what is kept of what somebody brings', () => {
  it('a drawing with its corners, taken away and brought back', () => {
    const made = { of: 'drawing', name: 'a.png', proof: 'p', corners: C, up: 2 }
    expect(drawingsOf([say('a', made)])).toMatchObject([{ id: 'a', name: 'a.png', page: 1, on: true, opacity: 1, cut: null }])
    expect(drawingsOf([say('a', made, { gone: true })])).toEqual([]); expect(drawingsOf([say('a', made, { gone: true }, { gone: false })])).toHaveLength(1)
    expect(drawingsOf([say('a', made), say('b', { ...made, up: 1 })]).map((d) => d.id)).toEqual(['b', 'a'])
  })
  it('its day by the name of its file is said as that, until somebody writes it', () => {
    const made = { of: 'drawing', name: 'a.png', proof: 'p', corners: C }
    expect(drawingsOf([say('a', { ...made, day: '2026-12-01', dayBy: 'name' })])).toMatchObject([{ day: '2026-12-01', dayBy: 'name' }]); expect(drawingsOf([say('a', { ...made, day: '2026-12-01', dayBy: 'name' }, { day: '2026-12-02', dayBy: '' })])).toMatchObject([{ day: '2026-12-02', dayBy: '' }]); expect(drawingsOf([say('a', { ...made, day: '2026-12-01' })])).toMatchObject([{ dayBy: '' }])
    // One that was kept before names were read; and one whose day somebody took out.
    expect(drawingsOf([say('a', { ...made, name: 'Vuelo-2026-11-03.png' })])).toMatchObject([{ day: '2026-11-03', dayBy: 'name' }]); expect(drawingsOf([say('a', { ...made, name: 'Vuelo-2026-11-03.png', day: '' })])).toMatchObject([{ day: '', dayBy: '' }])
  })
  it('without a place it is not drawn anywhere', () => { for (const x of [{ corners: C.slice(1) }, { pins: [{ from: { x: 0, y: 0 }, to: C[0] }] }, { corners: null }, { corners: [1, 2, 3, 4] }]) expect(drawingsOf([say('a', { of: 'drawing', proof: 'p', ...x })])).toEqual([]) })
  it('what is beside a map is not a drawing, and the place is one', () => {
    const rows = [say('m', { of: 'map', over: true }), say('the-place', { of: 'place', at: C[0] })]
    expect(drawingsOf(rows)).toEqual([]); expect(besideOf(rows).get('m')).toMatchObject({ over: true }); expect(besideOf(rows).size).toBe(1); expect(placeSaid(rows)).toEqual(C[0]); expect(placeSaid([])).toBeNull()
  })
  it('three points say that the third is 40 cm out, and two say nothing', () => {
    // A sheet of 160 × 120 at one metre each; the third point is 0.40 m wrong (scratch truth-draw.py, with pyproj).
    const at = (x: number, y: number): Pin['from'] => ({ x: x / 160, y: -y / 160 })
    const pins: Pin[] = [{ from: at(10, 10), to: { lat: 41.39858027695687, lon: 2.1689159298743617 } }, { from: at(150, 10), to: { lat: 41.39859236069774, lon: 2.1705905381296473 } }, { from: at(150, 110), to: { lat: 41.39769172833291, lon: 2.170606773742862 } }]
    const f = frameAt(41.398, 2.17, 0, { x: 0, y: 0 }, null), l = laidOn(pins, f)!
    expect(l.placement.scale).toBeCloseTo(160, 0); expect(l.off![2]).toBeGreaterThan(0.35); expect(l.off![2]).toBeLessThan(0.45); expect(laidOn(pins.slice(0, 2), f)!.off).toBeNull(); expect(laidOn(pins.slice(0, 1), f)).toBeNull()
  })
  it('a cut always leaves something', () => { const c = cutTo(cutTo(NO_CUT, 0, 0.6), 2, 0.9); expect(c[0]).toBe(0.6); expect(c[2]).toBeCloseTo(0.35); expect(cutTo(c, 0, -1)[0]).toBe(0) })
})
