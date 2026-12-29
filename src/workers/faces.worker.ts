// The faces of the papers are made here, one at a time (lib/workspace/papers/face):
// a hundred PDF opened in the page would leave it still.

import { makeFace } from '../lib/workspace/papers/face'

self.onmessage = async (e: MessageEvent<{ n: number; blob: Blob; name: string }>) => {
  const { n, blob, name } = e.data
  self.postMessage({ n, made: await makeFace(blob, name) })
}
