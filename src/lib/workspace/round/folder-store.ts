// ─── The folder each project looks at, kept on this device ───────────────────
// The permission of a browser over a folder is an object that cannot be written
// as text: it goes in a small database of its own, and never in a backup.

const DB = 'ifc-workspace-folders', OS = 'folders'
/** What was said no to: the oldest is forgotten first. */
const MAX_NO = 1000

export interface FolderRow { /** The project. */ id: string; handle: FileSystemDirectoryHandle; name: string; /** Files that are not wanted, by name, size and date. */ no: string[] }

function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS, { keyPath: 'id' }) }
      r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result) }
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}
async function tx<T>(mode: IDBTransactionMode, run: (os: IDBObjectStore) => IDBRequest | void): Promise<{ ok: boolean; value: T | null }> {
  const d = await db()
  if (!d) return { ok: false, value: null }
  return new Promise((res) => {
    const end = (ok: boolean, value: T | null = null): void => { d.close(); res({ ok, value }) }
    try {
      const t = d.transaction(OS, mode), req = run(t.objectStore(OS))
      t.oncomplete = () => end(true, req ? (req.result as T) ?? null : null)
      t.onerror = t.onabort = () => end(false)
    } catch { end(false) }
  })
}

export async function loadFolders(): Promise<FolderRow[]> {
  const rows = (await tx<FolderRow[]>('readonly', (os) => os.getAll())).value ?? []
  return rows.filter((r) => typeof r?.id === 'string' && typeof r.name === 'string' && !!r.handle && Array.isArray(r.no))
}
export const saveFolder = async (r: FolderRow): Promise<boolean> => (await tx('readwrite', (os) => os.put({ ...r, no: r.no.slice(-MAX_NO) }))).ok
export const dropFolders = async (ids: readonly string[]): Promise<void> => { if (ids.length) await tx('readwrite', (os) => { ids.forEach((id) => os.delete(id)) }) }
