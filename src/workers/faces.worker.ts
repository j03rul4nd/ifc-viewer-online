// The faces of the papers are made here, one at a time (lib/workspace/papers/face):
// a hundred PDF opened in the page would leave it still.

import { makeFace } from '../lib/workspace/papers/face'
import { makeText } from '../lib/workspace/papers/texts'

self.onmessage = async (e: MessageEvent<{ n: number; blob: Blob; name: string; text?: true }>) => {
  const { n, blob, name, text } = e.data
  self.postMessage({ n, made: text ? await makeText(blob, name) : await makeFace(blob, name) })
}
