// ─── Catastro BU fetcher (worker side) ───────────────────────────────────────
// Downloads the INSPIRE Buildings of a site from the Catastro WFS, tile by
// tile IN SERIES (≤ 9 tiles of 300 m, T-353 §4 F2), with an abort signal and a
// hard deadline, and caches each parsed tile in IndexedDB. Every failure —
// offline, timeout, malformed — ends the download and returns what arrived:
// Catastro is an enrichment, never a reason to show no city.

import {
  attachParts, catastroGetFeatureUrl, catastroTiles, dedupeById,
  parseCatastroBuildings, parseCatastroParts,
  type Bbox, type CatastroBuilding, type CatastroPart,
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

async function readTile(key: string): Promise<TileData | null> {
  try {
    const db = await openDb()
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key)
      req.onsuccess = () => {
        const hit = req.result as { at: number; data: TileData } | undefined
        resolve(hit && Date.now() - hit.at < CACHE_TTL_MS ? hit.data : null)
      }
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

async function writeTile(key: string, data: TileData): Promise<void> {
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

/**
 * Catastro buildings (with their parts' floors attached) over `bbox`, west,
 * south, east, north, and how the download ended. Never throws; returns what
 * arrived before the deadline.
 */
export async function fetchCatastroWithOutcome(bbox: Bbox, opts: CatastroFetchOptions): Promise<CatastroFetchResult> {
  const f = opts.fetchImpl ?? fetch
  const buildings: CatastroBuilding[][] = []
  const parts: CatastroPart[][] = []
  let answered = 0
  let missed = 0
  let failure: 'timeout' | 'error' | null = null
  for (const tile of catastroTiles(bbox)) {
    if (opts.signal?.aborted || Date.now() >= opts.deadline) { if (answered === 0) failure = 'timeout'; break }
    const key = catastroTileKey(tile)
    let data = await readTile(key)
    if (!data && opts.cacheOnly) { missed++; continue }
    if (!data) {
      const ctrl = new AbortController()
      let timedOut = false
      const onAbort = () => ctrl.abort()
      opts.signal?.addEventListener('abort', onAbort)
      const timer = setTimeout(() => { timedOut = true; ctrl.abort() }, Math.max(0, opts.deadline - Date.now()))
      try {
        // Building and BuildingPart of ONE tile together; tiles stay in series.
        const [b, p] = await Promise.all([
          getText(catastroGetFeatureUrl(tile, 'BU:Building'), ctrl.signal, f),
          getText(catastroGetFeatureUrl(tile, 'BU:BuildingPart'), ctrl.signal, f),
        ])
        data = { buildings: parseCatastroBuildings(b), parts: parseCatastroParts(p) }
        void writeTile(key, data)
      } catch {
        failure = timedOut || Date.now() >= opts.deadline ? 'timeout' : 'error'
        break
      } finally {
        clearTimeout(timer)
        opts.signal?.removeEventListener('abort', onAbort)
      }
    }
    answered++
    buildings.push(data.buildings)
    parts.push(data.parts)
  }
  const out = attachParts(dedupeById(buildings), dedupeById(parts))
  return { buildings: out, outcome: catastroOutcome({ buildings: out.length, answered, failure, missed }) }
}

/** {@link fetchCatastroWithOutcome} without the outcome. */
export async function fetchCatastroBuildings(bbox: Bbox, opts: CatastroFetchOptions): Promise<CatastroBuilding[]> {
  return (await fetchCatastroWithOutcome(bbox, opts)).buildings
}
