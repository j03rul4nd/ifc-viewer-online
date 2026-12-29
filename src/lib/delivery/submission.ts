// ─── Delivery control: one submission checked against a package ──────────────
// Pure: takes what the checks produced (validator result, IDS result, naming
// verdict) and turns it into a language-neutral report object with a
// fingerprint, plus the CSV / HTML renderings the receiver and the supplier
// download. No React, no stores, no `t` — the caller resolves strings.
//
// The fingerprint is a sha-256 of the report's canonical JSON, and the page that
// a person reads carries one of itself, so a change made by hand in either is
// found. There is no secret in them: whoever can write a program can make
// another report with its fingerprints, and they do not say who made it (that is
// the hosted, signed certificate). The file hash ties it to the exact IFC bytes;
// anyone can recompute all of them in /delivery/.

import { calculateQualityScore } from '../quality-score'
import { canonicalJson, sha256Hex } from '../certify/canonical'
import { evaluateRequirements, type CheckState, type RequirementsPayload } from '../requirements/requirements-link'
import type { NamingIssue, NamingResult } from '../requirements/iso-naming'
import type { IdsResult } from '../ids/ids-types'
import type { ValidationResult } from '../../types'

export const DELIVERY_REPORT_KIND = 'ifc-delivery-report'
export const DELIVERY_REPORT_VERSION = 1
/** Most rules listed as fix hints in one report. */
export const MAX_FIX_HINTS = 12

export interface FixHint {
  ruleId: string
  severity: 'error' | 'warning'
  count: number
}

export interface SubmissionReport {
  kind: typeof DELIVERY_REPORT_KIND
  version: number
  package: { id: string; title: string; issuer?: string }
  file: { name: string; sha256: string; size: number }
  checkedAt: string
  app: string
  verdict: 'pass' | 'fail'
  score?: { state: CheckState; value: number | null; min: number; profile?: string }
  ids?: {
    state: CheckState; name?: string; passed: number; failed: number; na: number; total: number
    /** Failing specifications (name + how many elements failed). */
    failing: { name: string; failed: number; applicable: number }[]
    /** True when the check could not run (unreadable model, timeout). */
    error?: boolean
  }
  naming?: { state: CheckState; stem: string; status: string | null; revision: string | null; issues: NamingIssue[] }
  /** Validator rules that failed, worst first — the fix list. */
  fixes: FixHint[]
  fingerprint: string
}

export interface SubmissionInput {
  fileName: string
  fileSha256: string
  fileSize: number
  payload: RequirementsPayload
  packageId: string
  validation: ValidationResult | null
  validationError?: boolean
  ids: IdsResult | null
  idsError?: boolean
  naming: NamingResult | null
  checkedAt: string
  app: string
}

/** Validator rules that produced errors/warnings, errors first then by count. */
export function fixHints(validation: ValidationResult | null, max = MAX_FIX_HINTS): FixHint[] {
  if (!validation) return []
  const byRule = new Map<string, FixHint>()
  // A finding about the file beside findings about elements is not one more element.
  const aboutElements = new Map<string, number>()
  for (const i of validation.issues) {
    if (i.severity === 'info') continue
    if (i.globalId !== null || i.expressId !== 0) aboutElements.set(i.ruleId, (aboutElements.get(i.ruleId) ?? 0) + 1)
    const h = byRule.get(i.ruleId)
    if (!h) byRule.set(i.ruleId, { ruleId: i.ruleId, severity: i.severity, count: 1 })
    else {
      h.count++
      if (i.severity === 'error') h.severity = 'error'
    }
  }
  return [...byRule.values()]
    .map((h) => ({ ...h, count: aboutElements.get(h.ruleId) ?? h.count }))
    .sort((a, b) => (a.severity === b.severity ? b.count - a.count || (a.ruleId < b.ruleId ? -1 : 1) : a.severity === 'error' ? -1 : 1))
    .slice(0, max)
}

function withoutFingerprint(r: Omit<SubmissionReport, 'fingerprint'> | SubmissionReport): Omit<SubmissionReport, 'fingerprint'> {
  const { fingerprint: _f, ...rest } = r as SubmissionReport
  return rest
}

export async function fingerprintReport(r: Omit<SubmissionReport, 'fingerprint'> | SubmissionReport): Promise<string> {
  return sha256Hex(canonicalJson(withoutFingerprint(r)))
}

/** Build the report (and its fingerprint) for one checked file. */
export async function buildSubmissionReport(input: SubmissionInput): Promise<SubmissionReport> {
  const { payload } = input
  const score = input.validation && typeof payload.s === 'number' ? calculateQualityScore(input.validation) : null
  const idsCounts = input.ids ? { passedSpecs: input.ids.passedSpecs, failedSpecs: input.ids.failedSpecs, totalSpecs: input.ids.totalSpecs } : null
  const verdict = evaluateRequirements(payload, {
    score: input.validationError ? 0 : score,
    ids: input.idsError ? { passedSpecs: 0, failedSpecs: 1, totalSpecs: 1 } : idsCounts,
    naming: input.naming,
  })

  const body: Omit<SubmissionReport, 'fingerprint'> = {
    kind: DELIVERY_REPORT_KIND,
    version: DELIVERY_REPORT_VERSION,
    package: { id: input.packageId, title: payload.t, ...(payload.i ? { issuer: payload.i } : {}) },
    file: { name: input.fileName, sha256: input.fileSha256, size: input.fileSize },
    checkedAt: input.checkedAt,
    app: input.app,
    // Anything still pending at report time (a check that never ran) is a fail:
    // a report must never say "meets" for something nobody checked.
    verdict: verdict.state === 'pass' ? 'pass' : 'fail',
    fixes: fixHints(input.validation),
  }
  if (verdict.score) {
    body.score = {
      state: verdict.score.state === 'pending' ? 'fail' : verdict.score.state,
      value: input.validationError ? null : verdict.score.value,
      min: verdict.score.min,
      ...(payload.p ? { profile: payload.p } : {}),
    }
  }
  if (verdict.ids) {
    const r = input.ids
    body.ids = {
      state: verdict.ids.state === 'pending' ? 'fail' : verdict.ids.state,
      ...(payload.xn ? { name: payload.xn } : {}),
      passed: r?.passedSpecs ?? 0,
      failed: r?.failedSpecs ?? 0,
      na: r?.naSpecs ?? 0,
      total: r?.totalSpecs ?? 0,
      failing: (r?.specs ?? []).filter((s) => s.status === 'fail')
        .map((s) => ({ name: s.name, failed: s.failedCount, applicable: s.applicableCount })),
      ...(input.idsError ? { error: true } : {}),
    }
  }
  if (verdict.naming && input.naming) {
    body.naming = {
      state: verdict.naming.state,
      stem: input.naming.stem,
      status: input.naming.status,
      revision: input.naming.revision,
      issues: input.naming.issues,
    }
  }
  return { ...body, fingerprint: await fingerprintReport(body) }
}

// ── Reading reports back (receiver side) ──────────────────────────────────────

export type ReportIntegrity =
  | 'intact'
  /** Its data were changed after the check. */
  | 'edited'
  /** Its data are the ones of the check, and what the page says is not what it said. */
  | 'page-edited'
  /** A page made before pages carried a fingerprint of their own: only its data could be compared. */
  | 'page-unknown'

const REPORT_SCRIPT_ID = 'ifc-delivery-report'
const PAGE_HASH = 'data-page'

/** All that a person can see or run, without the data: sending it by mail may change the ends of the lines, and nothing else. */
const pageOf = (html: string): string => html.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  .replace(new RegExp(`<script[^>]*id="${REPORT_SCRIPT_ID}"[^>]*>[\\s\\S]*?</script>`), '')

/** The page ready to be sent: with the fingerprint of what it says. */
export async function sealReportHtml(html: string): Promise<string> {
  const hash = await sha256Hex(pageOf(html))
  return html.replace(`id="${REPORT_SCRIPT_ID}"`, () => `id="${REPORT_SCRIPT_ID}" ${PAGE_HASH}="${hash}"`)
}

/** Re-hash a report, and the page it came in (`file`, as it was received): anything changed by hand no longer matches. */
export async function verifyReport(r: SubmissionReport, file?: string): Promise<ReportIntegrity> {
  if ((await fingerprintReport(r)) !== r.fingerprint) return 'edited'
  if (!file || !file.replace(/^\uFEFF/, '').trimStart().startsWith('<')) return 'intact'
  const had = file.match(new RegExp(`<script[^>]*id="${REPORT_SCRIPT_ID}"[^>]*\\b${PAGE_HASH}="([0-9a-f]{64})"`))?.[1]
  if (had) return (await sha256Hex(pageOf(file))) === had ? 'intact' : 'page-edited'
  // An older page: the colour of its result is compared, and the rest is said not to have been.
  const shown = file.match(/<div class="verdict ([a-z]+)">/)?.[1]
  return shown === r.verdict ? 'page-unknown' : 'page-edited'
}

function isReport(raw: unknown): raw is SubmissionReport {
  if (!raw || typeof raw !== 'object') return false
  const r = raw as Partial<SubmissionReport>
  return r.kind === DELIVERY_REPORT_KIND && r.version === DELIVERY_REPORT_VERSION
    && typeof r.fingerprint === 'string' && !!r.file && typeof r.file.sha256 === 'string'
    && typeof r.file.name === 'string' && !!r.package && typeof r.package.id === 'string'
    && (r.verdict === 'pass' || r.verdict === 'fail') && Array.isArray(r.fixes)
}

/** A report from its JSON, or from the HTML report (which embeds the JSON). */
export function parseReportText(text: string): SubmissionReport | null {
  const t = text.replace(/^﻿/, '').trim()
  let json = t
  if (t.startsWith('<')) {
    const m = t.match(new RegExp(`<script[^>]*id="${REPORT_SCRIPT_ID}"[^>]*>([\\s\\S]*?)</script>`))
    if (!m) return null
    json = m[1]
  }
  try {
    const raw: unknown = JSON.parse(json)
    return isReport(raw) ? raw : null
  } catch {
    return null
  }
}

// ── CSV ───────────────────────────────────────────────────────────────────────

export type Decision = 'accepted' | 'rejected' | 'open'

/**
 * One decision per submission, not per file hash: the same bytes sent twice
 * (or a report next to its IFC) are two submissions a receiver judges apart.
 * An IFC check is identified by its file name and check time; a dropped report
 * by the hash of the report file itself.
 */
export function submissionId(row: { key: string; fromReport?: boolean; report?: Pick<SubmissionReport, 'file' | 'checkedAt'> }): string {
  if (!row.report) return row.key
  return row.fromReport ? row.key : `ifc:${row.report.file.name}:${row.report.checkedAt}`
}
export interface SummaryRow {
  report: SubmissionReport
  decision: Decision
  integrity?: ReportIntegrity
}

/** Spreadsheet-safe cell: quoted, and formula-looking text neutralised. */
export function csvCell(v: string | number | null | undefined): string {
  let s = v === null || v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const SUMMARY_CSV_HEADER = [
  'file', 'verdict', 'decision', 'health_score', 'min_score', 'ids_passed', 'ids_total',
  'naming', 'blocking_rules', 'checked_at', 'package', 'file_sha256', 'report_fingerprint', 'report_integrity',
]

export function summaryToCsv(rows: SummaryRow[]): string {
  const lines = [SUMMARY_CSV_HEADER.join(',')]
  for (const { report: r, decision, integrity } of rows) {
    lines.push([
      r.file.name, integrity === 'edited' ? 'edited' : r.verdict, decision,
      r.score?.value ?? '', r.score?.min ?? '',
      r.ids ? r.ids.passed : '', r.ids ? r.ids.total : '',
      r.naming ? r.naming.state : '',
      r.fixes.filter((f) => f.severity === 'error').map((f) => f.ruleId).join(' '),
      r.checkedAt, r.package.title, r.file.sha256, r.fingerprint, integrity ?? '',
    ].map(csvCell).join(','))
  }
  return lines.join('\r\n') + '\r\n'
}

// ── HTML ──────────────────────────────────────────────────────────────────────

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/** Localised text the report needs, resolved by the component. */
export interface ReportStrings {
  docTitle: string
  from: string
  verdictPass: string
  verdictFail: string
  requirement: string
  result: string
  scoreLine: string
  idsLine: string
  idsError: string
  namingLine: string
  namingPass: string
  namingFail: string
  failingSpecs: string
  /** How many of them do not meet it, out of how many it is about. */
  failsOf: string
  /** A required spec that applies to nothing in the model. */
  noneFound: string
  fixHeading: string
  /** The same list when it passes: nothing there stops the delivery. */
  improveHeading: string
  noFixes: string
  elements: string
  file: string
  fileHash: string
  checked: string
  fingerprint: string
  verifyNote: string
  disclaimer: string
  /** Per naming issue, already worded. */
  namingIssues: string[]
  /** Per fix hint: rule label + how to fix (already localised). */
  fixText: Record<string, { label: string; summary: string }>
}

const fill = (s: string, vars: Record<string, string | number>): string =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`))

const stateMark = (s: CheckState): string => (s === 'pass' ? '✔' : s === 'fail' ? '✘' : '…')

/** Self-contained printable report (print to PDF); embeds the JSON so the receiver can re-verify it. */
/** Printed documents live outside the app theme: fixed ink-on-paper colours. */
const P = {
  ink: '#111', // theme-allow-color: printed report, outside the app theme
  paper: '#fff', // theme-allow-color: printed report, outside the app theme
  muted: '#555', // theme-allow-color: printed report, outside the app theme
  passBg: '#e8f7ee', // theme-allow-color: printed report, outside the app theme
  pass: '#0b6b33', // theme-allow-color: printed report, outside the app theme
  failBg: '#fdecec', // theme-allow-color: printed report, outside the app theme
  fail: '#a11', // theme-allow-color: printed report, outside the app theme
  rule: '#ddd', // theme-allow-color: printed report, outside the app theme
  sub: '#444', // theme-allow-color: printed report, outside the app theme
  warn: '#8a5a00', // theme-allow-color: printed report, outside the app theme
  faint: '#666', // theme-allow-color: printed report, outside the app theme
  hash: '#777', // theme-allow-color: printed report, outside the app theme
}

export function buildReportHtml(r: SubmissionReport, s: ReportStrings, lang = 'en'): string {
  const rows: string[] = []
  if (r.score) {
    rows.push(`<tr class="${r.score.state}"><td>${stateMark(r.score.state)}</td><td>${escapeHtml(fill(s.scoreLine, { value: r.score.value ?? '—', min: r.score.min }))}</td></tr>`)
  }
  if (r.ids) {
    const txt = r.ids.error ? s.idsError : fill(s.idsLine, { name: (r.ids.name ?? 'IDS').replace(/\.(ids|xml)$/i, ''), passed: r.ids.passed, total: r.ids.total })
    const failing = r.ids.failing.length
      ? `<div class="sub">${escapeHtml(s.failingSpecs)}<ul>${r.ids.failing.slice(0, 20).map((f) => `<li>${escapeHtml(f.name)} — ${f.applicable === 0 ? escapeHtml(s.noneFound) : escapeHtml(fill(s.failsOf, { failed: f.failed, total: f.applicable }))}</li>`).join('')}</ul></div>`
      : ''
    rows.push(`<tr class="${r.ids.state}"><td>${stateMark(r.ids.state)}</td><td>${escapeHtml(txt)}${failing}</td></tr>`)
  }
  if (r.naming) {
    const head = r.naming.state === 'pass' ? s.namingPass : s.namingFail
    const issues = s.namingIssues.length ? `<ul>${s.namingIssues.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>` : ''
    rows.push(`<tr class="${r.naming.state}"><td>${stateMark(r.naming.state)}</td><td>${escapeHtml(fill(s.namingLine, { name: r.naming.stem }))} — ${escapeHtml(head)}${issues}</td></tr>`)
  }
  const fixes = r.fixes.length
    ? `<ol>${r.fixes.map((f) => {
      const tx = s.fixText[f.ruleId]
      return `<li class="${f.severity}"><b>${escapeHtml(tx?.label ?? f.ruleId)}</b> <span class="n">${escapeHtml(fill(s.elements, { count: f.count }))}</span>${tx?.summary ? `<div>${escapeHtml(tx.summary)}</div>` : ''}</li>`
    }).join('')}</ol>`
    : `<p>${escapeHtml(s.noFixes)}</p>`
  const json = JSON.stringify(r).replace(/</g, '\\u003c')
  return `<!doctype html><html lang="${escapeHtml(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(s.docTitle)} — ${escapeHtml(r.file.name)}</title>
<style>:root{color-scheme:light;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:14px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;color:${P.ink};background:${P.paper};max-width:760px;margin:24px auto;padding:0 16px}
h1{font-size:20px;margin:0 0 4px}.muted{color:${P.muted};font-size:12.5px}.verdict{font-size:17px;font-weight:650;margin:14px 0;padding:8px 12px;border-left:3px solid currentColor;border-radius:2px}
.verdict.pass{background:${P.passBg};color:${P.pass}}.verdict.fail{background:${P.failBg};color:${P.fail}}
table{width:100%;border-collapse:collapse;margin:8px 0}td{border-top:1px solid ${P.rule};padding:7px 6px;vertical-align:top}td:first-child{width:22px;font-weight:700}
tr.pass td:first-child{color:${P.pass}}tr.fail td:first-child{color:${P.fail}}.sub{font-size:12.5px;color:${P.sub}}ul,ol{margin:4px 0 0 18px;padding:0}
li.error b{color:${P.fail}}li.warning b{color:${P.warn}}.n{color:${P.faint};font-size:12px}h2{font-size:15px;margin:18px 0 4px}
dl{display:grid;grid-template-columns:max-content 1fr;gap:2px 12px;font-size:12px;margin:8px 0}dt{color:${P.faint}}dd{margin:0;font-family:ui-monospace,Consolas,monospace;word-break:break-all}
footer{margin-top:20px;font-size:11.5px;color:${P.faint};border-top:1px solid ${P.rule};padding-top:8px}
</style></head><body>
<h1>${escapeHtml(r.package.title)}</h1>
<div class="muted">${escapeHtml(s.docTitle)}${r.package.issuer ? ` · ${escapeHtml(fill(s.from, { issuer: r.package.issuer }))}` : ''}</div>
<div class="verdict ${r.verdict}">${escapeHtml(r.verdict === 'pass' ? s.verdictPass : s.verdictFail)}</div>
<table><tbody>${rows.join('')}</tbody></table>
${r.fixes.length || r.verdict === 'pass' ? `<h2>${escapeHtml(r.verdict === 'pass' && r.fixes.length ? s.improveHeading : s.fixHeading)}</h2>${fixes}` : ''}
<dl><dt>${escapeHtml(s.file)}</dt><dd>${escapeHtml(r.file.name)}</dd><dt>${escapeHtml(s.fileHash)}</dt><dd>${r.file.sha256}</dd>
<dt>${escapeHtml(s.checked)}</dt><dd>${escapeHtml(r.checkedAt)} · ${escapeHtml(r.app)}</dd><dt>${escapeHtml(s.fingerprint)}</dt><dd>${r.fingerprint}</dd></dl>
<footer><p>${escapeHtml(s.verifyNote)}</p><p>${escapeHtml(s.disclaimer)}</p></footer>
<script type="application/json" id="${REPORT_SCRIPT_ID}">${json}</script>
</body></html>`
}

/** Short hash for tables: first 12 hex characters. */
export const shortHash = (h: string): string => h.slice(0, 12)

export interface SummaryStrings {
  title: string
  packageLine: string
  counts: string
  cols: [string, string, string, string, string, string]
  pass: string
  fail: string
  /** Said instead of a result when the data of the report were changed by hand. */
  edited: string
  decisions: Record<Decision, string>
  disclaimer: string
}

/** The receiver's table as a printable page (print to PDF). */
export function buildSummaryHtml(rows: SummaryRow[], s: SummaryStrings, lang = 'en'): string {
  const body = rows.map(({ report: r, decision, integrity }) => `<tr class="${integrity === 'edited' ? 'fail' : r.verdict}"><td>${escapeHtml(r.file.name)}<div class="h">${shortHash(r.file.sha256)}</div></td>`
    + `<td class="v">${escapeHtml(integrity === 'edited' ? s.edited : r.verdict === 'pass' ? s.pass : s.fail)}</td>`
    + `<td>${r.score ? `${r.score.value ?? '—'} / ${r.score.min}` : '—'}</td>`
    + `<td>${r.ids ? `${r.ids.passed}/${r.ids.total}` : '—'}</td>`
    + `<td>${r.naming ? (r.naming.state === 'pass' ? '✔' : '✘') : '—'}</td>`
    + `<td>${escapeHtml(s.decisions[decision])}</td></tr>`).join('')
  return `<!doctype html><html lang="${escapeHtml(lang)}"><head><meta charset="utf-8"><title>${escapeHtml(s.title)}</title>
<style>:root{color-scheme:light;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:13px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:${P.ink};background:${P.paper};margin:24px;font-variant-numeric:tabular-nums}h1{font-size:18px;margin:0}p{margin:4px 0 12px;color:${P.sub}}
table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid ${P.rule};padding:6px}th{font-size:12px;color:${P.muted}}
tr.pass .v{color:${P.pass};font-weight:600}tr.fail .v{color:${P.fail};font-weight:600}.h{font:11px ui-monospace,Consolas,monospace;color:${P.hash}}footer{margin-top:14px;font-size:11px;color:${P.faint}}</style></head><body>
<h1>${escapeHtml(s.title)}</h1><p>${escapeHtml(s.packageLine)} · ${escapeHtml(s.counts)}</p>
<table><thead><tr>${s.cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
<footer>${escapeHtml(s.disclaimer)}</footer></body></html>`
}
