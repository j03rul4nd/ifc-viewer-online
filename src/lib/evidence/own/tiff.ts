// ─── The colours of a TIFF ───────────────────────────────────────────────────
// A photo of the ground from a drone comes as a GeoTIFF, and no browser draws
// one. It is read by pieces and only at the size that is going to be seen: of a
// file of 300 MB with smaller copies inside, a few come out of the disk. What is
// not a photo of 8 bits is said, and not guessed. Pure, but for `put`.

import { inflate, lzwDecode, readIfd, type Ifd } from '../../../features/flood/raster/dem-import'
import type { Six } from './seat'

export type NoTiff = /** It is not one, or it is cut. */ 'broken' | /** Heights, or 16 bits: numbers, and not colours. */ 'numbers' | /** Packed in a way that is not read here. */ 'packed' | 'too-big'
interface Level { ifd: Ifd; w: number; h: number; /** Its mask, that says where there is nothing. */ mask: Ifd | null }
export interface Tiff { blob: Blob; le: boolean; w: number; h: number; levels: Level[]; /** Null: it does not say where it is. */ six: Six | null; epsg: number | null }

const num = (i: Ifd, tag: number, d: number): number => { const v = i[tag]; return Array.isArray(v) && v.length ? v[0] : d }
const arr = (i: Ifd, tag: number): number[] => (Array.isArray(i[tag]) ? i[tag] as number[] : [])
/** A level is painted whole: more dots than these are only read when the file has a smaller copy. */
const MOST = 500e6, HEAD = 64 * 1024, HEAD_MOST = 64 * 1024 * 1024
const bytesOf = async (b: Blob, at: number, n: number): Promise<Uint8Array> => new Uint8Array(await b.slice(at, at + n).arrayBuffer())

export async function openTiff(blob: Blob): Promise<Tiff | NoTiff> {
  const first = await bytesOf(blob, 0, 16), v = new DataView(first.buffer); if (first.length < 8) return 'broken'
  const le = first[0] === 0x49; if (!((le && first[1] === 0x49) || (first[0] === 0x4d && first[1] === 0x4d))) return 'broken'
  // The one for files of more than 4 GB.
  if (v.getUint16(2, le) === 43) return 'too-big'
  if (v.getUint16(2, le) !== 42) return 'broken'
  const ifds: Ifd[] = []
  // Its lists may be at the end: then all of it up to there is read, by steps.
  for (let want = Math.min(HEAD, blob.size); ; want = Math.min(want * 8, blob.size)) {
    const b = await bytesOf(blob, 0, want), dv = new DataView(b.buffer); ifds.length = 0
    try { let at = dv.getUint32(4, le); while (at && ifds.length < 40) { ifds.push(readIfd(dv, le, at)); at = dv.getUint32(at + 2 + dv.getUint16(at, le) * 12, le) } break } catch (e) { if (!(e instanceof RangeError) || want >= blob.size) return 'broken'; if (want >= HEAD_MOST) return 'too-big' }
  }
  if (!ifds.length) return 'broken'
  const size = (i: Ifd): [number, number] => [num(i, 256, 0), num(i, 257, 0)], kind = (i: Ifd): number => num(i, 254, 0), masks = ifds.filter((i) => kind(i) & 4)
  const levels = ifds.filter((i, n) => (n === 0 || kind(i) & 1) && !(kind(i) & 4)).map((ifd): Level => { const [w, h] = size(ifd); return { ifd, w, h, mask: masks.find((m) => size(m)[0] === w && size(m)[1] === h) ?? null } }).filter((l) => l.w > 0 && l.h > 0)
  if (!levels.length) return 'broken'
  return { blob, le, w: levels[0].w, h: levels[0].h, levels, ...placeOf(ifds[0]) }
}
function placeOf(i: Ifd): Pick<Tiff, 'six' | 'epsg'> {
  const s = arr(i, 33550), t = arr(i, 33922), m = arr(i, 34264), keys = arr(i, 34735); let epsg: number | null = null, geo: number | null = null, dot = false
  for (let k = 0; k < (keys[3] ?? 0); k++) { const [id, at, , val] = keys.slice(4 + k * 4, 8 + k * 4); if (at !== 0) continue; if (id === 1025) dot = val === 2; if (id === 3072 && val > 0 && val < 32767) epsg = val; if (id === 2048 && val > 0 && val < 32767) geo = val }
  let six: Six | null = m.length >= 16 ? [m[0], m[1], m[3], m[4], m[5], m[7]] : s.length >= 2 && s[0] > 0 && t.length >= 6 ? [s[0], 0, t[3] - t[0] * s[0], 0, -s[1], t[4] + t[1] * s[1]] : null
  // It speaks of the middle of the dots, and not of their corner.
  if (six && dot) six = [six[0], six[1], six[2] - six[0] / 2 - six[1] / 2, six[3], six[4], six[5] - six[3] / 2 - six[4] / 2]
  return { six, epsg: epsg ?? geo }
}

/** One piece of it, already in colours; or a picture inside it, that the browser opens. */
export type Piece = { x: number; y: number; w: number; h: number; rgba: Uint8ClampedArray } | { x: number; y: number; w: number; h: number; picture: Blob; mask: Uint8Array | null }

/** The smallest copy that still has `side` dots, or the biggest there is. */
export const levelFor = (t: Tiff, side: number): Level => [...t.levels].sort((a, b) => a.w - b.w).find((l) => Math.max(l.w, l.h) >= side) ?? t.levels.reduce((a, b) => (b.w > a.w ? b : a))

function unpack(raw: Uint8Array, how: number, n: number): Uint8Array | null { const b = how === 1 ? raw : how === 5 ? lzwDecode(raw, n) : how === 8 || how === 32946 ? inflate(raw) : how === 32773 ? packBits(raw, n) : null; if (!b || b.length >= n) return b; const full = new Uint8Array(n); full.set(b); return full }
function packBits(s: Uint8Array, n: number): Uint8Array { const out = new Uint8Array(n); let i = 0, o = 0; while (i < s.length && o < n) { const c = (s[i++] << 24) >> 24; if (c >= 0) { out.set(s.subarray(i, i + Math.min(c + 1, n - o)), o); i += c + 1; o += c + 1 } else if (c !== -128) { out.fill(s[i++], o, Math.min(n, o + 1 - c)); o += 1 - c } } return out }
/** The tables of a JPEG are said once for all its pieces, and a browser wants them in each one. */
function wholeJpeg(tables: number[], raw: Uint8Array, rgb: boolean): Blob {
  const parts: Uint8Array[] = [Uint8Array.from([0xff, 0xd8])]
  // Three colours as they are, and not light and two tints: it is written where the browser looks for it.
  if (rgb) parts.push(Uint8Array.from([0xff, 0xee, 0, 14, 0x41, 0x64, 0x6f, 0x62, 0x65, 0, 100, 0, 0, 0, 0, 0]))
  if (tables.length > 4) parts.push(Uint8Array.from(tables.slice(2, -2)))
  parts.push(raw.subarray(2)); return new Blob(parts as BlobPart[], { type: 'image/jpeg' })
}

/** Gives its pieces one after another. */
export async function readTiff(t: Tiff, l: Level, put: (p: Piece) => void | Promise<void>, stop?: () => boolean): Promise<NoTiff | null> {
  const { ifd: i, w, h } = l, bits = arr(i, 258), spp = num(i, 277, 1), how = num(i, 259, 1), light = num(i, 262, 1), flat = num(i, 284, 1) === 2, predictor = num(i, 317, 1), format = num(i, 339, 1)
  if (bits.some((b) => b !== 8) || (!bits.length && how !== 7) || format !== 1 || light > 6 || light === 5) return 'numbers'
  if (![1, 5, 7, 8, 32946, 32773, 50001].includes(how) || (flat && how === 7)) return 'packed'
  if (w * h > MOST) return 'too-big'
  const tiled = !!i[322], cw = tiled ? num(i, 322, w) : w, ch = tiled ? num(i, 323, h) : Math.min(h, num(i, 278, h)), at = arr(i, tiled ? 324 : 273), size = arr(i, tiled ? 325 : 279), across = Math.ceil(w / cw), count = across * Math.ceil(h / ch)
  if (at.length < count || size.length < at.length) return 'broken'
  const extra = arr(i, 338)[0], alpha = extra === 1 || extra === 2, map = light === 3 ? arr(i, 320) : null, none = typeof i[42113] === 'string' ? Number(i[42113]) : NaN, mask = l.mask && maskReader(t.blob, l.mask)
  for (let n = 0; n < count; n++) {
    if (stop?.()) return null
    const x = (n % across) * cw, y = Math.floor(n / across) * ch, pw = Math.min(cw, w - x), ph = Math.min(ch, h - y), rows = tiled ? ch : ph
    // A piece without anything in it: there is nothing there.
    if (!size[n]) continue
    if (how === 7 || how === 50001) { const raw = await bytesOf(t.blob, at[n], size[n]); await put({ x, y, w: pw, h: ph, picture: how === 7 ? wholeJpeg(arr(i, 347), raw, light === 2) : new Blob([raw as BlobPart], { type: 'image/webp' }), mask: mask ? await mask(x, y, pw, ph) : null }); continue }
    const bands = flat ? spp : 1, each = flat ? 1 : spp, row = cw * each, planes: Uint8Array[] = []
    for (let b = 0; b < bands; b++) {
      const k = b * count + n, p = unpack(await bytesOf(t.blob, at[k], size[k]), how, row * rows); if (!p) return 'broken'
      const d = predictor === 2 ? Uint8Array.from(p) : p; if (predictor === 2) for (let r = 0; r < rows; r++) for (let c = r * row + each; c < (r + 1) * row; c++) d[c] = (d[c] + d[c - each]) & 255
      planes.push(d)
    }
    const rgba = new Uint8ClampedArray(pw * ph * 4), m = mask ? await mask(x, y, pw, ph) : null, of = (r: number, c: number, b: number): number => (flat ? planes[b][r * cw + c] : planes[0][r * row + c * spp + b])
    for (let r = 0; r < ph; r++) for (let c = 0; c < pw; c++) {
      const o = (r * pw + c) * 4, v = of(r, c, 0)
      if (map) { const s = map.length / 3; for (let b = 0; b < 3; b++) rgba[o + b] = map[v + b * s] >> 8 } else if (spp >= 3) for (let b = 0; b < 3; b++) rgba[o + b] = of(r, c, b); else rgba[o] = rgba[o + 1] = rgba[o + 2] = light === 0 ? 255 - v : v
      const colours = spp >= 3 ? 3 : 1, empty = Number.isFinite(none) && v === none && (colours === 1 || (of(r, c, 1) === none && of(r, c, 2) === none))
      rgba[o + 3] = empty || (m && !m[r * pw + c]) ? 0 : alpha && spp > colours ? of(r, c, colours) : 255
    }
    await put({ x, y, w: pw, h: ph, rgba })
  }
  return null
}
/** 1 where there is photo. One bit for each dot. */
function maskReader(blob: Blob, i: Ifd): (x: number, y: number, w: number, h: number) => Promise<Uint8Array> {
  const W = num(i, 256, 0), H = num(i, 257, 0), tiled = !!i[322], cw = tiled ? num(i, 322, W) : W, ch = tiled ? num(i, 323, H) : Math.min(H, num(i, 278, H)), at = arr(i, tiled ? 324 : 273), size = arr(i, tiled ? 325 : 279), across = Math.ceil(W / cw), bits = num(i, 258, 1), row = Math.ceil((cw * bits) / 8), have = new Map<number, Uint8Array | null>()
  const chunk = async (n: number): Promise<Uint8Array | null> => { if (!have.has(n)) { if (have.size > 64) have.clear(); have.set(n, size[n] ? unpack(await bytesOf(blob, at[n], size[n]), num(i, 259, 1), row * ch) : null) } return have.get(n)! }
  return async (x, y, w, h) => {
    const out = new Uint8Array(w * h)
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const X = x + c, Y = y + r, b = await take(Math.floor(Y / ch) * across + Math.floor(X / cw)); if (!b) continue; const u = X % cw, v = (Y % ch) * row; out[r * w + c] = bits === 8 ? Number(b[v + u] > 0) : (b[v + (u >> 3)] >> (7 - (u & 7))) & 1 }
    return out
    function take(n: number): Promise<Uint8Array | null> | Uint8Array | null { return have.has(n) ? have.get(n)! : chunk(n) }
  }
}
