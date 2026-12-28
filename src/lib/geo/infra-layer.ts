// ─── infra-layer ──────────────────────────────────────────────────────────────
// Everything of infra-tags that is in the district, a slice at a time. One group for each
// kind of thing; a district that has none of it costs one pass over its features.

import type * as THREE from 'three'
import { runSliced, type SliceOptions } from './render-scheduler'
import type { LayerMeshOptions } from './osm-scene'
import type { OsmFeature } from './osm-features'
import { powerLineSteps } from './power-lines'
import { powerYardSteps, yardTester } from './power-yard'
import { industrialWorkSteps } from './industrial-works'
import { localFrame } from './street-furniture'
import { solarFieldSteps } from './solar-field'
import { bundSteps } from './bund-mesh'
import { windTurbineSteps } from './wind-turbine'
import { damSteps, dams } from './dam-mesh'
import { besideDams, damFootprint, underDams } from './dam-plan'
import { pools, poolSteps, poolSurface } from './pool-mesh'
import { underPools } from './pool-plan'
import { heldGround } from './wall-plan'
import { heldWalls } from './wall-mesh'
import { groundFrameFor } from './osm-scene'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { rideSteps } from './ride-layer'
import { tollPlazaSteps } from './toll-plaza-mesh'
import { courtGearSteps } from './court-gear-mesh'
import { japanGardenSteps } from './japan-gardens'
import { japanLaneSteps } from './japan-lanes-mesh'
import { graveSteps } from './graves-mesh'
import type { Steps } from './steps'

/** The ground as the works of the district leave it, normalized plane and metres; null where there are none. */
export function infraGround(
  features: ReadonlyArray<OsmFeature>, measuredM: (nx: number, ny: number) => number, anchorLat: number, anchorLon: number, spacingM: number,
): ((nx: number, ny: number, h: number) => number) | null {
  if (!features.some((f) => f.style.infra?.kind === 'dam' || f.style.infra?.kind === 'pool')) return null
  const o = latLonToNormalized(anchorLat, anchorLon), k = metresToNormalized(anchorLat)
  const local = (p: { lat: number; lon: number }): { x: number; y: number } => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / k, y: (n.ny - o.ny) / k } }
  const survey = (x: number, y: number): number => measuredM(o.nx + x * k, o.ny + y * k)
  const dam = underDams(dams(features, local, survey)), pool = underPools(pools(features, local, survey).filter((p) => !p.onRoof), spacingM)
  if (!dam && !pool) return null
  return (nx, ny, h) => {
    const x = (nx - o.nx) / k, y = (ny - o.ny) / k, g = dam ? dam(x, y, h) : h
    return pool ? pool(x, y, g) : g
  }
}

/** Where the dams of the district stand, in the metres of a plane of its own: their outlines, and what lies against them. */
export function damGround(features: ReadonlyArray<OsmFeature>, surveyM: LayerMeshOptions['sampleSurveyM'], at: { ox: number; oy: number; mToN: number }): { works: Array<Array<{ x: number; y: number }>>; beside: (x: number, y: number) => boolean } | null {
  if (!surveyM || !features.some((f) => f.style.infra?.kind === 'dam')) return null
  const plans = dams(features, (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - at.ox) / at.mToN, y: (n.ny - at.oy) / at.mToN } }, (x, y) => surveyM(at.ox + x * at.mToN, at.oy + y * at.mToN))
  return plans.length === 0 ? null : { works: plans.map(damFootprint).filter((r) => r.length > 3), beside: besideDams(plans) }
}

/** The ground as retaining walls hold it, or null: see heldGround. Goes under the streets' own levels. */
export function wallGround(
  features: ReadonlyArray<OsmFeature>, groundM: (nx: number, ny: number) => number, anchorLat: number, anchorLon: number, spacingM: number,
): ((nx: number, ny: number, h: number) => number) | null {
  const o = latLonToNormalized(anchorLat, anchorLon), k = metresToNormalized(anchorLat)
  const held = heldGround(heldWalls(features, groundM, anchorLat, anchorLon), spacingM)
  return held && ((nx, ny, h) => held((nx - o.nx) / k, (ny - o.ny) / k, h))
}

const LARGE: ReadonlySet<string> = new Set(['turbine', 'dam', 'line', 'support', 'mast', 'water_tower', 'chimney', 'tank', 'silo'])
/** Works seen from kilometres away: as much of the place as its houses, and drawn at every level of detail. */
export const isLargeWork = (f: OsmFeature): boolean => !!f.style.infra && LARGE.has(f.style.infra.kind)

export function* infraLayerSteps(all: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions): Steps<THREE.Object3D[]> {
  const simple = opts.quality === 'simple', features = simple ? all.filter(isLargeWork) : all
  const out: Array<THREE.Object3D | null> = [yield* courtGearSteps(features, opts), yield* japanLaneSteps(features, opts), yield* graveSteps(features, opts), yield* japanGardenSteps(features, opts)]
  if (features.some((f) => f.style.infra)) {
    out.push(yield* powerLineSteps(features, opts, yardTester(features, localFrame(opts).toLocal)))
    yield
    out.push(yield* powerYardSteps(features, opts))
    yield
    out.push(yield* industrialWorkSteps(features, opts))
    yield
    out.push(yield* bundSteps(features, opts))
    out.push(yield* windTurbineSteps(features, opts))
    out.push(yield* solarFieldSteps(features, opts))
    out.push(yield* tollPlazaSteps(features, opts))
    // On the flat map there is no fall for a dam to stand in.
    if (opts.sampleSurveyM) {
      const o = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0), k = groundFrameFor(opts).mToN
      const plans = dams(features, (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / k, y: (n.ny - o.ny) / k } }, (x, y) => opts.sampleSurveyM!(o.nx + x * k, o.ny + y * k))
      out.push(yield* damSteps(plans, opts))
    }
    yield
    const o = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0), k = groundFrameFor(opts).mToN, survey = opts.sampleSurveyM ?? opts.sampleGroundM
    const placed = pools(features, localFrame(opts).toLocal, survey ? (x, y) => survey(o.nx + x * k, o.ny + y * k) : () => 0)
    out.push(yield* poolSteps(placed, opts))
    yield
    out.push(yield* rideSteps(features, opts, poolSurface(placed, opts)))
  }
  return out.filter((o): o is THREE.Object3D => o !== null)
}

/** `undefined`: cancelled. */
export function buildInfraLayerSliced(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions, slice: SliceOptions): Promise<THREE.Object3D[] | undefined> {
  return runSliced(infraLayerSteps(features, opts), slice)
}
