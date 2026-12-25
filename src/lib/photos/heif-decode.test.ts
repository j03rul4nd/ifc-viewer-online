// @vitest-environment node
// The reader itself, on a picture of ours (scripts/photos/make-heic-sample.mjs),
// and on real photos of phones when they are in this computer: they are of other
// people and do not come in the repository.

import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readPhoto } from '../evidence/meta'
import { decodeHeif, looksHeif, type Heif, type Pixels } from './heif-decode'

const need = createRequire(import.meta.url), at = need.resolve('libheif-js/libheif-wasm/libheif.js')
const reader = (): Heif => (need(at) as (o: object) => Heif)({ wasmBinary: readFileSync(join(at, '../libheif.wasm')) })
const ours = new Uint8Array(readFileSync(new URL('./fixtures/turned.heic', import.meta.url)))
const dot = (p: Pixels, x: number, y: number): number[] => { const i = (Math.floor(y * p.height) * p.width + Math.floor(x * p.width)) * 4; return [...p.data.slice(i, i + 3)] }
const near = (a: number[], b: number[], off: number): void => a.forEach((v, i) => expect(Math.abs(v - b[i]), `${a} / ${b}`).toBeLessThanOrEqual(off))

describe('a picture as a phone writes it', () => {
  const m = reader()
  // As it is written, in Display P3: red is outside of what a JPEG without profile can say.
  const CORNERS: Array<[number, number, number[]]> = [[0.25, 0.25, [240, 0, 5]], [0.75, 0.25, [0, 172, 44]], [0.25, 0.75, [6, 59, 218]], [0.75, 0.75, [242, 209, 0]]]

  it('is put together from its squares, turned once and with the colours of a JPEG', () => {
    const steps: number[] = [], p = decodeHeif(m, ours, 2048, { step: (f) => steps.push(f) })!
    expect([p.width, p.height, p.full]).toEqual([120, 200, { width: 120, height: 200 }])
    for (const [x, y, rgb] of CORNERS) near(dot(p, x, y), rgb, 12)
    expect(steps).toEqual([0.5, 1])
    // Its data say the same turn: whoever draws it does not turn it again.
    expect(readPhoto(ours)).toMatchObject({ orientation: 6, at: '2026-12-24T10:31:05', place: { lat: 41.4036, lon: 2.1744 } })
  })
  it('gets smaller without losing its edges or its light', () => {
    const p = decodeHeif(m, ours, 77)!
    expect([p.width, p.height]).toEqual([46, 77])
    for (const [x, y, rgb] of CORNERS) near(dot(p, x, y), rgb, 12)
    // The last row and the last column are as full as the others.
    near(dot(p, 0.999, 0.999), CORNERS[3][2], 14)
  })
  it('gives the small one that it carries, turned the same', () => {
    const p = decodeHeif(m, ours, 320, { small: true })!
    expect([p.width, p.height]).toEqual([48, 80])
    for (const [x, y, rgb] of CORNERS) near(dot(p, x, y), rgb, 20)
  })
  it('throws when it is cut or is not one, and goes on with the next', () => {
    for (const bad of [ours.slice(0, 1200), ours.slice(0, 400), new Uint8Array(0), new Uint8Array(3000)]) expect(() => decodeHeif(m, bad, 320)).toThrow()
    expect(decodeHeif(m, ours, 320)!.width).toBe(120)
  })
  it('does not keep memory of the ones before', () => {
    decodeHeif(m, ours, 320); const before = m.HEAPU8.length
    for (let i = 0; i < 300; i++) decodeHeif(m, ours, 320)
    expect(m.HEAPU8.length).toBe(before)
  })
})

it('is known by what it has inside', () => {
  const b = (s: string): Uint8Array => Uint8Array.from(s.padEnd(64, '\0'), (c) => c.charCodeAt(0))
  expect(looksHeif(ours)).toBe(true)
  expect(looksHeif(b('\0\0\0\x18ftypmif1\0\0\0\0mif1heic'))).toBe(true)
  // The main brand of another, and heic among the ones it goes with.
  expect(looksHeif(b('\0\0\0\x1cftypMiPr\0\0\0\0mif1heic'))).toBe(true)
  for (const no of ['\0\0\0\x18ftypavif\0\0\0\0mif1avif', '\0\0\0\x18ftypisom\0\0\0\0isomiso2', '\xff\xd8\xff\xe0', '', 'heic']) expect(looksHeif(b(no))).toBe(false)
  expect(looksHeif(new Uint8Array(3))).toBe(false)
})

// ── Real ones ────────────────────────────────────────────────────────────────

const REAL = '/home/joel/joel/ronda-avances/fotos-prueba', real: Array<[string, number, number]> = [
  ['exif-samples/iphone_13_pro_max.HEIC', 3024, 4032], ['exif-samples/IMG_5195.HEIC', 2566, 3313], ['exif-samples/HMD_Nokia_8.3_5G.heif', 3456, 4608],
  ['exifr/heic-iphone7.heic', 4032, 3024], ['exifr/heic-iphone.heic', 4032, 3024], ['exifr/heic-single.heic', 1440, 960], ['exifr/heic-empty.heic', 3992, 2992],
]
describe.skipIf(!existsSync(REAL))('real photos', () => {
  const m = reader()
  it.each(real)('%s', (name, w, h) => {
    const b = new Uint8Array(readFileSync(join(REAL, name))), p = decodeHeif(m, b, 2048)!
    expect(looksHeif(b)).toBe(true)
    expect(p.full).toEqual({ width: w, height: h }); expect(Math.max(p.width, p.height)).toBe(Math.min(2048, Math.max(w, h)))
    // The whole of it together, by the way of the library, against ours by squares: the same light in 64 parts.
    // (Up to 5 in 255: the colours of a phone are changed to the ones of a JPEG.)
    const small = decodeHeif(m, b, 320, { small: true })
    if (small && Math.abs(small.width / small.height - w / h) < 0.02) { let sum = 0, n = 0; for (let y = 0.0625; y < 1; y += 0.125) for (let x = 0.0625; x < 1; x += 0.125) { const a = patch(small, x, y), c = patch(p, x, y); a.forEach((v, i) => { sum += Math.abs(v - c[i]); n++ }) } expect(sum / n).toBeLessThan(6) }
    // 16 megapixels or 1, the memory is the one of a square and the file.
    if (name !== 'exifr/heic-single.heic') expect(m.HEAPU8.length / 2 ** 20).toBeLessThan(40)
  })
})
/** The mean of a little of it around a place. */
function patch(p: Pixels, x: number, y: number): number[] {
  const r = Math.max(1, Math.round(p.width / 40)), cx = Math.floor(x * p.width), cy = Math.floor(y * p.height), out = [0, 0, 0]; let n = 0
  for (let j = Math.max(0, cy - r); j < Math.min(p.height, cy + r); j++) for (let i = Math.max(0, cx - r); i < Math.min(p.width, cx + r); i++) { for (let k = 0; k < 3; k++) out[k] += p.data[(j * p.width + i) * 4 + k]; n++ }
  return out.map((v) => v / n)
}
