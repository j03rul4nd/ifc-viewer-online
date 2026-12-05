// ─── Project memory: where snapshots live ────────────────────────────────────
// `HistoryBackend` is the seam between the UI and storage. Today only the
// local backend ships: IndexedDB on this device, no network, works signed out.
// The account sync (T-392a Worker `/account/history`) plugs in as a second
// backend behind HISTORY_SYNC_ENABLED; until that client is on main the flag
// stays off and nothing leaves the browser.

import type { HealthSnapshot } from './snapshot'
import { sameRun } from './snapshot'

export const MAX_SNAPSHOTS_PER_PROJECT = 50
export const MAX_PROJECTS = 20

/** Account sync for history. Off until the T-392a client ships on main. */
export const HISTORY_SYNC_ENABLED = false

export interface HistoryBackend {
  readonly kind: 'local' | 'account'
  list(projectKey: string): Promise<HealthSnapshot[]>
  /** Adds a snapshot and returns the project's history after the write. */
  add(snapshot: HealthSnapshot): Promise<HealthSnapshot[]>
}

/**
 * Contract the account backend will implement (T-392a): GET/POST
 * /account/history, GET /account/history/:projectKey. Kept as a type so the
 * UI does not change when it lands.
 */
export interface AccountHistoryClient {
  listHistory(projectKey: string): Promise<HealthSnapshot[]>
  postSnapshot(snapshot: HealthSnapshot): Promise<void>
}

export function accountBackend(client: AccountHistoryClient): HistoryBackend {
  return {
    kind: 'account',
    list: (k) => client.listHistory(k),
    async add(s) {
      await client.postSnapshot(s)
      return client.listHistory(s.projectKey)
    },
  }
}

/** Pure merge used by every backend: dedupe repeats, cap, oldest first. */
export function appendSnapshot(history: readonly HealthSnapshot[], s: HealthSnapshot): HealthSnapshot[] {
  const sorted = [...history].sort((a, b) => a.ts - b.ts)
  const last = sorted[sorted.length - 1]
  if (last && sameRun(last, s)) sorted[sorted.length - 1] = s
  else sorted.push(s)
  return sorted.slice(-MAX_SNAPSHOTS_PER_PROJECT)
}

// ── Local backend ─────────────────────────────────────────────────────────────

interface ProjectRecord { projectKey: string; updatedAt: number; snapshots: HealthSnapshot[] }

const DB_NAME = 'ifcv-project-memory'
const STORE = 'projects'

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'projectKey' }) }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch { resolve(null) }
  })
}

function reqP<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
}

export function localBackend(): HistoryBackend {
  const memory = new Map<string, ProjectRecord>()
  let dbP: Promise<IDBDatabase | null> | null = null
  const db = () => (dbP ??= openDb())

  async function read(key: string): Promise<ProjectRecord | undefined> {
    const d = await db()
    if (!d) return memory.get(key)
    try { return await reqP(d.transaction(STORE).objectStore(STORE).get(key)) as ProjectRecord | undefined }
    catch { return memory.get(key) }
  }

  async function write(rec: ProjectRecord): Promise<void> {
    memory.set(rec.projectKey, rec)
    const d = await db()
    if (!d) return
    try {
      const os = d.transaction(STORE, 'readwrite').objectStore(STORE)
      await reqP(os.put(rec))
      const all = await reqP(os.getAll()) as ProjectRecord[]
      if (all.length > MAX_PROJECTS) {
        const os2 = d.transaction(STORE, 'readwrite').objectStore(STORE)
        all.sort((a, b) => a.updatedAt - b.updatedAt).slice(0, all.length - MAX_PROJECTS)
          .forEach((r) => os2.delete(r.projectKey))
      }
    } catch { /* quota / private mode: memory copy still serves this session */ }
  }

  return {
    kind: 'local',
    async list(key) { return (await read(key))?.snapshots ?? [] },
    async add(s) {
      const prev = (await read(s.projectKey))?.snapshots ?? []
      const snapshots = appendSnapshot(prev, s)
      await write({ projectKey: s.projectKey, updatedAt: s.ts, snapshots })
      return snapshots
    },
  }
}
