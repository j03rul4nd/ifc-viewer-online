import { describe, expect, it } from 'vitest'
import { frameAt } from './frame'
import { mapFrame, mismatched, readWorld, settle, settledFrame, type WorldPair } from './world'

const TRUE = frameAt(41.4036, 2.1744, 37, { x: 120, y: -40 }, null), pair = (x: number, y: number, dx = 0): WorldPair => ({ from: { x, y }, to: TRUE.toWorld({ x: x + dx, y })! })
describe('putting a project on the map', () => {
  it('two points give the place and the turn, to the millimetre', () => {
    const f = settledFrame([pair(100, -60), pair(140, -20)])!, w = TRUE.toWorld({ x: 170, y: 15 })!, p = f.toPlan(w.lat, w.lon)!
    expect(Math.hypot(p.x - 170, p.y - 15)).toBeLessThan(0.001); expect(f.northDeg).toBeCloseTo(37, 3); expect(f.margin).toBe(2)
  })
  it('says how far off they are: the building is never stretched', () => {
    const ok = settle([pair(0, 0), pair(40, 0, 1)])!, no = settle([pair(0, 0), pair(40, 0, 30)])!
    expect(ok.off[0]).toBeCloseTo(0.5, 2); expect([ok.far.plan, Math.round(ok.far.map)]).toEqual([40, 41]); expect([mismatched(ok), mismatched(no)]).toEqual([false, true])
    expect(settle([pair(0, 0), pair(0.2, 0)])).toBeNull(); expect(settle([pair(0, 0)])).toBeNull()
  })
  it('a badly pressed third point shows in the margin', () => { expect(settledFrame([pair(0, 0), pair(40, 0), pair(40, 30, 12)])!.margin).toBeGreaterThan(4) })
  it('across the line of the dates', () => { const F = frameAt(-17, 179.9999, 0, { x: 0, y: 0 }, null), f = settledFrame([[-20, 0], [30, 10]].map(([x, y]) => ({ from: { x, y }, to: F.toWorld({ x, y })! })))!, w = F.toWorld({ x: 30, y: 0 })!, p = f.toPlan(w.lat, w.lon)!; expect(Math.hypot(p.x - 30, p.y)).toBeLessThan(0.001) })
  it('the map goes and comes back, also from far away', () => { const m = mapFrame(41.4, 2.17); for (const [lat, lon] of [[41.4, 2.17], [-33.9, 151.2], [64.1, -21.9]]) { const p = m.toPlan(lat, lon)!, w = m.toWorld(p)!; expect(w.lat).toBeCloseTo(lat, 8); expect(w.lon).toBeCloseTo(lon, 8) } })
  it('reads a place however it is written', () => {
    const near = (s: string): number[] | null => { const w = readWorld(s); return w && [Number(w.lat.toFixed(4)), Number(w.lon.toFixed(4))] }, sf = [41.4036, 2.1744]
    for (const s of ['41.4036, 2.1744', '41.4036 2.1744', '(41.4036;2.1744)', '41,4036 2,1744', '41,4036; 2,1744', '41°24\'12.96"N 2°10\'27.84"E', 'https://www.google.com/maps/@41.4036,2.1744,17z', 'https://www.openstreetmap.org/#map=18/41.4036/2.1744', 'https://maps.google.com/?q=41.4036,2.1744', 'https://www.google.com/maps/place/X/@41.5,2.2,17z/data=!3m1!4b1!4m6!3d41.4036!4d2.1744']) expect([s, near(s)]).toEqual([s, sf])
    expect(near('33°51\'S 151°12\'E')).toEqual([-33.85, 151.2]); expect(near('40.4° N 3.7° O')).toEqual([40.4, -3.7])
    for (const s of ['', 'Carrer de Mallorca 401', '95, 10', '41.4', '430000, 4580000', 'https://example.com/a/1,2']) expect([s, near(s)]).toEqual([s, null])
  })
})
