// ─── Sheets: PDF, pictures of plans, SVG and DXF ─────────────────────────────
// The file is kept as a proof. What is drawn is made from it each time: a picture
// of the page, its lines, or both. Every length is in widths of the sheet, from
// its top left corner, so that it does not depend on how fine it is drawn.

import { lateOf, type Late } from './arrive'
import { segmentsOf } from '../drawing/align'
import { heicTo, needsReader, NoPicture } from '../photos/heic'
import { DrawingImportError, importDrawingFile, readPdfVectors, renderPdfPage } from '../drawing/import-file'
import { loadPdfJs } from '../drawing/pdfjs'
import type { Reading } from './meta'
import { cutOf, keepCut, type KeptCut } from './cuts'
import { addProofs, dropProofs, fileOf, keepFile } from './store'
import type { Proof } from './types'
import { svgLines } from './svg-lines'
import { isScanFile, readScan } from './scan'
import type { ScanFacts } from './scan-cut'

export interface Paper {
  /** Picture of the page; null for a DXF, which is only lines. */
  url: string | null
  /** Ink on white: the white lets see what is under it. */
  ink: boolean
  /** An SVG with parts that are not drawn here: a web page inside it, or a picture from outside. */
  less?: boolean
  /** Height over width. */
  tall: number
  pages: number
  /** x1, y1, x2, y2: to press on its corners, and to draw it when there is no picture. */
  lines: Float32Array
  /** Width of the paper, when the file says it. */
  mm: number | null
  /** Width of what is drawn, for a file in real metres. */
  metres: number | null
  /** It is a cut of a scan: what is known of it, and x, y in metres of what stands. */
  scan?: ScanFacts & { walls: Float32Array; ground: Float32Array }
}
export type NoPaper = 'dwg' | 'password' | 'broken' | 'not-one' | 'no-room' | 'gone' | /** A scan with nothing flat that has walls over it. */ 'no-floor' | 'big-scan' | /** What reads it is not here yet, and there is no network to bring it; or there is now, and the page has to be loaded again. */ Late
export const isPaperFile = (f: Pick<File, 'name' | 'type'>): boolean => isScanFile(f) || /\.(pdf|png|jpe?g|webp|svg|dxf|dwg|hei[cf])$/i.test(f.name) || /^(application\/pdf|image\/(png|jpeg|webp|hei[cf]|svg\+xml))$/.test(f.type)

const SIDE = 4096, MM_PER_POINT = 25.4 / 72
/** More lines than these make the page heavy: then there is only the picture. */
const MOST_LINES = 60_000

const flat = (s: ReadonlyArray<{ a: { x: number; y: number }; b: { x: number; y: number } }>, x0: number, y1: number, w: number): Float32Array => Float32Array.from(s.flatMap(({ a, b }) => [(a.x - x0) / w, (a.y - y1) / w, (b.x - x0) / w, (b.y - y1) / w]))

/** The parts the browser does not let through a canvas, out. Nothing of it runs: it is read as text, never put in the page. */
async function plainSvg(b: Blob): Promise<{ b: Blob; less: boolean; root: Element }> {
  const d = new DOMParser().parseFromString(await b.text(), 'image/svg+xml'); let less = false
  if (d.querySelector('parsererror') || d.documentElement.localName !== 'svg') throw new Error('not an svg')
  for (const e of [...d.querySelectorAll('script, foreignObject')]) { if (e.localName === 'foreignObject' && !e.closest('switch')) less = true; e.remove() }
  for (const e of d.querySelectorAll('image')) if (!/^data:/i.test((e.getAttribute('href') ?? e.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? 'data:').trim())) { less = true; e.remove() }
  return { b: new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' }), less, root: d.documentElement }
}

/** Through a canvas always: it takes out whatever an SVG carries, and leaves a photo turned as it is seen. */
async function picture(b: Blob, svg: boolean): Promise<{ url: string; tall: number; less: boolean; lines: Float32Array }> {
  const plain = svg ? await plainSvg(b) : { b, less: false, root: null }, src = URL.createObjectURL(plain.b)
  try {
    const img = new Image(); img.src = src; await img.decode()
    // An SVG with only a viewBox has no size of its own; the browser gives it one with its shape.
    const w = img.naturalWidth || 1000, h = img.naturalHeight || 1000, k = svg ? SIDE / Math.max(w, h) : Math.min(1, SIDE / Math.max(w, h))
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    const out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png')); c.width = 0
    if (!out) throw new Error('no picture')
    return { url: URL.createObjectURL(out), tall: h / w, less: plain.less, lines: plain.root ? svgLines(plain.root, w, h, MOST_LINES) : new Float32Array(0) }
  } finally { URL.revokeObjectURL(src) }
}

/** Of a file that is only being looked at: it is not kept. */
export const paperFrom = (b: Blob, name: string, page: number): Promise<Paper | NoPaper> => read(b, name, page)

const cutPaper = (c: Omit<KeptCut, 'look'>): Paper => ({ url: URL.createObjectURL(c.png), ink: true, tall: c.tall, pages: c.facts.floors.length, lines: new Float32Array(0), mm: null, metres: c.facts.wide, scan: { ...c.facts, walls: c.walls, ground: c.ground } })
/** A scan that is kept is read once for each of its floors: what was drawn stays. */
async function readKept(id: string, name: string, page: number): Promise<Paper | NoPaper> {
  const scan = isScanFile({ name }), was = scan ? await cutOf(id, page) : null; if (was) return cutPaper(was)
  const b = await fileOf(id, 'original') ?? await fileOf(id, 'work'); if (!b) return 'gone'
  if (!scan) return read(b, name, page)
  const s = await readScan(b, name, page); if (typeof s === 'string') return s
  void keepCut(id, page, s)
  return cutPaper(s)
}

async function read(b: Blob, name: string, page: number): Promise<Paper | NoPaper> {
  const head = new TextDecoder('latin1').decode(await b.slice(0, 1024).arrayBuffer()), svg = /<svg[\s>]/i.test(head) || (/^\s*(<\?xml|<!--|<!DOCTYPE svg)/i.test(head) && /\.svg$/i.test(name))
  // The first byte of a PNG is not read as it is written: `latin1` is Windows-1252 for a browser, and there 0x89 is ‰.
  try {
    if (head.startsWith('%PDF-')) {
      // The file has no fault: it is what opens it that did not come.
      try { await loadPdfJs() } catch (e) { return lateOf(e) ?? 'no-net' }
      const bytes = new Uint8Array(await b.arrayBuffer()), p = await renderPdfPage(bytes, page), v = await readPdfVectors(bytes, page).catch(() => null), segs = v ? segmentsOf(v.entities) : []
      return { url: p.url, ink: true, tall: p.height / p.width, pages: p.pageCount, lines: segs.length > MOST_LINES ? new Float32Array(0) : flat(segs, 0, p.height, p.width), mm: p.width * MM_PER_POINT, metres: null }
    }
    if (svg || /^(.PNG\r\n|\xff\xd8\xff|RIFF....WEBP)/s.test(head)) return { ...await picture(b, svg), ink: svg, pages: 1, mm: null, metres: null }
    // A plan photographed with an iPhone.
    if (head.slice(4, 8) === 'ftyp') { const { out: [seen] } = await needsReader(b) ? await heicTo(b, [{ px: SIDE, quality: 0.92 }]) : { out: [b] }; return { ...await picture(seen, false), ink: false, pages: 1, mm: null, metres: null } }
    const { input } = await importDrawingFile(new File([b], name)), segs = segmentsOf(input.entities)
    if (!segs.length) return 'not-one'
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const { a, b: e } of segs) for (const q of [a, e]) { if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y }
    const w = Math.max(x1 - x0, 1e-9)
    return { url: null, ink: false, tall: (y1 - y0) / w, pages: 1, lines: flat(segs, x0, y1, w), mm: null, metres: input.metresPerUnit ? w * input.metresPerUnit : null }
  } catch (e) {
    const late = lateOf(e); if (late) return late
    if (e instanceof NoPicture) return e.why === 'reader' ? 'no-net' : 'broken'
    return e instanceof DrawingImportError ? (e.code === 'dwg' ? 'dwg' : e.code === 'pdfPassword' ? 'password' : e.code === 'pdfBroken' ? 'broken' : 'not-one') : 'broken'
  }
}

/** Brings what opens a PDF while there is network: its worker too. */
export const readPapersAhead = async (): Promise<void> => { try { const { GlobalWorkerOptions: w } = await loadPdfJs(); if (w.workerSrc) await fetch(w.workerSrc) } catch { /* the next time */ } }

/** The last ones looked at, already made. */
const made = new Map<string, Promise<Paper | NoPaper>>()
export function paperOf(id: string, name: string, page: number): Promise<Paper | NoPaper> {
  const key = `${id}|${page}`; let p = made.get(key)
  if (!p) {
    p = readKept(id, name, page)
    made.set(key, p); void p.then((x) => { if (typeof x === 'string') made.delete(key) })
    // They may still be on the screen: only what nobody has asked for in a while is let go.
    if (made.size > 24) { const [old, q] = made.entries().next().value!; made.delete(old); void q.then((x) => { if (typeof x === 'object' && x.url?.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(x.url!), 60_000) }) }
  } else { made.delete(key); made.set(key, p) }
  return p
}

const NOTHING_SAID: Reading = { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: 1, make: null, model: null, drone: null, pano: null }

/** Keeps a file as it is, by what it has inside. Null: there was no room, and nothing was kept. */
export async function keepDocument(projectId: string, f: File, by: string, /** Its folder. */ from = ''): Promise<string | null> {
  const id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())), (x) => x.toString(16).padStart(2, '0')).join('')
  const proof: Proof = { v: 1, id, projectId, kind: 'document', name: f.name, type: f.type || 'application/octet-stream', bytes: f.size, addedAt: new Date().toISOString(), by, ...(from ? { from } : {}), read: NOTHING_SAID, said: [], kept: { work: false, original: false } }
  const had = await addProofs([proof])
  if (had && (await keepFile(projectId, id, { original: f }))) return id
  if (had?.[0] === 'new') await dropProofs(projectId, [id])
  return null
}

/** Keeps the file, after looking that it can be drawn. */
export async function takePaper(projectId: string, f: File, by: string): Promise<{ id: string; paper: Paper } | NoPaper> {
  const scan = isScanFile(f) ? await readScan(f, f.name, 1) : null, paper = !scan ? await read(f, f.name, 1) : typeof scan === 'string' ? scan : cutPaper(scan)
  if (typeof paper === 'string') return paper
  const id = await keepDocument(projectId, f, by)
  if (!id) return 'no-room'
  made.set(`${id}|1`, Promise.resolve(paper))
  if (scan && typeof scan === 'object') void keepCut(id, 1, scan)
  return { id, paper }
}
