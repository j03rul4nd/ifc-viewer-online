import { describe, expect, it } from 'vitest'
import { LAYOUT, packGeometry, packTransfers, type PackedCell, type PackSource } from './geometry-pack'

/** Loose float32 triangles as the builders write them, metres. */
function soup(tris: number[][], colors: (t: number) => number[]): PackSource {
  const position = new Float32Array(tris.flat())
  const color = new Float32Array(tris.flatMap((_, t) => [...colors(t), ...colors(t), ...colors(t)]))
  const normal = new Float32Array(tris.flatMap(() => [0, 0, 1, 0, 0, 1, 0, 0, 1]))
  return {
    attributes: { position: { array: position, itemSize: 3 }, color: { array: color, itemSize: 3 }, normal: { array: normal, itemSize: 3 } },
    index: null, groups: [],
  }
}

let seed = 7
const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

const at = (c: PackedCell, v: number): number[] => {
  const p = c.attributes.position, k = p.normalized ? c.scale / 32767 : 1
  return [0, 1, 2].map((a) => p.array[v * 4 + a] * k + c.centre[a])
}

/** The last triangle laid over a point of the plan, as its colour's red byte. */
function topmost(tri: (i: number) => { p: number[][]; red: number } | null, n: number, x: number, y: number): number {
  let red = -1
  for (let i = 0; i < n; i++) {
    const t = tri(i)
    if (!t) continue
    const [a, b, c] = t.p
    const s = (p: number[], q: number[]): number => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
    const u = s(a, b), v = s(b, c), w = s(c, a)
    if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) red = t.red
  }
  return red
}

describe('geometry-pack', () => {
  it('keeps every triangle of a mesh that writes depth, in small buffers', () => {
    seed = 7
    const tris: number[][] = []
    for (let i = 0; i < 100_000; i++) {
      const x = rnd() * 1400 - 700, y = rnd() * 1400 - 700, z = rnd() * 60
      tris.push([x, y, z, x + 2, y, z, x, y + 2, z])
    }
    const src = soup(tris, () => [0.25, 0.5, 0.75])
    const cells = packGeometry(src, { metre: 1, cells: true, cellTriangles: 5_000 })!
    expect(cells.length).toBeGreaterThan(20)
    // Left to itself, few: every cell is a draw.
    expect(packGeometry(src, { metre: 1, cells: true })!.length).toBeLessThanOrEqual(16)
    expect(cells.reduce((n, c) => n + c.triangles, 0)).toBe(100_000)
    const before = 100_000 * 3 * 36
    expect(packTransfers(cells).reduce((n, b) => n + b.byteLength, 0)).toBeLessThan(before / 1.9)
    let worst = 0
    for (const c of cells) {
      expect(c.index).toBeInstanceOf(Uint16Array)
      // Its own box is what the camera culls it by: half the diagonal of 400 m.
      expect(c.sphere.radius * c.scale).toBeLessThan(290)
      for (let t = 0; t < c.index.length; t += 300) {
        const [a, b] = [at(c, c.index[t]), at(c, c.index[t + 1])]
        worst = Math.max(worst, Math.abs(b[0] - a[0] - 2), Math.abs(b[2] - a[2]))
      }
    }
    expect(worst).toBeLessThan(0.0035)
  })

  it('shows the same sheet on top at every point when the order decides', () => {
    seed = 11
    const tris: number[][] = []
    // Long and short triangles, one over another, some a kilometre long.
    for (let i = 0; i < 400; i++) {
      const x = rnd() * 900, y = rnd() * 900, l = i % 9 === 0 ? 900 : 40
      tris.push([x, y, 0, x + (rnd() - 0.5) * l, y + rnd() * l, 0, x + rnd() * l, y + (rnd() - 0.5) * l, 0])
    }
    const src = soup(tris, (t) => [((t * 37) % 255) / 255, 0, 0])
    const many: PackSource = { ...src, index: null }
    // Small meshes stay whole; repeat the last triangles far away until it is worth cells.
    const filler: number[][] = []
    for (let i = 0; i < 100_000; i++) { const x = rnd() * 1200, y = 1000 + rnd() * 200; filler.push([x, y, 0, x + 1, y, 0, x, y + 1, 0]) }
    const all = soup([...tris, ...filler], (t) => [((t * 37) % 255) / 255, 0, 0])
    expect(many.groups.length).toBe(0)
    const cells = packGeometry(all, { metre: 1, cells: true, ordered: () => true, cellTriangles: 10_000 })!
    expect(cells.length).toBeGreaterThan(15)
    const cellTri = (c: PackedCell) => (i: number) => {
      const v = [0, 1, 2].map((k) => c.index[i * 3 + k])
      return { p: v.map((q) => at(c, q)), red: c.attributes.color.array[v[0] * 4] }
    }
    let covered = 0
    for (let k = 0; k < 500; k++) {
      const x = rnd() * 900, y = rnd() * 900
      const want = topmost((i) => ({ p: [tris[i].slice(0, 3), tris[i].slice(3, 6), tris[i].slice(6, 9)], red: (i * 37) % 255 }), tris.length, x, y)
      // Every cell that draws at this point must agree with the whole.
      const got = cells.map((c) => {
        const r = (c.sphere.radius + 0.001) * c.scale
        const dx = x - (c.centre[0] + c.sphere.centre[0] * c.scale), dy = y - (c.centre[1] + c.sphere.centre[1] * c.scale)
        return dx * dx + dy * dy > r * r ? -1 : topmost(cellTri(c), c.triangles, x, y)
      }).filter((r) => r >= 0)
      if (want < 0) { expect(got).toEqual([]); continue }
      covered++
      expect(got.length).toBeGreaterThan(0)
      for (const r of got) expect(r).toBe(want)
    }
    expect(covered).toBeGreaterThan(100)
  })

  it('leaves no gap where a triangle was cut: both sides share their corners', () => {
    seed = 3
    const tris: number[][] = []
    for (let i = 0; i < 160; i++) for (let j = 0; j < 160; j++) {
      const z = (x: number, y: number): number => 5 * Math.sin(x / 31) * Math.cos(y / 17)
      const p = (a: number, b: number): number[] => [a * 7.3 + 0.1, b * 7.3 + 0.1, z(a * 7.3, b * 7.3)]
      tris.push([...p(i, j), ...p(i + 1, j), ...p(i, j + 1)], [...p(i + 1, j), ...p(i + 1, j + 1), ...p(i, j + 1)])
    }
    const cells = packGeometry(soup(tris, () => [1, 1, 1]), { metre: 1, cells: true, ordered: () => true, cellTriangles: 1_000 })!
    // In lattice steps, every corner on an inner border line is found in the cell beyond it.
    const keys = cells.map((c) => {
      const s = c.scale / 32767, set = new Set<string>()
      const p = c.attributes.position.array
      for (let v = 0; v < p.length / 4; v++) set.add([0, 1, 2].map((a) => Math.round(p[v * 4 + a] + c.centre[a] / s)).join())
      return set
    })
    let shared = 0, alone = 0
    cells.forEach((c, i) => {
      const s = c.scale / 32767
      const max = c.centre[0] + c.box.max[0] * c.scale
      if (max > 1160) return
      for (const key of keys[i]) {
        if (Math.abs(+key.split(',')[0] * s - max) > s / 2) continue
        if (cells.some((_, j) => j !== i && keys[j].has(key))) shared++; else alone++
      }
    })
    expect(shared).toBeGreaterThan(100)
    expect(alone).toBe(0)
  })

  it('keeps a feature whole in one cell and says where it is', () => {
    seed = 5
    const tris: number[][] = [], ranges = []
    for (let b = 0; b < 3_000; b++) {
      const x = rnd() * 1300, y = rnd() * 1300
      for (let k = 0; k < 8; k++) tris.push([x + k, y, 0, x + k + 1, y, 0, x + k, y, 20])
      ranges.push({ id: `b${b}`, start: b * 24, end: (b + 1) * 24 })
    }
    const cells = packGeometry({ ...soup(tris, () => [0.5, 0.5, 0.5]), ranges }, { metre: 1, cells: true })!
    expect(cells.length).toBeGreaterThan(4)
    const found = cells.flatMap((c) => c.ranges.map((r) => ({ c, r })))
    expect(found.length).toBe(3_000)
    for (const { c, r } of found.slice(0, 200)) {
      expect(r.end - r.start).toBe(24)
      expect(at(c, c.index[r.start])[0]).toBeCloseTo(tris[+r.id.slice(1) * 8][0], 1)
    }
  })

  it('keeps a value that does not fit in float32, and the groups in their order', () => {
    const src = soup(Array.from({ length: 300 }, (_, i) => [i, 0, 0, i + 1, 0, 0, i, 1, 0]), () => [1.4, 0.2, 0.2])
    const packed = packGeometry({ ...src, groups: [{ start: 300, count: 600, materialIndex: 1 }, { start: 0, count: 300, materialIndex: 0 }] }, { metre: 1, cells: true })!
    expect(packed).toHaveLength(1)
    expect(packed[0].attributes.color.array).toBeInstanceOf(Float32Array)
    expect(packed[0].attributes.color.array[0]).toBeCloseTo(1.4)
    expect(packed[0].groups).toEqual([{ start: 0, count: 600, materialIndex: 1 }, { start: 600, count: 300, materialIndex: 0 }])
  })

  it('gives up on a mesh with a number missing', () => {
    const src = soup([[0, 0, 0, 1, 0, 0, 0, NaN, 0]], () => [1, 1, 1])
    expect(packGeometry(src, { metre: 1, cells: true })).toBeNull()
  })
})

describe('the kind of a facade in sixteen bits', () => {
  it('has room for every kind, pattern and seed the walls write', () => {
    const unit = LAYOUT.aFacC.unit![3]
    for (let kind = 0; kind <= 5; kind++) for (let pattern = 0; pattern <= 3; pattern++) for (const seed of [0, 1, 127, 254, 255]) {
      const v = kind + 8 * pattern + (seed + 0.5) / 256
      const back = (Math.round((v / unit) * 65535) / 65535) * unit
      expect([Math.floor(back), Math.floor((back % 1) * 256)]).toEqual([kind + 8 * pattern, seed])
    }
  })
})
