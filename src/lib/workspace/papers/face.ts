// ─── The face of a paper (docs/PAPERS.md) ────────────────────────────────────
// What is seen of it without opening it: a PDF its first page, a table its first
// rows, a text its first lines. It is made in a thread of its own, one at a time
// (faces.worker), and what a delivery note says is read in the same opening.

import { loadPdfJs } from '../../drawing/pdfjs'
import { textOf } from '../tables/read-csv'
import { NotTable } from '../tables/sheet'
import type { NoteRead } from './note'
import type { Text } from './texts'

/** Raise it when a face is made in another way: the ones kept are made again. */
export const FACE_LOOK = 3
export type NoFace = 'password' | 'broken' | 'empty' | 'old' | 'big' | 'net' | 'gone' | 'slow'
export interface Face {
  look: number
  /** `picture`: a page or an image. `rows`: a table. `lines`: a text, or a Word file, of which only its words are read (`word`). `none`: only its kind. */
  is: 'picture' | 'rows' | 'lines' | 'none'
  image?: Blob; tall?: number
  pages?: number
  rows?: string[][]; head?: number; sheets?: number; size?: [rows: number, columns: number]
  title?: string; lines?: string[]; word?: true
  why?: NoFace
}
export interface Made { face: Face; /** Of a PDF, what it says if it is a delivery note or an invoice. */ note?: NoteRead; /** All its words, when it is short: read in the same opening, to look for it by them (./texts). Kept apart. */ text?: Text }

/** Pages of a paper that is read whole while its face is made. A longer one is read when the faces are done. */
const SHORT = 12
/** Of the picture, in pixels: twice what the largest card is wide. */
const WIDE = 560
const ext = (n: string): string => /\.([a-z0-9]{1,7})$/i.exec(n)?.[1].toLowerCase() ?? ''
export type Shape = 'pdf' | 'table' | 'text' | 'word' | 'picture' | 'svg' | 'plan' | 'other'
export function shapeOf(name: string): Shape {
  const e = ext(name)
  return e === 'pdf' ? 'pdf' : /^(xlsx|xlsm|xls|csv|tsv|ods)$/.test(e) ? 'table' : /^(txt|text|md|log|ini|asc|json|xml)$/.test(e) ? 'text' : /^(docx|odt|doc)$/.test(e) ? 'word' : /^(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/.test(e) ? 'picture' : e === 'svg' ? 'svg' : e === 'dxf' ? 'plan' : 'other'
}

type Canvas = OffscreenCanvas | HTMLCanvasElement
export const canvasOf = (w: number, h: number): Canvas => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const save = async (c: Canvas): Promise<Blob | null> => ('convertToBlob' in c ? c.convertToBlob({ type: 'image/webp', quality: 0.86 }) : new Promise((res) => c.toBlob(res, 'image/webp', 0.86)))
const none = (why?: NoFace): Made => ({ face: { look: FACE_LOOK, is: 'none', ...(why ? { why } : {}) } })

/** pdf.js draws with what a page has. In a thread of its own it is given the same. */

/** One for all of them: the same port is not given twice. */
let reader: import('pdfjs-dist').PDFWorker | null = null
export async function openPdf(data: Uint8Array): Promise<import('pdfjs-dist').PDFDocumentLoadingTask> {
  const pdfjs = await loadPdfJs(); if (typeof document !== 'undefined') return pdfjs.getDocument({ data })
  class Canvases { create(w: number, h: number): unknown { const canvas = new OffscreenCanvas(w, h); return { canvas, context: canvas.getContext('2d', { willReadFrequently: true }) } } reset(c: { canvas: OffscreenCanvas }, w: number, h: number): void { c.canvas.width = w; c.canvas.height = h } destroy(c: { canvas: OffscreenCanvas | null; context: unknown }): void { if (c.canvas) c.canvas.width = c.canvas.height = 0; c.canvas = null; c.context = null } }
  class Filters { addFilter(): string { return 'none' } addHCMFilter(): string { return 'none' } addAlphaFilter(): string { return 'none' } addLuminosityFilter(): string { return 'none' } addHighlightHCMFilter(): string { return 'none' } destroy(): void { /* nothing is made */ } }
  reader ??= new pdfjs.PDFWorker({ port: new Worker(pdfjs.GlobalWorkerOptions.workerSrc, { type: 'module' }) as unknown as null })
  return pdfjs.getDocument({ data, worker: reader, CanvasFactory: Canvases, FilterFactory: Filters, ownerDocument: { fonts: (self as unknown as { fonts: unknown }).fonts } as unknown as HTMLDocument })
}

async function pdfFace(b: Blob): Promise<Made> {
  let task: Awaited<ReturnType<typeof openPdf>>
  try { task = await openPdf(new Uint8Array(await b.arrayBuffer())) } catch { return none('net') }
  try {
    const doc = await task.promise, page = await doc.getPage(1), one = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: WIDE / one.width }), c = canvasOf(Math.round(v.width), Math.min(Math.round(v.height), WIDE * 3)), ctx = c.getContext('2d') as CanvasRenderingContext2D
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height) // theme-allow-color: a sheet of paper is white
    await page.render({ canvasContext: ctx, viewport: v }).promise
    const image = await save(c), [{ wordsOf }, { readNote }, { lettersOf, textWith }] = await Promise.all([import('./pdf-words'), import('./note'), import('./texts')]), words = [await wordsOf(page)], short = doc.numPages <= SHORT
    // Its first pages and the last one, where a long invoice has its total; the ones between them are left empty, in their place.
    for (let i = 2; i <= doc.numPages; i++) words.push(short || i <= 3 || i === doc.numPages ? await wordsOf(await doc.getPage(i)) : [])
    return { note: readNote(words), ...(short ? { text: textWith(words.map(lettersOf), doc.numPages) } : {}), face: { look: FACE_LOOK, is: 'picture', ...(image ? { image } : {}), tall: one.height / one.width, pages: doc.numPages } }
  } catch (e) { const n = (e as { name?: string }).name; return none(n === 'PasswordException' ? 'password' : 'broken') } finally { void task.destroy() }
}

async function tableFace(b: Blob, name: string): Promise<Made> {
  const [{ readTable }, { headOf }] = await Promise.all([import('../tables/read'), import('../tables/head')])
  try {
    const t = readTable(new Uint8Array(await b.arrayBuffer()), name), s = t.sheets.find((x) => x.rows.some((r) => r.length)); if (!s) return none('empty')
    const head = headOf(s.rows), from = Math.max(0, head - 1), rows = s.rows.slice(from, from + 60).filter((r) => r.some((c) => c.trim())).slice(0, 14).map((r) => r.slice(0, 7).map((c) => c.trim().slice(0, 48)))
    return { face: { look: FACE_LOOK, is: 'rows', rows, head: head ? 1 : 0, sheets: t.sheets.length, size: [Math.max(0, s.total - head), s.columns] } }
  } catch (e) { return none(e instanceof NotTable ? (e.why === 'locked' ? 'password' : e.why === 'old' ? 'old' : e.why === 'big' ? 'big' : 'broken') : 'broken') }
}

const linesOf = (text: string): string[] => text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).map((l) => l.replace(/\t/g, '    ').slice(0, 110)).slice(0, 34)
async function textFace(b: Blob): Promise<Made> {
  const lines = linesOf(textOf(new Uint8Array(await b.slice(0, 16_384).arrayBuffer())))
  return lines.some((l) => l.trim()) ? { face: { look: FACE_LOOK, is: 'lines', lines } } : none('empty')
}

const plain = (x: string): string => x.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '’').replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&')
/** All the paragraphs of a Word or OpenDocument file: only its words, never how it is laid out. Null: it could not be opened. */
export async function paragraphsOf(b: Blob): Promise<Array<{ text: string; title: boolean }> | NoFace> {
  const bytes = new Uint8Array(await b.arrayBuffer())
  // Before 2007, and the ones with a password, are the same box from outside.
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return 'old'
  try {
    const { unzipSync, strFromU8 } = await import('fflate'), z = unzipSync(bytes, { filter: (f) => /^(word\/document\.xml|content\.xml)$/.test(f.name) && f.originalSize < 80e6 }), word = z['word/document.xml'], open = z['content.xml']; if (!word && !open) return 'broken'
    const x = strFromU8(word ?? open), out: Array<{ text: string; title: boolean }> = []
    for (const m of x.matchAll(word ? /<w:p[ >][\s\S]*?<\/w:p>/g : /<text:(?:p|h)[ >][\s\S]*?<\/text:(?:p|h)>/g)) {
      const p = m[0].replace(/<w:tab\/>|<text:tab\/>/g, ' ').replace(/<w:instrText[\s\S]*?<\/w:instrText>|<w:del [\s\S]*?<\/w:del>/g, ''), text = plain(word ? (p.match(/<w:t[ >][\s\S]*?<\/w:t>|<w:br\/>/g) ?? []).map((t) => (t === '<w:br/>' ? ' ' : t)).join('') : p).trim()
      if (text) out.push({ text, title: /w:pStyle w:val="(Title|T[ií]t|Heading|Ttulo|Berschrift|Überschrift|Titre)|<text:h/i.test(p) })
    }
    return out
  } catch { return 'broken' }
}
async function wordFace(b: Blob): Promise<Made> {
  const l = await paragraphsOf(b); if (typeof l === 'string') return none(l); if (!l.length) return none('empty')
  const at = Math.max(0, l.slice(0, 12).findIndex((p) => p.title))
  return { face: { look: FACE_LOOK, is: 'lines', word: true, title: l[at].text.slice(0, 120), lines: l.filter((_, i) => i !== at).slice(0, 16).map((p) => p.text.slice(0, 220)) } }
}

async function pictureFace(b: Blob): Promise<Made> {
  let seen = b
  if (typeof document !== 'undefined') { const { needsReader, heicTo } = await import('../../photos/heic'); if (await needsReader(b)) seen = (await heicTo(b, [{ px: WIDE * 2, quality: 0.9 }])).out[0] }
  const all = await createImageBitmap(seen), k = Math.min(1, WIDE / all.width), c = canvasOf(Math.max(1, Math.round(all.width * k)), Math.max(1, Math.round(all.height * k))), tall = all.height / all.width
  const ctx = c.getContext('2d') as CanvasRenderingContext2D; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(all, 0, 0, c.width, c.height); all.close()
  const image = await save(c); return image ? { face: { look: FACE_LOOK, is: 'picture', image, tall } } : none('broken')
}

async function planFace(b: Blob, name: string): Promise<Made> {
  const [{ importDrawingFile }, { segmentsOf, boundsOf }] = await Promise.all([import('../../drawing/import-file'), import('../../drawing/align')])
  const segs = segmentsOf((await importDrawingFile(new File([b], name))).input.entities); if (!segs.length) return none('empty')
  const x = boundsOf(segs.flatMap((s) => [s.a, s.b])), w = Math.max(1e-9, x.maxX - x.minX), h = Math.max(1e-9, x.maxY - x.minY), k = (WIDE - 40) / Math.max(w, h * 0.8), c = canvasOf(WIDE, Math.max(200, Math.round(h * k) + 40)), ctx = c.getContext('2d') as CanvasRenderingContext2D
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath() // theme-allow-color: ink on paper
  for (const s of segs.slice(0, 200_000)) { ctx.moveTo(20 + (s.a.x - x.minX) * k, 20 + (x.maxY - s.a.y) * k); ctx.lineTo(20 + (s.b.x - x.minX) * k, 20 + (x.maxY - s.b.y) * k) }
  ctx.stroke(); const image = await save(c); return image ? { face: { look: FACE_LOOK, is: 'picture', image, tall: c.height / c.width } } : none('broken')
}

/** Null: this thread cannot, and the page may (an iPhone photo). */
export async function makeFace(b: Blob, name: string): Promise<Made | null> {
  const s = shapeOf(name); if (!b.size) return none('empty')
  try {
    if (s === 'pdf') return await pdfFace(b)
    if (s === 'table') return await tableFace(b, name)
    if (s === 'text') return await textFace(b)
    if (s === 'word') return await wordFace(b)
    if (s === 'picture') { try { return await pictureFace(b) } catch { return typeof document === 'undefined' ? null : none('broken') } }
    if (s === 'plan') return await planFace(b, name)
    return none()
  } catch { return none('broken') }
}
