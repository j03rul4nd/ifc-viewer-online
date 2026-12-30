// @vitest-environment node
// What each file is, by what it has inside, and which ZIPs are not opened.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { strToU8 } from 'fflate'
import { gather, MOST_THINGS, thingsOf, type Loose } from './gather'
import { isHeap } from './is-heap'
import { sortOf } from './sort'
import { IDS, makeZip, photo } from './test-heap'

const file = (name: string, data: Uint8Array | string = 'x', type = ''): File => new File([data as BlobPart], name, { type }), loose = (f: File): Loose => ({ file: f, path: f.name })
const inside = async (...l: File[]) => thingsOf(l.map(loose))
const kind = async (name: string, data: Uint8Array | string): Promise<string> => (await sortOf((await inside(file(name, data))).things[0])).kind
beforeAll(async () => { const jsdom = 'jsdom', { JSDOM } = (await import(/* @vite-ignore */ jsdom)) as { JSDOM: new () => { window: { DOMParser: unknown } } }; vi.stubGlobal('DOMParser', new JSDOM().window.DOMParser) })

describe('what a file is', () => {
  it('what is inside is believed, and not the name', async () => {
    expect(await kind('plano.pdf', photo(1))).toBe('photo')
    expect(await kind('foto.jpg', '%PDF-1.7 x')).toBe('pdf')
    expect(await kind('sin nombre', "ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('IFC4'));")).toBe('model')
    // A screw is written the same way.
    expect(await kind('tornillo.stp', "ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN'));")).toBe('document')
    expect(await kind('modelo.ifc', 'this is not one')).not.toBe('model')
    expect(await kind('requisitos.xml', IDS)).toBe('rules')
    expect(await kind('datos.xml', '<?xml version="1.0"?><datos/>')).toBe('document')
  })
  it('a PDF is a PDF, and nobody says that it is a plan', async () => { for (const n of ['Contrato.pdf', 'Planta baja.pdf']) expect(await kind(n, '%PDF-1.7 x')).toBe('pdf') })
})

describe('the ZIPs', () => {
  it('one inside another is opened, and no further: that one is kept closed', async () => {
    const deep = makeZip([{ name: 'c.txt', data: strToU8('c') }]), mid = makeZip([{ name: 'b.txt', data: strToU8('b') }, { name: 'deep.zip', data: deep }]), out = makeZip([{ name: 'a.txt', data: strToU8('a') }, { name: 'mid.zip', data: mid }])
    expect((await inside(file('all.zip', out))).things.map((t) => [t.path, t.closed])).toEqual([['all.zip/a.txt', undefined], ['all.zip/mid.zip/b.txt', undefined], ['all.zip/mid.zip/deep.zip', 'deep']])
  })
  it('too much inside is known by its list, before anything is taken out', async () => {
    const small = strToU8('small'), at = 'huge.zip', far = 5 * 1024 ** 3 - 1024 ** 3 * 1.5
    // It says 3.5 GB in a few bytes; the same bytes counted many times; and more files than we take.
    expect((await inside(file(at, makeZip([{ name: 'x.txt', data: small, says: far }])))).things.map((t) => t.closed)).toEqual(['too-much'])
    const many = Array.from({ length: 40 }, (_, i) => ({ name: `${i}.txt`, data: new Uint8Array(4000).map((_, k) => (k * 7919) % 251), method: 0, ...(i ? { at: 0 } : {}) }))
    expect((await inside(file(at, makeZip(many)))).things.map((t) => t.closed)).toEqual(['too-much'])
    expect((await inside(file(at, makeZip(Array.from({ length: MOST_THINGS + 1 }, (_, i) => ({ name: `${i}`, data: small, method: 0 })))))).things.map((t) => t.closed)).toEqual(['too-many'])
  })
  it('an empty one is said, and does not disappear', async () => { expect((await inside(file('nada.zip', makeZip([])))).things.map((t) => [t.name, t.size, t.closed])).toEqual([['nada.zip', 0, undefined]]) })
  it('a RAR is kept closed, and an Excel is not opened', async () => { expect((await inside(file('a.rar'), file('b.xlsx', makeZip([{ name: '[Content_Types].xml', data: strToU8('<x/>') }])))).things.map((t) => [t.name, t.closed])).toEqual([['a.rar', 'other'], ['b.xlsx', undefined]]) })
})

describe('what is a heap', () => {
  const is = (...n: string[]): boolean => isHeap(n.map((name) => ({ name, type: '' })))
  it('what has its own way in is not one', () => {
    for (const l of [['a.ifc'], ['a.ifc', 'b.IFC'], ['a.jpg'], ['a.jpg', 'b.heic', 'c.png'], ['a.dwg'], ['a.mp4'], ['a.e57'], ['a.ifc', 'x.ifcfed.json'], []]) expect(is(...l), l.join()).toBe(false)
  })
  it('what is mixed, or has no way of its own, is', () => { for (const l of [['a.zip'], ['a.ifc', 'b.jpg'], ['a.pdf'], ['a.pdf', 'b.pdf'], ['a.docx'], ['a.xlsx', 'b.ifc'], ['a.ids'], ['a.bcfzip']]) expect(is(...l), l.join()).toBe(true) })
  it('more than we take in one go: nothing is taken in silence', async () => { const g = await gather({ plain: Array.from({ length: MOST_THINGS + 1 }, (_, i) => file(`${i}.txt`)), entries: [] }); expect(g.more).toBe(true) })
})
