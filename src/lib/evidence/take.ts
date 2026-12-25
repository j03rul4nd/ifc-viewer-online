// ─── Two hundred photos at once ──────────────────────────────────────────────
// First what each one says of itself, which takes seconds, and is kept; then a
// smaller copy to look at; then the original, while there is room. Cut at any
// point, what was kept stays, and dropping the same photos again puts only what
// is missing.

import { copier, lanes } from './copies'
import { readPhotoFile, saysNothing } from './meta'
import { addProofs, changed, dropProofs, keepFile, type Added } from './store'
import type { Proof } from './types'

const AT_ONCE = 16, SHOW_MS = 2500, SAY_MS = 250
/** Room that is left alone for the rest of the app. */
const LEAVE_BYTES = 300 * 1024 * 1024

export interface Taking {
  total: number
  /** Of the ones that are here now, new or not, in the order they came. */
  ids: string[]
  /** Read and kept, with when and where. */
  read: number
  /** With their picture kept too. */
  pictures: number
  had: number
  /** They were here without their picture, and now they have it. */
  healed: number
  /** Added now: what an undo takes away. */
  fresh: string[]
  /** Files that are not a photo, by name. */
  not: string[]
  /** This browser cannot draw them (a HEIC in Chrome): the original is kept, and there is nothing to look at. */
  blind: string[]
  /** Only their data was kept: no room. */
  noRoom: string[]
  /** They cannot be read: they are not a photo inside, or they are cut. */
  lost: string[]
  /** The browser did not let us keep anything of them. */
  unsaved: number
  /** Their originals are not here: only the copy. */
  noOriginal: number
  /** New ones that do not say where: many phones take the place out when they hand the photo over. */
  noPlace: number
  done: boolean
}

export const isPhoto = (f: Pick<File, 'name' | 'type'>): boolean => /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type) || /\.(jpe?g|heic|heif|png|webp)$/i.test(f.name)

/** By what it is inside, not by its name: JPEG, PNG, WebP, or the family of HEIC. */
export function looksLikePhoto(b: Uint8Array): boolean {
  const t = String.fromCharCode(...b.subarray(0, 12))
  return (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || t.startsWith('\x89PNG') || (t.startsWith('RIFF') && t.slice(8) === 'WEBP') || t.slice(4, 8) === 'ftyp'
}

const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')

async function roomFor(bytes: number): Promise<boolean> {
  try { const e = await navigator.storage?.estimate?.(); return !e?.quota || e.quota - (e.usage ?? 0) - bytes > LEAVE_BYTES } catch { return true }
}

/** `stop.now`: ends after the photo it is at. `tell` is called as it goes, with the whole count each time. */
export async function takePhotos(projectId: string, files: readonly File[], by: string, tell: (t: Taking) => void, stop: { now: boolean } = { now: false }): Promise<Taking> {
  const t: Taking = { total: 0, ids: [], read: 0, pictures: 0, had: 0, healed: 0, fresh: [], unsaved: 0, not: files.filter((f) => !isPhoto(f)).map((f) => f.name), blind: [], noRoom: [], lost: [], noOriginal: 0, noPlace: 0, done: false }
  // The bar moves four times a second at most: each time, the page is drawn again.
  let said = -Infinity
  const say = (now = false): void => { if (now || performance.now() - said > SAY_MS) { said = performance.now(); tell({ ...t }) } }, photos = files.filter(isPhoto), todo: Array<{ f: File; id: string; how: Added; empty: boolean; placed: boolean }> = []
  t.total = photos.length; say(true)
  // The browser may empty what it keeps when the disk is full; asked once, and it goes on whatever it answers.
  try { await navigator.storage?.persist?.() } catch { /* it does not have it */ }

  // The first ones are seen at once, and the rest from time to time.
  let told = -Infinity
  const show = (): void => { if (performance.now() - told > SHOW_MS) { changed(projectId); told = performance.now() } }
  const seen = new Set<string>()
  for (let i = 0; i < photos.length && !stop.now; i += AT_ONCE) {
    const got = (await Promise.all(photos.slice(i, i + AT_ONCE).map(async (f): Promise<{ f: File; p: Proof } | null> => {
      try {
        const [read, hash] = await Promise.all([readPhotoFile(f), f.arrayBuffer().then((b) => { if (!looksLikePhoto(new Uint8Array(b, 0, Math.min(12, b.byteLength)))) throw new Error('not a photo'); return crypto.subtle.digest('SHA-256', b) })])
        return { f, p: { v: 1, id: hex(hash), projectId, kind: read.pano ? 'panorama' : 'photo', name: f.name, type: f.type || 'image/jpeg', bytes: f.size, addedAt: new Date().toISOString(), by, read, said: [], kept: { work: false, original: false } } }
      } catch { t.lost.push(f.name); return null }
    }))).flatMap((x) => { if (!x) return []; if (seen.has(x.p.id)) { t.had++; return [] } seen.add(x.p.id); return [x] })
    const how = await addProofs(got.map((x) => x.p), true)
    got.forEach((x, k) => {
      if (!how) { t.unsaved++; return }
      t.ids.push(x.p.id)
      if (how[k] === 'had') { t.had++; return }
      if (how[k] === 'new') t.fresh.push(x.p.id)
      // A picture of a walk goes to its place by its hour: nobody is asked for its original.
      if (how[k] === 'new' && !x.p.read.place && !x.p.read.pano) t.noPlace++
      t.read++; todo.push({ f: x.f, id: x.p.id, how: how[k], empty: saysNothing(x.p.read), placed: !!x.p.read.place })
    })
    show(); say()
  }
  if (todo.length) { changed(projectId); told = performance.now() }

  let next = 0
  await Promise.all(Array.from({ length: Math.min(lanes(), todo.length) }, async () => {
    const make = copier()
    try {
      while (!stop.now && next < todo.length) {
        const { f, id, how, empty, placed } = todo[next++], s = await make.copy(f)
        // It starts like a photo and there is nothing in it: neither a picture nor a date.
        if (!s && empty && how === 'new' && !/\.hei[cf]$/i.test(f.name) && await dropProofs(projectId, [id])) { t.lost.push(f.name); if (!placed && t.noPlace) t.noPlace--; for (const l of [t.ids, t.fresh]) l.splice(l.indexOf(id), 1); say(); continue }
        const room = s ? await roomFor(f.size) : true
        // All in one go; if it does not fit, what is looked at before the original.
        const all = room && await keepFile(projectId, id, { ...s, original: f }), kept = !!s && (all || await keepFile(projectId, id, { ...s }))
        if (kept || all) { t.pictures++; if (how === 'had-half') t.healed++ }
        if (!s && all) t.blind.push(f.name)
        if (!kept && !all) t.noRoom.push(f.name); else if (!all) t.noOriginal++
        show(); say()
      }
    } finally { make.end() }
  }))
  t.done = true; changed(projectId); say(true)
  return t
}
