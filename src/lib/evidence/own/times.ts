// ─── The days of a service that has them ─────────────────────────────────────
// What a WMS writes of its time: moments, or "from/to/each". Its clock is the
// one of Greenwich, and so are the days here: they are the ones of the server.
// Pure.

export interface Times {
  /** Moments written one by one, or stretches with a step in ms. In order. */
  parts: Array<{ from: number; to: number; step: number }>
  first: number; last: number
}
const DAY = 86_400_000
/** P1D, PT5M, P1M, P1Y. A month is of 30 days and a year of 365: only to count, `nextOf` goes by the calendar. */
export function stepOf(s: string): number {
  const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(s.trim()); if (!m) return 0
  const [y, mo, w, d, h, mi, se] = m.slice(1).map((x) => Number(x ?? 0)); return (y * 365 + mo * 30 + w * 7 + d) * DAY + h * 3_600_000 + mi * 60_000 + se * 1000
}
const at = (s: string): number => { const t = s.trim(); return /^\d{4}(-\d\d)?$/.test(t) ? Date.parse(`${t.length === 4 ? `${t}-01` : t}-01T00:00:00Z`) : Date.parse(/^\d{4}-\d\d-\d\d$/.test(t) ? `${t}T00:00:00Z` : /Z|[+-]\d\d:?\d\d$/i.test(t) ? t : `${t}Z`) }

export function readTimes(text: string): Times | null {
  const parts = text.split(',').flatMap((x) => { const [a, b, c] = x.split('/'), from = at(a ?? ''), to = b === undefined ? from : at(b), step = c ? stepOf(c) : 0; return Number.isFinite(from) && Number.isFinite(to) && to >= from ? [{ from, to, step }] : [] }).sort((a, b) => a.from - b.from)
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
    // A long step is not counted from its first moment: months are not all of thirty days. The day is asked for, and the server gives what it has.
    if (p.step >= 28 * DAY) { if (dayAt(p.from).slice(8) === day.slice(8)) out.add(a + (p.from % DAY)); continue }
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
/** As it is asked for. */
export const asTime = (t: number): string => new Date(t).toISOString().replace('.000Z', 'Z')
