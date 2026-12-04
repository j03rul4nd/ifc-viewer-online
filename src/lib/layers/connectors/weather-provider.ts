// ─── weather-provider ─────────────────────────────────────────────────────────
// Provider-agnostic mountain weather for a ski twin. A provider answers point +
// altitude queries; Open-Meteo is one implementation (free tier = demo only), a
// commercial key or another source swaps in behind the same interface.

export interface WeatherQuery {
  lat: number
  lon: number
  /** Metres above sea level; providers downscale to this altitude. */
  elevation: number
}

export interface WeatherSample {
  /** ISO 8601 time of the sample (UTC). */
  time: string
  /** Snow depth on the ground, metres. */
  snowDepthM: number | null
  /** Snowfall in the hour, centimetres. */
  snowfallCm: number | null
  /** 0 °C isotherm altitude, metres. */
  freezingLevelM: number | null
  /** Wind speed at altitude (≈80 m above ground), km/h. */
  windKmh: number | null
  temperatureC: number | null
}

export interface WeatherProvider {
  /** Stable id, e.g. 'open-meteo', 'open-meteo-commercial', 'meteoblue'. */
  readonly id: string
  /** Attribution the data licence requires. */
  readonly attribution: string
  /** Hourly samples for the next `hours` hours. */
  forecast(q: WeatherQuery, hours?: number): Promise<WeatherSample[]>
  /** Optional batch: one request for many points, results in the same order. */
  forecastMany?(qs: WeatherQuery[], hours?: number): Promise<WeatherSample[][]>
}
