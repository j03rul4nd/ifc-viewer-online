import { describe, it, expect } from 'vitest'
import { parsePlyHeader, isSplatExtension, spzSplatCount, isGzip, checkSplatBudget, MAX_SPLATS_LOW_MEMORY } from './splat-format'

const enc = (s: string) => new TextEncoder().encode(s)

const GS_PLY = `ply
format binary_little_endian 1.0
element vertex 1234
property float x
property float y
property float z
property float nx
property float ny
property float nz
property float f_dc_0
property float f_dc_1
property float f_dc_2
property float opacity
property float scale_0
property float scale_1
property float scale_2
property float rot_0
property float rot_1
property float rot_2
property float rot_3
end_header
`

const PC_PLY = `ply
format ascii 1.0
element vertex 3
property float x
property float y
property float z
property uchar red
property uchar green
property uchar blue
end_header
0 0 0 255 0 0
`

const COMPRESSED_PLY = `ply
format binary_little_endian 1.0
element chunk 10
property float min_x
property float max_x
element vertex 2560
property uint packed_position
property uint packed_rotation
property uint packed_scale
property uint packed_color
end_header
`

describe('splat format sniffing', () => {
  it('recognises a 3DGS PLY by its properties', () => {
    expect(parsePlyHeader(enc(GS_PLY))).toMatchObject({ vertexCount: 1234, isSplat: true })
  })
  it('keeps a plain point-cloud PLY a point cloud', () => {
    expect(parsePlyHeader(enc(PC_PLY))).toMatchObject({ vertexCount: 3, isSplat: false })
  })
  it('recognises a compressed (chunked) splat PLY', () => {
    expect(parsePlyHeader(enc(COMPRESSED_PLY))).toMatchObject({ vertexCount: 2560, isSplat: true })
  })
  it('rejects non-PLY and truncated headers', () => {
    expect(parsePlyHeader(enc('solid cube'))).toBeNull()
    expect(parsePlyHeader(enc('ply\nformat ascii 1.0\nelement vertex 3\n'))).toBeNull()
  })
  it('treats .spz/.splat/.ksplat/.sog as splats by name; .ply needs its header', () => {
    for (const n of ['a.spz', 'B.SPLAT', 'c.ksplat', 'd.sog']) expect(isSplatExtension(n)).toBe(true)
    for (const n of ['a.ply', 'a.las', '.spz', 'spz']) expect(isSplatExtension(n)).toBe(false)
  })
  it('reads the SPZ splat count and detects gzip', () => {
    const head = new Uint8Array(12)
    head.set([0x4e, 0x47, 0x53, 0x50])
    new DataView(head.buffer).setUint32(8, 4321, true)
    expect(spzSplatCount(head)).toBe(4321)
    expect(spzSplatCount(new Uint8Array(12))).toBeNull()
    expect(isGzip(new Uint8Array([0x1f, 0x8b, 8]))).toBe(true)
  })
  it('refuses oversized splats only on low-memory devices', () => {
    expect(checkSplatBudget(MAX_SPLATS_LOW_MEMORY + 1, false)).toEqual({ ok: true })
    expect(checkSplatBudget(MAX_SPLATS_LOW_MEMORY + 1, true)).toMatchObject({ ok: false, reason: 'tooManySplats' })
    expect(checkSplatBudget(null, true)).toEqual({ ok: true })
  })
})

describe('splat budget on low-memory devices', () => {
  it('thins a capture just over the cap instead of refusing it', async () => {
    const { splatBudgetPlan, SPLAT_DECIMATE_FACTOR } = await import('./splat-format')
    expect(splatBudgetPlan(1_066_143, true)).toEqual({ mode: 'decimate', count: 1_066_143, max: MAX_SPLATS_LOW_MEMORY })
    expect(splatBudgetPlan(MAX_SPLATS_LOW_MEMORY * SPLAT_DECIMATE_FACTOR + 1, true).mode).toBe('refuse')
    expect(splatBudgetPlan(5_000_000, false)).toEqual({ mode: 'full' })
    expect(splatBudgetPlan(null, true)).toEqual({ mode: 'full' })
  })
  it('keeps an even subset of whole records', async () => {
    const { decimatePacked } = await import('./splat-format')
    const packed = new Uint32Array(10 * 4).map((_, i) => Math.floor(i / 4)) // record i = [i,i,i,i]
    const out = decimatePacked(packed, 10, 5)
    expect(out.length).toBe(20)
    expect(Array.from(out.filter((_, i) => i % 4 === 0))).toEqual([0, 2, 4, 6, 8])
    expect(decimatePacked(packed, 10, 20).length).toBe(40)
  })
})
