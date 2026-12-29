// One delivery as a page to print or save as PDF and send: what was checked,
// against what, the result, what failed and where, and the file's fingerprint
// so whoever receives it can tell it is about their exact file.

import { ABSENT, checkKey, failing, groupOf, isRequirement, ownName, previous, ruleChanges, ruleName, verdict, withRulesOfNow, type Delivery, type PastCheck, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import type { GateEvent } from '../../../../lib/workspace/projects/gate'
import { PAGE, esc, header, type Brand } from '../pro/pro-reports'
import { form } from '../round/strings'
import { checkName, rulesName } from './ProjectForm'
import { signed } from './Comparison'
import type { Jt } from './strings'

/** What a check of a version answers, to begin with. With rules of its own a project is told about them, and never about the general score, that measures other things.
 *  `title` null: the score is the answer. `other`: it was checked with other rules than the ones of now, and so nothing is said of these. */
export function answerOf(p: Project, d: Delivery | PastCheck, j: Jt, lang: string): { title: string | null; bad: boolean; other: boolean; /** Its rules found nothing to look at: neither good nor bad. */ blind?: true; lines: string[] } {
  const n = (x: number): string => x.toLocaleString(lang), ids = d.ids, now = withRulesOfNow(p, d), used = rulesName(p, d, j)
  const said = !ids ? '' : ids.failed ? form(j('{{n}} of {{total}} rules is not met/{{n}} of {{total}} rules are not met', { n: n(ids.failed), total: n(ids.total) }), ids.failed, lang) : form(j('{{n}} rule is met/{{n}} rules are met', { n: n(ids.passed) }), ids.passed, lang)
  const blind = ids ? ids.total - ids.passed - ids.failed : 0, unseen = blind > 0 ? [form(j('{{n}} rule found nothing to look at in this model: it is not known if it is met./{{n}} rules found nothing to look at in this model: it is not known if they are met.', { n: n(blind) }), blind, lang)] : []
  const checked = used ? j('Checked with “{{rules}}”', { rules: used }) : j('Checked with other rules')
  if (now && ids && ids.total > 0 && !ids.passed && !ids.failed) return { title: unseen[0], bad: false, other: false, blind: true, lines: [checked] }
  if (now) return { title: said || null, bad: !!ids?.failed, other: false, lines: [checked, ...unseen] }
  return { title: j('Not checked yet with “{{rules}}”', { rules: checkName(p.check, j) }), bad: true, other: true, lines: [said ? `${checked}: ${said}` : checked, ...unseen] }
}

/** What an earlier check of it said (../round/again, checkBack), in one line. */
export function saidBefore(p: Project, past: PastCheck, j: Jt, lang: string): string {
  const a = answerOf(p, past, j, lang)
  return j('Before: {{result}}.', { result: past.ids ? (a.other ? a.lines[0] : `${a.lines[0]}: ${a.title}`) : `${a.lines[0]} · Health Score ${past.score}` })
}

/** Elements listed per rule: a report is read, the full list is in the project. */
const PER_RULE = 25

export function deliveryReportHtml({ project: p, d, issues, brand, j, lang, published, say = (m) => m, title = (r) => ruleName(r, lang), round = false }: { /** The name of a rule, as it is on the screen. */ title?: (rule: string) => string; /** With rounds on. */ round?: boolean; published?: GateEvent; /** A finding's words in the reader's language. */ say?: (message: string) => string; project: Project; d: Delivery; issues: StoredIssue[] | null; brand: Brand; j: Jt; lang: string }): string {
  const n = (x: number): string => x.toLocaleString(lang)
  const v = verdict(p, d), prev = previous(p, d.id)
  const sub = [p.name, p.client, `${d.label} · ${new Date(d.at).toLocaleDateString(lang, { dateStyle: 'long' })}`].filter(Boolean).join(' · ')
  // The project may have changed its requirements since: name them only when this delivery used them.
  const same = checkKey(p.check) === d.checkKey
  const fails = failing(d), rules = fails.filter(([r]) => !isRequirement(r))
  const row = (cells: string[]): string => `<tr>${cells.join('')}</tr>`
  const td = (s: string): string => `<td>${esc(s)}</td>`, num = (s: string): string => `<td class="n">${esc(s)}</td>`
  const th = (s: string): string => `<th>${esc(s)}</th>`, thn = (s: string): string => `<th class="n">${esc(s)}</th>`

  const a = round ? answerOf(p, d, j, lang) : null, general = (x: string): string => `<p class="muted">${esc(x)}</p>`
  const pub = published ? `<p>${esc(j('Published by {{who}} on {{date}}.', { who: published.by, date: new Date(published.at).toLocaleDateString(lang, { dateStyle: 'long' }) }))}</p>` : ''
  const low = p.minScore !== null ? `<p${a && !a.other && d.score < p.minScore ? ' class="bad"' : ''}>${esc(j('Lowest score accepted'))}: ${p.minScore}</p>` : ''
  const counts = `${esc(j('Errors'))} ${n(d.errors)} · ${esc(j('Warnings'))} ${n(d.warnings)}`
  const result = a?.title ? `<div class="box"><p class="${a.other || a.blind ? 'say' : a.bad ? 'say bad' : 'say ok'}"><strong>${esc(a.title)}</strong></p>${a.lines.map((x) => `<p>${esc(x)}</p>`).join('')}${pub}${general(j('Health Score {{n}} of 100: it measures general faults of the file, such as empty names, lost pieces or repeated ones. It does not say if the rules of the project are met.', { n: d.score }))}${low}</div>`
    : `<div class="box"><div class="big">${d.score}</div><div class="muted">Health Score · ${counts}</div>${a ? general(j('It measures general faults of the file, such as empty names, lost pieces or repeated ones, from 0 to 100.')) : ''}` +
    (v === 'unset' ? '' : `<p class="${v === 'meets' ? 'ok' : 'bad'}"><strong>${esc(j(v === 'meets' ? 'Meets the requirements' : 'Does not meet the requirements'))}</strong></p>`) +
    `<p>${same ? `${esc(j('Requirements'))}: ${esc(checkName(p.check, j))}` : ''}${p.minScore !== null ? `${same ? ' · ' : ''}${esc(j('Lowest score accepted'))}: ${p.minScore}` : ''}</p>${pub}</div>`

  // One thing that fails, and the first elements where it does.
  const block = ([rule, c]: [string, number]): string => {
    const all = (issues ?? []).filter((i) => i.r === rule), shown = all.filter((i) => i.g).slice(0, PER_RULE)
    // What is wrong: once when it is the same for all, on each line when it is not. About the whole file: no line to put it on.
    const once = all.length > 0 && all.every((i) => i.m === all[0].m)
    const said = [...new Set((once ? all.slice(0, 1) : all.filter((i) => !i.g).slice(0, PER_RULE)).map((i) => (round && i.m === ABSENT ? j('At least one is required, and the model has none.') : say(i.m))).filter(Boolean))]
    return `<h3>${esc(title(rule))} <span class="muted">${n(c)}</span></h3>` + said.map((m) => `<p class="muted">${esc(m)}</p>`).join('') + (shown.length ? `<table><tbody>${shown.map((i) => row([td(groupOf(i) ? j('Elements ({{n}})', { n: n(groupOf(i)) }) : ownName(i) || '—'), td(i.c), once ? '' : td(say(i.m)), `<td class="mono">${esc(i.g!)}</td>`])).join('')}</tbody></table>${c > shown.length ? `<p class="muted">${esc(j('and {{n}} more', { n: n(c - shown.length) }))}</p>` : ''}` : '')
  }
  const ids = d.ids?.failing.length ? `<h2>${esc(round ? j('What does not meet the rules') : j('Rules not met: {{count}}', { count: d.ids.failed }))}</h2>${fails.filter(([r]) => isRequirement(r)).map(block).join('')}` : ''
  const changes = prev && prev.checkKey === d.checkKey ? ruleChanges(prev, d) : []
  const changed = changes.length && prev ? `<h2>${esc(j('What changed: {{from}} → {{to}}', { from: prev.label, to: d.label }))}</h2><table><thead>${row([th(j('Rule')), thn(prev.label), thn(d.label), thn(j('Difference'))])}</thead><tbody>${changes.map((c) => row([td(title(c.rule)), num(n(c.before)), num(n(c.after)), num(signed(c.after - c.before))])).join('')}</tbody></table>` : ''
  const found = `<h2>${esc(a?.title && d.ids ? j('What the rules of the project do not ask for') : j('Issues by rule'))}</h2>${a?.title && d.ids ? general(counts) : ''}${rules.length === 0 ? `<p>${esc(j('No issues found.'))}</p>` : rules.map(block).join('')}`
  const note = d.note ? `<h2>${esc(j('Note'))}</h2><p>${esc(d.note)}</p>` : ''
  const file = `<h2>IFC</h2><p>${esc(d.fileName)}</p><p class="muted mono">SHA-256 ${esc(d.sha256)}</p>`
  return PAGE(`${p.name} ${d.label}`, `<style>h2{font-size:15px;margin:22px 0 6px}h3{font-size:13px;margin:14px 0 4px;break-after:avoid}.say{font-size:20px;margin:0 0 6px}.mono{font-family:ui-monospace,monospace;font-size:11px;word-break:break-all}tr{break-inside:avoid}</style>${header(brand, round ? j('Report of the check') : j('Delivery report'), sub)}${result}${round ? general(j('This sheet is only of the check of the file. The clashes and the issues are in the report of the project.')) : ''}${note}${ids}${changed}${found}${file}`, brand)
    .replace('<html>', `<html lang="${esc(lang)}">`)
}
