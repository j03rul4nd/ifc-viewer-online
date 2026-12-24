// Run: npx vitest run --root hp-server/joel-ifc-worker/runner
import { afterAll, describe, it, expect } from 'vitest'
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXTRA_IMPORTER_CLASSES, convertFile, hasFarCoordinates, lengthUnitScale } from './convert.mjs'
import * as reference from './far-scan.reference.mjs'

const dir = mkdtempSync(join(tmpdir(), 'convert-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

function onDisk(text, run) {
  const path = join(dir, 'scan.ifc')
  writeFileSync(path, text, 'latin1')
  const fd = openSync(path, 'r')
  try { return run(fd) } finally { closeSync(fd) }
}
/** Every chunk size near the tokens' own lengths, so each byte is a border at some size. */
const CHUNKS = [...Array.from({ length: 70 }, (_, i) => i + 1), 127, 256, 1000, 4096]
function sameAsReference(text) {
  const bytes = new Uint8Array(Buffer.from(text, 'latin1'))
  const want = { scale: reference.lengthUnitScale(bytes), far: reference.hasFarCoordinates(bytes) }
  onDisk(text, (fd) => {
    for (const chunk of CHUNKS) {
      expect({ chunk, scale: lengthUnitScale(fd, chunk), far: hasFarCoordinates(fd, { chunk }) }).toEqual({ chunk, ...want })
    }
  })
  return want
}

const MM = '#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);\n'
const M = '#1=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);\n'
const FOOT = "#1=IFCCONVERSIONBASEDUNIT(#2,.LENGTHUNIT.,'FOOT',#3);\n"
const near = '#9=IFCCARTESIANPOINT((10.,20.,0.));\n'

describe('far coordinates, read in chunks', () => {
  it.each([
    ['empty file', '', 1, false],
    ['no unit, near', near, 1, false],
    ['far in metres', `${M}${near}#10=IFCCARTESIANPOINT((431000.,4582000.,0.));`, 1, true],
    ['the same numbers in millimetres are near', `${MM}#10=IFCCARTESIANPOINT((431000.,4582000.,0.));`, 1e-3, false],
    ['far in millimetres', `${MM}#10=IFCCARTESIANPOINT((431000000.,0.,0.));`, 1e-3, true],
    ['just under, just at', `${M}#10=IFCCARTESIANPOINT((99999.9,-99999.));#11=IFCCARTESIANPOINT((-100000.,0.));`, 1, true],
    ['just under only', `${M}#10=IFCCARTESIANPOINT((99999.9,-99999.));`, 1, false],
    ['exponents', `${M}#10=IFCCARTESIANPOINT((1.5E+2,-4.31E5,0.));`, 1, true],
    ['negative exponent', `${M}#10=IFCCARTESIANPOINT((431000000.E-7,0.));`, 1, false],
    ['feet', `${FOOT}#10=IFCCARTESIANPOINT((330000.,0.));`, 0.3048, true],
    ['feet, near', `${FOOT}#10=IFCCARTESIANPOINT((320000.,0.));`, 0.3048, false],
    ['unit after the points', `#10=IFCCARTESIANPOINT((431000.,0.));${' '.repeat(400)}\n${MM}`, 1e-3, false],
    ['a unit that is not a length first', `#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.OTHER.);${MM}`, 1e-3, false],
    ['big number outside a point', `${M}#10=IFCREAL(999999999.);${near}`, 1, false],
    ['token at the very end', `${M}#10=IFCCARTESIANPOINT`, 1, false],
    ['file cut inside a number', `${M}#10=IFCCARTESIANPOINT((431000`, 1, true],
    ['half token, then a whole one', `${M}IFCCARTESIANPOIFCCARTESIANPOINT((431000.));`, 1, true],
    ['number longer than 32 characters', `${M}#10=IFCCARTESIANPOINT((0.${'0'.repeat(45)}123456789,1.));`, 1, true],
    ['quote ends the point', `${M}#10=IFCCARTESIANPOINT('431000.');${near}`, 1, false],
  ])('%s', (_name, text, scale, far) => {
    expect(sameAsReference(text)).toEqual({ scale, far })
  })

  it('a point list longer than any chunk', () => {
    const list = (last) => `${M}#10=IFCCARTESIANPOINTLIST3D((${'(1.,2.,3.),'.repeat(900)}(${last},0.,0.)));`
    expect(sameAsReference(list('5.')).far).toBe(false)
    expect(sameAsReference(list('431000.')).far).toBe(true)
  })

  it('a unit line longer than the 256 characters looked at', () => {
    sameAsReference(`#1=IFCSIUNIT(${' '.repeat(300)}*,.LENGTHUNIT.,.MILLI.,.METRE.);#2=IFCCARTESIANPOINT((431000.));`)
    sameAsReference(`#1=IFCSIUNIT(*,.LENGTHUNIT.,${' '.repeat(300)}.MILLI.,.METRE.);#2=IFCCARTESIANPOINT((431000.));`)
  })

  it('random files', () => {
    let seed = 7
    const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n }
    const parts = ['IFCCARTESIANPOINT((', 'IFCCART', '99999.', '100000.', '1.E5', '9.9E4', '-', ',', ');', "'", '.LENGTHUNIT.', MM, FOOT, near, ' '.repeat(40), '12', '.', 'E']
    for (let i = 0; i < 60; i++) sameAsReference(Array.from({ length: 5 + rnd(40) }, () => parts[rnd(parts.length)]).join(''))
  })
})

describe('conversion from disk', () => {
  const model = fileURLToPath(new URL('../../../public/Ifc2x3_Duplex_Architecture.ifc', import.meta.url))

  it('gives the same model as converting from memory', async () => {
    const { IfcImporter, SingleThreadedFragmentsModel } = await import('@thatopen/fragments')
    const count = (frag) => {
      const m = new SingleThreadedFragmentsModel('m', new Uint8Array(frag))
      try {
        const byCategory = Object.fromEntries(Object.entries(m.getItemsOfCategories([/.*/])).map(([k, v]) => [k, v.length]))
        // No public accessor for the geometry tables of the flatbuffer.
        const g = m._virtualModel.properties._model.meshes()
        return {
          byCategory, items: Object.values(byCategory).reduce((x, y) => x + y, 0), withGeometry: m.getItemsWithGeometry().length,
          geometry: { placed: g.samplesLength(), shapes: g.representationsLength(), shells: g.shellsLength(), materials: g.materialsLength() },
        }
      } finally { m.dispose() }
    }
    // The old path: the whole file in memory.
    const importer = new IfcImporter()
    for (const code of Object.values(EXTRA_IMPORTER_CLASSES)) importer.classes.abstract.add(code)
    importer.webIfcSettings = { ...importer.webIfcSettings, COORDINATE_TO_ORIGIN: false }
    importer.wasm = { path: dirname(createRequire(import.meta.url).resolve('web-ifc')) + '/', absolute: true }
    const before = count(await importer.process({ bytes: new Uint8Array(readFileSync(model)) }))

    const out = join(dir, 'model.frag')
    const r = await convertFile(model, out)
    expect(r).toMatchObject({ ok: true, schema: 'IFC2X3', inBytes: readFileSync(model).length })
    const after = count(readFileSync(out))
    expect(after.items).toBeGreaterThan(1000)
    expect(after.withGeometry).toBeGreaterThan(200)
    expect(after.geometry.shapes).toBeGreaterThan(100)
    expect(after).toEqual(before)
  }, 60_000)

  it('refuses a file that is not an IFC', async () => {
    const path = join(dir, 'no.ifc')
    writeFileSync(path, 'hello')
    expect(await convertFile(path, join(dir, 'no.frag'))).toEqual({ ok: false, errorKind: 'not_ifc' })
  })
})
