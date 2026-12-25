import { describe, expect, it } from 'vitest'
import { HEAD_BYTES, keepHead, letGo } from './let-go'

describe('keepHead', () => {
  it('keeps the header and the size and empties the rest', () => {
    const bytes = new Uint8Array(HEAD_BYTES * 3).map((_, i) => i % 251)
    const expected = bytes.slice(0, HEAD_BYTES)
    const { head, fileBytes } = keepHead(bytes.buffer)
    expect(new Uint8Array(head)).toEqual(expected)
    expect(fileBytes).toBe(HEAD_BYTES * 3)
    if ('transfer' in ArrayBuffer.prototype) expect(bytes.buffer.byteLength).toBe(0)
  })

  it('takes a file shorter than the header whole', () => {
    expect(keepHead(new ArrayBuffer(10))).toMatchObject({ fileBytes: 10, head: { byteLength: 10 } })
  })

  it('does not mind a buffer without transfer or already let go', () => {
    const old = Object.defineProperty(new ArrayBuffer(4), 'transfer', { value: undefined })
    letGo(old)
    expect(old.byteLength).toBe(4)
    const twice = new ArrayBuffer(4)
    letGo(twice)
    expect(() => letGo(twice)).not.toThrow()
  })
})
