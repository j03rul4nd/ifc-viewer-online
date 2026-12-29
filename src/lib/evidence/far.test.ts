import { describe, expect, it } from 'vitest'
import { farIn } from './far'
import type { Frame } from './frame'
import type { Proof } from './types'

// A degree is a hundred kilometres here: easy numbers.
const frame = { margin: 0, northDeg: 0, toPlan: (lat: number, lon: number) => ({ x: lon * 1e5, y: lat * 1e5 }), toWorld: (q: { x: number; y: number }) => ({ lat: q.y / 1e5, lon: q.x / 1e5 }) } as unknown as Frame, box = { x0: 0, y0: 0, x1: 20, y1: 10 }
const shot = (id: string, lat: number | null, said: unknown[] = []): Proof => ({ id, said, read: { place: lat === null ? null : { lat, lon: 0, errorM: 5 } } }) as unknown as Proof

describe('the photos taken somewhere else', () => {
  it('only the ones whose phone says so', () => { expect([...farIn([shot('here', 0.0001), shot('street', 0.0004), shot('off', 1), shot('silent', null)], frame, box)]).toEqual(['off']) })
  it('not the ones that somebody said to be of a storey of this building', () => { expect(farIn([shot('off', 1, [{ id: 's', at: '', by: '', what: 'storey', value: 'Level 1', how: 'by-hand' }])], frame, box).size).toBe(0) })
  it('with no place for the building nobody is far', () => { expect(farIn([shot('off', 1)], null, box).size).toBe(0); expect(farIn([shot('off', 1)], frame, null).size).toBe(0) })
})
