import { unzlibSync } from 'fflate'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deflateFragments } from './frag-deflate'

const raw = Uint8Array.from({ length: 9_000_000 }, (_, i) => (i * 31) % 251)
const same = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && Buffer.compare(a, b) === 0

afterEach(() => vi.unstubAllGlobals())

describe('deflateFragments', () => {
  it('gives zlib that reads back the same', async () => {
    const out = await deflateFragments(raw)
    expect(out[0]).toBe(0x78)
    expect(out.length).toBeLessThan(raw.length / 10)
    expect(same(unzlibSync(out), raw)).toBe(true)
  })

  it('reads only its part of a larger buffer', async () => {
    const part = raw.subarray(1000, 5000)
    expect(same(unzlibSync(await deflateFragments(part)), part)).toBe(true)
  })

  it('works without the browser compressor', async () => {
    vi.stubGlobal('CompressionStream', class { constructor() { throw new TypeError("Unsupported format: 'deflate'") } })
    expect(same(unzlibSync(await deflateFragments(raw.subarray(0, 50_000))), raw.subarray(0, 50_000))).toBe(true)
    vi.stubGlobal('CompressionStream', undefined)
    expect(same(unzlibSync(await deflateFragments(raw.subarray(0, 50_000))), raw.subarray(0, 50_000))).toBe(true)
  })
})
