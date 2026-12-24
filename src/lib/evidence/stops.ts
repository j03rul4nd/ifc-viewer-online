// The stops of a walk, seen in the small copies of its pictures.

import { SMALL, stillOf, type Route } from './route'
import { fileOf } from './store'

/** How unlike two pictures of the same stop may be, in greys. Measured with the two walks of the
 *  station: 5.8 at most when it was still, 11.9 at least when it moved. They are drawn pictures, with nobody passing by. */
export const SAME = 9
async function smallOf(id: string): Promise<Uint8Array | null> {
  try {
    const b = await fileOf(id, 'thumb'); if (!b) return null
    const i = await createImageBitmap(b, { resizeWidth: SMALL.w, resizeHeight: SMALL.h, resizeQuality: 'high' }), c = document.createElement('canvas'); c.width = SMALL.w; c.height = SMALL.h
    const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return null
    x.drawImage(i, 0, 0); i.close(); const d = x.getImageData(0, 0, SMALL.w, SMALL.h).data
    return Uint8Array.from({ length: SMALL.w * SMALL.h }, (_, k) => d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11)
  } catch { return null }
}
/** Null when most of them cannot be looked at. */
export async function stopsOf(shots: Route['shots']): Promise<Route['still']> {
  const l: Array<{ t: number; small: Uint8Array | null }> = []
  for (const s of shots) l.push({ t: s.t, small: await smallOf(s.proof) })
  return l.filter((x) => x.small).length < shots.length * 0.8 ? null : stillOf(l, SAME)
}
