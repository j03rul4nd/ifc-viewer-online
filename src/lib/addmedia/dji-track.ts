// ─── DJI flight track: SRT sidecar and embedded XMP ──────────────────────────
// Pure parsers. DJI drones write a .SRT subtitle next to each clip with one
// cue per frame or second. Two layouts are common:
//   new (Mini/Air 2S/Mavic 3): "[latitude: 41.40363] [longitude: 2.17436] [rel_alt: 52.100 abs_alt: 120.4]"
//   old (Phantom 4/Mavic Pro): "GPS(2.17436,41.40363,20) BAROMETER:52.1"
// Photos and some clips carry XMP with drone-dji:GpsLatitude/GpsLongitude.

export interface TrackPoint {
  /** Seconds from the clip start. */
  t: number
  lat: number
  lon: number
  /** Metres: relative (take-off) altitude when present, else absolute, else null. */
  alt: number | null
}

const TIME = /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->/

function seconds(m: RegExpMatchArray): number {
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000
}

function valid(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0)
}

/** Parse a DJI .SRT. Cues without a usable position are skipped. */
export function parseDjiSrt(text: string): TrackPoint[] {
  const out: TrackPoint[] = []
  const cues = text.replace(/\r/g, '').split(/\n\s*\n/)
  for (const cue of cues) {
    const tm = cue.match(TIME)
    const t = tm ? seconds(tm) : out.length
    let lat = NaN, lon = NaN, alt: number | null = null
    const la = cue.match(/latitude\s*:\s*(-?\d+(?:\.\d+)?)/i)
    const lo = cue.match(/longitude\s*:\s*(-?\d+(?:\.\d+)?)/i)
    if (la && lo) {
      lat = Number(la[1]); lon = Number(lo[1])
      const rel = cue.match(/rel_alt\s*:\s*(-?\d+(?:\.\d+)?)/i)
      const abs = cue.match(/abs_alt\s*:\s*(-?\d+(?:\.\d+)?)/i)
      alt = rel ? Number(rel[1]) : abs ? Number(abs[1]) : null
    } else {
      const g = cue.match(/GPS\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(?:,\s*(-?\d+(?:\.\d+)?))?/i)
      if (g) {
        lon = Number(g[1]); lat = Number(g[2])
        const baro = cue.match(/BAROMETER\s*:\s*(-?\d+(?:\.\d+)?)/i)
        alt = baro ? Number(baro[1]) : g[3] !== undefined ? Number(g[3]) : null
      }
    }
    if (valid(lat, lon)) out.push({ t, lat, lon, alt })
  }
  return out
}

/** Position from DJI XMP (attribute or element form). Null when absent. */
export function parseDjiXmp(text: string): { lat: number; lon: number; alt: number | null } | null {
  const pick = (name: string): number => {
    const m = text.match(new RegExp(`drone-dji:${name}\\s*=\\s*"([^"]+)"`, 'i'))
      ?? text.match(new RegExp(`<drone-dji:${name}>([^<]+)</drone-dji:${name}>`, 'i'))
    return m ? Number(m[1]) : NaN
  }
  const lat = pick('GpsLatitude'), lon = pick('GpsLongitude') || pick('GpsLongtitude')
  if (!valid(lat, lon)) return null
  const rel = pick('RelativeAltitude')
  const abs = pick('AbsoluteAltitude')
  return { lat, lon, alt: Number.isFinite(rel) ? rel : Number.isFinite(abs) ? abs : null }
}

/** Where the clip starts and its rough extent, for placing it on the map. */
export function trackSummary(track: readonly TrackPoint[]): { start: TrackPoint; centre: { lat: number; lon: number }; durationS: number } | null {
  if (track.length === 0) return null
  let lat = 0, lon = 0
  for (const p of track) { lat += p.lat; lon += p.lon }
  return {
    start: track[0],
    centre: { lat: lat / track.length, lon: lon / track.length },
    durationS: track[track.length - 1].t - track[0].t,
  }
}

/** Read the first `bytes` of a video and look for DJI XMP. */
export async function readXmpFromVideo(file: Blob, bytes = 512 * 1024): Promise<ReturnType<typeof parseDjiXmp>> {
  try {
    const head = await file.slice(0, bytes).text()
    return parseDjiXmp(head)
  } catch { return null }
}
