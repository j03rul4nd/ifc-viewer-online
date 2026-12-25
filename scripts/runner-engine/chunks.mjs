// ifc-chunks for the server: always in pieces, straight from the disk. The browser
// keeps the pieces of the first pass for the second one; here that would be the
// whole file in memory, and reading the disk again is cheap.
export * from '@src/lib/ifc-chunks.ts'

export const STREAM_FROM_BYTES = 0

/** The "file" posted to the worker is already a reader. */
export const syncBlobReader = (reader) => reader

export const twoPassReader = (reader) => ({
  size: reader.size,
  get error() { return reader.error },
  read: (offset, size) => reader.read(offset, size),
  scan: reader,
  release() {},
})
