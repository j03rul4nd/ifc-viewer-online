// ─── Several ZIPs that are one folder ────────────────────────────────────────
// Nothing is compressed: photos and documents already are. Each file is read a
// piece at a time, its sum is made as it goes by, and what is written goes out of
// the memory of the page. All the parts stay open until the end, so that the first
// page, that is written last, goes in the first one.

import { Zip } from 'fflate'
import { entry } from '../projects/copy/zip'
import { Sha256 } from './sha'

/** A plain ZIP cannot go past 4 GB, nor have more than 65,535 files. */
export const MOST_BYTES = 3.9e9
const MOST_FILES = 65_000, CHUNK = 8 * 1024 * 1024
/** What a ZIP writes for each file besides it: two heads with its name, and its size after it. */
const extra = (path: string): number => 30 + 46 + 16 + 2 * new TextEncoder().encode(path).length + 32

interface Part { zip: Zip; done: Blob[]; now: Uint8Array[]; size: number; files: number; failed: Error | null }

export class Parts {
  private l: Part[] = []
  constructor(private max = MOST_BYTES, /** Kept free in the first one, for its first page. */ private spare = 0) {}
  get count(): number { return Math.max(1, this.l.length) }

  private open(): Part {
    const p: Part = { zip: null as unknown as Zip, done: [], now: [], size: 22, files: 0, failed: null }
    p.zip = new Zip((e, data) => { if (e) p.failed = e; else p.now.push(data) }); this.l.push(p)
    return p
  }
  private flush(p: Part): void { if (p.now.length) { p.done.push(new Blob(p.now as BlobPart[])); p.now = [] } if (p.failed) throw p.failed }
  private room(size: number, last: boolean): Part | undefined { return this.l.find((p, i) => p.files < MOST_FILES && p.size + size <= this.max - (i || last ? 0 : this.spare)) }

  /** Can it go in any ZIP at all? */
  fits(path: string, size: number): boolean { return size + extra(path) + 22 <= this.max - (this.l.length ? 0 : this.spare) }
  /** Its sum. `last`: one of the first page, that may use the room kept for it. */
  async add(path: string, f: Blob, last = false): Promise<string> {
    const size = f.size + extra(path), p = this.room(size, last) ?? this.open(), z = entry(path), sum = new Sha256()
    p.size += size; p.files++; p.zip.add(z)
    for (let i = 0; i < f.size; i += CHUNK) { const b = new Uint8Array(await f.slice(i, i + CHUNK).arrayBuffer()); sum.add(b); z.push(b); this.flush(p) }
    z.push(new Uint8Array(0), true); this.flush(p)
    return sum.hex()
  }
  end(): Blob[] { return this.l.map((p) => { p.zip.end(); this.flush(p); return new Blob(p.done, { type: 'application/zip' }) }) }
}
