import { describe, expect, it } from 'vitest'
import { CutGrid, inkOf, SLABS, Survey, upright, type UpAxis } from './scan-cut'

type P = [number, number, number]
/** A room of 6 by 4 m at a height, with its floor, its ceiling, a table, and walls all the way up. Points every 4 cm. */
const room = (z0: number, h = 2.7): P[] => {
  const l: P[] = [], s = 0.04
  for (let x = 0; x <= 6; x += s) for (let y = 0; y <= 4; y += s) { l.push([x, y, z0]); l.push([x, y, z0 + h]) }
  for (let z = 0; z <= h; z += s) { for (let x = 0; x <= 6; x += s) l.push([x, 0, z0 + z], [x, 4, z0 + z]); for (let y = 0; y <= 4; y += s) l.push([0, y, z0 + z], [6, y, z0 + z]) }
  for (let x = 2; x <= 3.5; x += s) for (let y = 1; y <= 2; y += s) l.push([x, y, z0 + 0.75])
  // A post in the way that only reaches 1.2 m: there is something, but it is no wall.
  for (let z = 0; z <= 1.2; z += s) l.push([4.5, 2.5, z0 + z])
  return l
}
const survey = (l: P[], k = 1): Survey => { const s = new Survey(k); for (const p of l) s.push(...p); return s }
/** As a phone writes it: `y` up. */
const phone = ([x, y, z]: P): P => [x, z, -y]

describe('a cut of a scan', () => {
  it('knows what is up, also when the file has it another way', () => {
    expect(survey(room(0)).up()).toBe('z'); expect(survey(room(0).map(phone)).up()).toBe('y')
    expect(upright(...phone([1, 2, 3]), 'y', 1)).toEqual([1, 2, 3])
  })
  it('finds the floor, and neither the ceiling nor the table', () => { const f = survey(room(12.34)).floors('z'); expect(f).toHaveLength(1); expect(f[0]).toBeCloseTo(12.34, 1) })
  it('two floors are two pages, from the lowest', () => {
    const f = survey([...room(0), ...room(3.2)]).floors('z'); expect(f).toHaveLength(2); expect(f[0]).toBeCloseTo(0, 1); expect(f[1]).toBeCloseTo(3.2, 1)
  })
  it('a wall is black, what is short is faint, and the table is not there', () => {
    const l = room(0), g = new CutGrid(1, 'z', survey(l).floors('z')[0], survey(l).box('z'), 150); for (const p of l) g.push(...p)
    const ink = inkOf(g), at = (x: number, y: number): number => { let m = 0; const i = Math.floor((x - g.box.x0) / g.cell), j = Math.floor((g.box.y1 - y) / g.cell); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) m = Math.max(m, ink[(j + b) * g.w + i + a] ?? 0); return m }
    expect(at(3, 0)).toBe(255); expect(at(6, 2)).toBe(255); expect(at(2.5, 1.5)).toBe(0); expect(at(4.5, 2.5)).toBeGreaterThan(30); expect(at(4.5, 2.5)).toBeLessThan(160); expect(SLABS).toBe(8)
  })
  it('is as big as it is: far points do not make it bigger, and millimetres are metres', () => {
    const far = [...room(0), [400, 90, 3], [-250, 3, 1]] as P[], b = survey(far).box('z'); expect(b.x1 - b.x0).toBeCloseTo(6.1, 0); expect(b.y1 - b.y0).toBeCloseTo(4.1, 0)
    const mm = survey(room(0).map(([x, y, z]) => [x * 1000, y * 1000, z * 1000] as P), 0.001).box('z'); expect(mm.x1 - mm.x0).toBeCloseTo(6.1, 0)
  })
  it('the plan of a phone is not a mirror', () => {
    // A corner with a mark near x = 5, y = 1.
    const l = [...room(0), ...Array.from({ length: 400 }, (_, i): P => [5, 1, (i % 68) * 0.04])], both = (['z', 'y'] as UpAxis[]).map((up) => { const m = up === 'z' ? l : l.map(phone), s = survey(m), g = new CutGrid(1, up, s.floors(up)[0], s.box(up), 150); for (const p of m) g.push(...p); return { at: g.slabs[Math.floor((g.box.y1 - 1) / g.cell) * g.w + Math.floor((5 - g.box.x0) / g.cell)], w: g.w, h: g.h } })
    expect(both[0].at).toBeGreaterThan(0); expect(both[1]).toEqual(both[0])
  })
  it('something with no floor says so', () => { expect(survey(Array.from({ length: 5000 }, (_, i): P => [Math.sin(i) * 3, Math.cos(i * 1.7) * 3, ((i * 7919) % 5000) / 1000])).floors('z')).toEqual([]) })
})
