// ─── trail-data ───────────────────────────────────────────────────────────────
// The paths of a mountain and the routes that follow them, read from the district's own
// reply: footpaths, forest tracks, bike trails, ski-tour lines, and the named routes
// (`type=route`, hiking, foot, ski) they belong to.
//
// What the ground is made of, how wide it is and how well it is seen come from the tags
// when somebody mapped them; what nobody said is typical of its kind and says so
// (`estimated`). Pure: runs in the buildings worker.

import type { LonLat } from '../ski/ski-data'

/** What one walks on. */
export type TrailGround = 'earth' | 'gravel' | 'grass' | 'rock' | 'wood' | 'paved' | 'snow'

export interface Trail {
  id: string
  name: string | null
  line: LonLat[]
  /** `ski`: a route over the snow with nothing under it in summer. */
  way: 'path' | 'track' | 'steps' | 'ski'
  ground: TrailGround
  widthM: number
  /** 0..1, how plainly it is seen on the ground (`trail_visibility`, `tracktype`). */
  seen: number
  /** People go up it on skis or snowshoes in winter, by its tags. */
  winterUse: 'none' | 'feet' | 'skis'
  bridge: boolean
  /** What the map does not say and this module typed in: 'width', 'ground'. */
  estimated: Array<'width' | 'ground'>
  /** Index in `routes`, or null. */
  route: number | null
}

export interface TrailRoute {
  id: string
  name: string | null
  ref: string | null
  kind: 'hiking' | 'ski'
  /** Its own colour when mapped (`colour`, `osmc:symbol`), sRGB hex. */
  color: string | null
}

export interface TrailSet { trails: Trail[]; routes: TrailRoute[] }

interface El {
  type?: string; id?: number | string; tags?: Record<string, string>
  geometry?: Array<{ lat: number; lon: number } | null>
  members?: Array<{ type?: string; ref?: number; geometry?: Array<{ lat: number; lon: number } | null> }>
}

/** Nothing under a mountain this low is a mountain path: it is a park's. Metres above the sea. */
const MIN_PEAK_M = 400

/**
 * The part of the one query that brings the paths. They hang off what makes a place a
 * mountain (runs already found in `.piste`, or a peak with its height mapped), so a city
 * finds two empty sets and pays nothing. Sized from the fullest box measured, a bike park
 * in Hokkaido: 184 ways, 8 relations. A route comes as the list of its ways and without its
 * own shape, which can cross a country.
 */
export function trailQueryParts(far: string, cap: number): string {
  const n = (share: number): number => Math.max(1, Math.round(cap * share))
  return `node["natural"~"^(peak|volcano)$"]["ele"](${far})(if:number(t["ele"])>${MIN_PEAK_M})->.top;`
    + `(way["highway"~"^(path|track|bridleway)$"](${far})(around.piste:1500);way["highway"~"^(path|track|bridleway)$"](${far})(around.top:3500);`
    + `way["highway"~"^(footway|steps)$"]["sac_scale"](${far})(around.top:3500);)->.trail;`
    + `.trail out geom ${n(0.32)};.top out ${n(0.02)};`
    + `relation["type"="route"]["route"~"^(hiking|foot|ski)$"](bw.trail);out body ${n(0.02)};`
}

const NAMED: Record<string, string> = {
  red: '#cf2e2e', blue: '#1f62c4', green: '#2b8a3e', yellow: '#e0a800', orange: '#e8650a', purple: '#7a3fb5', // theme-allow-color: signs in the 3D scene
  brown: '#8a5a2b', black: '#26282b', white: '#f2f2f2', gray: '#7a7f86', pink: '#d6428a', violet: '#7a3fb5', // theme-allow-color: signs in the 3D scene
}

function routeColor(t: Record<string, string>): string | null {
  for (const raw of [t.colour, t.color, t['osmc:symbol']?.split(':')[0]]) {
    const v = raw?.trim().toLowerCase()
    if (!v) continue
    if (/^#[0-9a-f]{6}$/.test(v)) return v
    if (/^#[0-9a-f]{3}$/.test(v)) return `#${[...v.slice(1)].map((c) => c + c).join('')}`
    if (NAMED[v]) return NAMED[v]
  }
  return null
}

function num(v: string | undefined): number | null {
  const n = v === undefined ? NaN : parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

const GROUND: Record<string, TrailGround> = {
  dirt: 'earth', earth: 'earth', ground: 'earth', mud: 'earth', unpaved: 'earth', compacted: 'gravel', gravel: 'gravel', fine_gravel: 'gravel',
  pebblestone: 'gravel', sand: 'gravel', grass: 'grass', rock: 'rock', stone: 'rock', scree: 'rock', wood: 'wood', woodchips: 'earth', metal: 'wood',
  paved: 'paved', asphalt: 'paved', concrete: 'paved', paving_stones: 'paved', sett: 'paved', cobblestone: 'paved',
}

const SEEN: Record<string, number> = { excellent: 1, good: 0.95, intermediate: 0.75, bad: 0.5, horrible: 0.32, no: 0.18 }

const no = (v: string | undefined): boolean => v === undefined || v === 'no'

/** One mapped way as a trail, or null when it is not a mountain's: a street, a private yard, a tunnel. */
export function trailOf(id: string, t: Record<string, string>, line: LonLat[]): Trail | null {
  if (line.length < 2 || !no(t.tunnel) || !no(t.abandoned) || !no(t.disused) || t.area === 'yes' || !no(t.indoor)) return null
  const use = (t['piste:type'] ?? '').split(';')
  const skis = use.includes('skitour'), feet = use.includes('hike') || t.snowshoe === 'yes'
  const hw = t.highway
  const known = hw === 'path' || hw === 'track' || hw === 'bridleway' || ((hw === 'footway' || hw === 'steps') && t.sac_scale !== undefined)
  if (!known && !skis && !feet) return null
  const name = t.name ?? t['piste:name'] ?? null
  if (!known) return { id, name, line, way: 'ski', ground: 'snow', widthM: 1, seen: 1, winterUse: skis ? 'skis' : 'feet', bridge: false, estimated: ['width'], route: null }
  const estimated: Trail['estimated'] = []
  const way = hw === 'track' ? 'track' as const : hw === 'steps' ? 'steps' as const : 'path' as const
  let widthM = num(t.width)
  if (widthM === null) { widthM = way === 'track' ? 2.8 : hw === 'bridleway' ? 1.6 : 0.9; estimated.push('width') }
  let ground = GROUND[(t.surface ?? '').split(';')[0]]
  if (!ground) {
    estimated.push('ground')
    const grade = Number((t.tracktype ?? '').replace('grade', ''))
    // The harder the path, the more of it is stone.
    ground = grade === 1 ? 'paved' : grade === 2 ? 'gravel' : grade >= 4 ? 'grass' : /alpine|demanding_mountain/.test(t.sac_scale ?? '') ? 'rock' : 'earth'
  }
  return {
    id, name, line, way, ground, widthM: Math.min(6, Math.max(0.5, widthM)),
    seen: SEEN[t.trail_visibility ?? ''] ?? (t.tracktype === 'grade5' ? 0.6 : 0.95),
    winterUse: skis ? 'skis' : feet || t.winter_service === 'yes' ? 'feet' : 'none',
    bridge: !no(t.bridge), estimated, route: null,
  }
}

/** Every trail and route of a reply. A place with no mountain in it has none (see `trailQueryParts`). */
export function extractTrails(json: unknown): TrailSet {
  const elements = (json as { elements?: El[] })?.elements
  const trails = new Map<string, Trail>(), routes: TrailRoute[] = [], seen = new Set<string>()
  if (!Array.isArray(elements)) return { trails: [], routes }
  for (const e of elements) {
    const id = `w${e.id}`
    if (e.type !== 'way' || !e.tags || trails.has(id)) continue
    if (!e.tags.highway && !e.tags['piste:type']) continue
    const line = (e.geometry ?? []).filter((p): p is { lat: number; lon: number } => !!p).map((p): LonLat => [p.lon, p.lat])
    const trail = trailOf(id, e.tags, line)
    if (trail) trails.set(id, trail)
  }
  // A long route is asked for by what crosses the box; where two share a path, the first one drawn keeps it.
  for (const e of elements) {
    const t = e.tags, id = `r${e.id}`
    if (e.type !== 'relation' || !t || seen.has(id) || !/^(hiking|foot|ski|piste)$/.test(t.route ?? '')) continue
    seen.add(id)
    const at = routes.length
    let used = false
    for (const m of e.members ?? []) {
      const trail = m.type === 'way' ? trails.get(`w${m.ref}`) : undefined
      if (!trail) continue
      used = true
      if (trail.route === null) trail.route = at
      if (t.route === 'ski' && trail.winterUse === 'none') trail.winterUse = 'skis'
    }
    if (used) routes.push({ id, name: t.name ?? null, ref: t.ref ?? null, kind: t.route === 'ski' || t.route === 'piste' ? 'ski' : 'hiking', color: routeColor(t) })
  }
  return { trails: [...trails.values()], routes }
}

/** Is this a mountain with paths, whether or not anybody skis there? `peaks`: metres above the sea. */
export function isTrailMountain(set: TrailSet | undefined, peaks: ReadonlyArray<{ ele: number }>): boolean {
  return !!set && set.trails.length > 0 && peaks.some((p) => p.ele > MIN_PEAK_M)
}
