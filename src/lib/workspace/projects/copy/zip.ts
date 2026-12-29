// ─── The ZIP of a copy, out and in ───────────────────────────────────────────
// Nothing big is ever in memory whole: a file is read and written a piece at a
// time, and coming in it is looked at against the sum that the ZIP has of it.

import { Gunzip, gzipSync, Inflate, strFromU8, strToU8, Zip, ZipPassThrough } from 'fflate'
import { crcOf, Damaged } from '../../heap/zip'

export { Damaged }
const CHUNK = 8 * 1024 * 1024
/** A plain ZIP cannot go past 4 GB, nor have more files than fit in 16 bits. */
export const MAX_FULL_BYTES = 3.9e9, MAX_ENTRIES = 60_000

/** Text that repeats itself: a tenth of its size. The IFC files are kept as they are. */
// With no hour inside: the same thing is always the same bytes, and that is how ../../share knows that nothing changed.
export const zipped = (v: unknown): Blob => new Blob([gzipSync(strToU8(JSON.stringify(v)), { mtime: 0 }) as BlobPart])
/** A small file can open into one that fills the memory: past this it is not ours. */
const MAX_ROW = 400e6
export function gunzip(b: Uint8Array): string {
  const parts: Uint8Array[] = [], g = new Gunzip((x) => { size += x.length; if (size > MAX_ROW) throw new Error('too big'); parts.push(x) })
  let size = 0
  for (let i = 0; i < b.length; i += 65_536) g.push(b.subarray(i, i + 65_536), i + 65_536 >= b.length)
  const all = new Uint8Array(size)
  let at = 0
  for (const x of parts) { all.set(x, at); at += x.length }
  return strFromU8(all)
}
export const unzipped = (b: Uint8Array): unknown => JSON.parse(gunzip(b))
export const bytesOf = async (b: Blob): Promise<Uint8Array> => new Uint8Array(await b.arrayBuffer())

export type Entries = ReadonlyMap<string, () => Promise<Blob>>
/**
 * An entry that says who made it. Without that, a ZIP says it is of DOS, and the `unzip` of Linux writes "Imágenes" with
 * other letters even though its name is marked as Unicode. The permissions go with it: without them the file opens for nobody.
 */
export function entry(name: string): ZipPassThrough { const f = new ZipPassThrough(name); f.os = 3; f.attrs = (0o100644 << 16) >>> 0; return f }
/** What an entry takes in the ZIP besides its contents: its name goes twice. */
export const roomOf = (name: string): number => 2 * strToU8(name).length + 100

/** What gives null is not written: it was here when it was counted, and is not any more. `tell`: bytes written. */
export async function writeZip(list: ReadonlyArray<readonly [string, () => Promise<Blob | null>]>, tell?: (bytes: number) => void, gone?: (name: string) => void): Promise<Blob> {
  const done: Blob[] = []
  let parts: Uint8Array[] = [], failed: Error | null = null, n = 0
  // Blobs live outside the memory of the page, so a big copy does not fill it.
  const flush = (): void => { if (parts.length) { done.push(new Blob(parts as BlobPart[])); parts = [] } }
  const zip = new Zip((e, data) => { if (e) failed = e; else parts.push(data) })
  for (const [name, get] of list) {
    const b = await get()
    if (!b) { gone?.(name); continue }
    const f = entry(name); zip.add(f)
    for (let i = 0; i < b.size; i += CHUNK) { const p = await bytesOf(b.slice(i, i + CHUNK)); f.push(p); n += p.length; flush(); tell?.(n) }
    f.push(new Uint8Array(0), true)
    if (failed) throw failed
  }
  zip.end(); flush()
  if (failed) throw failed
  return new Blob(done, { type: 'application/zip' })
}

export interface Opened { entries: Map<string, () => Promise<Blob>>; /** The list of the ZIP is damaged: there was more in it, and nobody knows what. */ cut: boolean }
/**
 * The entries of a ZIP by name, read from its index, so a file of gigabytes is never in memory whole. Null when it is not
 * a ZIP or is cut short. Each one is checked when it is asked for: `Damaged` when it is not what was put in.
 */
export async function openZip(z: Blob): Promise<Opened | null> {
  const from = Math.max(0, z.size - 65_557), tail = new DataView(await z.slice(from).arrayBuffer())
  let e = tail.byteLength - 22
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) return null
  const size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true)
  if (at + size > z.size) return null
  const d = new DataView(await z.slice(at, at + size).arrayBuffer()), entries: Opened['entries'] = new Map()
  let i = 0, n = 0
  while (i + 46 <= d.byteLength && d.getUint32(i, true) === 0x02014b50) {
    const method = d.getUint16(i + 10, true), sum = d.getUint32(i + 16, true), len = d.getUint32(i + 20, true), full = d.getUint32(i + 24, true), l = d.getUint16(i + 28, true), start = d.getUint32(i + 42, true), next = i + 46 + l + d.getUint16(i + 30, true) + d.getUint16(i + 32, true)
    if (next > d.byteLength) break
    const name = strFromU8(new Uint8Array(d.buffer, i + 46, l))
    entries.set(name, () => take(z, { name, method, sum, len, full, start }))
    i = next; n++
  }
  return { entries, cut: (n & 0xffff) !== tail.getUint16(e + 10, true) }
}
export const zipEntries = async (z: Blob): Promise<Map<string, () => Promise<Blob>> | null> => (await openZip(z))?.entries ?? null

async function take(z: Blob, e: { name: string; method: number; sum: number; len: number; full: number; start: number }): Promise<Blob> {
  try {
    const h = new DataView(await z.slice(e.start, e.start + 30).arrayBuffer())
    if (h.getUint32(0, true) !== 0x04034b50) throw new Damaged(e.name)
    const body = e.start + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = z.slice(body, body + e.len)
    let sum = 0, n = 0, wait: Uint8Array[] = [], held = 0
    const done: Blob[] = [], out = (p: Uint8Array): void => { n += p.length; if (n > e.full) throw new Damaged(e.name); sum = crcOf(p, sum); if (e.method) { wait.push(p); held += p.length } }
    // Ours are stored as they are; somebody may have zipped the folder again.
    const open = e.method === 0 ? null : e.method === 8 ? new Inflate(out) : undefined
    if (open === undefined) throw new Damaged(e.name)
    // What is packed can open into a thousand times its size: smaller pieces.
    const piece = open ? CHUNK / 32 : CHUNK
    for (let i = 0; i < raw.size; i += piece) {
      const p = await bytesOf(raw.slice(i, i + piece))
      if (open) open.push(p, i + piece >= raw.size); else out(p)
      if (held > CHUNK) { done.push(new Blob(wait as BlobPart[])); wait = []; held = 0 }
    }
    if (n !== e.full || sum !== e.sum) throw new Damaged(e.name)
    return open ? new Blob([...done, ...wait] as BlobPart[]) : raw
  } catch (x) { throw x instanceof Damaged ? x : new Damaged(e.name) }
}
