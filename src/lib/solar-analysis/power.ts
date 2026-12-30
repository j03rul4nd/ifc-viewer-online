// ─── power ────────────────────────────────────────────────────────────────────
// Observed weather from NASA POWER (power.larc.nasa.gov): MERRA-2 air and wind,
// CERES satellite radiation. Free for any use, commercial too (CC BY 4.0), no key,
// CORS-enabled. This module writes the requests and turns the answers into the
// series climate.ts folds.
//
// Three things the service does its own way:
//   • an hour is named by its START and every value is the mean of that hour.
//     The series are labelled by the END, with the air at the label;
//   • the air is that of a 0.5° × 0.625° cell at the cell's mean height, which in
//     a valley can be a kilometre above the site: corrected to the site's height
//     with the standard lapse rate;
//   • no sunshine is recorded. Daily, from the radiation (Ångström–Prescott, the
//     FAO-56 coefficients); hourly, from the beam (the WMO's 120 W/m²).
//
// What is not there yet is −999: the air comes days late, the hourly radiation
// about three months. A period asked for beyond that is cut, not refused.

import type { DailySeries, HourlySeries } from './climate'

const BASE = 'https://power.larc.nasa.gov/api/temporal'
export const POWER_NAME = 'NASA POWER'

const DAILY = ['T2M', 'T2M_MAX', 'T2M_MIN', 'ALLSKY_SFC_SW_DWN', 'TOA_SW_DWN', 'WS10M_MAX', 'WD10M', 'PRECTOTCORR'] as const
const HOURLY = ['T2M', 'ALLSKY_SFC_SW_DWN', 'ALLSKY_SFC_SW_DNI', 'ALLSKY_SFC_SW_DIFF'] as const

/** Coordinates rounded to ~1 km: enough, and no more. */
function url(kind: 'daily' | 'hourly', vars: readonly string[], lat: number, lon: number, fromYear: number, toYear: number): string {
  const q = new URLSearchParams({
    parameters: vars.join(','), community: 'RE',
    latitude: lat.toFixed(2), longitude: lon.toFixed(2),
    start: `${fromYear}0101`, end: `${toYear}1231`,
    format: 'JSON', 'time-standard': kind === 'daily' ? 'LST' : 'UTC',
  })
  return `${BASE}/${kind}/point?${q}`
}

export const climateUrl = (lat: number, lon: number, fromYear: number, toYear: number): string => url('daily', DAILY, lat, lon, fromYear, toYear)
export const skyUrl = (lat: number, lon: number, fromYear: number, toYear: number): string => url('hourly', HOURLY, lat, lon, fromYear, toYear)

type Values = Record<string, number>
interface PowerAnswer { geometry?: { coordinates?: number[] }; properties?: { parameter?: Record<string, Values> } }

const at = (v: Values | undefined, k: string): number | null => {
  const x = v?.[k]
  return typeof x === 'number' && Number.isFinite(x) && x > -900 ? x : null
}

/** °C per metre going up, the standard atmosphere's. */
const LAPSE = -0.0065

/** Mean height of the cell the air belongs to, m. */
export function cellElevationM(json: unknown): number {
  const z = (json as PowerAnswer | null)?.geometry?.coordinates?.[2]
  return typeof z === 'number' && Number.isFinite(z) ? z : 0
}

/** What to add to the cell's air to have the site's; 0 when the site's height is not known. */
function airOffset(json: unknown, siteM: number | null): number {
  return siteM === null ? 0 : (siteM - cellElevationM(json)) * LAPSE
}

/** Hours from sunrise to sunset on a day of the year (FAO-56 eq. 24, 25, 34). */
export function dayLengthHours(lat: number, dayOfYear: number): number {
  const decl = 0.409 * Math.sin((2 * Math.PI * dayOfYear) / 365 - 1.39)
  const x = -Math.tan((lat * Math.PI) / 180) * Math.tan(decl)
  return (24 / Math.PI) * Math.acos(Math.max(-1, Math.min(1, x)))
}

/** Hours of sunshine from the day's radiation and that above the atmosphere (Ångström–Prescott). */
export function sunshineHours(ghi: number, toa: number, dayLength: number): number {
  return toa > 0 ? dayLength * Math.max(0, Math.min(1, (ghi / toa - 0.25) / 0.5)) : 0
}

const sum = (a: number | null, b: number): number | null => (a === null ? null : a + b)

export function parsePowerDaily(json: unknown, lat: number, siteM: number | null = null): DailySeries | null {
  const p = (json as PowerAnswer | null)?.properties?.parameter
  const days = Object.keys(p?.T2M ?? {}).filter((k) => /^\d{8}$/.test(k)).sort()
  if (!p || !days.some((d) => at(p.T2M, d) !== null)) return null
  const dT = airOffset(json, siteM)
  const col = (k: (typeof DAILY)[number], f: (v: number) => number = (v) => v) => days.map((d) => { const v = at(p[k], d); return v === null ? null : f(v) })
  return {
    time: days.map((d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`),
    temperature_2m_mean: col('T2M', (v) => v + dT),
    temperature_2m_max: col('T2M_MAX', (v) => v + dT),
    temperature_2m_min: col('T2M_MIN', (v) => v + dT),
    sunshine_duration: days.map((d) => {
      const ghi = at(p.ALLSKY_SFC_SW_DWN, d), toa = at(p.TOA_SW_DWN, d)
      if (ghi === null || toa === null) return null
      const y = Number(d.slice(0, 4))
      const doy = (Date.UTC(y, Number(d.slice(4, 6)) - 1, Number(d.slice(6))) - Date.UTC(y, 0, 0)) / 86_400_000
      return sunshineHours(ghi, toa, dayLengthHours(lat, doy)) * 3600
    }),
    shortwave_radiation_sum: col('ALLSKY_SFC_SW_DWN', (v) => v * 3.6), // kWh → MJ
    wind_speed_10m_max: col('WS10M_MAX', (v) => v * 3.6), // m/s → km/h
    wind_direction_10m_dominant: col('WD10M'),
    precipitation_sum: col('PRECTOTCORR'),
  }
}

export function parsePowerHourly(json: unknown, siteM: number | null = null): HourlySeries | null {
  const p = (json as PowerAnswer | null)?.properties?.parameter
  const hours = Object.keys(p?.T2M ?? {}).filter((k) => /^\d{10}$/.test(k)).sort()
  if (!p || !hours.some((h) => at(p.ALLSKY_SFC_SW_DWN, h) !== null)) return null
  const dT = airOffset(json, siteM)
  const out: HourlySeries = { time: [], shortwave_radiation: [], direct_normal_irradiance: [], diffuse_radiation: [], sunshine_duration: [], temperature_2m: [] }
  // Label of hours[i] = its start = the END of hours[i − 1]: the radiation of the
  // hour before, and the air between the two hours' means.
  hours.forEach((h, i) => {
    const before = i > 0 ? hours[i - 1] : ''
    out.time.push(`${h.slice(0, 4)}-${h.slice(4, 6)}-${h.slice(6, 8)}T${h.slice(8)}:00`)
    const ghi = at(p.ALLSKY_SFC_SW_DWN, before), dni = at(p.ALLSKY_SFC_SW_DNI, before), dhi = at(p.ALLSKY_SFC_SW_DIFF, before)
    // Together or not at all: a global without its beam would read as an overcast hour.
    const whole = ghi !== null && dni !== null && dhi !== null
    out.shortwave_radiation.push(whole ? ghi : null)
    out.direct_normal_irradiance.push(whole ? dni : null)
    out.diffuse_radiation.push(whole ? dhi : null)
    out.sunshine_duration.push(whole ? Math.min(1, dni / 120) * 3600 : null)
    const a = at(p.T2M, before), b = at(p.T2M, h)
    out.temperature_2m.push(sum(a !== null && b !== null ? (a + b) / 2 : a ?? b, dT))
  })
  return out
}
