// ─── Minutes of a meeting: text, HTML and CSV ────────────────────────────────
// Copied as HTML + plain text at once, so one button pastes a formatted table
// into Outlook, Word or Teams and clean text anywhere else.

import { groupMinutes, type MeetingItem } from './meeting'

export interface MinutesStrings {
  minutes: string
  models: string
  decisions: string
  actions: string
  carried: string
  action: string
  owner: string
  due: string
  view: string
  status: string
  open: string
  done: string
  type: string
  decision: string
  nothing: string
}

export interface MinutesInput {
  title: string
  /** Already formatted for the reader's locale. */
  date: string
  models: string[]
  items: readonly MeetingItem[]
  startedAt: string | null
  strings: MinutesStrings
}

const oneLine = (s: string): string => s.replace(/\s*\n\s*/g, ' ').trim()

export function minutesText({ title, date, models, items, startedAt, strings: s }: MinutesInput): string {
  const g = groupMinutes(items, startedAt)
  const line = (i: MeetingItem): string => {
    const meta = [i.owner, i.due, i.stepTitle && `${s.view}: ${oneLine(i.stepTitle)}`].filter(Boolean).join(' · ')
    const box = i.kind === 'action' ? (i.done ? '[x] ' : '[ ] ') : ''
    return `- ${box}${oneLine(i.text)}${meta ? ` (${meta})` : ''}`
  }
  const section = (name: string, list: MeetingItem[]): string => (list.length ? `\n${name}\n${list.map(line).join('\n')}\n` : '')
  return [
    `${title || s.minutes} — ${date}`,
    models.length ? `${s.models}: ${models.join(', ')}` : '',
    section(s.decisions, g.decisions) + section(s.actions, g.actions) + section(s.carried, g.carried) || `\n${s.nothing}\n`,
  ].filter(Boolean).join('\n').trimEnd() + '\n'
}

const esc = (v: string): string => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function minutesHtml({ title, date, models, items, startedAt, strings: s }: MinutesInput): string {
  const g = groupMinutes(items, startedAt)
  const cell = 'style="border:1px solid;padding:4px 8px;text-align:left;vertical-align:top"'
  const table = (list: MeetingItem[]): string =>
    `<table style="border-collapse:collapse"><tr>${[s.action, s.owner, s.due, s.view, s.status].map((h) => `<th ${cell}>${esc(h)}</th>`).join('')}</tr>${
      list.map((i) => `<tr>${[i.text, i.owner ?? '', i.due ?? '', i.stepTitle ?? '', i.done ? s.done : s.open]
        .map((v) => `<td ${cell}>${esc(v).replace(/\n/g, '<br>')}</td>`).join('')}</tr>`).join('')}</table>`
  const decisions = g.decisions.length
    ? `<h3>${esc(s.decisions)}</h3><ul>${g.decisions.map((i) => `<li>${esc(i.text).replace(/\n/g, '<br>')}${i.stepTitle ? ` (${esc(i.stepTitle)})` : ''}</li>`).join('')}</ul>` : ''
  const body = decisions
    + (g.actions.length ? `<h3>${esc(s.actions)}</h3>${table(g.actions)}` : '')
    + (g.carried.length ? `<h3>${esc(s.carried)}</h3>${table(g.carried)}` : '')
  return `<h2>${esc(title || s.minutes)}</h2><p>${esc(date)}${models.length ? `<br>${esc(s.models)}: ${esc(models.join(', '))}` : ''}</p>${body || `<p>${esc(s.nothing)}</p>`}`
}

/** Excel runs a cell that starts with one of these as a formula. A number below zero is a number: with a quote before it, it would be a text and could not be added up. */
export const csvCell = (v: string): string => {
  const safe = /^[=+\-@\t\r]/.test(v) && !/^-\d+(?:[.,]\d+)?$/.test(v) ? `'${v}` : v
  return /[";,\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Every item of the presentation, not just this meeting's: it is the register. */
export function minutesCsv({ items, strings: s }: Pick<MinutesInput, 'items' | 'strings'>): string {
  const rows = [
    [s.type, s.action, s.owner, s.due, s.status, s.view],
    ...items.map((i) => [
      i.kind === 'action' ? s.action : s.decision, i.text, i.owner ?? '', i.due ?? '',
      i.kind === 'action' ? (i.done ? s.done : s.open) : '', i.stepTitle ?? '',
    ]),
  ]
  // BOM: without it Excel reads UTF-8 accents as mojibake.
  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
