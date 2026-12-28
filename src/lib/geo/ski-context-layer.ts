// ─── ski-context-layer ────────────────────────────────────────────────────────
// A ski area on the ordinary map: pistes painted on the ground (ski-ground-shader),
// lifts that work their line (ski-lifts3d), marker poles, nets and the woods round
// them, from the ski data of the district's own reply (ski-context).
//
// geo-system owns one. Order of a build: `prepareSteps` before the other layers (they ask
// `clears` where not to plant), `buildSteps` out of the scene, `commit` in the frame
// the district goes up. Without ski data every call returns at once.
//
// Everything is in metres round the anchor (x east, y up, z south) under one group whose
// matrix turns that into the map's own units, so the builders are the twin's, unchanged.

import * as THREE from 'three'
import { latLonToNormalized, metresToNormalized, normalizedToLatLon } from './geo-math'
import { groundFrameFor, type LayerMeshOptions } from './osm-scene'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'
import { createWoods, markLine, markRing, mask, maskAt, type Mask, type Woods } from './alpine-woods'
import { mainAxis } from './building-soup'
import { alpineHouse, isAlpineVillage } from './alpine-houses'
import { PLATFORM_MIN_M2, buildPlatform, insidePlatform, platformFrom, platformHeight, ringAreaM2 } from './snow-platform'
import { buildRiverStones, riverStones } from './river-stones'
import { FOREST, lightForest } from './forest-shader'
import { isMemoryConstrained } from '../loading/device-profile'
import { propCapScale } from './scene-budget'
import { insideOrNearRing, isSkiArea, isSkiResort, isTrailPlace, skiReplacedBy, type ContextPiste, type SkiContext } from './ski-context'
import { FIELD_HALF_M, layPistes, planProjection, type PlanPoint as Pt } from './ski-context-field'
import type { LonLat } from '../ski/ski-data'
import { FIELD_REACH_M, insidePisteM, pistePoles, type FieldBox, type FieldPiste, type PisteField } from '../ski/piste-field'
import {
  SKI_GROUND, SNOW_CAP, attachSnowCap, attachTroddenSnow, attachWinterWater, lightSkiGround, packFieldSteps, placeSkiGround, setSkiColors, showSkiGround, type SkiGroundData,
} from '../ski/ski-ground-shader'
import { illustrativeSnowLineM, skiReliefSteps } from '../ski/ski-relief'
import { buildLifts3dSteps, ropeSegments, type BuiltLifts3d, type LiftDock } from '../ski/ski-lifts3d'
import { buildPisteFurniture } from '../ski/piste-furniture'
import { buildSkiHutsSteps, type HutSpot } from '../ski/ski-huts'
import { buildSkiSigns } from '../ski/ski-signs'
import { liftSpec } from '../ski/lift-types'
import { GUN_EVERY_M, buildSnowGuns } from '../ski/snow-guns'
import { MAST_EVERY_M, buildMasts, lampPools } from '../ski/night-runs'
import { deepSnow, paleShare, treeLineM, winterSnowLineM } from './woods-by-region'
import { trailDistanceM, type TrailField } from './trail-field'
import { buildTrailObjects, type TrailObjects } from './trail-objects'
import { mountainsShown } from './mountain-relief'
import { terraceWall } from './ski-places'
import { snowLodge } from './snow-lodges'
import { runs as liftRuns, sameStates, type SimLift, type SkiStates, type SkiThing } from '../ski/ski-states'
import { createStatePlates, type PlateSpot, type StatePlates } from '../ski/ski-state-plates'
import { showPisteStates } from '../ski/ski-ground-shader'
import { keptClear, snowBankSteps, type Street } from './snow-banks'

/** Half the side of the relief picture: past it the mountains keep the light of its edge. */
const RELIEF_HALF_M = 9000
/** The district's own trees cover this much, geo-system's BUILDINGS_HALF_SIZE_M. */
const DISTRICT_HALF_M = 700
/** Lifts reach further than anything else drawn; so many vehicles are plenty. */
const MAX_CONTEXT_VEHICLES = 2400
const FAR_TREES = 5200

export interface SkiSceneStats {
  pistes: number; lifts: number; vehicles: number; pylons: number; stations: number; poles: number; trees: number
  /** Houses drawn for places mapped as a point, and terraces beside any. */
  huts: number; terraces: number
  triangles: number; drawCalls: number; docked: number; snowLineM: number
  prepareMs: number; buildMs: number
}

export interface SkiMapLayer {
  /** True when the last data holds a ski area. */
  readonly present: boolean
  /** Is it a place to ski, and not a city with a cableway? Only then is there snow. */
  readonly resort: boolean
  /** Is there winter to switch on: a resort, or a mountain with paths? */
  readonly mountain: boolean
  /** Winter ground is on: snow lies, and what grows under it is not drawn. */
  readonly winter: boolean
  /** Winter, and the district itself up in the snow. */
  readonly white: boolean
  prepareSteps(ski: SkiContext | null, anchor: { lat: number; lon: number }): Steps<void>
  /** Is this place on a piste, or under a lift? Normalized planar coordinates. */
  clears(nx: number, ny: number): boolean
  buildSteps(opts: LayerMeshOptions, plans: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>, hasRelief: boolean): Steps<void>
  /** Put what was built in the scene, in place of what stood. */
  commit(root: THREE.Object3D): void
  /** The snow on the relief alone, before the district is built: with the area known, or by the depths measured here. Nothing once the area stands. */
  whitenSteps(opts: LayerMeshOptions, at: { lat: number; lon: number }, root: THREE.Object3D, measured: boolean): Steps<void>
  /** Winter on or off by hand; null = on when there is a ski area. */
  setWinter(on: boolean | null): void
  setOverlay(share: number): void
  /** `tint`: what the look does to the map's paint; the trees take it too. */
  setLight(toSun: THREE.Vector3, key: string, tint?: string, glow?: number): void
  /** The painted map's water colour (sRGB), so lakes freeze. */
  setWaterColor(hex: string | null, wood?: string | null): void
  /** After the map's root moved. */
  place(): void
  snowOn(object: THREE.Object3D): void
  /** Streets: the carriageway is cleared, the pavements are trodden snow. */
  treadSnow(object: THREE.Object3D): void
  /** Lakes under ice, rivers dark between snowy banks: only while it is winter. */
  freeze(object: THREE.Object3D): void
  /** The district's features as this resort has them (`alpineFeatures`). `groundM`: metres above the sea, near and far. */
  village(features: OsmFeature[], groundM?: (lat: number, lon: number) => number | null): OsmFeature[]
  /** Per frame: the far woods follow the view. */
  update(focus: THREE.Vector3, distanceM: number, eye?: THREE.Vector3): void
  /** The lifts and pistes on the map, for whoever knows what they are doing (ski-states). */
  things(): { lifts: SimLift[]; pistes: SkiThing[] }
  /** What each is doing: seen in the motion, on signs and on the runs. Null = no source, and nothing of it is built. */
  setStates(states: SkiStates | null): void
  /** Lifts with a state of their own are moving: draw every frame. */
  readonly riding: boolean
  /** Drive wheels in the user's models, planar normalized coordinates and height: the rope goes onto them. True when a lift will change for it. */
  setWheels(wheels: ReadonlyArray<{ nx: number; ny: number; up: number }>): boolean
  /** Lifts and runs as things that can be pressed (map-object-built). */
  features(): OsmFeature[]
  /** The near trees are being laid out anew: draw every frame. */
  readonly planting: boolean
  stats(): SkiSceneStats | null
  clear(): void
}

interface Built {
  lifts: BuiltLifts3d; spots: PlateSpot[]
  group: THREE.Group; ground: SkiGroundData; stats: SkiSceneStats; veg: Woods | null
  elevation: { scale: number; offset: number }
  /** Birches stand among the firs here. */
  birches: boolean
  /** What the winter switch shows and hides, past the shaders. */
  setWinter(on: boolean): void
  dispose(): void
}

export function createSkiMapLayer(): SkiMapLayer {
  let data: SkiContext | null = null
  let asked: SkiContext | null = null
  let key = ''
  let winterAsked: boolean | null = null
  let anchor = { nx: 0, ny: 0, mToN: 1 }
  let project = planProjection({ lat: 0, lon: 0 })
  let field: PisteField | null = null
  let packed: Uint16Array | undefined
  let laid: FieldPiste[] = []
  let source: ContextPiste[] = []
  let colors: Array<string | null> = [null], snows: number[] = [0]
  let trails: TrailField | null = null
  let site = { lat: 0, lon: 0 }
  let liftLines: Pt[][] = []
  let woods: Pt[][] = []
  /** The district's own woods, and what stands or runs in it: no tree there. */
  let ownWoods: Pt[][] = [], built: Mask | null = null
  /** Outlines of the great decks a run ends on (snow-platform). */
  let decks: Pt[][] = []
  /** Its rivers' outlines, and what goes over them. */
  /** Ploughed streets, and what else must stay clear of the walls beside them. */
  let streets: Street[] = [], paved: Pt[][] = [], houses: Pt[][] = []
  /** Mapped scree the ground paints itself. */
  let rocks: Pt[][] = []
  let rivers: Pt[][] = [], crossings: Mask | null = null
  /** The district lies below the snow (a town down the valley): the slopes above are white, its roofs are not. */
  let below = false
  let next: Built | null = null
  let shown: Built | null = null
  /** The snow lies already and the area does not stand yet. */
  let early: { frame: THREE.Object3D; elevation: Built['elevation']; bare: boolean } | null = null
  const layOut = (o: THREE.Object3D, a: typeof anchor): void => {
    o.position.set(a.nx, a.ny, 0)
    o.scale.setScalar(a.mToN)
    // Metres with y up into the map's plane with z up.
    o.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
  }
  const endEarly = (): void => { early?.frame.removeFromParent(); early = null }
  const snowLineFor = (ski: SkiContext, metresAt: (p: Pt) => number, hasRelief: boolean): number => {
    // On the flat map there is no altitude to go by: the whole resort is under snow.
    if (!hasRelief) return -1e4
    const ends = ski.lifts.flatMap((l) => [l.line[0], l.line[l.line.length - 1]]).map(([lon, lat]) => metresAt(project(lon, lat)))
    return ends.length === 0 ? winterSnowLineM(site.lat, site.lon)
      : deepSnow(site.lat, site.lon) > 0 ? Math.min(illustrativeSnowLineM(ends), winterSnowLineM(site.lat, site.lon)) : illustrativeSnowLineM(ends)
  }
  let prepareMs = 0
  let states: SkiStates | null = null, plates: StatePlates | null = null, pressable: OsmFeature[] | null = null
  let wheels: Array<Pt & { y: number }> = []

  /** The runs' states drawn as a picture, one colour each: closed red, unknown green, open blue. */
  const paintRuns = (s: SkiStates): THREE.Texture | null => {
    if (!field || typeof document === 'undefined') return null
    const size = isMemoryConstrained() ? 1024 : 2048, c = document.createElement('canvas')
    c.width = c.height = size
    const g = c.getContext('2d')
    if (!g) return null
    const k = size / (field.w * field.cell), px = (p: Pt): [number, number] => [(p.x - field!.x0) * k, (p.z - field!.z0) * k]
    g.fillStyle = '#000'; g.fillRect(0, 0, size, size) // theme-allow-color: three codes, not colours anybody sees
    g.lineCap = g.lineJoin = 'round'
    const path = (l: readonly Pt[]): void => l.forEach((p, i) => (i ? g.lineTo(...px(p)) : g.moveTo(...px(p))))
    // Areas first: a run drawn as a line across one is the more particular of the two.
    for (const area of [true, false]) laid.forEach((p, i) => {
      if (p.area !== area) return
      const st = s.runs.get(source[i].id) ?? 'unknown'
      g.strokeStyle = g.fillStyle = st === 'open' ? '#0000ff' : st === 'unknown' ? '#00ff00' : '#ff0000' // theme-allow-color: three codes, not colours anybody sees
      g.beginPath(); path(p.pts)
      if (area) { g.closePath(); for (const h of p.holes ?? []) { path(h); g.closePath() } g.fill('evenodd'); g.lineWidth = 6 * k; g.stroke() }
      else { g.lineWidth = (p.widthM + 6) * k; g.stroke() }
    })
    const t = new THREE.DataTexture(new Uint8Array(g.getImageData(0, 0, size, size).data.buffer), size, size, THREE.RGBAFormat, THREE.UnsignedByteType)
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }
  const applyStates = (runsToo = true): void => {
    if (!states || !shown) {
      plates?.dispose(); plates = null
      shown?.lifts.setRunning(null)
      showPisteStates(null)
      return
    }
    const s = states
    shown.lifts.setRunning(new Map([...s.lifts].map(([id, v]) => [id, liftRuns(v) ? 'run' : v === 'unknown' ? 'unknown' : 'stop'])))
    if (!plates || plates.mesh.parent !== shown.group) {
      plates?.dispose()
      plates = createStatePlates(shown.spots)
      if (plates) shown.group.add(plates.mesh)
    }
    plates?.set(s)
    if (runsToo) showPisteStates(painted() ? paintRuns(s) : null)
  }

  const line = (l: readonly LonLat[]): Pt[] => l.map(([lon, lat]) => project(lon, lat))
  // Where people ski it is winter until somebody says otherwise; on a mountain with only paths, summer.
  const winter = (): boolean => (isSkiResort(data) ? winterAsked ?? true : isTrailPlace(data) ? winterAsked ?? false : false)
  const painted = (): boolean => isSkiResort(data) || isTrailPlace(data)
  const applyWinter = (): void => {
    SKI_GROUND.uSkiSnow.value = winter() ? 1 : 0
    FOREST.uFirSnow.value = winter() && !below ? 1 : 0
    FOREST.uFirPowder.value = data ? deepSnow(site.lat, site.lon) : 0
    SNOW_CAP.uSnowCap.value = winter() && !below ? 0.94 : 0
    shown?.setWinter(winter())
  }

  const layer: SkiMapLayer = {
    get present() { return data !== null },
    get resort() { return isSkiResort(data) },
    get mountain() { return painted() },
    get winter() { return winter() },
    get white() { return winter() && !below },

    *prepareSteps(ski, at) {
      // Paths alone make a mountain only where the relief says there is one.
      if (ski && ski.lifts.length === 0 && ski.pistes.length === 0 && !mountainsShown()) ski = null
      const k = `${at.lat},${at.lon}`
      if (ski === asked && k === key) return
      asked = ski; key = k; pressable = null
      data = null; field = null; laid = []; source = []; liftLines = []; woods = []; ownWoods = []; built = null; streets = []; paved = []; houses = []; rocks = []; decks = []; rivers = []; crossings = null; below = false; trails = null; site = at
      if (!isSkiArea(ski)) { applyWinter(); return }
      const t0 = performance.now()
      // The worker sends it done; only a reply from elsewhere is laid out here.
      const done = ski.laid ?? layPistes(ski, at, isMemoryConstrained() ? 1024 : 2048)
      const n = latLonToNormalized(done.centre.lat, done.centre.lon)
      anchor = { nx: n.nx, ny: n.ny, mToN: metresToNormalized(done.centre.lat) }
      project = planProjection(done.centre)
      laid = done.shapes; source = done.source; colors = done.colors; snows = done.snows; field = done.field; trails = done.trails
      liftLines = ski.lifts.filter((l) => l.kind !== 'magic_carpet').map((l) => line(l.line))
      woods = isSkiResort(ski) || isTrailPlace(ski) ? ski.woods.map(line) : []
      yield
      packed = yield* packFieldSteps(field)
      data = ski
      applyWinter()
      prepareMs = performance.now() - t0
    },

    clears(nx, ny) {
      if (!data || !field) return false
      const x = (nx - anchor.nx) / anchor.mToN, z = -(ny - anchor.ny) / anchor.mToN
      return cleared(field, liftLines, x, z) || onTrail(trails, x, z)
    },

    *buildSteps(opts, plans, hasRelief) {
      next?.dispose(); next = null
      if (!data || !field) return
      const t0 = performance.now()
      const f = field, ski = data
      const frame = groundFrameFor(opts)
      const bareAt = (x: number, z: number): number | null => {
        const y = frame.groundZ(anchor.nx + x * anchor.mToN, anchor.ny - z * anchor.mToN) / anchor.mToN
        return Number.isFinite(y) ? y : null
      }
      // The decks over the river first: what stands on them stands at their height.
      const platforms = decks.map((d) => platformFrom(d, bareAt)).filter((d) => d !== null)
      const groundAt = platforms.length === 0 ? bareAt : (x: number, z: number): number | null => {
        const on = platforms.find((d) => insidePlatform(d, x, z))
        return on ? platformHeight(on, x, z) : bareAt(x, z)
      }
      const k = opts.exaggeration && opts.exaggeration > 0 ? opts.exaggeration : 1
      const elevation = { scale: 1 / k, offset: opts.anchorElevationM ?? 0 }

      const birch = birchAt(ski, site, woods)
      // Outlines asked for round the lifts end where the wood does. The map's own paint of a whole country does not.
      const lastTree = birch || woods.length === 0 ? treeLineM(site.lat, site.lon) : undefined
      const reliefBox: FieldBox = { minX: -RELIEF_HALF_M, minZ: -RELIEF_HALF_M, maxX: RELIEF_HALF_M, maxZ: RELIEF_HALF_M }
      const relief = yield* skiReliefSteps({ box: reliefBox, cellM: isMemoryConstrained() ? 50 : 30, groundAt, woods: [...woods, ...ownWoods], rocks, birchAt: birch ? (x, z, y) => birch(x, z, y * elevation.scale + elevation.offset) : undefined })

      // The model takes the place of the station it stands on (ski-context `skiReplacedBy`).
      const rings: LonLat[][] = plans.map((p) => p.map((v) => {
        const g = normalizedToLatLon(v.x, v.y)
        return [g.lon, g.lat] as LonLat
      }))
      const taken = skiReplacedBy(ski, rings)
      const planRings = plans.map((p) => p.map((v) => ({ x: (v.x - anchor.nx) / anchor.mToN, z: -(v.y - anchor.ny) / anchor.mToN })))
      const docks = new Map<string, { first?: LiftDock; last?: LiftDock }>()
      for (const { liftId, end } of taken.liftEnds) {
        const lift = ski.lifts.find((l) => l.id === liftId)
        if (!lift) continue
        const l = line(lift.line)
        const at = dockPoint(end === 'first' ? l[0] : l[l.length - 1], end === 'first' ? l[1] : l[l.length - 2], planRings)
        const mapped = end === 'first' ? l[0] : l[l.length - 1], next = end === 'first' ? l[1] : l[l.length - 2]
        // A model with a drive wheel says where the rope turns; any other is guessed from its outline.
        const wheel = wheels.map((w) => ({ w, d: Math.hypot(w.x - mapped.x, w.z - mapped.z) })).filter((w) => w.d < 40).sort((a, b) => a.d - b.d)[0]?.w
        docks.set(liftId, { ...docks.get(liftId), [end]: wheel ? { ...wheel, levelM: mouthM(wheel, next, planRings) } : { ...at, y: null } })
      }
      yield

      const scale = propCapScale()
      const proj = { project, groundAt }
      const stations = ski.stations.filter((s) => !taken.stationIds.includes(s.id))
      const lifts: BuiltLifts3d = yield* buildLifts3dSteps(ski.lifts, stations, proj, {
        capScale: scale, maxVehicles: MAX_CONTEXT_VEHICLES, docks, buildingsElsewhere: true, onRun: (x, z) => insidePisteM(f, x, z) > -2.5,
      })
      yield
      const group = new THREE.Group()
      group.name = 'ski-context'
      group.userData.illustrative = 'snow by rule of altitude, slope and aspect: not the current snow'
      group.add(lifts.group)
      const cables = cableLines(ski, lifts)
      if (cables) lifts.group.add(cables)
      yield
      // The model stands where a hut is mapped, or the hut keeps its place.
      const inPlan = (p: LonLat): boolean => rings.some((r) => r.length >= 3 && insideOrNearRing(p, r, 6))
      const huts = yield* buildSkiHutsSteps(ski.places.filter((p) => !inPlan(p.at)).slice(0, Math.max(8, Math.round(60 * scale))).map((p): HutSpot => {
        const at = project(p.at[0], p.at[1])
        return {
          kind: p.kind, name: p.name, ...at, toSnow: p.toSnow, terrace: p.terrace !== false,
          wall: p.footprint ? terraceWall(p.footprint.map(([lon, lat]) => project(lon, lat)), p.toSnow) : null,
        }
      }), groundAt)
      group.add(huts.group)
      const signposts: TrailObjects | null = trails && ski.paths ? buildTrailObjects(ski.paths, line, groundAt, scale) : null
      if (signposts) group.add(signposts.group)
      const signs = buildSkiSigns([...lifts.signs, ...huts.signs, ...(signposts?.signs ?? [])])
      if (signs) group.add(signs.mesh)
      yield
      // Neither a pole nor a snow gun stands on a street, in a car park, in a house or in the model.
      const kept = mask(DISTRICT_HALF_M + 100, 2.5)
      for (const r of [...paved, ...houses, ...planRings]) markRing(kept, r)
      for (const s of streets) markLine(kept, s.line, s.halfM + 1)
      const poles = pistePoles(f, laid, 45, Math.round(1500 * scale), { x: 0, z: 0 }).filter((p) => !maskAt(kept, p.x, p.z))
        .filter((p, i, all) => !all.some((q, j) => j < i && colors[laid[q.piste].cls] === colors[laid[p.piste].cls] && Math.hypot(q.x - p.x, q.z - p.z) < 14))
      // One side of a lit run, the same all the way down.
      const lit = source.map((p) => !!p.lit), masts = lit.some(Boolean) ? pistePoles(f, laid, MAST_EVERY_M, 3000, { x: 0, z: 0 }).filter((p) => p.side > 0 && lit[p.piste]).slice(0, Math.round(500 * scale)) : []
      const night = buildMasts(masts, groundAt)
      if (night) group.add(night.group)
      for (const d of platforms) group.add(buildPlatform(d, bareAt))
      const stones = buildRiverStones(riverStones(rivers, (x, z) => maskAt(crossings, x, z) || platforms.some((d) => insidePlatform(d, x, z)), DISTRICT_HALF_M, Math.round(1400 * scale)), bareAt)
      if (stones) group.add(stones)
      // Runs through the woods that a groomer goes over. Where metres of snow fall nobody makes any.
      const treesEnd = treeLineM(site.lat, site.lon), made = deepSnow(site.lat, site.lon) > 0.3 || !isSkiResort(ski) ? [] : pistePoles(f, laid, GUN_EVERY_M, 4000, { x: 0, z: 0 })
        .filter((p) => p.side > 0 && snows[laid[p.piste].cls] === 0 && !lit[p.piste] && (groundAt(p.x, p.z) ?? 0) * elevation.scale + elevation.offset < treesEnd - 150 && !maskAt(kept, p.x, p.z) && !maskAt(kept, p.x - Math.cos(p.heading) * p.side * 2, p.z + Math.sin(p.heading) * p.side * 2)).slice(0, Math.round(500 * scale))
      const guns = buildSnowGuns(made, groundAt)
      if (guns) group.add(guns.group)
      const furniture = buildPisteFurniture({
        poles, field: f, groundAt,
        pistes: laid.map((p, i) => ({ ref: source[i].ref, color: colors[p.cls] ?? null, difficulty: source[i].difficulty })),
        wands: ski.pistes.filter((p) => !p.area && (p.type === 'freeride' || p.type === 'skitour')).map((p) => line(p.line)),
        plans: laid,
      })
      if (furniture.group) group.add(furniture.group)
      yield
      const deep = deepSnow(site.lat, site.lon)
      let banks: THREE.Mesh | null = null
      if (deep > 0.3 && streets.length > 0 && winter() && !below) {
        const clear = keptClear(streets, paved, houses, DISTRICT_HALF_M)
        yield
        const walls = yield* snowBankSteps(streets, clear, (x, z) => insidePisteM(f, x, z) > -1, groundAt, deep, Math.round(70_000 * scale))
        if (walls.position.length > 0) {
          const g = new THREE.BufferGeometry()
          g.setAttribute('position', new THREE.BufferAttribute(walls.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(walls.normal, 3))
          const white = new THREE.MeshLambertMaterial({ color: '#f4f7fb' }) // theme-allow-color: 3D scene material
          attachSnowCap(white)
          banks = new THREE.Mesh(g, white)
          banks.name = 'snow-banks'; banks.userData.estimated = 'that a plough left a wall, and its height'
          group.add(banks)
        }
        yield
      }
      const veg = painted() && (winter() || woods.length > 0) ? createWoods({
        rings: [...woods, ...ownWoods], halfM: FIELD_HALF_M, groundAt, elevation, // A birch far off is six triangles, a fir some sixty.
        cap: Math.round(FAR_TREES * scale * (birch ? 1.6 : 1)),
        treeLineM: treeLineM(site.lat, site.lon), birchAt: birch ?? undefined, powder: deepSnow(site.lat, site.lon), endsAtM: hasRelief ? lastTree : undefined,
        blocked: (x, z) => maskAt(built, x, z) || onTrail(trails, x, z) || (cleared(f, liftLines, x, z) && !gladeAt(f, snows, x, z)),
      }) : null
      if (veg) { group.add(veg.built.group); veg.setWinter(winter()); veg.update(0, 0, 700) }

      const snowLineM = snowLineFor(ski, (p) => (groundAt(p.x, p.z) ?? 0) / k + elevation.offset, hasRelief)
      // What rides the ropes is moved by its vertex shader, which the shadow pass does not know of.
      group.traverse((o) => { o.receiveShadow = /ski-hut/.test(o.name); if (/stations|pylon|hut-houses|gun-/.test(o.name)) o.castShadow = true })
      const spots: PlateSpot[] = []
      for (const l of ski.lifts) {
        const sup = lifts.supports.get(l.id)
        if (!sup || sup.length < 2) continue
        const low = sup[sup.length - 1].base < sup[0].base ? sup[sup.length - 1] : sup[0]
        spots.push({ id: l.id, kind: 'lift', color: null, text: title(l), x: low.x, y: low.y + 7, z: low.z })
      }
      const named = new Set<string>()
      laid.map((p, i) => ({ p, s: source[i] })).filter(({ s }) => s.name || s.ref).sort((a, b) => b.p.pts.length - a.p.pts.length).forEach(({ p, s }) => {
        // A run cut in pieces has one sign, on its longest.
        const text = title(s)
        if (named.has(text) || spots.length > 220) return
        named.add(text)
        const mid = p.area ? p.pts.reduce((a, q) => ({ x: a.x + q.x / p.pts.length, z: a.z + q.z / p.pts.length }), { x: 0, z: 0 }) : p.pts[p.pts.length >> 1]
        spots.push({ id: s.id, kind: 'run', color: colors[p.cls] ?? null, text, ...mid, y: (groundAt(mid.x, mid.z) ?? 0) + 3 })
      })
      next = {
        lifts, spots, group, elevation, veg, birches: birch !== null,
        ground: { field: f, packed, relief: relief.data, rw: relief.w, rh: relief.h, reliefBox, colors, snows, snowLineM, treeLineM: hasRelief ? lastTree : undefined, trails, pools: masts.length > 0 ? lampPools(f, masts) : null },
        stats: {
          pistes: laid.length, lifts: ski.lifts.length, vehicles: lifts.stats.vehicles, pylons: lifts.stats.pylons,
          stations: lifts.stats.stations, poles: poles.length, trees: veg?.built.stats.trees ?? 0,
          huts: huts.houses, terraces: huts.terraces,
          triangles: lifts.stats.triangles + furniture.triangles + (guns?.triangles ?? 0) + huts.triangles + (signs?.triangles ?? 0) + (night?.triangles ?? 0) + (banks ? banks.geometry.attributes.position.count / 3 : 0) + (signposts?.triangles ?? 0), drawCalls: 0, docked: lifts.stats.docked, snowLineM,
          prepareMs, buildMs: performance.now() - t0,
        },
        setWinter(on) { huts.setWinter(on); veg?.setWinter(on); if (banks) banks.visible = on },
        dispose() {
          group.removeFromParent()
          for (const o of [stones, ...group.children.filter((c) => c.name === 'ski-platform')]) o?.traverse((m) => {
            if ((m as THREE.Mesh).isMesh) { (m as THREE.Mesh).geometry.dispose(); ((m as THREE.Mesh).material as THREE.Material).dispose() }
          })
          huts.dispose(); signs?.dispose(); banks?.geometry.dispose(); (banks?.material as THREE.Material | undefined)?.dispose(); night?.dispose(); guns?.dispose(); signposts?.dispose()
          lifts.dispose(); furniture.dispose(); veg?.built.dispose()
          cables?.geometry.dispose(); (cables?.material as THREE.Material | undefined)?.dispose()
          group.clear()
        },
      }
    },

    *whitenSteps(opts, at, root, measured) {
      const ski = data, bare = !painted()
      if (shown || (early && early.bare === bare) || (bare && !(measured && !ski && !asked && winterAsked !== false))) return
      const n = latLonToNormalized(at.lat, at.lon), a = bare ? { nx: n.nx, ny: n.ny, mToN: metresToNormalized(at.lat) } : anchor
      const frame = groundFrameFor(opts), k = opts.exaggeration && opts.exaggeration > 0 ? opts.exaggeration : 1
      const elevation = { scale: 1 / k, offset: opts.anchorElevationM ?? 0 }
      const groundAt = (x: number, z: number): number | null => {
        const y = frame.groundZ(a.nx + x * a.mToN, a.ny - z * a.mToN) / a.mToN
        return Number.isFinite(y) ? y : null
      }
      const reliefBox: FieldBox = { minX: -RELIEF_HALF_M, minZ: -RELIEF_HALF_M, maxX: RELIEF_HALF_M, maxZ: RELIEF_HALF_M }
      // Coarse: it is on screen for as long as the district takes.
      const relief = yield* skiReliefSteps({ box: reliefBox, cellM: 60, groundAt, woods: bare ? [] : woods })
      // The area may have been built, or taken away, between two slices.
      if (shown || data !== ski) return
      const f: PisteField = bare || !field ? { w: 2, h: 2, cell: 2 * FIELD_HALF_M, x0: -2 * FIELD_HALF_M, z0: -2 * FIELD_HALF_M, dist: new Float32Array(8).fill(-32), cls: new Uint8Array(4), covered: 0 } : field
      endEarly()
      early = { frame: new THREE.Object3D(), elevation, bare }
      layOut(early.frame, a)
      root.add(early.frame)
      if (bare) SKI_GROUND.uSkiSnow.value = 1
      else applyWinter()
      showSkiGround({
        field: f, packed: bare ? undefined : packed, relief: relief.data, rw: relief.w, rh: relief.h, reliefBox, colors: bare ? [null] : colors, snows: bare ? [0] : snows,
        snowLineM: bare || !ski ? 1e5 : snowLineFor(ski, (p) => (groundAt(p.x, p.z) ?? 0) / k + elevation.offset, true), trails: bare ? null : trails,
      })
      layer.place()
    },

    commit(root) {
      if (!next) { if (!data) layer.clear(); return }
      shown?.dispose()
      shown = next; next = null
      const g = shown.group
      endEarly()
      layOut(g, anchor)
      root.add(g)
      showSkiGround(painted() ? shown.ground : null)
      applyWinter()
      if (states) applyStates()
      layer.place()
    },

    things() {
      if (!data) return { lifts: [], pistes: [] }
      return {
        lifts: data.lifts.map((l) => ({ id: l.id, name: l.name ?? undefined, ref: l.ref ?? undefined, lengthM: line(l.line).reduce((n, p, i, a) => (i ? n + Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) : 0), 0) })),
        pistes: source.map((p) => ({ id: p.id, name: p.name ?? undefined, ref: p.ref ?? undefined })),
      }
    },
    setStates(s) {
      if (sameStates(s, states)) return
      const runsToo = !s || !states || !sameStates({ lifts: s.lifts, runs: s.runs }, { lifts: s.lifts, runs: states.runs })
      states = s
      if (shown) applyStates(runsToo)
    },
    get riding() { return !!states && !!shown?.group.parent && shown.lifts.moving() },
    setWheels(list) {
      const now = list.map((w) => ({ x: (w.nx - anchor.nx) / anchor.mToN, z: -(w.ny - anchor.ny) / anchor.mToN, y: w.up / anchor.mToN }))
      const same = now.length === wheels.length && now.every((w, i) => Math.hypot(w.x - wheels[i].x, w.y - wheels[i].y, w.z - wheels[i].z) < 0.08)
      if (same) return false
      const near = (l: ReadonlyArray<Pt>): boolean => l.some((w) => liftLines.some((q) => [q[0], q[q.length - 1]].some((e) => Math.hypot(e.x - w.x, e.z - w.z) < 40)))
      const matters = near(now) || near(wheels)
      wheels = now
      return matters
    },
    features() {
      if (!data) return []
      const ring = (l: readonly LonLat[]) => l.map(([lon, lat]) => ({ lat, lon }))
      return pressable ??= [
        ...data.lifts.map((l) => ({ id: l.id, kind: 'furniture', name: title(l) || undefined, ring: ring(l.line), style: { skiLift: true }, height: NO_HEIGHT }) as unknown as OsmFeature),
        ...source.map((p) => ({ id: p.id, kind: 'furniture', name: title(p) || undefined, ring: ring(p.line), style: { piste: { widthM: p.area ? 0 : p.widthM ?? 0, area: p.area } }, height: NO_HEIGHT }) as unknown as OsmFeature),
      ]
    },

    setWinter(on) { winterAsked = on; applyWinter() },
    setOverlay(share) { SKI_GROUND.uSkiOverlay.value = Math.min(1, Math.max(0, share)) },
    setLight(toSun, keyColor, tint = '#ffffff', glow = 0) { // theme-allow-color: 3D scene material
      // A dark map is darkened no further by its look, and the snow and the woods are no map:
      // how dark it is, the lit windows know. The lamps of the runs go on with them.
      const t = Math.min(1, Math.max(0, (glow - 0.4) / 0.5)), night = t * t * (3 - 2 * t)
      SKI_GROUND.uSkiLamp.value = night
      const wood = new THREE.Color(tint)
      wood.r *= 1 - 0.80 * night; wood.g *= 1 - 0.76 * night; wood.b *= 1 - 0.66 * night
      lightSkiGround(toSun, keyColor); lightForest(toSun, wood)
    },
    setWaterColor(hex, wood = null) {
      if (hex) SKI_GROUND.uSkiWater.value.set(hex); else SKI_GROUND.uSkiWater.value.setRGB(-1, -1, -1)
      if (wood) SKI_GROUND.uSkiWood.value.set(wood); else SKI_GROUND.uSkiWood.value.setRGB(-1, -1, -1)
    },

    place() {
      const on = shown?.group ?? early?.frame
      if (!on?.parent) return
      on.updateWorldMatrix(true, false)
      // World y back to metres over the plane is the group's own y.
      placeSkiGround(on.matrixWorld, (shown ?? early)!.elevation)
    },

    snowOn(object) {
      if (!data) return
      object.traverse((o) => {
        const m = (o as THREE.Mesh).material
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) attachSnowCap(mat)
      })
    },

    treadSnow(object) {
      if (!isSkiResort(data)) return
      object.traverse((o) => {
        const m = (o as THREE.Mesh).material
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) attachTroddenSnow(mat)
      })
    },

    freeze(object) {
      if (!data) return
      object.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined
        if (m && !Array.isArray(m) && m.name === 'surface-water') attachWinterWater(m)
      })
    },

    village(features, groundM) {
      if (!painted() || !data) {
        const p = features.find((f) => f.kind === 'building')?.ring?.[0], up = p && groundM?.(p.lat, p.lon)
        return p && up != null && isAlpineVillage(p.lat, p.lon, up) ? alpineFeatures(features, false) : features
      }
      {
        const at = (g: { lat: number; lon: number }): Pt => project(g.lon, g.lat)
        const p = features.find((f) => f.kind === 'building')?.ring?.[0], here = p && groundM?.(p.lat, p.lon)
        const ends = here == null ? [] : data.lifts.flatMap((l) => [l.line[0], l.line[l.line.length - 1]]).map(([lon, lat]) => groundM!(lat, lon)).filter((m): m is number => m !== null && Number.isFinite(m))
        below = here != null && here < illustrativeSnowLineM(ends) - 40
        applyWinter()
        // A path the ground paints is not a ribbon over it as well.
        if (trails && data.paths) { const own = new Set(data.paths.trails.map((t) => t.id)); features = features.filter((w) => w.kind !== 'road' && w.kind !== 'bridge' || !own.has(w.id)) }
        // Stones as the slope has them, and not a smooth sheet laid over it.
        if (isTrailPlace(data) || deepSnow(site.lat, site.lon) > 0.3) {
          rocks = features.filter((w) => w.kind === 'rock' && !!w.ring).map((w) => w.ring!.map(at))
          features = features.filter((w) => w.kind !== 'rock' || !w.ring)
        }
        ownWoods = features.filter(isWood).map((w) => w.ring!.map(at))
        built = occupied(features, at)
        const ploughed = features.filter((w) => w.kind === 'road' && !!w.ring && w.widthM !== undefined && !w.style.bridge && PLOUGHED.has(w.style.highway ?? ''))
        streets = ploughed.map((w) => ({ line: w.ring!.map(at), halfM: w.widthM! / 2, major: MAIN_STREET.has(w.style.highway ?? '') }))
        paved = features.filter((w) => w.kind !== 'building' && !!w.ring && !!w.style.parking).map((w) => w.ring!.map(at))
        houses = features.filter((w) => w.kind === 'building' && !!w.ring).map((w) => w.ring!.map(at))
        rivers = features.filter((w) => w.kind === 'water' && !!w.ring && (w.waterCourse || w.style.waterKind === 'river')).map((w) => w.ring!.map(at))
        crossings = rivers.length > 0 ? occupied(features.filter((c) => c.kind === 'road' || c.kind === 'bridge' || c.kind === 'building'), at) : null
        const on = features.filter((d) => isDeck(d) && field !== null && carriesRun(field, d.ring!.map(at)))
        decks = on.map((d) => d.ring!.map(at))
        if (on.length > 0) { const gone = new Set(on); features = features.filter((d) => !gone.has(d)) }
      }
      const f = field, halls = new Map<string, number>()
      for (const s of data.stations) {
        if (!s.footprint) continue
        // As high as the rope that goes in, and the wheel's own room over it.
        for (const l of data.lifts) if ([l.line[0], l.line[l.line.length - 1]].some((p) => insideOrNearRing(p, s.footprint!, 4))) {
          halls.set(s.id, Math.max(halls.get(s.id) ?? 0, liftSpec(l).stationM + 3.2))
        }
      }
      const huts = new Set(data.places.map((p) => p.buildingId).filter((id): id is string => !!id))
      return alpineFeatures(features, layer.white, {
        town: below, snowCountry: deepSnow(site.lat, site.lon) > 0.3,
        halls, huts,
        piste: f ? (lat, lon) => { const p = project(lon, lat); return insidePisteM(f, p.x, p.z) } : undefined,
      })
    },

    update(focus, distanceM, eye) {
      layer.place()
      FOREST.uFirRound.value.z = 0
      FOREST.uFirApart.value = shown?.group.parent ? 1 : 0
      if (!shown?.veg || !shown.group.parent) return
      // The painted birches are the weaker half of the pair, so there the round leans towards
      // the eye. Painted firs pass for firs: their round stays on what one looks at.
      const p = shown.group.worldToLocal(eye && shown.birches ? focus.clone().lerp(eye, 0.32) : focus.clone())
      if (shown.veg.update(p.x, p.z, distanceM, 1.5)) shown.stats.trees = shown.veg.built.stats.trees
      const { x, z, reach } = shown.veg.round
      const at = shown.group.localToWorld(p.set(x, 0, z)), wx = at.x, wz = at.z
      FOREST.uFirRound.value.set(wx, wz, shown.group.localToWorld(p.set(x + reach, 0, z)).distanceTo(new THREE.Vector3(wx, p.y, wz)))
    },

    get planting() { return shown?.veg?.planting ?? false },

    stats: () => {
      if (!shown) return null
      let calls = 0
      // The near half of a pair with nothing near is no call.
      shown.group.traverseVisible((o) => { if (((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine) && (o as THREE.InstancedMesh).count !== 0) calls++ })
      return { ...shown.stats, drawCalls: calls }
    },

    clear() {
      next?.dispose(); next = null
      if (early) { endEarly(); showSkiGround(null) }
      if (!shown) return
      shown.dispose(); shown = null
      applyStates()
      showSkiGround(null)
    },
  }
  setSkiColors([])
  return layer
}

/** In the strip a path keeps clear of trunks. */
function onTrail(f: TrailField | null, x: number, z: number): boolean {
  if (!f) return false
  const { d, look } = trailDistanceM(f, x, z)
  return look !== null && d < look.halfM + 0.9
}

/** Between the trees of a gladed run, where two in five of them stand. */
function gladeAt(f: PisteField, snows: readonly number[], x: number, z: number): boolean {
  const i = Math.floor((x - f.x0) / f.cell), j = Math.floor((z - f.z0) / f.cell)
  if (i < 0 || j < 0 || i >= f.w || j >= f.h || snows[f.cls[j * f.w + i]] !== 3) return false
  const h = Math.sin(Math.floor(x / 5.4) * 12.9898 + Math.floor(z / 5.4) * 78.233) * 43758.5453
  return h - Math.floor(h) < 0.42
}

/** How many of the trees are birches at a place: the region's share, unless the wood's own tag says. Null = none here. */
function birchAt(ski: SkiContext, site: { lat: number; lon: number }, rings: readonly Pt[][]): ((x: number, z: number, elevationM: number) => number) | null {
  if (paleShare(site.lat, site.lon, treeLineM(site.lat, site.lon)) <= 0 && paleShare(site.lat, site.lon, 0) <= 0) return null
  const tagged = mask(FIELD_HALF_M, 20)
  ski.woodLeaf?.forEach((leaf, i) => { if (leaf && rings[i]) markRing(tagged, rings[i], leaf === 'broad' ? 2 : 3) })
  return (x, z, m) => {
    const i = Math.floor((x + tagged.half) / tagged.cell), j = Math.floor((z + tagged.half) / tagged.cell)
    const said = i >= 0 && j >= 0 && i < tagged.n && j < tagged.n ? tagged.on[j * tagged.n + i] : 0
    return said === 2 ? 0.95 : said === 3 ? 0.04 : paleShare(site.lat, site.lon, m)
  }
}

/** On a piste with its edge, or in the strip felled under a lift. */
function cleared(f: PisteField, lifts: ReadonlyArray<ReadonlyArray<Pt>>, x: number, z: number): boolean {
  if (insidePisteM(f, x, z) > -Math.min(5, FIELD_REACH_M)) return true
  for (const l of lifts) for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i]
    if (Math.min(a.x, b.x) - 9 > x || Math.max(a.x, b.x) + 9 < x || Math.min(a.z, b.z) - 9 > z || Math.max(a.z, b.z) + 9 < z) continue
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0
    if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < 9) return true
  }
  return false
}

/**
 * Where a lift ends when a model stands at its station: on the line's own axis, inside
 * the wall it comes through. An ESTIMATE of the wheel's place unless the model says it.
 */
export function dockPoint(end: Pt, before: Pt, plans: ReadonlyArray<ReadonlyArray<Pt>>): Pt {
  const dx = end.x - before.x, dz = end.z - before.z, len = Math.hypot(dx, dz) || 1
  const ux = dx / len, uz = dz / len
  // From outside inwards, a little past the mapped end too: the first wall met, and 6 m on.
  let first = Infinity, last = -Infinity
  for (const ring of plans) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i]
    const ex = b.x - a.x, ez = b.z - a.z, det = ux * ez - uz * ex
    if (Math.abs(det) < 1e-9) continue
    const s = ((a.x - before.x) * ez - (a.z - before.z) * ex) / det, t = ((a.x - before.x) * uz - (a.z - before.z) * ux) / det
    if (t < 0 || t > 1 || s < 0 || s > len + 60) continue
    first = Math.min(first, s); last = Math.max(last, s)
  }
  if (!(first < Infinity)) return end
  const at = Math.min(first + 6, (first + last) / 2)
  return { x: before.x + ux * at, z: before.z + uz * at }
}

const NO_HEIGHT = { heightM: 0, minHeightM: 0, basis: 'default', estimated: true }

/** From the wheel to where the line leaves the model's outline, less the eaves: so far the rope is level. */
export function mouthM(wheel: Pt, to: Pt, plans: ReadonlyArray<ReadonlyArray<Pt>>): number {
  const dx = to.x - wheel.x, dz = to.z - wheel.z, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len
  let far = 0
  for (const ring of plans) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], ex = ring[i].x - a.x, ez = ring[i].z - a.z, det = ux * ez - uz * ex
    if (Math.abs(det) < 1e-9) continue
    const s = ((a.x - wheel.x) * ez - (a.z - wheel.z) * ex) / det, t = ((a.x - wheel.x) * uz - (a.z - wheel.z) * ux) / det
    if (t >= 0 && t <= 1 && s > far && s < 45) far = s
  }
  return Math.max(0, far - 1.6)
}

const title = (x: { name?: string | null; ref?: string | null }): string => (x.name ? (x.ref && !x.name.includes(x.ref) ? `${x.ref} ${x.name}` : x.name) : x.ref ?? '')

function cableLines(ski: SkiContext, lifts: BuiltLifts3d): THREE.LineSegments | null {
  const pos: number[] = []
  for (const lift of ski.lifts) {
    const sup = lifts.supports.get(lift.id), spec = lifts.specs.get(lift.id)
    if (sup && spec) ropeSegments(spec, sup, undefined, pos)
  }
  if (pos.length === 0) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const out = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2a2d31', transparent: true, opacity: 0.8 })) // theme-allow-color: 3D scene material
  out.name = 'ski-lift-cables'
  return out
}

// ── What the district's own features become in a ski area ─────────────────────

const isDeck = (f: OsmFeature): boolean => f.kind === 'bridge' && f.widthM === undefined && !!f.ring && f.ring.length >= 4

/** Is there groomed ground somewhere on it? Otherwise it is a bridge like any other. */
function carriesRun(f: PisteField, ring: Pt[]): boolean {
  if (ringAreaM2(ring) < PLATFORM_MIN_M2) return false
  const m = mask(Math.max(...ring.map((p) => Math.max(Math.abs(p.x), Math.abs(p.z)))) + 5, 6)
  markRing(m, ring)
  return m.on.some((v, k) => v !== 0 && insidePisteM(f, -m.half + ((k % m.n) + 0.5) * m.cell, -m.half + (Math.floor(k / m.n) + 0.5) * m.cell) > 0)
}

/** Ground with its own planting: stems of bamboo, rows of graves, the gravel of a dry garden. No crowns there. */
const ownPlanting = (f: OsmFeature): boolean => !!f.style.bamboo || !!f.style.graves || f.style.garden?.kind === 'dry'
export const isWood = (f: OsmFeature): boolean => f.kind === 'green' && f.style.cover === 'forest' && !!f.ring && f.ring.length >= 3 && !ownPlanting(f)

/** Roads, houses, water and everything else a tree cannot stand on, in the district. */
function occupied(features: ReadonlyArray<OsmFeature>, at: (g: { lat: number; lon: number }) => Pt): Mask {
  const m = mask(DISTRICT_HALF_M + 100, 2.5)
  for (const f of features) {
    if ((f.kind === 'green' && !ownPlanting(f)) || f.kind === 'tree') continue
    if (!f.ring || f.ring.length < 2) continue
    const ring = f.ring.map(at)
    // A way is its centreline and a width; an area is its outline.
    if (f.widthM !== undefined && f.kind !== 'water') markLine(m, ring, f.widthM / 2 + 2.5)
    else {
      markRing(m, ring)
      // Clear of a house's walls, and of the banks of a river.
      markLine(m, [...ring, ring[0]], f.kind === 'building' ? 4 : 2.5)
    }
  }
  return m
}

const MAIN_STREET = new Set(['primary', 'secondary', 'tertiary', 'unclassified'])
const PLOUGHED = new Set([...MAIN_STREET, 'residential', 'service', 'living_street'])
const UNCLEARED = new Set(['track', 'path', 'bridleway'])
/** Ways groomers go over in winter; a public street stays a street. */
const GROOMED_OVER = new Set(['service', 'footway', 'cycleway', 'pedestrian'])

export interface ResortKnows {
  /** Mapped buildings a lift ends in, and how high its hall must be, metres. */
  halls: ReadonlyMap<string, number>
  /** Buildings a hut or a restaurant of the mountain is in. */
  huts: ReadonlySet<string>
  /** Metres inside the groomed ground, negative outside. */
  piste?: (lat: number, lon: number) => number
  /** The district is a town down the valley, below the snow. */
  town?: boolean
  /** Deep-snow country: blocks and lodges as they build them there (snow-lodges). */
  snowCountry?: boolean
}

/** The features as a mountain village has them; `winter` also takes away what lies under the snow. */
export function alpineFeatures(features: OsmFeature[], winter: boolean, knows?: ResortKnows): OsmFeature[] {
  const own = features.map((f) => (knows ? resortBuilding(f, knows) : alpineHouse(f)))
  const reached = winter && knows?.piste ? stillReached(features, knows.piste) : null
  return (knows?.snowCountry ? own : withAlpineRoofs(own)).flatMap((f) => {
    // A paved walk nobody mapped, guessed along a river: right in a city, wrong down a ski slope.
    if (f.kind === 'road' && f.id.startsWith('promenade-')) return []
    // Nobody clears a tennis court either, where a metre and a half of snow lies.
    if (winter && knows?.snowCountry && (f.style.court || f.style.sport)) return []
    if (winter && f.kind === 'road' && !f.style.bridge) {
      // Nobody clears a farm track or a mountain path: under snow there is nothing of it to see.
      if (UNCLEARED.has(f.style.highway ?? '')) return []
      // Nor the access road a piste goes over: it ends at one edge and goes on at the other.
      if (knows?.piste && GROOMED_OVER.has(f.style.highway ?? '')) return reached?.get(f.id) ?? [f]
    }
    // A walkers' bench on a slope is under the pass of the groomer, or taken in for the winter.
    if (winter && f.kind === 'furniture' && f.point && knows?.piste && knows.piste(f.point.lat, f.point.lon) > 0) return []
    // A ploughed car park has no planted islands to plough round.
    if (winter && f.style.parking) return [{ ...f, style: { ...f.style, lot: { ...f.style.lot, cleared: true } } }]
    // Woods at the height of a ski lift are conifers unless the map says otherwise.
    // One hand plants all the woods of a mountain (alpine-woods), in the village and above it.
    if (knows && isWood(f)) return [{ ...f, style: { ...f.style, plantedApart: true } }]
    if (f.kind === 'green' && f.style.coverShape === undefined) return [{ ...f, style: { ...f.style, coverShape: 'needleleaf' as const } }]
    return [f]
  })
}

function planAreaM2(f: OsmFeature): number {
  const r = f.ring ?? [], k = Math.cos(((r[0]?.lat ?? 0) * Math.PI) / 180) * 111_320
  return ringAreaM2(r.map((p) => ({ x: (p.lon - r[0].lon) * k, z: (r[0].lat - p.lat) * 110_574 })))
}

function resortBuilding(f: OsmFeature, knows: ResortKnows): OsmFeature {
  if (f.kind !== 'building' || f.isBuildingPart) return f
  const hall = knows.halls.get(f.id)
  if (hall !== undefined) {
    // A guess of three metres put a low roof across the cabins' way in.
    const height = f.height.estimated && f.height.heightM < hall ? { ...f.height, heightM: hall } : f.height
    // One roof over a hall of many corners is level: a ridge laid along its longest wall came out bent.
    return { ...f, height, style: { ...f.style, roofTagged: f.style.roofTagged || isAngled(f.ring), alpine: f.style.wallMaterial || f.style.wallColor ? undefined : 'hall', wallMaterial: f.style.wallMaterial ?? 'concrete', roofMaterial: f.style.roofMaterial ?? 'slate' } }
  }
  if (knows.snowCountry) return f.ring ? snowLodge(f, planAreaM2(f), isPlain(f.ring)) : f
  // Down in a town the blocks are blocks: only what is as small as a house gets a house's look.
  if (knows.town && (f.height.heightM > 11 || planAreaM2(f) > 420)) return f
  if (knows.huts.has(f.id)) return { ...f, style: { ...f.style, wallMaterial: f.style.wallMaterial ?? 'wood' } }
  if (f.style.wallMaterial || f.style.wallColor || f.style.monument || f.height.heightM > 24) return f
  return alpineHouse(f)
}

/** True when an outline turns inwards somewhere, by more than a survey's own error. */
function isAngled(ring: OsmFeature['ring']): boolean {
  if (!ring || ring.length < 6) return false
  const kx = Math.cos((ring[0].lat * Math.PI) / 180), n = ring.length - 1
  let left = 0, right = 0
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n]
    const ax = (b.lon - a.lon) * kx, ay = b.lat - a.lat, bx = (c.lon - b.lon) * kx, by = c.lat - b.lat
    const s = (ax * by - ay * bx) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1)
    if (s > 0.25) left++; else if (s < -0.25) right++
  }
  return Math.min(left, right) > 0
}

type Way = OsmFeature & { ring: NonNullable<OsmFeature['ring']> }

/**
 * What is left of the ways a run goes over. Of a road cut in two only the part a plough can
 * still drive to is cleared: the piece between two runs, or the one that goes on up the hill
 * behind the last of them, is under the snow until spring. Ways nothing crosses are not in the map.
 */
export function stillReached(features: ReadonlyArray<OsmFeature>, inside: (lat: number, lon: number) => number): Map<string, OsmFeature[]> {
  const out = new Map<string, OsmFeature[]>(), cut: Array<{ id: string; piece: Way }> = []
  const cleared = new Set<string>()
  const cell = (lat: number, lon: number): [number, number] => [Math.round(lat * 27_600), Math.round(lon * 27_600 * Math.cos((lat * Math.PI) / 180))]
  // Every place a cleared way goes by, in squares of four metres.
  const clear = (w: Way): void => {
    for (let i = 0; i < w.ring.length; i++) {
      const a = w.ring[Math.max(0, i - 1)], b = w.ring[i], n = Math.max(1, Math.ceil(Math.hypot(b.lat - a.lat, b.lon - a.lon) * 27_600))
      for (let k = 0; k <= n; k++) cleared.add(cell(a.lat + ((b.lat - a.lat) * k) / n, a.lon + ((b.lon - a.lon) * k) / n).join())
    }
  }
  const touches = (p: { lat: number; lon: number }): boolean => {
    const [i, j] = cell(p.lat, p.lon)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (cleared.has(`${i + a},${j + b}`)) return true
    return false
  }
  for (const f of features) {
    if (f.kind !== 'road' || !f.ring || f.ring.length < 2 || f.widthM === undefined || UNCLEARED.has(f.style.highway ?? '')) continue
    const pieces = !f.style.bridge && GROOMED_OVER.has(f.style.highway ?? '') ? offPiste(f, inside) : [f]
    if (pieces.length === 1 && pieces[0] === f) { clear(f as Way); continue }
    out.set(f.id, [])
    for (const piece of pieces) cut.push({ id: f.id, piece: piece as Way })
  }
  for (let more = true, left = cut; more;) {
    more = false
    const wait: typeof cut = []
    for (const c of left) {
      if (!touches(c.piece.ring[0]) && !touches(c.piece.ring[c.piece.ring.length - 1])) { wait.push(c); continue }
      out.get(c.id)!.push(c.piece); clear(c.piece); more = true
    }
    left = wait
  }
  return out
}

/** The pieces of a way that lie off the groomed snow; the first keeps its id, as in way-clip. */
export function offPiste(f: OsmFeature, inside: (lat: number, lon: number) => number): OsmFeature[] {
  if (!f.ring || f.widthM === undefined || f.ring.length < 2) return [f]
  const pts: Array<OsmFeature['ring'] extends (infer P)[] | undefined ? P : never> = []
  for (let i = 1; i < f.ring.length; i++) {
    const a = f.ring[i - 1], b = f.ring[i]
    const len = Math.hypot((b.lon - a.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180), (b.lat - a.lat) * 110_574), n = Math.max(1, Math.ceil(len / 5))
    for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push(k === n ? b : k === 0 ? a : { ...a, lat: a.lat + ((b.lat - a.lat) * k) / n, lon: a.lon + ((b.lon - a.lon) * k) / n })
  }
  const under = pts.map((p) => inside(p.lat, p.lon) > 1.5)
  if (!under.some(Boolean)) return [f]
  const runs: typeof pts[] = []
  let run: typeof pts = []
  pts.forEach((p, i) => { if (!under[i]) run.push(p); else { if (run.length > 2) runs.push(run); run = [] } })
  if (run.length > 2) runs.push(run)
  return runs.map((ring, i) => ({ ...f, id: i === 0 ? f.id : `${f.id}:p${i}`, ring }))
}

/**
 * Buildings of a ski village whose roof nobody mapped: pitched, as mountain roofs are.
 * An estimate, so `roofTagged` stays false; a mapped shape is never touched, nor is
 * anything too big, too tall or too thin to carry one ridge.
 */
/** Fills most of the box laid along its longest side. */
function isPlain(ring: ReadonlyArray<{ lat: number; lon: number }>): boolean {
  const k = Math.cos((ring[0].lat * Math.PI) / 180), at = ring.map((p) => ({ x: (p.lon - ring[0].lon) * k, y: p.lat - ring[0].lat }))
  const u = mainAxis(at), a = at.map((p) => p.x * u.x + p.y * u.y), b = at.map((p) => p.y * u.x - p.x * u.y)
  let area = 0
  for (let i = 0, j = at.length - 1; i < at.length; j = i++) area += at[j].x * at[i].y - at[i].x * at[j].y
  const box = (Math.max(...a) - Math.min(...a)) * (Math.max(...b) - Math.min(...b))
  return box > 0 && Math.abs(area) / 2 / box > 0.8
}

export function withAlpineRoofs(features: OsmFeature[]): OsmFeature[] {
  return features.map((f) => {
    if (f.kind !== 'building' || !f.ring || f.holes?.length || f.style.roofTagged || f.isBuildingPart || f.style.monument) return f
    if (f.style.roofShape !== 'flat') return f
    const kx = 111_320 * Math.cos((f.ring[0].lat * Math.PI) / 180), ky = 110_574
    let area = 0
    for (let i = 0, j = f.ring.length - 1; i < f.ring.length; j = i++) {
      area += (f.ring[j].lon - f.ring[0].lon) * kx * (f.ring[i].lat - f.ring[0].lat) * ky - (f.ring[i].lon - f.ring[0].lon) * kx * (f.ring[j].lat - f.ring[0].lat) * ky
    }
    area = Math.abs(area) / 2
    // Past that size only a plain block has one roof: a ridge laid over wings comes out bent.
    const plain = isPlain(f.ring)
    if (area < 35 || area > (plain ? 2600 : 1100) || (!plain && f.ring.length > 13)) return f
    return { ...f, style: { ...f.style, roofShape: 'gabled' as const, roofAngleDeg: 24 } }
  })
}
