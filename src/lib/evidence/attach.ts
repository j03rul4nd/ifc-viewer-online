// ─── Anything, attached anywhere (docs/DOCUMENTS_BCF_IDS.md, 3) ──────────────
// The file is once, by its print, and its links are many. A photo goes in as a
// photo; the rest is kept as it is, and nothing of it is run.

import { readPhotoFile, type Reading } from './meta'
import { keepDocument } from './paper'
import { isAt, olderSaid, spotsOf, type Spot } from './spots'
import { dropLinks, dropProofs, evidenceOf, say, unsay } from './store'
import { isPhoto, takePhotos } from './take'
import type { Link, Proof } from './types'

/** Larger than this it is not kept: its print is made with all of it in memory. */
export const MOST_BYTES = 1024 ** 3

export const joinVersions = (projectId: string, by: string, older: Pick<Proof, 'id' | 'name'>, later: Pick<Proof, 'id'>): Promise<string | null> => say(projectId, by, new Map([[later.id, [{ what: 'link', value: { to: 'proof', id: older.id, name: older.name }, from: 'person' }]]]))
export const keepApart = (projectId: string, by: string, a: Pick<Proof, 'id'>, b: Pick<Proof, 'id'>): Promise<string | null> => say(projectId, by, new Map([[a.id, [{ what: 'apart', value: b.id }]]]))

// ── Bringing them in ──────────────────────────────────────────────────────────

const camera = (r: Reading): boolean => !!(r.make || r.model || r.place || r.focal35 || r.pano || r.drone)
/** A photo of the site, or a picture: a screenshot has no camera inside, and it is nobody's visit. */
export async function isSitePhoto(f: File): Promise<boolean> {
  if (!isPhoto(f)) return false
  if (!/\.(png|webp)$/i.test(f.name) && !/^image\/(png|webp)$/i.test(f.type)) return true
  try { return camera(await readPhotoFile(f)) } catch { return false }
}

export interface Brought {
  ids: string[]
  /** The ones that were not here: undoing takes them away. */
  fresh: string[]
  photos: number; documents: number
  /** Names. `empty`: a file with nothing in it, or a folder. */
  big: string[]; noRoom: string[]; broken: string[]; empty: string[]
  /** What was said to link them, to take it back. Null with no place, or when it was not saved. */
  said: string | null
  /** They are kept, and the link was not saved. */
  loose: boolean
}

/** Keeps them and links them to a place, or to the project alone. Never two of the same. */
export async function attachFiles(projectId: string, files: readonly File[], spot: Spot | null, by: string, tell?: (done: number, of: number) => void): Promise<Brought> {
  const out: Brought = { ids: [], fresh: [], photos: 0, documents: 0, big: [], noRoom: [], broken: [], empty: [], said: null, loose: false }
  const was = await evidenceOf(projectId), had = new Set([...was.proofs, ...was.papers].map((p) => p.id))
  const good: File[] = []
  for (const f of files) if (!f.size) out.empty.push(f.name); else if (f.size > MOST_BYTES) out.big.push(f.name); else good.push(f)
  const is = await Promise.all(good.map(isSitePhoto)), photos = good.filter((_, i) => is[i]), rest = good.filter((_, i) => !is[i])
  let done = 0; tell?.(0, good.length)
  const got = new Set<string>()
  for (const f of rest) {
    const r = await keepDocument(projectId, f, by).catch(() => undefined)
    if (r === undefined) out.broken.push(f.name); else if (r === null) out.noRoom.push(f.name); else { if (!got.has(r)) out.documents++; got.add(r) }
    tell?.(++done, good.length)
  }
  if (photos.length) {
    const t = await takePhotos(projectId, photos, by, (x) => tell?.(done + x.read + x.had, good.length))
    for (const id of t.ids) got.add(id)
    out.photos = new Set(t.ids).size; out.broken.push(...t.lost); out.noRoom.push(...t.noRoom)
    if (t.unsaved) out.noRoom.push(...photos.slice(0, t.unsaved).map((f) => f.name).filter((n) => !out.noRoom.includes(n)))
  }
  out.ids = [...got]; out.fresh = out.ids.filter((id) => !had.has(id))
  if (spot && out.ids.length) { const r = await link(projectId, by, out.ids, spot); out.said = r || null; out.loose = r === null }
  tell?.(good.length, good.length)
  return out
}

/** `at`: a point inside it; said again, the last one counts. '' when they were linked already. Null when it was not saved. */
export async function link(projectId: string, by: string, ids: readonly string[], spot: Spot & { at?: Link['at'] }): Promise<string | '' | null> {
  const e = await evidenceOf(projectId), all = [...e.proofs, ...e.papers], new0 = ids.filter((id) => { const p = all.find((x) => x.id === id); return p && (!isAt(p, spot.to, spot.id) || (!!spot.at && JSON.stringify(spotsOf(p).find((s) => s.to === spot.to && s.id === spot.id)?.at) !== JSON.stringify(spot.at))) })
  if (!new0.length) return ''
  return say(projectId, by, new Map(new0.map((id) => [id, [{ what: 'link', value: { to: spot.to, id: spot.id, ...(spot.name ? { name: spot.name } : {}), ...(spot.d ? { d: spot.d } : {}), ...(spot.at ? { at: spot.at } : {}) }, from: 'person' }]])))
}

/** One paper to several places in one go: one undo takes it off all of them. */
export async function linkToAll(projectId: string, by: string, ids: string | readonly string[], spots: readonly Spot[]): Promise<string | '' | null> {
  const e = await evidenceOf(projectId), all = new Map([...e.papers, ...e.proofs].map((x) => [x.id, x])), of = (typeof ids === 'string' ? [ids] : ids).flatMap((id) => all.get(id) ?? [])
  if (!of.length) return null
  const to = new Map(of.flatMap((p) => { const l = spots.filter((s) => !isAt(p, s.to, s.id)); return l.length ? [[p.id, l.map((s) => ({ what: 'link' as const, value: { to: s.to, id: s.id, ...(s.name ? { name: s.name } : {}), ...(s.d ? { d: s.d } : {}) }, from: 'person' as const }))] as const] : [] }))
  return to.size ? say(projectId, by, to) : ''
}

/** As if they had not been brought: the links first, then the ones that were not here before. */
export async function undoBrought(projectId: string, b: Pick<Brought, 'said' | 'fresh'>): Promise<boolean> {
  if (b.said && !(await unsay(projectId, b.said))) return false
  return !b.fresh.length || dropProofs(projectId, b.fresh)
}

/** Off one place: the file stays, and its other places too. Gives what `putBack` needs. */
export async function takeOff(projectId: string, id: string, spot: Pick<Spot, 'to' | 'id'>): Promise<string | null> { return dropLinks(projectId, id, (v) => isAt({ said: [{ id: '', at: '', by: '', what: 'link', value: v, from: 'person' }] }, spot.to, spot.id)) }

/** The file and all that is written of it. The version after it goes on being of the one before: the line is not cut. */
export async function deleteDocument(projectId: string, by: string, p: Proof): Promise<boolean> {
  const e = await evidenceOf(projectId), before = olderSaid(p), after = e.papers.filter((x) => olderSaid(x) === p.id), old = before ? e.papers.find((x) => x.id === before) : undefined
  if (old) for (const x of after) if (!(await joinVersions(projectId, by, old, x))) return false
  return dropProofs(projectId, [p.id])
}
