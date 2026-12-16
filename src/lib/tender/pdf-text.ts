// ─── Tender Compliance TC-5: a PDF's text, page by page, in the browser ──────
// pdf.js text items carry their position; a jump in the baseline starts a new
// line, a bigger jump an empty line (paragraph break). Nothing leaves the page.

import { loadPdfJs } from '../drawing/pdfjs'

export async function pdfPagesText(bytes: Uint8Array, maxPages = 400): Promise<string[]> {
  const pdfjs = await loadPdfJs()
  const doc = await pdfjs.getDocument({ data: bytes }).promise
  const pages: string[] = []
  try {
    for (let p = 1; p <= Math.min(doc.numPages, maxPages); p++) {
      const page = await doc.getPage(p)
      const tc = await page.getTextContent()
      let text = '', lastY: number | null = null, lastH = 10, lastEnd: number | null = null
      for (const it of tc.items) {
        if (!('str' in it)) continue
        const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || lastH
        if (lastY !== null && Math.abs(y - lastY) > h * 0.5) {
          // Loose leading is common in tenders: only a clearly bigger gap is a paragraph.
          text += Math.abs(y - lastY) > Math.max(h, lastH) * 2.4 ? '\n\n' : '\n'
          lastEnd = null
        } else if (lastEnd !== null && x - lastEnd > h * 0.18 && !text.endsWith(' ') && !it.str.startsWith(' ')) {
          // Fragments of one word sit edge to edge; a real gap is a space.
          text += ' '
        }
        text += it.str
        if (it.hasEOL) { text += '\n'; lastEnd = null } else lastEnd = x + (it.width || 0)
        lastY = y; lastH = h
      }
      pages.push(text)
      page.cleanup()
    }
  } finally { void doc.destroy() }
  return pages
}
