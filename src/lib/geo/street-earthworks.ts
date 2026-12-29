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
import { drawnGroundM } from './ground-conform'
import { runToEnd, type Steps } from './steps'
import { NO_BRIDGES, streetBridgeSteps, setStreetBridgeZ, type BridgeOutline, type BridgeWay, type StreetBridges } from './street-bridges'

export interface SceneEarthworks extends Earthworks {
  /** Normalized position of the local origin, and metres to normalized. */
  origin: { x: number; y: number }
  mToN: number
}

const bridgesOf = new WeakMap<ReadonlyArray<OsmFeature>, { grid: unknown; exaggeration: unknown; at: string; made: StreetBridges }>()

/**
 * The bridges of a scene that are part of the street (street-bridges), metres
 * from the anchor. Found before the heights are solved, since they give theirs.
 */
export function* sceneStreetBridgeSteps(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions): Steps<StreetBridges> {
  const frame = groundFrameFor(opts), mToN = frame.mToN, o = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  const keep = (made: StreetBridges): StreetBridges => {
    if (opts.vertical) setStreetBridgeZ(opts.vertical, (nx, ny) => {
      const p = { x: (nx - o.nx) / mToN, y: (ny - o.ny) / mToN }, l = made.at(p.x, p.y)?.levelM(p)
      return l ? frame.zAtElevationM(l.groundM) + l.riseM * mToN : null
    })
    return made
  }
  const at = `${opts.anchorLat}:${opts.anchorLon}`, grid = opts.groundGrid ?? null, hit = bridgesOf.get(features)
  if (hit && hit.grid === grid && hit.at === at && hit.exaggeration === opts.exaggeration) return keep(hit.made)
  const local = (ring: ReadonlyArray<{ lat: number; lon: number }>): Array<{ x: number; y: number }> => ring.map((q) => {
    const n = latLonToNormalized(q.lat, q.lon)
    return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN }
  })
  const ways: BridgeWay[] = [], outlines: BridgeOutline[] = []
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    if (f.style.bridge?.support) continue
    if (f.kind === 'bridge' && f.widthM === undefined) { outlines.push({ id: f.id, ring: local(f.ring), layer: 1, form: f.style.bridge }); continue }
    if ((f.kind !== 'road' && f.kind !== 'rail') || !f.vertical || f.widthM === undefined || f.style.accessKind || f.style.crossing) continue
    ways.push({
      id: f.id, points: local(f.ring), halfWidthM: f.widthM / 2, functional: f.functional ?? (f.kind === 'rail' ? 'railway' : 'road'),
      structure: f.vertical.structure, layer: f.vertical.layer, form: f.style.bridge,
    })
  }
  const ground = (x: number, y: number): number => {
    const nx = o.nx + x * mToN, ny = o.ny + y * mToN
    const m = frame.hasTerrain && opts.groundGrid ? drawnGroundM(opts.groundGrid, nx, ny) : frame.groundM(nx, ny)
    return Number.isFinite(m) ? m : frame.anchorElevationM
  }
  yield
  const made = ways.length ? yield* streetBridgeSteps(ways, outlines, ground) : NO_BRIDGES
  bridgesOf.set(features, { grid, exaggeration: opts.exaggeration, at, made })
  return keep(made)
}

export function sceneStreetBridges(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions): StreetBridges {
  return runToEnd(sceneStreetBridgeSteps(features, opts))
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
      halfWidthM: f.widthM / 2, name: f.name, functional: p.functional, structure: p.structure,
      sunk: p.sunk, drawn: f.kind === kind, carPark: f.vertical?.carPark,
      decked: kind === 'road' && f.kind === 'road' && f.style.roadClass === 'vehicular',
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
