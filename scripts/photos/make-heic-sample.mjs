// Makes src/lib/photos/fixtures/turned.heic: a small picture of ours, put together
// as an iPhone does it (squares, a small one beside it, its turn in the container,
// Display P3, date and place), so that the tests need nobody's photo.
//   node scripts/photos/make-heic-sample.mjs      needs ffmpeg with libx265
// As it is seen: 120 × 200, red above on the left, green above on the right, blue
// below on the left, yellow below on the right.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const W = 200, H = 120, S = 128 // as it is stored: lying down, two squares
const dir = mkdtempSync(join(tmpdir(), 'heic-'))
const be = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (8 * (n - 1 - i))) & 255), chars = (s) => Array.from(s, (c) => c.charCodeAt(0))
const box = (type, ...body) => { const b = body.flat(); return [...be(b.length + 8, 4), ...chars(type), ...b] }

// Turned a quarter to the right when it is seen: what is above on the left is stored below on the left.
const seen = (x, y) => (y < 100 ? (x < 60 ? [220, 30, 30] : [30, 170, 60]) : x < 60 ? [30, 60, 210] : [235, 210, 40])
const stored = (x, y) => (x < W && y < H ? seen(H - 1 - y, x) : [0, 0, 0])
function encode(w, h, at) {
  const raw = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(at(x, y), (y * w + x) * 3)
  const i = join(dir, 'in.rgb'), o = join(dir, 'out.mp4'); writeFileSync(i, raw)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', i, '-frames:v', '1', '-vf', 'scale=out_color_matrix=bt601:out_range=full,format=yuvj420p', '-c:v', 'libx265', '-tag:v', 'hvc1', '-x265-params', 'info=0:crf=12:keyint=1:range=full:log-level=error', o])
  const b = readFileSync(o), find = (t) => { const p = b.indexOf(t) - 4; return b.subarray(p, p + b.readUInt32BE(p)) }
  return { hvcC: [...find('hvcC')], data: [...find('mdat').subarray(8)] }
}
const squares = [0, 1].map((n) => encode(S, S, (x, y) => stored(Math.min(W - 1, n * S + x), Math.min(H - 1, y)))), small = encode(80, 48, (x, y) => stored(x * 2.5, y * 2.5))
if (String(squares[0].hvcC) !== String(squares[1].hvcC)) throw new Error('the squares do not share their settings')

// Exif: taken on 24 December 2026 at 10:31:05, in 41.4036 N 2.1744 E.
const ascii = (s) => [...chars(s), 0], rat = (n, d) => [...be(n, 4), ...be(d, 4)]
function ifd(at, tags) {
  let more = at + 2 + tags.length * 12 + 4; const head = [], tail = []
  for (const [id, type, count, v] of tags) { if (v.length > 4) { head.push(...be(id, 2), ...be(type, 2), ...be(count, 4), ...be(more, 4)); tail.push(...v); more += v.length } else head.push(...be(id, 2), ...be(type, 2), ...be(count, 4), ...v, ...Array(4 - v.length).fill(0)) }
  return [...be(tags.length, 2), ...head, 0, 0, 0, 0, ...tail]
}
const date = ascii('2026:12:24 10:31:05'), photo = (at) => ifd(at, [[0x9003, 2, 20, date]]), gps = (at) => ifd(at, [[1, 2, 2, ascii('N')], [2, 5, 3, [...rat(41, 1), ...rat(24, 1), ...rat(1296, 100)]], [3, 2, 2, ascii('E')], [4, 5, 3, [...rat(2, 1), ...rat(10, 1), ...rat(2784, 100)]]])
const main = (p, g) => ifd(8, [[0x0112, 3, 1, [0, 6]], [0x8769, 4, 1, be(p, 4)], [0x8825, 4, 1, be(g, 4)]]), pAt = 8 + main(0, 0).length, gAt = pAt + photo(0).length
const exif = [0, 0, 0, 6, ...ascii('Exif'), 0, ...chars('MM'), 0, 42, 0, 0, 0, 8, ...main(pAt, gAt), ...photo(pAt), ...gps(gAt)]

// A profile that only says its name: enough to know which colours they are.
const icc = [...chars('desc'), 0, 0, 0, 0, ...be(11, 4), ...ascii('Display P3')]
const infe = (id, type, hidden = 0) => box('infe', [2, 0, 0, hidden], be(id, 2), [0, 0], chars(type), [0])
const items = [{ id: 1, d: squares[0].data }, { id: 2, d: squares[1].data }, { id: 4, d: small.data }, { id: 5, d: exif }], grid = [0, 0, 0, 1, ...be(W, 2), ...be(H, 2)]
const make = (at) => {
  let p = at
  return [
    ...box('ftyp', chars('heic'), be(0, 4), chars('mif1heic')),
    ...box('meta', be(0, 4),
      box('hdlr', be(0, 8), chars('pict'), be(0, 13)), box('pitm', be(0, 4), be(3, 2)),
      box('iinf', be(0, 4), be(5, 2), infe(1, 'hvc1', 1), infe(2, 'hvc1', 1), infe(3, 'grid'), infe(4, 'hvc1'), infe(5, 'Exif', 1)),
      box('iref', be(0, 4), box('dimg', be(3, 2), be(2, 2), be(1, 2), be(2, 2)), box('thmb', be(4, 2), be(1, 2), be(3, 2)), box('cdsc', be(5, 2), be(1, 2), be(3, 2))),
      box('iprp', box('ipco', squares[0].hvcC, box('ispe', be(0, 4), be(S, 4), be(S, 4)), box('ispe', be(0, 4), be(W, 4), be(H, 4)), box('irot', [3]), box('colr', chars('prof'), icc), small.hvcC, box('ispe', be(0, 4), be(80, 4), be(48, 4))),
        box('ipma', be(0, 4), be(4, 4), be(1, 2), [2, 0x81, 2], be(2, 2), [2, 0x81, 2], be(3, 2), [3, 3, 5, 0x84], be(4, 2), [3, 0x86, 7, 0x84])),
      box('idat', grid),
      box('iloc', [1, 0, 0, 0, 0x44, 0], be(5, 2), be(3, 2), be(1, 2), be(0, 2), be(1, 2), be(0, 4), be(8, 4), ...items.map(({ id, d }) => { const r = [...be(id, 2), ...be(0, 2), ...be(0, 2), ...be(1, 2), ...be(p, 4), ...be(d.length, 4)]; p += d.length; return r }))),
  ]
}
const out = new Uint8Array([...make(make(0).length + 8), ...box('mdat', ...items.map((i) => i.d))]), to = fileURLToPath(new URL('../../src/lib/photos/fixtures/turned.heic', import.meta.url))
writeFileSync(to, out); rmSync(dir, { recursive: true }); console.log(to, out.length)
