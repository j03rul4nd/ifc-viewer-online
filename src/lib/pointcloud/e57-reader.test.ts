// The fixtures were encoded by libE57Format, not by us, and expected.json is
// what that library reads back: scripts/e57/make-fixtures.py. See there for why.

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { E57Reader } from './e57-reader'
import { bitsFor, crc32c, E57Column, physicalToLogical, stripPages } from './e57-codec'
import { describeE57, parseXml, type E57Field } from './e57-xml'
import { createReader, detectFormat, sniffMagic } from './pc-format'
import { PointChunker, cellSizeFor } from './pc-chunker'
import type { PointChunk } from './pc-types'
import type { ReadOptions } from './pc-reader'

const DIR = join(__dirname, '__fixtures__', 'e57')

interface Expected {
  count: number
  min: number[]; max: number[]; sum: number[]
  index: number[]
  xyz: number[][]
  fields: Record<string, number[]>
}
const EXPECTED = JSON.parse(readFileSync(join(DIR, 'expected.json'), 'utf8')) as Record<string, Expected>

const bytesOf = (name: string): Uint8Array => new Uint8Array(readFileSync(join(DIR, `${name}.e57`)))
const fileOf = (bytes: Uint8Array, name = 'scan.e57'): File => new File([bytes], name)

interface Row { x: number; y: number; z: number; r: number; g: number; b: number; i: number; c: number }

async function readAll(file: File, opts: Partial<ReadOptions> = {}) {
  const reader = new E57Reader(file)
  const header = await reader.open()
  const rows: Row[] = []
  const count = await reader.read(
    { push: (x, y, z, r, g, b, i, c) => { rows.push({ x, y, z, r, g, b, i, c }) } },
    { maxPoints: 1e9, onProgress: () => {}, shouldStop: () => false, ...opts },
  )
  return { header, rows, count }
}

/** Recompute the checksum of the page holding `offset`, so an edit is not caught as damage. */
function reseal(bytes: Uint8Array, offset: number): void {
  const page = Math.floor(offset / 1024) * 1024
  new DataView(bytes.buffer).setUint32(page + 1020, crc32c(bytes, page, page + 1020), false)
}

/** Physical offset of a scan's first data packet. */
function firstPacket(bytes: Uint8Array): number {
  const xml = new TextDecoder('latin1').decode(bytes)
  const section = Number(/<points[^>]*fileOffset="(\d+)"/.exec(xml)![1])
  return Number(new DataView(bytes.buffer).getBigUint64(section + 16, true))
}

describe('against libE57Format', () => {
  // Metres. Doubles must survive as they are; the rest is each file's own step.
  const TOLERANCE: Record<string, number> = {
    'cartesian-double': 1e-9, 'scaled-integer': 1e-9, 'two-posed-scans': 1e-8, spherical: 1e-9, 'bit-widths': 1e-9,
  }

  it.each(Object.keys(EXPECTED))('%s: same points, same order, same box', async (name) => {
    const want = EXPECTED[name], tolerance = TOLERANCE[name]
    const { rows, count } = await readAll(fileOf(bytesOf(name)))
    expect(count).toBe(want.count)
    expect(rows).toHaveLength(want.count)

    let worst = 0
    want.index.forEach((at, k) => {
      const p = rows[at]
      worst = Math.max(worst, Math.abs(p.x - want.xyz[k][0]), Math.abs(p.y - want.xyz[k][1]), Math.abs(p.z - want.xyz[k][2]))
    })
    expect(worst).toBeLessThanOrEqual(tolerance)

    // Box and sum cover the points the sample skips.
    const axes = ['x', 'y', 'z'] as const
    axes.forEach((axis, k) => {
      let min = Infinity, max = -Infinity, sum = 0
      for (const p of rows) { min = Math.min(min, p[axis]); max = Math.max(max, p[axis]); sum += p[axis] - rows[0][axis] }
      expect(Math.abs(min - want.min[k])).toBeLessThanOrEqual(tolerance)
      expect(Math.abs(max - want.max[k])).toBeLessThanOrEqual(tolerance)
      expect(Math.abs(sum - want.sum[k])).toBeLessThanOrEqual(tolerance * want.count)
    })
  })

  it('reads colour and intensity through the declared limits', async () => {
    const byte = await readAll(fileOf(bytesOf('scaled-integer')))
    const wantByte = EXPECTED['scaled-integer']
    expect(byte.header.attributes).toEqual({ color: true, intensity: true, classification: false, confidence: false })
    wantByte.index.forEach((at, k) => {
      expect([byte.rows[at].r, byte.rows[at].g, byte.rows[at].b])
        .toEqual([wantByte.fields.colorRed[k], wantByte.fields.colorGreen[k], wantByte.fields.colorBlue[k]])
      expect(byte.rows[at].i).toBe(Math.round(wantByte.fields.intensity[k] * 255 / 2047))
    })

    const wide = await readAll(fileOf(bytesOf('two-posed-scans')))
    const wantWide = EXPECTED['two-posed-scans']
    wantWide.index.forEach((at, k) => {
      expect(Math.abs(wide.rows[at].g - wantWide.fields.colorGreen[k] / 257)).toBeLessThanOrEqual(0.51)
      expect(Math.abs(wide.rows[at].i - wantWide.fields.intensity[k] * 255)).toBeLessThanOrEqual(0.51)
    })
  })

  it('finds the classification an extension prefixes', async () => {
    const { header, rows } = await readAll(fileOf(bytesOf('bit-widths')))
    const want = EXPECTED['bit-widths']
    expect(header.attributes.classification).toBe(true)
    want.index.forEach((at, k) => expect(rows[at].c).toBe(want.fields['las:classification'][k]))
  })

  it('has a fixture whose values are cut by a packet boundary', () => {
    const bytes = bytesOf('scaled-integer')
    const view = new DataView(bytes.buffer)
    const p = firstPacket(bytes)
    const streams = view.getUint16(p + 4, true)
    expect(streams).toBe(7)
    const sizeX = view.getUint16(p + 6, true)
    // 19 bits per value and 6600 values: the first packet holds only some, and
    // its last one is not whole.
    expect(sizeX * 8).toBeLessThan(6600 * 19)
    expect((sizeX * 8) % 19).not.toBe(0)
  })
})

describe('header', () => {
  it('declares metres, Z up, the CRS and the creation date', async () => {
    const { header } = await readAll(fileOf(bytesOf('cartesian-double')))
    expect(header.frame).toMatchObject({
      unitScale: 1, unitSource: 'declared', upAxis: 'z', upAxisSource: 'declared', epsgCode: 'EPSG:25831',
    })
    expect(header.declaredCount).toBe(1200)
    expect(header.fileDate).toBe('2024-05-17')
  })

  it('places the origin with every scan of the project, through its pose', async () => {
    const { header } = await readAll(fileOf(bytesOf('two-posed-scans')))
    const want = EXPECTED['two-posed-scans']
    expect(header.declaredCount).toBe(1200)
    const centre = ['x', 'y', 'z'] as const
    centre.forEach((axis, k) => {
      expect(Math.abs(header.frame.origin[axis] - (want.min[k] + want.max[k]) / 2)).toBeLessThan(3)
    })
  })

  it('keeps millimetres at map coordinates once chunked to float32', async () => {
    const reader = new E57Reader(fileOf(bytesOf('two-posed-scans')))
    const { frame, attributes } = await reader.open()
    const chunks: PointChunk[] = []
    const chunker = new PointChunker({
      origin: frame.origin, cellSize: cellSizeFor(frame.min, frame.max, 1200), attributes, onChunk: (c) => chunks.push(c),
    })
    await reader.read(chunker, { maxPoints: 1e9, onProgress: () => {}, shouldStop: () => false })
    chunker.flush()
    const [x, y, z] = EXPECTED['two-posed-scans'].xyz[0]
    let nearest = Infinity
    for (const c of chunks) {
      for (let i = 0; i < c.count; i++) {
        nearest = Math.min(nearest, Math.hypot(
          frame.origin.x + c.origin.x + c.positions[i * 3] - x,
          frame.origin.y + c.origin.y + c.positions[i * 3 + 1] - y,
          frame.origin.z + c.origin.z + c.positions[i * 3 + 2] - z,
        ))
      }
    }
    expect(nearest).toBeLessThan(1e-4)
  })
})

describe('budget, progress and cancel', () => {
  it('thins evenly over every scan when the file is over the budget', async () => {
    const reader = new E57Reader(fileOf(bytesOf('two-posed-scans')))
    const { declaredCount } = await reader.open()
    const budget = declaredCount! / 2
    const xs: number[] = []
    const take = { push: (x: number) => { xs.push(x) } }
    const opts = { onProgress: () => {}, shouldStop: () => false }
    await reader.read(take, { ...opts, maxPoints: 1e9 })
    expect(reader.thinned).toBe(false)
    const whole = xs.splice(0)
    await reader.read(take, { ...opts, maxPoints: budget })
    expect(reader.thinned).toBe(true)
    expect(xs.length).toBeLessThanOrEqual(budget)

    // The kept points are the file's own, in order; find where each one was.
    let from = 0
    const kept = xs.map((x) => { from = whole.indexOf(x, from) + 1; return from - 1 })
    expect(kept.every((k) => k >= 0)).toBe(true)
    // Same share of every quarter of the file, so of both scans.
    for (let q = 0; q < 4; q++) {
      const share = kept.filter((k) => Math.floor(k * 4 / whole.length) === q).length / (whole.length / 4)
      expect(share, `quarter ${q}`).toBeGreaterThan(0.4)
      expect(share, `quarter ${q}`).toBeLessThan(0.6)
    }
  })

  it('fills the budget when every record is a point', async () => {
    const { count } = await readAll(fileOf(bytesOf('scaled-integer')), { maxPoints: 5000 })
    expect(count).toBeGreaterThanOrEqual(4999)
    expect(count).toBeLessThanOrEqual(5000)
  })

  it('reports progress up to 1 and stops when told to', async () => {
    const seen: number[] = []
    await readAll(fileOf(bytesOf('two-posed-scans')), { onProgress: (f) => seen.push(f) })
    expect(seen[seen.length - 1]).toBe(1)
    expect([...seen].sort((a, b) => a - b)).toEqual(seen)
    const cancelled = await readAll(fileOf(bytesOf('two-posed-scans')), { shouldStop: () => true })
    expect(cancelled.count).toBe(0)
  })
})

describe('damaged files', () => {
  const failure = (bytes: Uint8Array): Promise<string> =>
    readAll(fileOf(bytes)).then(() => 'opened', (e: Error) => e.message)

  it('refuses a flipped byte in the points instead of drawing noise', async () => {
    const bytes = bytesOf('scaled-integer')
    bytes[40_000] ^= 0x10
    expect(await failure(bytes)).toBe('e57Checksum')
  })

  it('says a cut-short download is truncated, at any length', async () => {
    const bytes = bytesOf('scaled-integer')
    for (const size of [9, 47, 48, 1024, 30_000, bytes.length - 1]) {
      expect(await failure(bytes.slice(0, size)), `${size} bytes`).toBe('e57Truncated')
    }
  })

  it('refuses another format wearing the extension', async () => {
    expect(await failure(new Uint8Array(4096))).toBe('notE57')
  })

  it('reports records the packets do not deliver', async () => {
    const bytes = bytesOf('bit-widths')
    // Turn the first data packet into an ignored one: legal, and now empty.
    const p = firstPacket(bytes)
    bytes[p] = 2
    reseal(bytes, p)
    expect(await failure(bytes)).toBe('e57Truncated')
  })

  it('refuses an unknown packet type and a stream count that does not fit', async () => {
    const unknown = bytesOf('bit-widths')
    const p = firstPacket(unknown)
    unknown[p] = 9
    reseal(unknown, p)
    expect(await failure(unknown)).toBe('e57Malformed')
    const streams = bytesOf('bit-widths')
    streams[p + 4] = 3
    reseal(streams, p)
    expect(await failure(streams)).toBe('e57Malformed')
  })
})

describe('codec', () => {
  it('computes CRC-32C (the RFC 3720 check value)', () => {
    const bytes = new TextEncoder().encode('123456789')
    expect(crc32c(bytes, 0, bytes.length)).toBe(0xe3069283)
  })

  it('converts paged offsets and refuses one inside a checksum', () => {
    expect(physicalToLogical(48, 1024)).toBe(48)
    expect(physicalToLogical(1024, 1024)).toBe(1020)
    expect(physicalToLogical(2 * 1024 + 7, 1024)).toBe(2047)
    expect(() => physicalToLogical(1021, 1024)).toThrow('e57Malformed')
  })

  it('squeezes the checksums out of consecutive pages', () => {
    const bytes = new Uint8Array(2048)
    bytes.fill(1, 0, 1020); bytes.fill(2, 1024, 2044)
    reseal(bytes, 0); reseal(bytes, 1024)
    expect(stripPages(bytes, 1024)).toBe(2040)
    expect([bytes[1019], bytes[1020], bytes[2039]]).toEqual([1, 2, 2])
  })

  it('needs no bits for a constant and 64 for the full range', () => {
    expect(bitsFor(7n, 7n)).toBe(0)
    expect(bitsFor(0n, 1n)).toBe(1)
    expect(bitsFor(0n, 256n)).toBe(9)
    expect(bitsFor(-(2n ** 63n), 2n ** 63n - 1n)).toBe(64)
  })

  // Every width, fed a few bytes at a time so values straddle the feeds.
  it('decodes every width from 1 to 64 bits, however the bytes arrive', () => {
    for (let bits = 1; bits <= 64; bits++) {
      const max = 2n ** BigInt(bits) - 1n
      const raw = Array.from({ length: 50 }, (_, i) => (0x9e3779b97f4a7c15n * BigInt(i + 1)) & max)
      let packed = 0n
      raw.forEach((v, i) => { packed |= v << BigInt(i * bits) })
      const bytes = new Uint8Array(Math.ceil(50 * bits / 8))
      for (let i = 0; i < bytes.length; i++) bytes[i] = Number((packed >> BigInt(i * 8)) & 0xffn)

      const field: E57Field = { name: 'v', kind: 'integer', min: -5n, max: max - 5n, scale: 1, offset: 0, range: null }
      const column = new E57Column(field, 50)
      for (let i = 0; i < bytes.length; i += 3) column.feed(bytes, i, Math.min(3, bytes.length - i))
      expect(column.available, `${bits} bits`).toBe(50)
      expect(Array.from(column.values.subarray(column.head, column.tail)), `${bits} bits`).toEqual(raw.map((v) => Number(v - 5n)))
    }
  })
})

describe('xml', () => {
  it('reads attributes, entities, CDATA, comments and self-closing tags', () => {
    const root = parseXml('<?xml version="1.0"?><!-- c --><a k="1 &gt; 0"><b/><c>x &amp; <![CDATA[<y>]]></c></a>')
    expect(root.attributes.k).toBe('1 > 0')
    expect(root.children.map((n) => n.name)).toEqual(['b', 'c'])
    expect(root.children[1].text).toBe('x & <y>')
  })

  it('refuses a DOCTYPE and unbalanced tags', () => {
    expect(() => parseXml('<!DOCTYPE a [<!ENTITY x "y">]><a>&x;</a>')).toThrow('e57Xml')
    expect(() => parseXml('<a><b></a>')).toThrow('e57Xml')
    expect(() => parseXml('<a>')).toThrow('e57Xml')
  })

  const scanXml = (extra: string, prototype: string): string => `<e57Root type="Structure"><data3D type="Vector"><vectorChild type="Structure">${extra}
    <points type="CompressedVector" fileOffset="48" recordCount="3"><prototype type="Structure">${prototype}</prototype></points>
  </vectorChild></data3D></e57Root>`

  it('normalises the pose and treats an empty element as zero', () => {
    const doc = describeE57(parseXml(scanXml(`<pose type="Structure"><rotation type="Structure">
      <w type="Float">2</w><x type="Float"/><y type="Float"/><z type="Float"/></rotation></pose>`, '<cartesianX type="Float"/>')))
    expect(doc.scans[0].rotation).toEqual([1, 0, 0, 0])
    expect(doc.scans[0].translation).toEqual([0, 0, 0])
  })

  it('refuses a codec it does not know', () => {
    const xml = scanXml('', '<cartesianX type="Float"/>')
      .replace('</points>', '<codecs type="Vector"><vectorChild type="Structure"><zipCodec type="Structure"/></vectorChild></codecs></points>')
    expect(() => describeE57(parseXml(xml))).toThrow('e57Unsupported')
  })
})

describe('format detection', () => {
  it('knows .e57 by name and by signature, and loads its reader on demand', async () => {
    const magic = new TextEncoder().encode('ASTM-E57')
    expect(detectFormat('Scan.E57')).toEqual({ ok: true, format: 'e57' })
    expect(sniffMagic(magic)).toBe('e57')
    expect(detectFormat('export.txt', magic)).toEqual({ ok: true, format: 'e57' })
    const reader = createReader('e57', fileOf(bytesOf('spherical')))
    expect((await reader.open()).declaredCount).toBe(600)
  })
})
