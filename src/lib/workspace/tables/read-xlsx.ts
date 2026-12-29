// ─── An Excel, without Excel ──────────────────────────────────────────────────
// The values that the file saved, as Excel would show them: a day is a day and
// not 46082. A formula with no saved value is said, and never worked out. exceljs
// builds every style of the book, and with a large one it does not finish
// (../../requirements/annex/xlsx-text.ts), so only the parts with values are read.

import { strFromU8, unzipSync } from 'fflate'
import { finish, MAX_COLUMNS, MAX_ROWS, MAX_SHEETS, NotTable } from './sheet'
import type { Sheet, Table } from './types'

const MAX_UNPACKED = 400 * 1024 * 1024
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const clean = (s: string): string => (s.includes('&') ? s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
  if (e[0] !== '#') return ENT[e] ?? m
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
}) : s).replace(/_x([0-9A-F]{4})_/gi, (_, h: string) => { const n = parseInt(h, 16); return n < 32 && n !== 10 && n !== 9 ? '' : String.fromCharCode(n) })
/** The runs of a rich text one after the other, without the reading aids of Japanese (rPh). */
function texts(xml: string): string { let out = ''; for (const m of xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)) out += m[1]; return clean(out).trim() }
const attr = (tag: string, name: string): string | undefined => { const m = new RegExp(`(?:^|\\s)(?:\\w+:)?${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag); return m ? clean(m[1] ?? m[2]) : undefined }
function place(ref: string): [row: number, column: number] { let c = 0, i = 0; for (; i < ref.length; i++) { const k = ref.charCodeAt(i) & ~32; if (k < 65 || k > 90) break; c = c * 26 + k - 64 } return [Number(ref.slice(i)) - 1, c - 1] }

// ── How a number is shown ─────────────────────────────────────────────────────

type Shown = 'day' | 'hour' | 'both' | 'lasts' | 'percent' | number
function shownAs(id: number, code: string | undefined): Shown | null {
  if (code === undefined) return (id >= 14 && id <= 17) || (id >= 27 && id <= 31) || id === 36 || (id >= 50 && id <= 58) ? 'day' : id === 22 ? 'both' : (id >= 18 && id <= 21) || (id >= 32 && id <= 35) || id === 45 || id === 47 ? 'hour' : id === 46 ? 'lasts' : id === 9 || id === 10 ? 'percent' : null
  const bare = code.split(';')[0].replace(/"[^"]*"|\\.|_.|\*./g, '')
  if (/\[(h+|m+|s+)\]/i.test(bare)) return 'lasts'
  const f = bare.replace(/\[[^\]]*\]/g, '')
  if (/general/i.test(f)) return null
  const day = /[dy]/i.test(f) || /m{3,}/i.test(f), hour = /[hs]/i.test(f)
  if (day || hour) return day && hour ? 'both' : day ? 'day' : 'hour'
  // A code with its zeros: 12 is seen as 0012.
  return f.includes('%') ? 'percent' : /^0{2,}$/.test(f) ? f.length : null
}
const two = (n: number): string => String(n).padStart(2, '0')
function dayText(v: number, as: 'day' | 'hour' | 'both', from1904: boolean): string {
  // Excel believes that there was a 29 February 1900.
  const s = Math.round((from1904 ? v + 1462 : v < 60 ? v + 1 : v) * 86400), t = new Date((s - 25569 * 86400) * 1000)
  if (Number.isNaN(t.getTime())) return String(v)
  const d = `${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())}`, sec = t.getUTCSeconds(), h = `${two(t.getUTCHours())}:${two(t.getUTCMinutes())}${sec ? `:${two(sec)}` : ''}`
  return as === 'hour' && v < 1 ? h : as === 'day' && s % 86400 === 0 ? d : `${d} ${h}`
}
/** 0.7999999999999999 is what is left of 0.8 in a computer, and Excel does not show it either. */
function numberText(v: string, as: Shown | null, comma: boolean, from1904: boolean): string {
  const n = Number(v); if (!v || !Number.isFinite(n)) return v
  if ((as === 'day' || as === 'hour' || as === 'both') && n >= 0) return dayText(n, as, from1904)
  if (as === 'lasts') { const m = Math.round(n * 1440); return `${m < 0 ? '-' : ''}${Math.floor(Math.abs(m) / 60)}:${two(Math.abs(m) % 60)}` }
  if (typeof as === 'number' && Number.isInteger(n) && n >= 0) return String(n).padStart(as, '0')
  const r = Number((as === 'percent' ? n * 100 : n).toPrecision(as === 'percent' ? 12 : 15)), s = /^-?\d+$/.test(v) && as !== 'percent' ? v : String(r)
  return `${comma ? s.replace('.', ',') : s}${as === 'percent' ? '%' : ''}`
}

// ── The book ──────────────────────────────────────────────────────────────────

interface Ways { shared: string[]; styles: Array<Shown | null>; comma: boolean; from1904: boolean }

export function xlsxTable(bytes: Uint8Array, comma: boolean): Table {
  let size = 0, macros = false, zip: Record<string, Uint8Array>
  try {
    zip = unzipSync(bytes, { filter: (f) => {
      if (/^xl\/vbaProject\.bin$/i.test(f.name)) macros = true
      const wanted = /^xl\/(workbook\d*\.xml|_rels\/workbook\d*\.xml\.rels|sharedStrings\d*\.xml|styles\d*\.xml|worksheets\/[^/]+\.xml)$/i.test(f.name)
      if (wanted && (size += f.originalSize) > MAX_UNPACKED) throw new NotTable('big')
      return wanted
    } })
  } catch (e) { throw e instanceof NotTable ? e : new NotTable('broken') }
  const keys = Object.keys(zip), part = (p: RegExp | string): string => { const k = typeof p === 'string' ? keys.find((x) => x.toLowerCase() === p.toLowerCase()) : keys.find((x) => p.test(x)); return k ? strFromU8(zip[k]) : '' }
  const wb = part(/^xl\/workbook\d*\.xml$/i); if (!wb) throw new NotTable('other')
  const target = new Map<string, string>()
  for (const m of part(/^xl\/_rels\/workbook\d*\.xml\.rels$/i).matchAll(/<(?:\w+:)?Relationship\s([^>]*)>/g)) { const id = attr(m[1], 'Id'), t = attr(m[1], 'Target'); if (id && t) target.set(id, t.replace(/^(?:\.\/|\/?(?:xl\/)?)/, 'xl/')) }
  const shared: string[] = []; for (const m of part(/^xl\/sharedStrings\d*\.xml$/i).matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)) shared.push(m[1] ? texts(m[1]) : '')
  const ways: Ways = { shared, styles: stylesOf(part(/^xl\/styles\d*\.xml$/i)), comma, from1904: /<(?:\w+:)?workbookPr\s[^>]*date1904="(?:1|true)"/.test(wb) }
  const out: Table = { sheets: [], hidden: [], more: 0, macros }
  for (const m of wb.matchAll(/<(?:\w+:)?sheet\s([^>]*)>/g)) {
    const name = attr(m[1], 'name') ?? '', xml = target.get(/(?:^|\s)\w+:id="([^"]*)"/.exec(m[1])?.[1] ?? '') ?? ''
    if (!keys.some((k) => k.toLowerCase() === xml.toLowerCase())) continue
    if (/hidden/i.test(attr(m[1], 'state') ?? '')) { out.hidden.push(name); continue }
    if (out.sheets.length >= MAX_SHEETS) { out.more++; continue }
    out.sheets.push(sheetOf(name, part(xml), ways))
  }
  return out
}

function stylesOf(xml: string): Ways['styles'] {
  const own = new Map<number, string>(); for (const m of xml.matchAll(/<(?:\w+:)?numFmt\s([^>]*)>/g)) own.set(Number(attr(m[1], 'numFmtId')), attr(m[1], 'formatCode') ?? '')
  const list = /<(?:\w+:)?cellXfs[\s>]([\s\S]*?)<\/(?:\w+:)?cellXfs>/.exec(xml)?.[1] ?? ''
  return [...list.matchAll(/<(?:\w+:)?xf\s([^>]*)>/g)].map((m) => { const id = Number(attr(m[1], 'numFmtId') ?? 0); return shownAs(id, own.get(id)) })
}

const CELL = /<(?:\w+:)?c(?:\s([^>]*?))?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g
const REF = /(?:^|\s)r="([^"]*)"/, TYPE = /(?:^|\s)t="([^"]*)"/, STYLE = /(?:^|\s)s="(\d+)"/, VALUE = /<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/, HAS = /<(?:\w+:)?(?:v|is|f)[\s>/]/, FORMULA = /<(?:\w+:)?f[\s>/]/
function sheetOf(name: string, xml: string, w: Ways): Sheet {
  const rows: string[][] = [], unsaved: Array<[number, number]> = []
  let next = 0, total = 0, columns = 0
  for (const r of xml.matchAll(/<(?:\w+:)?row(?:\s([^>]*?))?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const at = Number(REF.exec(r[1] ?? '')?.[1] ?? next + 1) - 1; next = at + 1
    if (!r[2] || !HAS.test(r[2])) continue
    if (at >= MAX_ROWS) { total = Math.max(total, at + 1); continue }
    const row: string[] = []; let col = 0
    for (const c of r[2].matchAll(CELL)) {
      const tag = c[1] ?? '', ref = REF.exec(tag)?.[1], i = ref ? place(ref)[1] : col; col = i + 1
      if (i < 0 || !c[2]) continue
      const type = TYPE.exec(tag)?.[1], v = VALUE.exec(c[2])?.[1]
      const text = type === 'inlineStr' ? texts(c[2]) : type === 's' ? w.shared[Number(v)] ?? '' : type === 'b' ? (v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : '') : type === 'str' || type === 'e' || type === 'd' ? clean(v ?? '').trim() : numberText((v ?? '').trim(), w.styles[Number(STYLE.exec(tag)?.[1] ?? 0)] ?? null, w.comma, w.from1904)
      // Excel writes the type of a text that came out empty: that one was saved.
      const none = !text && !v && type !== 'str' && FORMULA.test(c[2])
      if (!text && !none) continue
      if (i + 1 > columns) columns = i + 1
      if (i >= MAX_COLUMNS) continue
      while (row.length < i) row.push(''); row[i] = text
      if (none) unsaved.push([at, i])
    }
    if (!row.length) continue
    while (rows.length < at) rows.push([]); rows[at] = row; total = Math.max(total, at + 1)
  }
  // A joined cell keeps its words at its first place, and they are of all the rows it covers.
  for (const m of xml.matchAll(/<(?:\w+:)?mergeCell\s([^>]*)>/g)) {
    const [a, b] = (attr(m[1], 'ref') ?? '').split(':'); if (!a || !b) continue
    const [r0, c0] = place(a), [r1] = place(b), text = rows[r0]?.[c0]; if (!text || r1 === r0) continue
    for (let i = r0 + 1; i <= Math.min(r1, rows.length - 1); i++) if (rows[i].length && !rows[i][c0]) { const row = rows[i]; while (row.length < c0) row.push(''); row[c0] = text }
  }
  return finish(name, rows, total, columns, unsaved)
}
