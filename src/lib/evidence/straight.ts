// The picture of a crooked photo seen from above, made once for each set of points.

import type { Pair } from './place'
import type { Placement } from '../drawing/types'
import { straighten, tiltOf, warp } from './tilt'

export interface StraightPicture { url: string; tall: number; placement: Placement }
const made = new Map<string, Promise<StraightPicture | null>>()

/** The last photo opened: somebody is pressing points on it, and opening it is the slowest part. */
let open: { url: string; pixels: Promise<ImageData>; end: ReturnType<typeof setTimeout> } | null = null
function pixelsOf(url: string): Promise<ImageData> {
  if (open) clearTimeout(open.end)
  const end = setTimeout(() => { open = null }, 60_000)
  if (open?.url === url) { open.end = end; return open.pixels }
  const pixels = (async () => { const img = new Image(); img.src = url; await img.decode(); const e = document.createElement('canvas'); e.width = img.naturalWidth; e.height = img.naturalHeight; const c = e.getContext('2d', { willReadFrequently: true })!; c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, e.width, e.height); e.width = 0; return d })()
  open = { url, pixels, end }; pixels.catch(() => { open = null })
  return pixels
}

async function make(url: string, tall: number, pairs: readonly Pair[]): Promise<StraightPicture | null> {
  const t = tiltOf(pairs), s = t && straighten(t.tilt, tall, pairs); if (!s) return null
  const pixels = await pixelsOf(url)
  const to = document.createElement('canvas'); to.width = s.w; to.height = s.h
  const d = to.getContext('2d')!, out = d.createImageData(s.w, s.h); out.data.set(warp(pixels, s)); d.putImageData(out, 0, 0)
  const b = await new Promise<Blob | null>((r) => to.toBlob(r, 'image/webp', 0.9)); to.width = 0
  return b && { url: URL.createObjectURL(b), tall: s.h / s.w, placement: s.placement }
}

/** `id`: of the picture. Null: with these points it cannot be known. */
export function straightOf(id: string, url: string, tall: number, pairs: readonly Pair[]): Promise<StraightPicture | null> {
  const key = `${id}|${JSON.stringify(pairs)}`; let p = made.get(key)
  if (!p) {
    p = make(url, tall, pairs).catch(() => null); made.set(key, p)
    if (made.size > 8) { const [old, q] = made.entries().next().value!; made.delete(old); void q.then((x) => { if (x) setTimeout(() => URL.revokeObjectURL(x.url), 60_000) }) }
  } else { made.delete(key); made.set(key, p) }
  return p
}
