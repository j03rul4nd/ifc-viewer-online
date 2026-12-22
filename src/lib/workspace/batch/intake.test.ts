import { describe, expect, it } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { BadZipError, folderItems } from './intake'
import { intake, realCsv, topRule, verdictOf } from '../../../components/workspace/sections/pro/batch-export'

const file = (name: string, data: Uint8Array | string): File => new File([data as BlobPart], name)
const text = async (f: File): Promise<string> => new TextDecoder().decode(await f.arrayBuffer())

describe('folder check intake', () => {
  it('lists files and zip entries with their path, and opens each on its own', async () => {
    const zip = zipSync({ 'a/one.ifc': strToU8('ONE'), 'b/one.ifc': strToU8('TWO'), '__MACOSX/a/._one.ifc': strToU8('x'), 'b/notes.pdf': strToU8('p'), 'c/small.ifczip': zipSync({ 'in.ifc': strToU8('INNER') }) })
    const items = await folderItems([{ file: file('z.zip', zip) }, { file: file('two.ifc', 'THREE'), path: 'sub/two.ifc' }])
    expect(items.map((i) => i.path)).toEqual(['z.zip/a/one.ifc', 'z.zip/b/one.ifc', 'z.zip/b/notes.pdf', 'z.zip/c/small.ifczip', 'sub/two.ifc'])
    const r = intake(items)
    expect(r.skipped).toEqual(['notes.pdf'])
    expect(await Promise.all(r.accepted.map(async (i) => text(await i.open())))).toEqual(['ONE', 'TWO', 'INNER', 'THREE'])
  })
  it('a broken zip says which one', async () => {
    await expect(folderItems([{ file: file('bad.zip', 'nope') }])).rejects.toThrow(BadZipError)
    await expect(folderItems([{ file: file('bad.zip', 'nope') }])).rejects.toThrow('bad.zip')
  })
})

describe('folder check verdict and export', () => {
  const f = { score: 80, ids: { passed: 1, failed: 0, total: 1, failing: [] }, byRule: { a: 1, b: 5, c: 0 } }
  it('needs the score and every IDS specification', () => {
    expect(verdictOf(f, 70)).toBe('pass')
    expect(verdictOf(f, 90)).toBe('fail')
    expect(verdictOf(f, null)).toBe('pass')
    expect(verdictOf({ ...f, ids: { ...f.ids, failed: 1 } }, null)).toBe('fail')
    expect(topRule(f)).toBe('b')
    expect(topRule({ byRule: { a: 0 } })).toBeNull()
  })
  it('the CSV cannot run a formula', () => {
    expect(realCsv([{ path: '=1+1.ifc', sizeMb: 1, status: 'unreadable', worst: '', file: null }], 'x')).toContain("'=1+1.ifc")
  })
})
