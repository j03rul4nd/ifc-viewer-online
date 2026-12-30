// Photos written by hand for the tests: every tag is known, no real file is used.

import { be, chars, segment, tiff, type Tags } from './write'

export interface Spec extends Tags { xmp?: string; size?: [number, number] }

export function jpeg(s: Spec): Uint8Array {
  const has = s.main || s.photo || s.gps, [w, h] = s.size ?? [4000, 3000]
  return new Uint8Array([0xff, 0xd8,
    ...(has ? segment(0xe1, [...chars('Exif\0\0'), ...tiff(s)]) : []),
    ...(s.xmp ? segment(0xe1, [...chars('http://ns.adobe.com/xap/1.0/\0'), ...chars(s.xmp)]) : []),
    ...segment(0xc0, [8, ...be(h, 2), ...be(w, 2), 1, 1, 0x11, 0]), 0xff, 0xd9])
}

const box = (type: string, ...body: number[][]): number[] => { const b = body.flat(); return [...be(b.length + 8, 4), ...chars(type), ...b] }

/** `quarterTurns` anticlockwise, as the irot box says it. Two pictures: the second is the main one. */
export function heic(s: Spec & { quarterTurns?: number }): Uint8Array {
  const [w, h] = s.size ?? [4032, 3024], exif = [0, 0, 0, 6, ...chars('Exif\0\0'), ...tiff(s)], xmp = chars(s.xmp ?? '')
  const item = (id: number, type: string, extra = ''): number[] => box('infe', [2, 0, 0, 0], be(id, 2), [0, 0], chars(type), chars('\0' + extra))
  const make = (at: number): number[] => [
    ...box('ftyp', chars('heic'), be(0, 4), chars('mif1heic')),
    ...box('meta', be(0, 4),
      box('pitm', be(0, 4), be(2, 2)),
      box('iinf', be(0, 4), be(4, 2), item(1, 'hvc1'), item(2, 'hvc1'), item(3, 'Exif'), item(4, 'mime', 'application/rdf+xml\0')),
      box('iloc', [0, 0, 0, 0, 0x44, 0], be(3, 2),
        be(1, 2), be(0, 2), be(1, 2), be(0, 4), be(0, 4),
        be(3, 2), be(0, 2), be(1, 2), be(at, 4), be(exif.length, 4),
        be(4, 2), be(0, 2), be(1, 2), be(at + exif.length, 4), be(xmp.length, 4)),
      box('iprp',
        box('ipco', box('ispe', be(0, 4), be(320, 4), be(240, 4)), box('ispe', be(0, 4), be(w, 4), be(h, 4)), box('irot', [s.quarterTurns ?? 0])),
        box('ipma', be(0, 4), be(2, 4), be(1, 2), [1, 0x81], be(2, 2), [2, 0x82, 0x83]))),
  ]
  const at = make(0).length + 8
  return new Uint8Array([...make(at), ...box('mdat', exif, xmp)])
}
