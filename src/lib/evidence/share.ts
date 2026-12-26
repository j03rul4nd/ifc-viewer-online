// ─── A copy to give away ─────────────────────────────────────────────────────
// Without the place nor anything of the phone: it is drawn again, and only the
// points of the picture go out. What is covered is painted over, not blurred: a
// blur can be undone.

/** What must not be seen, in parts of the picture (0 to 1), from its top left. */
export interface Cover { x0: number; y0: number; x1: number; y1: number }

/** Two corners in any order; null when it is only a click. */
export function coverOf(ax: number, ay: number, bx: number, by: number): Cover | null {
  const in01 = (v: number): number => Math.max(0, Math.min(1, v)), c = { x0: in01(Math.min(ax, bx)), y0: in01(Math.min(ay, by)), x1: in01(Math.max(ax, bx)), y1: in01(Math.max(ay, by)) }
  return c.x1 - c.x0 < 0.008 || c.y1 - c.y0 < 0.008 ? null : c
}

/** In points of a picture, always outwards: nothing of what is covered shows at its edge. */
export const boxOf = (c: Cover, w: number, h: number): [number, number, number, number] => {
  const x = Math.floor(c.x0 * w), y = Math.floor(c.y0 * h)
  return [x, y, Math.ceil(c.x1 * w) - x, Math.ceil(c.y1 * h) - y]
}

export async function copyToGive(picture: Blob, covers: readonly Cover[]): Promise<Blob | null> {
  try {
    const b = await createImageBitmap(picture, { imageOrientation: 'from-image' })
    try {
      const c = document.createElement('canvas'); c.width = b.width; c.height = b.height
      const x = c.getContext('2d'); if (!x) return null
      // theme-allow-color: it is painted in the photo
      x.drawImage(b, 0, 0); x.fillStyle = '#1b1b1b'
      for (const k of covers) x.fillRect(...boxOf(k, c.width, c.height))
      return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))
    } finally { b.close() }
  } catch { return null }
}
