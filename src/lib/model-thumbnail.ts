// Model list thumbnails (T-930): after a model loads, a 400 px still of it framed
// alone (viewer.captureModelThumbnail) goes on its registry entry. Same limits
// as the workspace render covers: no big models, nothing on low-memory devices.

import { LOW_MEMORY_GB, RENDER_MAX_BYTES } from './workspace/cde/render-queue'
import { modelRegistry } from './model-registry'
import type { ViewerAPI } from './viewer'

/** True when a model of `bytes` gets a thumbnail on a device with `deviceMemory` GB. */
export function shouldThumbnail(bytes: number, deviceMemory?: number): boolean {
  if (bytes > RENDER_MAX_BYTES) return false
  if (deviceMemory !== undefined && deviceMemory <= LOW_MEMORY_GB) return false
  return true
}

/** A data URL as a Blob (so the registry can hold a revocable object URL). */
export function dataUrlToBlob(dataUrl: string): Blob | null {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(dataUrl)
  if (!m) return null
  const raw = m[2] ? atob(m[3]) : decodeURIComponent(m[3])
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return new Blob([bytes], { type: m[1] || 'application/octet-stream' })
}

/** Captures and stores a model's thumbnail when the browser is idle. */
export function scheduleModelThumbnail(api: Pick<ViewerAPI, 'captureModelThumbnail'> | null | undefined, modelId: string, bytes: number): void {
  if (!api?.captureModelThumbnail) return
  if (!shouldThumbnail(bytes, (navigator as Navigator & { deviceMemory?: number }).deviceMemory)) return
  const run = () => {
    if (!modelRegistry.get(modelId)) return
    const url = api.captureModelThumbnail?.(modelId, 400)
    const blob = url ? dataUrlToBlob(url) : null
    if (blob && blob.size > 0) modelRegistry.setThumbnail(modelId, URL.createObjectURL(blob))
  }
  // Let the geometry stream in first, then wait for a quiet moment.
  setTimeout(() => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 3000 })
    else run()
  }, 1500)
}
