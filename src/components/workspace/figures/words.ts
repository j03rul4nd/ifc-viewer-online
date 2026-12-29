// What a graph says: the value with its unit, of what, when, and how much more or
// less than the one before. The label beside the pointer, the panel, the table
// and what a reader hears are made of these same sentences.

import { OTHERS, sizeAt } from '../../../lib/workspace/figures/answer'
import { ENOUGH, isTime, type Answer, type Dim, type Gap, type Series, type Step, type Why } from '../../../lib/workspace/figures/types'
import { shortDay } from '../dates'
import type { Fig } from './strings'

/** How each kind is called; '' when it is of none. */
export type NameOf = (dim: Dim, key: string) => string
export interface Say {
  f: Fig
  /** What is being asked: "Open issues". */
  title: string
  /** How it is counted, in one sentence. */
  how: string
  value: (v: number, of?: number) => string
  /** The same without its words, for an axis, a table or the end of a bar. */
  short: (v: number) => string
  /** On the axis, with its unit when it has one. */
  tick: (v: number) => string
  step: (i: number) => string
  /** "9 – 15 Mar": without the words that only the label needs. */
  axis: (i: number) => string
  /** '' when there is only one series. */
  series: (s: Series) => string
  gap: (g: Gap, n: number) => string
  since: (s: Series, i: number) => string
  left: (why: Why, n: number) => string
}

const TITLE: Record<string, string> = {
  'issues.open': 'Open issues', 'issues.opened': 'Issues opened', 'issues.closed': 'Issues finished', 'issues.took': 'How long an issue takes', 'issues.done': 'Issues finished, of all there were',
  'tasks.open': 'Open tasks', 'tasks.opened': 'Tasks opened', 'tasks.closed': 'Tasks finished', 'tasks.took': 'How long a task takes', 'tasks.done': 'Tasks finished, of all there were', 'tasks.late': 'Late tasks',
  'hours.booked': 'Hours booked', 'versions.came': 'Versions that came', 'versions.score': 'Health Score', 'versions.problems': 'Problems and missing information', 'versions.pieces': 'What each version changed',
  'clashes.open': 'Clashes of the version', 'pieces.volume': 'Volume of the version', 'pieces.built': 'Elements built', 'pieces.planned': 'Elements planned', 'photos.taken': 'Photos', 'papers.came': 'Documents that came',
}
const COUNT: Record<string, string> = {
  'issues.open': '{{n}} open issue/{{n}} open issues', 'issues.opened': '{{n}} issue opened/{{n}} issues opened', 'issues.closed': '{{n}} issue finished/{{n}} issues finished',
  'tasks.open': '{{n}} open task/{{n}} open tasks', 'tasks.opened': '{{n}} task opened/{{n}} tasks opened', 'tasks.closed': '{{n}} task finished/{{n}} tasks finished', 'tasks.late': '{{n}} late task/{{n}} late tasks',
  'versions.came': '{{n}} version/{{n}} versions', 'versions.problems': '{{n}} problem or missing fact/{{n}} problems and missing facts', 'versions.pieces': '{{n}} element/{{n}} elements',
  'clashes.open': '{{n}} clash/{{n}} clashes', 'pieces.built': '{{n}} element built/{{n}} elements built', 'pieces.planned': '{{n}} element planned/{{n}} elements planned', 'photos.taken': '{{n}} photo/{{n}} photos', 'papers.came': '{{n}} document/{{n}} documents',
}
const HOW: Record<string, string> = {
  'issues.open': 'Issues that were open when each stretch ended.', 'issues.opened': 'Each time an issue was opened. One that came back counts again.', 'issues.closed': 'Each time an issue was finished.', 'issues.took': 'Half of these issues were finished in that time or less.', 'issues.done': 'Of the issues opened in that time, how many are finished now.',
  'tasks.open': 'Tasks that were open when each stretch ended.', 'tasks.opened': 'Each time a task was opened. One that came back counts again.', 'tasks.closed': 'Each time a task was finished.', 'tasks.took': 'Half of these tasks were finished in that time or less.', 'tasks.done': 'Of the tasks opened in that time, how many are finished now.', 'tasks.late': 'Open tasks whose day has passed.',
  'hours.booked': 'What each person says they worked.', 'versions.came': 'Versions that arrived, without the options that do not count.', 'versions.score': 'The score that the check gave to this version, out of 100.', 'versions.problems': 'All that the check found in the version, new and from before: also the missing information and the repeated names, that its page counts apart.', 'versions.pieces': 'Elements that came, that went, and that moved or changed.',
  'clashes.open': 'What this version crossed with the other models when it was searched.', 'pieces.volume': 'What the elements of the version say they measure, class by class.', 'pieces.built': 'Elements that somebody said are built, since the first day they were.', 'pieces.planned': 'Elements that had to be up by then, as the plan of the model says.', 'photos.taken': 'Photos and videos, by the day they were taken.', 'papers.came': 'Plans and documents, by the day they were brought here.',
}
export const volumeText = (lang: string, v: number): string => `${new Intl.NumberFormat(lang, { maximumFractionDigits: Math.abs(v) < 10 ? 2 : 1 }).format(v)} m³`
export const titleOf = (f: Fig, id: string): string => (TITLE[id] === 'Health Score' ? 'Health Score' : f.t(TITLE[id] ?? id))

export function sayOf(a: Answer, f: Fig, name: NameOf): Say {
  const id = `${a.ask.of}.${a.ask.what}`, { t, many, lang } = f, by = a.ask.by, whole = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }), tenth = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 })
  const percent = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 })
  // Making one of these is what costs, and there may be five thousand names of days.
  const made = new Map<string, Intl.DateTimeFormat>(), told = new Map<number, string>()
  const said = (day: string, o: Intl.DateTimeFormatOptions): string => { const k = JSON.stringify(o); let f = made.get(k); if (!f) made.set(k, f = new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' })); return f.format(new Date(`${day}T00:00:00Z`)) }
  // "In that time or less": what is rounded goes up, so that it goes on being true.
  const up = (n: number): number => Math.ceil(n * 10 - 1e-6) / 10 + 0
  const years = isTime(by) && a.steps.length > 0 && a.steps[0].from.slice(0, 4) !== a.steps[a.steps.length - 1].from.slice(0, 4)
  // Over more than a year a day and its month say nothing without the year.
  const wide = isTime(by) && a.steps.length > 0 && Date.parse(a.steps[a.steps.length - 1].from) - Date.parse(a.steps[0].from) > 400 * 864e5
  const when = (s: Step, long: boolean): string => {
    if (wide && !long) return said(s.from, { month: 'short', year: 'numeric' })
    if (by === 'month') return said(s.from, { month: long ? 'long' : 'short', ...(long || (years && s.from.slice(5, 7) === '01') ? { year: 'numeric' } : {}) })
    const end: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', ...(long && years ? { year: 'numeric' } : {}) }
    if (!long || s.from === s.to) return said(s.from, long ? { weekday: 'short', ...end } : { day: 'numeric', month: 'short', ...(years && s.from.slice(5, 7) === '01' && Number(s.from.slice(8)) < 8 ? { year: '2-digit' } : {}) })
    return `${said(s.from, s.from.slice(0, 7) === s.to.slice(0, 7) && !/^(de|ja|zh|th|en)/.test(lang) ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} – ${said(s.to, end)}`
  }
  const step = (i: number, long: boolean): string => { const s = a.steps[i]; return by === 'all' ? '' : isTime(by) ? when(s, long) : by === 'version' ? (long ? `${s.mark!.label} · ${shortDay(s.mark!.at)}` : s.mark!.label) : name(by, s.key) }
  const signed = (d: number): string => `${d > 0 ? '+' : '−'}${a.unit === 'volume' ? volumeText(lang, Math.abs(d)) : a.unit === 'days' ? tenth.format(up(Math.abs(d))) : whole.format(Math.abs(d))}`
  const value: Say['value'] = (v, of) => {
    if (a.unit === 'hours') return t('{{n}} h', { n: whole.format(v) })
    if (a.unit === 'volume') return volumeText(lang, v)
    if (a.unit === 'days') return many(t('{{n}} day/{{n}} days'), up(v))
    if (a.unit === 'share') return of === undefined ? percent.format(v) : `${t('{{a}} of {{b}}', { a: whole.format(Math.round(v * of)), b: whole.format(of) })} · ${percent.format(v)}`
    return a.unit === 'score' ? whole.format(v) : many(t(COUNT[id]), v)
  }
  return {
    f, title: titleOf(f, id), value,
    how: t(a.how === 'there' && a.ask.of === 'issues' && by === 'version' ? 'Issues that were open when the next version came. In the last one, now.' : a.how === 'there' && a.ask.what === 'open' && !isTime(by) ? (a.ask.of === 'issues' ? 'Issues that are open now.' : 'Tasks that are open now.') : HOW[id]),
    short: (v) => (a.unit === 'share' ? percent.format(v) : a.unit === 'days' ? tenth.format(up(v)) : whole.format(v)),
    tick: (v) => (a.unit === 'volume' ? `${whole.format(v)} m³` : a.unit === 'hours' || a.unit === 'days' ? new Intl.NumberFormat(lang, { style: 'unit', unit: a.unit === 'hours' ? 'hour' : 'day', unitDisplay: 'narrow', maximumFractionDigits: 1 }).format(v) : a.unit === 'share' ? percent.format(v) : whole.format(v)),
    step: (i) => { let s = told.get(i); if (s === undefined) told.set(i, s = `${step(i, true)}${a.steps[i].going ? ` · ${t('so far')}` : ''}`); return s }, axis: (i) => step(i, false),
    series: (s) => (!a.ask.split ? '' : s.key === OTHERS ? t('The other {{n}}', { n: whole.format(s.others!.length) }) : name(a.ask.split, s.key)),
    gap: (g, n) => (g === 'before' ? t('Not known: there was nothing yet.') : g === 'not-here' ? t('Not known: the list of this version is not on this device.') : g === 'cut' ? t('Not known: there were too many to keep the whole list.') : g === 'few' ? t('There are {{n}}: at least {{m}} are needed to say it.', { n: whole.format(n), m: ENOUGH }) : t('There are none here.')),
    since: (s, i) => {
      if (i < 1 || !(isTime(by) || by === 'version')) return ''
      const v = s.values[i], was = s.values[i - 1]; if (v === null || was === null || a.steps[i].cut || a.unit === 'share') return ''
      const d = Math.round((v - was) * 1e6) / 1e6; if (!d) return t('the same as the one before')
      return by === 'version' ? t('{{d}} since {{v}}', { d: signed(d), v: a.steps[i - 1].mark!.label }) : by === 'day' ? t('{{d}} since the day before', { d: signed(d) }) : by === 'week' ? t('{{d}} since the week before', { d: signed(d) }) : t('{{d}} since the month before', { d: signed(d) })
    },
    left: (why, n) => many(t(why === 'no-day' ? '{{n}} without a day/{{n}} without a day' : why === 'aside' ? '{{n}} of an option that does not count/{{n}} of options that do not count' : '{{n}} that came already finished, without saying when/{{n}} that came already finished, without saying when'), n),
  }
}

export interface LabelRow { k: number; name: string; value: string; since: string; known: boolean }
/** Everything of one place, in the order in which the series are drawn. */
export interface LabelText { rows: LabelRow[]; when: string; note: string; text: string }
export function labelOf(a: Answer, say: Say, i: number, more = ''): LabelText {
  const rows = a.series.map((s, k): LabelRow => { const v = s.values[i]; return { k, name: say.series(s), known: v !== null, value: v === null ? say.gap(s.gaps[i] ?? 'none', sizeAt(s, i)) : say.value(v, a.how === 'share' ? sizeAt(s, i) : undefined), since: say.since(s, i) } })
  const when = say.step(i), note = [a.steps[i].cut ? say.f.t('Checked with other rules: it is not compared with {{v}}.', { v: a.steps[i - 1].mark!.label }) : '', more].filter(Boolean).join(' ')
  return { rows, when, note, text: [...rows.map((r) => [r.name, r.value, r.since].filter(Boolean).join(', ')), when, note].filter(Boolean).join('. ') }
}
