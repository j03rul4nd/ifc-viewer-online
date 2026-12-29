// ─── A heap, before anybody looks inside ─────────────────────────────────────
// What was dropped or chosen, with what is in its folders and in its ZIPs, as a
// list of things that are opened when their turn comes. A ZIP is opened, and one
// inside it too, but no further. What is not opened is not lost: it is a thing
// of the list, closed, and it is said why.

import { isJunk } from './names'
import { entriesOf, headOf, insideOf, openEntry, type Entry } from './zip'

export interface Loose { file: File; /** Folders included. */ path: string }
export interface Gathered { files: Loose[]; junk: number; /** The system did not let us read them, by name. */ unread: string[]; /** There are more than we take in one go. */ more: boolean }

/** The limits of the viewer (lib/loading/expand-drop). */
export const MOST_THINGS = 5000, MOST_BYTES = 4 * 1024 ** 3
/** A ZIP that grows more than this is not of a building: a model grows ten times, and an empty drawing fifty. */
const MOST_GROWTH = 100, SMALL = 256 * 1024 ** 2

/** Both lists were read while the drop lasted (sections/round/grab). */
export async function gather({ plain, entries }: { plain: readonly File[]; entries: readonly FileSystemEntry[] }): Promise<Gathered> {
  const out: Gathered = { files: [], junk: 0, unread: [], more: false }
  const add = (file: File, path: string): void => { if (isJunk(path)) out.junk++; else if (out.files.length >= MOST_THINGS) out.more = true; else out.files.push({ file, path }) }
  const read = async (e: FileSystemEntry): Promise<void> => {
    if (out.more) return
    const path = e.fullPath.replace(/^\//, '') || e.name
    if (e.isFile) { try { add(await new Promise<File>((res, rej) => (e as FileSystemFileEntry).file(res, rej)), path) } catch { out.unread.push(e.name) } return }
    // Its things are counted one by one: "5 files of the system" is what a person sees in it.
    const reader = (e as FileSystemDirectoryEntry).createReader()
    try {
      for (;;) {
        // It gives them in batches until one is empty.
        const some = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej))
        if (!some.length) return
        for (const x of some) await read(x)
      }
    } catch { out.unread.push(e.name) }
  }
  if (entries.some((e) => e.isDirectory)) for (const e of entries) await read(e)
  else for (const f of plain) add(f, f.webkitRelativePath || f.name)
  return out
}

/** Why a file that has others inside was left closed. `deep`: a ZIP in a ZIP in a ZIP. `other`: a RAR and its family. */
export type Closed = 'locked' | 'damaged' | 'too-much' | 'too-many' | 'deep' | 'other'
export interface Thing {
  path: string; name: string; size: number
  /** The sum that its ZIP says it has: two with another one are not the same file. */
  sum?: number
  closed?: Closed
  head(n: number): Promise<Uint8Array>
  /** Throws `Damaged` when what comes out is not whole. */
  open(signal?: AbortSignal): Promise<File>
}
const looseThing = ({ file, path }: Loose, closed?: Closed): Thing => ({ path, name: file.name, size: file.size, ...(closed ? { closed } : {}), head: async (n) => new Uint8Array(await file.slice(0, n).arrayBuffer()), open: async () => file })
const thingOf = (zip: Blob, e: Entry, at: string, closed?: Closed): Thing => ({ path: `${at}/${e.path}`, name: e.name, size: e.size, sum: e.sum, ...(closed ? { closed } : {}), head: (n) => headOf(zip, e, n), open: (signal) => openEntry(zip, e, signal) })

export const isZipName = (n: string): boolean => /\.zip$/i.test(n)
const isPacked = (n: string): boolean => /\.(rar|7z|tar|gz|tgz|xz|bz2|zst)$/i.test(n)

/** A ZIP that is one thing. With nothing in it, it weighs nothing, whatever its own list takes. */
const shut = (why: Closed | 'whole' | 'empty', make: (c?: Closed) => Thing): Thing => (why === 'whole' ? make() : why === 'empty' ? { ...make(), size: 0 } : make(why))
/** The things of a heap, and how many files of the system were left out. */
export async function thingsOf(files: readonly Loose[], o: { lang?: string; signal?: AbortSignal } = {}): Promise<{ things: Thing[]; junk: number }> {
  const things: Thing[] = []; let junk = 0, bytes = 0
  /** Null: it was opened. */
  const unzip = async (zip: File, at: string, deep: boolean): Promise<Closed | null | 'whole' | 'empty'> => {
    const l = await entriesOf(zip, o.lang).catch(() => null); if (!l) return 'damaged'
    // A BCF or an Excel with the name of a ZIP.
    if (insideOf(l)) return 'whole'
    if (l.some((e) => e.locked)) return 'locked'
    if (l.some((e) => e.method !== 0 && e.method !== 8)) return 'other'
    const inside = l.filter((e) => !isJunk(e.path)), full = l.reduce((n, e) => n + e.size, 0), packed = l.reduce((n, e) => n + e.packed, 0)
    if (!inside.length) { junk += l.length; return 'empty' }
    if (things.length + inside.length > MOST_THINGS) return 'too-many'
    // `packed` over its own size: the same bytes are counted many times.
    if (bytes + full > MOST_BYTES || packed > zip.size || (full > SMALL && full > packed * MOST_GROWTH)) return 'too-much'
    bytes += full; junk += l.length - inside.length
    for (const e of inside) {
      if (o.signal?.aborted) return null
      if (!isZipName(e.name)) { things.push(thingOf(zip, e, at, isPacked(e.name) ? 'other' : undefined)); continue }
      if (deep) { things.push(thingOf(zip, e, at, 'deep')); continue }
      const f = await openEntry(zip, e, o.signal).catch(() => null), why = f ? await unzip(f, `${at}/${e.path}`, true) : 'damaged'
      if (why) things.push(shut(why, (c) => thingOf(zip, e, at, c)))
    }
    return null
  }
  for (const x of files) {
    if (o.signal?.aborted) break
    if (!isZipName(x.file.name) || !x.file.size) { things.push(looseThing(x, isPacked(x.file.name) ? 'other' : undefined)); continue }
    const why = await unzip(x.file, x.path, false)
    if (why) things.push(shut(why, (c) => looseThing(x, c)))
  }
  return { things, junk }
}

const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
export const printOf = async (b: Blob): Promise<string> => hex(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))
/** Which ones are another one again, byte by byte whatever they are called: the first of them stays. Only the ones that weigh the same are read. */
export async function sameOf(things: readonly Thing[], o: { most: number; signal?: AbortSignal }): Promise<Map<Thing, Thing>> {
  const by = new Map<number, Thing[]>(), out = new Map<Thing, Thing>()
  for (const t of things) if (t.size && t.size <= o.most) by.set(t.size, [...(by.get(t.size) ?? []), t])
  for (const l of by.values()) {
    if (l.length < 2) continue
    const seen = new Map<string, Thing>()
    for (const t of l) {
      if (o.signal?.aborted) return out
      if (t.sum !== undefined && l.every((x) => x === t || (x.sum !== undefined && x.sum !== t.sum))) continue
      // Damaged: it is said when its turn comes.
      const p = await t.open(o.signal).then(printOf).catch(() => null); if (!p) continue
      const first = seen.get(p); if (first) out.set(t, first); else seen.set(p, t)
    }
  }
  return out
}
