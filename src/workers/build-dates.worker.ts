// When an IFC says that each thing is built (lib/workspace/build/read), in a
// thread of its own and a piece of the file at a time.

import { readBuild } from '../lib/workspace/build/read'

self.onmessage = async (e: MessageEvent<{ blob: Blob }>) => {
  const { blob } = e.data
  try {
    const f = await readBuild(async (at, n) => new Uint8Array(await blob.slice(at, at + n).arrayBuffer()), blob.size, (share) => self.postMessage({ share }))
    self.postMessage({ ok: true, f }, { transfer: [f.out.buffer, f.into.buffer, f.parts.buffer, ...f.clues.map((c) => c.of.buffer)] as Transferable[] })
  } catch (err) { self.postMessage({ ok: false, why: err instanceof Error ? err.message : String(err) }) }
}
