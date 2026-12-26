// A plan kept as a picture, or a photo? Phones do not write PNG: a PNG is a drawing
// or a picture of a screen. A drawing is a sheet of one colour with lines on it.

/** How much of a picture is of its commonest colour, 0 to 1. Close colours count as one: a scan is never quite white. */
export function onePaper(rgba: Uint8ClampedArray | Uint8Array): number {
  const n = new Map<number, number>(); let all = 0
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    // What is see-through is the sheet.
    const k = rgba[i + 3] < 128 ? -1 : ((rgba[i] + 8) >> 4) * 289 + ((rgba[i + 1] + 8) >> 4) * 17 + ((rgba[i + 2] + 8) >> 4)
    n.set(k, (n.get(k) ?? 0) + 1); all++
  }
  return all ? Math.max(...n.values()) / all : 0
}
export const PAPER = 0.55, SIDE = 320

/** Only told to ask: the person says which of the two it is. */
export async function looksDrawn(f: File): Promise<boolean> {
  if (!/\.png$/i.test(f.name) && f.type !== 'image/png') return false
  try {
    const b = await createImageBitmap(f), k = Math.min(1, SIDE / Math.max(b.width, b.height)), w = Math.max(1, Math.round(b.width * k)), h = Math.max(1, Math.round(b.height * k))
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0, w, h); b.close()
    return onePaper(g.getImageData(0, 0, w, h).data) >= PAPER
  } catch { return false }
}
