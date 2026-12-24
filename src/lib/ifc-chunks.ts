// ─── Reading a big IFC in pieces ──────────────────────────────────────────────
// web-ifc can pull a file through a callback instead of taking all its bytes.
// Inside a worker FileReaderSync answers that callback straight from the File,
// so a 500 MB IFC never sits whole in the JavaScript heap next to web-ifc's own
// copy. The far-coordinate scan (ifc-far-coordinates.ts) runs the same way here.

import { FAR_COORDINATE_THRESHOLD, findLengthUnitScale, hasFarCoordinates } from './ifc-far-coordinates'

const MB = 1024 * 1024

/** From this size the converter reads the File in pieces; below it, whole, as always. */
export const STREAM_FROM_BYTES = 100 * MB

const SCAN_CHUNK = 16 * MB
/** A single statement longer than this is scanned as it is instead of being carried on. */
const MAX_CARRY = 48 * MB
const SEMICOLON = 0x3b

export interface ChunkReader {
  readonly size: number
  /** Up to `size` bytes from `offset`; fewer (or none) at the end of the file. Throws when the file cannot be read. */
  read(offset: number, size: number): Uint8Array
  /** The first read failure, kept because web-ifc may rethrow it as something else. */
  readonly error: unknown
}

/** Synchronous reader over a File/Blob, or null where there is none (main thread, tests, Node). */
export function syncBlobReader(blob: Blob): ChunkReader | null {
  const Reader = (globalThis as { FileReaderSync?: new () => { readAsArrayBuffer(b: Blob): ArrayBuffer } }).FileReaderSync
  if (typeof Reader !== 'function') return null
  const fr = new Reader()
  let error: unknown = null
  return {
    size: blob.size,
    get error() { return error },
    read(offset, size) {
      const start = Math.min(Math.max(0, offset), blob.size)
      const end = Math.min(start + Math.max(0, size), blob.size)
      if (end <= start) return new Uint8Array(0)
      try {
        return new Uint8Array(fr.readAsArrayBuffer(blob.slice(start, end)))
      } catch (err) {
        error ??= err
        throw err
      }
    },
  }
}

/** What web-ifc asks for at a time (its TAPE_SIZE), always from a multiple of it. */
export const ENGINE_PIECE = 64 * MB

export interface TwoPassReader extends ChunkReader {
  /** For the scan before the first opening: keeps what it reads for the two passes to come. */
  readonly scan: ChunkReader
  /** Forgets whatever is still kept. */
  release(): void
}

/**
 * web-ifc goes through the file twice each time it opens it, and the converter
 * opens it twice: with the scan, six readings of 500 MB from the disk. This one
 * keeps each piece from the first pass and drops it as the second one takes it,
 * so by the time the geometry starts nothing of the file is left in memory.
 */
export function twoPassReader(source: ChunkReader, piece = ENGINE_PIECE): TwoPassReader {
  const kept = new Map<number, { bytes: Uint8Array; uses: number }>()
  /** `uses`: how many more readings the piece is kept for once this one is served. */
  const load = (start: number, uses: number): Uint8Array => {
    let bytes: Uint8Array
    try { bytes = source.read(start, piece) } catch (err) {
      // Perhaps no memory for one more: without the kept ones there may be.
      if (kept.size === 0) throw err
      kept.clear()
      bytes = source.read(start, piece)
      uses = 0
    }
    if (uses > 0 && bytes.length > 0) kept.set(start, { bytes, uses })
    return bytes
  }
  return {
    size: source.size,
    get error() { return source.error },
    read(offset, size) {
      if (offset % piece !== 0 || size !== piece) return source.read(offset, size)
      const known = kept.get(offset)
      if (!known) return load(offset, 1)
      if (--known.uses <= 0) kept.delete(offset)
      return known.bytes
    },
    scan: {
      size: source.size,
      get error() { return source.error },
      read(offset, size) {
        const start = Math.floor(offset / piece) * piece
        if (offset + size > start + piece) return source.read(offset, size)
        const bytes = kept.get(start)?.bytes ?? load(start, 2)
        return bytes.subarray(offset - start, offset - start + size)
      },
    },
    release() { kept.clear() },
  }
}

/**
 * Calls `visit` with the file cut at statement ends, so nothing it looks for is
 * split between two pieces. Stops when `visit` returns true.
 */
function scan(reader: ChunkReader, chunk: number, visit: (bytes: Uint8Array) => boolean): void {
  let carry = new Uint8Array(0)
  for (let offset = 0; offset < reader.size;) {
    const next = reader.read(offset, chunk)
    if (next.length === 0) return
    offset += next.length
    let bytes = next
    if (carry.length > 0) {
      bytes = new Uint8Array(carry.length + next.length)
      bytes.set(carry)
      bytes.set(next, carry.length)
    }
    let cut = bytes.length
    if (offset < reader.size) {
      const last = bytes.lastIndexOf(SEMICOLON)
      if (last >= 0) cut = last + 1
      else if (bytes.length < MAX_CARRY) cut = 0
    }
    if (cut > 0 && visit(bytes.subarray(0, cut))) return
    carry = bytes.slice(cut)
  }
}

/** hasFarCoordinates() for a file read in pieces: same answer, without holding the file. */
export function hasFarCoordinatesInChunks(
  reader: ChunkReader, thresholdM = FAR_COORDINATE_THRESHOLD, chunk = SCAN_CHUNK,
): boolean {
  let scale: number | null = null
  scan(reader, chunk, (bytes) => (scale = findLengthUnitScale(bytes)) !== null)
  let far = false
  scan(reader, chunk, (bytes) => (far = hasFarCoordinates(bytes, thresholdM, scale ?? 1)))
  return far
}
