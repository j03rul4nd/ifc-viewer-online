// ─── Where workspace projects live ───────────────────────────────────────────
// Projects and deliveries in localStorage (small, read at once), the issues of
// each delivery in IndexedDB (thousands, read when two are compared), and the
// IFC file in Files, so a model is kept once. All on this device.

import { useMemo, useSyncExternalStore } from 'react'
import { addFile, ensurePath, emptyState, newId, type CdeFile } from '../cde/model'
import { localCdeStore, type CdeStore } from '../cde/store'
import { saveText } from '../keep/keep'
import { readProjects, type Project, type StoredIssue, isRequirement } from './model'

const KEY = 'ifc:workspace-projects:v1'
const DB = 'ifc-workspace-projects', OS = 'issues'

// ── Projects ──────────────────────────────────────────────────────────────────

let cache: { raw: string | null; list: Project[] } | null = null
const subs = new Set<() => void>()

function read(): Project[] {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { return cache?.list ?? [] }
  if (cache && cache.raw === raw) return cache.list
  let list: Project[] = []
  try { list = raw ? readProjects(JSON.parse(raw)) : [] } catch { /* unreadable: start empty, and saving puts the text apart (../keep) */ }
  cache = { raw, list }
  return list
}

export const loadProjects = (): Project[] => read()

/**
 * Applies a change to what is stored NOW, not to what a screen loaded a minute
 * ago: a check takes a while and another tab may have saved meanwhile.
 * False = it could not be saved (storage full or blocked) and nothing changed.
 */
export function changeProjects(f: (list: Project[]) => Project[]): boolean {
  const list = f(read())
  const raw = JSON.stringify({ v: 1, projects: list })
  try { saveText(KEY, raw) } catch { return false }
  cache = { raw, list }
  subs.forEach((s) => s())
  return true
}

function subscribe(cb: () => void): () => void {
  subs.add(cb)
  const other = (e: StorageEvent): void => { if (e.key === KEY || e.key === null) cb() }
  addEventListener('storage', other)
  return () => { subs.delete(cb); removeEventListener('storage', other) }
}
/** For what is not a screen. */
export const onProjects = subscribe
const NONE: Project[] = []
export const useProjects = (): Project[] => useSyncExternalStore(subscribe, read, () => NONE)
/** Without the example: what is counted, measured or warned about is only the person's own work. */
export function useOwnProjects(): Project[] { const all = useProjects(); return useMemo(() => (all.some((p) => p.example) ? all.filter((p) => !p.example) : all), [all]) }

// ── Issues of each delivery ───────────────────────────────────────────────────

function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS) }
      r.onsuccess = () => res(r.result)
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}

/** `ok` is false when it could not be read, or nothing was written. */
async function run<T>(mode: IDBTransactionMode, f: (os: IDBObjectStore) => IDBRequest | void): Promise<{ ok: boolean; value: T | null }> {
  const d = await db()
  if (!d) return { ok: false, value: null }
  return new Promise((res) => {
    const end = (ok: boolean, value: T | null = null): void => { d.close(); res({ ok, value }) }
    try {
      const t = d.transaction(OS, mode), req = f(t.objectStore(OS))
      t.oncomplete = () => end(true, req ? ((req.result as T) ?? null) : null)
      t.onerror = t.onabort = () => end(false)
    } catch { end(false) }
  })
}

/** False = they are not saved: no room, or no storage. */
export const putIssues = async (deliveryId: string, issues: StoredIssue[]): Promise<boolean> => (await run('readwrite', (os) => os.put(issues, deliveryId))).ok
/** Null when they are not on this device (cleared storage): say so, never show "no changes". */
export const getFindings = (deliveryId: string): Promise<StoredIssue[] | null> => run<StoredIssue[]>('readonly', (os) => os.get(deliveryId)).then((r) => r.value)
/** The deliveries whose problems are here, without reading them. Null when it cannot be known. */
export async function withFindings(): Promise<ReadonlySet<string> | null> { const { ok, value } = await run<IDBValidKey[]>('readonly', (os) => os.getAllKeys()); return ok ? new Set((value ?? []).map(String)) : null }
/** The same without what the IDS found: what the score and the comparisons count. */
export const getIssues = async (deliveryId: string): Promise<StoredIssue[] | null> => (await getFindings(deliveryId))?.filter((i) => !isRequirement(i.r)) ?? null
/** With the ones of its earlier checks (./model, pastFindings). */
export const dropIssues = (ids: string[]): Promise<unknown> => (ids.length ? run('readwrite', (os) => {
  ids.forEach((id) => os.delete(id))
  const all = os.getAllKeys(); all.onsuccess = () => { for (const k of all.result) if (typeof k === 'string' && ids.some((id) => k.startsWith(`${id}~`))) os.delete(k) }
}) : Promise.resolve())

/** One list alone: the version keeps the others. */
export const dropFindings = (key: string): Promise<unknown> => run('readwrite', (os) => { os.delete(key) })

// ── The file itself, kept in Files ────────────────────────────────────────────

/**
 * Saves the IFC in Files, in a folder named after the project. Undefined when this device could not keep it.
 * The contents first, which take a while, and then its place in the tree as it is at that moment: read before,
 * a file that another tab was keeping meanwhile went out of it.
 */
export async function keepFile(project: Pick<Project, 'name'>, file: File, by: string, store: CdeStore = localCdeStore): Promise<string | undefined> {
  try {
    const id = newId('f')
    await store.putBlob(id, file)
    if (!(await store.getBlob(id))) return undefined
    const state = (await store.load()) ?? emptyState(), [withDir, dir] = ensurePath(state, null, [project.name.replace(/[\\/]/g, '-')])
    await store.save(addFile(withDir, dir, { name: file.name, size: file.size, by, id })[0], state)
    // The tree may not have fitted although the file did: then nobody would find it.
    if ((await store.load())?.nodes[id]) return id
    await store.deleteBlobs([id])
    return undefined
  } catch { return undefined }
}

/** The entry in Files, or null when it was deleted there or its contents are not in this browser. */
export async function keptFile(id: string | undefined, store: CdeStore = localCdeStore): Promise<CdeFile | null> {
  const n = id ? (await store.load())?.nodes[id] : undefined
  return n?.kind === 'file' && (await store.getBlob(n.id)) ? n : null
}
