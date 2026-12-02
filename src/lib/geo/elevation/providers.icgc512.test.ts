import { describe, it, expect } from 'vitest'
import { buildRgbPatch, RGB_TILE_DIM } from './providers'
import { ICGC_MET5_SOURCE } from '../dem-sources'
import type { ElevIO } from './types'

/** A 512 px Mapbox terrain-RGB tile whose top-left 2×2 block of each cell encodes h; the rest is noise. */
function tile512(h: number): { data: Uint8ClampedArray; width: number; height: number } {
  const W = 512
  const data = new Uint8ClampedArray(W * W * 4)
  const v = Math.round((h + 10000) * 10)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4
    const picked = x % 2 === 0 && y % 2 === 0
    const vv = picked ? v : 0
    data[o] = (vv >> 16) & 255; data[o + 1] = (vv >> 8) & 255; data[o + 2] = vv & 255; data[o + 3] = 255
  }
  return { data, width: W, height: W }
}

describe('buildRgbPatch with ICGC 512 px tiles', () => {
  it('picks pixels down to 256 px and decodes the true height', async () => {
    const io: ElevIO = { fetch: () => Promise.reject(new Error('no')), decodeImage: async () => tile512(123.4) }
    const g = await buildRgbPatch(ICGC_MET5_SOURCE, 10, 10, 15, io)
    expect(g.length).toBe((RGB_TILE_DIM * 3) ** 2)
    for (const i of [0, 1, 777, g.length - 1]) expect(g[i]).toBeCloseTo(123.4, 1)
  })
})
