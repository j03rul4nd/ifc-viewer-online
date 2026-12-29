import { describe, expect, it } from 'vitest'
import { mayPlace, nameOf, pageOf, readingOf, seatOf, withReading } from './inside-scan'
import { pairsOf } from './scan'
import type { Reading } from './meta'
import type { Proof, Said } from './types'

/** The truth, written apart: the scan turned against the clock and carried to (X, Y). */
const truth = (deg: number, X: number, Y: number) => { const a = (deg * Math.PI) / 180; return (x: number, y: number): { x: number; y: number } => ({ x: X + x * Math.cos(a) - y * Math.sin(a), y: Y + x * Math.sin(a) + y * Math.cos(a) }) }
const facts = { wide: 20, x0: -3, y1: 9 }
const photo = (at: [number, number, number], to: [number, number, number] | null, kind: 'flat' | 'sphere' | 'loose' = 'flat') => ({ kind, at, look: to && { to, up: [0, 0, 1] as [number, number, number] } })

describe('a photo that a scan has inside goes where its camera was', () => {
  it.each([[0, 0, 0], [30, 12, -4], [-120, 431_000, 4_583_000]])('laid turned %i° at %i, %i', (deg, X, Y) => {
    const where = truth(deg, X, Y), o = { pairs: pairsOf({ turn: (deg * Math.PI) / 180, x: X, y: Y }, facts, 0.7), fit: 0.8 }
    const s = seatOf(photo([4, 2.5, 1.6], [0, 1, 0]), facts, o)!, w = where(4, 2.5)
    expect(s.at.x).toBeCloseTo(w.x, 4); expect(s.at.y).toBeCloseTo(w.y, 4)
    // It looked along the y of the scan: turned against the clock, clockwise it is the other way.
    expect(Math.cos(((s.look! + deg) * Math.PI) / 180)).toBeCloseTo(1, 6); expect(s.margin).toBe(0.1)
    expect(Math.cos(((seatOf(photo([0, 0, 1], [1, 0, 0]), facts, o)!.look! - 90 + deg) * Math.PI) / 180)).toBeCloseTo(1, 6)
  })
  it('laid by hand, nobody knows how far off it is, and it is said to be more', () => {
    const pairs = pairsOf({ turn: 0, x: 0, y: 0 }, facts, 0.7); expect(seatOf(photo([1, 1, 1], null), facts, { pairs })!.margin).toBe(0.3)
    const wrong = [...pairs, { from: { x: 0.5, y: 0 }, to: { x: 7, y: 11 } }]; expect(seatOf(photo([1, 1, 1], null), facts, { pairs: wrong })!.margin).toBeGreaterThan(1.9)
  })
  it('without a place, or in a scan that is only looked at, it has none; looking up, down or all around, no direction', () => {
    const o = { pairs: pairsOf({ turn: 0, x: 0, y: 0 }, facts, 0.7) }
    expect(seatOf({ kind: 'flat', at: null, look: null }, facts, o)).toBeNull(); expect(seatOf(photo([1, 1, 1], null), facts, { pairs: [], loose: true })).toBeNull()
    for (const p of [photo([1, 1, 1], [0, 0, -1]), photo([1, 1, 1], [1, 0, 0], 'sphere'), photo([1, 1, 1], null)]) expect(seatOf(p, facts, o)!.look).toBeNull()
  })
  it('it is of the last floor under its camera, in whatever order they are', () => {
    const at = (z: number) => ({ at: [0, 0, z] as [number, number, number] })
    expect([1.6, 4.5, 2.8, -0.2, -2].map((z) => pageOf(at(z), [3, 0]))).toEqual([2, 1, 1, 2, null]); expect(pageOf({ at: null }, [0])).toBeNull()
  })
})
describe('what the scan knows of a photo and the photo does not say', () => {
  const own: Reading = { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: 1, make: null, model: null, drone: null, pano: null }
  it('its hour, on the clock of whoever brings it', () => { const r = readingOf({ kind: 'flat', field: [60, 45], taken: '2026-03-12T10:20:30.000Z' }); expect(new Date(`${r.at}${r.zone}`).toISOString()).toBe('2026-03-12T10:20:30.000Z'); expect(withReading(own, r)).toMatchObject({ at: r.at, zone: r.zone, fov: { h: 60, v: 45 }, pano: null }) })
  it('a whole turn is a panorama, and what the photo says wins', () => {
    const r = readingOf({ kind: 'sphere', field: [360, 180], taken: '2026-03-12T10:20:30.000Z' }); expect(withReading(own, r)).toMatchObject({ pano: { projection: 'equirectangular', acrossDeg: 360 }, fov: null })
    expect(withReading({ ...own, at: '2026-01-01T08:00:00', zone: null, fov: { h: 70, v: 50 } }, readingOf({ kind: 'flat', field: [60, 45], taken: '2026-03-12T10:20:30.000Z' }))).toMatchObject({ at: '2026-01-01T08:00:00', zone: null, fov: { h: 70, v: 50 } })
  })
  it('its name says the scan, and is one that a file can have', () => { expect(nameOf('Hall.E57', { name: 'Setup 1/cam:2', type: 'image/jpeg' }, 0)).toBe('Hall Setup 1 cam 2.jpg'); expect(nameOf('a.e57', { name: '', type: 'image/png' }, 4)).toBe('a 5.png') })
  it('one that somebody put by hand stays where it is', () => {
    const p = (...said: unknown[]): Pick<Proof, 'said'> => ({ said: said as Said[] }), w = (how?: string) => ({ id: 'a', at: '', by: '', what: 'where', value: { x: 0, y: 0 }, d: '', margin: 1, ...(how ? { how } : {}) })
    expect([undefined, p(), p(w('in-scan')), p(w()), p(w('in-scan'), w()), p({ ...w(), undone: 'x' })].map(mayPlace)).toEqual([true, true, true, false, false, true])
  })
})
