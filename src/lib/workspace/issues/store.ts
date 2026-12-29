// ─── Where workspace issues live ─────────────────────────────────────────────
// IndexedDB on this device, one record per issue, with the pictures of the
// saved views apart (they are large and only read one at a time). A change is
// one transaction over what is stored NOW, so two tabs never undo each other.

import { useSyncExternalStore } from 'react'
import { MAX_ISSUES, readIssue, type Issue } from './model'

const DB = 'ifc-workspace-issues', OS = 'issues', PICS = 'pictures', META = 'meta'

let list: Issue[] | null = null
let broken = false
let channel: BroadcastChannel | null = null
const subs = new Set<() => void>()
const tell = (): void => subs.forEach((s) => s())
/** The other tabs, also when no screen of this one shows issues: a round being prepared changes them too. */
function others(): void {
  if (typeof BroadcastChannel === 'undefined') return
  const c = channel ?? new BroadcastChannel(DB)
  c.postMessage('changed')
  if (c !== channel) c.close()
}

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS, { keyPath: 'guid' }); r.result.createObjectStore(PICS); r.result.createObjectStore(META) }
      r.onsuccess = () => res(r.result)
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}

const sorted = (v: unknown[]): Issue[] => v.flatMap((x) => readIssue(x) ?? []).sort((a, b) => a.n - b.n)

/** As they are stored now. Null when they cannot be read. */
async function read(): Promise<Issue[] | null> {
  const d = await open()
  if (!d) { broken = true; return null }
  return new Promise((res) => {
    const t = d.transaction(OS), r = t.objectStore(OS).getAll()
    t.oncomplete = () => { d.close(); broken = false; res(sorted(r.result)) }
    t.onerror = t.onabort = () => { d.close(); broken = true; res(null) }
  })
}
/** Null when this browser does not let us read them, which is not "there are none". */
export const storedIssues = (): Promise<Issue[] | null> => (typeof indexedDB === 'undefined' ? Promise.resolve([]) : read())
async function load(): Promise<void> { list = (await read()) ?? list ?? []; tell() }

export interface Change { issues: Issue[]; pictures?: Record<string, string> }

/**
 * `f` gets the stored issues and a way to take the next number, which is never
 * used twice, not even after deleting. False = not saved, nothing changed.
 */
export async function changeIssues(f: (l: Issue[], next: () => number) => Change): Promise<boolean> {
  const d = await open()
  if (!d) return false
  return new Promise((res) => {
    let after: Issue[] | null = null
    const t = d.transaction([OS, PICS, META], 'readwrite')
    const os = t.objectStore(OS), pics = t.objectStore(PICS), meta = t.objectStore(META)
    const all = os.getAll(), last = meta.get('last')
    last.onsuccess = () => {
      try {
        const before = sorted(all.result)
        let n = Math.max(Number(last.result) || 0, ...before.map((i) => i.n))
        const c = f(before, () => ++n)
        if (c.issues.length > MAX_ISSUES) { t.abort(); return }
        const was = new Map(before.map((i) => [i.guid, i])), keep = new Set(c.issues.map((i) => i.guid))
        for (const i of c.issues) if (was.get(i.guid) !== i) os.put(i)
        for (const i of before) if (!keep.has(i.guid)) os.delete(i.guid)
        // Pictures of views that are gone go with them.
        const views = new Set(c.issues.flatMap((i) => i.viewpoints.map((v) => v.guid)))
        for (const v of before.flatMap((i) => i.viewpoints)) if (!views.has(v.guid)) pics.delete(v.guid)
        for (const [guid, url] of Object.entries(c.pictures ?? {})) if (views.has(guid)) pics.put(url, guid)
        meta.put(Math.max(n, ...c.issues.map((i) => i.n)), 'last')
        after = [...c.issues].sort((a, b) => a.n - b.n)
      } catch { t.abort() }
    }
    t.oncomplete = () => { d.close(); list = after; others(); tell(); res(true) }
    t.onabort = () => { d.close(); res(false) }
  })
}

/** The numbers of issues that never were the person's (../example), when they are the last ones given: the next issue takes them. */
export async function returnNumbers(ns: readonly number[]): Promise<void> {
  const d = ns.length ? await open() : null
  if (!d) return
  await new Promise<void>((res) => {
    const t = d.transaction([OS, META], 'readwrite'), all = t.objectStore(OS).getAll(), last = t.objectStore(META).get('last')
    last.onsuccess = () => {
      const back = new Set(ns), top = Math.max(0, ...sorted(all.result).map((i) => i.n))
      let n = Number(last.result) || 0
      while (n > top && back.has(n)) n--
      t.objectStore(META).put(n, 'last')
    }
    t.oncomplete = t.onabort = () => { d.close(); res() }
  })
}

/** The last number given, also when its issue was deleted: for the full copy. Null: none, or it cannot be read. */
export async function lastNumber(): Promise<number | null> {
  const d = typeof indexedDB === 'undefined' ? null : await open()
  if (!d) return null
  return new Promise((res) => { const t = d.transaction([META]), r = t.objectStore(META).get('last'); t.oncomplete = () => { d.close(); res(Number(r.result) || null) }; t.onerror = t.onabort = () => { d.close(); res(null) } })
}
/** A number that was given in the copy is not given again here. */
export async function notBefore(n: number): Promise<void> {
  const d = Number.isSafeInteger(n) && n > 0 ? await open() : null
  if (!d) return
  await new Promise<void>((res) => { const t = d.transaction([META], 'readwrite'), m = t.objectStore(META), r = m.get('last'); r.onsuccess = () => { if ((Number(r.result) || 0) < n) m.put(n, 'last') }; t.oncomplete = t.onabort = () => { d.close(); res() } })
}
/** Changes one issue as it is stored, not as a screen loaded it. */
export const changeIssue = (guid: string, f: (i: Issue) => Issue, pictures?: Record<string, string>): Promise<boolean> =>
  changeIssues((l) => ({ issues: l.map((i) => (i.guid === guid ? f(i) : i)), pictures }))

export async function getPictures(guids: readonly string[]): Promise<Record<string, string>> {
  const d = guids.length ? await open() : null
  if (!d) return {}
  return new Promise((res) => {
    const out: Record<string, string> = {}, t = d.transaction(PICS)
    for (const g of guids) { const r = t.objectStore(PICS).get(g); r.onsuccess = () => { if (typeof r.result === 'string') out[g] = r.result } }
    t.oncomplete = t.onabort = () => { d.close(); res(out) }
  })
}

function subscribe(cb: () => void): () => void {
  subs.add(cb)
  if (subs.size === 1) {
    if (typeof BroadcastChannel !== 'undefined') { channel = new BroadcastChannel(DB); channel.onmessage = () => void load() }
    void load()
  }
  return () => { subs.delete(cb); if (!subs.size) { channel?.close(); channel = null } }
}

/** Null until they are read: say "loading", never "no issues". */
export const useIssues = (): Issue[] | null => useSyncExternalStore(subscribe, () => list, () => null)
export const issuesBlocked = (): boolean => broken
/** Reading them is not a change: no screen is told, or one that reads when issues change would read for ever. */
export async function allIssues(): Promise<Issue[]> { return (await read()) ?? list ?? [] }
