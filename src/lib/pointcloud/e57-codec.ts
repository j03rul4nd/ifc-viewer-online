// ─── e57-codec ────────────────────────────────────────────────────────────────
// The two binary layers of an E57 file, without any I/O:
//
//   pages   — the file is cut into pages (1024 bytes as a rule) whose last four
//             bytes are a CRC-32C of the rest. Offsets come in two flavours,
//             physical (with checksums) and logical (without).
//   columns — inside a data packet each field has its own bytestream. A
//             bytestream is ONE continuous run of bits cut wherever the packet
//             ended, so a value may start in one packet and finish in the next,
//             and two fields rarely hold the same number of records.
//
// The second point is what a naive reader gets wrong: treating each packet as a
// self-contained block reads the first 64 KB correctly and noise after it.

import type { E57Field } from './e57-xml'

export const CHECKSUM_BYTES = 4

// ── CRC-32C ────────────────────────────────────────────────────────────────────

/** Slicing-by-4 tables for the Castagnoli polynomial (reflected 0x82F63B78). */
const CRC_TABLES: Uint32Array[] = (() => {
  const tables = [0, 1, 2, 3].map(() => new Uint32Array(256))
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0x82f63b78 : c >>> 1
    tables[0][n] = c >>> 0
  }
  for (let n = 0; n < 256; n++) {
    for (let t = 1; t < 4; t++) {
      const prev = tables[t - 1][n]
      tables[t][n] = (tables[0][prev & 0xff] ^ (prev >>> 8)) >>> 0
    }
  }
  return tables
})()

export function crc32c(bytes: Uint8Array, start: number, end: number): number {
  const [t0, t1, t2, t3] = CRC_TABLES
  let crc = 0xffffffff
  let i = start
  for (const stop = end - 3; i < stop; i += 4) {
    crc ^= bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24)
    crc = t3[crc & 0xff] ^ t2[(crc >>> 8) & 0xff] ^ t1[(crc >>> 16) & 0xff] ^ t0[crc >>> 24]
  }
  for (; i < end; i++) crc = t0[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/**
 * Check every page of a page-aligned block and squeeze the checksums out, in
 * place. Returns the number of logical bytes now at the start of `bytes`.
 * The checksum is stored big-endian, unlike everything else in the file.
 */
export function stripPages(bytes: Uint8Array, pageSize: number): number {
  const payload = pageSize - CHECKSUM_BYTES
  let out = 0
  for (let page = 0; page + pageSize <= bytes.length; page += pageSize) {
    const at = page + payload
    const stored = ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0
    if (crc32c(bytes, page, at) !== stored) throw new Error('e57Checksum')
    bytes.copyWithin(out, page, at)
    out += payload
  }
  return out
}

export function physicalToLogical(offset: number, pageSize: number): number {
  const page = Math.floor(offset / pageSize)
  const within = offset - page * pageSize
  // An offset that lands inside a checksum points at nothing.
  if (within >= pageSize - CHECKSUM_BYTES) throw new Error('e57Malformed')
  return page * (pageSize - CHECKSUM_BYTES) + within
}

// ── Columns ────────────────────────────────────────────────────────────────────

/** Bits per value: just enough for max − min, as the bitPackCodec defines it. */
export function bitsFor(min: bigint, max: bigint): number {
  const span = max - min
  return span <= 0n ? 0 : span.toString(2).length
}

/** Slack after the stream bytes so a 32-bit read at the last value stays inside. */
const PAD = 16
/**
 * Values one column may run ahead of the slowest. Real writers stay within a
 * packet of each other; a file that stores one whole column before the next is
 * legal on paper and would have to be held entirely in memory.
 */
const MAX_AHEAD = 8_000_000

/** Decodes the bytestream of one field into a queue of numbers. */
export class E57Column {
  /** Decoded values; the unread ones are [head, tail). */
  values: Float64Array
  head = 0
  tail = 0
  /** A field whose minimum equals its maximum takes no bits: it is always ready. */
  readonly constant: number | null

  private readonly bits: number
  private readonly wide: boolean
  private readonly base: number
  private readonly factor: number
  private readonly shift: number
  private decoded = 0
  /** Unconsumed stream bytes, always at the start of `raw`. */
  private raw = new Uint8Array(new ArrayBuffer(65_536 + PAD * 2))
  private rawLength = 0
  /** Bits of raw[0] already consumed. */
  private bitOffset = 0

  constructor(private readonly field: E57Field, private readonly total: number) {
    const float = field.kind === 'float32' ? 32 : field.kind === 'float64' ? 64 : -1
    this.bits = float > 0 ? float : bitsFor(field.min, field.max)
    // (raw + min) × scale + offset. Past 2^53 that sum has to happen in exact
    // integers first, or a full-range int64 loses its low digits.
    const big = 2n ** 53n
    this.wide = this.bits > 53 || field.min < -big || field.max > big
    this.base = Number(field.min)
    this.factor = field.scale
    this.shift = field.offset
    this.constant = float < 0 && this.bits === 0 ? Number(field.min) * field.scale + field.offset : null
    this.values = new Float64Array(this.constant === null ? 16_384 : 0)
  }

  get available(): number { return this.constant === null ? this.tail - this.head : Infinity }

  /** Take the bytes this field got in one packet and decode every whole value. */
  feed(packet: Uint8Array, start: number, length: number): void {
    if (this.constant !== null || length === 0 || this.decoded >= this.total) return
    const need = this.rawLength + length + PAD
    if (need > this.raw.length) {
      const grown = new Uint8Array(new ArrayBuffer(Math.ceil(need / 8) * 8 * 2))
      grown.set(this.raw.subarray(0, this.rawLength))
      this.raw = grown
    }
    this.raw.set(packet.subarray(start, start + length), this.rawLength)
    this.rawLength += length

    // The stream is padded to a whole word at its end; those bits are not values.
    const whole = Math.floor((this.rawLength * 8 - this.bitOffset) / this.bits)
    const count = Math.min(whole, this.total - this.decoded)
    if (count <= 0) return
    this.reserve(count)
    this.decode(count)
    this.tail += count
    this.decoded += count

    const consumed = this.bitOffset + count * this.bits
    const bytes = Math.floor(consumed / 8)
    this.raw.copyWithin(0, bytes, this.rawLength)
    this.rawLength -= bytes
    this.bitOffset = consumed - bytes * 8
  }

  private reserve(count: number): void {
    if (this.head > 0) {
      this.values.copyWithin(0, this.head, this.tail)
      this.tail -= this.head
      this.head = 0
    }
    const need = this.tail + count
    if (need <= this.values.length) return
    if (need > MAX_AHEAD) throw new Error('e57Unsupported')
    const grown = new Float64Array(Math.max(need, this.values.length * 2))
    grown.set(this.values.subarray(0, this.tail))
    this.values = grown
  }

  private decode(count: number): void {
    const { raw, values, bits, base, factor, shift } = this
    const out = this.tail

    // `raw` always starts at a value (or inside one, for packed bits), so the
    // whole-word widths can be read through a typed array instead of bit by bit.
    if (this.field.kind === 'float32') {
      const src = new Float32Array(raw.buffer, 0, count)
      for (let i = 0; i < count; i++) values[out + i] = src[i]
      return
    }
    if (this.field.kind === 'float64') {
      values.set(new Float64Array(raw.buffer, 0, count), out)
      return
    }
    if (this.wide) { this.decodeWide(count); return }
    if (this.bitOffset === 0 && (bits === 8 || bits === 16 || bits === 32)) {
      const src = bits === 8 ? raw : bits === 16 ? new Uint16Array(raw.buffer, 0, count) : new Uint32Array(raw.buffer, 0, count)
      for (let i = 0; i < count; i++) values[out + i] = (src[i] + base) * factor + shift
      return
    }

    let bit = this.bitOffset
    if (bits <= 25) {
      const mask = (1 << bits) - 1
      for (let i = 0; i < count; i++, bit += bits) {
        const b = bit >>> 3
        const word = raw[b] | (raw[b + 1] << 8) | (raw[b + 2] << 16) | (raw[b + 3] << 24)
        values[out + i] = (((word >>> (bit & 7)) & mask) + base) * factor + shift
      }
      return
    }
    for (let i = 0; i < count; i++, bit += bits) {
      values[out + i] = (bitsAt(raw, bit, bits) + base) * factor + shift
    }
  }

  private decodeWide(count: number): void {
    let bit = this.bitOffset
    for (let i = 0; i < count; i++, bit += this.bits) {
      const low = Math.min(32, this.bits)
      const value = BigInt(bitsAt(this.raw, bit, low))
        + (this.bits > 32 ? BigInt(bitsAt(this.raw, bit + 32, this.bits - 32)) << 32n : 0n)
      this.values[this.tail + i] = Number(value + this.field.min) * this.factor + this.shift
    }
  }
}

/** Up to 53 bits, least significant first, starting at an arbitrary bit. */
function bitsAt(raw: Uint8Array, bit: number, bits: number): number {
  let value = 0
  let place = 1
  let left = bits
  let at = bit >>> 3
  let skip = bit & 7
  while (left > 0) {
    const take = Math.min(8 - skip, left)
    value += ((raw[at] >>> skip) & ((1 << take) - 1)) * place
    place *= 1 << take
    left -= take
    skip = 0
    at++
  }
  return value
}
