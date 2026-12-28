import { afterEach, describe, expect, it } from 'vitest'
import { decodeLaser, forgetMissingLaser, joinLaser, laserKey, laserTiles, layLaser, layWide, missingLaser, rememberMissingLaser, wideTiles, worthLaying } from './gsi-laser'

const W = 768, PX = 7.8
const flat = (h: number): Float32Array => new Float32Array(256 * 256).fill(h)
/** A laser tile as it is served, `h` metres everywhere but where `none` says. */
const tile = (h: number, none = (_x: number, _y: number): boolean => false): Uint8ClampedArray => {
  const out = new Uint8ClampedArray(256 * 256 * 4), v = Math.round(h * 100)
  for (let i = 0; i < 65536; i++) out.set(none(i % 256, i >> 8) ? [128, 0, 0, 0] : [v >> 16, (v >> 8) & 255, v & 255, 255], i * 4)
  return out
}
const at = (g: Float32Array, x: number, y: number): number => g[y * W + x]
/** The steepest step between neighbours, metres. */
const step = (g: Float32Array): number => { let m = 0; for (let k = 0; k < g.length - W; k++) if (k % W < W - 1) m = Math.max(m, Math.abs(g[k] - g[k + 1]), Math.abs(g[k] - g[k + W])); return m }

describe('laser relief of Japan', () => {
  it('asks for eight tiles where nine were asked for, and stands clear of the site', () => {
    for (const [fx, fy] of [[14369.02, 6497.98], [14369.5, 6497.5], [14370.74, 6497.26]]) {
      const l = laserTiles(fx, fy), cx = Math.floor(fx), cy = Math.floor(fy)
      expect(new Set(l.map(laserKey)).size + new Set(wideTiles(cx, cy).map(laserKey)).size).toBe(8)
      for (const [f, a] of [[fx, 'x'], [fy, 'y']] as const) {
        expect(f * 2 - l[0][a]).toBeGreaterThanOrEqual(0.5)
        expect(l[3][a] + 1 - f * 2).toBeGreaterThanOrEqual(0.5)
      }
      // All inside the patch, which its z13 tiles cover whole.
      for (const t of l) { expect(t.x >> 1).toBeGreaterThanOrEqual(cx - 1); expect(t.x >> 1).toBeLessThanOrEqual(cx + 1) }
      expect(wideTiles(cx, cy)[0].x * 2).toBeLessThanOrEqual(cx - 1)
      expect(wideTiles(cx, cy)[3].x * 2 + 1).toBeGreaterThanOrEqual(cx + 1)
    }
  })

  it('reads metres, and nothing where there is no data', () => {
    expect(decodeLaser(0, 13, 128, 255)).toBeCloseTo(34.56)
    expect(decodeLaser(255, 255, 156, 255)).toBeCloseTo(-1)
    expect(decodeLaser(128, 0, 0, 255)).toBeNaN()
    expect(decodeLaser(0, 13, 128, 0)).toBeNaN()
  })

  it('leaves out a tile at the rim of the survey with a corner of ground in it', () => {
    expect(worthLaying(tile(5, (x, y) => x + y > 40))).toBe(false)
    expect(worthLaying(tile(5, (x) => x > 100))).toBe(true)
  })

  it('lays the wide tiles where they belong, on odd and even patches', () => {
    const out = new Float32Array(W * W), t = [flat(1), flat(2), flat(3), flat(4)]
    layWide(out, t, 11, 11) // patch from 10: starts on a z13 tile
    expect([at(out, 10, 10), at(out, 700, 10), at(out, 10, 700), at(out, 700, 700)]).toEqual([1, 2, 3, 4])
    expect(at(out, 500, 10)).toBe(1); expect(at(out, 520, 10)).toBe(2)
    layWide(out, t, 12, 12) // from 11: one tile in
    expect(at(out, 250, 10)).toBe(1); expect(at(out, 262, 10)).toBe(2)
  })

  it('goes over from one survey to the other without a step, and leaves the far ground as it was', () => {
    const fine = new Float32Array(W * W).fill(NaN), wide = new Float32Array(W * W).fill(40)
    // Two of four tiles exist: 4 m under the 10 m model.
    const two = [{ x: 22, y: 22 }, { x: 23, y: 22 }]
    for (const t of two) layLaser(fine, tile(36), t, 11, 11)
    joinLaser(fine, wide, PX, two, 11, 11)
    expect(at(fine, 384, 320)).toBeCloseTo(36, 3)
    expect(at(fine, 20, 20)).toBeCloseTo(40, 3)
    expect(step(fine)).toBeLessThan(0.6)
    expect(fine.some((v) => Number.isNaN(v))).toBe(false)
  })

  it('takes a river down with its banks, and leaves the sea at nought up to the quay', () => {
    const wide = new Float32Array(W * W).fill(38), river = new Float32Array(W * W).fill(NaN), tiles = [{ x: 22, y: 22 }, { x: 23, y: 22 }, { x: 22, y: 23 }, { x: 23, y: 23 }]
    for (const t of tiles) layLaser(river, tile(34.5, (x) => t.x === 22 && x > 100 && x < 122), t, 11, 11)
    joinLaser(river, wide, PX, tiles, 11, 11)
    expect(at(river, 256 + 55, 384)).toBeCloseTo(34.5, 1)
    const sea = new Float32Array(W * W).fill(NaN)
    for (const t of tiles) layLaser(sea, tile(3, () => t.x === 23), t, 11, 11)
    joinLaser(sea, Float32Array.from({ length: W * W }, (_, k) => (k % W >= 384 ? 0 : 3)), PX, tiles, 11, 11)
    expect(at(sea, 383, 384)).toBeCloseTo(3, 3)
    expect(at(sea, 384, 384)).toBe(0)
  })
})

describe('tiles that do not exist', () => {
  afterEach(() => { forgetMissingLaser(); localStorage.clear() })
  it('are remembered between visits, and asked for again after some months', () => {
    expect(missingLaser(0)).toEqual([])
    rememberMissingLaser(['1/2'], 1000)
    forgetMissingLaser()
    expect(missingLaser(2000)).toEqual(['1/2'])
    expect(missingLaser(1000 + 91 * 86_400_000)).toEqual([])
  })
})
