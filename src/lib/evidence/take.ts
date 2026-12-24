// ─── Two hundred photos at once ──────────────────────────────────────────────
// First what each one says of itself, which takes seconds, and is kept; then a
// smaller copy to look at; then the original, while there is room. Cut at any
// point, what was kept stays, and dropping the same photos again puts only what
// is missing.

import { readPhotoFile } from './meta'
import { addProofs, changed, keepFile, type Added } from './store'
import type { Proof } from './types'

const WORK_PX = 2048, THUMB_PX = 320
/** Room that is left alone for the rest of the app. */
const LEAVE_BYTES = 300 * 1024 * 1024

export interface Taking {
  total: number
  /** Read and kept, with when and where. */
  read: number
  /** With their picture kept too. */
  pictures: number
  had: number
  /** Files that are not a photo, by name. */
  not: string[]
  /** This browser cannot draw them (a HEIC in Chrome): the original is kept, and there is nothing to look at. */
  blind: string[]
  /** Only their data was kept: no room. */
  noRoom: string[]
  /** Nothing could be kept of them. */
  lost: string[]
  /** Their originals are not here: only the copy. */
  noOriginal: number
  /** New ones, of a camera, that do not say where: many phones take the place out when they hand the photo over. */
  noPlace: number
  done: boolean
}

export const isPhoto = (f: Pick<File, 'name' | 'type'>): boolean => /^image\/(jpe?g|heic|heif|png|webp)$/i.test(f.type) || /\.(jpe?g|heic|heif|png|webp)$/i.test(f.name)

const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')

async function smaller(b: Blob): Promise<{ work: Blob; thumb: Blob } | null> {
  try {
    const full = await createImageBitmap(b, { imageOrientation: 'from-image' })
    try {
      const draw = async (px: number, quality: number): Promise<Blob> => {
        const k = Math.min(1, px / Math.max(full.width, full.height)), c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(full.width * k)); c.height = Math.max(1, Math.round(full.height * k))
        const x = c.getContext('2d'); if (!x) throw new Error('no canvas')
        x.imageSmoothingQuality = 'high'; x.drawImage(full, 0, 0, c.width, c.height)
        const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', quality)); c.width = c.height = 0
        if (!out) throw new Error('no picture')
        return out
      }
      return { work: await draw(WORK_PX, 0.85), thumb: await draw(THUMB_PX, 0.78) }
    } finally { full.close() }
  } catch { return null }
}

async function roomFor(bytes: number): Promise<boolean> {
  try { const e = await navigator.storage?.estimate?.(); return !e?.quota || e.quota - (e.usage ?? 0) - bytes > LEAVE_BYTES } catch { return true }
}

/** `stop.now`: ends after the photo it is at. `tell` is called as it goes, with the whole count each time. */
export async function takePhotos(projectId: string, files: readonly File[], by: string, tell: (t: Taking) => void, stop: { now: boolean } = { now: false }): Promise<Taking> {
  const t: Taking = { total: 0, read: 0, pictures: 0, had: 0, not: files.filter((f) => !isPhoto(f)).map((f) => f.name), blind: [], noRoom: [], lost: [], noOriginal: 0, noPlace: 0, done: false }
  const say = (): void => tell({ ...t }), photos = files.filter(isPhoto), todo: Array<{ f: File; id: string; how: Added }> = []
  t.total = photos.length; say()
  // The browser may empty what it keeps when the disk is full; asked once, and it goes on whatever it answers.
  try { await navigator.storage?.persist?.() } catch { /* it does not have it */ }

  const seen = new Set<string>()
  for (let i = 0; i < photos.length && !stop.now; i += 8) {
    const got = (await Promise.all(photos.slice(i, i + 8).map(async (f): Promise<{ f: File; p: Proof } | null> => {
      try {
        const [read, hash] = await Promise.all([readPhotoFile(f), f.arrayBuffer().then((b) => crypto.subtle.digest('SHA-256', b))])
        return { f, p: { v: 1, id: hex(hash), projectId, kind: read.pano ? 'panorama' : 'photo', name: f.name, type: f.type || 'image/jpeg', bytes: f.size, addedAt: new Date().toISOString(), by, read, said: [], kept: { work: false, original: false } } }
      } catch { t.lost.push(f.name); return null }
    }))).flatMap((x) => { if (!x) return []; if (seen.has(x.p.id)) { t.had++; return [] } seen.add(x.p.id); return [x] })
    const how = await addProofs(got.map((x) => x.p))
    got.forEach((x, k) => {
      if (!how) { t.lost.push(x.f.name); return }
      if (how[k] === 'had') { t.had++; return }
      if (how[k] === 'had-half') t.had++
      if (how[k] === 'new' && x.p.read.model && !x.p.read.place) t.noPlace++
      t.read++; todo.push({ f: x.f, id: x.p.id, how: how[k] })
    })
    say()
  }

  let n = 0
  for (const { f, id } of todo) {
    if (stop.now) break
    const s = await smaller(f), kept = s ? await keepFile(projectId, id, s) : false
    const original = (s ? await roomFor(f.size) : true) && await keepFile(projectId, id, { original: f })
    if (kept || original) t.pictures++
    if (!s && original) t.blind.push(f.name)
    if (!kept && !original) t.noRoom.push(f.name); else if (!original) t.noOriginal++
    say()
    if (++n % 10 === 0) changed(projectId)
  }
  t.done = true; changed(projectId); say()
  return t
}
