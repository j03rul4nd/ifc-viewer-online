// Reads a BCF for the workspace: the topics as the viewer reads them, and each
// one as it came (lib/workspace/bcf). The viewer keeps its own worker.

import { openBcf } from '../lib/workspace/bcf/open'
import { parseBcfZip } from './bcf-parser.worker'

const print = async (b: Uint8Array): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource))].map((x) => x.toString(16).padStart(2, '0')).join('')

self.onmessage = async (e: MessageEvent<{ id: string; buffer: ArrayBuffer }>) => {
  const { id, buffer } = e.data
  try {
    self.postMessage({ type: 'done', id, ...(await openBcf(buffer, parseBcfZip, print)) })
  } catch (err) { self.postMessage({ type: 'error', id, message: err instanceof Error ? err.message : String(err) }) }
}
