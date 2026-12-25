import { describe, expect, it } from 'vitest'
import { boxOf, chineseBuilding, chineseHeightM, wingsOf, type ChineseForm } from './chinese-forms'
import { masonryFront } from './masonry-front'
import { laneHouses } from './lane-houses'
import { Soup as BuildingSoup, type Soup } from './building-soup'
import { hallRoof } from './chinese-roof'

const rect = (a: number, b: number) => [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }]
const octagon = (r: number) => Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i / 8) * 6.28319) * r, y: Math.sin((i / 8) * 6.28319) * r }))
const span = (s: Soup) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < s.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], s.pos[i]); hi[i % 3] = Math.max(hi[i % 3], s.pos[i]) }
  return { lo, hi, tris: s.pos.length / 9 }
}
const sound = (s: Soup) => { expect(s.pos.every(Number.isFinite)).toBe(true); expect(s.nor.every(Number.isFinite)).toBe(true); expect(s.col.every((c) => c >= 0 && c <= 1)).toBe(true); expect(s.col.length).toBe(s.pos.length) }

describe('Chinese forms', () => {
  const site = { skirtM: 1, near: true }
  it('keeps the eaves on the mapped outline and ends at the height it said', () => {
    for (const f of [{ kind: 'hall', tile: 'dark', wall: 'ochre', main: true }, { kind: 'gate', tile: 'dark', wall: 'red' }, { kind: 'archway', tile: 'dark', wall: 'grey' }, { kind: 'gallery', tile: 'dark', wall: 'white' }, { kind: 'tower', tile: 'gold', wall: 'red' }] as ChineseForm[]) {
      const ring = f.kind === 'gallery' ? rect(16, 2.6) : f.kind === 'archway' ? rect(5.5, 1) : f.kind === 'tower' ? rect(5, 5) : rect(12, 8)
      const s = chineseBuilding(ring, f, site), b = span(s), h = chineseHeightM(ring, f)
      sound(s)
      expect(b.hi[0]).toBeLessThan(ring[1].x + 1.5); expect(b.hi[0]).toBeGreaterThan(ring[1].x - 0.6)
      expect(Math.abs(b.hi[2] - h)).toBeLessThan(2.6)
      expect(b.tris).toBeLessThan(9000)
    }
  })
  it('turns the corners of a hall up and hangs the slope as a curve', () => {
    const s = chineseBuilding(rect(12, 8), { kind: 'hall', tile: 'dark', wall: 'ochre' }, { ...site, near: false })
    let corner = -Infinity, middle = -Infinity
    for (let i = 0; i < s.pos.length; i += 3) {
      const [x, y, z] = s.pos.slice(i, i + 3)
      if (Math.abs(x) > 11.5 && Math.abs(y) > 7.5) corner = Math.max(corner, z)
      if (Math.abs(x) < 6 && y < -7.6) middle = Math.max(middle, z)
    }
    expect(corner).toBeGreaterThan(middle + 0.4)
  })
  it('builds a pagoda to the height given, odd storeys, less from afar', () => {
    const f: ChineseForm = { kind: 'pagoda', tile: 'dark', wall: 'ochre' }, near = span(chineseBuilding(octagon(7), f, { ...site, statedM: 40 })), far = span(chineseBuilding(octagon(7), f, { ...site, near: false, statedM: 40 }))
    expect(near.hi[2]).toBeCloseTo(40, 0)
    expect(far.tris).toBeLessThan(near.tris * 0.45)
  })
  it('takes an L apart in two wings', () => {
    const l = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 8 }, { x: 8, y: 8 }, { x: 8, y: 20 }, { x: 0, y: 20 }]
    expect(wingsOf(l)).toHaveLength(2)
  })
})

describe('the old streets', () => {
  const tone = [0.7, 0.66, 0.6] as const
  it('gives a bank a cornice that stands out, and none against its neighbour', () => {
    const ring = rect(18, 12), base = { ring, topM: 29, groundFloorM: 5.6, storeyM: 4.1, bayM: 3.9, tone, seed: 3 }
    const s = masonryFront({ ...base, blocked: (p, q) => p.x > 17 && q.x > 17 }, { front: { x: 0, y: -1 } }), b = span(s)
    sound(s)
    expect(b.lo[1]).toBeLessThan(-12.8)
    expect(b.hi[0]).toBeLessThan(18.2)
    expect(b.tris).toBeLessThan(6000)
    for (const seed of [0, 1, 2]) for (const f of [{}, { deco: true }, { turret: true, clock: true }]) sound(masonryFront({ ...base, seed, blocked: () => false }, f))
  })
  it('puts gates on the front of a lane row and walls through its roof', () => {
    const box = boxOf(rect(20, 5)), s = laneHouses({ rect: box, eaveM: 6.9, riseM: 3, wall: tone, roof: tone, seed: 4, blocked: () => false }, { front: { x: 0, y: -1 }, tone: 0 }), b = span(s)
    sound(s)
    expect(b.lo[1]).toBeLessThan(-5.3); expect(b.hi[1]).toBeLessThan(5.35)
    expect(b.hi[2]).toBeGreaterThan(10)
  })
})

describe('a hall roof', () => {
  it('runs its upper slopes to the ends of the ridge', () => {
    const s = new BuildingSoup()
    hallRoof(s, { rect: { c: { x: 0, y: 0 }, u: { x: 1, y: 0 }, a: 12, b: 8 }, eaveM: 5, riseM: 5, sweepM: 0, overM: 1, shape: 'xieshan' }, { tile: [1, 0, 0], ridge: [0, 1, 0], edge: [0, 0, 1], soffit: [0, 0, 1], gable: [0, 0, 1] })
    let end = 0
    for (let i = 0; i < s.pos.length; i += 3) if (s.col[i] === 1 && s.pos[i + 2] > 9.9) end = Math.max(end, Math.abs(s.pos[i]))
    expect(end).toBeGreaterThan(7.5)
  })
})
