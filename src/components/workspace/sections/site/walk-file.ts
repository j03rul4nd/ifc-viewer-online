// Makes the file for the client: each picture drawn again, small, without the
// data of the camera and with what was covered already gone.

import { cover, coversOf, seenFrom, type Show } from '../../../../lib/evidence/covers'
import { fileOf } from '../../../../lib/evidence/store'
import type { WalkStop } from './walk-html'

const jpeg = (px: ImageData, q: number): string => { const c = document.createElement('canvas'); c.width = px.width; c.height = px.height; c.getContext('2d')!.putImageData(px, 0, 0); return c.toDataURL('image/jpeg', q) }
const FLAT = { w: 1200, h: 800 }

/** Null: its picture is not in this browser. */
export async function pictureFor(pick: Show['picks'][number], covers: Show['covers'], wide: number): Promise<Pick<WalkStop, 'round' | 'flat'> | null> {
  for (const size of ['original', 'work'] as const) {
    const b = await fileOf(pick.proof, size); if (!b) continue
    try {
      const i = await createImageBitmap(b), w = Math.min(wide, i.width), h = Math.round(w / 2), c = document.createElement('canvas'); c.width = w; c.height = h
      const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return null
      x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); i.close()
      const px = x.getImageData(0, 0, w, h); cover(px.data, w, h, coversOf(covers, pick.proof))
      return { round: jpeg(px, 0.8), flat: jpeg(new ImageData(seenFrom(px.data, w, h, pick, FLAT), FLAT.w, FLAT.h), 0.78) }
    } catch { /* the other copy */ }
  }
  return null
}
