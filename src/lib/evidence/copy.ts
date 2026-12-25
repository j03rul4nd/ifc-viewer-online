// ─── The proofs in the full copy, out and in ─────────────────────────────────
// A photo of the site cannot be made again. In the copy go, in this order: the
// records (also the ones this version cannot read), the working pictures, and
// the originals while they fit; the ones left out are counted. Coming in, what
// is here wins and nothing is doubled: what a person said of a photo in either
// of the two places is kept.

import { rowsIn, rowsOut } from './rows'
import { evidenceRows, fileOf, keepFile, putRows, type Rows, type Size } from './store'

const SIZES: readonly Size[] = ['thumb', 'work', 'original']
/** `photos/<id>/<size>`: the id is a hash, so it has nothing strange in it. */
const nameOf = (id: string, s: Size): string => `photos/${id}/${s}`

export interface ProofsOut { /** By project, whole. */ rows: Array<[string, Rows]>; /** Cannot be made again. */ pictures: Array<[string, Blob]>; /** While they fit, the small ones first. */ originals: Array<[string, () => Promise<Blob | null>, number]>; /** They go without any picture: this browser has none. */ bare: number }

/** Null: this browser did not let us read them, which is not the same as none. */
export async function proofsOut(projectIds: readonly string[]): Promise<ProofsOut | null> {
  const out: ProofsOut = { rows: [], pictures: [], originals: [], bare: 0 }, done = new Set<string>()
  for (const pid of projectIds) {
    const got = await evidenceRows(pid), places = await rowsOut(pid)
    if (!got || !places) return null
    const r: Rows = { ...(got === 'none' ? { proofs: [], notes: [] } : got), ...(places.length ? { places } : {}) }
    if (!r.proofs.length && !r.notes.length && !r.maps?.length && !places.length) continue
    out.rows.push([`site/${encodeURIComponent(pid)}.gz`, r])
    for (const p of r.proofs as Array<{ id?: unknown; bytes?: unknown }>) {
      if (typeof p?.id !== 'string' || !/^[0-9a-f]{64}$/.test(p.id) || done.has(p.id)) continue
      const id = p.id, had = out.pictures.length; done.add(id)
      for (const s of ['thumb', 'work'] as const) { const b = await fileOf(id, s); if (b) out.pictures.push([nameOf(id, s), b]) }
      const o = await fileOf(id, 'original')
      if (o) out.originals.push([nameOf(id, 'original'), () => fileOf(id, 'original'), o.size])
      else if (out.pictures.length === had) out.bare++
    }
  }
  out.originals.sort((a, b) => a[2] - b[2])
  return out
}

type Entries = ReadonlyMap<string, () => Promise<Blob>>
const hash = async (b: Blob): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('')

/** After the projects. `lost`: photos of the copy that are not whole here. `bare`: the copy itself had no picture of them. */
export async function proofsIn(entries: Entries, projectIds: readonly string[], open: (b: Blob) => Promise<unknown>): Promise<{ photos: number; lost: number; bare: number; /** They were here without their picture. */ mended: number }> {
  let photos = 0, lost = 0, bare = 0, got = 0
  const here = new Set(projectIds)
  for (const [name, get] of entries) {
    const m = /^site\/([^/]+)\.gz$/.exec(name)
    if (!m) continue
    const pid = decodeURIComponent(m[1])
    if (!here.has(pid)) continue
    const rows = await get().then(open).catch(() => null) as Rows | null
    if (!rows || !Array.isArray(rows.proofs) || !Array.isArray(rows.notes)) { lost++; continue }
    const put = await putRows(pid, rows)
    if (!put) { lost += rows.proofs.length; continue }
    photos += put.fresh
    if (Array.isArray(rows.places) && !(await rowsIn(pid, rows.places))) lost++
    for (const [id, had] of put.want) {
      const files: Partial<Record<Size, Blob>> = {}
      for (const s of SIZES) {
        if (s === 'original' ? had.original : had.work) continue
        const b = await entries.get(nameOf(id, s))?.().catch(() => null)
        // An original is its hash: one that changed on the way is not it.
        if (b?.size && (s !== 'original' || (await hash(b)) === id)) files[s] = b
      }
      // The originals are what fills a disk: without room for it, at least its working copy.
      const { original, ...small } = files
      const a = !Object.keys(small).length || await keepFile(pid, id, small), b = !original || await keepFile(pid, id, { original })
      if (!had.work && !had.original && !SIZES.some((s) => entries.has(nameOf(id, s)))) bare++
      else if (!a || !b || (!had.work && !had.original && !Object.keys(files).length)) lost++
      else if (!had.work && !had.original) got++
    }
  }
  return { photos, lost, bare, mended: Math.max(0, got - photos) }
}
