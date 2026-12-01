// ─── Barcelona street-tree inventory (FUSION F5, D-352 / D-353) ──────────────
// PURE and worker-safe: no three.js, no DOM, no fetch. The download and the
// cache live in `bcn-trees-source.ts`.
//
// Open Data BCN publishes the city's street trees ("arbrat viari") as ONE CSV,
// ~43 MB / ~145 000 rows, CC BY 4.0, ACAO *. The CKAN datastore is NOT active
// for it (`datastore_search` → "Resource not found", checked 2026-11-30), so
// there is no query by bbox: the file is stream-parsed in the worker and only
// the rows inside the site box are kept (`createBcnTreeFilter`).
//
// What the inventory says, and how much of it is data:
//   - position (latitud/longitud) and species (cat_nom_cientific) → `observed`
//   - size: the file has NO height. `categoria_arbrat` is the municipal size
//     class of the tree (PRIMERA / SEGONA / TERCERA magnitude, EXEMPLAR), so a
//     height and crown are read from `BCN_SIZE_TABLE` below. That number is
//     `attribute-derived` — a class turned into metres — never a measurement.

import type { OsmFeature, LatLonPoint } from './osm-features'
import { createProvenanceTable, type ProvenanceSource } from './provenance'
import { treeShape } from './feature-variation'

export const BCN_ARBRAT_URL =
  'https://opendata-ajuntament.barcelona.cat/resources/bcn/Arbrat/OD_Arbrat_Viari_BCN.csv'

/** Municipal boundary of Barcelona, as a loose WGS84 box (W, S, E, N). */
export const BCN_BOX: readonly [number, number, number, number] = [2.052, 41.317, 2.229, 41.469]

export interface Bbox { south: number; west: number; north: number; east: number }

/** True when the site box touches Barcelona. Anywhere else, F5 changes nothing. */
export function bcnCovers(b: Bbox): boolean {
  const [w, s, e, n] = BCN_BOX
  return b.east >= w && b.west <= e && b.north >= s && b.south <= n
}

/** One inventory row, kept compact: it is what goes into IndexedDB. */
export interface BcnTree {
  /** `codi`, the city's tree id. */
  c: string
  lat: number
  lon: number
  /** Scientific name, as published. */
  sp: string
  /** `categoria_arbrat`, '' when blank. */
  cat: string
  /** `data_plantacio`, '' when blank. */
  pl?: string
}

/**
 * `categoria_arbrat` → mature size. Barcelona classes street trees by
 * magnitude (Pla director de l'arbrat): PRIMERA = large species (> 15 m at
 * maturity), SEGONA = medium (10–15 m), TERCERA = small (< 10 m); EXEMPLAR
 * marks outstanding specimens, drawn as large. The metres are the middle of
 * each class, a stand-in for the class and labelled attribute-derived. Rows
 * with no category (10 of 145 586) take the same 8 m / 3 m default as an
 * untagged OSM tree.
 */
export const BCN_SIZE_TABLE: Readonly<Record<string, { heightM: number; crownRadiusM: number }>> = {
  PRIMERA: { heightM: 16, crownRadiusM: 5 },
  SEGONA: { heightM: 12, crownRadiusM: 4 },
  TERCERA: { heightM: 7, crownRadiusM: 2.5 },
  EXEMPLAR: { heightM: 16, crownRadiusM: 5 },
}
const DEFAULT_SIZE = { heightM: 8, crownRadiusM: 3 }

export function bcnTreeSize(cat: string): { heightM: number; crownRadiusM: number } {
  return BCN_SIZE_TABLE[cat.trim().toUpperCase()] ?? DEFAULT_SIZE
}

const BCN_LICENCE = 'CC BY 4.0'
const BCN_ATTR = 'Ajuntament de Barcelona (CC BY 4.0)'

/** The inventory itself: positions and species. */
export function bcnTreeSource(sourceDate: string | undefined, retrievedAt: string): ProvenanceSource {
  return {
    id: 'bcn-arbrat', label: 'Ajuntament de Barcelona — street-tree inventory',
    licence: BCN_LICENCE, attribution: BCN_ATTR, sourceDate, retrievedAt,
    method: 'open-data-csv', limitations: ['no height field', 'street trees only (not parks)'],
  }
}

/** The size read from `categoria_arbrat` through BCN_SIZE_TABLE. */
export function bcnTreeSizeSource(sourceDate: string | undefined, retrievedAt: string): ProvenanceSource {
  return {
    id: 'bcn-arbrat', label: 'Ajuntament de Barcelona — size class (categoria_arbrat)',
    licence: BCN_LICENCE, attribution: BCN_ATTR, sourceDate, retrievedAt,
    method: 'categoria-size-table', limitations: ['height is the class midpoint, not measured'],
  }
}

// ── Streaming CSV filter ─────────────────────────────────────────────────────

export interface BcnTreeFilter {
  /** Feed the next decoded text chunk (any size, may split a row or a quote). */
  push(chunk: string): void
  /** Flush the last row. Returns the trees kept. */
  end(): BcnTree[]
  /** Rows seen so far (header excluded). */
  readonly rows: number
}

/**
 * A quote-aware CSV state machine that keeps only rows inside `box`. Never
 * holds more than one row plus the kept trees, so the 43 MB file streams
 * through in constant memory.
 */
export function createBcnTreeFilter(box: Bbox, maxTrees = Infinity): BcnTreeFilter {
  let header: string[] | null = null
  let idx = { c: -1, lat: -1, lon: -1, sp: -1, cat: -1, pl: -1 }
  let fields: string[] = []
  let field = ''
  let inQuotes = false
  let quotePending = false // saw a quote inside quotes: either "" or the closing one
  let rows = 0
  const out: BcnTree[] = []

  const endRow = (): void => {
    fields.push(field)
    field = ''
    const row = fields
    fields = []
    if (!header) {
      header = row.map((h) => h.replace(/^﻿/, '').trim())
      const at = (n: string): number => header!.indexOf(n)
      idx = { c: at('codi'), lat: at('latitud'), lon: at('longitud'),
        sp: at('cat_nom_cientific'), cat: at('categoria_arbrat'), pl: at('data_plantacio') }
      return
    }
    if (row.length === 1 && row[0] === '') return
    rows++
    if (out.length >= maxTrees) return
    const lat = Number(row[idx.lat])
    const lon = Number(row[idx.lon])
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return
    if (lat < box.south || lat > box.north || lon < box.west || lon > box.east) return
    const t: BcnTree = { c: row[idx.c] ?? '', lat, lon, sp: row[idx.sp] ?? '', cat: row[idx.cat] ?? '' }
    const pl = idx.pl >= 0 ? row[idx.pl] : ''
    if (pl) t.pl = pl
    if (t.c) out.push(t)
  }

  const push = (chunk: string): void => {
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i]
      if (quotePending) {
        quotePending = false
        if (ch === '"') { field += '"'; continue }
        inQuotes = false
      }
      if (inQuotes) {
        if (ch === '"') quotePending = true
        else field += ch
        continue
      }
      if (ch === '"') inQuotes = true
      else if (ch === ',') { fields.push(field); field = '' }
      else if (ch === '\n') endRow()
      else if (ch !== '\r') field += ch
    }
  }

  return {
    push,
    end() {
      if (quotePending) { quotePending = false; inQuotes = false }
      if (field !== '' || fields.length > 0) endRow()
      return out
    },
    get rows() { return rows },
  }
}

// ── Into the scene ───────────────────────────────────────────────────────────

/** Id prefix of inventory trees as features. */
export const BCN_TREE_PREFIX = 'bcn/'

/**
 * Inventory trees sent per site, nearest the model first. Below the
 * renderer's MAX_TREES (4000, osm-scene) so a few mapped OSM trees outside the
 * inventory (parks, private gardens) still fit.
 */
export const BCN_MAX_TREES = 3500

/** Inventory trees within this distance of an OSM `natural=tree` are the same tree. */
export const BCN_OSM_DEDUP_RADIUS_M = 3

/**
 * Keep at most `max` trees, nearest the site centre first, so a dense
 * district fills the tree budget around the model rather than at one corner.
 */
export function nearestTrees(trees: readonly BcnTree[], centre: LatLonPoint, max: number): BcnTree[] {
  if (trees.length <= max) return [...trees]
  const k = Math.cos((centre.lat * Math.PI) / 180)
  const d = (t: BcnTree): number => (t.lat - centre.lat) ** 2 + ((t.lon - centre.lon) * k) ** 2
  return [...trees].sort((a, b) => d(a) - d(b) || (a.c < b.c ? -1 : 1)).slice(0, max)
}

/**
 * Merge the inventory into parsed OSM features.
 *
 * - Every inventory tree becomes a `kind: 'tree'` point feature, prov
 *   `observed` (position, species) with its height attribute traced to the
 *   size-table source.
 * - An OSM tree within `radiusM` of an inventory tree is the same tree mapped
 *   twice: it is dropped and the inventory wins position and species.
 * - Inventory trees go FIRST among the features, so the renderer's tree cap
 *   (which takes trees in order) spends itself on the city's survey.
 *
 * Pure. `table` is the reply's provenance table; the BCN sources are appended.
 */
export function mergeBcnTrees(
  features: readonly OsmFeature[],
  trees: readonly BcnTree[],
  table: { indexOf(src: ProvenanceSource): number },
  meta: { sourceDate?: string; retrievedAt: string },
  radiusM = BCN_OSM_DEDUP_RADIUS_M,
): { features: OsmFeature[]; added: number; deduped: number } {
  if (trees.length === 0) return { features: [...features], added: 0, deduped: 0 }
  const s = table.indexOf(bcnTreeSource(meta.sourceDate, meta.retrievedAt))
  const sh = table.indexOf(bcnTreeSizeSource(meta.sourceDate, meta.retrievedAt))

  // Grid hash in metres around the first tree: O(n) instead of n × m.
  const lat0 = trees[0].lat
  const mLat = 111_320
  const mLon = 111_320 * Math.cos((lat0 * Math.PI) / 180)
  const cell = Math.max(radiusM, 1)
  const grid = new Map<string, Array<{ x: number; y: number }>>()
  for (const t of trees) {
    const x = t.lon * mLon, y = t.lat * mLat
    const k = `${Math.floor(x / cell)},${Math.floor(y / cell)}`
    const b = grid.get(k)
    if (b) b.push({ x, y }); else grid.set(k, [{ x, y }])
  }
  const near = (p: LatLonPoint): boolean => {
    const x = p.lon * mLon, y = p.lat * mLat
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell)
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const q of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
        if (Math.hypot(q.x - x, q.y - y) <= radiusM) return true
      }
    }
    return false
  }

  let deduped = 0
  const kept: OsmFeature[] = []
  for (const f of features) {
    if (f.kind === 'tree' && f.point && !f.id.startsWith(BCN_TREE_PREFIX) && near(f.point)) {
      deduped++
      continue
    }
    kept.push(f)
  }

  const inventory: OsmFeature[] = trees.map((t) => {
    const size = bcnTreeSize(t.cat)
    return {
      id: `${BCN_TREE_PREFIX}${t.c}`,
      kind: 'tree',
      point: { lat: t.lat, lon: t.lon },
      label: t.sp || undefined,
      height: { heightM: size.heightM, minHeightM: 0, estimated: true },
      style: {
        roofShape: 'flat', roofHeightM: 0,
        crownRadiusM: size.crownRadiusM,
        treeShape: treeShape(t.sp ? { species: t.sp } : undefined),
      },
      prov: { s, cls: 'observed', attrs: { species: s, height: sh, ...(t.pl ? { date: s } : {}) } },
    }
  })
  return { features: [...inventory, ...kept], added: inventory.length, deduped }
}

/** Convenience for tests and callers without a shared table. */
export function mergeBcnTreesStandalone(
  features: readonly OsmFeature[], trees: readonly BcnTree[], sources: readonly ProvenanceSource[],
  meta: { sourceDate?: string; retrievedAt: string },
): { features: OsmFeature[]; sources: ProvenanceSource[]; added: number; deduped: number } {
  const table = createProvenanceTable(sources)
  const r = mergeBcnTrees(features, trees, table, meta)
  return { ...r, sources: table.sources }
}
