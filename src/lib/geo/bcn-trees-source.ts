// Barcelona street-tree inventory: download + cache (FUSION F5). Worker-side.
//
// Measured 2026-11-30 (desktop, fibre): the CSV is 43 283 049 bytes, 145 586
// rows, fetched in ~4.3 s; Last-Modified 2026-11-24; ACAO *. No CKAN
// datastore (datastore_active=false), so no bbox query exists: the body is
// streamed through `createBcnTreeFilter` chunk by chunk and never held whole.
// Only the trees of the site box are cached, in IndexedDB, for 30 days.
//
// Low-memory phones do not start the 43 MB download (`allowDownload: false`):
// they use a cached area if there is one and otherwise go without — the
// seeded canopy still fills the parks, marked procedural.

import { BCN_ARBRAT_URL, createBcnTreeFilter, type Bbox, type BcnTree } from './bcn-trees'

const DB_NAME = 'ifc-bcn-trees'
const STORE = 'areas'
export const BCN_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000

export interface BcnTreesResult {
  trees: BcnTree[]
  /** Dataset date (Last-Modified of the CSV), ISO day. */
  sourceDate?: string
  fromCache: boolean
}

export function bcnCacheKey(b: Bbox): string {
  return [b.south, b.west, b.north, b.east].map((v) => v.toFixed(4)).join(',')
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

interface CacheEntry { at: number; sourceDate?: string; trees: BcnTree[] }

async function readCache(key: string, now: number): Promise<CacheEntry | null> {
  try {
    if (typeof indexedDB === 'undefined') return null
    const db = await openDb()
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key)
      req.onsuccess = () => {
        const hit = req.result as CacheEntry | undefined
        resolve(hit && now - hit.at < BCN_CACHE_TTL_MS ? hit : null)
      }
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

async function writeCache(key: string, entry: CacheEntry): Promise<void> {
  try {
    if (typeof indexedDB === 'undefined') return
    const db = await openDb()
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(entry, key)
  } catch {
    // Quota or private mode: the next visit downloads again.
  }
}

function isoDay(httpDate: string | null): string | undefined {
  if (!httpDate) return undefined
  const t = Date.parse(httpDate)
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : undefined
}

/** Stream the CSV and keep the rows in `box`. Exported for tests (fetch injectable). */
export async function streamBcnTrees(
  box: Bbox,
  opts: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {},
): Promise<{ trees: BcnTree[]; sourceDate?: string; rows: number }> {
  const res = await (opts.fetchImpl ?? fetch)(BCN_ARBRAT_URL, { signal: opts.signal })
  if (!res.ok || !res.body) throw new Error(`BCN arbrat HTTP ${res.status}`)
  const filter = createBcnTreeFilter(box)
  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    filter.push(decoder.decode(value, { stream: true }))
  }
  filter.push(decoder.decode())
  const trees = filter.end()
  return { trees, sourceDate: isoDay(res.headers.get('last-modified')), rows: filter.rows }
}

/**
 * The inventory trees of `box`: cache first, else (if allowed) the streamed
 * download, cached for next time. Never throws — no trees is a valid answer.
 */
export async function fetchBcnTrees(
  box: Bbox,
  opts: { allowDownload: boolean; deadline?: number; fetchImpl?: typeof fetch; now?: number },
): Promise<BcnTreesResult> {
  const key = bcnCacheKey(box)
  const hit = await readCache(key, opts.now ?? Date.now())
  if (hit) return { trees: hit.trees, sourceDate: hit.sourceDate, fromCache: true }
  if (!opts.allowDownload) return { trees: [], fromCache: false }
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = opts.deadline && ctl
    ? setTimeout(() => ctl.abort(), Math.max(0, opts.deadline - Date.now()))
    : null
  try {
    const r = await streamBcnTrees(box, { fetchImpl: opts.fetchImpl, signal: ctl?.signal })
    void writeCache(key, { at: Date.now(), sourceDate: r.sourceDate, trees: r.trees })
    return { trees: r.trees, sourceDate: r.sourceDate, fromCache: false }
  } catch {
    return { trees: [], fromCache: false }
  } finally {
    if (timer) clearTimeout(timer)
  }
}
