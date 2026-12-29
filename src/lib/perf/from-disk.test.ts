// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { asksForBytes, onDisk, openInPieces, readerFor } from './from-disk'
import type { ChunkReader } from '../ifc-chunks'

const bytes = (n = 300_000): ArrayBuffer => Uint8Array.from({ length: n }, (_, i) => (i * 7 + (i >> 8)) & 255).buffer
const reading = (now: ArrayBuffer) => (): ChunkReader => ({
  size: now.byteLength, error: null, read: (o, s) => new Uint8Array(now.slice(o, o + s)),
})

describe('sending a heavy IFC as the file on the disk', () => {
  it('leaves the copy for a small file, no file, or one of another size', () => {
    const b = bytes()
    expect(onDisk(new Blob([b]), b)).toBeNull()
    expect(onDisk(null, b, 1)).toBeNull()
    expect(onDisk(new Blob([b.slice(1)]), b, 1)).toBeNull()
    expect(onDisk(new Blob([b.slice(0, 100)]), b.slice(0, 100), 1)).toBeNull()
  })

  it('takes the start and the end among its samples', () => {
    const b = bytes(), disk = onDisk(new Blob([b]), b, 1)!
    const last = disk.samples[disk.samples.length - 1]
    expect(disk.samples[0].offset).toBe(0)
    expect(disk.samples[0].bytes.byteLength).toBeGreaterThanOrEqual(8192)
    expect(last.offset + last.bytes.byteLength).toBe(b.byteLength)
  })

  it('reads the same file, and refuses one saved again, unreadable or without a reader', () => {
    const b = bytes(), disk = onDisk(new Blob([b]), b, 1)!
    expect(readerFor(disk, reading(b))).not.toBeNull()
    const again = b.slice(0)
    new Uint8Array(again)[40] ^= 1
    expect(readerFor(disk, reading(again))).toBeNull()
    expect(readerFor(disk, () => ({ size: b.byteLength, error: null, read: () => { throw new Error('NotReadableError') } }))).toBeNull()
    expect(readerFor(disk, () => null)).toBeNull()
  })

  it('hands over every byte and lets go of each piece after it is copied', () => {
    const b = bytes(), given: Uint8Array[] = [], out = new Uint8Array(b.byteLength)
    const source = reading(b)()
    const reader = { ...source, read: (o: number, s: number) => { const p = source.read(o, s); given.push(p); return p } }
    const id = openInPieces({
      OpenModelFromCallback(cb) { for (let o = 0; o < b.byteLength; o += 65536) out.set(cb(o, 65536), o); return 3 },
    }, reader)
    expect(id).toBe(3)
    expect(out).toEqual(new Uint8Array(b))
    expect(given.every((p) => p.byteLength === 0)).toBe(true)
  })

  it('knows the request for the bytes', () => {
    expect(asksForBytes({ type: 'need-bytes', id: 'a' })).toBe(true)
    expect(asksForBytes({ type: 'done', id: 'a' })).toBe(false)
    expect(asksForBytes(null)).toBe(false)
  })
})
