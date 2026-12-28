// ─── label-text ───────────────────────────────────────────────────────────────
// What a bound element says of itself: one definition for the floating label, the
// captures, the explorer and the tour. A value somebody MEASURED says so and when, and
// past its age it is not shown at all: "No recent measurement", with the date of the last.

import { bindingState, metricOf, type Binding, type Reading } from './devices'

export interface MeasuredWords {
  lang: string
  /** `explorer.measured.now` / `.old` / `.none` of the viewer's texts. */
  now: (value: string, when: string) => string
  old: (when: string) => string
  none: string
}

/** The texts of a `t` that has the viewer's namespace. */
export const measuredWords = (t: (key: string, o?: Record<string, string>) => string, lang: string): MeasuredWords => ({
  lang, now: (value, when) => t('viewer:explorer.measured.now', { value, when }), old: (when) => t('viewer:explorer.measured.old', { when }), none: t('viewer:explorer.measured.none'),
})

/** A metric as a label shows it: one decimal under 100, none above. */
export function formatMetric(v: unknown): string {
  if (typeof v === 'number') return Math.abs(v) >= 100 ? v.toFixed(0) : String(Math.round(v * 10) / 10)
  if (v === null || v === undefined || v === '') return '—'
  return String(v)
}

/** Day and hour on the clock of the place; with the year and no hour once it is over. */
function dateOf(at: number, lang: string, timeZone: string, over: boolean): string {
  const o: Intl.DateTimeFormatOptions = over ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
  try { return new Intl.DateTimeFormat(lang, { ...o, timeZone }).format(at) } catch { return new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' }).format(at) }
}

export function labelText(b: Binding, reading: Reading | undefined, now: number, words?: MeasuredWords): string {
  if (!reading || !b.label?.field) return '—'
  const v = metricOf(reading, b.label.field), text = formatMetric(v)
  const value = b.label.unit && text !== '—' ? `${text} ${b.label.unit}` : text
  if (!b.label.measured || !words) return value
  if (v === null || !(reading.at > 0)) return words.none
  return bindingState(b, reading, now).kind === 'stale' ? words.old(dateOf(reading.at, words.lang, b.label.measured, true)) : words.now(value, dateOf(reading.at, words.lang, b.label.measured, false))
}
