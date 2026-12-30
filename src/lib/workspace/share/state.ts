// What this browser remembers of each shared project: the last one it joined and
// what was in it. In its own database: losing it costs reading the project again.
import type { Ids } from './parts'
import type { Over } from './over'
import type { Short, Twice } from './twice'

export interface Shared {
  id: string
  /** The company it is shared in: whoever is in two sees each one's. */
  org: string
  /** The last of the server that is joined here. */
  rev: number
  withFiles: boolean
  /** Name and hash of each part of that one. */
  parts: Record<string, string>
  /** What was here then, in one hash: another one is work that has not been sent. */
  mine: string
  ids: Ids
  /** Since when each task and issue is in the project (./home), as it was in that one. */
  homes?: Record<string, string>
  at: string
  by: string | null
  byMe: boolean
  /** What each thing had in that one, in short. */
  was?: Short
  /** What was written in the conversation of each thing in that one, in short. Absent in one remembered before 28 December 2026: then nothing is said of it. */
  words?: Record<string, string>
  /** The same of what is being sent, until the answer comes: the net may go after the server has kept it, and then what is there is of this person. */
  sent?: Short
  /** Of whoever cannot save the project (../../cloud/paid-client, ApiMay): what is here and stays only here, by thing with its title. Absent for who saves it all. */
  held?: Array<{ thing: string; title: string }>
  /** What others say of it, by account: the part that is joined here already (./said). */
  said?: Record<string, string>
  /** What two changed at once and this person has not answered yet. */
  twice?: Twice[]
  /** What this person had done over something that somebody had finished: it has not gone out, and waits for an answer (./over). */
  over?: Over[]
}
const DB = 'ifc-workspace-shared', OS = 'projects'
async function run<T>(mode: IDBTransactionMode, f: (os: IDBObjectStore) => IDBRequest): Promise<{ ok: boolean; value: T | null }> {
  if (typeof indexedDB === 'undefined') return { ok: false, value: null }
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS, { keyPath: 'id' }) }
      r.onerror = r.onblocked = () => res({ ok: false, value: null })
      r.onsuccess = () => {
        const d = r.result, t = d.transaction(OS, mode), q = f(t.objectStore(OS))
        t.oncomplete = () => { d.close(); res({ ok: true, value: (q.result as T) ?? null }) }
        t.onerror = t.onabort = () => { d.close(); res({ ok: false, value: null }) }
      }
    } catch { res({ ok: false, value: null }) }
  })
}
export const sharedOf = async (id: string): Promise<Shared | null> => (await run<Shared>('readonly', (os) => os.get(id))).value
export const allShared = async (): Promise<Shared[]> => (await run<Shared[]>('readonly', (os) => os.getAll())).value ?? []
export const keepShared = async (s: Shared): Promise<boolean> => (await run('readwrite', (os) => os.put(s))).ok
export const forgetShared = async (id: string): Promise<void> => { await run('readwrite', (os) => os.delete(id)) }
