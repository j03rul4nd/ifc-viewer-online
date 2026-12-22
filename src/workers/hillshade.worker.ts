// ─── hillshade.worker ─────────────────────────────────────────────────────────
// Shades elevation tiles for the map's relief OFF the main thread: fetch, decode
// and 65k samples of arithmetic per tile, 0.5–0.9 s of a single 4 s orbit when
// the page did it. raster-sources has the shading and keeps the shaded tiles.
//
// IN  { id, job }
// OUT { id, image }   image = null when the tile could not be had

import { shadedImage, type ShadeJob } from '../lib/geo/basemap/raster-sources'

export interface ShadeRequest { id: number; job: ShadeJob }
export interface ShadeResponse { id: number; image: ImageBitmap | null }

const scope = self as unknown as { postMessage(m: ShadeResponse, transfer: Transferable[]): void }

self.onmessage = async (e: MessageEvent<ShadeRequest>) => {
  const { id, job } = e.data
  const image = await shadedImage(job).catch(() => null)
  scope.postMessage({ id, image }, image ? [image] : [])
}
