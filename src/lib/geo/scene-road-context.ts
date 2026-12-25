// ─── scene-road-context ───────────────────────────────────────────────────────
// The sunk roads of a SCENE: map features in, `road-context` out, and its
// answers handed to the two that need them: the correction of the ground
// (geo-system) and the solver of the heights (osm-scene).
//
// Worked out once per scene and kept against its list of features: with the
// relief on it is read from the elevation before that is corrected. Without
// relief it comes from the map's tags alone.

import type { OsmFeature } from './osm-features'
import { latLonToNormalized } from './geo-math'
import { groundWithBeds, roadContextSteps, type ContextWay, type RoadContext } from './road-context'
import type { P2 } from './relief-cut'
import type { Steps } from './steps'

export interface SceneRoadContext extends RoadContext {
  /** Normalized position of the local origin, and metres to normalized. */
  origin: { nx: number; ny: number }
  mToN: number
}

const STREET = /^(primary|secondary|tertiary|unclassified|residential|living_street)$/
const MAIN = /^(motorway|trunk|primary|secondary|tertiary)$/

/**
 * `groundM` is the elevation before any correction, normalized in and metres
 * out; null on the flat map. `bareEarth`: it is a survey of the ground itself.
 */
export function* sceneRoadContextSteps(
  features: ReadonlyArray<OsmFeature>, mToN: number, groundM: ((nx: number, ny: number) => number) | null, bareEarth: boolean, flatM = 0,
): Steps<SceneRoadContext | null> {
  const roads = features.filter((f) => f.kind === 'road' && f.ring && f.ring.length >= 2 && f.widthM !== undefined && f.widthM > 0
    && !f.style.crossing && !f.style.accessKind && f.vertical)
  const sunk = (f: OsmFeature): boolean => f.vertical!.structure === 'tunnel' || f.vertical!.structure === 'trench'
  const main = (f: OsmFeature): boolean => MAIN.test(f.style.highway ?? '') && !f.vertical!.carPark && !f.style.roundabout
  if (!roads.some((f) => sunk(f) && main(f))) return null
  const first = latLonToNormalized(roads[0].ring![0].lat, roads[0].ring![0].lon), o = { nx: first.nx, ny: first.ny }
  const local = (q: { lat: number; lon: number }): P2 => { const n = latLonToNormalized(q.lat, q.lon); return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN } }
  const ways: ContextWay[] = roads.map((f) => ({
    id: f.id, points: f.ring!.map(local), halfWidthM: f.widthM! / 2, structure: f.vertical!.structure, layer: f.vertical!.layer,
    main: main(f), link: f.style.link, driven: f.style.roadClass === 'vehicular',
    street: !f.style.link && STREET.test(f.style.highway ?? ''),
  }))
  yield
  const made = yield* roadContextSteps(ways, groundM ? (x, y) => groundM(o.nx + x * mToN, o.ny + y * mToN) : () => flatM, !!groundM && bareEarth)
  return made && { ...made, origin: o, mToN }
}

/** How much the ground is raised at a normalized position, metres. */
export const raisedM = (c: SceneRoadContext, nx: number, ny: number): number =>
  c.fill?.((nx - c.origin.nx) / c.mToN, (ny - c.origin.ny) / c.mToN) ?? 0

/** The ground for the solver, which also knows the sunk roads. */
export const groundForSolver = (c: SceneRoadContext, groundM: (nx: number, ny: number) => number): ((nx: number, ny: number) => number) =>
  groundWithBeds(groundM, (nx, ny, ux, uy) => c.bedAt((nx - c.origin.nx) / c.mToN, (ny - c.origin.ny) / c.mToN, ux, uy))

/**
 * What of a way lies on the street, as lines in its own frame: a road in a
 * cutting has no say over the ground beside it. Null when all of it does.
 */
export function onStreet<T extends P2>(c: SceneRoadContext, id: string, line: ReadonlyArray<T>): Array<Array<T | P2>> | null {
  const at = c.ways.get(id)
  if (!at || line.length < 2 || at.every((q) => q.stretch === 'grade' || q.stretch === 'viaduct')) return null
  const down = at.filter((q) => q.stretch !== 'grade')
  const from = down[0].s, to = down[down.length - 1].s
  const out: Array<Array<T | P2>> = [[], []]
  let s = 0
  const cut = (a: P2, b: P2, t: number): P2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  line.forEach((p, i) => {
    const l = i ? Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) : 0, before = s
    s += l
    if (i && before < from && s > from) out[0].push(cut(line[i - 1], p, (from - before) / l))
    if (i && before < to && s > to) out[1].push(cut(line[i - 1], p, (to - before) / l))
    if (s <= from) out[0].push(p)
    if (s >= to) out[1].push(p)
  })
  return out.filter((l) => l.length > 1 && l.some((p) => Math.hypot(p.x - l[0].x, p.y - l[0].y) > 0.5))
}

/** The features with every roof over a sunk road (`covered`) carried as the tunnel it is. */
export function withRoofs(features: ReadonlyArray<OsmFeature>, c: SceneRoadContext | null): OsmFeature[] {
  if (!c?.roofs.size) return features as OsmFeature[]
  return features.map((f) => (c.roofs.has(f.id) && f.vertical ? { ...f, vertical: { ...f.vertical, structure: 'tunnel' as const, layer: Math.min(-1, f.vertical.layer) } } : f))
}

const kept = new WeakMap<object, SceneRoadContext>()

/** Kept against the scene's own list of features; `null` forgets it. */
export function keepRoadContext(features: ReadonlyArray<OsmFeature>, context: SceneRoadContext | null): void {
  if (context) kept.set(features, context); else kept.delete(features)
}

export const roadContextOf = (features: ReadonlyArray<OsmFeature>): SceneRoadContext | null => kept.get(features) ?? null
