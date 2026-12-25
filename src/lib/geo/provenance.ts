// ─── Provenance: where every map feature came from ───────────────────────────
// PURE and worker-safe: no three.js, no DOM. See D-353 (FUSION) and D-343.
//
// The model is a DEDUPLICATED source table plus a tiny per-feature record:
// the worker reply carries `sources` (a handful of entries, one per dataset +
// release + method) and each feature carries `prov = { s, cls, attrs?, xf? }`,
// two small ints in the common case. No strings are repeated per feature, so
// tens of thousands of features cost almost nothing extra through a
// structured clone. Field names of `ProvenanceSource` follow D-343 so terrain,
// report and inspector share one vocabulary.

import type { BuildingHeight, HeightSource } from './buildings'
import type { OsmFeature } from './osm-features'

export type ProvenanceClass =
  | 'observed'          // geometry as surveyed/mapped by the publisher
  | 'reconstructed'     // solids the publisher reconstructed (3DBAG, NRW LoD)
  | 'attribute-derived' // computed from an attribute (levels → height)
  | 'interpolated'      // inferred from neighbours (district height prior)
  | 'procedural'        // invented by a rule or a seed
  | 'visual-only'       // drawn for legibility, never data

export const PROVENANCE_CLASSES: readonly ProvenanceClass[] = [
  'observed', 'reconstructed', 'attribute-derived', 'interpolated', 'procedural', 'visual-only',
]

/** One dataset as it reached the viewer. Field names = D-343 `Provenance`. */
export interface ProvenanceSource {
  /** 'osm-overpass' | 'osm-api' | 'osm-cache' | 'omt' | 'overture' | DemSourceId | 'seeded' … */
  id: string
  label: string
  licence: string
  attribution: string
  /** Release / flight / snapshot date of the data itself, when known. */
  sourceDate?: string
  /** ISO time the viewer obtained it. */
  retrievedAt: string
  resolutionM?: number
  method: string
  limitations?: string[]
}

/** Transform bitmask carried in `FeatureProvenance.xf`. */
export const Xf = {
  Clipped: 1,
  Simplified: 2,
  Deduped: 4,
  Snapped: 8,
  Draped: 16,
  Suppressed: 32,
  HeightFromPrior: 64,
} as const
export type XfFlag = keyof typeof Xf

export type ProvAttr = 'geometry' | 'height' | 'levels' | 'use' | 'date' | 'species'

/** The per-feature record. `s` and `attrs` values index the source table. */
export interface FeatureProvenance {
  s: number
  cls: ProvenanceClass
  attrs?: Partial<Record<ProvAttr, number>>
  xf?: number
}

export interface ProvenanceTable {
  readonly sources: ProvenanceSource[]
  /** Index of `src`, adding it once. Same id + sourceDate + method → same index. */
  indexOf(src: ProvenanceSource): number
}

const keyOf = (s: ProvenanceSource): string => `${s.id}\u0000${s.sourceDate ?? ''}\u0000${s.method}`

export function createProvenanceTable(initial: readonly ProvenanceSource[] = []): ProvenanceTable {
  const sources: ProvenanceSource[] = []
  const index = new Map<string, number>()
  const indexOf = (src: ProvenanceSource): number => {
    const k = keyOf(src)
    const hit = index.get(k)
    if (hit !== undefined) return hit
    const i = sources.push(src) - 1
    index.set(k, i)
    return i
  }
  for (const s of initial) indexOf(s)
  return { sources, indexOf }
}

/** The class of a building height, by where the number came from. */
export function classOfHeight(h: HeightSource | undefined): ProvenanceClass {
  switch (h) {
    case 'osm':
    case 'overture':
    case 'openmaptiles':
      return 'observed'
    case 'catastro':
    case 'fabric':
    case 'rule':
      return 'attribute-derived'
    case 'prior':
      return 'interpolated'
    case 'default':
      return 'procedural'
    default:
      return 'observed'
  }
}

/**
 * The class of a building's height NUMBER: who gave it, then whether they
 * measured it. A height a dataset states but flags as estimated, or one
 * computed from a storey count, is not observed — the inspector header says
 * "estimated" and the Source block must agree (T-354i).
 */
export function classOfBuildingHeight(
  h: Pick<BuildingHeight, 'source' | 'estimated'> | undefined,
): ProvenanceClass | undefined {
  if (!h?.source) return undefined
  const cls = classOfHeight(h.source)
  return cls === 'observed' && h.estimated ? 'attribute-derived' : cls
}

// ── Well-known sources ────────────────────────────────────────────────────────

const ODBL = 'ODbL-1.0'
const OSM_ATTR = '© OpenStreetMap contributors'

/** How the OSM data of a neighbourhood reached the worker. */
export type OsmBranch = 'osm-overpass' | 'osm-api' | 'osm-cache' | 'omt'

export function osmSource(branch: OsmBranch, retrievedAt: string, sourceDate?: string): ProvenanceSource {
  switch (branch) {
    case 'osm-overpass':
      return { id: branch, label: 'OpenStreetMap (Overpass)', licence: ODBL, attribution: OSM_ATTR,
        retrievedAt, sourceDate, method: 'overpass-query' }
    case 'osm-api':
      return { id: branch, label: 'OpenStreetMap (API)', licence: ODBL, attribution: OSM_ATTR,
        retrievedAt, sourceDate, method: 'osm-api-map', limitations: ['bbox capped by the OSM API'] }
    case 'osm-cache':
      return { id: branch, label: 'OpenStreetMap (cached)', licence: ODBL, attribution: OSM_ATTR,
        retrievedAt, sourceDate, method: 'local-cache', limitations: ['may be older than live OSM'] }
    case 'omt':
      return { id: branch, label: 'OpenMapTiles (OSM vector tiles)', licence: ODBL,
        attribution: `© OpenMapTiles ${OSM_ATTR}`, retrievedAt, sourceDate, method: 'vector-tiles',
        limitations: ['coarse tags', 'render heights'] }
  }
}

export function overtureSource(release: string | undefined, retrievedAt: string): ProvenanceSource {
  return {
    id: 'overture', label: release ? `Overture ${release}` : 'Overture Maps', licence: ODBL,
    attribution: '© Overture Maps Foundation, © OpenStreetMap contributors',
    sourceDate: release, retrievedAt, method: 'shipped-extract',
  }
}

/** Building outlines of Japan's mapping authority (gsi-buildings). */
export function gsiSource(retrievedAt: string): ProvenanceSource {
  return {
    id: 'gsi-buildings', label: '国土地理院 (GSI Japan)', licence: 'PDL1.0', attribution: '国土地理院最適化ベクトルタイル',
    retrievedAt, method: 'vector-tiles', limitations: ['no heights', 'trial publication'],
  }
}

/** Features invented by the viewer: seeded trees, generated edges. */
export function viewerSource(retrievedAt: string): ProvenanceSource {
  return { id: 'seeded', label: 'Generated by the viewer', licence: 'n/a', attribution: '',
    retrievedAt, method: 'procedural' }
}

/** A terrain source, from a DemSource-like object (dem-sources is GEO-PRO's). */
export function fromDemSource(
  meta: { id: string; attribution: string; bareEarth: boolean; label?: string; licence?: string; resolutionM?: number },
  retrievedAt: string = new Date().toISOString(),
): ProvenanceSource {
  return {
    id: meta.id,
    label: meta.label ?? meta.id,
    licence: meta.licence ?? 'see attribution',
    attribution: meta.attribution,
    retrievedAt,
    resolutionM: meta.resolutionM,
    method: meta.bareEarth ? 'dem-bare-earth' : 'dsm-surface',
    limitations: meta.bareEarth ? undefined : ['surface model: includes buildings and vegetation'],
  }
}

// ── Reading it back (UI) ──────────────────────────────────────────────────────

export interface ResolvedProvenance {
  sourceId: string
  label: string
  cls: ProvenanceClass
  licence: string
  attribution: string
  sourceDate?: string
  retrievedAt: string
  resolutionM?: number
  method?: string
  /** Attributes whose value came from another source, with its label. */
  attrs: Array<{ attr: ProvAttr; sourceId: string; label: string }>
  /** Class of the height number, for buildings. */
  heightClass?: ProvenanceClass
  transforms: XfFlag[]
}

export function transformsOf(xf: number | undefined): XfFlag[] {
  if (!xf) return []
  return (Object.keys(Xf) as XfFlag[]).filter((k) => (xf & Xf[k]) !== 0)
}

export function resolveFeatureProvenance(
  f: Pick<OsmFeature, 'prov' | 'height' | 'kind'>, sources: readonly ProvenanceSource[],
): ResolvedProvenance | null {
  const p = f.prov
  if (!p) return null
  const src = sources[p.s]
  if (!src) return null
  const attrs: ResolvedProvenance['attrs'] = []
  for (const [attr, i] of Object.entries(p.attrs ?? {}) as Array<[ProvAttr, number]>) {
    const a = sources[i]
    if (a) attrs.push({ attr, sourceId: a.id, label: a.label })
  }
  return {
    sourceId: src.id, label: src.label, cls: p.cls, licence: src.licence,
    attribution: src.attribution, sourceDate: src.sourceDate, retrievedAt: src.retrievedAt,
    resolutionM: src.resolutionM, method: src.method, attrs,
    heightClass: f.kind === 'building' ? classOfBuildingHeight(f.height)
      // A tree whose height is traced to its own source (Barcelona's
      // categoria_arbrat size table) has a derived height, not a measured one.
      : f.kind === 'tree' && p.attrs?.height !== undefined ? 'attribute-derived'
      : undefined,
    transforms: transformsOf(p.xf),
  }
}

/** True for classes that may count as observed data in totals and exports. */
export function countsAsObserved(cls: ProvenanceClass): boolean {
  return cls === 'observed' || cls === 'reconstructed'
}
