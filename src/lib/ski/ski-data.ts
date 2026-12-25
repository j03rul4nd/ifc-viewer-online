// ─── ski-data ─────────────────────────────────────────────────────────────────
// Read the ski-area snapshot (scripts/ski/openskidata-snapshot.mjs) into plain
// typed records: runs, lifts and peaks, each in WGS84 lon/lat.
//
// Accepts both the snapshot's flat properties (difficulty, kind, ele) and the
// raw shapes the same data arrives in elsewhere — OSM tags (`piste:difficulty`,
// `aerialway`) and OpenSkiData exports (`difficulty`, `liftType`, `uses`) — so a
// fresher download from either source drops in without a converter.
//
// Pure: no three.js, no fetch.

export type LonLat = [number, number]

/** Piste difficulty, OSM `piste:difficulty` vocabulary. */
export type SkiDifficulty = 'novice' | 'easy' | 'intermediate' | 'advanced' | 'expert' | 'freeride' | 'extreme' | 'unknown'

export const SKI_DIFFICULTIES: readonly SkiDifficulty[] = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'extreme', 'unknown']

export interface SkiRun {
  id: string
  name: string | null
  difficulty: SkiDifficulty
  ref: string | null
  /** One or more polylines (a MultiLineString keeps its parts). For an area: its outline. */
  lines: LonLat[][]
  /** Outer ring when the piste is mapped as an area (`area=yes`, its real width), else absent. */
  area?: LonLat[] | null
}

export interface SkiLift {
  id: string
  name: string | null
  /** OSM aerialway value: chair_lift, gondola, platter, drag_lift… */
  kind: string
  ref: string | null
  /** Vertices: bottom station, pylons, top station (the way's own nodes). */
  line: LonLat[]
  /** People per hour (`aerialway:capacity`). */
  capacity?: number | null
  /** Seats per chair / places per cabin (`aerialway:occupancy`). */
  occupancy?: number | null
  /** Chair with a weather hood (`aerialway:bubble`). */
  bubble?: boolean | null
  heating?: boolean | null
  /** Its grips let go of the rope in the stations (`aerialway:detachable`). */
  detachable?: boolean | null
  /** A carpet under a gallery (`covered`, `tunnel=building_passage`…). */
  covered?: boolean | null
  /** Ride time, minutes (`aerialway:duration`). */
  durationMin?: number | null
  /** Indices into `line` that are mapped pylons; null/absent = unknown. */
  pylons?: number[] | null
  /** Vertices that are intermediate stations. */
  mid?: number[] | null
}

/** Non-groomed and special pistes, drawn apart from the downhill ribbons. */
export type SkiOffPisteKind = 'freeride' | 'skitour' | 'nordic' | 'sled' | 'snow_park'
export const SKI_OFFPISTE_KINDS: readonly SkiOffPisteKind[] = ['freeride', 'skitour', 'nordic', 'sled', 'snow_park']

export interface SkiOffPiste {
  id: string
  name: string | null
  kind: SkiOffPisteKind
  lines: LonLat[][]
  /** Outer ring when mapped as an area (snow parks), else null. */
  area: LonLat[] | null
}

export interface SkiStation {
  id: string
  name: string | null
  /** A mapped station node, or a building footprint next to one. */
  kind: 'station' | 'station_building'
  at: LonLat
  footprint: LonLat[] | null
  /** Mapped height, metres (from `height` or `building:levels`), else null. */
  heightM: number | null
}

export type SkiPoiKind = 'restaurant' | 'cafe' | 'alpine_hut' | 'ski_school' | 'ski_rental' | 'parking' | 'lake' | 'snow_cannon'
export const SKI_POI_KINDS: readonly SkiPoiKind[] = ['restaurant', 'cafe', 'alpine_hut', 'ski_school', 'ski_rental', 'parking', 'lake', 'snow_cannon']

export interface SkiPoi {
  id: string
  name: string | null
  kind: SkiPoiKind
  /** Label point (centroid for an area). */
  at: LonLat
  /** Building / car park / lake outline, else null. */
  footprint: LonLat[] | null
  ele: number | null
  levels: number | null
}

export interface SkiPeak {
  id: string
  name: string | null
  /** Surveyed elevation, metres. */
  ele: number
  at: LonLat
}

export interface SkiArea {
  runs: SkiRun[]
  lifts: SkiLift[]
  peaks: SkiPeak[]
  /** Layers of the extended snapshot (absent with an older snapshot). */
  offPiste?: SkiOffPiste[]
  stations?: SkiStation[]
  pois?: SkiPoi[]
}

/** Grandvalira box, [west, south, east, north] degrees (Pas de la Casa → Encamp). */
export const GRANDVALIRA_BBOX: readonly [number, number, number, number] = [1.55, 42.48, 1.8, 42.6]

/** Credit required by ODbL wherever the layer is shown. */
export const SKI_ATTRIBUTION = '© OpenStreetMap contributors (ODbL 1.0), via OpenSkiMap / OpenSkiData'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

function num(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v !== 'string') return null
  const n = parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function lonLat(v: unknown): LonLat | null {
  if (!Array.isArray(v) || v.length < 2) return null
  const lon = Number(v[0]); const lat = Number(v[1])
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  return [lon, lat]
}

function ringOf(geom: unknown): LonLat[] | null {
  if (!isObj(geom) || geom.type !== 'Polygon' || !Array.isArray(geom.coordinates) || !Array.isArray(geom.coordinates[0])) return null
  const r = (geom.coordinates[0] as unknown[]).map(lonLat).filter((p): p is LonLat => p !== null)
  return r.length >= 4 ? r : null
}

function pointOf(geom: unknown): LonLat | null {
  return isObj(geom) && geom.type === 'Point' ? lonLat(geom.coordinates) : null
}

/** Mean of a ring's distinct vertices (closing vertex dropped). */
export function ringCentre(ring: readonly LonLat[]): LonLat {
  const closedRing = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
  const n = closedRing ? ring.length - 1 : ring.length
  let x = 0; let y = 0
  for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1] }
  return [x / Math.max(1, n), y / Math.max(1, n)]
}

function linesOf(geom: unknown): LonLat[][] {
  if (!isObj(geom)) return []
  const toLine = (c: unknown): LonLat[] => (Array.isArray(c) ? c.map(lonLat).filter((p): p is LonLat => p !== null) : [])
  const parts = geom.type === 'LineString' ? [toLine(geom.coordinates)]
    : geom.type === 'MultiLineString' && Array.isArray(geom.coordinates) ? geom.coordinates.map(toLine)
      : []
  return parts.filter((l) => l.length >= 2)
}

/** Any spelling of a difficulty to the OSM vocabulary; anything else is 'unknown'. */
export function normalizeDifficulty(v: unknown): SkiDifficulty {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : ''
  return (SKI_DIFFICULTIES as readonly string[]).includes(s) ? s as SkiDifficulty : 'unknown'
}

function featuresOf(input: unknown): Array<Record<string, unknown>> {
  const v = typeof input === 'string' ? JSON.parse(input) as unknown : input
  if (!isObj(v) || !Array.isArray(v.features)) return []
  return v.features.filter(isObj)
}

function propsOf(f: Record<string, unknown>): Record<string, unknown> {
  return isObj(f.properties) ? f.properties : {}
}

function idOf(f: Record<string, unknown>, p: Record<string, unknown>, i: number, prefix: string): string {
  return str(p.id) ?? (typeof f.id === 'string' || typeof f.id === 'number' ? String(f.id) : `${prefix}-${i}`)
}

/** Downhill runs. Features whose `uses`/`piste:type` say something else are dropped. */
export function parseRuns(input: unknown): SkiRun[] {
  const out: SkiRun[] = []
  featuresOf(input).forEach((f, i) => {
    const p = propsOf(f)
    const type = str(p['piste:type'])
    if (type && type !== 'downhill') return
    if (Array.isArray(p.uses) && !p.uses.includes('downhill')) return
    const area = ringOf(f.geometry)
    const lines = area ? [area] : linesOf(f.geometry)
    if (!lines.length) return
    out.push({
      ...(area ? { area } : {}),
      id: idOf(f, p, i, 'run'),
      name: str(p.name) ?? str(p['piste:name']),
      difficulty: normalizeDifficulty(p.difficulty ?? p['piste:difficulty']),
      ref: str(p.ref) ?? str(p['piste:ref']),
      lines,
    })
  })
  return out
}

export function parseLifts(input: unknown): SkiLift[] {
  const out: SkiLift[] = []
  featuresOf(input).forEach((f, i) => {
    const p = propsOf(f)
    const kind = str(p.kind) ?? str(p.aerialway) ?? str(p.liftType)
    if (!kind || kind === 'pylon' || kind === 'station') return
    const lines = linesOf(f.geometry)
    if (!lines.length) return
    // A lift is one cable: the parts of a MultiLineString are joined in order.
    const line = lines.flat()
    const bool = (v: unknown): boolean | null => (v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null)
    const pylons = Array.isArray(p.pylons) && lines.length === 1
      ? p.pylons.map(Number).filter((k) => Number.isInteger(k) && k > 0 && k < line.length - 1)
      : null
    out.push({
      id: idOf(f, p, i, 'lift'), name: str(p.name), kind, ref: str(p.ref), line,
      capacity: num(p.capacity ?? p['aerialway:capacity']), occupancy: num(p.occupancy ?? p['aerialway:occupancy']),
      bubble: bool(p.bubble ?? p['aerialway:bubble']), heating: bool(p.heating ?? p['aerialway:heating']),
      detachable: bool(p.detachable ?? p['aerialway:detachable']), covered: bool(p.covered),
      durationMin: num(p.durationMin), pylons,
    })
  })
  return out
}

export function parsePeaks(input: unknown): SkiPeak[] {
  const out: SkiPeak[] = []
  featuresOf(input).forEach((f, i) => {
    const p = propsOf(f)
    const g = f.geometry
    const at = isObj(g) && g.type === 'Point' ? lonLat(g.coordinates) : null
    const ele = num(p.ele)
    if (!at || ele === null) return
    out.push({ id: idOf(f, p, i, 'peak'), name: str(p.name), ele, at })
  })
  return out.sort((a, b) => b.ele - a.ele)
}

export function parseOffPiste(input: unknown): SkiOffPiste[] {
  const out: SkiOffPiste[] = []
  featuresOf(input).forEach((f, i) => {
    const p = propsOf(f)
    const raw = str(p.kind) ?? str(p['piste:type'])
    const diff = normalizeDifficulty(p.difficulty ?? p['piste:difficulty'])
    const kind: SkiOffPisteKind | null = (SKI_OFFPISTE_KINDS as readonly string[]).includes(raw ?? '') ? raw as SkiOffPisteKind
      : raw === 'downhill' && (diff === 'freeride' || diff === 'extreme') ? 'freeride' : null
    if (!kind) return
    const area = ringOf(f.geometry)
    const lines = area ? [area] : linesOf(f.geometry)
    if (!lines.length) return
    out.push({ id: idOf(f, p, i, 'off'), name: str(p.name) ?? str(p['piste:name']), kind, lines, area })
  })
  return out
}

export function parseStations(input: unknown): SkiStation[] {
  const out: SkiStation[] = []
  featuresOf(input).forEach((f, i) => {
    const p = propsOf(f)
    const footprint = ringOf(f.geometry)
    const at = footprint ? ringCentre(footprint) : pointOf(f.geometry)
    if (!at) return
    const levels = num(p.levels)
    out.push({
      id: idOf(f, p, i, 'station'), name: str(p.name), kind: footprint ? 'station_building' : 'station', at, footprint,
      heightM: num(p.height) ?? (levels !== null ? levels * 3.2 : null),
    })
  })
  return out
}

export function parsePois(input: unknown): SkiPoi[] {
  const out: SkiPoi[] = []
  featuresOf(input).forEach((f, i) => {
    const p = propsOf(f)
    const kind = str(p.kind)
    if (!kind || !(SKI_POI_KINDS as readonly string[]).includes(kind)) return
    const footprint = ringOf(f.geometry)
    const at = lonLat(p.at) ?? (footprint ? ringCentre(footprint) : pointOf(f.geometry))
    if (!at) return
    out.push({ id: idOf(f, p, i, 'poi'), name: str(p.name), kind: kind as SkiPoiKind, at, footprint, ele: num(p.ele), levels: num(p.levels) })
  })
  return out
}

function inBox(p: LonLat, b: readonly [number, number, number, number]): boolean {
  return p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3]
}

/** Keep what touches the box: a run or lift with any vertex inside, a peak inside. */
export function filterToBox(area: SkiArea, box: readonly [number, number, number, number]): SkiArea {
  return {
    runs: area.runs.filter((r) => r.lines.some((l) => l.some((p) => inBox(p, box)))),
    lifts: area.lifts.filter((l) => l.line.some((p) => inBox(p, box))),
    peaks: area.peaks.filter((p) => inBox(p.at, box)),
    offPiste: area.offPiste?.filter((r) => r.lines.some((l) => l.some((p) => inBox(p, box)))),
    stations: area.stations?.filter((s) => inBox(s.at, box)),
    pois: area.pois?.filter((p) => inBox(p.at, box)),
  }
}

/** Great-circle-free length on a local plane, metres — fine at resort scale. */
export function lineLengthM(line: readonly LonLat[]): number {
  let m = 0
  for (let i = 1; i < line.length; i++) {
    const [lon0, lat0] = line[i - 1]; const [lon1, lat1] = line[i]
    const kx = 111_320 * Math.cos(((lat0 + lat1) / 2) * Math.PI / 180)
    m += Math.hypot((lon1 - lon0) * kx, (lat1 - lat0) * 110_574)
  }
  return m
}

/** The three snapshot files parsed together. */
export function parseSkiArea(
  runs: unknown, lifts: unknown, peaks: unknown,
  extra: { offPiste?: unknown; stations?: unknown; pois?: unknown } = {},
): SkiArea {
  // Freeride routes may sit in the runs file (difficulty freeride): they join the off-piste set.
  const all = parseRuns(runs)
  const isFree = (r: SkiRun) => r.difficulty === 'freeride' || r.difficulty === 'extreme'
  const freeride: SkiOffPiste[] = all.filter(isFree).map((r) => ({ id: r.id, name: r.name, kind: 'freeride', lines: r.lines, area: r.area ?? null }))
  return {
    runs: all.filter((r) => !isFree(r)), lifts: parseLifts(lifts), peaks: parsePeaks(peaks),
    offPiste: [...freeride, ...(extra.offPiste ? parseOffPiste(extra.offPiste) : [])],
    stations: extra.stations ? parseStations(extra.stations) : [],
    pois: extra.pois ? parsePois(extra.pois) : [],
  }
}

export const GRANDVALIRA_FILES = {
  runs: '/models/ski/grandvalira-runs.geojson',
  lifts: '/models/ski/grandvalira-lifts.geojson',
  peaks: '/models/ski/grandvalira-peaks.geojson',
  offPiste: '/models/ski/grandvalira-offpiste.geojson',
  stations: '/models/ski/grandvalira-stations.geojson',
  pois: '/models/ski/grandvalira-pois.geojson',
} as const

/** Fetch and parse the Grandvalira snapshot (same origin, static files). */
export async function loadGrandvalira(fetchFn: typeof fetch = fetch): Promise<SkiArea> {
  const get = async (url: string): Promise<unknown> => {
    const res = await fetchFn(url)
    if (!res.ok) throw new Error(`ski: ${url} answered ${res.status}`)
    return res.json()
  }
  // The extended layers are optional: a missing file leaves them empty.
  const opt = (url: string): Promise<unknown> => get(url).catch(() => null)
  const [r, l, p, o, s, q] = await Promise.all([
    get(GRANDVALIRA_FILES.runs), get(GRANDVALIRA_FILES.lifts), get(GRANDVALIRA_FILES.peaks),
    opt(GRANDVALIRA_FILES.offPiste), opt(GRANDVALIRA_FILES.stations), opt(GRANDVALIRA_FILES.pois),
  ])
  return parseSkiArea(r, l, p, { offPiste: o, stations: s, pois: q })
}
