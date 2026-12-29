// The faces that are already made. A copy that can be made again: with none, or
// with one of another look, the paper is opened again. It goes with its paper.

import { FACE_LOOK, type Made } from './face'
import { TEXT_LOOK, type Text } from './texts'

export const FACES_DB = 'ifc-workspace-faces'
const STORE = 'faces'
export type KeptFace = Made
/** The same bytes with another ending are another kind. */
export const faceKey = (id: string, name: string): string => `${id}|${/\.([a-z0-9]{1,7})$/i.exec(name)?.[1].toLowerCase() ?? ''}`

/** Null: this browser keeps nothing now, or it did not come out. */
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore, out: (v: T) => void) => void): Promise<{ value: T | null } | null> {
  if (typeof indexedDB === 'undefined') return null
  const d = await new Promise<IDBDatabase | null>((res) => {
    try {
      const r = indexedDB.open(FACES_DB, 1)
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE) }
      r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
  if (!d) return null
  return new Promise((res) => {
    let value: T | null = null
    try {
      const t = d.transaction(STORE, mode)
      t.oncomplete = () => { d.close(); res({ value }) }; t.onerror = t.onabort = () => { d.close(); res(null) }
      f(t.objectStore(STORE), (v) => { value = v })
    } catch { d.close(); res(null) }
  })
}
const isFace = (v: unknown): v is KeptFace => { const k = v as KeptFace; return !!k && k.face?.look === FACE_LOOK && typeof k.face.is === 'string' }

/** Several at once, in one reading. `older`: the ones of another look too, for a paper whose file is not here to be read again. */
export async function facesKept(keys: readonly string[], older = false): Promise<Map<string, KeptFace>> {
  const out = new Map<string, KeptFace>(); if (!keys.length) return out
  await run('readonly', (s) => { for (const k of keys) { const g = s.get(k); g.onsuccess = () => { if (isFace(g.result) || (older && typeof (g.result as KeptFace | undefined)?.face?.is === 'string')) out.set(k, g.result as KeptFace) } } })
  return out
}
/** Beside its face, and it goes with it: what is before the last bar is the paper. */
const textKey = (id: string, name: string): string => `${id}|text.${faceKey(id, name).slice(id.length + 1)}`
export async function textsKept(papers: ReadonlyArray<{ id: string; name: string }>): Promise<Map<string, Text>> {
  const out = new Map<string, Text>(); if (!papers.length) return out
  await run('readonly', (s) => { for (const p of papers) { const g = s.get(textKey(p.id, p.name)); g.onsuccess = () => { const v = g.result as Text | undefined; if (v?.look === TEXT_LOOK && Array.isArray(v.pages)) out.set(faceKey(p.id, p.name), v) } } })
  return out
}
export const keepText = async (id: string, name: string, t: Text): Promise<boolean> => !!(await run('readwrite', (s) => { s.put(t, textKey(id, name)) }))
export const keepFace = async (key: string, k: KeptFace): Promise<boolean> => !!(await run('readwrite', (s) => { s.put(k, key) }))
export async function dropFaces(papers: Iterable<string>): Promise<void> {
  const gone = new Set(papers); if (!gone.size) return
  await run('readwrite', (s) => { const all = s.getAllKeys(); all.onsuccess = () => { for (const k of all.result.map(String)) if (gone.has(k.slice(0, k.lastIndexOf('|')))) s.delete(k) } })
}
