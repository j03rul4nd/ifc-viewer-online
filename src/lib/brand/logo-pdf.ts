// ─── The logos of a letter, a report or a page of the company ────────────────
// Its first pages are drawn, the words that are words are left out, and what is
// left in pieces of its own is what may be the logo: the person says which.

import { lateOf } from '../evidence/arrive'
import { loadPdfJs } from '../drawing/pdfjs'
import { canvasOf, logoFrom, type Got, type Logo } from './logo-file'
import { far, labOf, type Points } from './logo-read'

const PAGES = 3, WIDE = 1700, CELL = 10, MOST = 6
interface Box { x: number; y: number; w: number; h: number }

/** Pieces of the page that touch each other, joined over a gap of a couple of cells. Cells of words are not counted, unless a drawing holds them. Pure. */
export function piecesOf(ink: Uint8Array, word: Uint8Array, cols: number, rows: number, gap = 2): Box[] {
  const seen = new Uint8Array(cols * rows), out: Box[] = []
  for (let s = 0; s < ink.length; s++) {
    if (seen[s] || !ink[s] || word[s]) continue
    let x0 = cols, y0 = rows, x1 = 0, y1 = 0; const line = [s]; seen[s] = 1
    while (line.length) {
      const i = line.pop()!, x = i % cols, y = (i / cols) | 0
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue; const j = Y * cols + X; if (!seen[j] && ink[j] && !word[j]) { seen[j] = 1; line.push(j) } }
    }
    out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 })
  }
  return out
}
const join = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
/** The mark and its word are one logo: beside it and of its height, or right under it. `short`: words of one to three, that may be the name. Pure. */
export function together(pieces: readonly Box[], short: readonly Box[], cols: number): Box[] {
  const beside = (a: Box, b: Box): boolean => { const gap = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), over = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return over >= Math.min(a.h, b.h) * 0.6 && gap <= Math.max(3, Math.max(a.h, b.h) * 0.5) }
  const under = (a: Box, b: Box): boolean => { const gap = b.y - (a.y + a.h), over = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x); return gap >= 0 && gap <= Math.max(2, a.h * 0.35) && over >= b.w * 0.8 }
  let list = pieces.filter((b) => b.w >= 2 && b.h >= 2 && b.w < cols * 0.8 && b.h >= b.w / 30)
  for (let again = true; again;) {
    again = false
    out: for (let i = 0; i < list.length; i++) for (let j = 0; j < list.length; j++) if (i !== j && (beside(list[i], list[j]) || under(list[i], list[j]))) { const one = join(list[i], list[j]); list = [...list.filter((_, k) => k !== i && k !== j), one]; again = true; break out }
  }
  return list.map((p) => short.filter((t) => t.h >= 2 && p.h >= t.h && (beside(p, t) || under(p, t))).reduce(join, p))
}
/** A rule, a frame of the whole page or a speck is not a logo; what is at the top is it more often. */
export function likely(l: readonly Box[], cols: number, rows: number): Box[] {
  return l.filter((b) => b.w >= 4 && b.h >= 3 && b.w / b.h < 16 && b.h / b.w < 9 && b.w < cols * 0.8 && b.h < rows * 0.4)
    .map((b) => ({ b, by: (b.y < rows * 0.25 ? 3 : b.y > rows * 0.85 ? 2 : 1) * Math.min(1, (b.w * b.h) / 120) })).sort((x, y) => y.by - x.by || x.b.y - y.b.y).map((x) => x.b)
}

/** Out to where nothing is painted, so that no letter is cut. Pure. */
export function whole(b: Box, ink: Uint8Array, cols: number, rows: number): Box {
  let { x, y } = b, r = Math.min(cols, b.x + b.w), d = Math.min(rows, b.y + b.h)
  const col = (c: number): boolean => { for (let j = y; j < d; j++) if (ink[j * cols + c]) return true; return false }, row = (c: number): boolean => { for (let i = x; i < r; i++) if (ink[c * cols + i]) return true; return false }
  for (let n = 0; n < 4; n++) { if (x > 0 && col(x)) x--; if (r < cols && col(r - 1)) r++; if (y > 0 && row(y)) y--; if (d < rows && row(d - 1)) d++ }
  return { x, y, w: r - x, h: d - y }
}

export async function logosOfPdf(f: Blob): Promise<Got> {
  let pdfjs: Awaited<ReturnType<typeof loadPdfJs>>
  // A part of the app that did not arrive is not a fault of the file (evidence/arrive).
  try { pdfjs = await loadPdfJs() } catch (e) { if (lateOf(e)) throw e; return { is: 'wrong', why: 'broken' } }
  const task = pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false })
  try {
    const doc = await task.promise, found: Array<{ logo: Logo; at: Box; page: number }> = []
    for (let n = 1; n <= Math.min(doc.numPages, PAGES); n++) {
      const page = await doc.getPage(n), one = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: Math.min(4, WIDE / one.width) }), [c, g] = canvasOf(v.width, v.height)
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height) // theme-allow-color: a sheet of paper is white
      await page.render({ canvasContext: g, viewport: v }).promise
      const all: Points = { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }, cols = Math.ceil(c.width / CELL), rows = Math.ceil(c.height / CELL), ink = new Uint8Array(cols * rows), word = new Uint8Array(cols * rows)
      const paper = labOf(all.data[0], all.data[1], all.data[2])
      for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) { const i = (y * c.width + x) * 4; if (far(labOf(all.data[i], all.data[i + 1], all.data[i + 2]), paper) > 0.06) ink[((y / CELL) | 0) * cols + ((x / CELL) | 0)] = 1 }
      const text = await page.getTextContent(), short: Box[] = []
      for (const t of text.items) {
        if (!('str' in t) || !t.str.trim()) continue
        const m = pdfjs.Util.transform(v.transform, t.transform) as number[], h = Math.hypot(m[2], m[3]), w = t.width * v.scale
        // Big letters may be the logo itself; what is read is small.
        if (h > c.width * 0.028) continue
        if (t.str.trim().split(/\s+/).length <= 3) short.push({ x: Math.floor(m[4] / CELL), y: Math.floor((m[5] - h) / CELL), w: Math.ceil((m[4] + w) / CELL) - Math.floor(m[4] / CELL) + 1, h: Math.ceil((h * 1.25) / CELL) })
        for (let y = Math.floor((m[5] - h) / CELL); y <= Math.floor((m[5] + h * 0.3) / CELL); y++) for (let x = Math.floor(m[4] / CELL); x <= Math.floor((m[4] + w) / CELL); x++) if (x >= 0 && y >= 0 && x < cols && y < rows) word[y * cols + x] = 1
      }
      for (const b of likely(together(piecesOf(ink, word, cols, rows), short, cols), cols, rows).slice(0, MOST).map((z) => whole(z, ink, cols, rows))) {
        const x = b.x * CELL, y = b.y * CELL, w = Math.min(c.width - x, b.w * CELL), h = Math.min(c.height - y, b.h * CELL), logo = logoFrom({ data: g.getImageData(x, y, w, h).data, w, h })
        // The same one on every page is one.
        if (logo && !found.some((o) => Math.abs(o.logo.w / o.logo.h - logo.w / logo.h) < 0.12 * (logo.w / logo.h) && o.logo.inks[0]?.hex === logo.inks[0]?.hex)) found.push({ logo, at: b, page: n })
      }
      page.cleanup()
    }
    const logos = found.slice(0, MOST).map((x) => x.logo)
    return !logos.length ? { is: 'wrong', why: 'none' } : logos.length === 1 ? { is: 'logo', logo: logos[0] } : { is: 'several', logos }
  } catch (e) { if (lateOf(e)) throw e; return { is: 'wrong', why: /password/i.test(String((e as Error)?.name)) ? 'password' : 'broken' } } finally { void task.destroy() }
}
