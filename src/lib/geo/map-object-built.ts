// ─── map-object-built ─────────────────────────────────────────────────────────
// Things of the `furniture` kind that are not street furniture: bus stops, and
// power lines, turbines, dams and tanks. How big each is for pressing it, what it
// is called, and which numbers a tag gave.
//
// The parser says what they are in `style.busStop` and `style.infra`. Both are
// read by shape, not by type: a feature without them is simply not one of these.
//
// PURE.

import type { OsmFeature } from './osm-features'

interface InfraLike {
  kind: string; kv?: number; heightM?: number; minor?: boolean
  hubM?: number; rotorM?: number; mw?: number; widthM?: number; pool?: { use?: string }; ride?: { form: string; solvedM?: number }
}
export interface BuiltThing {
  /** Key of `object.type`. */
  type: string
  form: 'post' | 'line' | 'area'
  /** Top and foot over the ground, and half its width, metres. */
  h: number
  low: number
  r: number
  /** A tag says how high it is. */
  tagged: boolean
  kv?: number
  rotorM?: number
  rotorTagged?: boolean
  /** Its height was worked out from its plan, not taken from its kind. */
  solved?: boolean
}

/** Usual height of the supports of a line and reach of its arms, by voltage. */
function lineSize(kv: number | undefined, minor: boolean): { h: number; arm: number } {
  const v = kv ?? (minor ? 20 : 132)
  if (minor && v < 45) return v < 1 ? { h: 8.5, arm: 0.6 } : { h: 11, arm: 1.1 }
  if (v >= 330) return { h: 50, arm: 10.5 }
  if (v >= 200) return { h: 40, arm: 7 }
  if (v >= 100) return { h: 30, arm: 4.6 }
  return v >= 45 ? { h: 23, arm: 3.2 } : { h: 16, arm: 2 }
}

const TYPE: Record<string, string> = {
  support: 'powerTower', line: 'powerLine', portal: 'powerTower', substation: 'substation', transformer: 'transformer', turbine: 'windTurbine',
  solar: 'solarField', dam: 'dam', mast: 'mast', water_tower: 'waterTower', chimney: 'chimney', tank: 'tank', silo: 'silo', pipeline: 'pipeline', conveyor: 'conveyor', pool: 'swimmingPool',
}
/** Usual height and half width of what stands by itself, metres. */
const USUAL: Record<string, { h: number; r: number }> = {
  mast: { h: 35, r: 1.5 }, water_tower: { h: 30, r: 5 }, chimney: { h: 45, r: 2 }, tank: { h: 12, r: 8 }, silo: { h: 18, r: 3 },
  transformer: { h: 3, r: 1.5 }, substation: { h: 6, r: 4 }, solar: { h: 2, r: 4 }, portal: { h: 14, r: 6 }, dam: { h: 10, r: 4 },
  pipeline: { h: 1.2, r: 0.6 }, pool: { h: 0.3, r: 3 }, conveyor: { h: 4, r: 1.2 },
}
/** Rides of a park: the word, the usual height and how far a line reaches to each side. */
const RIDE: Record<string, { type: string; h: number; r: number; line?: boolean }> = {
  coaster: { type: 'rollerCoaster', h: 20, r: 1.2, line: true }, monorail: { type: 'parkTrain', h: 4, r: 0.8, line: true }, flume: { type: 'logFlume', h: 8, r: 1.1, line: true },
  sledge: { type: 'tobogganRun', h: 1, r: 0.5, line: true }, slide: { type: 'waterSlide', h: 8, r: 0.8, line: true }, station: { type: 'rideStation', h: 6, r: 6 }, slideTower: { type: 'slideTower', h: 10, r: 4 },
  wheel: { type: 'bigWheel', h: 42, r: 20 }, carousel: { type: 'carousel', h: 6, r: 6 }, drop: { type: 'dropTower', h: 30, r: 4 }, swing: { type: 'swingRide', h: 11, r: 8 }, ship: { type: 'swingingShip', h: 10, r: 8 },
  bumper: { type: 'bumperCars', h: 5, r: 8 }, round: { type: 'fairgroundRide', h: 5, r: 6 },
}
export const BUILT_TYPES: readonly string[] = [...new Set(Object.values(TYPE)), 'busStop', 'busPlatform', 'skiLift', 'piste', ...Object.values(RIDE).map((r) => r.type)]

export function builtThing(f: OsmFeature): BuiltThing | null {
  if (f.kind !== 'furniture') return null
  const s = f.style as unknown as { furniture?: string; busStop?: unknown; busIsland?: unknown; infra?: InfraLike; skiLift?: boolean; piste?: { widthM: number; area: boolean } }
  // A lift is pressed by its ropes and vehicles, a run by its snow (ski-context-layer `features`).
  if (s.skiLift) return { type: 'skiLift', form: 'line', h: 14, low: 2, r: 4, tagged: false }
  if (s.piste) return { type: 'piste', form: s.piste.area ? 'area' : 'line', h: 0.8, low: -0.5, r: Math.max(6, (s.piste.widthM || 24) / 2), tagged: false }
  if (s.busStop) return { type: 'busStop', form: f.point ? 'post' : 'area', h: 3, low: 0, r: 2, tagged: false }
  if (s.busIsland) return { type: 'busPlatform', form: f.point ? 'post' : 'area', h: 0.3, low: 0, r: 2, tagged: false }
  const i = s.infra, ride = i?.ride && RIDE[i.ride.form]
  if (i?.kind === 'ride') return ride ? { type: ride.type, form: f.point ? 'post' : ride.line ? 'line' : 'area', h: i.heightM ?? i.ride!.solvedM ?? ride.h, low: 0, r: ride.r, tagged: i.heightM !== undefined, solved: i.ride!.solvedM !== undefined || undefined } : null
  // A fountain's basin is pressed as the water it also is.
  if (!i || !TYPE[i.kind] || i.pool?.use === 'basin') return null
  const type = TYPE[i.kind], tagged = i.heightM !== undefined, form = f.point ? 'post' as const : undefined
  if (i.kind === 'line') {
    const c = lineSize(i.kv, !!i.minor)
    // The wires hang between about half the height of the supports and their top.
    return { type, form: 'line', h: c.h, low: c.h * 0.45, r: c.arm, tagged: false, kv: i.kv }
  }
  if (i.kind === 'support') {
    const c = lineSize(i.kv, !!i.minor)
    return { type, form: 'post', h: i.heightM ?? c.h, low: 0, r: i.minor ? 0.5 : 2.5, tagged, kv: i.kv }
  }
  if (i.kind === 'turbine') {
    const rotorM = i.rotorM ?? (i.mw ? Math.min(240, 61 * Math.sqrt(i.mw)) : (i.hubM ?? 68) * 1.2)
    // The map's `height` is the tip's more often than the hub's: it is given as it is written.
    return { type, form: 'post', h: i.heightM ?? (i.hubM ?? rotorM * 0.82) + rotorM / 2, low: 0, r: 3, tagged, rotorM, rotorTagged: i.rotorM !== undefined }
  }
  const u = USUAL[i.kind] ?? { h: 5, r: 1 }
  const area = !form && (i.kind === 'substation' || i.kind === 'solar' || i.kind === 'transformer' || i.kind === 'pool' || closed(f))
  return { type, form: form ?? (area ? 'area' : 'line'), h: i.heightM ?? u.h, low: 0, r: i.widthM ? i.widthM / 2 : u.r, tagged, kv: i.kv }
}

const closed = (f: OsmFeature): boolean => {
  const r = f.ring
  return !!r && r.length > 3 && r[0].lat === r[r.length - 1].lat && r[0].lon === r[r.length - 1].lon
}
