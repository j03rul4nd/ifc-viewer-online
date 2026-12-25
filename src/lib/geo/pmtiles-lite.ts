// ─── A small reader for one PMTiles archive ──────────────────────────────────
// Reads tiles out of a remote PMTiles v3 file with HTTP ranges: the header and
// the root directory in one request, a leaf directory or two, then the tiles,
// neighbours in the file asked for together. Only what this app needs.
// Format: https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md

const HEADER = 127, ROOT = 16384
/** Tiles closer than this in the file come in one request. */
const JOIN_GAP = 48 * 1024

export interface PmEntry { id: number; offset: number; length: number; run: number }
export interface PmHeader { root: [number, number]; leaves: number; tiles: number; gzipDirs: boolean; gzipTiles: boolean; minZoom: number; maxZoom: number }

/** Number of a tile along the Hilbert curve of every zoom, as the format counts them. */
export function tileId(z: number, x: number, y: number): number {
  let id = 0
  for (let i = 0; i < z; i++) id += 4 ** i
  let tx = x, ty = y
  for (let s = 2 ** (z - 1); s >= 1; s /= 2) {
    const rx = tx % (2 * s) >= s ? 1 : 0, ry = ty % (2 * s) >= s ? 1 : 0
    id += s * s * ((3 * rx) ^ ry)
    tx %= s; ty %= s
    if (ry === 0) { if (rx === 1) { tx = s - 1 - tx; ty = s - 1 - ty } [tx, ty] = [ty, tx] }
  }
  return id
}

export function readHeader(b: Uint8Array): PmHeader {
  if (b.length < HEADER || String.fromCharCode(...b.subarray(0, 7)) !== 'PMTiles' || b[7] !== 3) throw new Error('not a PMTiles v3 archive')
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const u = (at: number): number => Number(v.getBigUint64(at, true))
  // Compression: 1 none, 2 gzip. Others are refused by whoever unpacks.
  if (b[97] > 2 || b[98] > 2) throw new Error('unsupported compression')
  return { root: [u(8), u(16)], leaves: u(40), tiles: u(56), gzipDirs: b[97] === 2, gzipTiles: b[98] === 2, minZoom: b[100], maxZoom: b[101] }
}

export function readDirectory(b: Uint8Array): PmEntry[] {
  let at = 0
  const varint = (): number => {
    let r = 0, m = 1
    for (;;) {
      if (at >= b.length) throw new Error('directory cut short')
      const c = b[at++]; r += (c & 127) * m
      if (c < 128) return r
      m *= 128
    }
  }
  const n = varint(), out: PmEntry[] = []
  let id = 0
  for (let i = 0; i < n; i++) out.push({ id: (id += varint()), offset: 0, length: 0, run: 0 })
  for (const e of out) e.run = varint()
  for (const e of out) e.length = varint()
  for (let i = 0; i < n; i++) { const o = varint(); out[i].offset = o === 0 && i > 0 ? out[i - 1].offset + out[i - 1].length : o - 1 }
  return out
}

/** The entry that holds a tile, or the leaf directory where it is looked for next. */
export function findEntry(dir: ReadonlyArray<PmEntry>, id: number): PmEntry | null {
  let lo = 0, hi = dir.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (dir[mid].id <= id) lo = mid + 1; else hi = mid - 1
  }
  const e = dir[hi]
  return e && (e.run === 0 || id - e.id < e.run) ? e : null
}

/** Pieces of the file, joined where they lie side by side. */
export function joinRanges<T extends { offset: number; length: number }>(parts: ReadonlyArray<T>, gap = JOIN_GAP): Array<{ offset: number; length: number; parts: T[] }> {
  const out: Array<{ offset: number; length: number; parts: T[] }> = []
  for (const p of [...parts].sort((a, b) => a.offset - b.offset)) {
    const last = out[out.length - 1]
    if (last && p.offset - (last.offset + last.length) <= gap) { last.length = Math.max(last.length, p.offset + p.length - last.offset); last.parts.push(p) }
    else out.push({ offset: p.offset, length: p.length, parts: [p] })
  }
  return out
}

export async function gunzip(b: Uint8Array): Promise<Uint8Array> {
  const stream = new Response(b as BodyInit).body!.pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export interface PmTile { z: number; x: number; y: number }

/** The tiles asked for, unpacked. One that the archive does not hold is left out. */
export async function readTiles(url: string, tiles: ReadonlyArray<PmTile>, opts: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {}): Promise<Array<{ tile: PmTile; data: Uint8Array }>> {
  const f = opts.fetchImpl ?? fetch
  const range = async (offset: number, length: number): Promise<Uint8Array> => {
    const stop = new AbortController(), pass = (): void => stop.abort()
    opts.signal?.addEventListener('abort', pass)
    try {
      const res = await f(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` }, signal: stop.signal })
      // A server that ignores the range would send the whole archive: gigabytes.
      if (res.status !== 206) { stop.abort(); throw new Error(`range refused: HTTP ${res.status}`) }
      return new Uint8Array(await res.arrayBuffer())
    } finally { opts.signal?.removeEventListener('abort', pass) }
  }
  const first = await range(0, ROOT), h = readHeader(first)
  const dirOf = async (raw: Uint8Array): Promise<PmEntry[]> => readDirectory(h.gzipDirs ? await gunzip(raw) : raw)
  const root = await dirOf(h.root[0] + h.root[1] <= first.length ? first.subarray(h.root[0], h.root[0] + h.root[1]) : await range(...h.root))

  let open = tiles.map((tile) => ({ tile, id: tileId(tile.z, tile.x, tile.y), dir: root }))
  const found: Array<{ tile: PmTile; offset: number; length: number }> = []
  for (let depth = 0; depth < 4 && open.length; depth++) {
    const leaves = new Map<number, { entry: PmEntry; list: typeof open }>()
    for (const o of open) {
      const e = findEntry(o.dir, o.id)
      if (!e) continue
      if (e.run > 0) { found.push({ tile: o.tile, offset: h.tiles + e.offset, length: e.length }); continue }
      const l = leaves.get(e.offset)
      if (l) l.list.push(o); else leaves.set(e.offset, { entry: e, list: [o] })
    }
    open = (await Promise.all([...leaves.values()].map(async ({ entry, list }) => {
      const dir = await dirOf(await range(h.leaves + entry.offset, entry.length))
      return list.map((o) => ({ ...o, dir }))
    }))).flat()
  }
  const got = await Promise.all(joinRanges(found).map(async (r) => {
    const raw = await range(r.offset, r.length)
    return Promise.all(r.parts.map(async (p) => {
      const at = p.offset - r.offset, bytes = raw.slice(at, at + p.length)
      return { tile: p.tile, data: h.gzipTiles ? await gunzip(bytes) : bytes }
    }))
  }))
  return got.flat()
}
