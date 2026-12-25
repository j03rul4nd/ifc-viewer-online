import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { planBays, within, type BayLot, type P2 } from './parking-bays'
import type { RawElement } from './parking-access'

const city = JSON.parse(readFileSync(join(process.cwd(), 'src/lib/geo/__fixtures__/city/parking.json'), 'utf8')) as Record<string, RawElement[]>
const box = (l: number, w: number): P2[] => [{ x: 0, y: 0 }, { x: l, y: 0 }, { x: l, y: w }, { x: 0, y: w }, { x: 0, y: 0 }]
const lot = (more: Partial<BayLot>): BayLot => ({ ring: box(60, 16), holes: [], lanes: [], ...more })

/** A real lot with the aisles that touch it, in metres. */
function real(els: RawElement[], id: number): BayLot {
  const el = els.find((e) => e.id === id)!, o = el.geometry![0]!
  const m = (p: { lat: number; lon: number }): P2 => ({ x: (p.lon - o.lon) * 111_320 * Math.cos((o.lat * Math.PI) / 180), y: (p.lat - o.lat) * 111_132 })
  return {
    ring: el.geometry!.map((p) => m(p!)), holes: [], capacity: Number(el.tags!.capacity) || undefined,
    lanes: els.filter((e) => e.tags?.highway === 'service').map((e) => ({ points: e.geometry!.map((p) => m(p!)), halfM: 2.75, serves: true, oneway: e.tags!.oneway === 'yes' })),
  }
}

describe('planBays', () => {
  it('fills a lot of one aisle on both sides, square to it', () => {
    const got = planBays(lot({ lanes: [{ points: [{ x: 0, y: 8 }, { x: 60, y: 8 }], halfM: 3, serves: true, oneway: false }] }))
    // 24 fit on each side; long rows give up both ends to islands.
    expect(got.bays.length).toBeGreaterThanOrEqual(42)
    expect(got.islands).toHaveLength(4)
    for (const b of got.bays) { expect(Math.abs(b.dx)).toBeLessThan(1e-6); expect(b.widthM).toBe(2.5) }
  })
  it('lays its own aisle where none is mapped', () => {
    expect(planBays(lot({})).bays.length).toBeGreaterThan(38)
  })
  it('makes one row of a strip as deep as a car', () => {
    const got = planBays(lot({ ring: box(12.6, 5), orientation: 'perpendicular' }))
    expect(got.bays).toHaveLength(5)
    expect(planBays(lot({ ring: box(22, 2.3), orientation: 'parallel' })).bays).toHaveLength(4)
  })
  it('keeps no more bays than are counted, and says how many it would', () => {
    const got = planBays(lot({ capacity: 30 }))
    expect(got.bays.length).toBeLessThanOrEqual(31)
    expect(got.ratio).toBeGreaterThan(1.2)
  })
  it('never parks on a path through the lot or in a building', () => {
    const hole = box(8, 8).map((p) => ({ x: p.x + 20, y: p.y + 9 }))
    const got = planBays(lot({ holes: [hole], lanes: [
      { points: [{ x: 0, y: 8 }, { x: 60, y: 8 }], halfM: 3, serves: true, oneway: true },
      { points: [{ x: 45, y: -5 }, { x: 45, y: 25 }], halfM: 1.2, serves: false, oneway: false }] }))
    for (const b of got.bays) { expect(within(b, hole)).toBe(false); expect(Math.abs(b.x - 45)).toBeGreaterThan(1.2) }
  })
  it('fits a real car park of 595 places to about that many', () => {
    const plan = planBays(real(city.lot, 35169250))
    expect(plan.ratio).toBeGreaterThan(0.75)
    expect(plan.bays.length).toBeLessThanOrEqual(600)
    const ring = real(city.lot, 35169250).ring
    for (const b of plan.bays) expect(within(b, ring)).toBe(true)
  })
})
