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
 * Catastro buildings (with their parts' floors attached) over `bbox`, west,
 * south, east, north. Never throws; returns what arrived before the deadline.
 */
export async function fetchCatastroBuildings(bbox: Bbox, opts: CatastroFetchOptions): Promise<CatastroBuilding[]> {
  const f = opts.fetchImpl ?? fetch
  const buildings: CatastroBuilding[][] = []
  const parts: CatastroPart[][] = []
  for (const tile of catastroTiles(bbox)) {
    if (opts.signal?.aborted || Date.now() >= opts.deadline) break
    const key = catastroTileKey(tile)
    let data = await readTile(key)
    if (!data && opts.cacheOnly) continue
    if (!data) {
      const ctrl = new AbortController()
      const onAbort = () => ctrl.abort()
      opts.signal?.addEventListener('abort', onAbort)
      const timer = setTimeout(onAbort, Math.max(0, opts.deadline - Date.now()))
      try {
        // Building and BuildingPart of ONE tile together; tiles stay in series.
        const [b, p] = await Promise.all([
          getText(catastroGetFeatureUrl(tile, 'BU:Building'), ctrl.signal, f),
          getText(catastroGetFeatureUrl(tile, 'BU:BuildingPart'), ctrl.signal, f),
        ])
        data = { buildings: parseCatastroBuildings(b), parts: parseCatastroParts(p) }
        void writeTile(key, data)
      } catch {
        break
      } finally {
        clearTimeout(timer)
        opts.signal?.removeEventListener('abort', onAbort)
      }
    }
    buildings.push(data.buildings)
    parts.push(data.parts)
  }
  return attachParts(dedupeById(buildings), dedupeById(parts))
}
