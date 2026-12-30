// @vitest-environment node
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { jpeg } from '../../evidence/photo-fixture'
import { be, chars, segment } from '../../evidence/write'
import { withoutData } from './clean'
import { cellOf } from './table'
import { names, safeName } from './names'
import { Sha256 } from './sha'

describe('names that work in the three systems', () => {
  it('no forbidden character, no reserved name, not too long, and nothing that turns the text around', () => {
    for (const [from, to] of [['a:b?c*"<>|.pdf', 'a-b-c-.pdf'], ['con.txt', 'con_.txt'], ['LPT1', 'LPT1_'], ['aux.tar.gz', 'aux_.tar.gz'], ['  .hidden. ', '.hidden'], ['a/b\\c.ifc', 'a-b-c.ifc'], ['photo\u202Egpj.exe', 'photogpj.exe'], ['tab\there\n.txt', 'tab-here-.txt'], ['..', '-'], ['', '-'], ['e\u0301.pdf', 'é.pdf'], ['\ud800x.pdf', 'x.pdf']] as const) expect(safeName(from)).toBe(to)
    const long = safeName(`${'長'.repeat(200)}.pdf`); expect(long.endsWith('.pdf')).toBe(true); expect(new TextEncoder().encode(long).length).toBeLessThanOrEqual(200); expect(safeName(`${'a'.repeat(300)}.pdf`).length).toBeLessThanOrEqual(84)
    expect(() => encodeURIComponent(safeName('😀'.repeat(100)))).not.toThrow()
  })
  it('two that only differ in capitals are not two for Windows, also with the name that the second one would take', () => {
    const take = names(); expect([take('d', 'A.pdf'), take('d', 'a.PDF'), take('d', 'a (2).pdf'), take('d', 'A.pdf', 'v2'), take('d', 'A.pdf', 'v2'), take('e', 'a.pdf')]).toEqual(['d/A.pdf', 'd/a (2).PDF', 'd/a (2) (2).pdf', 'd/A (v2).pdf', 'd/A (3).pdf', 'e/a.pdf'])
  })
})
describe('its table', () => {
  it('no cell runs, and a comma, a quote or a line do not break it', () => {
    for (const x of ['=1+1', '+1', '-a.pdf', '@x', '\tx', '\rx', '＝1', '＋1']) expect(cellOf(x).replace(/^"/, '')[0]).toBe("'")
    expect(cellOf('a "b", c')).toBe('"a ""b"", c"'); expect(cellOf('a;b')).toBe('"a;b"'); expect(cellOf('a\nb')).toBe('"a\nb"')
  })
})
it('the sum is the one of everybody, in pieces of any size', () => {
  const b = Uint8Array.from({ length: 5000 }, (_, i) => (i * 31) & 255)
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 5000]) for (const step of [1, 63, 64, 1000]) { const s = new Sha256(); for (let i = 0; i < n; i += step) s.add(b.subarray(i, Math.min(n, i + step))); expect(s.hex(), `${n}/${step}`).toBe(createHash('sha256').update(b.subarray(0, n)).digest('hex')) }
})
describe('the data of a camera', () => {
  const clean = async (b: Uint8Array | number[]): Promise<string> => { const x = await withoutData(new Blob([Uint8Array.from(b)])); return x === null ? 'null' : new TextDecoder('latin1').decode(await x.arrayBuffer()) }
  const gps = { 1: 'N', 2: { rational: [[41, 1], [0, 1], [0, 1]] as Array<[number, number]> } }
  it('goes away from a JPEG with its comment, its film after the end and its other picture; its colours stay', async () => {
    const own = [...jpeg({ main: { 0x110: 'SecretPhone' }, gps, xmp: '<x>secret</x>' })], b = [0xff, 0xd8, ...segment(0xe0, chars('JFIF\0')), ...segment(0xe2, chars('ICC_PROFILE\0abc')), ...segment(0xe2, chars('MPF\0secret')), ...segment(0xed, chars('Photoshop secret')), ...segment(0xfe, chars('secret')), ...own.slice(2, -2), ...segment(0xda, [1, 2, 3]), 9, 0xff, 0, 8, 0xff, 0xd0, 7, 0xff, 0xd9, ...chars('ftypmp42 secret')]
    const t = await clean(b); expect(t).not.toMatch(/secret|Exif/i); expect(t).toContain('JFIF'); expect(t).toContain('ICC_PROFILE'); expect(t.endsWith('\x09\xff\x00\x08\xff\xd0\x07\xff\xd9')).toBe(true)
  })
  it('one that was lying on its side is still turned', async () => { const t = await clean(jpeg({ main: { 0x112: 6, 0x110: 'SecretPhone' }, gps })); expect(t).toContain('Exif'); expect(t).not.toContain('Secret'); expect(t.length).toBeLessThan(80) })
  it('goes away from a PNG and a WebP', async () => {
    const piece = (k: string, v: string): number[] => [...be(v.length, 4), ...chars(k), ...chars(v), 0, 0, 0, 0], png = [0x89, ...chars('PNG\r\n\x1a\n'), ...piece('IHDR', 'x'.repeat(13)), ...piece('tEXt', 'secret'), ...piece('eXIf', 'secret'), ...piece('IDAT', 'zz'), ...piece('IEND', '')]
    const p = await clean(png); expect(p).not.toContain('secret'); expect(p).toContain('IDAT'); expect(p).toContain('IEND')
    const le = (n: number): number[] => be(n, 4).reverse(), part = (k: string, v: number[]): number[] => [...chars(k), ...le(v.length), ...v, ...(v.length % 2 ? [0] : [])], body = [...chars('WEBP'), ...part('VP8X', [0x0c, 0, 0, 0, 1, 0, 0, 1, 0, 0]), ...part('VP8 ', [1, 2, 3]), ...part('EXIF', chars('secret')), ...part('XMP ', chars('secret'))]
    const w = await clean([...chars('RIFF'), ...le(body.length), ...body]); expect(w).not.toContain('secret'); expect(w.charCodeAt(20)).toBe(0); expect(w.charCodeAt(4)).toBe(w.length - 8)
  })
  it('one cut short is not said to be clean, and what is no picture is not touched', async () => { expect(await clean([0xff, 0xd8, 0xff, 0xe1, 0x20, 0, 1, 2])).toBe('null'); expect(await clean(chars('%PDF-1.4'))).toBe('%PDF-1.4') })
})
