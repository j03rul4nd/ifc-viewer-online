// ─── train-layer ──────────────────────────────────────────────────────────────
// The moving trains of the map: answers of a feed in, cars on the rails out.
//
// It is made when somebody switches trains on and thrown away when they are
// switched off; until then none of this is loaded.

import * as THREE from 'three'
import type { OsmFeature } from '../geo/osm-features'
import type { LayerMeshOptions } from '../geo/osm-scene'
import { carPoses, platformsBeside, type Beside, type P3 } from './rail-tracks'
import { createCarMaker } from './car-maker'
import { CAR_SPECS, carKindOf } from './car-types'
import { buildTrainScene, placeInMap, type GivenRails, type SolvedDepths, type TrainScene } from './train-scene'
import { createTrainMeshes, type DrawnTrain } from './train-mesh'
import { feedServices, mappedServices, ServiceFinder, type FeedStation, type Service, type TrainRecord } from './train-service'
import { TrainMotion } from './train-motion'

/** A train the feed has not named for this long is gone. */
const GONE_MS = 100_000
/** The colour of a line that has none on the map. */
// theme-allow-color: the paint of a train in the 3D scene whose line has no colour
const PLAIN = '#7d8894'

interface Moving { delayS: number | null; motion: TrainMotion; service: Service; seen: number; colour: THREE.Color; number: string; guess: boolean; /** The station it was last said to stand at. */ stood: string | null; /** As last drawn. */ now?: { cars: P3[]; u: number; v: number; reported: boolean } }

export interface TrainStatus {
  /** Trains with a car on the map. */
  drawn: number
  /** Of those, standing where the feed puts them; the others' place is worked out. */
  reported: number
  /** Trains on the map in a tunnel, which only the see-through view shows. */
  below: number
  /** Trains on the map standing at a platform nobody named. */
  guessed: number
  /** When the feed made the answer on show, ms; 0 before the first. */
  answerAt: number
}

/** One train as it is on the map now, for whoever points at it. */
export interface TrainPlace {
  id: string; number: string; line: string; colour: string | null
  /** Middles of its cars, front first, in the layer's own metres (z up). */
  cars: P3[]
  /** Metres a second. */
  speed: number
  /** Standing here, or on its way there. Empty where the line leaves the map. */
  stop: string
  standing: boolean
  /** Standing where its source put it; any other place is worked out. */
  reported: boolean
  guess: boolean
  /** Seconds late, when its source says. */
  delayS: number | null
  /** The mapped ways of its track. */
  ways: ReadonlyArray<string>
}

export interface TrainLayer {
  readonly group: THREE.Group
  /** The city that was built, and rails whose height a scene gives. Trains already running stay on their rails. */
  setScene(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions, underground: boolean, given?: ReadonlyArray<GivenRails>, depths?: SolvedDepths): void
  /** Stations of a real feed. Without them the lines are the map's own. */
  setStations(list: ReadonlyArray<Omit<FeedStation, 'x' | 'y'> & { lat: number; lon: number }> | null): void
  /** Services now on the map, for the simulator. */
  services(): ReadonlyArray<Service>
  onServices(cb: ((s: ReadonlyArray<Service>) => void) | null): void
  report(records: ReadonlyArray<TrainRecord>, now: number): void
  update(now: number, eye?: THREE.Vector3 | null): void
  /** Something is on the move: the map must be drawn every frame. */
  moving(): boolean
  status(): TrainStatus
  /** Every train that is drawn. */
  places(): TrainPlace[]
  /** Pictures at a fixed time step: the layer's own clock, ms. Null is the wall clock. */
  setClock(ms: number | null): void
  clock(): number | null
  /** How dark it is, 0 to 1, in the map's own light. */
  setNight(k: number): void
  dispose(): void
}

export function createTrainLayer(opts: { weak?: boolean } = {}): TrainLayer {
  const at3 = new THREE.Vector3(), meshes = createTrainMeshes({ reach: opts.weak ? 0.4 : 1, maker: createCarMaker() }), trains = new Map<string, Moving>()
  let scene: TrainScene | null = null, services: Service[] = [], finder = new ServiceFinder([])
  let stations: Parameters<TrainLayer['setStations']>[0] = null, under = false
  let told: ((s: ReadonlyArray<Service>) => void) | null = null
  let last: { records: ReadonlyArray<TrainRecord>; now: number } | null = null
  let state: TrainStatus = { drawn: 0, reported: 0, below: 0, guessed: 0, answerAt: 0 }, busy = false, held: number | null = null

  /** Platforms along a track, worked out for the first train on it. */
  let edges = new Map<string, Beside[]>()
  const besideOf = (track: Service['track'], platforms: TrainScene['platforms']): Beside[] => { const had = edges.get(track.id); if (had) return had; const b = platformsBeside(track, platforms); edges.set(track.id, b); return b }

  const serve = (): void => {
    if (!scene) return
    const s = scene
    services = stations
      ? feedServices(s.tracks, s.platforms, stations.map((x) => ({ ...x, ...s.toLocal(x.lat, x.lon) })))
      : mappedServices(s.tracks, s.platforms, s.places, { underground: under })
    finder = new ServiceFinder(services)
    // A rebuilt city has the same tracks: whoever was running on one goes on.
    for (const [id, t] of trains) {
      const same = services.find((n) => n.railway === t.service.railway && n.dir === t.service.dir && n.track.id === t.service.track.id && Math.abs(n.track.length - t.service.track.length) < 1)
      if (same) { t.service = same; if (!t.guess) finder.remember(id, same) } else trains.delete(id)
    }
    told?.(services)
    if (last) api.report(last.records, last.now)
  }

  const api: TrainLayer = {
    group: meshes.group,
    setScene(features, opts, underground, given, depths) {
      scene = buildTrainScene(features, opts, underground, given, depths); under = underground; edges = new Map()
      placeInMap(meshes.group, scene)
      serve()
    },
    setStations(list) { stations = list; trains.clear(); last = null; serve() },
    services: () => services,
    onServices(cb) { told = cb },
    report(records, now) {
      last = { records, now }
      // Those on their way first: they teach which track each direction uses.
      for (const r of [...records].sort((a, b) => Number(!a.to) - Number(!b.to))) {
        const at = finder.find(r)
        if (!at) continue
        let t = trains.get(r.id)
        if (!t || t.service !== at.service) {
          const leaves = !!t && t.stood === r.from && 'from' in at
          t = { delayS: null, motion: new TrainMotion(), service: at.service, seen: now, colour: new THREE.Color(at.service.colour ?? PLAIN), number: r.number, guess: false, stood: null }
          trains.set(r.id, t)
          // Another track than was guessed, but it starts from the same station.
          if (leaves && 'from' in at) t.motion.report({ at: at.from }, now)
        }
        t.seen = now
        t.stood = r.to ? null : r.from
        t.delayS = r.delayS ?? null
        t.guess = 'guess' in at && at.guess === true
        t.motion.report('at' in at ? { at: at.at } : { from: at.from, to: at.to }, now)
      }
    },
    update(wall, eye) {
      const now = held ?? wall, drawn: DrawnTrain[] = []
      let reported = 0, below = 0, guessed = 0, runs = false
      for (const [id, t] of trains) {
        if (Math.abs(now - t.seen) > GONE_MS) { trains.delete(id); continue }
        const { track, dir, cars } = t.service, at = t.motion.at(now), kind = carKindOf(track), spec = CAR_SPECS[kind], carM = track.carM ?? spec.pitch
        // Its middle stops at the middle of the platform.
        const head = dir * at.u + (dir * cars * carM) / 2
        const poses = carPoses(track, head, dir, cars, carM, (spec.bogies * carM) / spec.pitch)
        const beside = scene ? besideOf(track, scene.platforms) : []
        const seen = poses.flatMap((p, i) => (p.on && (under || !p.under) ? [{ ...p, along: p.s, platforms: beside.filter((b) => p.s > b.from && p.s < b.to).map((b) => ({ side: (b.side * dir) as 1 | -1, up: b.up })), first: i === 0, last: i === cars - 1 }] : []))
        t.now = seen.length > 0 ? { cars: seen.map((p) => ({ x: p.x, y: p.y, z: p.z })), u: at.u, v: at.v, reported: at.reported } : undefined
        if (seen.length === 0) { if (poses.some((p) => p.on)) below++; continue }
        if (at.reported) reported++
        if (t.guess && at.v === 0) guessed++
        runs ||= at.v > 0
        drawn.push({ colour: t.colour, kind, size: carM / spec.pitch, lit: track.given, gauge: track.gauge, wire: track.wire === true, street: track.system === 'tram', cars: seen })
      }
      // All of them standing: the map may rest, and wakes with the first to leave.
      busy = runs || meshes.waiting() || drawn.length !== state.drawn
      state = { drawn: drawn.length, reported, below, guessed, answerAt: last ? last.records.reduce((m, r) => Math.max(m, r.at), 0) : 0 }
      meshes.draw(drawn, eye ? meshes.group.worldToLocal(at3.copy(eye)) : null)
    },
    moving: () => busy,
    status: () => state,
    places: () => [...trains].flatMap(([id, t]): TrainPlace[] => {
      if (!t.now) return []
      const { service, now } = t, standing = now.v === 0
      const stop = standing ? service.stops.reduce((a, b) => (Math.abs(b.u - now.u) < Math.abs(a.u - now.u) ? b : a)) : service.stops.find((s) => s.u > now.u + 1)
      return [{ id, number: t.number, line: service.line, colour: service.colour ?? null, cars: now.cars, speed: now.v, stop: stop?.name ?? '', standing, reported: now.reported, guess: t.guess, delayS: t.delayS, ways: service.track.ways }]
    }),
    setNight: (k) => meshes.setNight(k),
    setClock(ms) { held = ms },
    clock: () => held,
    dispose() { trains.clear(); told = null; meshes.dispose() },
  }
  return api
}
