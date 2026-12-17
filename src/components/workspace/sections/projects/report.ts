// One delivery as a page to print or save as PDF and send: what was checked,
// against what, the result, what failed and where, and the file's fingerprint
// so whoever receives it can tell it is about their exact file.

import { getRuleLabel } from '../../../../types'
import { checkKey, failing, groupOf, isRequirement, ownName, previous, ruleChanges, ruleName, verdict, type Delivery, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import type { GateEvent } from '../../../../lib/workspace/projects/gate'
import { PAGE, esc, header, type Brand } from '../pro/pro-reports'
import { checkName } from './ProjectForm'
import { signed } from './Comparison'
import type { Jt } from './strings'

/** Elements listed per rule: a report is read, the full list is in the project. */
const PER_RULE = 25

export function deliveryReportHtml({ project: p, d, issues, brand, j, lang, published, say = (m) => m }: { published?: GateEvent; /** A finding's words in the reader's language. */ say?: (message: string) => string; project: Project; d: Delivery; issues: StoredIssue[] | null; brand: Brand; j: Jt; lang: string }): string {
  const n = (x: number): string => x.toLocaleString(lang)
  const v = verdict(p, d), prev = previous(p, d.id)
  const sub = [p.name, p.client, `${d.label} · ${new Date(d.at).toLocaleDateString(lang, { dateStyle: 'long' })}`].filter(Boolean).join(' · ')
  // The project may have changed its requirements since: name them only when this delivery used them.
  const same = checkKey(p.check) === d.checkKey
  const fails = failing(d), rules = fails.filter(([r]) => !isRequirement(r))
  const row = (cells: string[]): string => `<tr>${cells.join('')}</tr>`
  const td = (s: string): string => `<td>${esc(s)}</td>`, num = (s: string): string => `<td class="n">${esc(s)}</td>`
  const th = (s: string): string => `<th>${esc(s)}</th>`, thn = (s: string): string => `<th class="n">${esc(s)}</th>`

  const result = `<div class="box"><div class="big">${d.score}</div><div class="muted">Health Score · ${esc(j('Errors'))} ${n(d.errors)} · ${esc(j('Warnings'))} ${n(d.warnings)}</div>` +
    (v === 'unset' ? '' : `<p class="${v === 'meets' ? 'ok' : 'bad'}"><strong>${esc(j(v === 'meets' ? 'Meets the requirements' : 'Does not meet the requirements'))}</strong></p>`) +
    `<p>${same ? `${esc(j('Requirements'))}: ${esc(checkName(p.check, j))}` : ''}${p.minScore !== null ? `${same ? ' · ' : ''}${esc(j('Lowest score accepted'))}: ${p.minScore}` : ''}</p>${published ? `<p>${esc(j('Published by {{who}} on {{date}}.', { who: published.by, date: new Date(published.at).toLocaleDateString(lang, { dateStyle: 'long' }) }))}</p>` : ''}</div>`

  // One thing that fails, and the first elements where it does.
  const block = ([rule, c]: [string, number]): string => {
    const all = (issues ?? []).filter((i) => i.r === rule), shown = all.filter((i) => i.g).slice(0, PER_RULE)
    // What is wrong: once when it is the same for all, on each line when it is not. About the whole file: no line to put it on.
    const once = all.length > 0 && all.every((i) => i.m === all[0].m)
    const said = [...new Set((once ? all.slice(0, 1) : all.filter((i) => !i.g).slice(0, PER_RULE)).map((i) => say(i.m)).filter(Boolean))]
    return `<h3>${esc(ruleName(rule, lang))} <span class="muted">${n(c)}</span></h3>` + said.map((m) => `<p class="muted">${esc(m)}</p>`).join('') + (shown.length ? `<table><tbody>${shown.map((i) => row([td(groupOf(i) ? j('Elements ({{n}})', { n: n(groupOf(i)) }) : ownName(i) || '—'), td(i.c), once ? '' : td(say(i.m)), `<td class="mono">${esc(i.g!)}</td>`])).join('')}</tbody></table>${c > shown.length ? `<p class="muted">${esc(j('and {{n}} more', { n: n(c - shown.length) }))}</p>` : ''}` : '')
  }
  const ids = d.ids?.failing.length ? `<h2>${esc(j('IDS specifications not met: {{count}}', { count: d.ids.failed }))}</h2>${fails.filter(([r]) => isRequirement(r)).map(block).join('')}` : ''
  const changes = prev && prev.checkKey === d.checkKey ? ruleChanges(prev, d) : []
  const changed = changes.length && prev ? `<h2>${esc(j('What changed: {{from}} → {{to}}', { from: prev.label, to: d.label }))}</h2><table><thead>${row([th(j('Rule')), thn(prev.label), thn(d.label), thn(j('Difference'))])}</thead><tbody>${changes.map((c) => row([td(getRuleLabel(c.rule, lang)), num(n(c.before)), num(n(c.after)), num(signed(c.after - c.before))])).join('')}</tbody></table>` : ''
  const found = `<h2>${esc(j('Issues by rule'))}</h2>${rules.length === 0 ? `<p>${esc(j('No issues found.'))}</p>` : rules.map(block).join('')}`
  const note = d.note ? `<h2>${esc(j('Note'))}</h2><p>${esc(d.note)}</p>` : ''
  const file = `<h2>IFC</h2><p>${esc(d.fileName)}</p><p class="muted mono">SHA-256 ${esc(d.sha256)}</p>`
  return PAGE(`${p.name} ${d.label}`, `<style>h2{font-size:15px;margin:22px 0 6px}h3{font-size:13px;margin:14px 0 4px;break-after:avoid}.mono{font-family:ui-monospace,monospace;font-size:11px;word-break:break-all}tr{break-inside:avoid}</style>${header(brand, j('Delivery report'), sub)}${result}${note}${ids}${changed}${found}${file}`)
    .replace('<html>', `<html lang="${esc(lang)}">`)
}
