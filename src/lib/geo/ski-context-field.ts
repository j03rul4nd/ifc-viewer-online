// ─── ski-context-field ────────────────────────────────────────────────────────
// The pistes of a ski area laid out in metres round its centre and merged into one
// distance field. A second of arithmetic for a big resort, so the buildings worker
// does it beside the parsing: the page only uploads the result.
//
// Pure: no three.js, no DOM.

import { latLonToNormalized, metresToNormalized } from './geo-math'
import { pisteColor, pisteConvention, typicalPisteWidthM, type ContextPiste, type SkiContext } from './ski-context'
import type { LonLat } from '../ski/ski-data'
import { buildTrailField, type TrailField } from './trail-field'
import { buildPisteField, roundLine, type FieldBox, type FieldPiste, type PisteField } from '../ski/piste-field'

/** Half the side of the painted area, metres: the query's reach and a little for what leaves it. */
export const FIELD_HALF_M = 3600

export interface PlanPoint { x: number; z: number }

export interface LaidPistes {
  centre: { lat: number; lon: number }
  field: PisteField
  /** The groomed shapes, and in the same order the pistes they come from. */
  shapes: FieldPiste[]
  source: ContextPiste[]
  /** Class → sign colour; null = groomed ground with no edge line. */
  colors: Array<string | null>
  /** Class → its snow (ski-ground-shader PISTE_SNOW). */
  snows: number[]
  /** Paths and routes as the ground reads them; null = none. */
  trails: TrailField | null
}

/** Lon/lat to metres round a centre: x east, z south. */
export function planProjection(centre: { lat: number; lon: number }): (lon: number, lat: number) => PlanPoint {
  const c = latLonToNormalized(centre.lat, centre.lon), k = metresToNormalized(centre.lat)
  return (lon, lat) => { const n = latLonToNormalized(lat, lon); return { x: (n.nx - c.nx) / k, z: -(n.ny - c.ny) / k } }
}

export function layPistes(ski: SkiContext, centre: { lat: number; lon: number }, maxTexels: number): LaidPistes {
  const project = planProjection(centre)
  const line = (l: readonly LonLat[]): PlanPoint[] => l.map(([lon, lat]) => project(lon, lat))
  const where = pisteConvention(centre.lat, centre.lon)
  // One class per sign colour and kind of snow. A link with no grade has none: it is only groomed.
  const colors: Array<string | null> = [null, null]
  const snows = [0, 0]
  const classOf = (p: ContextPiste): number => {
    const snow = p.gladed ? 3 : p.moguls ? 2 : p.groomed ? 0 : 1
    const c = p.difficulty === 'unknown' && (p.type === 'connection' || p.type === 'downhill') ? null : pisteColor(p, where)
    if (c === null && snow === 0) return 1
    const i = colors.findIndex((v, k) => k > 1 && v === c && snows[k] === snow)
    if (i > 0) return i
    snows.push(snow)
    return colors.push(c) - 1
  }
  const shapes: FieldPiste[] = [], source: ContextPiste[] = []
  for (const p of ski.pistes) {
    const width = p.area ? 0 : p.widthM ?? typicalPisteWidthM(p)
    // Climbed or skied where nobody marks a run: no surface of its own, only its wands (piste-furniture).
    if (p.area ? p.type === 'freeride' || p.type === 'skitour' : width <= 0) continue
    source.push(p)
    shapes.push({
      pts: p.area ? line(p.line) : roundLine(line(p.line)), area: p.area, holes: p.holes.map(line),
      widthM: Math.min(90, Math.max(4, width)), cls: classOf(p),
    })
  }
  const box: FieldBox = { minX: -FIELD_HALF_M, minZ: -FIELD_HALF_M, maxX: FIELD_HALF_M, maxZ: FIELD_HALF_M }
  const trails = ski.paths && ski.paths.trails.length > 0 ? buildTrailField(ski.paths, project, FIELD_HALF_M, maxTexels) : null
  return { centre, field: buildPisteField(shapes, box, maxTexels), shapes, source, colors, snows, trails }
}
