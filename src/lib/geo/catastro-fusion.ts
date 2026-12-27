// ─── Catastro fusion: OSM + Catastro + Overture elements → one building each ──
// PURE and worker-safe. Runs in geo-buildings.worker.ts BEFORE parseOsmFeatures,
// on the raw Overpass elements, so every downstream stage (height prior, grain,
// audit, suppression) treats a fused building exactly like any other.
// See T-353 §4 F2 / D-353.
//
//  1. Every OSM building element, every Overture pseudo-way and every Catastro
//     building becomes a BuildingCandidate.
//  2. conflateBuildings groups them and picks a winner per attribute.
//  3. OSM elements are NEVER dropped. Catastro / Overture candidates that lost
//     the geometry to another member of their group are dropped (that is the
//     de-duplication). Catastro buildings no one else has become pseudo-ways.
//  4. The winning attributes are written onto the winner's tags — the height
//     as `height` + `_src:height=catastro`, so buildings.ts resolves it as
//     source 'catastro' — and the per-attribute provenance is returned keyed
//     by feature id, to be applied after parsing (`applyFusionProvenance`).

import { DATA_SOURCE_TAG } from './buildings'
import { conflateBuildings, type BuildingCandidate, type SourceIndex } from './building-conflation'
import { CATASTRO_STOREY_M, type CatastroBuilding } from './catastro-buildings'
import type { LatLonPoint, OsmFeature } from './osm-features'
import { HEIGHT_SOURCE_TAG, OVERTURE_RELEASE_TAG } from './overture-footprints'
import type { FeatureProvenance } from './provenance'
import { houseVolumes, isLoneHouse, VILLA_TAG, type HouseVolume } from './villas'

/** The Overpass-way shape every injected footprint takes (see the worker). */
export interface PseudoWay {
  type: 'way'
  id: string
  tags: Record<string, string>
  geometry: Array<{ lat: number; lon: number }>
}

/** Tag holding the INSPIRE currentUse code on the winner. Not an OSM key. */
export const CATASTRO_USE_TAG = '_catastro:use'
/** Tag holding the cadastral reference of a fused building. */
export const CATASTRO_REF_TAG = '_catastro:ref'

interface RawEl {
  type?: string
  id?: number | string
  tags?: Record<string, string>
  geometry?: Array<{ lat: number; lon: number } | null>
  members?: Array<{ role?: string; geometry?: Array<{ lat: number; lon: number } | null> }>
}

export interface CatastroFusionInput {
  /** Overpass elements; building tags are MUTATED with the fused attributes. */
  elements: readonly unknown[]
  /** Overture footprints already de-duplicated against OSM. */
  overture: readonly PseudoWay[]
  catastro: readonly CatastroBuilding[]
  /** Provenance-table index of each source. */
  sources: SourceIndex
  /** Refuses a Catastro-only footprint, e.g. one inside the model's plan. */
  keep?: (ring: ReadonlyArray<LatLonPoint>) => boolean
}

export interface CatastroFusionResult {
  /** Overture survivors plus Catastro-only buildings, as pseudo-ways. */
  extra: PseudoWay[]
  /** Per-feature provenance (attrs, xf, cls), keyed by element key (`w123`, `r9`, `wcat-…`). */
  prov: Map<string, FeatureProvenance>
  /** Catastro buildings added as their own footprint. */
  catastroOnly: number
  /** Catastro buildings fused into an OSM / Overture building. */
  catastroFused: number
}

const clean = (g: RawEl['geometry']): LatLonPoint[] =>
  (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon))

function num(v: string | undefined): number | undefined {
  if (v === undefined) return undefined
  const n = Number.parseFloat(v)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

function ringOf(el: RawEl): LatLonPoint[] | null {
  if (el.type === 'relation') {
    let best: LatLonPoint[] | null = null
    for (const m of el.members ?? []) {
      if (m.role !== 'outer') continue
      const r = clean(m.geometry)
      if (r.length >= 3 && (!best || r.length > best.length)) best = r
    }
    return best
  }
  const r = clean(el.geometry)
  return r.length >= 3 ? r : null
}

/** The OSM `building=*` value closest to an INSPIRE currentUse code. */
export function buildingTagForUse(use: string | undefined): string {
  if (!use) return 'yes'
  if (use.startsWith('1_')) return 'residential'
  if (use.startsWith('2_')) return 'farm_auxiliary'
  if (use.startsWith('3_')) return 'industrial'
  if (use === '4_1_office') return 'office'
  if (use === '4_2_retail') return 'retail'
  if (use === '4_3_publicServices') return 'public'
  return 'yes'
}

const elKey = (el: RawEl): string => `${el.type === 'relation' ? 'r' : 'w'}${el.id}`
const fmt = (m: number): string => String(Math.round(m * 10) / 10)

export function fuseCatastro(input: CatastroFusionInput): CatastroFusionResult {
  const { sources } = input
  const candidates: BuildingCandidate[] = []
  /** Candidate id → the tag set to write into, and the element key. */
  const target = new Map<string, { tags: Record<string, string>; key: string }>()

  // OSM: outlines first so the geometry winner of a group prefers the outline
  // over one of its parts.
  const outlines: RawEl[] = []
  const parts: RawEl[] = []
  for (const raw of input.elements) {
    const el = raw as RawEl
    if (!el?.tags || el.id === undefined) continue
    if (el.type !== 'way' && el.type !== 'relation') continue
    if ('building' in el.tags) outlines.push(el)
    else if ('building:part' in el.tags) parts.push(el)
  }
  for (const el of [...outlines, ...parts]) {
    const ring = ringOf(el)
    if (!ring) continue
    const t = el.tags!
    // A height fused in from Overture is not OSM's own — leave it out, so the
    // priority Catastro floors > Overture holds.
    const own = t[HEIGHT_SOURCE_TAG] === undefined
    const id = `o:${elKey(el)}`
    // One query can bring a way twice, and the scene is read from the first copy.
    if (target.has(id)) continue
    candidates.push({
      id, source: 'osm', ring,
      heightM: own ? num(t['height']) : undefined,
      levels: own ? num(t['building:levels']) : undefined,
      date: t['start_date'] || undefined,
    })
    target.set(id, { tags: t, key: elKey(el) })
  }

  const overtureById = new Map<string, PseudoWay>()
  for (const w of input.overture) {
    const id = `v:${w.id}`
    overtureById.set(id, w)
    candidates.push({
      id, source: 'overture', ring: w.geometry,
      heightM: num(w.tags['height']), levels: num(w.tags['building:levels']),
    })
    target.set(id, { tags: w.tags, key: `w${w.id}` })
  }

  const catastroById = new Map<string, CatastroBuilding>()
  for (const b of input.catastro) {
    const id = `c:${b.id}`
    catastroById.set(id, b)
    candidates.push({
      id, source: 'catastro', ring: b.ring,
      levels: b.floorsAboveGround, use: b.currentUse, date: b.dateOfConstruction,
    })
  }

  const prov = new Map<string, FeatureProvenance>()
  const dropped = new Set<string>()
  const extra: PseudoWay[] = []
  let catastroOnly = 0
  let catastroFused = 0

  for (const g of conflateBuildings(candidates, sources)) {
    const cat = g.members.find((m) => m.startsWith('c:'))
    if (!cat) continue // no Catastro in this group: nothing changes
    for (const m of g.members) if (m !== g.id && !m.startsWith('o:')) dropped.add(m)

    let tags: Record<string, string>
    let key: string
    let volumes: HouseVolume[] | null = null
    if (g.id.startsWith('c:')) {
      const b = catastroById.get(g.id)!
      if (input.keep && !input.keep(b.ring)) continue
      const wayId = `cat-${b.id}`
      tags = { building: buildingTagForUse(b.currentUse), [DATA_SOURCE_TAG]: 'catastro' }
      // One house with a garden is no block of flats, and its garage is not as high as itself.
      if (isLoneHouse(b)) {
        volumes = houseVolumes(b)
        tags['building'] = 'house'
        tags[VILLA_TAG] = `${b.id}|main`
      }
      if (!volumes || volumes.length === 1) extra.push({ type: 'way', id: wayId, tags, geometry: volumes?.[0].ring ?? b.ring })
      key = `w${wayId}`
      catastroOnly++
    } else {
      const t = target.get(g.id)!
      tags = t.tags
      key = t.key
      catastroFused++
    }

    const ix = sources.catastro
    const a = g.prov.attrs ?? {}
    if (g.heightM !== undefined && a.height !== undefined) {
      if (a.height === ix && g.heightBasis === 'levels') {
        tags['height'] = fmt(g.heightM)
        tags[HEIGHT_SOURCE_TAG] = 'catastro'
        delete tags[OVERTURE_RELEASE_TAG]
      } else if (a.height === sources.overture && tags[DATA_SOURCE_TAG] === 'catastro') {
        tags['height'] = fmt(g.heightM)
        tags[HEIGHT_SOURCE_TAG] = 'overture'
      }
    }
    if (g.levels !== undefined && a.levels === ix) tags['building:levels'] = String(g.levels)
    if (g.date && a.date === ix && !tags['start_date']) tags['start_date'] = g.date.slice(0, 4)
    if (g.use && a.use === ix) tags[CATASTRO_USE_TAG] = g.use
    tags[CATASTRO_REF_TAG] = cat.slice(2)

    const p: FeatureProvenance = { s: g.prov.s, cls: g.prov.cls, attrs: { ...a } }
    if (g.prov.xf) p.xf = g.prov.xf
    prov.set(key, p)
    // Its volumes instead of its outline, each as high as its own floors.
    if (volumes && volumes.length > 1) volumes.forEach((v, i) => {
      const own: Record<string, string> = { ...tags, 'building:part': 'house', height: fmt(v.floors * CATASTRO_STOREY_M), [HEIGHT_SOURCE_TAG]: 'catastro', 'building:levels': String(v.floors), [VILLA_TAG]: `${cat.slice(2)}|${v.role}` }
      delete own['building']
      extra.push({ type: 'way', id: `${key.slice(1)}#v${i}`, tags: own, geometry: v.ring })
      prov.set(`${key}#v${i}`, { ...p, attrs: { ...p.attrs } })
    })
  }

  for (const [id, w] of overtureById) if (!dropped.has(id)) extra.unshift(w)
  return { extra, prov, catastroOnly, catastroFused }
}

/**
 * Write the fusion's per-attribute provenance onto the parsed features. The
 * source `s` the parser stamped stays; attrs, class and the Deduped flag come
 * from the fusion. A relation yields several features (`r9-0`, `r9-1`).
 */
export function applyFusionProvenance(features: OsmFeature[], prov: ReadonlyMap<string, FeatureProvenance>): void {
  if (prov.size === 0) return
  for (const f of features) {
    if (f.kind !== 'building') continue
    const dash = f.id.search(/[-#](?=[^-#]*$)/)
    const p = prov.get(f.id) ?? (dash > 0 ? prov.get(f.id.slice(0, dash)) : undefined)
    if (!p) continue
    const cur = f.prov ?? { s: p.s, cls: p.cls }
    f.prov = {
      s: cur.s,
      cls: p.cls,
      attrs: { ...(cur.attrs ?? {}), ...(p.attrs ?? {}) },
      xf: (cur.xf ?? 0) | (p.xf ?? 0) || undefined,
    }
    if (f.prov.xf === undefined) delete f.prov.xf
  }
}
