// ─── site-report/project-store ────────────────────────────────────────────────
// The site report kept with the local project on this device (IndexedDB, no
// server): the report, the elevation source chosen, the inputs and the
// footprint, keyed by model. Also the in-viewer `Pset_IfcvoSite` overlay per
// GUID (ADR D-343b: never written into the IFC file). Every call degrades to
// "nothing stored" when IndexedDB is unavailable.

import { siteReportPset, validateSiteReport, type SiteReport } from './model'
import { useSitePsetOverlay } from './pset-overlay'

export interface SavedSiteProject {
  /** Model key: file name + IfcSite GUID. */
  key: string
  savedAt: string
  report: SiteReport
  /** Elevation source chosen (a user file cannot be kept: id + name only). */
  dem: { id: string; label?: string } | null
  inputs: { platformZ: number | null; bearingDeg: number; lengthM: number }
  /** Terrain 3D was on when the report was saved. */
  terrainOn?: boolean
  /** The map was showing when the report was saved, and the user has not turned it off since. */
  mapOn?: boolean
}

export interface KvBackend {
  get(key: string): Promise<unknown>
  put(key: string, value: unknown): Promise<void>
  delete(key: string): Promise<void>
}

const DB = 'ifc-site-report'
const STORE = 'projects'

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error('no IndexedDB')); return }
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE) }
    req.onsuccess = () => res(req.result)
    req.onerror = () => rej(req.error)
  })
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode)
    const r = run(t.objectStore(STORE))
    t.oncomplete = () => { db.close(); res(r.result) }
    t.onerror = () => { db.close(); rej(t.error) }
    t.onabort = () => { db.close(); rej(t.error) }
  }))
}

export const indexedDbBackend: KvBackend = {
  get: (k) => tx('readonly', (s) => s.get(k)),
  put: async (k, v) => { await tx('readwrite', (s) => s.put(v, k)) },
  delete: async (k) => { await tx('readwrite', (s) => s.delete(k)) },
}

export function siteProjectKey(modelName: string, siteGuid: string | null): string {
  return `${modelName}::${siteGuid ?? '-'}`
}

export async function saveSiteProject(p: SavedSiteProject, kv: KvBackend = indexedDbBackend): Promise<boolean> {
  try { await kv.put(p.key, JSON.parse(JSON.stringify(p))); return true } catch { return false }
}

/** The saved project for `key`, or null (missing, unreadable or not a valid report). */
export async function loadSiteProject(key: string, kv: KvBackend = indexedDbBackend): Promise<SavedSiteProject | null> {
  try {
    const v = await kv.get(key) as SavedSiteProject | undefined
    if (!v || typeof v !== 'object' || validateSiteReport(v.report).length) return null
    return v
  } catch { return null }
}

/** Remember whether the map is showing for this project (no-op when nothing is stored). */
export async function setSiteProjectMapOn(key: string, on: boolean, kv: KvBackend = indexedDbBackend): Promise<void> {
  const p = await loadSiteProject(key, kv)
  if (p && p.mapOn !== on) await saveSiteProject({ ...p, mapOn: on }, kv)
}

/**
 * Whether a reload should bring the map back by itself: a stored site report
 * that was made on the map, in the full viewer only (never in an embed, in
 * client mode or after a map crash), with the tile consent already given, and
 * the map not already on its way.
 */
export function shouldRestoreSiteMap(c: {
  saved: Pick<SavedSiteProject, 'mapOn'> | null; consentGiven: boolean; mapMode: string
  embedded: boolean; clientMode: boolean; safeMapSession: boolean
  /** iPhone / iPad: a reload may be Safari killing the tab for memory; reopening the map would loop. */
  appleTouch?: boolean
}): boolean {
  return !c.appleTouch && !!c.saved?.mapOn && c.consentGiven && c.mapMode === 'off' && !c.embedded && !c.clientMode && !c.safeMapSession
}

/** GUID of the first IfcSite in a spatial tree. */
export function findSiteGuid(nodes: ReadonlyArray<{ ifcClass: string; globalId?: string; children?: ReadonlyArray<unknown> }>): string | null {
  for (const n of nodes) {
    if (n.ifcClass.toUpperCase() === 'IFCSITE' && n.globalId) return n.globalId
    const c = findSiteGuid((n.children ?? []) as typeof nodes)
    if (c) return c
  }
  return null
}

export async function deleteSiteProject(key: string, kv: KvBackend = indexedDbBackend): Promise<void> {
  try { await kv.delete(key) } catch { /* nothing stored */ }
}

// ── Pset overlay (viewer only) ────────────────────────────────────────────────

/** Show the report's site summary as Pset_IfcvoSite on its IfcSite GUID. */
export function applySitePsetOverlay(r: SiteReport): void {
  const st = useSitePsetOverlay.getState()
  for (const [guid, props] of Object.entries(siteReportPset(r))) st.setForGuid(guid, props)
}
