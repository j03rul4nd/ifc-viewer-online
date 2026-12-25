import { describe, expect, it } from 'vitest'
import { betterPlace, layPairs, type Pair } from './place'
import { matrixOf, pathLines, svgLines } from './svg-lines'

const root = (s: string): Element => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" ${s}</svg>`, 'image/svg+xml').documentElement
const lines = (s: string, w = 100, h = 50): number[] => [...svgLines(root(s), w, h, 1000)].map((x) => Math.round(x * 1e4) / 1e4 + 0)

describe('the lines of an SVG', () => {
  it('in widths of the sheet, with the height upwards, and where its groups put them', () => {
    expect(lines('viewBox="0 0 200 100"><line x1="0" y1="0" x2="200" y2="100"/>')).toEqual([0, 0, 1, -0.5])
    expect(lines('viewBox="10 0 200 100"><g transform="translate(10 20) scale(2)"><line x1="0" y1="0" x2="50" y2="0"/></g>')).toEqual([0, -0.1, 0.5, -0.1])
    // Fitted as the browser does: whole, and in the middle.
    expect(lines('viewBox="0 0 100 100"><line x1="0" y1="0" x2="100" y2="0"/>')).toEqual([0.25, 0, 0.75, 0])
  })
  it('a rectangle has four, a polygon closes, and what is not drawn is not there', () => {
    expect(lines('viewBox="0 0 100 50"><rect x="1" y="1" width="2" height="2"/>')).toHaveLength(16)
    expect(lines('viewBox="0 0 100 50"><polygon points="0,0 10,0 10,10"/>')).toHaveLength(12); expect(lines('viewBox="0 0 100 50"><polyline points="0,0 10,0 10,10"/>')).toHaveLength(8)
    expect(lines('viewBox="0 0 100 50"><defs><line x2="5"/></defs><g display="none"><line x2="5"/></g><line x2="5" style="display: none"/><text>A</text><rect width="100" height="50"/>')).toEqual([])
  })
  it('a path: stuck numbers, relative ones, arcs with their flags together, and several pieces', () => {
    expect(pathLines('M10 10h5v5H10z')).toEqual([10, 10, 15, 10, 15, 10, 15, 15, 15, 15, 10, 15, 10, 15, 10, 10])
    expect(pathLines('m1-1.5.5.5 1 0')).toEqual([1, -1.5, 1.5, -1, 1.5, -1, 2.5, -1])
    expect(pathLines('M0 0a5 5 0 0110 0A5 5 0 1 0 20 5')).toEqual([0, 0, 10, 0, 10, 0, 20, 5]); expect(pathLines('M0 0C1 1 2 2 3 0M5 5L6 6')).toEqual([0, 0, 3, 0, 5, 5, 6, 6])
  })
  it('turned about a point', () => { const m = matrixOf('rotate(90 10 10)'); expect(m[0] * 20 + m[2] * 10 + m[4]).toBeCloseTo(10); expect(m[1] * 20 + m[3] * 10 + m[5]).toBeCloseTo(20) })
  it('too many are none: the picture stays', () => { expect(svgLines(root('viewBox="0 0 9 9">' + '<line x2="1"/>'.repeat(5)), 9, 9, 4)).toHaveLength(0) })
})

/** A hall with equal columns, two walls along it, and the rooms at one side: like a station. */
describe('a sheet laid one bay to the side', () => {
  const box = (x: number, y: number, w: number, h: number): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`, bays = Array.from({ length: 8 }, (_, i) => 14 + i * 7)
  const drawn = [box(0, 0, 68, 0.6), box(0, 25, 68, 0.6), box(0, 0, 0.6, 25), box(67.4, 0, 0.6, 25), ...bays.flatMap((x) => [8, 13, 17].map((y) => box(x, y, 0.6, 0.6))), ...[[8, 6, 7], [15, 6, 7.5], [26.5, 6, 7], [46.5, 6, 8]].flatMap(([x, d, w]) => [box(x, 0, 0.2, d), box(x + w, 0, 0.2, d), box(x, d, w / 2 - 0.5, 0.2), box(x + w / 2 + 0.5, d, w / 2 - 0.5, 0.2)])].join('')
  const sheet = svgLines(root(`viewBox="-1 -1 70 28">${drawn}`), 1400, 560, 60_000), floor = { lines: Float32Array.from(sheet, (v) => v * 70), origin: [0, 0] as const }
  const pressed = (dx: number, jitter: number[]): Pair[] => [[14, 8], [49, 8], [35, 17]].map(([x, y], i) => ({ from: { x: (x + 1) / 70, y: -(y + 1) / 70 }, to: { x: x + 1 + dx + jitter[i], y: -(y + 1) + jitter[2 - i] } }))
  it('is said, although nearly all the columns fall on another one', () => {
    for (const j of [[0, 0, 0], [0.2, -0.25, 0.1], [-0.3, 0.2, 0.3]]) { const b = betterPlace(pressed(7, j), sheet, floor); expect(b?.moved ?? 0, String(j)).toBeCloseTo(7, 0); const a = layPairs(b!.pairs)!.placement; expect(a.scale).toBeCloseTo(70, 1) }
  })
  it('and nothing is said when it is right', () => { for (const j of [[0, 0, 0], [0.2, -0.25, 0.1]]) expect(betterPlace(pressed(0, j), sheet, floor)).toBeNull() })
})
