// What the two viewers of the round share: the embedded scene and its pictures.

import { wsLocale } from '../../../i18n'
import { viewerSrc } from '../../../studio/useViewer'

// theme-allow-color: goes into the 3D scene and the saved pictures, not into the page
export const PAPER = '#f4f3f0'
const PICTURE_WIDTH = 1280
/** A big model takes minutes on a slow machine; past this the viewer is taken for dead. */
export const PATIENCE_MS = 300_000

/** The viewer without its opening shot (`article` has one, late: it would undo ours) and without checking again what is checked. */
export function sceneSrc(): string {
  const [path, search] = viewerSrc(wsLocale()).split('?'), q = new URLSearchParams(search)
  q.set('ui', 'kiosk'); q.set('autoframe', '0'); q.set('validate', '0')
  return `${path}?${q}`
}

/** The canvas can be see-through, and JPEG turns that black: always on paper. */
export async function toJpeg(url: unknown): Promise<string | undefined> {
  if (typeof url !== 'string' || !url) return undefined
  try {
    const img = new Image(); img.src = url; await img.decode()
    const k = Math.min(1, PICTURE_WIDTH / img.width), c = document.createElement('canvas')
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    const g = c.getContext('2d')!
    g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  } catch { return undefined }
}
