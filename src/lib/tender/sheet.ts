// ─── Tender Compliance: a requirements spreadsheet becomes register records ──
// Clients often send requirements as an Excel or CSV list. Columns are found by
// their header (×10 languages), not by position; the requirement text column
// is the only one needed. Rows arrive as *proposed* records to accept.

import { nextRecordId } from './register'
import type { RequirementCategory, RequirementRecord, RequirementRegister } from './types'

type Field = 'text' | 'ref' | 'page' | 'owner' | 'due' | 'category'

// Lower-cased, accent-stripped header words per field.
const HEADERS: Record<Field, string[]> = {
  text: ['requirement', 'requirements', 'description', 'requisito', 'requisit', 'descripcion', 'descripcio', 'exigence', 'anforderung', 'beschreibung', 'requisiti', 'descrizione', 'descricao', '要求事項', '要求', '需求', '要求描述', 'ขอกำหนด', 'requirement text', 'text', 'texto'],
  ref: ['ref', 'reference', 'clause', 'id', 'no', 'no.', 'nr', 'num', 'clausula', 'apartado', 'article', 'articulo', 'abschnitt', 'clausola', 'artigo', '条項', '条款', 'ขอ', 'section', 'item'],
  page: ['page', 'pagina', 'pag', 'p.', 'seite', 'ページ', '页', '页码', 'หนา'],
  owner: ['owner', 'responsible', 'responsable', 'verantwortlich', 'responsabile', 'responsavel', '担当', '负责人', 'ผรบผดชอบ', 'assignee'],
  due: ['due', 'deadline', 'date', 'fecha', 'data', 'termini', 'plazo', 'echeance', 'fallig', 'scadenza', 'prazo', '期限', '截止', 'กำหนดสง'],
  category: ['category', 'categoria', 'kategorie', 'categorie', 'type', 'tipo', '分類', '类别', 'หมวด'],
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯั-ฺ็-๎]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

const CATS: Array<[RegExp, RequirementCategory]> = [
  [/nam|nomen|nombre|dateiname/, 'naming'], [/clash|coord|colis/, 'coordination'], [/deliver|entreg|liefer|livr|consegn/, 'delivery'],
  [/data|dato|daten|donnee|propert|model/, 'model_data'], [/qual|calid/, 'quality'], [/doc/, 'document'],
]

/** Finds the header row (first 10 rows) and the column of each field. */
export function mapColumns(rows: readonly (readonly string[])[]): { header: number; cols: Partial<Record<Field, number>> } | null {
  // The row naming the most fields wins: a title row like "Requisitos BIM" must not.
  let best: { header: number; cols: Partial<Record<Field, number>> } | null = null
  for (let h = 0; h < Math.min(rows.length, 10); h++) {
    const cols: Partial<Record<Field, number>> = {}
    rows[h].forEach((cell, i) => {
      const c = norm(String(cell ?? ''))
      if (!c) return
      for (const f of Object.keys(HEADERS) as Field[]) {
        if (cols[f] === undefined && HEADERS[f].some((w) => c === norm(w) || (w.length > 3 && c.startsWith(norm(w))))) { cols[f] = i; return }
      }
    })
    if (cols.text !== undefined && (!best || Object.keys(cols).length > Object.keys(best.cols).length)) best = { header: h, cols }
  }
  return best
}

export function recordsFromSheet(reg: RequirementRegister, rows: readonly (readonly string[])[], sourceDoc?: string): { register: RequirementRegister; added: number } | null {
  const m = mapColumns(rows)
  if (!m) return null
  const get = (r: readonly string[], f: Field) => (m.cols[f] === undefined ? '' : String(r[m.cols[f]!] ?? '').trim())
  let next = reg
  for (const row of rows.slice(m.header + 1)) {
    const text = get(row, 'text')
    if (text.length < 3) continue
    const page = Number.parseInt(get(row, 'page'), 10)
    const cat = norm(get(row, 'category'))
    const rec: RequirementRecord = {
      id: nextRecordId(next), text: text.slice(0, 2000), method: { kind: 'manual' }, status: 'open', evidence: [], origin: 'proposed',
      category: CATS.find(([re]) => re.test(cat))?.[1] ?? 'other',
      ...(get(row, 'ref') ? { ref: get(row, 'ref').slice(0, 40) } : {}),
      ...(get(row, 'owner') ? { owner: get(row, 'owner').slice(0, 80) } : {}),
      ...(get(row, 'due') ? { due: get(row, 'due').slice(0, 40) } : {}),
      ...(sourceDoc ? { source: { doc: sourceDoc, ...(page > 0 ? { page } : {}) } } : {}),
    }
    next = { ...next, records: [...next.records, rec] }
    if (next.records.length - reg.records.length >= 1000) break
  }
  return { register: next, added: next.records.length - reg.records.length }
}

/** CSV/TSV text → rows (quotes, doubled quotes, ; or , or tab delimiter). */
export function parseDelimited(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const d = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',')
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') q = false; else cell += ch
    } else if (ch === '"' && !cell) q = true
    else if (ch === d) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

/** First worksheet of an .xlsx → rows of display text. */
export async function xlsxRows(bytes: Uint8Array): Promise<string[][]> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  await wb.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)
  const ws = wb.worksheets[0]
  if (!ws) return []
  const rows: string[][] = []
  ws.eachRow({ includeEmpty: true }, (r) => {
    const out: string[] = []
    r.eachCell({ includeEmpty: true }, (c, col) => { out[col - 1] = c.text ?? '' })
    rows.push(Array.from(out, (v) => v ?? ''))
  })
  return rows
}
