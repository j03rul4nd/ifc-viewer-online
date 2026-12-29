// ─── Checking a big IFC straight from the disk ───────────────────────────────
// The checks open the IFC again in their own worker. Sending that worker a copy
// of a 454 MB file, on top of the one the viewer keeps and the one web-ifc
// makes, is what took the tab from 2 to 3.6 GB right after the model appeared.
// The worker gets the File instead and reads it in pieces.
//
// The file on the disk may have been saved again since the model was opened (a
// new export over the old one), so a few samples of the opened bytes go with
// it. If they differ, or the file cannot be read, the worker asks for the bytes.

import { STREAM_FROM_BYTES, syncBlobReader, type ChunkReader } from '../ifc-chunks'
import { HEAD_BYTES, keepHead, letGo } from './let-go'

/** Also what is read as the header: every reader of it stops at 8 KB. */
const SAMPLE = 16 * 1024
const SAMPLES = 16

export interface IfcOnDisk {
  file: Blob
  /** Evenly spread over the file; the first is its start, the last its end. */
  samples: { offset: number; bytes: ArrayBuffer }[]
}

/** What to send instead of a copy of `buffer`, or null when the copy is the way. */
export function onDisk(file: Blob | null | undefined, buffer: ArrayBuffer, from = STREAM_FROM_BYTES): IfcOnDisk | null {
  if (!file || file.size !== buffer.byteLength || buffer.byteLength < Math.max(from, SAMPLE)) return null
  const last = buffer.byteLength - SAMPLE
  const samples = Array.from({ length: SAMPLES }, (_, i) => {
    const offset = Math.floor((last * i) / (SAMPLES - 1))
    return { offset, bytes: buffer.slice(offset, offset + SAMPLE) }
  })
  return { file, samples }
}

/** The worker's answer when it needs the bytes after all. */
export interface NeedBytes { type: 'need-bytes'; id: string }
export function asksForBytes(msg: unknown): msg is NeedBytes {
  return (msg as { type?: unknown } | null)?.type === 'need-bytes'
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i])
}

/** A reader over the same file that was opened, or null: ask for the bytes. */
export function readerFor(disk: IfcOnDisk, read: (file: Blob) => ChunkReader | null = syncBlobReader): ChunkReader | null {
  try {
    const reader = read(disk.file)
    if (!reader || disk.samples.length === 0) return null
    const same = disk.samples.every((s) => sameBytes(reader.read(s.offset, s.bytes.byteLength), new Uint8Array(s.bytes)))
    return same ? reader : null
  } catch {
    return null
  }
}

interface Engine {
  OpenModel(data: Uint8Array): number
  OpenModelFromCallback(callback: (offset: number, size: number) => Uint8Array): number
}

/** Opens the file in `api`, letting go of each piece once web-ifc has copied it. */
export function openInPieces(api: Pick<Engine, 'OpenModelFromCallback'>, reader: ChunkReader): number {
  let piece: Uint8Array | null = null
  const drop = (): void => { if (piece) letGo(piece.buffer as ArrayBuffer); piece = null }
  try {
    return api.OpenModelFromCallback((offset, size) => {
      drop()
      return (piece = reader.read(offset, size))
    })
  } finally {
    drop()
  }
}

/** The IFC of a worker's job: its bytes, or for a heavy one the file they came from. */
export interface IfcJob {
  id: string
  buffer?: ArrayBuffer
  disk?: IfcOnDisk
}

export interface OpenedIfc { modelId: number; head: ArrayBuffer; fileBytes: number }

/**
 * Opens the IFC of a job and leaves none of its bytes behind. Null when it was
 * to be read from the disk and that failed: the sender is asked for the bytes.
 * `look` sees the whole file before that, in pieces or not.
 */
export function openIfc(
  api: Engine, job: IfcJob, post: (msg: NeedBytes) => void, look?: (file: ChunkReader) => void,
): OpenedIfc | null {
  if (!job.disk) {
    const buffer = job.buffer!
    const bytes = new Uint8Array(buffer)
    look?.({ size: bytes.length, error: null, read: (offset, size) => bytes.subarray(offset, offset + size) })
    const modelId = api.OpenModel(bytes)
    return { modelId, ...keepHead(buffer) }
  }
  const reader = readerFor(job.disk)
  if (reader) {
    try {
      look?.(reader)
      const modelId = openInPieces(api, reader)
      return { modelId, head: job.disk.samples[0].bytes.slice(0, HEAD_BYTES), fileBytes: reader.size }
    } catch (err: unknown) {
      if (!reader.error) throw err
    }
  }
  post({ type: 'need-bytes', id: job.id })
  return null
}
