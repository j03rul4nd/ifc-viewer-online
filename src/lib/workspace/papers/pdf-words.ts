// The words of a page of a PDF and where they are, as it is seen: with a page
// that is turned, turned. Everything in parts of the page, from its top left corner.

import type { PDFPageProxy } from 'pdfjs-dist'

export interface Word { t: string; x: number; y: number; w: number; h: number }

export async function wordsOf(page: PDFPageProxy): Promise<Word[]> {
  const v = page.getViewport({ scale: 1 }), out: Word[] = []
  for (const it of (await page.getTextContent()).items) {
    if (!('str' in it) || !it.str.trim()) continue
    const [a, b, c, d, e, f] = it.transform as number[], up = Math.hypot(c, d) || it.height || 8, run = Math.hypot(a, b) || 1
    // Its four corners: along what is written, and up from it.
    const ax = (a / run) * it.width, ay = (b / run) * it.width, ux = c, uy = d, p = [[e, f], [e + ax, f + ay], [e + ux, f + uy], [e + ax + ux, f + ay + uy]].map(([x, y]) => v.convertToViewportPoint(x, y) as [number, number])
    const x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[0])), y0 = Math.min(...p.map((q) => q[1])), y1 = Math.max(...p.map((q) => q[1]))
    if (up > 0) out.push({ t: it.str, x: x0 / v.width, y: y0 / v.height, w: (x1 - x0) / v.width, h: (y1 - y0) / v.height })
  }
  return out
}
