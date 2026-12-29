import { describe, expect, it } from 'vitest'
import type { ClashRun } from '../round-clash/types'
import { ofWall } from './of-wall'
import type { Passing, RoundHoles } from './types'

const el = (d: number, g: string, n = g) => ({ d, g, n, c: 'IFCWALL' })
const p = (x: string, host: [number, string], says: Passing['says'], o: Partial<Passing> = {}): Passing => ({ x: el(2, x), host: el(...host), says, ...o })
const holes = (list: Passing[], o: Partial<RoundHoles> = {}): RoundHoles => ({ list, total: list.length, idle: [], mute: [], ...o })
const run = (h: RoundHoles | undefined, o: object = {}) => ({ sides: ['A', 'S', 'M', 'E'].map((stream) => ({ stream, deliveryId: stream.toLowerCase(), label: 'v1', fileName: '' })), holes: h, ...o }) as unknown as ClashRun
const ok = { ok: true, say: 'fits' }, lost = { ok: false, say: 'unknown' }

describe('what a search says of one wall', () => {
  it('only of that wall, by company, and what has to be looked at first', () => {
    const l = [p('good', [0, 'w'], 'made'), p('b', [0, 'w'], 'tight', { short: 0.01 }), p('c', [0, 'w'], 'tight', { short: 0.05 }), p('no', [0, 'w'], 'none'), p('in', [0, 'w'], 'none', { way: 'ends' }), p('other', [0, 'z'], 'none'), { ...p('tray', [0, 'w'], 'made'), x: el(3, 'tray') }]
    const v = ofWall(run(holes(l)), 'w')!
    expect(v.groups.map((g) => [g.d, g.rows.map((r) => r.x.g)])).toEqual([[2, ['c', 'b', 'no', 'good', 'in']], [3, ['tray']]])
  })
  it('without a look at the holes there is no answer, and it is not "nothing"', () => {
    expect(ofWall(run(undefined), 'w')).toBeNull(); expect(ofWall(run(holes([])), 'w')).toMatchObject({ groups: [], doubt: false, cut: false })
    expect(ofWall(run(holes([p('x', [0, 'z'], 'none')], { total: 9000 })), 'w')!.cut).toBe(true)
  })
  it('of models that nobody knows to be together it says nothing', () => {
    const v = ofWall(run(holes([p('x', [0, 'w'], 'none'), { ...p('y', [0, 'w'], 'made'), x: el(1, 'y') }]), { seats: [ok, ok, lost, ok] }), 'w')!
    expect(ofWall(run(holes([], { idle: [{ d: 0, g: 'h', n: '', host: el(0, 'w') }] }), { seats: [ok, ok, lost, ok] }), 'w')!.idle).toEqual([])
    expect(v).toMatchObject({ loose: [2], doubt: true }); expect(v.groups.map((g) => g.d)).toEqual([1])
  })
  it('the same wall in another model is told only when its answer is another one, and only if it is in place', () => {
    const l = [p('x', [0, 'w'], 'made', { twin: 1 }), p('x', [1, 'w2'], 'none', { twin: 0 }), p('y', [0, 'w'], 'made', { twin: 3 }), p('y', [1, 'w2'], 'made', { twin: 2 })]
    expect(ofWall(run(holes(l)), 'w')!.groups[0].rows.map((r) => r.other)).toEqual([{ d: 1, says: 'none' }, undefined])
    expect(ofWall(run(holes(l), { seats: [ok, lost, ok, ok] }), 'w')!.groups[0].rows.map((r) => r.other)).toEqual([undefined, undefined])
  })
  it('two models with the same identifier are two walls when the version is known', () => {
    const l = [p('x', [0, 'w'], 'made'), p('x', [1, 'w'], 'none')], i = [0, 1].map((d) => ({ d, g: `h${d}`, n: '', host: el(d, 'w') }))
    const v = ofWall(run(holes(l, { idle: i, mute: [{ d: 1, n: 9, made: 0 }] })), 'w', 's')!
    expect([v.groups[0].rows.map((r) => r.says), v.idle.map((h) => h.g), v.mute]).toEqual([['none'], ['h1'], [1]])
  })
})
