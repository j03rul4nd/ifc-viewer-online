// The browser closed while a file was being read: until its version is saved
// there is nothing of it anywhere, and the person would believe that it came in.
// The names of what is on the way are written down, and the ones of a tab that is
// not there any more are said when the app opens again, once.

import { loadProjects } from '../../../../lib/workspace/projects/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { Line, Session } from './session'

const DB = 'ifc-workspace-doing', OS = 'tabs', LOCK = 'ifc-workspace-tab:'
export interface Coming { name: string; /** Milliseconds, of the drop. */ at: number }
interface Tab { id: string; files: Coming[] }

/** In a database and not in localStorage: what is written there a second before a crash is lost with it. */
async function tx<T>(mode: IDBTransactionMode, run: (os: IDBObjectStore) => IDBRequest | void): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return null
  return new Promise((res) => {
    try {
      const o = indexedDB.open(DB, 1)
      o.onupgradeneeded = () => { o.result.createObjectStore(OS, { keyPath: 'id' }) }
      o.onerror = () => res(null)
      o.onsuccess = () => {
        const d = o.result, end = (v: T | null): void => { d.close(); res(v) }
        try { const t = d.transaction(OS, mode), q = run(t.objectStore(OS)); t.oncomplete = () => end(q ? (q.result as T) ?? null : null); t.onerror = t.onabort = () => end(null) } catch { end(null) }
      }
    } catch { res(null) }
  })
}

const ended = (l: Line): boolean => l.state === 'done' || l.state === 'failed'
/** Files on the way: a version that is made again has its place in the project already. */
export const comingOf = (lines: readonly Line[]): Coming[] => lines.filter((l) => !ended(l) && !l.make).map(({ name, at }) => ({ name, at }))

export interface Left { /** Nothing was saved of these. */ lost: Coming[]; /** These are versions already: only what came after may be missing. */ saved: Array<{ projectId: string; deliveryId: string; kept: boolean }> }
export function leftOf(files: readonly Coming[], projects: readonly Project[]): Left {
  const out: Left = { lost: [], saved: [] }
  for (const f of files) {
    const hit = projects.flatMap((p) => p.deliveries.map((d) => ({ p, d }))).find(({ d }) => d.fileName === f.name && Date.parse(d.at) >= f.at - 1000)
    if (hit) out.saved.push({ projectId: hit.p.id, deliveryId: hit.d.id, kept: true }); else out.lost.push(f)
  }
  return out
}

let watching = false
/** Writes down what is on the way in this tab, and gives what another one left half way. */
export async function watchCuts(session: Session, onLeft: (l: Left) => void): Promise<void> {
  // Without a sign of which tabs are alive, one that is still reading would be taken for a dead one.
  if (watching || typeof navigator === 'undefined' || !navigator.locks) return
  watching = true
  const id = crypto.randomUUID()
  void navigator.locks.request(LOCK + id, () => new Promise(() => { /* until the tab goes */ }))
  let was = '', last: Promise<unknown> = Promise.resolve()
  const write = (): void => {
    const files = comingOf(session.get()), now = JSON.stringify(files)
    if (now === was) return
    was = now
    last = last.then(() => tx('readwrite', (os) => (files.length ? os.put({ id, files } satisfies Tab) : os.delete(id))))
  }
  session.subscribe(write); write()
  const alive = new Set((await navigator.locks.query()).held?.map((l) => l.name)), tabs = ((await tx<Tab[]>('readonly', (os) => os.getAll())) ?? []).filter((t) => t.id !== id && !alive.has(LOCK + t.id))
  if (!tabs.length) return
  await tx('readwrite', (os) => { for (const t of tabs) os.delete(t.id) })
  onLeft(leftOf(tabs.flatMap((t) => (Array.isArray(t.files) ? t.files : [])), loadProjects()))
}
