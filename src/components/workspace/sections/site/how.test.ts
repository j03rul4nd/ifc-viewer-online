import { expect, it } from 'vitest'
import { howText } from './how'

const t = (k: string, v?: Record<string, string | number>): string => k.replace(/\{\{(\w+)\}\}/g, (_, x: string) => String(v?.[x]))
it('a turn around the zero of the file is a turn, however far it takes the building', () => {
  // 80 m from the zero, 12 degrees: its centre goes 17 m away, and nobody moved it.
  const a = (12 * Math.PI) / 180, pivot: [number, number] = [80, 0], d = { dx: 80 * Math.cos(a) - 80, dy: 80 * Math.sin(a), dz: 0 }
  expect(Math.hypot(d.dx, d.dy)).toBeGreaterThan(16)
  expect(howText(t, 'en', { ...d, turnDeg: 12, pivot })).toBe('turned ↺ 12°')
  expect(howText(t, 'en', { ...d, dx: d.dx + 1, turnDeg: 12, pivot })).toMatch(/^turned ↺ 12° and moved /)
  expect(howText(t, 'en', { dx: 3, dy: 4, dz: -0.2, turnDeg: 0, pivot })).toMatch(/^moved 5.* and lowered 20 cm$/)
})
