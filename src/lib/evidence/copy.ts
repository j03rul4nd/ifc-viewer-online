// ─── The proofs in the full copy, out and in ─────────────────────────────────
// A photo of the site cannot be made again, and a document, a video or a scan
// has no smaller picture that stands for it. In the copy go the records (also the
// ones this version cannot read) and every file there is of them. What is not
// whole is named, and never called a photo when it is not one. Coming in, what is
// here wins and nothing is doubled: what a person said in either place is kept.

import { movedOptions, rowsInPlace } from '../workspace/projects/lines-join'
import { loadProjects } from '../workspace/projects/store'
import { rowsIn, rowsOut } from './rows'
import { isScanFile } from './scan'
import { evidenceRows, fileOf, keepFile, keepLoose, putRows, sizesOf, type Rows, type Size } from './store'

const SIZES: readonly Size[] = ['thumb', 'work', 'original']
/** `heavy`: videos and scans. */
export type ProofSort = 'photo' | 'document' | 'heavy'
export interface NamedProof { sort: ProofSort; name: string; size: number }
/** `photos/<id>/<size>`: almost always a hash, that has nothing strange in it. The folder is of all of them, and not only of the photos. */
export const nameOf = (id: string, s: Size): string => `photos/${encodeURIComponent(id)}/${s}`

/** A video or a scan is kept as a document: what it is, its file says. */
export function sortOf(p: unknown): ProofSort {
  const { kind, name, type } = (p ?? {}) as { kind?: unknown; name?: unknown; type?: unknown }, n = typeof name === 'string' ? name : ''
  if (kind === 'photo' || kind === 'panorama') return 'photo'
  return kind === 'video' || kind === 'scan' || isScanFile({ name: n }) || (typeof type === 'string' && type.startsWith('video/')) || /\.(mp4|mov|m4v|webm|avi|mkv|insv)$/i.test(n) ? 'heavy' : 'document'
}
const named = (p: unknown): NamedProof => { const { id, name, bytes } = (p ?? {}) as { id?: unknown; name?: unknown; bytes?: unknown }; return { sort: sortOf(p), name: typeof name === 'string' && name ? name : String(id ?? '?'), size: typeof bytes === 'number' ? bytes : 0 } }

export interface ProofFile { name: string; id: string; size: number; sort: ProofSort; label: string; /** The original of a photo whose working picture is here: the only thing that can stay out. */ spare?: true; get: () => Promise<Blob | null> }
export interface ProofsOut { /** By project, whole. */ rows: Array<[string, Rows]>; files: ProofFile[]; /** They go without any file: this browser has none. */ bare: NamedProof[] }

/** Nothing is read but what is written of them. Null: this browser did not let us, which is not the same as none. */
export async function proofsOut(projectIds: readonly string[]): Promise<ProofsOut | null> {
  const out: ProofsOut = { rows: [], files: [], bare: [] }, all = new Map<string, unknown>()
  for (const pid of projectIds) {
    const got = await evidenceRows(pid), places = await rowsOut(pid)
    if (!got || !places) return null
    const r: Rows = { ...(got === 'none' ? { proofs: [], notes: [] } : got), ...(places.length ? { places } : {}) }
    if (!r.proofs.length && !r.notes.length && !r.maps?.length && !places.length) continue
    out.rows.push([`site/${encodeURIComponent(pid)}.gz`, r])
    for (const p of r.proofs) {
      const id = (p as { id?: unknown } | null)?.id
      // Without a name of its own nobody could find its file again: it is said.
      if (typeof id !== 'string' || !id || id.includes('|')) out.bare.push(named(p)); else if (!all.has(id)) all.set(id, p)
    }
  }
  const sizes = await sizesOf([...all.keys()])
  if (!sizes) return null
  for (const [id, p] of all) {
    const has = sizes.get(id) ?? {}, { sort, name } = named(p)
    for (const s of SIZES) { const size = has[s]; if (size !== undefined) out.files.push({ name: nameOf(id, s), id, size, sort, label: name, ...(s === 'original' && sort === 'photo' && has.work ? { spare: true as const } : {}), get: () => fileOf(id, s) }) }
    if (has.work === undefined && has.original === undefined) out.bare.push(named(p))
  }
  return out
}

type Entries = ReadonlyMap<string, () => Promise<Blob>>
/** Over this its print is not made again: it takes the whole file in memory, and the sum of the ZIP has looked at it. */
export const MOST_PRINT = 256 * 1024 * 1024
const isPrint = (id: string): boolean => /^[0-9a-f]{64}$/.test(id)
export const hash = async (b: Blob): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('')
const known = (rows: Rows | 'none' | null): Set<unknown> => new Set(rows && rows !== 'none' ? rows.proofs.map((p) => (p as { id?: unknown } | null)?.id) : [])

export interface ProofsIn {
  /** Of the photos alone: new, not whole here, that the copy had no picture of, and here before without their picture. */
  photos: number; lost: number; bare: number; mended: number
  /** New documents, videos and scans. Absent = none. */
  documents?: number; heavy?: number
  /** Documents, videos and scans without their file: the copy did not have it (`bare`), or it could not be put here. Absent = none. */
  short?: Array<NamedProof & { bare?: true }>
}
/** After the projects. `damaged` is filled with the names of the originals that are not what they were. `awaited`: names that are in a part of the copy that has not come yet, and of those nothing is said here. */
export async function proofsIn(entries: Entries, projectIds: readonly string[], open: (b: Blob) => Promise<unknown>, awaited: ReadonlySet<string> = new Set(), damaged: Set<string> = new Set()): Promise<ProofsIn> {
  const out: ProofsIn = { photos: 0, lost: 0, bare: 0, mended: 0 }, short: NonNullable<ProofsIn['short']> = [], here = new Set(projectIds)
  for (const [name, get] of entries) {
    const m = /^site\/([^/]+)\.gz$/.exec(name)
    if (!m) continue
    const pid = decodeURIComponent(m[1])
    if (!here.has(pid)) continue
    const rows = await get().then(open).catch(() => null) as Rows | null
    if (!rows || !Array.isArray(rows.proofs) || !Array.isArray(rows.notes)) { out.lost++; continue }
    const had = known(await evidenceRows(pid)), put = await putRows(pid, rows)
    if (!put) { for (const p of rows.proofs) if (sortOf(p) === 'photo') out.lost++; else short.push(named(p)); continue }
    if (Array.isArray(rows.places) && !(await rowsIn(pid, rowsInPlace(rows.places, movedOptions(loadProjects()))))) out.lost++
    for (const p of rows.proofs) {
      const id = (p as { id?: unknown } | null)?.id
      if (typeof id !== 'string' || !id || id.includes('|')) continue
      const sort = sortOf(p), kept = put.want.get(id), names = SIZES.map((s) => nameOf(id, s))
      if (!had.has(id)) { had.add(id); if (sort === 'photo') out.photos++; else if (sort === 'document') out.documents = (out.documents ?? 0) + 1; else out.heavy = (out.heavy ?? 0) + 1 }
      const files: Partial<Record<Size, Blob>> = {}
      for (const s of SIZES) {
        if (kept && (s === 'original' ? kept.original : kept.work)) continue
        const b = await entries.get(nameOf(id, s))?.().catch(() => null)
        // An original is its hash: one that changed on the way is not it.
        if (b?.size && (s !== 'original' || !isPrint(id) || b.size > MOST_PRINT || (await hash(b)) === id)) files[s] = b
        // The ZIP was made again with it changed: its sum is right, and it is not what was kept.
        else if (b?.size) damaged.add(nameOf(id, s))
      }
      // Of another version of the app: its record came as it is, and its files with it.
      if (!kept) { if (Object.keys(files).length && !(await keepLoose(id, files))) { if (sort === 'photo') out.lost++; else short.push(named(p)) } continue }
      // The originals are what fills a disk: without room for it, at least its working copy.
      const { original, ...small } = files
      const a = !Object.keys(small).length || await keepFile(pid, id, small), b = !original || await keepFile(pid, id, { original })
      if (names.some((n) => awaited.has(n))) continue
      const empty = !kept.work && !kept.original, came = names.some((n) => entries.has(n))
      const lost = !a || !b || (empty && !Object.keys(files).length)
      if (sort !== 'photo') { if (lost) short.push({ ...named(p), ...(empty && !came ? { bare: true as const } : {}) }) }
      else if (empty && !came) out.bare++
      else if (lost) out.lost++
      else if (empty && put.here.has(id)) out.mended++
    }
  }
  return short.length ? { ...out, short } : out
}
