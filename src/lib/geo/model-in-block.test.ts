import { describe, expect, it } from 'vitest'
import type { Openable } from './host-building'
import { openBlocks } from './model-in-block'

const rect = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const ll = (r: Array<{ x: number; y: number }>) => r.map((p) => ({ lat: p.y, lon: p.x }))
const block = (ring: Array<{ x: number; y: number }>, holes: Array<Array<{ x: number; y: number }>> = []): Openable =>
  ({ id: 'w1', ring: ll(ring), holes: holes.map(ll), height: { heightM: 20, minHeightM: 0, estimated: true, source: 'default' }, style: {} } as unknown as Openable)
const xy = (r: Array<{ lat: number; lon: number }>) => r.map((p) => ({ x: p.lon, y: p.lat }))
const run = (f: Openable[], plan: Array<Array<{ x: number; y: number }>>, keep: string[] = []) =>
  openBlocks(f, [{ modelId: 'm', plan }], new Set(keep), (b) => ({ ring: xy(b.ring), holes: (b.holes ?? []).map(xy) }), (p) => ({ lat: p.y, lon: p.x }))
const area = (r: Array<{ lat: number; lon: number }>) => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p.lon * q.lat - q.lon * p.lat }, 0)) / 2
const has = (f: Openable, x: number, y: number): boolean => {
  const inside = (r: Array<{ lat: number; lon: number }>) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].lat > y !== r[j].lat > y && x < ((r[j].lon - r[i].lon) * (y - r[i].lat)) / (r[j].lat - r[i].lat) + r[i].lon) on = !on; return on }
  return inside(f.ring) && !(f.holes ?? []).some(inside)
}

describe('a house in a mapped block', () => {
  // Half a block, 100 by 25 m, with its front at y = 0.
  const half = block(rect(0, 0, 100, 25))

  it('cuts its plot out, and leaves the rest standing', () => {
    const out = run([half], [rect(40, 0, 48, 12)])
    expect(out.some((f) => has(f, 44, 6))).toBe(false)
    for (const [x, y] of [[20, 10], [80, 10], [44, 20], [39.5, 6], [48.5, 6], [1, 1], [99, 24]]) expect(out.some((f) => has(f, x, y))).toBe(true)
    expect(out.reduce((a, f) => a + area(f.ring), 0)).toBeCloseTo(2500 - 8 * 12, -1)
    expect(out.every((f) => f.id === 'w1' && f.plots!.length === 1)).toBe(true)
  })

  it('leaves no sliver of the old front before it', () => {
    const out = run([half], [rect(40, 2, 48, 14)])
    expect(out.some((f) => has(f, 44, 1))).toBe(false)
    expect(out.some((f) => has(f, 44, 20))).toBe(true)
  })

  it('makes a hole of it in the middle, and keeps the courts', () => {
    const court = rect(60, 8, 80, 18), out = run([block(rect(0, 0, 100, 25), [court])], [rect(30, 8, 40, 16)])
    expect(out).toHaveLength(1)
    expect(out[0].holes).toHaveLength(2)
    expect(has(out[0], 70, 12)).toBe(false)
  })

  it('does not touch a neighbour, a building asked to stay, or anything for a mast', () => {
    expect(run([half], [rect(40, -11, 48, 1)])).toEqual([half])
    expect(run([half], [rect(40, 0, 48, 12)], ['w1'])).toEqual([half])
    expect(run([half], [rect(40, 5, 42, 7)])).toEqual([half])
  })
})
