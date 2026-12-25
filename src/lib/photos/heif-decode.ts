// ─── The picture inside a HEIC or HEIF ───────────────────────────────────────
// Over the C functions of libheif, which come in a file of their own
// (public/decoders/heif/NOTICE.txt). Phones write the picture in squares of 512
// points: they are decoded one by one and added up into the small picture, so a
// photo of 48 megapixels takes the same memory as one of 12. Whole, it would take
// 200 MB more.
//
// Only the main picture is read: not its depth, its light map nor the rest of a
// burst. libheif gives it already turned; the turn of its EXIF is not applied again.

/** What is used of libheif.js. Pointers are numbers. */
export interface Heif {
  HEAPU8: Uint8Array; HEAPU32: Uint32Array
  _malloc(n: number): number; _free(p: number): void
  _heif_context_alloc(): number; _heif_context_free(c: number): void
  _heif_context_read_from_memory(err: number, c: number, p: number, n: number, options: number): void
  _heif_context_get_primary_image_handle(err: number, c: number, out: number): void
  _heif_image_handle_release(h: number): void
  _heif_image_handle_get_width(h: number): number; _heif_image_handle_get_height(h: number): number
  _heif_image_handle_get_image_tiling(err: number, h: number, turned: number, out: number): void
  _heif_image_handle_decode_image_tile(err: number, h: number, out: number, space: number, chroma: number, options: number, x: number, y: number): void
  _heif_decode_image(err: number, h: number, out: number, space: number, chroma: number, options: number): void
  _heif_image_get_plane_readonly2(i: number, channel: number, stride: number): number
  _heif_image_get_width(i: number, channel: number): number; _heif_image_get_height(i: number, channel: number): number
  _heif_image_release(i: number): void
  _heif_image_handle_get_raw_color_profile_size(h: number): number
  _heif_image_handle_get_raw_color_profile(err: number, h: number, out: number): void
  _heif_image_handle_get_list_of_thumbnail_IDs(h: number, ids: number, n: number): number
  _heif_image_handle_get_thumbnail(err: number, h: number, id: number, out: number): void
}

/** RGBA, as it is seen, in sRGB. `full`: the size of the photo in the file, turned. */
export interface Pixels { width: number; height: number; data: Uint8ClampedArray; full: { width: number; height: number } }

const RGB = 1, RGBA = 11, INTERLEAVED = 10

/** The brands of the family that libheif reads and browsers mostly do not. AVIF is not here: they do. */
const BRAND = /^(hei[cxms]|hev[cxms]|mif[12]|msf1)$/
/** By what it is inside: many phones and programs change the name, or only the name. Needs its first 64 bytes. */
export function looksHeif(b: Uint8Array): boolean {
  const word = (i: number): string => String.fromCharCode(...b.subarray(i, i + 4))
  if (b.length < 16 || word(4) !== 'ftyp') return false
  if (word(8) === 'avif' || word(8) === 'avis') return false
  const end = Math.min(b.length, ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0)
  if (BRAND.test(word(8))) return true
  for (let i = 16; i + 4 <= end; i += 4) if (BRAND.test(word(i))) return true
  return false
}

/** The same for every photo: 38 MB each time was what filled a phone before anybody took it back. */
let spare = new Float32Array(0)
/** Adds up points into a smaller picture, each one with the part of it that falls in each place. */
class Shrink {
  readonly w: number; readonly h: number
  private readonly sum: Float32Array
  private readonly k: number
  constructor(readonly fw: number, readonly fh: number, most: number) {
    this.k = Math.max(1, Math.max(fw, fh) / most)
    this.w = Math.max(1, Math.round(fw / this.k)); this.h = Math.max(1, Math.round(fh / this.k))
    const n = this.w * this.h * 3
    if (spare.length < n) spare = new Float32Array(n)
    this.sum = spare.subarray(0, n); this.sum.fill(0)
  }

  /** A square of the photo, whose first point is at x0, y0 of the whole. What falls outside is left out. */
  add(src: Uint8Array, at: number, stride: number, w: number, h: number, x0: number, y0: number): void {
    const kx = this.w / this.fw, ky = this.h / this.fh, from = Math.max(0, -x0), to = Math.min(w, this.fw - x0)
    if (to <= from) return
    const a = Math.floor((x0 + from) * kx), z = Math.min(this.w - 1, Math.floor((x0 + to) * kx - 1e-7)), row = new Float32Array((z - a + 1) * 3)
    // Where each column falls, and how much of it in the first of its two places.
    const col = new Int32Array(to - from), part = new Float32Array(to - from)
    for (let i = 0; i < col.length; i++) { const p = (x0 + from + i) * kx, c = Math.min(z, Math.floor(p)), end = p + kx; col[i] = (c - a) * 3; part[i] = c < z && end > c + 1 ? (c + 1 - p) / kx : 1 }
    for (let j = Math.max(0, -y0), last = Math.min(h, this.fh - y0); j < last; j++) {
      row.fill(0)
      for (let i = 0, s = at + j * stride + from * 4; i < col.length; i++, s += 4) {
        const c = col[i], f = part[i], r = src[s], g = src[s + 1], b = src[s + 2]
        if (f === 1) { row[c] += r; row[c + 1] += g; row[c + 2] += b } else { const o = 1 - f; row[c] += r * f; row[c + 1] += g * f; row[c + 2] += b * f; row[c + 3] += r * o; row[c + 4] += g * o; row[c + 5] += b * o }
      }
      const p = (y0 + j) * ky, y = Math.min(this.h - 1, Math.floor(p)), f = y < this.h - 1 && p + ky > y + 1 ? (y + 1 - p) / ky : 1, scale = kx * ky, { sum } = this
      for (let i = 0, o = (y * this.w + a) * 3; i < row.length; i++) sum[o + i] += row[i] * f * scale
      if (f < 1) for (let i = 0, o = ((y + 1) * this.w + a) * 3; i < row.length; i++) sum[o + i] += row[i] * (1 - f) * scale
    }
  }

  /** `p3`: its colours are the ones of a phone screen, wider than those of a JPEG without a profile. */
  pixels(p3: boolean): Uint8ClampedArray {
    const { sum } = this, out = new Uint8ClampedArray(this.w * this.h * 4)
    for (let i = 0, o = 0; i < sum.length; i += 3, o += 4) {
      if (p3) {
        const r = LIGHT[(sum[i] + 0.5) | 0], g = LIGHT[(sum[i + 1] + 0.5) | 0], b = LIGHT[(sum[i + 2] + 0.5) | 0]
        out[o] = shade(1.2249402 * r - 0.2249402 * g); out[o + 1] = shade(-0.042057 * r + 1.042057 * g); out[o + 2] = shade(-0.0196376 * r - 0.078636 * g + 1.0982736 * b)
      } else { out[o] = sum[i]; out[o + 1] = sum[i + 1]; out[o + 2] = sum[i + 2] }
      out[o + 3] = 255
    }
    return out
  }
}
// From what is written to how much light it is, and back. One more: a sum may round up to 256.
const LIGHT = Float32Array.from({ length: 257 }, (_, i) => { const v = Math.min(1, i / 255); return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
const STEPS = 4096, SHADE = Uint8Array.from({ length: STEPS + 1 }, (_, i) => { const v = i / STEPS; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)) })
const shade = (v: number): number => SHADE[v <= 0 ? 0 : v >= 1 ? STEPS : (v * STEPS + 0.5) | 0]

/**
 * The main picture, no bigger than `most` on its longest side. `small`: the little
 * one that the file carries, to show something at once; null when it has none.
 * Throws when it cannot be read: a photo that is cut is not shown in part.
 */
export function decodeHeif(m: Heif, bytes: Uint8Array, most: number, o: { small?: boolean; step?: (part: number) => void } = {}): Pixels | null {
  const err = m._malloc(16), out = m._malloc(64), file = m._malloc(bytes.length), ctx = m._heif_context_alloc()
  let whole = 0, thumb = 0
  const at = (p: number): number => m.HEAPU32[p >> 2]
  const check = (what: string): void => { if (at(err)) throw new Error(`${what}: ${at(err)}.${at(err + 4)}`) }
  try {
    if (!file || !ctx) throw new Error('no memory')
    m.HEAPU8.set(bytes, file)
    m._heif_context_read_from_memory(err, ctx, file, bytes.length, 0); check('read')
    m._heif_context_get_primary_image_handle(err, ctx, out); check('main'); whole = at(out)
    const full = { width: m._heif_image_handle_get_width(whole), height: m._heif_image_handle_get_height(whole) }
    let h = whole
    if (o.small) {
      if (!m._heif_image_handle_get_list_of_thumbnail_IDs(whole, out, 1)) return null
      const id = at(out); m._heif_image_handle_get_thumbnail(err, whole, id, out); check('small'); h = thumb = at(out)
    }
    const W = m._heif_image_handle_get_width(h), H = m._heif_image_handle_get_height(h), p3 = isP3(m, err, whole), into = new Shrink(W, H, most)
    const add = (x0: number, y0: number): void => {
      const i = at(out)
      try {
        const p = m._heif_image_get_plane_readonly2(i, INTERLEAVED, out + 8); if (!p) throw new Error('no plane')
        into.add(m.HEAPU8, p, at(out + 8), m._heif_image_get_width(i, INTERLEAVED), m._heif_image_get_height(i, INTERLEAVED), x0, y0)
      } finally { m._heif_image_release(i) }
    }
    // { version, columns, rows, width and height of a square, width and height of all, top, left }
    m._heif_image_handle_get_image_tiling(err, h, 1, out)
    const [, cols, rows, tw, th, iw, ih, top, left] = at(err) ? [0, 1, 1, W, H, W, H, 0, 0] : m.HEAPU32.slice(out >> 2, (out >> 2) + 9), dx = cols * tw - W, dy = rows * th - H
    if (cols * rows > 1 && iw === W && ih === H && dx >= 0 && dy >= 0 && dx < tw && dy < th) {
      // Turned, the squares that are not whole come first and not last. `top` and `left` say so.
      const x0 = left ? dx : 0, y0 = top ? dy : 0
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        m._heif_image_handle_decode_image_tile(err, h, out, RGB, RGBA, 0, x, y); check('square')
        add(x * tw - x0, y * th - y0); o.step?.((y * cols + x + 1) / (cols * rows))
      }
    } else { m._heif_decode_image(err, h, out, RGB, RGBA, 0); check('picture'); add(0, 0) }
    return { width: into.w, height: into.h, data: into.pixels(p3), full }
  } finally {
    if (thumb) m._heif_image_handle_release(thumb)
    if (whole) m._heif_image_handle_release(whole)
    if (ctx) m._heif_context_free(ctx)
    m._free(file); m._free(out); m._free(err)
  }
}

/** Phones of Apple write their colours in Display P3, and say it in the profile. */
function isP3(m: Heif, err: number, h: number): boolean {
  const n = m._heif_image_handle_get_raw_color_profile_size(h); if (!n || n > 1 << 20) return false
  const p = m._malloc(n)
  try { m._heif_image_handle_get_raw_color_profile(err, h, p); return !m.HEAPU32[err >> 2] && String.fromCharCode(...m.HEAPU8.slice(p, p + Math.min(n, 2048))).replace(/\0/g, '').includes('Display P3') } finally { m._free(p) }
}
