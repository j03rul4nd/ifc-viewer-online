import { describe, expect, it } from 'vitest'
import { compassOf } from './facts'
import { frameAt } from './frame'
import { spotsIn } from './photo-spots'
import type { Proof, Said } from './types'

const read = { v: 1, at: '2026-03-02T10:00:00', zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: null, make: null, model: null, drone: null, pano: null } as Proof['read']
const photo = (id: string, r: Partial<Proof['read']>, said: Said[] = []): Proof => ({ v: 1, id, projectId: 'a', kind: 'photo', name: `${id}.jpg`, type: 'image/jpeg', bytes: 1, addedAt: '', by: '', read: { ...read, ...r }, said, kept: { work: true, original: true } })
const put = (x: number, y: number): Said => ({ id: 's', at: '2026-03-03', by: '', what: 'where', value: { x, y }, d: 'd', margin: 0.5 })
const phone = { place: { lat: 41.4, lon: 2.17, errorM: 8 } }

describe('where a photo is in the world', () => {
  it('takes what the phone says as it says it, with its error, also without a model', () => {
    const { spots: [s] } = spotsIn('a', [photo('p', phone)], null)
    expect([s.lat, s.lon, s.where.how, s.where.margin]).toEqual([41.4, 2.17, 'device-place', 8])
  })
  it('believes a person before the phone, and says so', () => {
    const { spots: [s] } = spotsIn('a', [photo('p', phone, [put(0, 100)])], frameAt(41.39, 2.17, 0, { x: 0, y: 0 }, 1))
    expect(s.where.from).toBe('person'); expect(s.where.margin).toBe(1.5)
    expect((s.lat - 41.39) * 111_000).toBeCloseTo(100, -1)
  })
  it('goes back to the phone when the model has no place on the map', () => {
    expect(spotsIn('a', [photo('p', phone, [put(0, 100)])], null).spots[0].where.how).toBe('device-place')
  })
  it('counts the ones that say nothing, and puts them nowhere', () => {
    expect(spotsIn('a', [photo('p', {}), photo('q', {}, [put(1, 1)])], null)).toEqual({ spots: [], nowhere: 2 })
  })
  it('gives the way it looked from the north, whatever way the project is turned', () => {
    const p = photo('p', { ...phone, look: { deg: 90, north: 'true' } })
    for (const turned of [0, 37, -120]) expect(spotsIn('a', [p], frameAt(41.4, 2.17, turned, { x: 0, y: 0 }, 1)).spots[0].look!.value).toBeCloseTo(90, 6)
    expect(spotsIn('a', [p], null).spots[0].look!.value).toBe(90); expect(compassOf(p)!.value).toBe(90)
    // One that sees all around does not look anywhere.
    expect(compassOf(photo('r', { look: { deg: 90, north: 'true' }, pano: {} as never }))).toBeNull()
  })
})
