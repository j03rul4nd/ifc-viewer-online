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

/** `points`: a ring around each of these. `most`: points of its longest side. */
export async function copyToGive(picture: Blob, covers: readonly Cover[], points: readonly Cover[] = [], most = Infinity): Promise<Blob | null> {
  try {
    const b = await createImageBitmap(picture, { imageOrientation: 'from-image' })
    try {
      const c = document.createElement('canvas'), k = Math.min(1, most / Math.max(b.width, b.height)); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k)
      const x = c.getContext('2d'); if (!x) return null
      // theme-allow-color: it is painted in the photo
      x.drawImage(b, 0, 0, c.width, c.height); x.fillStyle = '#1b1b1b'
      for (const o of covers) x.fillRect(...boxOf(o, c.width, c.height))
      const thick = Math.max(3, Math.max(c.width, c.height) / 260)
      for (const o of points) for (const [colour, wide] of [['#ffffff', thick * 2.2], ['#ff5a1f', thick]] as const) { // theme-allow-color: drawn in the photo
        x.strokeStyle = colour; x.lineWidth = wide; x.beginPath()
        x.ellipse(((o.x0 + o.x1) / 2) * c.width, ((o.y0 + o.y1) / 2) * c.height, ((o.x1 - o.x0) / 2) * c.width, ((o.y1 - o.y0) / 2) * c.height, 0, 0, Math.PI * 2); x.stroke()
      }
      return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))
    } finally { b.close() }
  } catch { return null }
}
