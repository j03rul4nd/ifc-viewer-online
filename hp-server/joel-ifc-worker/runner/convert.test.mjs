// Run: npx vitest run --root hp-server/joel-ifc-worker/runner
// That the runner gives the browser's model is checked in scripts/runner-engine.test.ts.
import { afterAll, describe, it, expect } from 'vitest'
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { convertFile, diskReader } from './convert.mjs'
import { CONVERTER_REVISION } from './engine.mjs'

const dir = mkdtempSync(join(tmpdir(), 'convert-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('reading from disk', () => {
  it('gives any piece of the file, short or empty past its end', () => {
    const path = join(dir, 'digits')
    writeFileSync(path, '0123456789')
    const fd = openSync(path, 'r')
    const file = diskReader(fd)
    const text = (offset, size) => Buffer.from(file.read(offset, size)).toString()
    expect(file.size).toBe(10)
    expect([text(0, 4), text(8, 4), text(0, 64), text(10, 4), text(99, 4)]).toEqual(['0123', '89', '0123456789', '', ''])
    closeSync(fd)
    expect(() => file.read(0, 4)).toThrow()
    expect(file.error).toMatchObject({ code: 'EBADF' })
  })
})

describe('conversion', () => {
  it('writes the model and says what it did', async () => {
    const model = fileURLToPath(new URL('../../../public/Ifc2x3_Duplex_Architecture.ifc', import.meta.url))
    const out = join(dir, 'model.frag')
    const r = await convertFile(model, out)
    expect(r).toMatchObject({ ok: true, revision: CONVERTER_REVISION, schema: 'IFC2X3', inBytes: statSync(model).size, outBytes: readFileSync(out).length })
    expect(r.outBytes).toBeGreaterThan(100_000)
  }, 60_000)

  it('refuses a file that is not an IFC', async () => {
    const path = join(dir, 'no.ifc')
    writeFileSync(path, 'hello')
    expect(await convertFile(path, join(dir, 'no.frag'))).toEqual({ ok: false, errorKind: 'not_ifc' })
  })

  it('fails when the engine cannot read the file, and converts the next one', async () => {
    const { convertIfc } = await import('./engine.mjs')
    const gone = { size: 5000, error: new Error('EIO'), read() { throw this.error } }
    await expect(convertIfc(gone, 'gone.ifc')).rejects.toMatchObject({ code: 'read-failed' })
    const hello = fileURLToPath(new URL('../../../public/HelloWorld.ifc', import.meta.url))
    expect(await convertFile(hello, join(dir, 'hello.frag'))).toMatchObject({ ok: true })
  }, 60_000)
})
