// ─── The text of an Excel, and nothing else ──────────────────────────────────
// exceljs builds every style and rule of the book; with the 14 MB one that
// Norway publishes it does not finish in a minute and a half. To read the
// requirements only the words are needed, sheet by sheet, so the few parts of
// the file that hold them are read directly.

import { unzipSync, strFromU8 } from 'fflate'

export interface SheetText { name: string; rows: string[][] }

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const clean = (s: string): string => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
  if (e[0] !== '#') return ENT[e] ?? m
  const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
}).replace(/_x000D_/g, '')
/** The runs of a rich text one after the other, without the reading aids of Japanese (rPh). */
const texts = (xml: string): string => { let out = ''; for (const m of xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)) out += m[1]; return clean(out).trim() }
const attr = (tag: string, name: string): string | undefined => { const m = new RegExp(`(?:^|\\s)(?:\\w+:)?${name}="([^"]*)"`).exec(tag); return m ? clean(m[1]) : undefined }
const columnOf = (ref: string): number => { let n = 0; for (const c of ref) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k } return n - 1 }

const MAX_ROWS = 60_000, MAX_COLS = 400, MAX_UNPACKED = 400 * 1024 * 1024

/** Visible sheets only: what is hidden is a list for the program, or old. Throws when it is not an Excel. */
export function xlsxText(bytes: Uint8Array): SheetText[] {
  let size = 0
  const zip = unzipSync(bytes, {
    filter: (f) => {
      const wanted = /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/i.test(f.name)
      if (wanted && (size += f.originalSize) > MAX_UNPACKED) throw new Error('too big')
      return wanted
    },
  })
  const part = (p: string): string => { const k = Object.keys(zip).find((x) => x.toLowerCase() === p.toLowerCase()); return k ? strFromU8(zip[k]) : '' }
  const book = part('xl/workbook.xml')
  if (!book) throw new Error('not a workbook')
  const target = new Map<string, string>()
  for (const m of part('xl/_rels/workbook.xml.rels').matchAll(/<(?:\w+:)?Relationship\s([^>]*)>/g)) { const id = attr(m[1], 'Id'), t = attr(m[1], 'Target'); if (id && t) target.set(id, t.replace(/^\/?(xl\/)?/, 'xl/')) }
  const shared = [...part('xl/sharedStrings.xml').matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>|<(?:\w+:)?si\s*\/>/g)].map((m) => (m[1] ? texts(m[1]) : ''))
  const out: SheetText[] = []
  for (const s of book.matchAll(/<(?:\w+:)?sheet\s([^>]*)>/g)) {
    if (/hidden/i.test(attr(s[1], 'state') ?? '')) continue
    const xml = part(target.get(/\sr:id="([^"]*)"/.exec(` ${s[1]}`)?.[1] ?? attr(s[1], 'id') ?? '') ?? '')
    if (xml) out.push({ name: attr(s[1], 'name') ?? '', rows: sheetRows(xml, shared) })
  }
  return out
}

function sheetRows(xml: string, shared: string[]): string[][] {
  const rows: string[][] = []
  let next = 0
  for (const r of xml.matchAll(/<(?:\w+:)?row(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const at = Number(attr(r[1] ?? '', 'r') ?? next + 1) - 1
    if (at >= MAX_ROWS) break
    next = at + 1
    const row: string[] = []
    let col = 0
    for (const c of (r[2] ?? '').matchAll(/<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = attr(c[1] ?? '', 'r'), i = ref ? columnOf(ref) : col
      col = i + 1
      if (i < 0 || i >= MAX_COLS || !c[2]) continue
      const type = attr(c[1] ?? '', 't')
      const v = type === 'inlineStr' ? texts(c[2]) : clean(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(c[2])?.[1] ?? '').trim()
      const text = type === 's' ? shared[Number(v)] ?? '' : type === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : type === 'e' ? '' : v
      // A merged cell keeps its words at its first place; the others are empty in the file.
      if (text) row[i] = text
    }
    rows[at] = Array.from(row, (x) => x ?? '')
  }
  return Array.from(rows, (x) => x ?? [])
}
