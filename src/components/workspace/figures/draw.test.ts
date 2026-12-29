// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { closest, ends, markOf, named, nearest, pathOf, placeLabel, planOf, rowOf, scaleOf, xOf, yOf, type Box, type Plan } from './draw'

const at = (n: number): number => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const apart = (a: Box, b: Box): boolean => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom
// The widths of the contract, and the page at 200 %: half as many pixels in each direction.
const VIEWS = [[320, 640], [390, 844], [768, 1024], [1440, 900], [720, 450], [195, 422]] as const
describe('pointing at 200 places of each form', () => {
  for (const form of ['line', 'columns', 'bars'] as const) for (const [vw, vh] of VIEWS) it(`${form} at ${vw}: the nearest one, inside of the screen and never over it`, () => {
    const series = Array.from({ length: form === 'bars' ? 1 : 3 }, (_, s) => ({ values: Array.from({ length: 14 }, (_, i) => (i === 5 && s === 1 ? null : Math.round(at(i * 7 + s + 1) * 40))) })), w = vw - 32, h = form === 'bars' ? 14 * 32 + 8 : 180
    const p = planOf(form, 14, series.length, scaleOf(series, 'things', h - 32), w, h, form === 'bars' ? { left: Math.round(w * 0.3), top: 4, bottom: 4, right: 64 } : { left: 30, top: 10, bottom: 24, right: 12 })
    for (let k = 0; k < 200; k++) {
      const x = at(k + 0.3) * w, y = at(k + 9.7) * h, i = nearest(p, x, y), d = (j: number): number => (form === 'bars' ? Math.abs(rowOf(p, j) - y) : Math.abs(xOf(p, j) - x))
      for (let j = 0; j < 14; j++) expect(d(i)).toBeLessThanOrEqual(d(j) + 1e-9)
      const s = Math.max(0, closest(p, series, i, x, y)); if (form === 'line') for (const o of series) if (o.values[i] !== null) expect(Math.abs(yOf(p, series[s].values[i]!) - y)).toBeLessThanOrEqual(Math.abs(yOf(p, o.values[i]!) - y) + 1e-9)
      // The page may be anywhere: what is pointed at is in the screen, because the pointer is.
      const box = { left: 16, top: at(k + 3) * Math.max(0, vh - h) }, m = markOf(p, i, s, series.length, series[s].values[i] ?? 0), on: Box = form === 'line' ? { left: box.left + xOf(p, i) - 6, right: box.left + xOf(p, i) + 6, top: box.top + yOf(p, series[s].values[i] ?? 0) - 6, bottom: box.top + yOf(p, series[s].values[i] ?? 0) + 6 } : { left: box.left + m.left, right: box.left + m.right, top: box.top + m.top, bottom: box.top + m.bottom }
      if (on.top < 0 || on.bottom > vh) continue
      const size = { w: Math.min(220, vw - 16), h: 74 }, view = { left: 0, top: 0, right: vw, bottom: vh }
      for (const finger of [false, true]) {
        const l = placeLabel(on, size, view, finger), b = { left: l.left, top: l.top, right: l.left + size.w, bottom: l.top + size.h }
        expect(b.left).toBeGreaterThanOrEqual(0); expect(b.right).toBeLessThanOrEqual(vw); expect(b.top).toBeGreaterThanOrEqual(0); expect(b.bottom).toBeLessThanOrEqual(vh)
        expect(apart(b, on), JSON.stringify({ b, on, finger })).toBe(true)
      }
    }
  })
})
const plan = (n: number, w = 600, form: Plan['form'] = 'line'): Plan => planOf(form, n, 1, { lo: 0, hi: 10, ticks: [0, 10] }, w, 100)
describe('the drawing', () => {
  it('a gap and other rules break the line; what is alone is a dot', () => { const { lines, alone } = pathOf(plan(8), [1, 2, null, 4, 5, 6, null, 3], (i) => i === 5); expect(lines).toHaveLength(2); expect(alone).toEqual([5, 7]) })
  it('columns begin at nought, over and under it, and what is there is seen', () => {
    const s = [{ values: [-3, 1, 900] }], p = planOf('columns', 3, 1, scaleOf(s, 'hours', 200), 600, 200), zero = yOf(p, 0)
    expect(p.scale.lo).toBeLessThan(0); expect(markOf(p, 0, 0, 1, -3).top).toBe(zero); expect(markOf(p, 1, 0, 1, 1).bottom).toBe(zero); expect(markOf(p, 1, 0, 1, 1).top).toBeLessThanOrEqual(zero - 2); expect(markOf(p, 1, 0, 1, 0).top).toBe(zero)
  })
  it('everything at nought, one point and none do not divide by nothing', () => { expect(scaleOf([{ values: [0, 0] }], 'things', 100)).toEqual({ lo: 0, hi: 1, ticks: [0] }); expect(Number.isFinite(xOf(plan(1), 0))).toBe(true); expect(nearest(plan(0), 5, 5)).toBe(-1); expect(scaleOf([{ values: [2, 3] }], 'things', 150).ticks.every(Number.isInteger)).toBe(true) })
  it('5,000 points draw no more than four for each pixel, and the highest is there', () => {
    const v = Array.from({ length: 5000 }, (_, i) => (i === 3333 ? 10 : at(i) * 5)), p = plan(5000), { lines } = pathOf(p, v, () => false)
    expect(lines[0].split('L').length).toBeLessThan(4 * 700); expect(lines[0]).toContain(`,${p.plot.top}`)
  })
  it('names under the axis: the first and the last, and none over another', () => { for (const n of [2, 5, 13, 60]) { const l = named(n, 300, 50); expect([l[0], l[l.length - 1]]).toEqual([0, n - 1]); for (let i = 1; i < l.length; i++) expect((l[i] - l[i - 1]) * (300 / (n - 1))).toBeGreaterThanOrEqual(29) } })
  it('names at the ends are moved apart, or said above', () => { expect(ends([10, 12, 50], 0, 100)).toEqual([10, 26, 50]); expect(ends([10, 10, 10, 10, 10], 0, 100)).toBeNull() })
})
