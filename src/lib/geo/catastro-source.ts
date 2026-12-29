// ─── Catastro BU fetcher (worker side) ───────────────────────────────────────
// Downloads the INSPIRE Buildings of a site from the Catastro WFS, two tiles
// at a time and the nearest first (≤ 9 tiles of 300 m, T-353 §4 F2), with an
// abort signal and a hard deadline, and caches each parsed tile in IndexedDB.
// It began at a corner and stopped at the first silence: an estate the map
// hardly knows was left without its houses. A tile that fails is left out and
// the rest goes on. Catastro is an enrichment, never a reason to show no city.

import {
  attachParts, catastroGetFeatureUrl, catastroTiles, dedupeById,
  parseCatastroBuildings, parseCatastroParcels, parseCatastroParts, parseCatastroPools,
  type Bbox, type CatastroBuilding, type CatastroParcel, type CatastroPart, type CatastroPool,
} from './catastro-buildings'

const DB_NAME = 'ifc-catastro-cache'
const STORE = 'tiles'
/** The cadastre changes slowly; a month keeps the service unloaded. */
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000

interface TileData { buildings: CatastroBuilding[]; parts: CatastroPart[] }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function readTile<T = TileData>(key: string): Promise<T | null> {
  try {
    const db = await openDb()
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key)
      req.onsuccess = () => {
        const hit = req.result as { at: number; data: T } | undefined
        resolve(hit && Date.now() - hit.at < CACHE_TTL_MS ? hit.data : null)
      }
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

async function writeTile(key: string, data: unknown): Promise<void> {
  try {
    const db = await openDb()
    db.transaction(STORE, 'readwrite').objectStore(STORE).put({ at: Date.now(), data }, key)
  } catch {
    // Quota or private mode: the next visit downloads again.
  }
}

/** Cache key per tile, rounded to ~1 m so the same site hits. */
export function catastroTileKey(tile: Bbox): string {
  return tile.map((v) => v.toFixed(5)).join(',')
}

export interface CatastroFetchOptions {
  /** Absolute `Date.now()` after which no new request starts and the open one is aborted. */
  deadline: number
  signal?: AbortSignal
  fetchImpl?: typeof fetch
  /** Offline profile (T-359a): read cached tiles only, never request a missing one. */
  cacheOnly?: boolean
  /** Called after each tile that brought buildings; the argument gives all of them so far. */
  onProgress?: (soFar: () => CatastroBuilding[]) => void
  /** These tiles instead of the ones of the box. */
  tiles?: Bbox[]
}

async function getText(url: string, signal: AbortSignal, f: typeof fetch): Promise<string> {
  const res = await f(url, { signal })
  if (!res.ok) throw new Error(`Catastro HTTP ${res.status}`)
  // The service answers ISO-8859-1 with `application/x-unknown`.
  return new TextDecoder('iso-8859-1').decode(await res.arrayBuffer())
}

/**
 * How a Catastro download ended (T-361). The panel names it: a source the
 * plan admitted must either arrive or say why it did not.
 * - `ok`: buildings arrived (possibly only some tiles).
 * - `empty`: the service answered and has no buildings here.
 * - `timeout`: the budget ran out before any tile answered.
 * - `error`: the service failed (HTTP, network, malformed) before any tile.
 * - `no-cache`: offline profile and no tile cached.
 */
export type CatastroOutcome = 'ok' | 'empty' | 'timeout' | 'error' | 'no-cache'

/** Status the host shows: an outcome, `pending` while the late pass runs, or `off`. */
export type CatastroStatus = CatastroOutcome | 'pending' | 'off'

export interface CatastroFetchResult { buildings: CatastroBuilding[]; outcome: CatastroOutcome }

/** The outcome from what happened to the tiles. Pure. */
export function catastroOutcome(r: { buildings: number; answered: number; failure: 'timeout' | 'error' | null; missed: number }): CatastroOutcome {
  if (r.buildings > 0) return 'ok'
  if (r.answered > 0 && !r.failure) return 'empty'
  if (r.failure) return r.failure
  if (r.missed > 0) return 'no-cache'
  return r.answered > 0 ? 'empty' : 'timeout'
}

/** Tiles asked for at once. The service takes about ten seconds each, whatever their size. */
const LANES = 2
/** One tile that answers nothing for this long is left; the others go on. */
const TILE_TIMEOUT_MS = 25_000
/** After this many tiles in a row without an answer the service is down. */
const GIVE_UP_AFTER = 2

interface TileRun<T> { cached(tile: Bbox): Promise<T | null>; ask(tile: Bbox, signal: AbortSignal): Promise<T>; keep(tile: Bbox, data: T): void; got(data: T): void }

/** Every tile, nearest first, until the deadline: what fails is left out, never the end of the rest. */
async function eachTile<T>(tiles: Bbox[], opts: CatastroFetchOptions, run: TileRun<T>): Promise<{ answered: number; missed: number; failure: 'timeout' | 'error' | null }> {
  const queue = [...tiles]
  let answered = 0, missed = 0, bad = 0
  let failure: 'timeout' | 'error' | null = null
  const lane = async (): Promise<void> => {
    for (let tile = queue.shift(); tile; tile = queue.shift()) {
      if (opts.signal?.aborted || Date.now() >= opts.deadline) { failure = 'timeout'; return }
      if (bad >= GIVE_UP_AFTER) return
      let data = await run.cached(tile)
      if (!data && opts.cacheOnly) { missed++; continue }
      if (!data) {
        const ctrl = new AbortController()
        let timedOut = false
        const onAbort = (): void => ctrl.abort()
        opts.signal?.addEventListener('abort', onAbort)
        const timer = setTimeout(() => { timedOut = true; ctrl.abort() }, Math.max(0, Math.min(TILE_TIMEOUT_MS, opts.deadline - Date.now())))
        try {
          data = await run.ask(tile, ctrl.signal)
          run.keep(tile, data)
          bad = 0
        } catch {
          failure = timedOut || Date.now() >= opts.deadline ? 'timeout' : 'error'
          bad++
          continue
        } finally {
          clearTimeout(timer)
          opts.signal?.removeEventListener('abort', onAbort)
        }
      }
      answered++
      run.got(data)
    }
  }
  await Promise.all(Array.from({ length: Math.min(LANES, tiles.length) }, lane))
  return { answered, missed, failure }
}

/**
 * Catastro buildings (with their parts' floors attached) over `bbox`, west,
 * south, east, north, and how the download ended. Never throws; returns what
 * arrived before the deadline, and says it tile by tile to `onProgress`.
 */
export async function fetchCatastroWithOutcome(bbox: Bbox, opts: CatastroFetchOptions): Promise<CatastroFetchResult> {
  const f = opts.fetchImpl ?? fetch
  const buildings: CatastroBuilding[][] = []
  const parts: CatastroPart[][] = []
  const all = (): CatastroBuilding[] => attachParts(dedupeById(buildings), dedupeById(parts))
  const r = await eachTile<TileData>(opts.tiles ?? catastroTiles(bbox), opts, {
    cached: (tile) => readTile(catastroTileKey(tile)),
    ask: async (tile, signal) => {
      // Building and BuildingPart of one tile together.
      const [b, p] = await Promise.all([
        getText(catastroGetFeatureUrl(tile, 'BU:Building'), signal, f),
        getText(catastroGetFeatureUrl(tile, 'BU:BuildingPart'), signal, f),
      ])
      return { buildings: parseCatastroBuildings(b), parts: parseCatastroParts(p) }
    },
    keep: (tile, data) => { void writeTile(catastroTileKey(tile), data) },
    got: (data) => {
      buildings.push(data.buildings)
      parts.push(data.parts)
      if (data.buildings.length > 0) opts.onProgress?.(all)
    },
  })
  const out = all()
  return { buildings: out, outcome: catastroOutcome({ buildings: out.length, ...r }) }
}

/** Plots and pools round the houses of an estate. */
export interface CatastroPlots { parcels: CatastroParcel[]; pools: CatastroPool[] }

/**
 * The tiles where houses stand in gardens: several small, low buildings on ground
 * that is mostly free. A city block has no garden to draw, and is not asked for.
 */
export function estateTiles(tiles: Bbox[], buildings: ReadonlyArray<CatastroBuilding>): Bbox[] {
  return tiles.filter((t) => {
    const kx = 111_320 * Math.cos(((t[1] + t[3]) / 2) * Math.PI / 180), ky = 111_132
    let houses = 0, built = 0
    for (const b of buildings) {
      const lat = b.ring.reduce((s, p) => s + p.lat, 0) / b.ring.length, lon = b.ring.reduce((s, p) => s + p.lon, 0) / b.ring.length
      if (lon < t[0] || lon > t[2] || lat < t[1] || lat > t[3]) continue
      let a = 0
      b.ring.forEach((p, i) => { const q = b.ring[(i + 1) % b.ring.length]; a += (p.lon - lon) * (q.lat - lat) - (q.lon - lon) * (p.lat - lat) })
      const m2 = Math.abs(a / 2) * kx * ky
      built += m2
      if (m2 > 45 && m2 < 500 && (b.floorsAboveGround ?? 1) <= 3) houses++
    }
    return houses >= 6 && built < 0.35 * (t[2] - t[0]) * kx * (t[3] - t[1]) * ky
  })
}

/**
 * The ring of tiles round the ones of `bbox`, on the same grid. An estate goes on
 * for a kilometre and OpenStreetMap often has none of its houses; asked for last.
 */
export function ringTiles(bbox: Bbox, halfM: number): Bbox[] {
  const inner = catastroTiles(bbox), [t] = inner
  if (!t) return []
  const dx = t[2] - t[0], dy = t[3] - t[1], cx = (bbox[0] + bbox[2]) / 2, cy = (bbox[1] + bbox[3]) / 2
  const kx = 111_320 * Math.cos(cy * Math.PI / 180), ky = 111_132, out: Bbox[] = []
  const nx = Math.ceil(halfM / (dx * kx)) + 1, ny = Math.ceil(halfM / (dy * ky)) + 1
  for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
    const w = t[0] + i * dx, s = t[1] + j * dy, mx = w + dx / 2, my = s + dy / 2
    if (Math.abs(mx - cx) * kx > halfM || Math.abs(my - cy) * ky > halfM) continue
    if (inner.some((v) => mx > v[0] && mx < v[2] && my > v[1] && my < v[3])) continue
    out.push([w, s, w + dx, s + dy])
  }
  const far = (v: Bbox): number => Math.hypot(((v[0] + v[2]) / 2 - cx) * kx, ((v[1] + v[3]) / 2 - cy) * ky)
  return out.sort((a, b) => far(a) - far(b)).slice(0, RING_MAX_TILES)
}
const RING_MAX_TILES = 16

/** Plots and pools of the given tiles. Never throws: what does not come is not drawn. */
export async function fetchCatastroPlots(tiles: Bbox[], opts: CatastroFetchOptions): Promise<CatastroPlots> {
  const f = opts.fetchImpl ?? fetch
  const parcels: CatastroParcel[][] = [], pools: CatastroPool[][] = []
  const key = (tile: Bbox): string => `plots:${catastroTileKey(tile)}`
  await eachTile<CatastroPlots>(tiles, opts, {
    cached: (tile) => readTile<CatastroPlots>(key(tile)),
    ask: async (tile, signal) => {
      const [p, o] = await Promise.all([
        getText(catastroGetFeatureUrl(tile, 'CP:CadastralParcel'), signal, f),
        getText(catastroGetFeatureUrl(tile, 'BU:OtherConstruction'), signal, f),
      ])
      return { parcels: parseCatastroParcels(p), pools: parseCatastroPools(o) }
    },
    keep: (tile, data) => { void writeTile(key(tile), data) },
    got: (data) => { parcels.push(data.parcels); pools.push(data.pools) },
  })
  return { parcels: dedupeById(parcels), pools: dedupeById(pools) }
}

/** {@link fetchCatastroWithOutcome} without the outcome. */
export async function fetchCatastroBuildings(bbox: Bbox, opts: CatastroFetchOptions): Promise<CatastroBuilding[]> {
  return (await fetchCatastroWithOutcome(bbox, opts)).buildings
}
