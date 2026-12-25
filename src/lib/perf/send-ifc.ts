// ─── Handing an IFC to a worker ──────────────────────────────────────────────
import { modelRegistry } from '../model-registry'
import { validatesAlone } from '../loading/device-profile'
import { onDisk } from './from-disk'

/**
 * Send a worker the IFC of a job: a heavy one as the file on the disk, which it
 * reads in pieces, any other as a copy (the transfer detaches what it sends, and
 * the registry keeps its buffer for validation, IDS and export). Returns the
 * function that sends the copy after all, for when the worker asks for it.
 */
export function sendIfc(worker: Worker, job: { type: string; id: string; [key: string]: unknown }, buffer: ArrayBuffer, modelId?: string | null): () => void {
  const sendCopy = (): void => {
    const copy = buffer.slice(0)
    worker.postMessage({ ...job, buffer: copy }, [copy])
  }
  const entry = modelId ? modelRegistry.get(modelId) : null
  const disk = entry?.ifcBuffer === buffer && validatesAlone(buffer.byteLength) ? onDisk(entry.ifcFile, buffer) : null
  if (disk) worker.postMessage({ ...job, disk })
  else sendCopy()
  return sendCopy
}
