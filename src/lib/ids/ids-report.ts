// ─── ids-report.ts ────────────────────────────────────────────────────────────
// Pure serializers for IDS results (P6-1): JSON, CSV, HTML and BCF topics.
// CSV, HTML and BCF speak the language given in `locale` (English when none is
// given). JSON is for programs: English and stable, whatever the interface says.
// Names, descriptions and values from the IDS or the IFC are never translated.
// Honesty (§13.2): every spec is represented, including na / ifcVersion-skipped /
// unsupported-facet specs — nothing a check couldn't evaluate is silently
// dropped. The same applies below the spec level: entities the gather could not
// read never became applicable to any spec, so HTML, CSV and JSON state the
// count instead of letting the score imply a full read.

import type { IdsFailure, IdsReason, IdsResult, IdsSpecResult } from './ids-types'
import type { BcfTopic } from '../../types'
import { renderReasons } from './ids-engine-facets'
import { listedCount, listedFailures } from './ids-failures'
import { IDS_REPORT_TEXTS, idsReportLang, type IdsReportLang, type IdsReportTexts } from './ids-report-texts'

export interface IdsReportMeta {
  idsFile?: string | null
  modelFile?: string | null
  generatedAt?: string
}

export interface IdsReportOptions {
  /** Interface language ("es", "pt-BR"…). Missing or not shipped → English. */
  locale?: string | null
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

// ── Reasons in the reader's language ──────────────────────────────────────────
// The engine words its params in English ("attribute "Name"", "one of [A, B]").
// Only those fixed words are replaced; what the IDS author wrote stays as it is.

/** Wording of a value constraint (describeValue in ids-value.ts). */
function localizeValue(v: string, x: IdsReportTexts): string {
  if (v === 'a non-empty value') return x.nonEmpty
  if (v === 'a value') return x.aValue
  if (v.startsWith('one of [')) return `${x.oneOf} ${v.slice(7)}`
  if (v.startsWith('matching /')) return `${x.matching} ${v.slice(9)}`
  const parts = v.split(' and ')
  if (!parts.every((p) => /^(?:[≥≤<>]|(?:min |max )?length) \S+$/.test(p))) return v
  return parts.map((p) => p
    .replace(/^min length/, () => x.minLength).replace(/^max length/, () => x.maxLength).replace(/^length/, () => x.length))
    .join(` ${x.and} `)
}

/** Wording of the facet a reason is about (`detail` in ids-engine-facets.ts). */
function localizeWhat(what: string, x: IdsReportTexts): string {
  const m = /^(entity|attribute|property|classification|material|partOf)(?: ([\s\S]*))?$/.exec(what)
  if (!m) return what
  const kind = m[1] as keyof IdsReportTexts['kinds']
  if (m[2] === undefined) return x.kinds[kind]
  const words = (s: string): string => s
    .replace(/^one of \[/, () => `${x.oneOf} [`).replace(/^matching \//, () => `${x.matching} /`)
  let rest = m[2]
  if (kind === 'partOf') rest = rest === 'any relation' ? x.anyRelation : rest
  else if (kind === 'property') {
    rest = words(rest).replace(/\.(one of \[|matching \/)/, (_, w: string) => `.${words(w)}`)
  } else if (kind === 'classification') {
    // System and value, each quoted or worded.
    rest = words(rest).replace(/([\]"/] )(one of \[|matching \/)/, (_, sep: string, w: string) => `${sep}${words(w)}`)
  } else rest = localizeValue(rest, x)
  return `${x.kinds[kind]} ${rest}`
}

function reasonText(r: IdsReason, x: IdsReportTexts): string {
  const p = (key: string): string => String(r.params?.[key] ?? '')
  const what = localizeWhat(p('what'), x)
  switch (r.code) {
    case 'missingRequired':          return x.missing(what)
    case 'wrongValue':               return x.wrongValue(what, localizeValue(p('expected'), x))
    case 'prohibitedPresent':        return x.prohibited(what)
    case 'specRequiredButAbsent':    return x.requiredAbsent
    case 'specProhibitedButPresent': return x.prohibitedPresent
    case 'wrongDataType':            return x.wrongType(what, p('expected'), p('actual'))
    case 'unsupportedPattern':       return x.badPattern(p('pattern'))
    default:                         return (r as IdsReason).code
  }
}

/** Failure reasons as sentences. English is the SDK's frozen wording, word for word. */
export function reportReasons(reasons: IdsReason[], lang: IdsReportLang): string[] {
  return lang === 'en' ? renderReasons(reasons) : reasons.map((r) => reasonText(r, IDS_REPORT_TEXTS[lang]))
}

/** Structured JSON report (machine-readable; reasons carry both codes and EN text). Always English. */
export function toIdsJson(result: IdsResult, meta: IdsReportMeta = {}): string {
  const report = {
    generatedAt: meta.generatedAt ?? new Date().toISOString(),
    idsFile: meta.idsFile ?? null,
    modelFile: meta.modelFile ?? null,
    modelSchema: result.modelSchema ?? null,
    score: result.score,
    // > 0 ⇒ the score covers only the part of the model that could be read.
    unreadableEntities: result.unreadableEntities ?? 0,
    totalSpecs: result.totalSpecs,
    passedSpecs: result.passedSpecs,
    failedSpecs: result.failedSpecs,
    naSpecs: result.naSpecs,
    specs: result.specs.map((s) => ({
      name: s.name,
      description: s.description ?? null,
      status: s.status,
      skippedReason: s.skippedReason ?? null,
      applicableCount: s.applicableCount,
      passedCount: s.passedCount,
      failedCount: s.failedCount,
      ...(s.leftOut ? { leftOutCount: s.leftOut } : {}),
      unsupportedFacets: s.unsupported,
      // Fewer than failedCount only beyond the limit of a check (ids-failures.ts).
      listedCount: listedCount(s),
      failures: Array.from(listedFailures(s), (f) => ({
        expressId: f.expressId,
        globalId: f.globalId ?? null,
        ifcClass: f.ifcClass,
        name: f.name,
        storey: f.storey ?? null,
        reasons: f.reasons.map((r) => ({ code: r.code, params: r.params ?? {}, text: renderReasons([r])[0] ?? r.code })),
      })),
    })),
  }
  return JSON.stringify(report, null, 2)
}

/**
 * Always quoted. Text a spreadsheet would run as a formula (=, +, -, @, their
 * full-width forms, also after leading blanks) gets an apostrophe in front. A
 * plain signed number stays as it is: "-1" and "-2.80" are common storey names.
 */
const SIGNED_NUMBER = /^ *[+-]\d+(?:[.,]\d+)* *$/
function csvCell(s: string | number): string {
  const text = typeof s === 'string' && /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(s) && !SIGNED_NUMBER.test(s) ? `'${s}` : String(s)
  return `"${text.replace(/"/g, '""')}"`
}

/**
 * Flat CSV: one row per failing element, plus a single summary row for specs
 * with no failures (pass / na / skipped) so the file is a complete picture.
 * Prefixed with a UTF-8 BOM so Excel reads non-ASCII names correctly.
 */
export function toIdsCsv(result: IdsResult, options: IdsReportOptions = {}): string {
  const lang = idsReportLang(options.locale)
  const x = IDS_REPORT_TEXTS[lang]
  // Excel splits on the list separator of its language: ";" where "," is the decimal mark.
  const sep = x.csvSeparator
  const rows: string[] = [x.csvHeader.join(sep)]
  const push = (...cells: Array<string | number>): void => { rows.push(cells.map(csvCell).join(sep)) }
  // Model-level note first, same shape as the truncation notes below: a CSV used
  // as delivery evidence must not read as a complete picture when it isn't.
  const unreadable = result.unreadableEntities ?? 0
  if (unreadable > 0) push(x.csvModel, '', '', '', '', '', '', x.csvUnreadable(unreadable), '')
  for (const s of result.specs) {
    const status = x.csvStatus[s.status]
    const skipped = s.skippedReason === 'unread' ? x.notRead : s.skippedReason ? x.csvOtherSchema : s.leftOut ? x.leftOut(String(s.leftOut)) : ''
    if (s.failures.length === 0) {
      push(s.name, status, skipped, '', '', '', '', '', '')
      continue
    }
    for (const f of listedFailures(s)) {
      push(s.name, status, skipped, f.expressId, f.globalId ?? '', f.ifcClass, f.name, reportReasons(f.reasons, lang).join(' | '), f.storey ?? '')
    }
    // Beyond the limit of a check: say how many are missing.
    const listed = listedCount(s)
    if (s.failedCount > listed) {
      push(s.name, status, skipped, '', '', '', '', x.csvMore(s.failedCount - listed, listed), '')
    }
  }
  return '\uFEFF' + rows.join('\r\n')
}

// ── HTML report (standalone, self-contained) ──────────────────────────────────

const CSS = `
:root { color-scheme: light; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
* { box-sizing: border-box; }
body { font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-variant-numeric: tabular-nums; color: #1a1a1a; background: #fff; margin: 0 auto; padding: 32px; max-width: 900px; overflow-wrap: anywhere; }
header { border-bottom: 2px solid #e3e3e3; padding-bottom: 20px; }
h1 { font-size: 22px; line-height: 1.3; margin: 0; }
.idstitle { margin: 2px 0 0; color: #666; }
.verdict { display: inline-block; margin: 14px 0 0; padding: 8px 16px; border-radius: 8px; font-weight: 700; font-size: 17px; }
.reject { background: #fdecec; color: #b3261e; }
.atrisk { background: #fff4e5; color: #855600; }
.ready { background: #e7f5ea; color: #1a7431; }
.counts { display: flex; flex-wrap: wrap; gap: 8px 32px; margin: 16px 0 0; }
.counts div { display: flex; flex-direction: column-reverse; }
dl { margin: 0; } dd { margin: 0; } dt { color: #666; font-size: 12.5px; }
.counts dd { font-size: 24px; font-weight: 700; line-height: 1.25; }
.counts .bad dd { color: #b3261e; } .counts .good dd { color: #1a7431; }
.meta { display: grid; grid-template-columns: max-content 1fr; gap: 3px 16px; margin-top: 16px; }
.meta dd { font-weight: 600; }
.help { color: #666; font-size: 12.5px; font-weight: 400; }
.warn { margin: 16px 0 0; padding: 8px 12px; background: #fff4e5; border-left: 3px solid #e0a020; border-radius: 4px; color: #6b4a00; }
h2 { font-size: 17px; margin: 28px 0 10px; }
.index { margin: 0 0 16px; padding: 0 0 0 20px; } .index li { margin: 3px 0; } .index a { color: inherit; }
.spec { border: 1px solid #e6e6e6; border-radius: 8px; padding: 12px 16px; margin: 0 0 12px; }
.spec.fail { border-color: #f0cfcc; }
h3 { font-size: 15px; line-height: 1.4; margin: 0; }
.frac { margin: 2px 0 0; color: #666; font-size: 13px; } .fail .frac { color: #b3261e; font-weight: 600; }
.desc { margin: 6px 0 0; color: #555; font-size: 13px; white-space: pre-line; }
.frac::first-letter, .why::first-letter { text-transform: uppercase; }
.note { margin: 8px 0 0; color: #666; font-size: 12.5px; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 10px; font-size: 13px; }
th, td { text-align: left; vertical-align: top; padding: 6px 12px 6px 0; border-top: 1px solid #ececec; }
th { color: #666; font-size: 12px; font-weight: 600; border-top: 0; }
td:last-child, th:last-child { padding-right: 0; }
.el b { font-weight: 600; } .el small { display: block; color: #666; font-size: 12px; }
.id { font: 12px/1.6 ui-monospace, Consolas, monospace; }
.w-el { width: 27%; } .w-id { width: 25%; } .w-st { width: 15%; }
footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #e3e3e3; font-size: 12px; color: #666; }
@media screen { .rest { content-visibility: auto; contain-intrinsic-size: auto 7000px; } .rest table { margin-top: 0; } .paper { display: none; } }
@media screen and (max-width: 620px) {
  body { padding: 20px 16px; }
  .counts { gap: 8px 24px; }
  .meta { grid-template-columns: 1fr; gap: 0; } .meta dd { margin-bottom: 8px; }
  .spec { padding: 12px; }
  table, tbody, tr, td { display: block; } colgroup, thead { display: none; }
  tr { border-top: 1px solid #ececec; padding: 8px 0; }
  td { border: 0; padding: 0; }
  td[data-l]::before { content: attr(data-l) ": "; color: #666; font: 12.5px/1.5 -apple-system, "Segoe UI", Roboto, sans-serif; }
}
@page { size: A4; margin: 14mm; }
@media print {
  body { padding: 0; max-width: none; font-size: 12px; }
  h2, h3, .frac, .desc { break-after: avoid; } tr { break-inside: avoid; }
  thead { display: table-header-group; } .rest, .screen { display: none; }
  table { font-size: 11px; } .id { font-size: 10px; }
}
`

/** Date in the reader's locale with its time zone; text that is no date is shown as it came. */
function formatChecked(iso: string, intl: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(intl, {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  }).format(d)
}

/** Rows of each requirement that go to paper. The rest stays on screen. */
export const PRINT_ROWS = 25
/** Rows per block on screen: the browser lays out only the blocks in view. */
const BLOCK_ROWS = 100

function failureTable(s: IdsSpecResult, x: IdsReportTexts, lang: IdsReportLang): string {
  // Not in the model: there is no element to list, only the sentence.
  let notes = '', hasId = false, hasStorey = false
  const rows: IdsFailure[] = []
  for (const f of listedFailures(s)) {
    if (f.expressId < 0) { notes += `<p class="desc why">${esc(reportReasons(f.reasons, lang).join(' · '))}</p>`; continue }
    hasId ||= !!f.globalId
    hasStorey ||= !!f.storey
    rows.push(f)
  }
  if (rows.length === 0) return notes
  const storey = esc(x.storey)
  const cols = `<colgroup><col class="w-el">${hasId ? '<col class="w-id">' : ''}${hasStorey ? '<col class="w-st">' : ''}<col></colgroup>`
  const row = (f: IdsFailure): string => `<tr><td class="el"><b>${esc(f.name || '—')}</b><small>${esc(f.ifcClass)} #${f.expressId}</small></td>`
    + (hasId ? `<td class="id" data-l="GlobalId">${esc(f.globalId || '—')}</td>` : '')
    + (hasStorey ? `<td data-l="${storey}">${esc(f.storey || '—')}</td>` : '')
    + `<td class="why">${esc(reportReasons(f.reasons, lang).join(' · '))}</td></tr>`
  const out = [notes, `<table>${cols}<thead><tr><th>${esc(x.element)}</th>${hasId ? '<th>GlobalId</th>' : ''}`
    + `${hasStorey ? `<th>${storey}</th>` : ''}<th>${esc(x.problem)}</th></tr></thead><tbody>${rows.slice(0, PRINT_ROWS).map(row).join('')}</tbody></table>`]
  for (let i = PRINT_ROWS; i < rows.length; i += BLOCK_ROWS) {
    out.push(`<div class="rest"><table>${cols}<tbody>${rows.slice(i, i + BLOCK_ROWS).map(row).join('')}</tbody></table></div>`)
  }
  return out.join('')
}

/**
 * A printable single-file HTML report for whoever receives the model: verdict,
 * file, IDS, date and counts first, then what fails, then the rest. Light only,
 * like the other reports. No scripts or external assets; all dynamic text escaped.
 */
export function toIdsHtml(result: IdsResult, meta: IdsReportMeta & IdsReportOptions = {}): string {
  const lang = idsReportLang(meta.locale)
  const x = IDS_REPORT_TEXTS[lang]
  const nf = new Intl.NumberFormat(x.intl)
  const n = (v: number): string => nf.format(v)
  const generatedAt = meta.generatedAt ?? new Date().toISOString()
  const unreadable = result.unreadableEntities ?? 0

  const section = (s: IdsSpecResult, i: number): string => {
    const frac = s.status === 'na'
      ? (s.skippedReason === 'unread' ? x.notRead : s.skippedReason ? x.otherSchema : x.noApplicable)
      : s.status === 'pass' ? x.checkedElements(n(s.applicableCount))
        : s.applicableCount > 0 ? x.failsOf(n(s.failedCount), n(s.applicableCount)) : ''
    const listed = listedCount(s)
    const hidden = s.failedCount - listed
    const unprinted = s.failedCount - PRINT_ROWS
    return `<section class="spec ${s.status}" id="r${i + 1}"><h3>${esc(s.name)}</h3>`
      + (frac ? `<p class="frac">${esc(frac)}</p>` : '')
      + (s.description ? `<p class="desc">${esc(s.description)}</p>` : '')
      + (s.leftOut ? `<p class="note">${esc(x.leftOut(n(s.leftOut)))}</p>` : '')
      + (s.unsupported.length ? `<p class="note">${esc(`${x.facetsSkipped}: ${s.unsupported.join(', ')}`)}</p>` : '')
      + (s.failures.length ? failureTable(s, x, lang) : '')
      + (hidden > 0 ? `<p class="note screen">${esc(x.more(n(hidden)))}</p>` : '')
      + (unprinted > 0 ? `<p class="note paper">${esc(`${x.more(n(unprinted))} ${x.csvLists(n(listed))}`)}</p>` : '')
      + '</section>'
  }
  const indexed = result.specs.map((s, i) => ({ s, i }))
  const group = (status: IdsSpecResult['status'], title: string): string => {
    const items = indexed.filter(({ s }) => s.status === status)
    if (items.length === 0) return ''
    const index = status === 'fail' && items.length > 1
      ? `<ol class="index">${items.map(({ s, i }) => `<li><a href="#r${i + 1}">${esc(s.name)}</a>${s.applicableCount > 0 ? ` <span class="help">${esc(x.failsOf(n(s.failedCount), n(s.applicableCount)))}</span>` : ''}</li>`).join('')}</ol>`
      : ''
    return `<h2>${esc(title)} (${n(items.length)})</h2>${index}${items.map(({ s, i }) => section(s, i)).join('')}`
  }

  // A clean sheet over part of the model, or over nothing, is not a green one.
  const [tone, verdict] = result.failedSpecs > 0 ? ['reject', x.notMet(n(result.failedSpecs), n(result.totalSpecs))]
    : result.passedSpecs === 0 ? ['atrisk', x.nothingApplied]
      : [unreadable > 0 ? 'atrisk' : 'ready', result.naSpecs > 0 ? x.metSome(n(result.passedSpecs), n(result.totalSpecs)) : x.allMet(n(result.totalSpecs))]
  const count = (cls: string, label: string, value: string): string => `<div class="${cls}"><dt>${esc(label)}</dt><dd>${value}</dd></div>`
  const row = (label: string, value: string | null | undefined, extra = ''): string =>
    value ? `<dt>${esc(label)}</dt><dd>${esc(value)}${extra}</dd>` : ''

  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc([x.title, meta.modelFile || meta.idsFile].filter(Boolean).join(' — '))}</title>
<style>${CSS}</style></head>
<body>
<header>
<h1>${esc(x.title)}</h1>
${result.title ? `<p class="idstitle">${esc(result.title)}</p>` : ''}
<p class="verdict ${tone}">${esc(verdict)}</p>
<dl class="counts">${count(result.failedSpecs > 0 ? 'bad' : '', x.failed, n(result.failedSpecs))}${count(result.passedSpecs > 0 ? 'good' : '', x.met, n(result.passedSpecs))}${result.naSpecs > 0 ? count('', x.notApplicable, n(result.naSpecs)) : ''}</dl>
<dl class="meta">${row(x.model, meta.modelFile)}${row(x.ids, meta.idsFile)}${row(x.checked, formatChecked(generatedAt, x.intl))}${row(x.schema, result.modelSchema)}${row(x.score, `${n(result.score)} / 100`, ` <span class="help">(${esc(x.scoreHelp)})</span>`)}</dl>
${unreadable > 0 ? `<p class="warn">${esc(x.unreadable(n(unreadable), unreadable === 1))}</p>` : ''}
${result.specs.some((s) => s.failedCount > PRINT_ROWS) ? `<p class="note">${esc(x.printNote(n(PRINT_ROWS)))}</p>` : ''}
</header>
<main>${group('fail', x.failed)}${group('pass', x.met)}${group('na', x.notApplicable)}</main>
<footer>${esc(x.footer)}</footer>
</body></html>`
}

// ── BCF topics (one per failing element + spec-level synthetic failures) ───────

/**
 * IDS failures → BCF topics for coordination tools (BIMcollab ZOOM, Solibri).
 * Descriptions follow `locale`; a title is only the spec and element names, and
 * the fields other tools match on (status, type, priority, label, author) stay
 * in English. The shared snapshot (current 3D view) is attached to every topic, mirroring the validator's BCF
 * export. Pass the result through `exportBcfZip` (bcf.ts) to build the .bcfzip.
 */
export function idsResultToBcfTopics(result: IdsResult, snapshotDataUrl?: string, options: IdsReportOptions = {}): BcfTopic[] {
  const lang = idsReportLang(options.locale)
  const x = IDS_REPORT_TEXTS[lang]
  const now = new Date().toISOString()
  const author = 'IFC Viewer Online — IDS'
  const topics: BcfTopic[] = []
  for (const spec of result.specs) {
    if (spec.status !== 'fail') continue
    for (const f of spec.failures) {
      const vpGuid = crypto.randomUUID()
      topics.push({
        guid: crypto.randomUUID(),
        title: f.expressId >= 0 ? `[IDS: ${spec.name}] ${f.name || `#${f.expressId}`}` : `[IDS: ${spec.name}]`,
        description: `${reportReasons(f.reasons, lang).join(' · ')}${f.expressId >= 0 ? ` (${f.ifcClass} #${f.expressId}${f.globalId ? `, GUID ${f.globalId}` : ''})` : ''}`,
        status: 'Open',
        topicType: 'Error',
        priority: 'High',
        creationDate: now,
        creationAuthor: author,
        labels: ['IDS'],
        viewpoints: snapshotDataUrl ? [{ guid: vpGuid, snapshotBase64: snapshotDataUrl }] : [],
        comments: [],
        source: 'generated',
      })
    }
    // One topic per element is for people to work through, so it stays at the
    // first 200 of each spec; one last topic says how many more there are.
    const missing = spec.failedCount - spec.failures.length
    if (missing > 0) {
      topics.push({
        guid: crypto.randomUUID(), title: `[IDS: ${spec.name}] +${missing}`, description: x.more(String(missing)),
        status: 'Open', topicType: 'Error', priority: 'High', creationDate: now, creationAuthor: author,
        labels: ['IDS'], viewpoints: [], comments: [], source: 'generated',
      })
    }
  }
  return topics
}
