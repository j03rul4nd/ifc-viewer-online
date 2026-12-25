import { describe, expect, it } from 'vitest'
import { between } from './scan-between'

const line = (x0: number, y0: number, x1: number, y1: number, off = 0): number[] => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.03); return Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n + off, y0 + ((y1 - y0) * i) / n + off]).flat() }
const room = (off = 0): number[] => [...line(0, 0, 6, 0, off), ...line(6, 0, 6, 4, off), ...line(6, 4, 0, 4, off), ...line(0, 4, 0, 0, off)]

const floor = (x0: number, y0: number, x1: number, y1: number): number[] => { const l: number[] = []; for (let x = x0; x <= x1; x += 0.25) for (let y = y0; y <= y1; y += 0.25) l.push(x, y); return l }, on = (walls: number[], ground = floor(0, 0, 6, 4)): { walls: number[]; ground: number[] } => ({ walls, ground })

describe('two scans of the same place', () => {
  it('a partition that came and a cupboard that went, and the walls are the same though each scan is a few centimetres off', () => {
    const b = between(on([...room(), ...line(1, 1, 2.2, 1)]), on([...room(0.04), ...line(3, 0.5, 3, 3)]))
    expect(b.came.map((t) => [Math.round(t.x), Math.round(t.long * 10) / 10])).toEqual([[3, 2.5]]); expect(b.gone.map((t) => Math.round(t.long * 10) / 10)).toEqual([1.2]); expect(b.unseen).toBe(0)
  })
  it('a room that only one of them scanned did not come: nobody had been there', () => {
    const far = room().map((v, i) => (i % 2 ? v : v + 20)), both = on([...room(), ...far], [...floor(0, 0, 6, 4), ...floor(20, 0, 26, 4)]), b = between(on(room()), both); expect(b.came).toEqual([]); expect(b.unseen).toBeGreaterThan(0); expect(between(both, on(room())).gone).toEqual([])
  })
  it('the same twice says nothing, and what is short is not a thing', () => { expect(between(on(room()), on(room(0.05)))).toEqual({ came: [], gone: [], unseen: 0 }); expect(between(on(room()), on([...room(), ...line(3, 2, 3.3, 2)])).came).toEqual([]) })
})
