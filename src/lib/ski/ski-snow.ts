// ─── ski-snow ─────────────────────────────────────────────────────────────────
// Pure snow helpers for the Grandvalira twin: snow depth by elevation and
// aspect blended from the resort's min/max report and a model profile
// (Open-Meteo ICON-EU, by elevation), the colour scales, snow-quality words and
// the avalanche danger (BPA, European scale 1–5) by altitude band and aspect.
//
// Everything here is an approximation of a few point values spread over the
// terrain; the panel labels it as such.

// ── Types ─────────────────────────────────────────────────────────────────────

/** What the resort reports: snow depth at the lowest and highest point. */
export interface StationSnow {
  minCm: number
  maxCm: number
  /** Elevation the min / max refer to (defaults: Grandvalira base / top). */
  lowElevM?: number
  highElevM?: number
}

/** One point of a model profile: depth (and 24 h snowfall) at an elevation. */
export interface SnowProfilePoint {
  elevM: number
  depthCm: number
  fresh24hCm?: number | null
}

export type SnowQuality = 'powder' | 'spring' | 'hard' | 'wet'

export type BpaLevel = 1 | 2 | 3 | 4 | 5

export type Aspect = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW'
export const ASPECTS: Aspect[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

/** One altitude band of the avalanche bulletin. Missing bounds = open-ended. */
export interface BpaBand {
  fromM?: number
  toM?: number
  level: BpaLevel
  /** Aspects the band applies to; missing = all. */
  aspects?: Aspect[]
}

export interface BpaBulletin {
  level: BpaLevel
  byAltitude?: BpaBand[]
}

// ── Elevation / aspect blending ───────────────────────────────────────────────

/** Grandvalira's lowest base (Encamp) and highest lift arrival. */
export const GV_LOW_ELEV_M = 1710
export const GV_HIGH_ELEV_M = 2640

/** Linear between two (elevation, value) points, clamped outside. */
function lerpElev(e: number, e0: number, v0: number, e1: number, v1: number): number {
  if (e1 === e0) return v0
  const k = Math.min(1, Math.max(0, (e - e0) / (e1 - e0)))
  return v0 + (v1 - v0) * k
}

/** Station depth at an elevation: linear between its min (low) and max (high). */
export function stationDepthAt(elevM: number, s: StationSnow): number {
  return lerpElev(elevM, s.lowElevM ?? GV_LOW_ELEV_M, s.minCm, s.highElevM ?? GV_HIGH_ELEV_M, s.maxCm)
}

/** Model depth at an elevation: piecewise linear over the profile (sorted inside). */
export function profileDepthAt(elevM: number, profile: SnowProfilePoint[]): number | null {
  const pts = profile.filter((p) => Number.isFinite(p.depthCm)).sort((a, b) => a.elevM - b.elevM)
  if (!pts.length) return null
  if (elevM <= pts[0].elevM) return pts[0].depthCm
  for (let i = 1; i < pts.length; i++) {
    if (elevM <= pts[i].elevM) return lerpElev(elevM, pts[i - 1].elevM, pts[i - 1].depthCm, pts[i].elevM, pts[i].depthCm)
  }
  return pts[pts.length - 1].depthCm
}

/** Fresh snow (24 h) at an elevation from the profile, or null. */
export function profileFreshAt(elevM: number, profile: SnowProfilePoint[]): number | null {
  const pts = profile.filter((p) => typeof p.fresh24hCm === 'number').map((p) => ({ elevM: p.elevM, depthCm: p.fresh24hCm as number }))
  return profileDepthAt(elevM, pts)
}

/**
 * Aspect factor: north faces keep more snow, south faces less (sun). ±15 %
 * by the cosine of the downhill direction; flat ground (null) = 1.
 */
export function aspectFactor(aspectDeg: number | null): number {
  if (aspectDeg === null || !Number.isFinite(aspectDeg)) return 1
  return 1 + 0.15 * Math.cos((aspectDeg * Math.PI) / 180)
}

/** The resort's report weighs more than the coarse model where both exist. */
export const STATION_WEIGHT = 0.6

/**
 * Snow depth (cm) at an elevation and aspect: the station min/max line and the
 * model profile blended (60/40), times the aspect factor. Null with no input.
 */
export function blendSnowDepth(
  elevM: number,
  aspectDeg: number | null,
  station: StationSnow | null,
  profile: SnowProfilePoint[] | null,
): number | null {
  const s = station ? stationDepthAt(elevM, station) : null
  const m = profile && profile.length ? profileDepthAt(elevM, profile) : null
  let d: number | null
  if (s !== null && m !== null) d = STATION_WEIGHT * s + (1 - STATION_WEIGHT) * m
  else d = s ?? m
  if (d === null) return null
  return Math.max(0, d * aspectFactor(aspectDeg))
}

/** Downhill aspect in degrees (0 = N, 90 = E) from height differences east / north. Null when flat. */
export function aspectFromGradient(dzEast: number, dzNorth: number, flat = 0.02): number | null {
  if (Math.hypot(dzEast, dzNorth) < flat) return null
  // Downhill points against the gradient.
  const deg = (Math.atan2(-dzEast, -dzNorth) * 180) / Math.PI
  return (deg + 360) % 360
}

export function aspectOf(deg: number): Aspect {
  return ASPECTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]
}

// ── Colours ───────────────────────────────────────────────────────────────────

/**
 * Depth scale, colour-blind safe (PuOr, diverging): bare or thin snow is
 * orange/brown, deep snow purple. Both ends stand out on the white winter
 * ground. Stops in cm.
 */
export const SNOW_SCALE: Array<{ cm: number; color: string }> = [
  { cm: 0, color: '#b35806' }, // theme-allow-color (data scale)
  { cm: 20, color: '#e08214' }, // theme-allow-color (data scale)
  { cm: 50, color: '#fdb863' }, // theme-allow-color (data scale)
  { cm: 100, color: '#d8daeb' }, // theme-allow-color (data scale)
  { cm: 150, color: '#b2abd2' }, // theme-allow-color (data scale)
  { cm: 200, color: '#8073ac' }, // theme-allow-color (data scale)
  { cm: 300, color: '#542788' }, // theme-allow-color (data scale)
]

/** Top of the fixed depth scale (cm). */
export const SNOW_SCALE_MAX_CM = SNOW_SCALE[SNOW_SCALE.length - 1].cm

/** A depth range the colour scale is stretched over (model-only data is often thin). */
export interface SnowScaleFit { minCm: number; maxCm: number }

/**
 * Fit the colour scale to the model profile's range (aspect ±15 % included),
 * so a thin early-season model does not paint everything one colour. Null
 * without data. The range is at least 20 cm wide and never below 0.
 */
export function fitSnowScale(profile: SnowProfilePoint[] | null | undefined): SnowScaleFit | null {
  const ds = (profile ?? []).map((p) => p.depthCm).filter((d) => Number.isFinite(d))
  if (!ds.length) return null
  let lo = Math.max(0, Math.min(...ds) * 0.85); let hi = Math.max(...ds) * 1.15
  if (hi - lo < 20) { const mid = (lo + hi) / 2; lo = Math.max(0, mid - 10); hi = lo + 20 }
  return { minCm: Math.floor(lo), maxCm: Math.ceil(hi) }
}

/** A depth mapped onto the fixed scale's domain through a fit (identity without one). */
export function scaledDepth(cm: number, fit: SnowScaleFit | null | undefined): number {
  if (!fit) return cm
  const k = (cm - fit.minCm) / Math.max(1, fit.maxCm - fit.minCm)
  return Math.min(1, Math.max(0, k)) * SNOW_SCALE_MAX_CM
}

/** Fresh snow highlight (teal stands apart from the orange–purple scale). */
export const FRESH_COLOR = '#00a6a6' // theme-allow-color (data scale)
/** Fresh snow counts from this many cm in 24 h. */
export const FRESH_MIN_CM = 5

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** RGB 0–255 of a depth on the scale (interpolated between stops). */
export function snowRgb(cm: number): [number, number, number] {
  const s = SNOW_SCALE
  if (!(cm > s[0].cm)) return hexRgb(s[0].color)
  for (let i = 1; i < s.length; i++) {
    if (cm <= s[i].cm) {
      const k = (cm - s[i - 1].cm) / (s[i].cm - s[i - 1].cm)
      const a = hexRgb(s[i - 1].color); const b = hexRgb(s[i].color)
      return [0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * k)) as [number, number, number]
    }
  }
  return hexRgb(s[s.length - 1].color)
}

/** Depth colour, mixed halfway to the fresh-snow colour when fresh ≥ FRESH_MIN_CM. */
export function snowCellRgb(cm: number, freshCm: number | null): [number, number, number] {
  const c = snowRgb(cm)
  if (freshCm === null || freshCm < FRESH_MIN_CM) return c
  const f = hexRgb(FRESH_COLOR)
  return [0, 1, 2].map((j) => Math.round((c[j] + f[j]) / 2)) as [number, number, number]
}

/** European avalanche danger scale colours (EAWS). */
export const BPA_COLORS: Record<BpaLevel, string> = {
  1: '#ccff66', // theme-allow-color (data scale)
  2: '#ffff00', // theme-allow-color (data scale)
  3: '#ff9900', // theme-allow-color (data scale)
  4: '#ff0000', // theme-allow-color (data scale)
  5: '#7a0000', // theme-allow-color (data scale)
}

export function bpaRgb(level: BpaLevel): [number, number, number] { return hexRgb(BPA_COLORS[level]) }

// ── Avalanche bands ───────────────────────────────────────────────────────────

export function isBpaLevel(v: unknown): v is BpaLevel {
  return v === 1 || v === 2 || v === 3 || v === 4 || v === 5
}

/** Danger at an elevation (and optional aspect): highest matching band, else the headline level. */
export function bpaLevelAt(b: BpaBulletin, elevM: number, aspect?: Aspect | null): BpaLevel {
  let best: BpaLevel | null = null
  for (const band of b.byAltitude ?? []) {
    if (band.fromM !== undefined && elevM < band.fromM) continue
    if (band.toM !== undefined && elevM >= band.toM) continue
    if (aspect && band.aspects && band.aspects.length && !band.aspects.includes(aspect)) continue
    // Elevation-only query (no aspect): an aspect-limited band still counts (worst case).
    if (best === null || band.level > best) best = band.level
  }
  return best ?? b.level
}

export interface BpaElevBand { fromM: number; toM: number; level: BpaLevel }

/**
 * The bulletin as contiguous altitude bands over [minM, maxM] (worst case over
 * aspects), merging neighbours with the same level. Used for the terrain colours.
 */
export function bpaBands(b: BpaBulletin, minM = 1000, maxM = 3000): BpaElevBand[] {
  const cuts = new Set<number>([minM, maxM])
  for (const band of b.byAltitude ?? []) {
    if (band.fromM !== undefined && band.fromM > minM && band.fromM < maxM) cuts.add(band.fromM)
    if (band.toM !== undefined && band.toM > minM && band.toM < maxM) cuts.add(band.toM)
  }
  const xs = [...cuts].sort((a, c) => a - c)
  const out: BpaElevBand[] = []
  for (let i = 0; i < xs.length - 1; i++) {
    const level = bpaLevelAt(b, (xs[i] + xs[i + 1]) / 2)
    const last = out[out.length - 1]
    if (last && last.level === level) last.toM = xs[i + 1]
    else out.push({ fromM: xs[i], toM: xs[i + 1], level })
  }
  return out
}

/** Aspect rose: the worst danger per aspect over all altitudes. */
export function bpaRose(b: BpaBulletin): Record<Aspect, BpaLevel> {
  const out = {} as Record<Aspect, BpaLevel>
  for (const a of ASPECTS) {
    let lvl: BpaLevel = b.level
    for (const band of b.byAltitude ?? []) {
      if (band.aspects && band.aspects.length && !band.aspects.includes(a)) continue
      if (band.level > lvl) lvl = band.level
    }
    out[a] = lvl
  }
  return out
}

/** Loose bulletin JSON → BpaBulletin, or null. */
export function normaliseBpa(raw: unknown): BpaBulletin | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const level = Number(o.level)
  if (!isBpaLevel(level)) return null
  const bands: BpaBand[] = []
  if (Array.isArray(o.byAltitude)) {
    for (const r of o.byAltitude) {
      if (!r || typeof r !== 'object') continue
      const x = r as Record<string, unknown>
      const l = Number(x.level)
      if (!isBpaLevel(l)) continue
      const band: BpaBand = { level: l }
      if (Number.isFinite(Number(x.fromM ?? x.aboveM))) band.fromM = Number(x.fromM ?? x.aboveM)
      if (Number.isFinite(Number(x.toM ?? x.belowM))) band.toM = Number(x.toM ?? x.belowM)
      if (Array.isArray(x.aspects)) band.aspects = x.aspects.map((a) => String(a).toUpperCase()).filter((a): a is Aspect => (ASPECTS as string[]).includes(a))
      bands.push(band)
    }
  }
  return bands.length ? { level, byAltitude: bands } : { level }
}

// ── Snow quality words ────────────────────────────────────────────────────────

const QUALITY_WORDS: Array<[RegExp, SnowQuality]> = [
  [/(pols|polvo|poudreuse|powder|pulver)/, 'powder'],
  [/(humida|humeda|humide|wet|pesada|lourde|mullada|transformada)/, 'wet'],
  [/(primavera|printemps|spring|granulada|moquette)/, 'spring'],
  [/(dura|dure|hard|glacada|glaçada|helada|gel|compacta|icy|ice)/, 'hard'],
]

/** Snow quality from free text (CA/ES/FR/EN). Null when no known word. */
export function parseSnowQuality(text: string | null | undefined): SnowQuality | null {
  if (!text) return null
  const s = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  for (const [re, q] of QUALITY_WORDS) if (re.test(s)) return q
  return null
}

// ── Open-Meteo snow by elevation (demo path) ──────────────────────────────────

/** AROME has no snow depth; ICON-EU does (and covers Andorra). */
export const OPEN_METEO_SNOW_MODEL = 'icon_eu'
/** Elevations sampled for the profile (one point each, same lat/lon). */
export const SNOW_PROFILE_ELEVS = [1300, 1700, 2100, 2500, 2900]

export function openMeteoSnowUrl(lat: number, lon: number, elevs: number[] = SNOW_PROFILE_ELEVS, base = 'https://api.open-meteo.com/v1/forecast'): string {
  const p = new URLSearchParams({
    latitude: elevs.map(() => lat.toFixed(4)).join(','),
    longitude: elevs.map(() => lon.toFixed(4)).join(','),
    elevation: elevs.map((e) => String(e)).join(','),
    hourly: 'snow_depth,snowfall',
    models: OPEN_METEO_SNOW_MODEL,
    timezone: 'UTC',
    past_days: '2',
    forecast_days: '2',
  })
  return `${base}?${p.toString()}`
}

/**
 * Profile at `time` from the Open-Meteo answer (array, one entry per
 * elevation): depth at the nearest hour, fresh = snowfall summed over the
 * previous 24 h.
 */
export function parseOpenMeteoSnow(json: unknown, elevs: number[], time: Date): SnowProfilePoint[] {
  const list = Array.isArray(json) ? json : [json]
  const out: SnowProfilePoint[] = []
  list.forEach((entry, i) => {
    const h = (entry as { hourly?: Record<string, unknown> } | null)?.hourly
    if (!h || !Array.isArray(h.time)) return
    const times = (h.time as unknown[]).map((t) => Date.parse(String(t).endsWith('Z') ? String(t) : `${String(t)}Z`))
    const t = time.getTime()
    let k = -1; let bestD = Infinity
    times.forEach((x, j) => { const d = Math.abs(x - t); if (d < bestD) { bestD = d; k = j } })
    if (k < 0 || bestD > 3 * 3600_000) return
    const depth = (h.snow_depth as unknown[] | undefined)?.[k]
    if (typeof depth !== 'number' || !Number.isFinite(depth)) return
    let fresh = 0
    const fall = (h.snowfall as unknown[] | undefined) ?? []
    times.forEach((x, j) => { const v = fall[j]; if (x > t - 24 * 3600_000 && x <= t && typeof v === 'number') fresh += v })
    out.push({ elevM: Number((entry as { elevation?: number }).elevation ?? elevs[i] ?? 0), depthCm: depth * 100, fresh24hCm: Math.round(fresh * 10) / 10 })
  })
  return out
}
