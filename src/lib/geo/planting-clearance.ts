import type { OsmFeature, LatLonPoint } from './osm-features'
import { keepOutSteps } from './tree-seeding'
import { runToEnd, type Steps } from './steps'

type Point = { x: number; y: number }

/** Crown room kept around a building footprint (T-364): no trunk within 3 m of a wall. */
export const BUILDING_MARGIN_M = 3
/** Extra room beyond a road's own half-width, so crowns do not overhang the carriageway. */
export const ROAD_MARGIN_M = 2

/** Rectangles along each segment plus discs at each vertex: a buffered polyline. */
function bufferLine(line: Point[], radius: number, closed: boolean, out: Point[][]): void {
  const n = line.length
  const last = closed ? n : n - 1
  for (let i = 0; i < last; i++) {
    const a = line[i], b = line[(i + 1) % n]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length < 1e-6) continue
    const nx = -(b.y - a.y) / length * radius, ny = (b.x - a.x) / length * radius
    out.push([
      { x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny },
      { x: b.x - nx, y: b.y - ny }, { x: a.x - nx, y: a.y - ny },
    ])
  }
  for (const p of line) out.push(Array.from({ length: 12 }, (_, i) => ({
    x: p.x + radius * Math.cos(i * Math.PI / 6),
    y: p.y + radius * Math.sin(i * Math.PI / 6),
  })))
}

/** Excludes procedural trunks, not surveyed trees or overhanging crowns. */
export function plantingClearance(
  features: ReadonlyArray<OsmFeature>, toMetres: (p: LatLonPoint) => Point,
): (x: number, y: number) => boolean {
  return runToEnd(plantingClearanceSteps(features, toMetres))
}

/** `plantingClearance`, pausable between features and rings — see `steps`. */
export function* plantingClearanceSteps(
  features: ReadonlyArray<OsmFeature>, toMetres: (p: LatLonPoint) => Point,
): Steps<(x: number, y: number) => boolean> {
  const polygons: Point[][] = []
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    // Underground infrastructure does not occupy the park above it.
    if (f.vertical?.structure === 'tunnel') continue
    yield
    const line = f.ring.map(toMetres)
    // A pool and the floor round it.
    if (f.style.infra?.kind === 'pool') { polygons.push(line); bufferLine(line, 3.5, true, polygons); continue }
    if (f.kind === 'building' || f.kind === 'water'
      || ((f.kind === 'road' || f.kind === 'rail') && f.widthM === undefined)) {
      if (line.length >= 3) polygons.push(line)
      if (f.kind === 'building' && line.length >= 3) bufferLine(line, BUILDING_MARGIN_M, true, polygons)
      continue
    }
    if ((f.kind !== 'road' && f.kind !== 'rail') || !f.widthM) continue
    bufferLine(line, f.widthM / 2 + (f.kind === 'rail' ? 1 : ROAD_MARGIN_M), false, polygons)
  }
  return yield* keepOutSteps(polygons)
}
