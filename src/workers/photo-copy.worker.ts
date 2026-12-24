// The two smaller copies of a photo, away from the page: a photo of a phone has
// twelve million points, and five hundred of them would freeze it for minutes.
// Null: this browser cannot draw it.

import type { Copies } from '../lib/evidence/copies'
import { SIZES } from '../lib/evidence/copies'

type In = { n: number; file: Blob }
const post = (m: { n: number; copies: Copies | null }): void => (self as unknown as { postMessage(m: unknown): void }).postMessage(m)

async function draw(src: ImageBitmap | OffscreenCanvas, px: number, quality: number): Promise<{ canvas: OffscreenCanvas; blob: Blob }> {
  const k = Math.min(1, px / Math.max(src.width, src.height)), canvas = new OffscreenCanvas(Math.max(1, Math.round(src.width * k)), Math.max(1, Math.round(src.height * k)))
  const x = canvas.getContext('2d', { willReadFrequently: true }); if (!x) throw new Error('no canvas')
  x.imageSmoothingQuality = 'medium'; x.drawImage(src, 0, 0, canvas.width, canvas.height)
  return { canvas, blob: await canvas.convertToBlob({ type: 'image/jpeg', quality }) }
}

self.onmessage = async (e: MessageEvent<In>) => {
  const { n, file } = e.data
  try {
    const full = await createImageBitmap(file, { imageOrientation: 'from-image' })
    try {
      const work = await draw(full, SIZES.work.px, SIZES.work.quality), thumb = await draw(work.canvas, SIZES.thumb.px, SIZES.thumb.quality)
      post({ n, copies: { work: work.blob, thumb: thumb.blob } })
    } finally { full.close() }
  } catch { post({ n, copies: null }) }
}
