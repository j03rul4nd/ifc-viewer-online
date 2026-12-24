// ─── Compress a converted model with the browser's own zlib ───────────────────
// The converter compresses its result in JavaScript: 17 of the 100 seconds a
// 454 MB IFC took. Every browser that runs the app has the same compressor
// built in, off this thread and several times faster. Same format (zlib), so
// whoever reads a .frag notices nothing.

import { zlibSync } from 'fflate'

const PIECE = 4 * 1024 * 1024

async function native(raw: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate')
  const out = new Response(stream.readable).arrayBuffer()
  const writer = stream.writable.getWriter()
  const feed = async (): Promise<void> => {
    for (let at = 0; at < raw.length; at += PIECE) await writer.write(raw.subarray(at, at + PIECE) as Uint8Array<ArrayBuffer>)
    await writer.close()
  }
  // Both: a compressor that fails rejects the two ends.
  const [bytes] = await Promise.all([out, feed()])
  return new Uint8Array(bytes)
}

/** `raw` as zlib. `raw` is only read. */
export async function deflateFragments(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream !== 'undefined') {
    try { return await native(raw) } catch { /* an old Safari without 'deflate', or no memory: below */ }
  }
  return zlibSync(raw, { level: 6 })
}
