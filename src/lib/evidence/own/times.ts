// ─── The days of a service that has them ─────────────────────────────────────
// What a WMS writes of its time: moments, or "from/to/each". Its clock is the
// one of Greenwich, and so are the days here: they are the ones of the server.
// Pure.

export interface Times {
  /** Moments written one by one, or stretches with a step in ms. In order. */
  parts: Array<{ from: number; to: number; step: number; /** A step of the calendar: so many months, and not all are of thirty days. */ months?: number }>
  first: number; last: number
}
const DAY = 86_400_000
/** P1D, PT5M, P1M, P1Y. A month is of 30 days and a year of 365: only to count, `nextOf` goes by the calendar. */
export function stepOf(s: string): number {
  const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(s.trim()); if (!m) return 0
  const [y, mo, w, d, h, mi, se] = m.slice(1).map((x) => Number(x ?? 0)); return (y * 365 + mo * 30 + w * 7 + d) * DAY + h * 3_600_000 + mi * 60_000 + se * 1000
}
/** P1M, P1Y, P1Y6M: how many months. 0: it is not only of the calendar. */
const monthsOf = (s: string): number => { const m = /^P(?:(\d+)Y)?(?:(\d+)M)?$/i.exec(s.trim()); return m ? Number(m[1] ?? 0) * 12 + Number(m[2] ?? 0) : 0 }
const plus = (from: number, months: number): number => { const d = new Date(from); return d.setUTCMonth(d.getUTCMonth() + months) }
/** How many of its steps of the calendar fit from its first moment to another. */
const stepsTo = (p: { from: number; months: number }, to: number): number => { const a = new Date(p.from), b = new Date(to); let n = Math.floor(((b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth()) / p.months); while (n > 0 && plus(p.from, n * p.months) > to) n--; return n }
const at = (s: string): number => { const t = s.trim(); return /^\d{4}(-\d\d)?$/.test(t) ? Date.parse(`${t.length === 4 ? `${t}-01` : t}-01T00:00:00Z`) : Date.parse(/^\d{4}-\d\d-\d\d$/.test(t) ? `${t}T00:00:00Z` : /Z|[+-]\d\d:?\d\d$/i.test(t) ? t : `${t}Z`) }

export function readTimes(text: string): Times | null {
  const parts = text.split(',').flatMap((x) => { const [a, b, c] = x.split('/'), from = at(a ?? ''), to = b === undefined ? from : at(b), step = c ? stepOf(c) : 0, months = c ? monthsOf(c) : 0; return Number.isFinite(from) && Number.isFinite(to) && to >= from ? [{ from, to, step, ...(months ? { months } : {}) }] : [] }).sort((a, b) => a.from - b.from)
  return parts.length ? { parts, first: parts[0].from, last: parts.reduce((m, p) => Math.max(m, p.to), -Infinity) } : null
}
export const dayAt = (t: number): string => new Date(t).toISOString().slice(0, 10)
const startOf = (day: string): number => Date.parse(`${day}T00:00:00Z`)

/** The moments of a day, the first ones first. */
export function momentsOn(t: Times, day: string, most = 1500): number[] {
  const a = startOf(day), z = a + DAY, out = new Set<number>()
  for (const p of t.parts) {
    if (p.to < a || p.from >= z) continue
    if (!p.step) { for (const x of [p.from, p.to]) if (x >= a && x < z) out.add(x); continue }
    if (p.months) { const m = plus(p.from, Math.max(0, stepsTo({ from: p.from, months: p.months }, z - 1)) * p.months); if (m >= a && m < z && m <= p.to) out.add(m); continue }
    for (let n = p.from + Math.max(0, Math.ceil((a - p.from) / p.step)) * p.step; n < z && n <= p.to && out.size < most; n += p.step) out.add(n)
  }
  return [...out].sort((x, y) => x - y)
}
/** The days that have something, from the first; at most `most`, the last ones. */
export function daysOf(t: Times, most = 1100): string[] {
  const out: string[] = []; for (let d = startOf(dayAt(t.last)); d >= startOf(dayAt(t.first)) && out.length < most; d -= DAY) { const day = dayAt(d); if (momentsOn(t, day, 1).length) out.push(day) }
  return out.reverse()
}
/** The one of a day that is nearest to noon. */
export function noonOf(t: Times, day: string): number | null { const l = momentsOn(t, day), noon = startOf(day) + DAY / 2; return l.length ? l.reduce((b, x) => (Math.abs(x - noon) < Math.abs(b - noon) ? x : b)) : null }
/** What was there on a day: the one of that day nearest to noon, or the last one before it. Null: it begins later. */
export function lastBy(t: Times, day: string): number | null {
  const n = noonOf(t, day); if (n !== null) return n
  const a = startOf(day); let best = -Infinity
  for (const p of t.parts) {
    if (p.from >= a) continue
    const end = Math.min(p.to, a - 1)
    best = Math.max(best, p.months ? plus(p.from, stepsTo({ from: p.from, months: p.months }, end) * p.months) : p.step ? p.from + Math.floor((end - p.from) / p.step) * p.step : end === p.to ? p.to : p.from)
  }
  return Number.isFinite(best) ? best : null
}
const MOST = 60_000
/** What is kept of what the server wrote: all of it, or its last days when it is endless. */
export const shortTimes = (text: string): string => { const s = text.replace(/\s+/g, ''); return s.length <= MOST ? s : s.slice(s.indexOf(',', s.length - MOST) + 1) }
/** As it is asked for. */
export const asTime = (t: number): string => new Date(t).toISOString().replace('.000Z', 'Z')
