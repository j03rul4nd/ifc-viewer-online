// ─── elevation/tiff-reader ────────────────────────────────────────────────────
// Windowed GeoTIFF / COG reader over a ByteSource: a buffer, a File, or an
// HTTP URL read with Range requests. Only the header, the IFDs and the tiles
// that touch the window are read, so a country-wide COG costs what the site
// needs. The chunk decoders (LZW, Deflate, predictors 1/2/3, sample formats)
// are the flood DEM importer's, shared rather than copied.
//
// Pure, worker-safe.

import {
  readIfd, decodeChunk, inflate, lzwDecode,
  type Ifd, type Layout, type DemRaster,
} from '../../../features/flood/raster/dem-import'

// ── Byte sources ────────────────────────────────────────────────────────────

export interface ByteSource {
  /** Total size when known (an HTTP source learns it from Content-Range). */
  size: number | null
  /** Up to `len` bytes from `off`; fewer at the end of the file. */
  read(off: number, len: number, signal?: AbortSignal): Promise<Uint8Array>
}

export function bufferSource(buf: ArrayBuffer | Uint8Array): ByteSource {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  return {
    size: u8.byteLength,
    read: async (off, len) => u8.subarray(Math.min(off, u8.byteLength), Math.min(off + len, u8.byteLength)),
  }
}

export function blobSource(blob: Blob): ByteSource {
  return {
    size: blob.size,
    read: async (off, len) => new Uint8Array(await blob.slice(off, Math.min(off + len, blob.size)).arrayBuffer()),
  }
}

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

/** HTTP Range reads. A server that ignores Range (200) is sliced locally. */
/** A server that ignores Range sends the whole file; above this we refuse it (iOS memory). */
export const MAX_FULL_BODY_BYTES = 64 * 1024 * 1024

export function httpSource(url: string, fetchFn: FetchFn): ByteSource {
  // Set once a server answered 200 to a Range request: every later read is
  // served from this one copy instead of downloading the whole file again.
  let full: Uint8Array | null = null
  const src: ByteSource = {
    size: null,
    read: async (off, len, signal) => {
      if (len <= 0) return new Uint8Array(0)
      if (full) return full.subarray(Math.min(off, full.byteLength), Math.min(off + len, full.byteLength))
      const res = await fetchFn(url, { headers: { Range: `bytes=${off}-${off + len - 1}` }, signal })
      if (res.status === 416) return new Uint8Array(0)
      if (!res.ok) throw new Error(`tiff: HTTP ${res.status} reading ${url}`)
      if (res.status === 200) {
        const declared = Number(res.headers.get('content-length'))
        if (Number.isFinite(declared) && declared > MAX_FULL_BODY_BYTES) {
          throw new Error(`tiff: ${url} ignores Range requests and is ${Math.round(declared / 1048576)} MB; files over 64 MB need a server with Range support`)
        }
      }
      const body = new Uint8Array(await res.arrayBuffer())
      const cr = res.headers.get('content-range')
      const total = cr ? Number(cr.split('/')[1]) : NaN
      if (Number.isFinite(total)) src.size = total
      if (res.status === 200) {
        if (body.byteLength > MAX_FULL_BODY_BYTES) {
          throw new Error(`tiff: ${url} ignores Range requests and is ${Math.round(body.byteLength / 1048576)} MB; files over 64 MB need a server with Range support`)
        }
        full = body
        src.size = body.byteLength
        return body.subarray(Math.min(off, body.byteLength), Math.min(off + len, body.byteLength))
      }
      return body
    },
  }
  return src
}

// ── Structure ───────────────────────────────────────────────────────────────

export interface TiffImage {
  width: number
  height: number
  /** Chunk size; strips are chunks of the full width. */
  chunkW: number
  chunkH: number
  tiled: boolean
  offsets: number[]
  counts: number[]
  compression: number
  layout: Layout
  /** Pixel size of this level in CRS units. */
  px: number
  py: number
}

export interface Tiff {
  src: ByteSource
  /** Full resolution first, then overviews from finest to coarsest. */
  images: TiffImage[]
  x0: number
  y0: number
  epsg: number | null
  nodata: number | null
  /** Bytes read so far (header + chunks), for budgets and tests. */
  bytesRead: number
  cache: Map<string, Float32Array>
}

export const MAX_WINDOW_CELLS = 4096 * 4096
/** Two wanted chunks this close are read in one request. */
export const COALESCE_GAP = 256 * 1024
export const TILE_CACHE_SIZE = 16
const HEADER_FIRST = 16 * 1024
const HEADER_MAX = 4 * 1024 * 1024

const num = (ifd: Ifd, tag: number, def?: number): number => {
  const v = ifd[tag]
  if (Array.isArray(v) && v.length) return v[0]
  if (def === undefined) throw new Error(`tiff: missing tag ${tag}`)
  return def
}
const arr = (ifd: Ifd, tag: number): number[] | null => (Array.isArray(ifd[tag]) ? (ifd[tag] as number[]) : null)

/** Reads the header and every IFD (full image + overviews). */
export async function openTiff(src: ByteSource, signal?: AbortSignal): Promise<Tiff> {
  let want = src.size !== null ? Math.min(src.size, HEADER_FIRST) : HEADER_FIRST
  for (;;) {
    const head = await src.read(0, want, signal)
    const complete = src.size !== null && head.byteLength >= src.size
    try {
      const tiff = parseStructure(src, head)
      tiff.bytesRead = head.byteLength
      return tiff
    } catch (e) {
      // An IFD (or its arrays) beyond what was read: read more, up to a limit.
      if (!(e instanceof RangeError) || complete || head.byteLength < want || want >= HEADER_MAX) {
        if (e instanceof RangeError) throw new Error('tiff: truncated or corrupt header')
        throw e
      }
      want = Math.min(want * 4, HEADER_MAX)
    }
  }
}

function parseStructure(src: ByteSource, head: Uint8Array): Tiff {
  if (head.byteLength < 8) throw new Error('tiff: not a TIFF file')
  const dv = new DataView(head.buffer, head.byteOffset, head.byteLength)
  const bom = dv.getUint16(0, false)
  if (bom !== 0x4949 && bom !== 0x4d4d) throw new Error('tiff: not a TIFF file')
  const le = bom === 0x4949
  const magic = dv.getUint16(2, le)
  if (magic === 43) throw new Error('tiff: BigTIFF is not supported — export a classic GeoTIFF or COG under 4 GB')
  if (magic !== 42) throw new Error('tiff: not a TIFF file')

  const ifds: Ifd[] = []
  let off = dv.getUint32(4, le)
  while (off !== 0 && ifds.length < 32) {
    ifds.push(readIfd(dv, le, off))
    const n = dv.getUint16(off, le)
    off = dv.getUint32(off + 2 + n * 12, le)
  }
  if (!ifds.length) throw new Error('tiff: no image')
  const first = ifds[0]

  let x0: number, y0: number, px: number, py: number
  const scale = arr(first, 33550)
  const tie = arr(first, 33922)
  const trans = arr(first, 34264)
  if (scale && tie && tie.length >= 6) {
    px = scale[0]; py = scale[1]
    x0 = tie[3] - tie[0] * px
    y0 = tie[4] + tie[1] * py
  } else if (trans && trans.length >= 16) {
    if (Math.abs(trans[1]) > 1e-9 || Math.abs(trans[4]) > 1e-9) throw new Error('tiff: rotated GeoTIFFs are not supported')
    px = trans[0]; py = -trans[5]; x0 = trans[3]; y0 = trans[7]
  } else {
    throw new Error('tiff: no georeferencing (ModelPixelScale / ModelTiepoint)')
  }
  if (!(px > 0) || !(py > 0)) throw new Error('tiff: bad pixel size')
  let epsg: number | null = null
  const keys = arr(first, 34735)
  if (keys && keys.length >= 4) {
    for (let k = 0; k < keys[3]; k++) {
      const [id, loc, , val] = keys.slice(4 + k * 4, 8 + k * 4)
      if (loc !== 0) continue
      if (id === 1025 && val === 2) { x0 -= px / 2; y0 += py / 2 }
      if (id === 3072 && val > 0 && val !== 32767) epsg = val
      if (id === 2048 && epsg === null && val > 0 && val !== 32767) epsg = val
    }
  }
  const nodataTag = first[42113]
  const nodata = typeof nodataTag === 'string' && nodataTag.trim() !== '' ? Number(nodataTag) : null

  const W0 = num(first, 256)
  const H0 = num(first, 257)
  const images: TiffImage[] = []
  ifds.forEach((ifd, k) => {
    const subfile = num(ifd, 254, 0)
    if (k > 0 && (subfile & 1) === 0) return // a second page, not an overview
    if (subfile & 4) return // transparency mask
    const W = num(ifd, 256)
    const H = num(ifd, 257)
    const bits = num(ifd, 258, 8)
    const compression = num(ifd, 259, 1)
    const spp = num(ifd, 277, 1)
    const planar = num(ifd, 284, 1)
    if (![1, 5, 8, 32946].includes(compression)) throw new Error(`tiff: compression ${compression} is not supported (none, LZW or Deflate)`)
    if (bits % 8 !== 0 || bits > 64) throw new Error(`tiff: ${bits}-bit samples are not supported`)
    if (spp > 1 && planar !== 1) throw new Error('tiff: planar multi-band files are not supported')
    const layout: Layout = { bytesPerSample: bits / 8, sampleFormat: num(ifd, 339, 1), le, predictor: num(ifd, 317, 1), spp }
    const tw = arr(ifd, 322)
    const tiled = !!tw
    const chunkW = tiled ? tw![0] : W
    const chunkH = tiled ? num(ifd, 323) : Math.min(num(ifd, 278, H), H)
    images.push({
      width: W, height: H, chunkW, chunkH, tiled,
      offsets: arr(ifd, tiled ? 324 : 273) ?? [],
      counts: arr(ifd, tiled ? 325 : 279) ?? [],
      compression, layout,
      px: px * (W0 / W), py: py * (H0 / H),
    })
  })
  images.sort((a, b) => a.px - b.px)
  return { src, images, x0, y0, epsg, nodata, bytesRead: 0, cache: new Map() }
}

// ── Windowed read ───────────────────────────────────────────────────────────

export interface CrsBbox { minX: number; minY: number; maxX: number; maxY: number }

function pixelWindow(t: Tiff, img: TiffImage, b: CrsBbox): [number, number, number, number] {
  const c0 = Math.max(0, Math.floor((b.minX - t.x0) / img.px) - 1)
  const c1 = Math.min(img.width, Math.ceil((b.maxX - t.x0) / img.px) + 1)
  const r0 = Math.max(0, Math.floor((t.y0 - b.maxY) / img.py) - 1)
  const r1 = Math.min(img.height, Math.ceil((t.y0 - b.minY) / img.py) + 1)
  return [c0, r0, c1, r1]
}

/** The coarsest level still at least as fine as `targetCellM`, coarser if the window would be too big. */
export function pickLevel(t: Tiff, bbox: CrsBbox, targetCellM: number): number {
  let k = 0
  for (let i = 0; i < t.images.length; i++) if (t.images[i].px <= targetCellM * 1.0001) k = i
  for (; k < t.images.length; k++) {
    const [c0, r0, c1, r1] = pixelWindow(t, t.images[k], bbox)
    // A window wholly outside the raster has negative sides on BOTH axes, and
    // their product is a large positive number: clamp, so "does not cover"
    // is reported by readWindow instead of "too large".
    if (Math.max(0, c1 - c0) * Math.max(0, r1 - r0) <= MAX_WINDOW_CELLS) return k
  }
  throw new Error('tiff: the area is too large to read (over 4096² cells even at the coarsest level)')
}

/** Merges byte ranges whose gap is ≤ COALESCE_GAP. Input need not be sorted. */
export function coalesceRanges(ranges: Array<{ off: number; len: number }>, gap = COALESCE_GAP): Array<{ off: number; len: number }> {
  const s = ranges.filter((r) => r.len > 0).sort((a, b) => a.off - b.off)
  const out: Array<{ off: number; len: number }> = []
  for (const r of s) {
    const last = out[out.length - 1]
    if (last && r.off <= last.off + last.len + gap) last.len = Math.max(last.len, r.off + r.len - last.off)
    else out.push({ off: r.off, len: r.len })
  }
  return out
}

function decodeRaw(img: TiffImage, raw: Uint8Array, w: number, h: number): Float32Array {
  const expected = w * h * img.layout.spp * img.layout.bytesPerSample
  const bytes = img.compression === 5 ? lzwDecode(raw, expected) : img.compression === 1 ? raw : inflate(raw)
  return decodeChunk(bytes, w, h, img.layout)
}

/**
 * Reads the part of the raster inside `bbox` (raster CRS units) at the level
 * that suits `targetCellM`. No-data becomes NaN.
 */
export async function readWindow(t: Tiff, bbox: CrsBbox, targetCellM: number, signal?: AbortSignal): Promise<DemRaster & { level: number }> {
  const level = pickLevel(t, bbox, targetCellM)
  const img = t.images[level]
  const [c0, r0, c1, r1] = pixelWindow(t, img, bbox)
  if (c1 <= c0 || r1 <= r0) throw new Error('tiff: the raster does not cover the requested area')
  const ow = c1 - c0
  const oh = r1 - r0
  const data = new Float32Array(ow * oh).fill(NaN)

  const across = Math.ceil(img.width / img.chunkW)
  const wanted: Array<{ k: number; cx: number; cy: number; cw: number; ch: number }> = []
  const cxs = img.tiled ? [Math.floor(c0 / img.chunkW), Math.ceil(c1 / img.chunkW)] : [0, 1]
  for (let ty = Math.floor(r0 / img.chunkH); ty * img.chunkH < r1; ty++) {
    for (let tx = cxs[0]; tx < cxs[1]; tx++) {
      const k = img.tiled ? ty * across + tx : ty
      if (k >= img.offsets.length) continue
      const ch = img.tiled ? img.chunkH : Math.min(img.chunkH, img.height - ty * img.chunkH)
      wanted.push({ k, cx: tx * img.chunkW, cy: ty * img.chunkH, cw: img.chunkW, ch })
    }
  }

  const decoded = new Map<number, Float32Array>()
  const missing = wanted.filter((w) => {
    const hit = t.cache.get(`${level}:${w.k}`)
    if (hit) {
      // Refresh LRU position.
      t.cache.delete(`${level}:${w.k}`)
      t.cache.set(`${level}:${w.k}`, hit)
      decoded.set(w.k, hit)
      return false
    }
    return img.counts[w.k] > 0
  })
  const groups = coalesceRanges(missing.map((w) => ({ off: img.offsets[w.k], len: img.counts[w.k] })))
  const bufs = await Promise.all(groups.map((g) => t.src.read(g.off, g.len, signal)))
  groups.forEach((g, i) => { t.bytesRead += bufs[i].byteLength })
  for (const w of missing) {
    const off = img.offsets[w.k]
    const gi = groups.findIndex((g) => off >= g.off && off < g.off + g.len)
    const raw = bufs[gi].subarray(off - groups[gi].off, off - groups[gi].off + img.counts[w.k])
    const chunk = decodeRaw(img, raw, w.cw, w.ch)
    decoded.set(w.k, chunk)
    t.cache.set(`${level}:${w.k}`, chunk)
    while (t.cache.size > TILE_CACHE_SIZE) t.cache.delete(t.cache.keys().next().value as string)
  }

  const nd = t.nodata
  for (const w of wanted) {
    const chunk = decoded.get(w.k)
    if (!chunk) continue
    for (let r = 0; r < w.ch; r++) {
      const gy = w.cy + r
      if (gy < r0 || gy >= r1) continue
      for (let c = 0; c < w.cw; c++) {
        const gx = w.cx + c
        if (gx < c0 || gx >= c1) continue
        const v = chunk[r * w.cw + c]
        data[(gy - r0) * ow + (gx - c0)] = nd !== null && v === nd ? NaN : v
      }
    }
  }
  return { width: ow, height: oh, data, x0: t.x0 + c0 * img.px, y0: t.y0 - r0 * img.py, px: img.px, py: img.py, epsg: t.epsg, level }
}
