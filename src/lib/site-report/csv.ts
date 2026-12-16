// ─── site-report/csv ──────────────────────────────────────────────────────────
// Long-format CSV: one row per (section, metric, guid), each with the
// provenance that backs it. RFC 4180 quoting, UTF-8, comma separated.

import { SECTION_IDS, type SiteReport } from './model'

export const SITE_REPORT_CSV_HEADER = ['section', 'metric', 'value', 'unit', 'guid', 'label', 'source', 'resolutionM', 'datum', 'date', 'method', 'limitations'] as const

function cell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function siteReportCsv(r: SiteReport): string {
  const lines = [SITE_REPORT_CSV_HEADER.join(',')]
  for (const id of SECTION_IDS) {
    const s = r.sections[id]
    const rows = s.rows.length ? s.rows : [{ metric: 'status', value: s.reason ? `${s.status}: ${s.reason}` : s.status, unit: '', guid: undefined, prov: s.prov }]
    for (const row of rows) {
      const p = r.sources[row.prov]
      lines.push([
        id, row.metric, row.value, row.unit, row.guid ?? '', p.label, p.sourceLabel, p.resolutionM, p.verticalDatum,
        p.sourceDate === '—' ? p.retrievedAt : `${p.sourceDate} (retrieved ${p.retrievedAt})`, p.method, p.limitations.join(' | '),
      ].map(cell).join(','))
    }
  }
  return lines.join('\r\n') + '\r\n'
}

/** Minimal RFC 4180 parser (tests and re-import). */
export function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++ } else if (c === '"') q = false; else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' } else if (c === '\n') { row.push(cur); out.push(row); row = []; cur = '' } else if (c !== '\r') cur += c
  }
  if (cur || row.length) { row.push(cur); out.push(row) }
  return out
}
