// ─── Two hundred photos at once ──────────────────────────────────────────────
// First what each one says of itself, which takes seconds, and is kept; then a
// smaller copy to look at; then the original, while there is room. Cut at any
// point, what was kept stays, and dropping the same photos again puts only what
// is missing. The photos of an iPhone take seconds each where the browser does not
// open them: first come their originals and the little picture that each one
// carries, so there is something to look at, and a page that is closed goes on later.

import { dropNote, noteTaking } from './left-out'
import { heicTo, isHeicFile, needsReader } from '../photos/heic'
import { copier, lanes, SIZES, type NoCopy } from './copies'
import { readPhotoFile, saysNothing } from './meta'
import { addProofs, changed, dropProofs, fileOf, keepFile, type Added } from './store'
import { withReading } from './inside-scan'
import type { Reading } from './meta'
import type { Proof } from './types'

const AT_ONCE = 16, SHOW_MS = 2500, SAY_MS = 250
/** Room that is left alone for the rest of the app. */
const LEAVE_BYTES = 300 * 1024 * 1024

/** One photo on its way. `part`: how much of its picture is made, from 0 to 1. */
export interface Coming { id: string; name: string; state: 'waiting' | 'ready' | 'bad'; part: number }

export interface Taking {
  total: number
  /** The ones whose picture is being made, in the order they came. */
  coming: Coming[]
  /** They were here already and could not be seen: only their pictures are made. */
  mending?: true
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
  /** The original is kept and there is nothing to look at: this browser does not draw them, or they are cut or damaged. */
  blind: Array<{ name: string; why: 'cannot' | 'damaged' }>
  /** What opens them did not come, for the network: their originals are kept, and it is tried again. */
  later: string[]
  /** Somebody stopped it: how many were left out. */
  left: number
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

const nothing = (total: number): Taking => ({ total, coming: [], ids: [], read: 0, pictures: 0, had: 0, healed: 0, fresh: [], unsaved: 0, not: [], blind: [], later: [], left: 0, noRoom: [], lost: [], noOriginal: 0, noPlace: 0, done: false })

/** Who is told, and how often: the bar moves four times a second at most, because each time it is drawn again. */
function teller(projectId: string, t: Taking, tell: (t: Taking) => void): { say(now?: boolean): void; show(now?: boolean): void } {
  let said = -Infinity, told = -Infinity
  return {
    say: (now = false) => { if (now || performance.now() - said > SAY_MS) { said = performance.now(); tell({ ...t }) } },
    // The first ones are seen at once, and the rest from time to time.
    show: (now = false) => { if (now || performance.now() - told > SHOW_MS) { changed(projectId); told = performance.now() } },
  }
}

interface Todo { get: () => Promise<Blob | null>; name: string; bytes: number; id: string; how: Added; empty: boolean; placed: boolean; /** Its original is kept already. */ safe: boolean }

/** `stop`: the ones that are not whole yet are left out. `tell` is called as it goes, with the whole count each time. */
export async function takePhotos(projectId: string, files: readonly File[], by: string, tell: (t: Taking) => void, stop?: AbortSignal, /** What is known of a file by where it came in, for what it does not say. */ more?: (f: File) => Partial<Reading> | undefined): Promise<Taking> {
  const photos = files.filter(isPhoto), t: Taking = { ...nothing(photos.length), not: files.filter((f) => !isPhoto(f)).map((f) => f.name) }, { say, show } = teller(projectId, t, tell), todo: Todo[] = []
  say(true)
  // The browser may empty what it keeps when the disk is full; asked once, and it goes on whatever it answers.
  try { await navigator.storage?.persist?.() } catch { /* it does not have it */ }

  const seen = new Set<string>()
  let looked = 0
  noteTaking(projectId, photos.length, 0)
  for (let i = 0; i < photos.length && !stop?.aborted; i += AT_ONCE) {
    const got = (await Promise.all(photos.slice(i, i + AT_ONCE).map(async (f): Promise<{ f: File; p: Proof } | null> => {
      try {
        const [own, hash] = await Promise.all([readPhotoFile(f), f.arrayBuffer().then((b) => { if (!looksLikePhoto(new Uint8Array(b, 0, Math.min(12, b.byteLength)))) throw new Error('not a photo'); return crypto.subtle.digest('SHA-256', b) })])
        const known = more?.(f), read = known ? withReading(own, known) : own
        return { f, p: { v: 1, id: hex(hash), projectId, kind: read.pano ? 'panorama' : 'photo', name: f.name, type: f.type || 'image/jpeg', bytes: f.size, addedAt: new Date().toISOString(), by, read, said: [], kept: { work: false, original: false } } }
      } catch { t.lost.push(f.name); return null }
    }))).flatMap((x) => { if (!x) return []; if (seen.has(x.p.id)) { t.had++; return [] } seen.add(x.p.id); return [x] })
    looked = Math.min(photos.length, i + AT_ONCE)
    const how = await addProofs(got.map((x) => x.p), true)
    got.forEach((x, k) => {
      if (!how) { t.unsaved++; return }
      t.ids.push(x.p.id)
      if (how[k] === 'had') { t.had++; return }
      if (how[k] === 'new') t.fresh.push(x.p.id)
      // A picture of a walk goes to its place by its hour: nobody is asked for its original.
      if (how[k] === 'new' && !x.p.read.place && !x.p.read.pano) t.noPlace++
      t.read++; t.coming.push({ id: x.p.id, name: x.f.name, state: 'waiting', part: 0 })
      todo.push({ get: () => Promise.resolve(x.f), name: x.f.name, bytes: x.f.size, id: x.p.id, how: how[k], empty: saysNothing(x.p.read), placed: !!x.p.read.place, safe: false })
    })
    show(); say(); noteTaking(projectId, photos.length, looked)
  }
  // Stopped by a person: they know it, and it is said with its number.
  dropNote(projectId)
  if (todo.length) show(true)
  await pictures(projectId, t, todo, say, show, stop)
  if (stop?.aborted) {
    // What has its picture stays. The rest is as if it had not been dropped: half a photo is no use to anybody.
    const half = todo.filter((x) => x.how === 'new' && t.coming.some((c) => c.id === x.id && c.state === 'waiting'))
    if (half.length && await dropProofs(projectId, half.map((x) => x.id))) for (const x of half) forget(t, x)
    t.left = photos.length - looked + half.length
  }
  t.done = true; changed(projectId); say(true)
  return t
}

/** It is not here after all. */
function forget(t: Taking, x: Todo): void {
  if (!x.placed && t.noPlace) t.noPlace--
  for (const l of [t.ids, t.fresh]) { const i = l.indexOf(x.id); if (i >= 0) l.splice(i, 1) }
}

/** The copies to look at. */
async function pictures(projectId: string, t: Taking, todo: readonly Todo[], say: (now?: boolean) => void, show: (now?: boolean) => void, stop?: AbortSignal): Promise<void> {
  const line = new Map(t.coming.map((c) => [c.id, c])), quick = peeks(projectId, todo, stop)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(lanes(), todo.length) }, async () => {
    const make = copier()
    try {
      while (!stop?.aborted && next < todo.length) {
        const x = todo[next++], { id, name, how } = x, c = line.get(id)!, f = await x.get()
        const s = f ? await make.copy(f, { stop, step: (part) => { c.part = part; say() } }) : 'cannot'
        if (s === 'stopped') return
        await quick
        const no: NoCopy | null = typeof s === 'string' ? s : null, copies = typeof s === 'string' ? null : s
        // It starts like a photo and there is nothing in it: neither a picture nor a date.
        if (no && no !== 'reader' && x.empty && how === 'new' && await dropProofs(projectId, [id])) { c.state = 'bad'; t.lost.push(name); forget(t, x); say(); continue }
        const room = x.safe || !f ? true : copies ? await roomFor(x.bytes) : true
        // All in one go; if it does not fit, what is looked at before the original.
        const all = room && !!f && await keepFile(projectId, id, { ...copies, ...(x.safe ? {} : { original: f }) }), kept = !!copies && (all || await keepFile(projectId, id, { ...copies }))
        c.state = kept ? 'ready' : 'bad'
        if (kept || all) { t.pictures++; if (how === 'had-half' && kept) t.healed++ }
        if (no && all) { if (no === 'reader') t.later.push(name); else t.blind.push({ name, why: no === 'cannot' ? 'cannot' : 'damaged' }) }
        if (!kept && !all) t.noRoom.push(name); else if (!all && !x.safe) t.noOriginal++
        show(); say()
      }
    } finally { make.end() }
  }))
}

/** Where this browser does not open the photos of an iPhone, their originals go in first, each with the little picture that it carries. */
async function peeks(projectId: string, todo: readonly Todo[], stop?: AbortSignal): Promise<void> {
  try {
    const heic: Array<{ x: Todo; f: Blob }> = []
    for (const x of todo) { if (stop?.aborted) return; const f = await x.get(); if (f && await isHeicFile(f)) heic.push({ x, f }) }
    if (!heic.length || !(await needsReader(heic[0].f))) return
    await Promise.all(heic.map(async ({ x, f }) => {
      const small = await heicTo(f, [SIZES.thumb], { small: true, stop }).then((r) => r.out[0], () => null)
      if (stop?.aborted) return
      if (!x.safe && await roomFor(x.bytes * 2)) x.safe = await keepFile(projectId, x.id, { original: f, ...(small ? { thumb: small } : {}) })
      else if (small) await keepFile(projectId, x.id, { thumb: small })
    }))
  } catch { /* they come later, whole */ }
}

/** The ones that were kept when nothing here could open them, or whose page was closed in the middle: `kept.original` and no `kept.work`. */
export async function mendPhotos(projectId: string, proofs: readonly Proof[], tell: (t: Taking) => void, stop?: AbortSignal): Promise<Taking> {
  const t: Taking = { ...nothing(proofs.length), mending: true, read: proofs.length, coming: proofs.map((p) => ({ id: p.id, name: p.name, state: 'waiting', part: 0 })) }, { say, show } = teller(projectId, t, tell)
  say(true)
  await pictures(projectId, t, proofs.map((p) => ({ get: () => fileOf(p.id, 'original'), name: p.name, bytes: p.bytes, id: p.id, how: 'had-half', empty: false, placed: true, safe: true })), say, show, stop)
  t.done = true; changed(projectId); say(true)
  return t
}
