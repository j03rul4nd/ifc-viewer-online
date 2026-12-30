import { describe, it, expect, vi, afterEach } from 'vitest'
import { hasFarCoordinatesInChunks, syncBlobReader, twoPassReader, type ChunkReader } from './ifc-chunks'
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
    'a point list longer than the pieces': `${HEAD}${metre}#5=IFCCARTESIANPOINTLIST3D((${'(1.,2.,3.),'.repeat(12)}(431000.,4582000.,0.)));\n`,
    'cut inside a number': `${HEAD}${metre}#5=IFCCARTESIANPOINT((431000`,
    'only the token': `${HEAD}${metre}#5=IFCCARTESIANPOINT`,
    'half a token, then a whole one': `${HEAD}${metre}IFCCARTESIANPOIFCCARTESIANPOINT((431000.,0.));\n`,
    'a number longer than 32 characters': `${HEAD}${metre}#5=IFCCARTESIANPOINT((0.${'0'.repeat(45)}1234567,431000.));\n`,
    'exponents and signs': `${HEAD}${metre}#5=IFCCARTESIANPOINT((1.5E+2,-4.31E5,0.));\n`,
    'a big number outside a point': `${HEAD}${metre}#5=IFCREAL(999999999.);\n${near}`,
    'a long unit line': `${HEAD}#1=IFCSIUNIT(*,${' '.repeat(300)}.LENGTHUNIT.,.MILLI.,.METRE.);\n#5=IFCCARTESIANPOINT((431000.,0.,0.));\n`,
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

describe('twoPassReader', () => {
  const file = Uint8Array.from({ length: 250 }, (_, i) => i)
  function counted(fail: (offset: number, calls: number) => boolean = () => false) {
    const reads: number[] = []
    const source: ChunkReader = {
      size: file.length, error: null,
      read(o, s) { reads.push(o); if (fail(o, reads.length)) throw new RangeError('no memory'); return file.slice(o, o + s) },
    }
    return { reads, reader: twoPassReader(source, 100) }
  }
  const pass = (r: ChunkReader): number[] => { const out: number[] = []; for (let o = 0; ; o += 100) { const b = r.read(o, 100); if (!b.length) return out; out.push(...b) } }

  it('reads the disk once for the two passes of an opening, and again for the next', () => {
    const { reads, reader } = counted()
    for (let opening = 0; opening < 2; opening++) for (let k = 0; k < 2; k++) expect(pass(reader)).toEqual([...file])
    expect(reads.filter((o) => o < 250)).toEqual([0, 100, 200, 0, 100, 200])
  })

  it('serves the first opening from what the scan read, whole or cut short', () => {
    const { reads, reader } = counted()
    for (let o = 0; o < 130; o += 30) expect([...reader.scan.read(o, 30)]).toEqual([...file.slice(o, o + 30)])
    expect(pass(reader)).toEqual([...file])
    expect(pass(reader)).toEqual([...file])
    expect(reads.filter((o) => o % 100 === 0 && o < 250)).toEqual([0, 100, 200])
  })

  it('answers any other request straight from the file', () => {
    const { reader } = counted()
    expect([...reader.read(5, 3)]).toEqual([5, 6, 7])
    expect([...reader.scan.read(95, 10)]).toEqual([...file.slice(95, 105)])
  })

  it('goes on without keeping pieces when there is no memory for them, and fails when there is none at all', () => {
    const tight = counted((o, calls) => o === 200 && calls === 3)
    expect(pass(tight.reader)).toEqual([...file])
    expect(pass(tight.reader)).toEqual([...file])
    expect(() => counted(() => true).reader.read(0, 100)).toThrow('no memory')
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
