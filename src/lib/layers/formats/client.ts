// Main-thread side of layer-files.worker.ts.

import { parseLayerFilesMsg } from '../../worker-schemas'
import { readContainers, type NamedBytes, type ReadResult } from './read'

export async function readInWorker(files: NamedBytes[]): Promise<ReadResult[]> {
  if (files.length === 0) return []
  if (typeof Worker === 'undefined') return readContainers(files) // tests
  const worker = new Worker(new URL('../../../workers/layer-files.worker.ts', import.meta.url), { type: 'module', name: 'layer-files' })
  try {
    return await new Promise<ReadResult[]>((resolve) => {
      const fail = (): void => resolve(files.map((f) => ({ name: f.name, ok: false, errorKey: 'error.unreadable' })))
      worker.onmessage = (e: MessageEvent<unknown>) => {
        const r = parseLayerFilesMsg(e.data)
        if (r) resolve(r as ReadResult[]); else fail()
      }
      worker.onerror = fail
      worker.postMessage({ files }, files.map((f) => f.bytes.buffer as ArrayBuffer))
    })
  } finally {
    worker.terminate()
  }
}
