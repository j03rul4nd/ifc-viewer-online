// ─── What a model tells about who asked for it ───────────────────────────────
// Read from the text of the file, on the computer of the person and in a moment:
// the groups of data it carries, its classification, its map and what is built.
// Nothing here is sent anywhere, and nothing is guessed that the file does not say.

import { findBytes } from '../../workspace/round/facts'

export type Work = 'building' | 'rail' | 'road' | 'bridge'
export interface Clues {
  /** Names of the groups of data, without the standard ones that every program writes. */
  sets: string[]
  systems: string[]
  /** ISO country of its map or of its place, only when it can be of no other. */
  country?: string
  work?: Work
}
export const NO_CLUES: Clues = { sets: [], systems: [] }

const latin1 = new TextDecoder('latin1')
/** Different names kept, lines read of each kind, and how far a line is looked at. */
const NAMES = 80, LINES = 4000, LINE = 700
/** Of a big file, its beginning and its end say enough. */
const SIDE = 24 * 1024 * 1024

/** What every program writes says nothing about who asked. */
export const standardSet = (name: string): boolean => /^(pset_|qto_|basequantities$|epset_|ac_pset|autodesk|revit|identity data$|constraints$|dimensions$|other$|phasing$|graphics$|text$|general$|structural$|materials and finishes$|construction$|ifc parameters$|analytical|archicad|allplan|tekla|component$|component_|cobie_(?!buildingcommon_uk))/i.test(name.trim())

/** Maps of one country only. A zone that several share says nothing, so it is not here. */
const MAPS: Array<[RegExp, string]> = [
  [/^(27700|7405)$/, 'GB'], [/^(28992|7415)$/, 'NL'], [/^(31370|3812|6190)$/, 'BE'], [/^(2056|21781)$/, 'CH'], [/^(2154|39(4[2-9]|50)|5698)$/, 'FR'], [/^(3125[4-9]|31287)$/, 'AT'], [/^(3146[6-9]|4647|555[4-6])$/, 'DE'],
  [/^(2180|217[6-9])$/, 'PL'], [/^(300[6-9]|301[0-8]|5845)$/, 'SE'], [/^(3067|387[3-9]|388[0-5]|2393|3903)$/, 'FI'], [/^(510[5-9]|511\d|512\d|5130|597[2-6])$/, 'NO'], [/^(2039|6991)$/, 'IL'], [/^3763$/, 'PT'], [/^(3003|3004|670[78]|7791|7792)$/, 'IT'],
  [/^(2157|29902|29903)$/, 'IE'], [/^2100$/, 'GR'], [/^23700$/, 'HU'], [/^3844$/, 'RO'], [/^3765$/, 'HR'], [/^(3794|3912)$/, 'SI'], [/^(2062|408[23])$/, 'ES'],
  [/^2193$/, 'NZ'], [/^3414$/, 'SG'], [/^2326$/, 'HK'], [/^66(69|7\d|8[0-7])$/, 'JP'], [/^78(4[6-9]|5\d)$/, 'AU'],
]
export const countryOfMap = (epsg: string): string | undefined => MAPS.find(([re]) => re.test(epsg))?.[1]
/** South, west, north, east: places well inside one country, for the maps that several share. Near a border there is no answer. */
const INSIDE: Array<[number, number, number, number, string]> = [
  [36.1, -6.7, 43.2, -1.9, 'ES'], [37.4, -1.9, 42.3, -0.1, 'ES'], [40.5, -0.1, 42.3, 3.3, 'ES'], [38.6, 1.1, 40.1, 4.4, 'ES'], [27.6, -18.2, 29.5, -13.4, 'ES'], [37, -9.5, 41.8, -8.3, 'PT'],
  [43.7, -1, 48.8, 5.8, 'FR'], [48.8, -1, 49.4, 5, 'FR'], [47.9, 8, 54.7, 11.9, 'DE'], [51.1, 11.9, 54, 14, 'DE'], [50.4, 6.4, 51.7, 8, 'DE'],
  [44, 8, 45.7, 12, 'IT'], [40.7, 10, 43.8, 14.5, 'IT'], [36.6, 13.3, 40.7, 18.5, 'IT'], [55, 8.2, 57.7, 12.4, 'DK'], [55.4, 12.4, 55.9, 12.66, 'DK'], [51.1, 15.2, 54.3, 22.5, 'PL'], [49.9, 19.2, 51.1, 22.5, 'PL'],
]
export const countryAt = (lat: number, lon: number): string | undefined => INSIDE.find(([s, w, n, e]) => lat >= s && lat <= n && lon >= w && lon <= e)?.[4]
/** "(40,25,3,120000)": degrees, minutes, seconds and millionths, with the sign in all of them. */
function degrees(s: string | undefined): number | undefined {
  const m = /^\(([-\d.,\s]+)\)$/.exec(s ?? ''), v = m?.[1].split(',').map(Number)
  if (!v || v.length < 2 || v.some((x) => !Number.isFinite(x))) return undefined
  return v[0] + v[1] / 60 + (v[2] ?? 0) / 3600 + (v[3] ?? 0) / 3.6e9
}

function unescape(s: string): string {
  return s.replace(/''/g, "'").replace(/\\X2\\([0-9A-F]+)\\X0\\/gi, (_, h: string) => (h.match(/.{4}/g) ?? []).map((x) => String.fromCharCode(parseInt(x, 16))).join('')).replace(/\\X\\([0-9A-F]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))).trim()
}

/** The text between the quotes of a line that begins at `at`, in order; an empty place counts. */
function args(b: Uint8Array, at: number): string[] {
  const line = latin1.decode(b.subarray(at, Math.min(b.length, at + LINE))), out: string[] = [], open = line.indexOf('(')
  if (open < 0) return out
  for (const m of line.slice(open + 1).matchAll(/\s*('(?:[^']|'')*'|[^,()']*(?:\([^)]*\))?)\s*([,)]|$)/g)) { out.push(m[1].startsWith("'") ? unescape(m[1].slice(1, -1)) : m[1].trim()); if (m[2] !== ',' || out.length > 14) break }
  return out
}

/** Every line of a class in this piece, up to a limit. `class` with its bracket, so IFCSITE is not IFCSITETYPE. */
function* lines(b: Uint8Array, word: string): Generator<string[]> {
  let n = 0
  for (let at = findBytes(b, word); at >= 0 && n < LINES; at = findBytes(b, word, at + word.length)) { const c = b[at - 1]; if (c === 61 || c === 32) { n++; yield args(b, at) } }
}
const has = (parts: Uint8Array[], word: string): boolean => parts.some((b) => findBytes(b, word) >= 0)

export function cluesOf(bytes: Uint8Array): Clues {
  const parts = bytes.length <= SIDE * 2 ? [bytes] : [bytes.subarray(0, SIDE), bytes.subarray(bytes.length - SIDE)]
  const sets = new Map<string, number>(), systems = new Set<string>(), countries = new Set<string>()
  for (const b of parts) {
    // GlobalId, OwnerHistory, Name
    for (const a of lines(b, 'IFCPROPERTYSET(')) if (a[2] && !standardSet(a[2]) && (sets.has(a[2]) || sets.size < NAMES)) sets.set(a[2], (sets.get(a[2]) ?? 0) + 1)
    // Source, Edition, EditionDate, Name
    for (const a of lines(b, 'IFCCLASSIFICATION(')) if (a[3] && systems.size < 12) systems.add(a[3])
    for (const a of lines(b, 'IFCPROJECTEDCRS(')) { const c = countryOfMap(/(\d{4,5})(?!.*\d)/.exec(a[0] ?? '')?.[1] ?? ''); if (c) countries.add(c) }
  }
  if (!countries.size) for (const b of parts) for (const a of lines(b, 'IFCSITE(')) { const lat = degrees(a[9]), lon = degrees(a[10]), c = lat !== undefined && lon !== undefined ? countryAt(lat, lon) : undefined; if (c) countries.add(c) }
  const work: Work | undefined = has(parts, 'IFCRAILWAY(') || has(parts, 'IFCRAIL(') ? 'rail' : has(parts, 'IFCROAD(') || has(parts, 'IFCPAVEMENT(') ? 'road' : has(parts, 'IFCBRIDGE(') ? 'bridge' : has(parts, 'IFCALIGNMENT(') ? undefined : has(parts, 'IFCSPACE(') || has(parts, 'IFCDOOR(') || has(parts, 'IFCWINDOW(') ? 'building' : undefined
  return { sets: [...sets].sort((a, b) => b[1] - a[1]).map(([n]) => n), systems: [...systems], ...(countries.size === 1 ? { country: [...countries][0] } : {}), ...(work ? { work } : {}) }
}

/** Of several files of one project. Two countries that disagree say nothing. */
export function joinClues(l: readonly Clues[]): Clues {
  const one = <T,>(x: Array<T | undefined>): T | undefined => { const s = new Set(x.filter((v): v is T => v !== undefined)); return s.size === 1 ? [...s][0] : undefined }
  const country = one(l.map((c) => c.country)), work = one(l.map((c) => c.work))
  return { sets: [...new Set(l.flatMap((c) => c.sets))].slice(0, NAMES), systems: [...new Set(l.flatMap((c) => c.systems))], ...(country ? { country } : {}), ...(work ? { work } : {}) }
}
