// ─── Tender Compliance TC-4: compliance matrix ───────────────────────────────
// One row per accepted record: where the requirement comes from, how it is
// verified, its status and the evidence behind it (file, SHA-256, date) or the
// reason it was waived. XLSX for the client's spreadsheet, HTML to print/PDF.
// The footer says what this is: evidence that checks ran on named files, not
// a certificate of compliance (D-38).

import { escapeHtml } from '../delivery/submission'
import { currentEvidence, deriveStatus, isMachineVerified, registerTotals } from './status'
import type { MethodKind, RequirementCategory, RequirementRegister, RequirementStatus } from './types'

export interface MatrixStrings {
  sheet: string
  title: string
  generated: string
  columns: { id: string; ref: string; text: string; source: string; category: string; method: string; owner: string; due: string; status: string; evidence: string; sha: string; date: string; note: string }
  status: Record<RequirementStatus, string>
  method: Record<MethodKind, string>
  category: Record<RequirementCategory, string>
  totals: string
  footer: string
}

export interface MatrixRow {
  id: string; ref: string; text: string; source: string; category: string; method: string; owner: string; due: string
  status: RequirementStatus; statusLabel: string; evidence: string; sha: string; date: string; note: string
}

export function matrixRows(reg: RequirementRegister, s: MatrixStrings): MatrixRow[] {
  const docs = new Map(reg.sources.map((d) => [d.id, d.name]))
  return reg.records.filter((r) => r.origin !== 'proposed').map((r) => {
    const status = deriveStatus(r)
    const ev = [...currentEvidence(r.evidence, isMachineVerified(r))].sort((a, b) => b.at.localeCompare(a.at))
    const src = r.source ? [docs.get(r.source.doc) ?? r.source.doc, r.source.page ? `p. ${r.source.page}` : ''].filter(Boolean).join(', ') : ''
    return {
      id: r.id, ref: r.ref ?? '', text: r.text, source: src + (r.source?.quote ? ` — “${r.source.quote}”` : ''),
      category: s.category[r.category], method: s.method[r.method.kind], owner: r.owner ?? '', due: r.due ?? '',
      status, statusLabel: s.status[status],
      evidence: ev.map((e) => [e.kind === 'signoff' ? e.by : e.fileName, e.detail].filter(Boolean).join(' · ')).join('\n'),
      sha: ev.map((e) => e.fileSha256 ?? '').filter(Boolean).join('\n'),
      date: ev[0]?.at.slice(0, 10) ?? '',
      note: r.override ? r.override.reason : '',
    }
  })
}

const COLS = ['id', 'ref', 'text', 'source', 'category', 'method', 'owner', 'due', 'status', 'evidence', 'sha', 'date', 'note'] as const

export async function buildMatrixXlsx(reg: RequirementRegister, s: MatrixStrings): Promise<Uint8Array> {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  const ws = wb.addWorksheet(s.sheet)
  ws.addRow([reg.title]).font = { bold: true, size: 13 }
  ws.addRow([totalsLine(reg, s)])
  ws.addRow([])
  ws.addRow(COLS.map((c) => s.columns[c])).font = { bold: true }
  ws.views = [{ state: 'frozen', ySplit: 4 }]
  for (const r of matrixRows(reg, s)) {
    const row = ws.addRow(COLS.map((c) => (c === 'status' ? r.statusLabel : r[c])))
    row.alignment = { vertical: 'top', wrapText: true }
  }
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: COLS.length } }
  ws.columns.forEach((c, i) => { c.width = [8, 9, 48, 30, 16, 18, 16, 12, 14, 36, 20, 12, 30][i] ?? 14 })
  ws.addRow([])
  ws.addRow([s.footer]).font = { italic: true }
  return new Uint8Array(await wb.xlsx.writeBuffer() as ArrayBuffer)
}

function totalsLine(reg: RequirementRegister, s: MatrixStrings): string {
  const t = registerTotals(reg)
  return s.totals
    .replace('{{total}}', String(t.total)).replace('{{met}}', String(t.byStatus.met))
    .replace('{{notMet}}', String(t.byStatus.not_met)).replace('{{open}}', String(t.byStatus.open + t.byStatus.in_progress))
}

// A printed page: paper colours, not the app theme.
const INK = '#1f2328' // theme-allow-color: print
const MUTED = '#57606a' // theme-allow-color: print
const RULE = '#d0d7de' // theme-allow-color: print
const TONE: Record<RequirementStatus, string> = {
  met: '#1a7f37', // theme-allow-color: print
  not_met: '#b42318', // theme-allow-color: print
  in_progress: '#9a6700', // theme-allow-color: print
  open: MUTED, waived: MUTED, not_applicable: MUTED,
}

/** A self-contained printable page (print → PDF). No external resources. */
export function buildMatrixHtml(reg: RequirementRegister, s: MatrixStrings, now: Date = new Date()): string {
  const e = escapeHtml
  const cell = (v: string) => e(v).replace(/\n/g, '<br>')
  const rows = matrixRows(reg, s).map((r) => `<tr><td class="m">${e(r.id)}</td><td>${e(r.ref)}</td><td>${cell(r.text)}</td><td>${cell(r.source)}</td><td>${e(r.method)}</td><td>${e(r.owner)}</td>`
    + `<td><b style="color:${TONE[r.status]}">${e(r.statusLabel)}</b></td><td>${cell(r.evidence)}${r.sha ? `<div class="m s">${cell(r.sha)}</div>` : ''}</td><td>${e(r.date)}</td><td>${cell(r.note)}</td></tr>`).join('')
  const c = s.columns
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(reg.title)} — ${e(s.title)}</title><style>
body{font:12px/1.45 system-ui,sans-serif;color:${INK};margin:24px}h1{font-size:18px;margin:0 0 2px}p{margin:0 0 12px;color:${MUTED}}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid ${RULE};padding:5px 6px;text-align:left;vertical-align:top}
th{font-size:11px;text-transform:uppercase;color:${MUTED}}.m{font-family:ui-monospace,monospace}.s{font-size:9px;color:${MUTED};word-break:break-all}
footer{margin-top:16px;font-size:11px;color:${MUTED}}@page{size:A4 landscape;margin:12mm}</style></head><body>
<h1>${e(reg.title)}</h1><p>${e(s.title)} · ${e(totalsLine(reg, s))} · ${e(s.generated)} ${e(now.toISOString().slice(0, 10))}</p>
<table><thead><tr><th>${e(c.id)}</th><th>${e(c.ref)}</th><th>${e(c.text)}</th><th>${e(c.source)}</th><th>${e(c.method)}</th><th>${e(c.owner)}</th><th>${e(c.status)}</th><th>${e(c.evidence)}</th><th>${e(c.date)}</th><th>${e(c.note)}</th></tr></thead>
<tbody>${rows}</tbody></table><footer>${e(s.footer)}</footer></body></html>`
}
