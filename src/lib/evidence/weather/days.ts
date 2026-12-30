// ─── The weather of a place, day by day ──────────────────────────────────────
// What a forecast says, put in days by a clock: the rain of a day is the sum of
// its stretches in mm, the wind the highest in km/h, the cold the lowest in °C.
// What is missing stays missing: it is never filled in. Pure.
// docs/OWN_RESOURCES.md, "Weather of the place".

export interface WeatherDay {
  day: string
  /** mm. Null: nobody says it. */ rain: number | null
  /** km/h: of ten minutes, and the gusts when they are said. */ wind: number | null; gust: number | null
  /** °C */ low: number | null; high: number | null
  /** Hours of the day that are said; a day has 24, and today only what is left of it. */ hours: number
  /** Said in stretches of six hours, and not hour by hour. */ rough: boolean
}
/** What a person does not want to go over. Each one can be left out. */
export interface Limits { rain?: number; wind?: number; low?: number }
export type Over = keyof Limits

const HOUR = 3_600_000
type Details = Record<string, unknown> | undefined
interface Step { time?: unknown; data?: { instant?: { details?: Details }; next_1_hours?: { details?: Details }; next_6_hours?: { details?: Details } } }
const num = (d: Details, k: string): number | null => { const v = d?.[k]; return typeof v === 'number' && Number.isFinite(v) ? v : null }
const top = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b)), least = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.min(a, b))

/** `zone`: the clock that the days go by. Null: this is not a forecast, or it speaks in other units. */
export function readForecast(json: unknown, zone: string): WeatherDay[] | null {
  const p = (json as { properties?: { meta?: { units?: Record<string, unknown> }; timeseries?: unknown } } | null)?.properties, series = p?.timeseries, units = p?.meta?.units ?? {}
  if (!Array.isArray(series)) return null
  // Another unit would be read as a wrong number, and nobody would see it.
  for (const [k, u] of [['wind_speed', 'm/s'], ['wind_speed_of_gust', 'm/s'], ['precipitation_amount', 'mm'], ['air_temperature', 'celsius']]) if (units[k] !== undefined && units[k] !== u) return null
  const clock = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }), dayOf = (t: number): string => { const x = Object.fromEntries(clock.formatToParts(new Date(t)).map((q) => [q.type, q.value])); return `${x.year}-${x.month}-${x.day}` }
  const steps = (series as Step[]).flatMap((s) => { const t = typeof s?.time === 'string' ? Date.parse(s.time) : NaN; return Number.isFinite(t) ? [{ t, d: s.data }] : [] }).sort((a, b) => a.t - b.t), out = new Map<string, WeatherDay>()
  const at = (t: number): WeatherDay => { const day = dayOf(t); let w = out.get(day); if (!w) { w = { day, rain: null, wind: null, gust: null, low: null, high: null, hours: 0, rough: false }; out.set(day, w) } return w }
  steps.forEach(({ t, d }, i) => {
    const now = d?.instant?.details, w = at(t), next = steps[i + 1]?.t ?? Infinity
    const speed = num(now, 'wind_speed'), gust = num(now, 'wind_speed_of_gust'), warm = num(now, 'air_temperature')
    w.wind = top(w.wind, speed === null ? null : speed * 3.6); w.gust = top(w.gust, gust === null ? null : gust * 3.6); w.low = least(w.low, warm); w.high = top(w.high, warm)
    const one = d?.next_1_hours?.details, six = d?.next_6_hours?.details
    if (num(one, 'precipitation_amount') !== null) { w.rain = (w.rain ?? 0) + num(one, 'precipitation_amount')!; w.hours++ }
    // Six hours count only where nothing says them hour by hour, or its rain would be there six times.
    else if (num(six, 'precipitation_amount') !== null && next >= t + 6 * HOUR) {
      // One that goes over midnight is of the day that has more of it: nobody says how it is shared out.
      const mid = at(t + 3 * HOUR); mid.rain = (mid.rain ?? 0) + num(six, 'precipitation_amount')!; mid.hours += 6; mid.rough = true
      mid.low = least(mid.low, num(six, 'air_temperature_min')); mid.high = top(mid.high, num(six, 'air_temperature_max'))
    }
  })
  // As they are shown, and so compared: 0.1 and 0.2 are not more than 0.3, and nobody sees 50 marked as over 50.
  const tenth = (n: number | null): number | null => (n === null ? null : Math.round(n * 10) / 10), whole = (n: number | null): number | null => (n === null ? null : Math.round(n))
  return [...out.values()].filter((w) => w.hours > 0).map((w) => ({ ...w, rain: tenth(w.rain), wind: whole(w.wind), gust: whole(w.gust), low: tenth(w.low), high: tenth(w.high), hours: Math.min(24, w.hours) })).sort((a, b) => (a.day < b.day ? -1 : 1))
}

/** As somebody writes it, with a comma or a point. Null: it is not one of those. */
const SPAN: Record<Over, [number, number]> = { rain: [0, 500], wind: [0, 300], low: [-60, 60] }
export function limitIn(k: Over, text: string): number | null { const s = text.trim().replace(',', '.').replace(/^[\u2212\u2013]/, '-'), n = /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN; return n >= SPAN[k][0] && n <= SPAN[k][1] ? n : null }

/** What of a day goes over what somebody wrote. The gusts count as wind: a crane does not tell them apart. */
export function overOf(w: WeatherDay, l: Limits): Over[] {
  const wind = top(w.wind, w.gust), out: Over[] = []
  if (l.rain !== undefined && w.rain !== null && w.rain > l.rain) out.push('rain')
  if (l.wind !== undefined && wind !== null && wind > l.wind) out.push('wind')
  if (l.low !== undefined && w.low !== null && w.low < l.low) out.push('low')
  return out
}
