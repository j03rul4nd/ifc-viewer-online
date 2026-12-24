import { describe, it, expect, vi, afterEach } from 'vitest'
import { hasFarCoordinatesInChunks, syncBlobReader, type ChunkReader } from './ifc-chunks'
import { hasFarCoordinates } from './ifc-far-coordinates'

const enc = (s: string) => new TextEncoder().encode(s)
function readerOf(bytes: Uint8Array): ChunkReader & { max: number } {
  return { size: bytes.length, error: null, max: 0, read(o, s) { this.max = Math.max(this.max, s); return bytes.slice(o, o + s) } }
}
const HEAD = 'ISO-10303-21;\nDATA;\n'
const metre = '#1=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);\n'
const milli = '#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);\n'
const near = '#2=IFCCARTESIANPOINT((1.,2.,3.));\n'
const utm = '#3=IFCCARTESIANPOINT((3.53538610521195E+05,3106532.1191465,-19.));\n'

describe('hasFarCoordinatesInChunks', () => {
  const files = {
    near: HEAD + metre + near.repeat(8),
    utm: HEAD + metre + near.repeat(8) + utm,
    'utm with the unit last': HEAD + near + utm + metre,
    'millimetres are not far': HEAD + near + '#4=IFCCARTESIANPOINT((150000.,0.,0.));\n' + milli,
    'no unit': HEAD + utm,
    'no statement end': 'IFCCARTESIANPOINT((9999999.,1.',
    empty: '',
  }
  for (const [name, text] of Object.entries(files)) {
    it(`gives the whole-file answer wherever the pieces are cut: ${name}`, () => {
      const bytes = enc(text)
      const whole = hasFarCoordinates(bytes)
      for (let chunk = 1; chunk <= bytes.length + 1; chunk++) {
        expect(hasFarCoordinatesInChunks(readerOf(bytes), undefined, chunk), `chunk ${chunk}`).toBe(whole)
      }
    })
  }

  it('asks for pieces, never the whole file', () => {
    const reader = readerOf(enc(HEAD + metre + near.repeat(500)))
    hasFarCoordinatesInChunks(reader, undefined, 256)
    expect(reader.max).toBe(256)
  })
})

describe('syncBlobReader', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is null where the browser has no synchronous reader', () => {
    vi.stubGlobal('FileReaderSync', undefined)
    expect(syncBlobReader(new Blob(['x']))).toBeNull()
  })

  it('clamps at the end of the file and remembers the first failure', () => {
    let fail = false
    const slices: Array<[number, number]> = []
    vi.stubGlobal('FileReaderSync', class {
      readAsArrayBuffer(b: { n: number }): ArrayBuffer { if (fail) throw new Error('NotReadableError'); return new ArrayBuffer(b.n) }
    })
    const blob = { size: 10, slice: (a: number, b: number) => { slices.push([a, b]); return { n: b - a } } } as unknown as Blob
    const r = syncBlobReader(blob)!
    expect(r.read(4, 100).length).toBe(6)
    expect(r.read(10, 5).length).toBe(0)
    expect(slices).toEqual([[4, 10]])
    expect(r.error).toBeNull()
    fail = true
    expect(() => r.read(0, 5)).toThrow('NotReadableError')
    expect(String(r.error)).toContain('NotReadableError')
  })
})
