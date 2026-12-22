import type { CropRequest, CropResult } from './lidar-crop-run'

/** Crop in a module worker; rejects with 'cancelled' on abort. */
export function cropInWorker(req: CropRequest, onProgress: (f: number) => void, signal?: AbortSignal): Promise<CropResult> {
  const worker = new Worker(new URL('../../../workers/lidar-crop.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<CropResult>((resolve, reject) => {
    const end = () => worker.terminate()
    signal?.addEventListener('abort', () => { end(); reject(new Error('cancelled')) }, { once: true })
    worker.onmessage = (ev: MessageEvent<{ type: string; fraction?: number; res?: CropResult; message?: string }>) => {
      if (ev.data.type === 'progress') onProgress(ev.data.fraction ?? 0)
      else if (ev.data.type === 'done') { end(); resolve(ev.data.res!) }
      else if (ev.data.type === 'error') { end(); reject(new Error(ev.data.message)) }
    }
    worker.onerror = (e) => { end(); reject(new Error(e.message || 'worker')) }
    worker.postMessage({ type: 'crop', req })
  })
}
