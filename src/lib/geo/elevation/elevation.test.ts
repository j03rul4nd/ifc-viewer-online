import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { zlibSync } from 'fflate'
import { openTiff, readWindow, bufferSource, httpSource, coalesceRanges, type FetchFn } from './tiff-reader'
import {
  RgbTileProvider, IgnWcsProvider, CopernicusProvider, decodeRgbTile, buildRgbPatch, ignWcsRequest,
  buildRegistry, providerById, selectProvider, copernicusTileName, UserRasterProvider,
} from './providers'
import { TERRARIUM_SOURCE, demTileUrl } from '../dem-sources'
import type { ElevIO, HeightGrid } from './types'

// ── Tiny TIFF writer (fixtures only) ─────────────────────────────────────────

interface Level { w: number; h: number; tile: number; values: Float32Array | Int16Array; overview?: boolean }
interface WriteOpts {
  levels: Level[]
  float: boolean
  predictor: 1 | 2 | 3
  deflate: boolean
  epsg: number
  x0: number
  y0: number
  px: number
  nodata?: string
}

function encodeTile(vals: ArrayLike<number>, w: number, h: number, o: WriteOpts): Uint8Array {
  const bps = o.float ? 4 : 2
  const out = new Uint8Array(w * h * bps)
  const dv = new DataView(out.buffer)
  if (o.predictor === 3) {
    const tmp = new DataView(new ArrayBuffer(4))
    for (let r = 0; r < h; r++) {
      const row = out.subarray(r * w * bps, (r + 1) * w * bps)
      for (let x = 0; x < w; x++) {
        tmp.setFloat32(0, vals[r * w + x], false)
        for (let b = 0; b < bps; b++) row[b * w + x] = tmp.getUint8(b)
      }
      for (let k = row.length - 1; k >= 1; k--) row[k] = (row[k] - row[k - 1]) & 0xff
    }
  } else {
    for (let r = 0; r < h; r++) {
      for (let x = 0; x < w; x++) {
        const v = vals[r * w + x]
        const p = o.predictor === 2 && x > 0 ? v - vals[r * w + x - 1] : v
        if (o.float) dv.setFloat32((r * w + x) * 4, p, true)
        else dv.setInt16((r * w + x) * 2, ((p << 16) >> 16), true)
      }
    }
  }
  return o.deflate ? zlibSync(out) : out
}

function writeTiff(o: WriteOpts): { buf: Uint8Array; tileRanges: Array<Array<{ off: number; len: number }>>; headerLen: number } {
  type E = [number, number, number[] | string]
  const ifds: E[][] = []
  const tilesPerLevel: Uint8Array[][] = []
  for (const L of o.levels) {
    const tiles: Uint8Array[] = []
    const across = Math.ceil(L.w / L.tile), down = Math.ceil(L.h / L.tile)
    for (let ty = 0; ty < down; ty++) for (let tx = 0; tx < across; tx++) {
      const v = new Float32Array(L.tile * L.tile)
      for (let r = 0; r < L.tile; r++) for (let c = 0; c < L.tile; c++) {
        const gy = ty * L.tile + r, gx = tx * L.tile + c
        v[r * L.tile + c] = gy < L.h && gx < L.w ? L.values[gy * L.w + gx] : 0
      }
      tiles.push(encodeTile(v, L.tile, L.tile, o))
    }
    tilesPerLevel.push(tiles)
  }
  // Layout: header(8) | IFDs + arrays | tile data.
  const chunks: number[] = []
  const meta = new Uint8Array(64 * 1024)
  const mdv = new DataView(meta.buffer)
  let p = 8
  const ifdOffsets: number[] = []
  const pending: Array<{ at: number; level: number; kind: 'off' | 'len' }> = []
  o.levels.forEach((L, li) => {
    const n = tilesPerLevel[li].length
    const entries: E[] = [
      [254, 4, [L.overview ? 1 : 0]], [256, 3, [L.w]], [257, 3, [L.h]], [258, 3, [o.float ? 32 : 16]],
      [259, 3, [o.deflate ? 8 : 1]], [262, 3, [1]], [277, 3, [1]], [284, 3, [1]], [317, 3, [o.predictor]],
      [322, 3, [L.tile]], [323, 3, [L.tile]], [324, 4, new Array(n).fill(0)], [325, 4, new Array(n).fill(0)],
      [339, 3, [o.float ? 3 : 2]],
    ]
    if (!L.overview) {
      entries.push([33550, 12, [o.px, o.px, 0]], [33922, 12, [0, 0, 0, o.x0, o.y0, 0]],
        [34735, 3, [1, 1, 0, 2, 1024, 0, 1, o.epsg === 4326 ? 2 : 1, o.epsg === 4326 ? 2048 : 3072, 0, 1, o.epsg]])
      if (o.nodata) entries.push([42113, 2, o.nodata])
    }
    entries.sort((a, b) => a[0] - b[0])
    ifds.push(entries)
    ifdOffsets.push(p)
    const start = p
    p += 2 + entries.length * 12 + 4
    mdv.setUint16(start, entries.length, true)
    entries.forEach(([tag, type, vals], k) => {
      const e = start + 2 + k * 12
      const size = type === 2 ? (vals as string).length + 1 : ({ 3: 2, 4: 4, 12: 8 } as Record<number, number>)[type] * (vals as number[]).length
      const count = type === 2 ? (vals as string).length + 1 : (vals as number[]).length
      mdv.setUint16(e, tag, true); mdv.setUint16(e + 2, type, true); mdv.setUint32(e + 4, count, true)
      let at = e + 8
      if (size > 4) { mdv.setUint32(e + 8, p, true); at = p; p += size + (size % 2) }
      if (type === 2) for (let c = 0; c < (vals as string).length; c++) meta[at + c] = (vals as string).charCodeAt(c)
      else (vals as number[]).forEach((v, c) => {
        if (type === 3) mdv.setUint16(at + c * 2, v, true)
        else if (type === 4) mdv.setUint32(at + c * 4, v, true)
        else mdv.setFloat64(at + c * 8, v, true)
      })
      if (tag === 324) pending.push({ at, level: li, kind: 'off' })
      if (tag === 325) pending.push({ at, level: li, kind: 'len' })
    })
  })
  ifdOffsets.forEach((off, k) => {
    const n = mdv.getUint16(off, true)
    mdv.setUint32(off + 2 + n * 12, ifdOffsets[k + 1] ?? 0, true)
  })
  const headerLen = p
  const tileRanges: Array<Array<{ off: number; len: number }>> = []
  let d = headerLen
  tilesPerLevel.forEach((tiles) => {
    tileRanges.push(tiles.map((t) => { const r = { off: d, len: t.length }; d += t.length; return r }))
  })
  for (const pd of pending) tileRanges[pd.level].forEach((r, k) => mdv.setUint32(pd.at + k * 4, pd.kind === 'off' ? r.off : r.len, true))
  const buf = new Uint8Array(d)
  buf.set(meta.subarray(0, headerLen))
  buf[0] = 0x49; buf[1] = 0x49; buf[2] = 42; buf[3] = 0; new DataView(buf.buffer).setUint32(4, 8, true)
  tilesPerLevel.forEach((tiles, li) => tiles.forEach((t, k) => buf.set(t, tileRanges[li][k].off)))
  void chunks
  return { buf, tileRanges, headerLen }
}

/** Range-honouring fetch over a buffer that counts bytes served. */
function rangeFetch(buf: Uint8Array): { fetch: FetchFn; served: () => number; calls: () => number } {
  let served = 0, calls = 0
  const f: FetchFn = async (_url, init) => {
    calls++
    const range = (init?.headers as Record<string, string> | undefined)?.Range
    const m = /bytes=(\d+)-(\d+)/.exec(range ?? '')
    const a = m ? Number(m[1]) : 0
    const b = m ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1
    const body = buf.slice(a, b + 1)
    served += body.length
    return new Response(body, { status: m ? 206 : 200, headers: { 'content-range': `bytes ${a}-${b}/${buf.length}` } })
  }
  return { fetch: f, served: () => served, calls: () => calls }
}

const surf = (w: number, h: number, fn: (x: number, y: number) => number): Float32Array => {
  const v = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[y * w + x] = fn(x, y)
  return v
}

// ── Reader ───────────────────────────────────────────────────────────────────

describe('tiff-reader', () => {
  const base = surf(64, 64, (x, y) => 100 + x * 0.25 - y * 0.125 + 0.001 * x * y)
  const cog = writeTiff({
    levels: [{ w: 64, h: 64, tile: 16, values: base }, { w: 32, h: 32, tile: 16, values: surf(32, 32, (x, y) => base[2 * y * 64 + 2 * x]), overview: true }],
    float: true, predictor: 3, deflate: true, epsg: 25830, x0: 440000, y0: 4474320, px: 5, nodata: '-9999',
  })

  it('a server ignoring Range is downloaded once, and refused above 64 MB', async () => {
    let calls = 0
    const ok: FetchFn = async () => { calls++; return new Response(cog.buf.slice(0), { status: 200 }) }
    const t = await openTiff(httpSource('https://x/norange.tif', ok))
    await readWindow(t, { minX: 440090, maxX: 440140, minY: 4474320 - 140, maxY: 4474320 - 90 }, 5)
    await readWindow(t, { minX: 440200, maxX: 440250, minY: 4474320 - 250, maxY: 4474320 - 200 }, 5)
    expect(calls).toBe(1)
    const big: FetchFn = async () => new Response(new Uint8Array(8), { status: 200, headers: { 'content-length': String(65 * 1024 * 1024) } })
    await expect(openTiff(httpSource('https://x/big.tif', big))).rejects.toThrow(/64 MB/)
  })

  it('reads one tile of a 4×4-tile COG with header + that tile bytes only', async () => {
    const rf = rangeFetch(cog.buf)
    const t = await openTiff(httpSource('https://x/cog.tif', rf.fetch))
    expect(t.images).toHaveLength(2)
    expect(t.epsg).toBe(25830)
    const headerBytes = rf.served()
    // Inside tile (1, 1): pixels 17..30 → x 440085..440150.
    const w = await readWindow(t, { minX: 440090, maxX: 440140, minY: 4474320 - 140, maxY: 4474320 - 90 }, 5)
    const tileLen = cog.tileRanges[0][1 * 4 + 1].len
    expect(rf.served() - headerBytes).toBe(tileLen)
    expect(rf.served()).toBeLessThanOrEqual(Math.max(16 * 1024, cog.headerLen) + tileLen)
    // Predictor 3 Float32 values are exact.
    const gx = (440100 - 440000) / 5, gy = (4474320 - (4474320 - 100)) / 5
    const c = gx - (w.x0 - 440000) / 5, r = gy - (4474320 - w.y0) / 5
    expect(w.data[r * w.width + c]).toBe(base[gy * 64 + gx])
    // Cached: a second read costs nothing.
    const before = rf.served()
    await readWindow(t, { minX: 440090, maxX: 440140, minY: 4474320 - 140, maxY: 4474320 - 90 }, 5)
    expect(rf.served()).toBe(before)
  })

  it('picks the overview for a coarser target cell', async () => {
    const t = await openTiff(bufferSource(cog.buf))
    const w = await readWindow(t, { minX: 440000, maxX: 440320, minY: 4474000, maxY: 4474320 }, 10)
    expect(w.level).toBe(1)
    expect(w.px).toBe(10)
  })

  it('predictor 2 Int16 + nodata → NaN', async () => {
    const vals = new Int16Array(32 * 32).map((_, k) => (k === 5 ? -9999 : 600 + (k % 32) - Math.floor(k / 32)))
    const f = writeTiff({ levels: [{ w: 32, h: 32, tile: 16, values: vals }], float: false, predictor: 2, deflate: true, epsg: 25830, x0: 0, y0: 160, px: 5, nodata: '-9999' })
    const t = await openTiff(bufferSource(f.buf))
    const w = await readWindow(t, { minX: 0, maxX: 160, minY: 0, maxY: 160 }, 5)
    expect(w.width).toBe(32)
    expect(Number.isNaN(w.data[5])).toBe(true)
    expect(w.data[6]).toBe(606)
    expect(w.data[31 * 32 + 31]).toBe(600)
  })

  it('refuses BigTIFF with a clear error', async () => {
    const b = new Uint8Array(16); b.set([0x49, 0x49, 43, 0])
    await expect(openTiff(bufferSource(b))).rejects.toThrow(/BigTIFF/)
  })

  it('refuses a window over 4096² cells', async () => {
    const t = await openTiff(bufferSource(cog.buf))
    t.images.forEach((im) => { im.width = 100000; im.height = 100000 })
    await expect(readWindow(t, { minX: 440000, maxX: 440000 + 5 * 50000, minY: 4474320 - 5 * 50000, maxY: 4474320 }, 5)).rejects.toThrow(/too large/)
  })

  it('coalesces ranges with gaps ≤ 256 KB', () => {
    expect(coalesceRanges([{ off: 1000, len: 10 }, { off: 0, len: 10 }, { off: 1_000_000, len: 5 }]))
      .toEqual([{ off: 0, len: 1010 }, { off: 1_000_000, len: 5 }])
  })
})

// ── IGN real response ────────────────────────────────────────────────────────

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(resolve(__dirname, '__fixtures__', name)))

describe('IGN MDT WCS', () => {
  // Recorded 2026-11-26 from the T-342 URL (x 440000–440200, y 4474000–4474200, Elevacion25830_5).
  // Reference stats from an independent raw Int16 read of the strip: min 648, max 656, mean 651.98875.
  const ign = fixture('ign-25830-5-40x40.tif')

  it('decodes the recorded GetCoverage response to 40×40 with the reference stats', async () => {
    const t = await openTiff(bufferSource(ign))
    expect(t.epsg).toBe(25830)
    const w = await readWindow(t, { minX: 440000, maxX: 440200, minY: 4474000, maxY: 4474200 }, 5)
    expect([w.width, w.height]).toEqual([40, 40])
    let min = Infinity, max = -Infinity, sum = 0
    for (const v of w.data) { min = Math.min(min, v); max = Math.max(max, v); sum += v }
    expect(Math.abs(min - 648)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(max - 656)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(sum / 1600 - 651.98875)).toBeLessThanOrEqual(0.5)
  })

  it('own GeoTIFF (EPSG:25830): its own bbox reads, a bbox elsewhere says "does not cover", not "too large"', async () => {
    const user = new UserRasterProvider(new Blob([ign.slice()]))
    const io: ElevIO = { fetch: async () => { throw new Error('no network') } }
    // The fixture's own extent, x 440000–440200, y 4474000–4474200 (Madrid), inset.
    const own = await user.fetchGrid({ bbox4326: [-3.7067, 40.4149, -3.7054, 40.4159], targetCellM: 5 }, io)
    expect(own.provenance.crs).toBe(25830)
    expect(Array.from(own.heights).filter(Number.isNaN).length / own.heights.length).toBeLessThan(0.2)
    // Hotel Vela, Barcelona: a patch-sized bbox at the worker's pixel size.
    await expect(user.fetchGrid({ bbox4326: [2.17, 41.355, 2.21, 41.385], targetCellM: 3.6 }, io))
      .rejects.toThrow(/does not cover/)
  })

  it('builds the T-342 URL format, _5 up to 2 km and _25 above', () => {
    const small = ignWcsRequest([-3.7, 40.41, -3.69, 40.42])
    expect(small.url).toMatch(/^https:\/\/servicios\.idee\.es\/wcs-inspire\/mdt\?SERVICE=WCS&VERSION=2\.0\.1&REQUEST=GetCoverage&COVERAGEID=Elevacion25830_5&SUBSET=x\(\d+,\d+\)&SUBSET=y\(\d+,\d+\)&FORMAT=image\/tiff$/)
    expect(small.resolutionM).toBe(5)
    expect(ignWcsRequest([-3.72, 40.4, -3.69, 40.42]).resolutionM).toBe(25)
    expect(ignWcsRequest([-15.45, 28.1, -15.44, 28.11]).url).toContain('Elevacion4083_5')
  })

  it('takes a sheet of zeros, what the service answers over France and Portugal, for no data', async () => {
    const flat = ign.slice(), t = await openTiff(bufferSource(ign)), im = t.images[0]
    im.offsets.forEach((off, i) => flat.fill(0, off, off + im.counts[i]))
    const io: ElevIO = { fetch: async () => new Response(flat) }
    await expect(new IgnWcsProvider().fetchGrid({ bbox4326: [-3.7068, 40.4148, -3.7053, 40.4159], targetCellM: 5 }, io)).rejects.toThrow(/no data/)
  })

  it('provider returns a grid with full provenance', async () => {
    const io: ElevIO = { fetch: vi.fn(async () => new Response(ign.slice())), now: () => new Date('2026-11-26T00:00:00Z') }
    // A bbox well inside the recorded coverage (UTM 30: 440000–440200 / 4474000–4474200 ≈ 40.415 N, −3.706 E).
    const g = await new IgnWcsProvider().fetchGrid({ bbox4326: [-3.7068, 40.4148, -3.7053, 40.4159], targetCellM: 5 }, io)
    expectProvenance(g)
    expect(g.provenance.label).toBe('official')
    expect(g.provenance.requestUrl).toContain('Elevacion25830_5')
    const vals = Array.from(g.heights).filter((v) => !Number.isNaN(v))
    expect(vals.length).toBeGreaterThan(g.heights.length * 0.9)
    expect(Math.min(...vals)).toBeGreaterThanOrEqual(647.5)
    expect(Math.max(...vals)).toBeLessThanOrEqual(656.5)
  })
})

function expectProvenance(g: HeightGrid): void {
  const p = g.provenance
  for (const k of ['sourceId', 'sourceLabel', 'licence', 'attribution', 'retrievedAt', 'sourceDate', 'method', 'label', 'verticalDatum', 'surface'] as const) {
    expect(p[k], k).toBeTruthy()
  }
  expect(p.resolutionM).toBeGreaterThan(0)
  expect(p.crs).toBeGreaterThan(0)
  expect(Array.isArray(p.limitations)).toBe(true)
  expect(g.heights.length).toBe(g.nx * g.ny)
}

// ── RGB tiles ────────────────────────────────────────────────────────────────

/** A fixed Terrarium tile: heights 0–255·… encoded as R·256 + G + B/256 − 32768. */
function terrariumTile(seed: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(256 * 256 * 4)
  for (let k = 0; k < 256 * 256; k++) {
    const h = 32768 + 50 + ((k * 7 + seed * 13) % 900) / 3
    px[k * 4] = Math.floor(h / 256); px[k * 4 + 1] = Math.floor(h) % 256; px[k * 4 + 2] = Math.floor((h % 1) * 256); px[k * 4 + 3] = 255
  }
  return px
}

describe('RgbTileProvider', () => {
  it('decodes byte-equal to the worker blitHeights loop', async () => {
    const P = 768
    const tiles = new Map<string, Uint8ClampedArray>()
    for (let k = 0; k < 9; k++) tiles.set(demTileUrl(TERRARIUM_SOURCE, 15, 100 + (k % 3), 200 + Math.floor(k / 3)), terrariumTile(k))
    // Reference: the worker's loop, verbatim.
    const ref = new Float32Array(P * P)
    for (let k = 0; k < 9; k++) {
      const col = k % 3, row = Math.floor(k / 3)
      const data = tiles.get(demTileUrl(TERRARIUM_SOURCE, 15, 100 + col, 200 + row))!
      for (let y = 0; y < 256; y++) {
        const src = y * 256 * 4, dst = (row * 256 + y) * P + col * 256
        for (let x = 0; x < 256; x++) { const o = src + x * 4; ref[dst + x] = TERRARIUM_SOURCE.decode(data[o], data[o + 1], data[o + 2], data[o + 3]) }
      }
    }
    const io: ElevIO = { fetch: vi.fn(), decodeImage: async (url) => ({ data: tiles.get(url)!, width: 256, height: 256 }) }
    const got = await buildRgbPatch(TERRARIUM_SOURCE, 101, 201, 15, io)
    expect(Buffer.from(got.buffer).equals(Buffer.from(ref.buffer))).toBe(true)
    const one = new Float32Array(256 * 256)
    decodeRgbTile(tiles.get(demTileUrl(TERRARIUM_SOURCE, 15, 100, 200))!, TERRARIUM_SOURCE, one, 256, 0, 0)
    expect(one[0]).toBe(ref[0])
  })

  it('fetchGrid returns a provenanced grid', async () => {
    const io: ElevIO = { fetch: vi.fn(), decodeImage: async () => ({ data: terrariumTile(1), width: 256, height: 256 }) }
    const g = await new RgbTileProvider(TERRARIUM_SOURCE).fetchGrid({ bbox4326: [2.15, 41.38, 2.16, 41.39], targetCellM: 10 }, io)
    expectProvenance(g)
    expect(g.provenance.label).toBe('dem-derived')
    expect(Array.from(g.heights).every((v) => v >= 49 && v <= 351)).toBe(true)
  })
})

// ── User raster ──────────────────────────────────────────────────────────────

describe('UserRasterProvider', () => {
  it('reads a dropped GeoTIFF in EPSG:4326', async () => {
    const f = writeTiff({ levels: [{ w: 32, h: 32, tile: 16, values: surf(32, 32, () => 42) }], float: true, predictor: 1, deflate: false, epsg: 4326, x0: 2, y0: 42, px: 0.001 })
    const g = await new UserRasterProvider(new Blob([f.buf])).fetchGrid({ bbox4326: [2.005, 41.975, 2.02, 41.99], targetCellM: 100 }, { fetch: vi.fn() })
    expectProvenance(g)
    expect(Array.from(g.heights).every((v) => v === 42)).toBe(true)
  })
})

// ── Registry (Copernicus is PAID, DARK) ──────────────────────────────────────

describe('registry', () => {
  it('has no Copernicus without paid flag AND proxy', () => {
    const has = (o: Parameters<typeof buildRegistry>[0]): boolean => buildRegistry(o).some((p) => p.meta.id === 'copernicus-glo30')
    expect(has({})).toBe(false)
    expect(has({ paidEnabled: true, paidProxyUrl: null })).toBe(false)
    expect(has({ paidEnabled: false, paidProxyUrl: 'https://proxy.example' })).toBe(false)
    expect(has({ paidEnabled: true, paidProxyUrl: 'https://proxy.example' })).toBe(true)
    expect(providerById('copernicus-glo30')).toBeNull()
    expect(selectProvider(40, -3, { explicitId: 'copernicus-glo30' }).meta.id).toBe('ign-mdt')
  })

  it('selects user > IGN (Spain) > Terrarium; explicit overrides', () => {
    expect(selectProvider(40.4, -3.7).meta.id).toBe('ign-mdt')
    expect(selectProvider(48.85, 2.35).meta.id).toBe('terrarium')
    const user = new UserRasterProvider(new Blob([]))
    expect(selectProvider(40.4, -3.7, { user }).meta.id).toBe('user-raster')
    expect(selectProvider(40.4, -3.7, { explicitId: 'terrarium' }).meta.id).toBe('terrarium')
  })

  it('Copernicus provider is tier paid and names GLO-30 tiles', () => {
    const p = new CopernicusProvider('https://proxy.example/')
    expect(p.meta.tier).toBe('paid')
    expect(copernicusTileName(40.4, -3.7)).toBe('Copernicus_DSM_COG_10_N40_00_W004_00_DEM')
    expect(p.urlFor({ bbox4326: [-3.71, 40.41, -3.7, 40.42], targetCellM: 30 })).toBe('https://proxy.example/Copernicus_DSM_COG_10_N40_00_W004_00_DEM/Copernicus_DSM_COG_10_N40_00_W004_00_DEM.tif')
  })
})
