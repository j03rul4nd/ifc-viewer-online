import { describe, expect, it, vi } from 'vitest'
import { gzipSync } from 'node:zlib'
import { findEntry, joinRanges, readDirectory, readTiles, tileId } from './pmtiles-lite'

const varint = (n: number): number[] => { const o = []; while (n > 127) { o.push((n % 128) | 128); n = Math.floor(n / 128) } o.push(n); return o }
/** A directory as the format writes it. */
const dir = (e: Array<{ id: number; run: number; length: number; offset: number }>): Uint8Array => {
  let last = 0
  return new Uint8Array([...varint(e.length), ...e.flatMap((q) => { const d = q.id - last; last = q.id; return varint(d) }), ...e.flatMap((q) => varint(q.run)), ...e.flatMap((q) => varint(q.length)),
    ...e.flatMap((q, i) => varint(i > 0 && q.offset === e[i - 1].offset + e[i - 1].length ? 0 : q.offset + 1))])
}
function archive(): Uint8Array {
  const a = gzipSync('tile a'), b = gzipSync('tile b'), t1 = tileId(3, 5, 2), t2 = tileId(3, 5, 3)
  const [lo, hi] = t1 < t2 ? [a, b] : [b, a]
  const leaf = gzipSync(dir([{ id: Math.min(t1, t2), run: 1, length: lo.length, offset: 0 }, { id: Math.max(t1, t2), run: 1, length: hi.length, offset: lo.length }]))
  const root = gzipSync(dir([{ id: 21, run: 0, length: leaf.length, offset: 0 }]))
  const h = new Uint8Array(127), v = new DataView(h.buffer)
  h.set([...'PMTiles'].map((c) => c.charCodeAt(0))); h[7] = 3; h[97] = 2; h[98] = 2; h[100] = 0; h[101] = 3
  const set = (at: number, n: number): void => v.setBigUint64(at, BigInt(n), true)
  set(8, 127); set(16, root.length); set(40, 20000); set(56, 30000)
  const out = new Uint8Array(30000 + lo.length + hi.length)
  out.set(h); out.set(root, 127); out.set(leaf, 20000); out.set(lo, 30000); out.set(hi, 30000 + lo.length)
  return out
}

describe('the PMTiles reader', () => {
  it('counts tiles as the format does', () => {
    expect([tileId(0, 0, 0), tileId(1, 0, 0), tileId(1, 0, 1), tileId(1, 1, 1), tileId(1, 1, 0), tileId(2, 0, 0)]).toEqual([0, 1, 2, 3, 4, 5])
    expect(tileId(12, 3423, 1763)).toBe(19078479)
  })
  it('reads a directory and finds what covers a tile', () => {
    const d = readDirectory(dir([{ id: 5, run: 3, length: 300, offset: 0 }, { id: 20, run: 1, length: 7, offset: 300 }, { id: 40, run: 0, length: 9, offset: 1000 }]))
    expect(d.map((e) => e.offset)).toEqual([0, 300, 1000])
    expect(findEntry(d, 7)?.id).toBe(5); expect(findEntry(d, 8)).toBeNull(); expect(findEntry(d, 4)).toBeNull(); expect(findEntry(d, 99)?.id).toBe(40)
  })
  it('asks for neighbours together', () => {
    expect(joinRanges([{ offset: 100, length: 50 }, { offset: 0, length: 90 }, { offset: 9000, length: 5 }], 20).map((r) => [r.offset, r.length, r.parts.length])).toEqual([[0, 150, 2], [9000, 5, 1]])
  })
  it('reads tiles through a leaf directory in three requests, leaving out what is not there', async () => {
    const file = archive()
    const f = vi.fn(async (_u: unknown, init?: RequestInit) => { const [a, b] = /(\d+)-(\d+)/.exec((init!.headers as Record<string, string>).Range)!.slice(1).map(Number); return new Response(file.slice(a, b + 1), { status: 206 }) })
    const got = await readTiles('x', [{ z: 3, x: 5, y: 2 }, { z: 3, x: 5, y: 3 }, { z: 3, x: 0, y: 0 }], { fetchImpl: f as unknown as typeof fetch })
    expect(got.map((g) => `${g.tile.y} ${new TextDecoder().decode(g.data)}`).sort()).toEqual(['2 tile a', '3 tile b'])
    expect(f).toHaveBeenCalledTimes(3)
  })
  it('stops when a server would send the whole archive', async () => {
    await expect(readTiles('x', [{ z: 1, x: 0, y: 0 }], { fetchImpl: (async () => new Response('everything', { status: 200 })) as unknown as typeof fetch })).rejects.toThrow(/range refused/)
  })
})
