// ─── Covers and quick look ────────────────────────────────────────────────────
// Every file gets a cover made in the browser from its own bytes, cached in
// IndexedDB next to the contents so it is drawn once:
//   image → the image, scaled down       PDF → its first page (pdf.js)
//   sheet → its first rows (exceljs/CSV)  ZIP → the list of what is inside
//   IFC   → key facts read from the file (schema, project, element counts)
// The parsers at the top are pure (tested); the renderers below need a DOM.

import type { CdeFile } from './model'
import { capabilitiesUrl, geoFacts, geoReadLength, mapCapabilities, tilesetFacts, type GeoFacts } from './geo-files'

export type IfcFactsCover = { kind: 'facts'; schema?: string; project?: string; app?: string; counts: Array<[string, number]>; entities: number; renderFailed?: boolean }

export type Cover =
  | { kind: 'image'; src: string; w: number; h: number }
  | { kind: 'rows'; rows: string[][]; sheet?: string }
  | { kind: 'list'; items: Array<{ path: string; size: number }>; total: number }
  | IfcFactsCover
  // A model rendered by the hidden viewer (render-queue/render-frame): a still,
  // maybe a short orbit clip, and the facts it was drawn over.
  | { kind: 'render'; image: Blob; clip?: Blob; facts: IfcFactsCover }
  | GeoFacts
  | { kind: 'none' }

/** Bump when a renderer changes, so old cached covers are redrawn. */
export const COVER_VERSION = 4

// ── Pure parsers ─────────────────────────────────────────────────────────────

/** Splits CSV/TSV text into rows (quoted fields, "" escapes), up to `max` rows. */
export function csvRows(text: string, max = 8, cols = 8): string[][] {
  const sep = (text.split('\n', 1)[0].match(/\t/g)?.length ?? 0) > (text.split('\n', 1)[0].match(/;/g)?.length ?? 0)
    ? '\t' : (text.split('\n', 1)[0].match(/;/g)?.length ?? 0) > (text.split('\n', 1)[0].match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length && rows.length < max; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false; else cell += c
    } else if (c === '"') q = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''; rows.push(row.slice(0, cols)); row = []
    } else cell += c
  }
  if ((cell || row.length) && rows.length < max) { row.push(cell); rows.push(row.slice(0, cols)) }
  return rows
}

const SHOWN = ['IFCWALL', 'IFCWALLSTANDARDCASE', 'IFCSLAB', 'IFCDOOR', 'IFCWINDOW', 'IFCCOLUMN', 'IFCBEAM', 'IFCSPACE', 'IFCBUILDINGSTOREY',
  'IFCSTAIR', 'IFCROOF', 'IFCPIPESEGMENT', 'IFCDUCTSEGMENT', 'IFCFLOWTERMINAL', 'IFCFURNISHINGELEMENT', 'IFCALIGNMENT', 'IFCROAD', 'IFCBRIDGE']
const NICE: Record<string, string> = {
  IFCWALL: 'Walls', IFCWALLSTANDARDCASE: 'Walls', IFCSLAB: 'Slabs', IFCDOOR: 'Doors', IFCWINDOW: 'Windows', IFCCOLUMN: 'Columns', IFCBEAM: 'Beams',
  IFCSPACE: 'Spaces', IFCBUILDINGSTOREY: 'Storeys', IFCSTAIR: 'Stairs', IFCROOF: 'Roofs', IFCPIPESEGMENT: 'Pipes', IFCDUCTSEGMENT: 'Ducts',
  IFCFLOWTERMINAL: 'Terminals', IFCFURNISHINGELEMENT: 'Furniture', IFCALIGNMENT: 'Alignments', IFCROAD: 'Roads', IFCBRIDGE: 'Bridges',
}
const unstep = (s: string) => s.replace(/\\X2\\([0-9A-F]+)\\X0\\/gi, (_, hex: string) => String.fromCharCode(...(hex.match(/.{4}/g) ?? []).map((h) => parseInt(h, 16)))).replace(/''/g, "'")

/** Key facts of an IFC-SPF text: schema, project name, authoring app and element counts. */
export function ifcFacts(text: string): Extract<Cover, { kind: 'facts' }> {
  const schema = text.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i)?.[1]
  const app = text.match(/FILE_NAME\s*\([^;]*?,[^;]*?,[^;]*?,[^;]*?,\s*'([^']*)'/i)?.[1] || undefined
  const project = text.match(/=\s*IFCPROJECT\s*\(\s*'[^']*'\s*,\s*[^,]*,\s*'((?:[^']|'')*)'/i)?.[1]
  const tally = new Map<string, number>()
  let entities = 0
  const re = /^\s*#\d+\s*=\s*([A-Z0-9_]+)\s*\(/gim
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    entities++
    const t = m[1].toUpperCase()
    if (SHOWN.includes(t)) { const k = NICE[t]; tally.set(k, (tally.get(k) ?? 0) + 1) }
  }
  const counts = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  return { kind: 'facts', schema, project: project ? unstep(project) : undefined, app: app ? unstep(app) : undefined, counts, entities }
}

export type OpenWith = 'ifc' | 'pdf' | 'image' | 'sheet' | 'zip' | 'download'
export function openWith(f: Pick<CdeFile, 'type' | 'name'>): OpenWith {
  if (f.type === 'ifc' && /\.ifc$/i.test(f.name)) return 'ifc'
  if (f.type === 'pdf') return 'pdf'
  if (f.type === 'image') return 'image'
  if (f.type === 'sheet') return 'sheet'
  if (/\.zip$/i.test(f.name)) return 'zip'
  return 'download'
}

// ── Renderers (browser) ──────────────────────────────────────────────────────

const THUMB = 320

function canvasToSrc(c: HTMLCanvasElement): string {
  return c.toDataURL('image/webp', 0.8)
}

async function imageCover(blob: Blob, name: string, max = THUMB): Promise<Cover> {
  const url = URL.createObjectURL(/\.svg$/i.test(name) && !blob.type ? new Blob([blob], { type: 'image/svg+xml' }) : blob)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    const w0 = img.naturalWidth || THUMB, h0 = img.naturalHeight || THUMB
    const k = Math.min(1, max / Math.max(w0, h0))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return { kind: 'image', src: canvasToSrc(c), w: c.width, h: c.height }
  } finally { URL.revokeObjectURL(url) }
}

/** Renders one PDF page to a canvas `width` pixels wide. */
export async function pdfPage(blob: Blob, page = 1, width = THUMB): Promise<{ canvas: HTMLCanvasElement; pages: number }> {
  const { loadPdfJs } = await import('../../drawing/pdfjs')
  const pdfjs = await loadPdfJs()
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
  try {
    const p = await doc.getPage(Math.min(Math.max(1, page), doc.numPages))
    const vp1 = p.getViewport({ scale: 1 })
    const vp = p.getViewport({ scale: width / vp1.width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height)
    await p.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise
    return { canvas, pages: doc.numPages }
  } finally { void doc.destroy() }
}

/** First rows of a workbook's first sheet (or a CSV). */
export async function sheetRows(blob: Blob, name: string, max = 8, cols = 8): Promise<{ rows: string[][]; sheet?: string }> {
  if (/\.(csv|tsv|txt)$/i.test(name)) return { rows: csvRows(await blob.text(), max, cols) }
  if (!/\.xlsx$/i.test(name)) return { rows: [] }
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await blob.arrayBuffer())
  const ws = wb.worksheets[0]
  if (!ws) return { rows: [] }
  const rows: string[][] = []
  ws.eachRow({ includeEmpty: false }, (r) => {
    if (rows.length >= max) return
    const cells: string[] = []
    for (let i = 1; i <= Math.min(cols, ws.columnCount || cols); i++) {
      const v = r.getCell(i).text
      cells.push(v == null ? '' : String(v))
    }
    rows.push(cells)
  })
  return { rows, sheet: ws.name }
}

export async function zipList(blob: Blob, max = 12): Promise<Extract<Cover, { kind: 'list' }>> {
  const { unzipSync } = await import('fflate')
  const items: Array<{ path: string; size: number }> = []
  let total = 0
  unzipSync(new Uint8Array(await blob.arrayBuffer()), {
    filter: (f) => {
      if (!f.name.endsWith('/') && !/(^|\/)(__MACOSX\/|\.DS_Store$)/.test(f.name)) { total++; if (items.length < max) items.push({ path: f.name, size: f.originalSize }) }
      return false
    },
  })
  return { kind: 'list', items, total }
}

/** At most this much of an IFC is read for its facts; the header and most entities fit. */
const IFC_SCAN = 24 * 1024 * 1024

/** Geospatial files: facts read from the first bytes only (a scan's header, never the scan). */
export async function geoCover(f: Pick<CdeFile, 'name' | 'size'>, blob: Blob): Promise<Cover> {
  const head = await blob.slice(0, geoReadLength(f.name, blob.size)).arrayBuffer()
  return geoFacts(f.name, head, blob.size) ?? { kind: 'none' }
}

/** A service link's cover: its capabilities (title, layers), fetched by this browser. */
export async function serviceCover(f: CdeFile, signal?: AbortSignal): Promise<Cover> {
  const svc = f.service
  if (!svc) return { kind: 'none' }
  try {
    if (svc.kind === 'wfs') {
      const { loadWfsCapabilities } = await import('../../layers/vector-runner')
      const r = await loadWfsCapabilities(svc.url, signal)
      if (!r.ok) return { kind: 'none' }
      return { kind: 'geo', format: `WFS ${r.caps.version}`, title: r.caps.title || undefined, layers: r.caps.featureTypes.slice(0, 12).map((t) => t.title || t.name) }
    }
    if (svc.kind === 'wms' || svc.kind === 'wmts') {
      const res = await fetch(capabilitiesUrl(svc.kind, svc.url), { signal })
      return (res.ok && mapCapabilities(await res.text())) || { kind: 'none' }
    }
    if (svc.kind === 'tiles3d') {
      const res = await fetch(svc.url, { signal })
      return (res.ok && tilesetFacts(await res.text())) || { kind: 'none' }
    }
    return { kind: 'geo', format: svc.kind === 'xyz' ? 'XYZ tiles' : 'GeoJSON' }
  } catch { return { kind: 'none' } }
}

const GEO_TYPES = new Set(['pointcloud', 'vector', 'raster', 'tiles'])

export async function makeCover(f: CdeFile, blob: Blob): Promise<Cover> {
  try {
    if (GEO_TYPES.has(f.type)) return await geoCover(f, blob)
    switch (openWith(f)) {
      case 'image': return await imageCover(blob, f.name)
      case 'pdf': { const { canvas } = await pdfPage(blob, 1, THUMB); return { kind: 'image', src: canvasToSrc(canvas), w: canvas.width, h: canvas.height } }
      case 'sheet': { const r = await sheetRows(blob, f.name, 6, 5); return r.rows.length ? { kind: 'rows', ...r } : { kind: 'none' } }
      case 'zip': return await zipList(blob)
      case 'ifc': return ifcFacts(await blob.slice(0, IFC_SCAN).text())
      default: return { kind: 'none' }
    }
  } catch {
    return { kind: 'none' }
  }
}

/** The render cover for a model, keeping its facts (they are shown next to the clip). */
export function renderCover(facts: IfcFactsCover, image: Blob, clip?: Blob): Extract<Cover, { kind: 'render' }> {
  const { renderFailed: _drop, ...rest } = facts
  void _drop
  return clip ? { kind: 'render', image, clip, facts: rest } : { kind: 'render', image, facts: rest }
}
