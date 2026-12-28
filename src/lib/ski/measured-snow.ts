// ─── measured-snow ────────────────────────────────────────────────────────────
// Snow somebody measured, as a source of the operational twin: the measuring points
// of the Open Data Hub South Tyrol (CC0, no key, browsers allowed). The runner polls
// its address like any other; this knows the shape of the answer and three things
// the answer does not say:
//
//   • its times are clocks in Italy with no zone. Read as the reader's own, a depth
//     told at 07:54 was eight hours older in Tokyo and not yet told in New York
//   • some points have not been looked at for years and say it only in their date:
//     past SNOW_MAX_AGE_S a depth is history, never the snow of today
//   • it changes about once a day, by hand: it is asked every SNOW_ASK_EVERY_S at most,
//     a page that is opened again included
//
// PURE but for `keptAnswer` / `keepAnswer`.

import type { Reading } from '../twin/devices'

export const SNOW_SOURCE_ID = 'map-snow'
export const SNOW_ZONE = 'Europe/Rome'
export const SNOW_CREDIT = 'Open Data Hub South Tyrol / LTS (CC0)'
export const SNOW_MAX_AGE_S = 48 * 3600
export const SNOW_ASK_EVERY_S = 15 * 60

const POINTS = 'https://tourism.opendatahub.com/v1/Weather/Measuringpoint'
const FIELDS = ['Id', 'Shortname', 'SnowHeight', 'newSnowHeight', 'Temperature', 'LastSnowDate', 'LastUpdate', 'GpsInfo', 'LicenseInfo']
/** The address that answers for these points and nothing else. */
export const snowUrl = (ids: readonly string[]): string => `${POINTS}?idlist=${ids.join(',')}&fields=${FIELDS.join(',')}`
export const isSnowUrl = (url: string): boolean => url.split('?')[0].replace(/\/$/, '').toLowerCase() === POINTS.toLowerCase()

export interface SnowRecord {
  id: string
  name: string
  /** Null where the point gives none: no depth is not a depth of zero. */
  depth_cm: number | null
  new_cm: number | null
  temperature_c: number | null
  /** Day of the last snowfall, as the source writes it (YYYY-MM-DD). */
  last_snow: string | null
  /** When the source says it was told, with its zone at last; null when it gives no date. */
  measured_at: string | null
  altitude_m: number | null
  lat: number | null
  lon: number | null
  licence: string
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)

/** "30", 4, "0 °" → a number; anything that does not begin with one → null. */
function num(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? parseFloat(v) : NaN
  return Number.isFinite(n) ? n : null
}

const offsetMs = (at: number): number => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: SNOW_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(at).map((x) => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000
}

/** A clock in Italy as an instant. A time that brings its own zone keeps it; the source's "year 1" is no date. */
export function italianTime(v: unknown): number | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) || v.startsWith('0001')) return null
  const zoned = /(Z|[+-]\d{2}:?\d{2})$/.test(v), wall = Date.parse(zoned ? v : `${v}Z`)
  if (Number.isNaN(wall)) return null
  // Twice: near the change of the clocks the first guess can stand on the wrong side of it.
  return zoned ? wall : wall - offsetMs(wall - offsetMs(wall))
}

/** The points of an answer (a page with `Items`, or the bare list `idlist` gives), or null when it is something else. */
export function measuringRecords(body: unknown): SnowRecord[] | null {
  const list = isObj(body) ? body.Items : body
  if (!Array.isArray(list) || list.length === 0 || !list.every((x) => isObj(x) && typeof x.Id === 'string' && 'SnowHeight' in x && 'LastUpdate' in x)) return null
  return (list as Obj[]).map((x) => {
    const gps = Array.isArray(x.GpsInfo) && isObj(x.GpsInfo[0]) ? x.GpsInfo[0] : {}, at = italianTime(x.LastUpdate)
    const day = typeof x.LastSnowDate === 'string' && !x.LastSnowDate.startsWith('0001') ? x.LastSnowDate.slice(0, 10) : null
    return {
      id: String(x.Id), name: String(x.Shortname ?? ''), depth_cm: num(x.SnowHeight), new_cm: num(x.newSnowHeight), temperature_c: num(x.Temperature),
      last_snow: day, measured_at: at === null ? null : new Date(at).toISOString(), altitude_m: num(gps.Altitude), lat: num(gps.Latitude), lon: num(gps.Longitude),
      licence: isObj(x.LicenseInfo) ? String(x.LicenseInfo.License ?? '') : '',
    }
  })
}

// ── For the map ───────────────────────────────────────────────────────────────

export interface SnowPoint { id: string; name: string; depthCm: number; altM: number | null; at: number }

/** Is it still the snow of now? A date to come is no better than an old one. */
export const isFresh = (at: number, now: number): boolean => at > 0 && now - at <= SNOW_MAX_AGE_S * 1000 && at - now < 3_600_000

/** The depths the twin holds: those of now, and when the newest of all was told. */
export function snowPoints(readings: Iterable<Reading>, now: number): { fresh: SnowPoint[]; newestAt: number } {
  const fresh: SnowPoint[] = []
  let newestAt = 0
  for (const r of readings) {
    if (r.sourceId !== SNOW_SOURCE_ID) continue
    const of = (f: string): unknown => r.props.find((p) => p.field === f)?.value
    const depth = num(of('depth_cm'))
    if (depth === null) continue
    newestAt = Math.max(newestAt, r.at)
    if (isFresh(r.at, now)) fresh.push({ id: r.deviceId, name: String(of('name') ?? ''), depthCm: depth, altM: num(of('altitude_m')), at: r.at })
  }
  return { fresh: fresh.sort((a, b) => (a.altM ?? 0) - (b.altM ?? 0)), newestAt }
}

/** Centimetres of snow lost for every 100 m down below the lowest point measured, where the points say less. A typical figure, not a measurement. */
const LOST_PER_100_M = 5
/** How many heights the ground is told of. */
export const SNOW_KNOTS = 4

/**
 * Depth by height out of the points measured: straight lines between them, the highest one's above
 * all of them, and below the lowest it thins out down to nothing. That first height is the snow line.
 * Null with fewer than two heights: one point says nothing of a slope.
 */
export function snowByHeight(points: ReadonlyArray<Pick<SnowPoint, 'altM' | 'depthCm'>>): Array<{ altM: number; cm: number }> | null {
  const at = new Map<number, number[]>()
  for (const p of points) if (p.altM !== null) at.set(p.altM, [...(at.get(p.altM) ?? []), Math.max(0, p.depthCm)])
  const all = [...at].map(([altM, l]) => ({ altM, cm: l.reduce((a, b) => a + b, 0) / l.length })).sort((a, b) => a.altM - b.altM)
  if (all.length < 2) return null
  const keep = all.length < SNOW_KNOTS ? all : Array.from({ length: SNOW_KNOTS - 1 }, (_, i) => all[Math.round((i * (all.length - 1)) / (SNOW_KNOTS - 2))])
  const [a, b] = keep, lost = Math.max(LOST_PER_100_M, ((b.cm - a.cm) / (b.altM - a.altM)) * 100) / 100
  return a.cm > 0 ? [{ altM: a.altM - a.cm / lost, cm: 0 }, ...keep] : keep
}

/** Day and hour in Italy, in the reader's language. The source gives milliseconds; nobody measured that well. */
export const snowWhen = (at: number, lang: string): string =>
  new Intl.DateTimeFormat(lang, { timeZone: SNOW_ZONE, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(at)
/** For a date that is over: the year matters more than the hour. */
export const snowDay = (at: number, lang: string): string =>
  new Intl.DateTimeFormat(lang, { timeZone: SNOW_ZONE, day: 'numeric', month: 'short', year: 'numeric' }).format(at)

// ── The last answer, for a page that is opened again ─────────────────────────

const KEPT = 'ifc-measured-snow:v1'

export function keptAnswer(url: string, now: number): unknown {
  try {
    const k = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as { url: string; at: number; body: unknown } | null
    return k && k.url === url && now >= k.at && now - k.at < SNOW_ASK_EVERY_S * 1000 ? k.body : undefined
  } catch { return undefined }
}
export function keepAnswer(url: string, body: unknown, now: number): void {
  try { sessionStorage.setItem(KEPT, JSON.stringify({ url, at: now, body })) } catch { /* full, or a private window: it is asked again */ }
}
