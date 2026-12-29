// ─── The site work of the viewer, to take with you or to delete ──────────────
// Incidents with their photos, daily reports, inspections, progress, handovers,
// units and the site report live in seven databases of their own, by the name
// of the file and not by project. The full copy and "delete it all" of the
// workspace knew nothing of them. They go as they are, row by row; coming in,
// what is here wins.

const DBS = {
  'ifc-site-snags': ['snags', 'photos'], 'ifc-site-daily': ['reports'], 'ifc-site-inspections': ['inspections', 'templates'], 'ifc-site-progress': ['projects'],
  'ifc-site-handovers': ['handovers'], 'ifc-site-units': ['projects'], 'ifc-site-report': ['projects'],
} as const
type Db = keyof typeof DBS
export const SITE_DBS = Object.keys(DBS) as Db[]
export const storesOf = (db: Db): readonly string[] => DBS[db]

/** Null: it is not there (and it is not made for asking). */
function open(db: Db, make = false): Promise<IDBDatabase | null> {
  return new Promise((res, rej) => {
    let isNew = false
    const q = indexedDB.open(db, 1)
    q.onupgradeneeded = () => { if (make) { for (const s of storesOf(db)) q.result.createObjectStore(s) } else { isNew = true; q.transaction?.abort() } }
    q.onsuccess = () => res(q.result)
    q.onerror = () => (isNew ? res(null) : rej(q.error ?? new Error(db)))
  })
}

/** How many things there are, without reading them. */
export async function siteCount(): Promise<number> {
  let n = 0
  if (typeof indexedDB === 'undefined') return 0
  for (const db of SITE_DBS) {
    const d = await open(db).catch(() => null)
    if (!d) continue
    // The photos are of an incident, and the templates come with the app.
    for (const s of storesOf(db)) if (s !== 'photos' && s !== 'templates' && d.objectStoreNames.contains(s)) n += await new Promise<number>((res) => { const q = d.transaction(s, 'readonly').objectStore(s).count(); q.onsuccess = () => res(q.result); q.onerror = () => res(0) })
    d.close()
  }
  return n
}

/** `b`: which picture of the copy goes in the `blob` of the row. */
interface Row { k: string; v: unknown; b?: number }
export interface SiteOut { rows: Array<[string, Partial<Record<string, Row[]>>]>; pictures: Array<[string, Blob]>; /** Things kept, of all kinds. */ n: number }

/** Null: some of it could not be read, which is not the same as none. */
export async function siteOut(): Promise<SiteOut | null> {
  const out: SiteOut = { rows: [], pictures: [], n: 0 }
  for (const db of SITE_DBS) {
    try {
      const d = await open(db)
      if (!d) continue
      const all: Partial<Record<string, Row[]>> = {}
      for (const s of storesOf(db)) {
        if (!d.objectStoreNames.contains(s)) continue
        const { keys, values } = await new Promise<{ keys: IDBValidKey[]; values: unknown[] }>((res, rej) => {
          const tx = d.transaction(s, 'readonly'), o = tx.objectStore(s), k = o.getAllKeys(), v = o.getAll()
          tx.oncomplete = () => res({ keys: k.result, values: v.result }); tx.onerror = tx.onabort = () => rej(tx.error)
        })
        all[s] = keys.flatMap((k, i): Row[] => {
          if (typeof k !== 'string') return []
          const v = values[i] as Record<string, unknown> | null
          if (!(v?.blob instanceof Blob)) return [{ k, v }]
          const { blob, ...rest } = v
          return [{ k, v: { ...rest, type: (blob as Blob).type }, b: out.pictures.push([`viewer/${db}/${out.pictures.length}`, blob as Blob]) - 1 }]
        })
        out.n += all[s]!.length
      }
      d.close()
      if (Object.values(all).some((r) => r!.length)) out.rows.push([`viewer/${db}.gz`, all])
    } catch { return null }
  }
  return out
}

/** What was written down in the viewer of how far each piece is, of every file. Read only, and nothing is made by asking. */
export async function progressKept(): Promise<Array<{ records: unknown[]; updatedAt: number }>> {
  const d = typeof indexedDB === 'undefined' ? null : await open('ifc-site-progress').catch(() => null)
  if (!d) return []
  try {
    const all = await new Promise<unknown[]>((res, rej) => { const q = d.transaction('projects', 'readonly').objectStore('projects').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) })
    return all.flatMap((x) => { const e = x as { records?: unknown; updatedAt?: unknown } | null; return Array.isArray(e?.records) ? [{ records: e.records, updatedAt: typeof e.updatedAt === 'number' ? e.updatedAt : 0 }] : [] })
  } catch { return [] } finally { d.close() }
}

/** How many could not be brought. What is here with the same key is not touched. */
export async function siteIn(entries: ReadonlyMap<string, () => Promise<Blob>>, read: (b: Blob) => Promise<unknown>): Promise<number> {
  let lost = 0
  for (const db of SITE_DBS) {
    const get = entries.get(`viewer/${db}.gz`)
    if (!get) continue
    const all = await get().then(read).catch(() => null) as Partial<Record<string, Row[]>> | null
    const d = all && await open(db, true).catch(() => null)
    if (!all || !d) { lost++; continue }
    for (const s of storesOf(db)) {
      const rows = Array.isArray(all[s]) ? all[s]!.filter((r) => typeof r?.k === 'string') : []
      if (!rows.length || !d.objectStoreNames.contains(s)) { lost += rows.length; continue }
      const have = await new Promise<Set<IDBValidKey>>((res) => { const q = d.transaction(s, 'readonly').objectStore(s).getAllKeys(); q.onsuccess = () => res(new Set(q.result)); q.onerror = () => res(new Set()) })
      for (const r of rows) {
        if (have.has(r.k)) continue
        let v = r.v
        if (r.b !== undefined) {
          const b = await entries.get(`viewer/${db}/${r.b}`)?.().catch(() => null), { type, ...rest } = (v ?? {}) as { type?: string }
          if (!b?.size) { lost++; continue }
          v = { ...rest, blob: new Blob([b], { type: typeof type === 'string' ? type : 'image/jpeg' }) }
        }
        const ok = await new Promise<boolean>((res) => { const tx = d.transaction(s, 'readwrite'); tx.objectStore(s).put(v, r.k); tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => res(false) })
        if (!ok) lost++
      }
    }
    d.close()
  }
  return lost
}
