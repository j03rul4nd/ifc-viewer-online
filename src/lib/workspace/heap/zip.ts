// ─── A ZIP from outside ──────────────────────────────────────────────────────
// Its list is read first, that is at its end, and nothing is opened until
// somebody asks for that file: 2 GB of photos never sit in memory at once. What
// the list says is not believed: a file that opens into more than it said, or
// into something else, is damaged. A ZIP made to fill the computer is known by
// its list, and is not opened.

import { Inflate } from 'fflate'
import { baseOf, nameOf, safePath } from './names'

export interface Entry { path: string; name: string; size: number; /** What it takes inside the ZIP. */ packed: number; sum: number; at: number; method: number; locked: boolean }
export class Damaged extends Error {}
const stopped = (): Error => new DOMException('aborted', 'AbortError')

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
/** `was`: of the part before. */
export function crcOf(b: Uint8Array, was = 0): number { let c = ~was; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }

const viewOf = async (b: Blob, from: number, to: number): Promise<DataView> => new DataView(await b.slice(from, to).arrayBuffer())
/** Its list is not longer than this in any ZIP that a person makes. */
const MOST_LIST = 64 << 20
const LIST = 0x02014b50, FILE = 0x04034b50, END = 0x06054b50, END64 = 0x06064b50, WAY64 = 0x07064b50
/** A number of 64 bits. Over what fits in a number, it is not true. */
const big = (v: DataView, o: number): number => v.getUint32(o, true) + v.getUint32(o + 4, true) * 2 ** 32

/** The files of a ZIP, without the folders. Null: it is not one, or its end is missing. */
export async function entriesOf(b: Blob, lang = ''): Promise<Entry[] | null> {
  const from = Math.max(0, b.size - 65_557), tail = await viewOf(b, from, b.size)
  let e = tail.byteLength - 22
  // What follows it is a note, and it says how long it is.
  while (e >= 0 && !(tail.getUint32(e, true) === END && e + 22 + tail.getUint16(e + 20, true) <= tail.byteLength)) e--
  if (e < 0) return null
  let size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true), end = from + e
  if (start === 0xffffffff || size === 0xffffffff || tail.getUint16(e + 10, true) === 0xffff) {
    const way = e >= 20 && tail.getUint32(e - 20, true) === WAY64 ? big(tail, e - 12) : -1, v = way >= 0 && way + 56 <= b.size ? await viewOf(b, way, way + 56) : null
    if (v && v.getUint32(0, true) === END64) { size = big(v, 40); start = big(v, 48); end = way }
  }
  // Something was put before it, as in one that opens by itself: all of its places are that much further.
  const move = end - size - start
  if (move < 0 || size > MOST_LIST) return null
  const d = await viewOf(b, start + move, end), out: Entry[] = []
  for (let o = 0; o + 46 <= d.byteLength;) {
    if (d.getUint32(o, true) !== LIST) return null
    const flag = d.getUint16(o + 8, true), n = d.getUint16(o + 28, true), x = d.getUint16(o + 30, true), after = o + 46 + n + x + d.getUint16(o + 32, true)
    if (after > d.byteLength) return null
    let packed = d.getUint32(o + 20, true), full = d.getUint32(o + 24, true), at = d.getUint32(o + 42, true)
    const raw = new Uint8Array(d.buffer, d.byteOffset + o + 46, n); let told: string | null = null
    for (let q = o + 46 + n; q + 4 <= o + 46 + n + x;) {
      const id = d.getUint16(q, true), l = d.getUint16(q + 2, true), stop = Math.min(q + 4 + l, o + 46 + n + x); let k = q + 4
      if (id === 1) { const next = (v: number): number => { if (v !== 0xffffffff || k + 8 > stop) return v; k += 8; return big(d, k - 8) }; full = next(full); packed = next(packed); at = next(at) }
      // Its name again, in UTF-8, by who knew that the other one would not be read.
      else if (id === 0x7075 && l > 5) told = new TextDecoder().decode(new Uint8Array(d.buffer, d.byteOffset + q + 9, stop - q - 9))
      q += 4 + l
    }
    const path = told ?? nameOf(raw, !!(flag & 0x800), lang), link = d.getUint8(o + 5) === 3 && (d.getUint32(o + 38, true) >>> 28) === 10
    // A folder, or a sign that says where another file is: there is nothing in them.
    if (!/[\\/]$/.test(path) && !link) { const p = safePath(path); if (p) out.push({ path: p, name: baseOf(p), size: full, packed, sum: d.getUint32(o + 16, true), at: at + move, method: d.getUint16(o + 10, true), locked: !!(flag & 1) }) }
    o = after
  }
  return out
}

const PIECE = 64 * 1024
/** Its bytes as they come out. `most`: only the first ones, and then its sum cannot be looked at. */
async function out(b: Blob, e: Entry, o: { most?: number; signal?: AbortSignal }): Promise<Uint8Array[]> {
  const h = await viewOf(b, e.at, e.at + 30)
  if (h.byteLength < 30 || h.getUint32(0, true) !== FILE) throw new Damaged(e.name)
  const from = e.at + 30 + h.getUint16(26, true) + h.getUint16(28, true), body = b.slice(from, from + e.packed), parts: Uint8Array[] = []
  if (body.size < e.packed && o.most === undefined) throw new Damaged(e.name)
  let n = 0, sum = 0
  const take = (p: Uint8Array): void => { n += p.length; if (n > e.size) throw new Damaged(e.name); if (o.most === undefined) sum = crcOf(p, sum); if (p.length) parts.push(p) }
  const inflate = e.method === 8 ? new Inflate(take) : null
  try {
    for (let i = 0; i < body.size && (o.most === undefined || n < o.most); i += PIECE) {
      if (o.signal?.aborted) throw stopped()
      // Each wait lets the page draw.
      const p = new Uint8Array(await body.slice(i, i + PIECE).arrayBuffer())
      if (inflate) inflate.push(p, o.most === undefined && i + PIECE >= body.size); else take(p)
    }
  } catch { if (o.signal?.aborted) throw stopped(); if (o.most === undefined || !n) throw new Damaged(e.name) }
  if (o.most === undefined && (n !== e.size || sum !== e.sum)) throw new Damaged(e.name)
  return parts
}
/** The whole file. Throws `Damaged`, or AbortError. */
export const openEntry = async (b: Blob, e: Entry, signal?: AbortSignal): Promise<File> => new File(await out(b, e, { signal }) as BlobPart[], e.name)
/** How it begins, to know what it is. */
export async function headOf(b: Blob, e: Entry, most: number): Promise<Uint8Array> {
  const parts = await out(b, e, { most }).catch(() => []), all = new Uint8Array(Math.min(most, parts.reduce((n, p) => n + p.length, 0))); let o = 0
  for (const p of parts) { if (o >= all.length) break; all.set(p.subarray(0, all.length - o), o); o += p.length }
  return all
}

// ── What it is, by its list ───────────────────────────────────────────────────

export type Inside = 'issues' | 'model' | 'table' | 'document'
/** Many files are a ZIP under another name, and those are not opened. Null: it is only a ZIP. */
export function insideOf(l: readonly Entry[]): Inside | null {
  const has = (r: RegExp): boolean => l.some((e) => r.test(e.path))
  if (has(/^bcf\.version$/i) || has(/^[0-9a-f-]{36}\/markup\.bcf$/i)) return 'issues'
  if (has(/^\[Content_Types\]\.xml$/i)) return has(/^xl\//) ? 'table' : 'document'
  if (has(/^META-INF\/manifest\.xml$/) && has(/^content\.xml$/)) return 'document'
  return null
}
