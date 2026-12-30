// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { heic, jpeg } from '../../evidence/photo-fixture'
import { chars, tiff } from '../../evidence/write'
import { barePicture, bytesOfUrl, kindOf, urlOf } from './bare-picture'

const u = (l: number[]): Uint8Array => new Uint8Array(l), gps = { 1: 'N', 2: { rational: [[41, 1], [23, 1], [30, 1]] as Array<[number, number]> } }, spec = { main: { 0x110: 'SERIAL-99' }, gps, size: [40, 30] as [number, number] }
const GIF = (more: number[]): Uint8Array => u([...chars('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255, ...more, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0, 0x3b])

describe('a picture without its data', () => {
  it('a JPEG and the drawing with it inside go with their points alone', async () => {
    const b = jpeg(spec), x = (await barePicture(b))!; expect(x.b).toEqual(jpeg({ size: [40, 30] })); expect((await barePicture(x.b))!.b).toBe(x.b)
    const svg = u(chars(`<?xml version="1.0"?><svg xmlns="x"><metadata><rdf>Paula</rdf></metadata><image href="data:image/jpeg;base64,${btoa(String.fromCharCode(...b))}"/></svg>`)), s = new TextDecoder().decode((await barePicture(svg))!.b)
    expect(s).not.toContain('Paula'); expect(s).toContain(btoa(String.fromCharCode(...x.b))); expect(bytesOfUrl(urlOf(b, 'image/jpeg'))).toEqual(b)
  })
  it('a GIF keeps its turns and loses its words', async () => {
    const loop = [0x21, 0xff, 11, ...chars('NETSCAPE2.0'), 3, 1, 0, 0, 0], said = [0x21, 0xfe, 5, ...chars('Paula'), 0]
    expect((await barePicture(GIF([...loop, ...said])))!.b).toEqual(GIF(loop)); expect(await barePicture(GIF(loop).slice(0, 30))).toBeNull()
  })
  it('a scan goes as it is, and one with a place does not go when nobody can draw it again', async () => {
    const scan = u(tiff({ main: { 0x100: 40, 0x101: 30 } })); expect((await barePicture(scan))!.b).toBe(scan)
    for (const b of [u(tiff({ main: { 0x100: 40 }, gps })), heic(spec), u([...chars('8BPS'), 1, 2]), jpeg(spec).slice(0, -2)]) { expect(kindOf(b)).toBeTruthy(); expect(await barePicture(b)).toBeNull() }
  })
  it('what is not a picture is not touched', async () => { for (const t of ['%PDF-1.7 Exif', '<html>', 'PK', '', 'BMW']) { const b = u(chars(t)); expect(kindOf(b)).toBeNull(); expect((await barePicture(b))!.b).toBe(b) } })
})
