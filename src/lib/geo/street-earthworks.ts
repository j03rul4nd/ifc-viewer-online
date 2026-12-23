// ─── street-earthworks ────────────────────────────────────────────────────────
// The earthworks of a SCENE: features and solved profiles in, `planEarthworks`
// out, once per solve and per layer.
//
// Kept against the solved field itself, so the road layer, the props that must
// not stand in an opening and the ground height a click reads all get the same
// answer without anybody passing it round.

import type { OsmFeature } from './osm-features'
import type { LayerMeshOptions } from './osm-scene'
import { latLonToNormalized } from './geo-math'
import { groundFrameFor } from './osm-scene'
import { planEarthworksSteps, type EarthWay, type Earthworks } from './earthworks'
import { runToEnd, type Steps } from './steps'

export interface SceneEarthworks extends Earthworks {
  /** Normalized position of the local origin, and metres to normalized. */
  origin: { x: number; y: number }
  mToN: number
}

const kept = new WeakMap<object, Partial<Record<'road' | 'rail', SceneEarthworks>>>()

export function sceneEarthworks(...args: Parameters<typeof sceneEarthworksSteps>): SceneEarthworks | null {
  return runToEnd(sceneEarthworksSteps(...args))
}

export function* sceneEarthworksSteps(
  features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions, kind: 'road' | 'rail',
): Steps<SceneEarthworks | null> {
  const solved = opts.vertical
  if (!solved?.size) return null
  let had = kept.get(solved)
  if (!had) kept.set(solved, had = {})
  const hit = had[kind]
  if (hit) return hit

  const frame = groundFrameFor(opts), mToN = frame.mToN
  const o = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  const ways: EarthWay[] = []
  for (const f of features) {
    const p = solved.get(f.id)
    if (!p || f.widthM === undefined || f.style.accessKind || p.points.length < 2) continue
    ways.push({
      id: f.id,
      points: p.points.map((q) => ({ x: (q.x - o.nx) / mToN, y: (q.y - o.ny) / mToN })),
      stationM: p.stationM, elevationM: p.elevationM, groundM: p.groundM,
      halfWidthM: f.widthM / 2, functional: p.functional, structure: p.structure,
      sunk: p.sunk, drawn: f.kind === kind,
    })
  }
  const made: SceneEarthworks = {
    ...(yield* planEarthworksSteps(ways, (x, y) => frame.groundM(o.nx + x * mToN, o.ny + y * mToN))),
    origin: { x: o.nx, y: o.ny }, mToN,
  }
  had[kind] = made
  return made
}

/**
 * The road inside an opening of the ground, or null: normalized in, metres out.
 * Answers from what the scene has already worked out; it never starts that work.
 */
export function openingAt(
  opts: LayerMeshOptions | null, nx: number, ny: number,
): { roadM: number; roadGroundM: number } | null {
  const had = opts?.vertical ? kept.get(opts.vertical) : undefined
  if (!had) return null
  for (const w of [had.road, had.rail]) {
    if (!w?.cuts.length) continue
    const hit = w.cutAt((nx - w.origin.x) / w.mToN, (ny - w.origin.y) / w.mToN)
    if (hit) return hit
  }
  return null
}

/** Where nothing may stand: the ground is open there. */
export function clearOfOpenings(
  opts: LayerMeshOptions, other: ((nx: number, ny: number) => boolean) | null | undefined,
): ((nx: number, ny: number) => boolean) | null {
  const had = opts.vertical ? kept.get(opts.vertical) : undefined
  if (!had?.road?.cuts.length && !had?.rail?.cuts.length) return other ?? null
  return (nx, ny) => (other?.(nx, ny) ?? false) || openingAt(opts, nx, ny) !== null
}
