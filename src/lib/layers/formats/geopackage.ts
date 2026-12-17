// GeoPackage (OGC 12-128): a SQLite file with feature tables listed in
// gpkg_contents. Every feature table becomes one layer; raster tile tables and
// plain attribute tables are left out.

import { openSqlite, type SqliteDb, type SqlValue } from './sqlite'
import { readWkb } from './wkb'
import { MAX_FEATURES, planCrs, type FileLayer, type GeoJsonFeature } from './types'

/** Header sizes by envelope code: none, XY, XYZ, XYM, XYZM. */
const ENVELOPE_BYTES = [0, 32, 48, 48, 64]

function geometryOf(blob: SqlValue) {
  if (!(blob instanceof Uint8Array) || blob.length < 8 || blob[0] !== 0x47 || blob[1] !== 0x50) return null
  const flags = blob[3]
  if (flags & 0x10) return null // declared empty
  const env = ENVELOPE_BYTES[(flags >> 1) & 7]
  return env === undefined ? null : readWkb(blob, 8 + env)
}

function srsOf(db: SqliteDb): Map<number, { crs: string | null; wkt?: string }> {
  const out = new Map<number, { crs: string | null; wkt?: string }>()
  for (const r of db.rows('gpkg_spatial_ref_sys')) {
    const code = Number(r.organization_coordsys_id)
    const epsg = String(r.organization).toUpperCase() === 'EPSG' && code > 0
    const wkt = typeof r.definition === 'string' && /^\s*(PROJCS|GEOGCS|COMPD_CS)/i.test(r.definition) ? r.definition : undefined
    out.set(Number(r.srs_id), { crs: epsg ? planCrs(code) : null, wkt })
  }
  return out
}

export function readGeoPackage(bytes: Uint8Array): FileLayer[] {
  const db = openSqlite(bytes)
  if (!db.tables.has('gpkg_contents')) throw new Error('notGeoPackage')
  const srs = srsOf(db)
  const geomColumn = new Map<string, string>()
  for (const r of db.rows('gpkg_geometry_columns')) geomColumn.set(String(r.table_name).toLowerCase(), String(r.column_name))

  const layers: FileLayer[] = []
  for (const c of db.rows('gpkg_contents')) {
    const table = String(c.table_name)
    const column = geomColumn.get(table.toLowerCase())
    if (c.data_type !== 'features' || !column) continue
    const t = db.tables.get(table.toLowerCase())
    if (!t) continue
    const idColumn = t.rowidColumn >= 0 ? t.columns[t.rowidColumn] : null
    const features: GeoJsonFeature[] = []
    let truncated = 0
    for (const row of db.rows(table)) {
      if (features.length >= MAX_FEATURES) { truncated++; continue }
      const geometry = geometryOf(row[column])
      const properties: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(row)) if (k !== column && k !== idColumn && !(v instanceof Uint8Array)) properties[k] = v
      features.push({ type: 'Feature', id: idColumn ? Number(row[idColumn]) : undefined, properties, geometry })
    }
    const ref = srs.get(Number(c.srs_id))
    layers.push({
      name: typeof c.identifier === 'string' && c.identifier ? c.identifier : table,
      crs: ref?.crs ?? null, wkt: ref?.wkt, features, ...(truncated ? { truncated } : {}),
    })
  }
  return layers
}
