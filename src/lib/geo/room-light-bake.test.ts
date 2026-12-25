import { describe, expect, it } from 'vitest'
import { bakeRoomLight, floorLight, markSolids, type RoomLight } from './room-light-bake'

const CELLS: [number, number, number] = [40, 24, 24], CELL = 0.4
/** Two triangles over a parallelogram: corner, one side, the other. */
const quad = (o: number[], u: number[], v: number[]): number[] => {
  const p = (a: number, b: number): number[] => o.map((x, i) => x + u[i] * a + v[i] * b)
  return [...p(0, 0), ...p(1, 0), ...p(1, 1), ...p(0, 0), ...p(1, 1), ...p(0, 1)]
}
// Two rooms, one over the other, 14 × 7 m and 3.6 m high; the lamp hangs in the upper one, on the left.
const W = 14, D = 7, slab = (y: number): number[] => quad([1, y, 1], [W, 0, 0], [0, 0, D])
const wall = (x: number): number[] => quad([x, 1, 1], [0, 7.2, 0], [0, 0, D])
const room = [...slab(1), ...slab(4.6), ...slab(8.2), ...wall(1), ...wall(15), ...quad([1, 1, 1], [W, 0, 0], [0, 7.2, 0]), ...quad([1, 1, 8], [W, 0, 0], [0, 7.2, 0])]
const bake = (extra: number[] = []): RoomLight => bakeRoomLight({ solids: Float32Array.from([...room, ...extra]), lamps: Float32Array.from([4, 7.6, 4.5, 1]), min: [0, 0, 0], cells: CELLS, cellM: CELL })
const at = (x: number, y: number, z: number): number => 4 * (Math.floor(x / CELL) + CELLS[0] * (Math.floor(y / CELL) + CELLS[1] * Math.floor(z / CELL)))
/** Light on a face looking up, 0 to 1. */
const up = (r: RoomLight, x: number, y: number, z: number): number => (r.a[at(x, y, z) + 2] / 255) ** 2

describe('room light', () => {
  it('makes a pool under the lamp and leaves the far end darker, not black', () => {
    const r = bake(), pool = up(r, 4, 5.3, 4.5), far = up(r, 14, 5.3, 7.2)
    expect(pool).toBeGreaterThan(far * 3)
    expect(far).toBeGreaterThan(0)
    expect(floorLight(r)).toBeGreaterThan(0)
  })

  it('lets nothing through a slab, nor through the slab’s own cell', () => {
    const r = bake()
    expect(up(r, 4, 1.8, 4.5)).toBe(0)
    // The cell of the slab, asked for the ceiling of the room below: what it looks at is dark.
    expect(r.a[at(4, 4.6, 4.5) + 3]).toBe(0)
    // Asked for the floor above, it has that room's light.
    expect(up(r, 4, 4.6, 4.5)).toBeGreaterThan(0.1)
    expect(r.b[at(4, 4.6, 4.5) + 3]).toBe(0)
  })

  it('throws a shadow behind what stands before the lamp', () => {
    const screen = quad([8, 4.6, 2.5], [0, 3, 0], [0, 0, 4])
    const open = up(bake(), 9.4, 5.3, 4.5), behind = up(bake(screen), 9.4, 5.3, 4.5)
    expect(behind).toBeLessThan(open * 0.8)
  })

  it('marks a triangle without holes', () => {
    const out = new Uint8Array(10 * 10 * 10)
    markSolids(Float32Array.from(quad([0.2, 2.1, 0.2], [3.6, 0, 0], [0, 0, 3.6])), [0, 0, 0], [10, 10, 10], 0.4, out)
    for (let x = 0; x < 9; x++) for (let z = 0; z < 9; z++) expect(out[x + 10 * (5 + 10 * z)]).toBe(1)
  })
})
