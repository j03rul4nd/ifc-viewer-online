// ─── The covers that are already made ─────────────────────────────────────────
// A database of its own, and only of things that can be made again: it is in no
// copy, and losing it loses nothing. The exception is the view that a person
// chose, which goes with its project or its file, and in the full copy.

import { COVER_LOOK, lookOfKey } from './keys'
import type { Pose, View } from './camera'
import type { Spot } from './spots'

export const COVERS_DB = 'ifc-covers'
const DB = COVERS_DB, PICTURES = 'pictures', VIEWS = 'views', PRINTS = 'prints'
/** The ones used longest ago go. */
export const MOST_BYTES = 200 * 1024 * 1024

export interface About {
  shape: string; cut: boolean; lost: number; seen: number
  /** Of one thing: nothing taken away, its floor open, or seen through the building. */
  how?: 'outside' | 'cut' | 'through'
  /** In a corner, the whole building and where in it. */
  little?: boolean
  /** How many that stood in the way are not drawn. */
  taken?: number
  /** Far from everything else. `under`: below its floor, seen through it. */
  apart?: boolean; under?: boolean
  /** Where a thing is now, where it was, or both. */
  place?: 'moved' | 'gone'
  /** Of one of several versions: how many new, moved, of another shape and gone are painted; or that almost all of it is different, and nothing is. */
  marks?: Partial<Record<'added' | 'moved' | 'reshaped' | 'removed', number>>; mostly?: boolean
  /** Names of what did not fit in the picture. */ left?: string[]
}
export interface Picture {
  key: string
  image: Blob
  /** The same for a row of a list: nearer, and without what is too small for it. */
  row?: Blob
  clip?: Blob
  /** It was tried and there is none: not tried again. */
  noClip?: true
  w: number; h: number
  about: About
  /** What the clip needs to start where the photo is, and a person to choose another view. */
  chosen?: { way: { azimuth: number; up: number }; hand: 1 | -1; how?: 'outside' | 'cut' | 'through'; arc?: number }
  /** Where some things are in it, by what was asked (./spots). */
  spots?: Record<string, Spot[]>
  /** The camera that made it, metres of the files: x to the east, y up, z to the south. */
  pose?: Pose
  /** `project:…` and `file:…` that show it. */
  owners: string[]
  at: number
}

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(PICTURES, { keyPath: 'key' }); r.result.createObjectStore(VIEWS); r.result.createObjectStore(PRINTS) }
      r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}
async function run<T>(name: string, mode: IDBTransactionMode, f: (os: IDBObjectStore, out: (v: T) => void) => void): Promise<T | null> {
  const d = await open(); if (!d) return null
  return new Promise((res) => {
    let value: T | null = null
    try {
      const t = d.transaction(name, mode)
      t.oncomplete = () => { d.close(); res(value) }; t.onerror = t.onabort = () => { d.close(); res(null) }
      f(t.objectStore(name), (v) => { value = v })
    } catch { d.close(); res(null) }
  })
}
const get = <T>(name: string, key: string): Promise<T | null> => run<T>(name, 'readonly', (os, out) => { const r = os.get(key); r.onsuccess = () => out((r.result as T | undefined) ?? (null as T)) })

const isPicture = (v: unknown): v is Picture => { const p = v as Picture | null; return !!p && typeof p === 'object' && p.image instanceof Blob && Array.isArray(p.owners) && !!p.about }
/** Also says that it was used, and by whom. */
export async function getPicture(key: string, owners: readonly string[] = []): Promise<Picture | null> {
  const p = await get<Picture>(PICTURES, key); if (!isPicture(p)) return null
  const more = owners.filter((o) => !p.owners.includes(o))
  if (more.length || Date.now() - p.at > 86_400_000) { p.owners = [...p.owners, ...more]; p.at = Date.now(); await run(PICTURES, 'readwrite', (os) => { os.put(p) }) }
  return p
}
const weight = (p: Picture): number => p.image.size + (p.clip?.size ?? 0) + (p.row?.size ?? 0)
export async function putPicture(p: Picture): Promise<void> {
  await run(PICTURES, 'readwrite', (os) => {
    os.put(p)
    const all: Array<{ key: string; at: number; n: number }> = []
    os.openCursor().onsuccess = function () {
      const c = this.result
      if (c) { const x = c.value as Picture; if (lookOfKey(String(c.key)) !== COVER_LOOK || !isPicture(x)) c.delete(); else all.push({ key: x.key, at: x.at, n: weight(x) }); c.continue(); return }
      let sum = all.reduce((n, x) => n + x.n, 0)
      for (const x of all.sort((a, b) => a.at - b.at)) { if (sum <= MOST_BYTES) break; if (x.key !== p.key) { os.delete(x.key); sum -= x.n } }
    }
  })
}

/** What these owned goes with them, unless somebody else has it too. */
export async function dropOwners(gone: (owner: string) => boolean): Promise<void> {
  // Whoever never had a cover does not get an empty database for deleting a project.
  if (typeof indexedDB === 'undefined' || !(await exists())) return
  await run(PICTURES, 'readwrite', (os) => {
    os.openCursor().onsuccess = function () {
      const c = this.result; if (!c) return
      const p = c.value as Picture, left = (p.owners ?? []).filter((o) => !gone(o))
      if (!left.length) c.delete(); else if (left.length !== p.owners.length) c.update({ ...p, owners: left })
      c.continue()
    }
  })
  // A chosen view is of one thing: `project:… …`, or `file:…`.
  await run(VIEWS, 'readwrite', (os) => { os.openKeyCursor().onsuccess = function () { const c = this.result; if (!c) return; if (gone(String(c.key).split(' ')[0])) os.delete(c.key); c.continue() } })
  await run(PRINTS, 'readwrite', (os) => { os.openKeyCursor().onsuccess = function () { const c = this.result; if (!c) return; if (gone(`file:${String(c.key)}`)) os.delete(c.key); c.continue() } })
}
export const dropCovers = (o: { projects?: readonly string[]; files?: readonly string[] }): Promise<void> => { const l = new Set([...(o.projects ?? []).map((x) => `project:${x}`), ...(o.files ?? []).map((x) => `file:${x}`)]); return l.size ? dropOwners((x) => l.has(x)) : Promise.resolve() }
async function exists(): Promise<boolean> { try { return typeof indexedDB.databases !== 'function' || (await indexedDB.databases()).some((d) => d.name === DB) } catch { return true } }

// ── The view that a person chose ──────────────────────────────────────────────

const turned = new Map<string, Set<() => void>>()
export const onView = (subject: string, f: () => void): (() => void) => { const s = turned.get(subject) ?? new Set(); turned.set(subject, s.add(f)); return () => { s.delete(f) } }
export const viewOf = async (subject: string): Promise<View | null> => { const v = await get<View>(VIEWS, subject); return v && [v.azimuth, v.up, v.near].every(Number.isFinite) && Math.abs(v.up) < 1.57 && v.near > 0.05 ? { azimuth: v.azimuth, up: v.up, near: v.near } : null }
/** Whoever shows it looks again. */
export const tellView = (subject: string): void => { turned.get(subject)?.forEach((f) => f()) }
/** Null: back to the one that is chosen by itself. */
export async function setView(subject: string, view: View | null): Promise<void> { await run(VIEWS, 'readwrite', (os) => { if (view) os.put(view, subject); else os.delete(subject) }); tellView(subject) }

/** For the full copy: a person chose them, and nobody can make them again. */
export async function viewsOut(mine: (owner: string) => boolean = () => true): Promise<Record<string, View>> {
  if (typeof indexedDB === 'undefined' || !(await exists())) return {}
  const keys = await run<string[]>(VIEWS, 'readonly', (os, out) => { const r = os.getAllKeys(); r.onsuccess = () => out(r.result.map(String)) }) ?? [], out: Record<string, View> = {}
  for (const k of keys) if (mine(k.split(' ')[0])) { const v = await viewOf(k); if (v) out[k] = v }
  return out
}
/** Only where nobody chose one here. */
export async function viewsIn(l: unknown): Promise<void> {
  for (const [k, v] of Object.entries((l && typeof l === 'object' ? l : {}) as Record<string, View>)) if (/^(project|file):/.test(k) && v && [v.azimuth, v.up, v.near].every(Number.isFinite) && !(await viewOf(k))) await setView(k, { azimuth: v.azimuth, up: v.up, near: v.near })
}

// ── SHA-256 of the files that do not say theirs ───────────────────────────────

export async function printOf(fileId: string, blob: () => Promise<Blob | null>): Promise<string | null> {
  const had = await get<string>(PRINTS, fileId); if (typeof had === 'string') return had
  const b = await blob(); if (!b || typeof crypto === 'undefined' || !crypto.subtle) return null
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('')
  await run(PRINTS, 'readwrite', (os) => { os.put(hex, fileId) })
  return hex
}
