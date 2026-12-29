// @vitest-environment node
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { isJunk, nameOf, safePath } from './names'
import { makeZip, oem } from './test-heap'
import { Damaged, entriesOf, headOf, insideOf, openEntry } from './zip'

const blob = (b: Uint8Array): Blob => new Blob([b as BlobPart]), text = strToU8('hello '.repeat(5000))
const read = async (b: Blob, i = 0): Promise<string> => (await openEntry(b, (await entriesOf(b))![i])).text()

describe('a ZIP from outside', () => {
  it('gives its files whole, packed or not, and how one begins', async () => {
    const b = blob(makeZip([{ name: 'a/b.txt', data: text }, { name: 'c.txt', data: text, method: 0 }], 'a note at the end')), l = (await entriesOf(b))!
    expect(l.map((e) => [e.path, e.name, e.size])).toEqual([['a/b.txt', 'b.txt', text.length], ['c.txt', 'c.txt', text.length]])
    expect(await read(b)).toBe(new TextDecoder().decode(text)); expect(await read(b, 1)).toBe(new TextDecoder().decode(text))
    expect(new TextDecoder().decode(await headOf(b, l[0], 5))).toBe('hello'); expect(new TextDecoder().decode(await headOf(b, l[1], 5))).toBe('hello')
  })
  it('the one another program writes, and one with something before it', async () => {
    const z = zipSync({ 'ñandú.txt': text, 'dir/x.txt': strToU8('x') })
    expect((await entriesOf(blob(z)))!.map((e) => e.path)).toEqual(['ñandú.txt', 'dir/x.txt']); expect(await read(blob(z), 1)).toBe('x')
    const later = new Blob([new Uint8Array(500), z as BlobPart]); expect(await read(later, 1)).toBe('x')
  })
  it('what its list says is not believed', async () => {
    for (const o of [{ says: 10 }, { says: text.length + 1 }, { sum: 7 }]) await expect(read(blob(makeZip([{ name: 'a', data: text, ...o }]))), JSON.stringify(o)).rejects.toBeInstanceOf(Damaged)
    // Ten times the same bytes, and nothing where the last one says.
    await expect(read(blob(makeZip([{ name: 'a', data: text }, { name: 'b', data: text, at: 99_999 }])), 1)).rejects.toBeInstanceOf(Damaged)
  })
  it('cut at any point it says that it is damaged, or gives what was whole', async () => {
    const z = makeZip([{ name: 'a.txt', data: text }])
    for (let n = 0; n < z.length; n += 7) expect(await entriesOf(blob(z.slice(0, n))), String(n)).toBeNull()
    const broken = z.slice(); broken.fill(0, 60, 90); await expect(read(blob(broken))).rejects.toBeInstanceOf(Damaged)
  })
  it('stops', async () => {
    const b = blob(makeZip([{ name: 'a', data: text }])), c = new AbortController(); c.abort()
    await expect(openEntry(b, (await entriesOf(b))![0], c.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })
  it('knows the files that are a ZIP under another name', async () => {
    const is = async (...names: string[]) => insideOf((await entriesOf(blob(zipSync(Object.fromEntries(names.map((n) => [n, strToU8('x')]))))))!)
    expect(await is('bcf.version', 'x/markup.bcf')).toBe('issues'); expect(await is('[Content_Types].xml', 'xl/workbook.xml')).toBe('table'); expect(await is('[Content_Types].xml', 'word/document.xml')).toBe('document'); expect(await is('a.pdf', 'b/xl/c.txt')).toBeNull()
  })
})

describe('the names', () => {
  it('in old letters are read, and the good ones are left alone', () => {
    const win = (s: string): Uint8Array => new Uint8Array([...s].map((c) => c.charCodeAt(0)))
    for (const s of ['Señalización planta baja.pdf', 'PLANO Á.pdf', 'Memoria técnica.docx']) { expect(nameOf(oem(s), false), s).toBe(s); expect(nameOf(strToU8(s), false), s).toBe(s); expect(nameOf(strToU8(s), true), s).toBe(s) }
    for (const s of ['Señalización planta baja.pdf', 'Planos á é í ó ú.pdf', 'façade.pdf', 'Größe.pdf']) expect(nameOf(win(s), false), s).toBe(s)
    expect(nameOf(new Uint8Array([0x90, 0x7d, 0x96, 0xca]), false, 'ja')).toBe('図面'); expect(nameOf(new Uint8Array([0xcd, 0xbc, 0xd6, 0xbd]), false, 'zh-CN')).toBe('图纸')
  })
  it('do not climb', () => { expect(safePath('../../a/./b.txt')).toBe('a/b.txt'); expect(safePath('C:\\Users\\x\\..\\y.ifc')).toBe('Users/x/y.ifc'); expect(safePath('/etc/passwd')).toBe('etc/passwd'); expect(safePath('a\u202efdp.exe')).toBe('afdp.exe') })
  it('of the system are known', () => {
    for (const p of ['__MACOSX/a/._x.jpg', 'a/.DS_Store', 'Thumbs.db', 'x/desktop.ini', '~$Libro.xlsx', '.git/config']) expect(isJunk(p), p).toBe(true)
    for (const p of ['a.ifc', 'x/~copia.docx', 'thumbs.db.pdf', 'MACOSX/x.txt']) expect(isJunk(p), p).toBe(false)
  })
})
