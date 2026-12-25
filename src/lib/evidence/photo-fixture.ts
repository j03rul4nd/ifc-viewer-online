// Photos written by hand for the tests: every tag is known, no real file is used.

type Value = string | number | number[] | { rational: Array<[number, number]> } | { signed: Array<[number, number]> }
export interface Spec {
  order?: 'II' | 'MM'
  main?: Record<number, Value>; photo?: Record<number, Value>; gps?: Record<number, Value>
  xmp?: string; size?: [number, number]
}

const chars = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0))
const be = (v: number, n: number): number[] => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** (n - 1 - i)) & 255)

/** Numbers go as SHORT, text as ASCII, pairs as RATIONAL (or SRATIONAL). */
export function tiff(s: Spec): number[] {
  const mm = s.order === 'MM', n = (v: number, k: number): number[] => { const x = be(v < 0 ? v + 256 ** k : v, k); return mm ? x : x.reverse() }
  const dirs = [{ ...s.main }, s.photo, s.gps] as Array<Record<number, Value | { ptr: number }> | undefined>
  const size = (d: typeof dirs[number]): number => (d ? 2 + Object.keys(d).length * 12 + 4 : 0)
  if (s.photo) dirs[0]![0x8769] = { ptr: 0 }
  if (s.gps) dirs[0]![0x8825] = { ptr: 0 }
  const at = [8, 8 + size(dirs[0]), 8 + size(dirs[0]) + size(s.photo)]
  if (s.photo) dirs[0]![0x8769] = { ptr: at[1] }
  if (s.gps) dirs[0]![0x8825] = { ptr: at[2] }
  let data = at[2] + size(s.gps)
  const out = [...chars(mm ? 'MM' : 'II'), ...n(42, 2), ...n(8, 4)], tail: number[] = []
  for (const d of dirs) {
    if (!d) continue
    const ids = Object.keys(d).map(Number).sort((a, b) => a - b)
    out.push(...n(ids.length, 2))
    for (const id of ids) {
      const v = d[id]
      const [type, count, bytes] = typeof v === 'string' ? [2, v.length + 1, [...chars(v), 0]]
        : typeof v === 'number' ? [3, 1, n(v, 2)]
          : Array.isArray(v) ? [1, v.length, v]
            : 'ptr' in v ? [4, 1, n(v.ptr, 4)]
              : 'rational' in v ? [5, v.rational.length, v.rational.flatMap(([a, b]) => [...n(a, 4), ...n(b, 4)])]
                : [10, v.signed.length, v.signed.flatMap(([a, b]) => [...n(a, 4), ...n(b, 4)])]
      out.push(...n(id, 2), ...n(type, 2), ...n(count, 4))
      if (bytes.length <= 4) out.push(...bytes, ...Array(4 - bytes.length).fill(0))
      else { out.push(...n(data, 4)); tail.push(...bytes); data += bytes.length }
    }
    out.push(0, 0, 0, 0)
  }
  return [...out, ...tail]
}

const segment = (marker: number, body: number[]): number[] => [0xff, marker, ...be(body.length + 2, 2), ...body]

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
