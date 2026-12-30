// Speaks to the browser's conversion worker from Node (see ../build-runner-engine.mjs).
/* global workerScope */
import '@src/workers/ifc-parser.worker.ts'
import { CONVERTER_REVISION } from '@src/lib/ifc-importer-classes.ts'

export { CONVERTER_REVISION }

/**
 * IFC → .frag bytes. `file` is `{ size, error, read(offset, size) }` (convert.mjs, over
 * the disk). Rejects with the worker's message and its `code` ('out-of-memory', 'parse', …).
 * One conversion at a time.
 */
export function convertIfc(file, fileName) {
  return new Promise((resolve, reject) => {
    workerScope.postMessage = (msg) => {
      if (msg.type === 'result') resolve(new Uint8Array(msg.fragmentsBuffer))
      else if (msg.type === 'error') reject(Object.assign(new Error(msg.message), { code: msg.code }))
    }
    workerScope.onmessage({ data: { type: 'parse', id: 'job', fileName, file } })
  })
}
