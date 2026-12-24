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
import { isMemoryConstrained } from '../loading/device-profile'
import { propCapScale } from './scene-budget'
import { insideOrNearRing, isSkiArea, isSkiResort, skiReplacedBy, type ContextPiste, type SkiContext } from './ski-context'
import { FIELD_HALF_M, layPistes, planProjection, type PlanPoint as Pt } from './ski-context-field'
import type { LonLat } from '../ski/ski-data'
import { FIELD_REACH_M, insidePisteM, pistePoles, type FieldBox, type FieldPiste, type PisteField } from '../ski/piste-field'
import {
  SKI_GROUND, SNOW_CAP, attachSnowCap, attachWinterWater, lightSkiGround, packFieldSteps, placeSkiGround, setSkiColors, showSkiGround, type SkiGroundData,
} from '../ski/ski-ground-shader'
import { illustrativeSnowLineM, skiReliefSteps } from '../ski/ski-relief'
import { buildLifts3dSteps, ropeSegments, type BuiltLifts3d, type LiftDock } from '../ski/ski-lifts3d'
import { buildPisteFurniture } from '../ski/piste-furniture'
import { buildSkiHutsSteps, type HutSpot } from '../ski/ski-huts'
import { buildSkiSigns } from '../ski/ski-signs'
import { liftSpec } from '../ski/lift-types'
import { terraceWall } from './ski-places'
import { createVegetationLayer, type BuiltVegetation, type PlantedTree, type VegetationPlan } from '../ski/ski-vegetation'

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
  /** Winter ground is on: snow lies, and what grows under it is not drawn. */
  readonly winter: boolean
  prepareSteps(ski: SkiContext | null, anchor: { lat: number; lon: number }): Steps<void>
  /** Is this place on a piste, or under a lift? Normalized planar coordinates. */
  clears(nx: number, ny: number): boolean
  buildSteps(opts: LayerMeshOptions, plans: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>, hasRelief: boolean): Steps<void>
  /** Put what was built in the scene, in place of what stood. */
  commit(root: THREE.Object3D): void
  /** Winter on or off by hand; null = on when there is a ski area. */
  setWinter(on: boolean | null): void
  setOverlay(share: number): void
  setLight(toSun: THREE.Vector3, key: string): void
  /** The painted map's water colour (sRGB), so lakes freeze. */
  setWaterColor(hex: string | null, wood?: string | null): void
  /** After the map's root moved. */
  place(): void
  snowOn(object: THREE.Object3D): void
  /** Lakes under ice, rivers dark between snowy banks: only while it is winter. */
  freeze(object: THREE.Object3D): void
  /** The district's features as this resort has them (`alpineFeatures`). */
  village(features: OsmFeature[], groundM?: (lat: number, lon: number) => number | null): OsmFeature[]
  /** Per frame: the far woods follow the view. */
  update(focus: THREE.Vector3, distanceM: number): void
  stats(): SkiSceneStats | null
  clear(): void
}

interface Built {
  group: THREE.Group; ground: SkiGroundData; stats: SkiSceneStats; veg: Woods | null
  elevation: { scale: number; offset: number }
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
  let colors: Array<string | null> = [null]
  let liftLines: Pt[][] = []
  let woods: Pt[][] = []
  let next: Built | null = null
  let shown: Built | null = null
  let prepareMs = 0

  const line = (l: readonly LonLat[]): Pt[] => l.map(([lon, lat]) => project(lon, lat))
  const winter = (): boolean => isSkiResort(data) && (winterAsked ?? true)
  const applyWinter = (): void => {
    SKI_GROUND.uSkiSnow.value = winter() ? 1 : 0
    SNOW_CAP.uSnowCap.value = winter() ? 0.94 : 0
    shown?.setWinter(winter())
  }

  const layer: SkiMapLayer = {
    get present() { return data !== null },
    get resort() { return isSkiResort(data) },
    get winter() { return winter() },

    *prepareSteps(ski, at) {
      const k = `${at.lat},${at.lon}`
      if (ski === asked && k === key) return
      asked = ski; key = k
      data = null; field = null; laid = []; source = []; liftLines = []; woods = []
      if (!isSkiArea(ski)) { applyWinter(); return }
      const t0 = performance.now()
      // The worker sends it done; only a reply from elsewhere is laid out here.
      const done = ski.laid ?? layPistes(ski, at, isMemoryConstrained() ? 1024 : 2048)
      const n = latLonToNormalized(done.centre.lat, done.centre.lon)
      anchor = { nx: n.nx, ny: n.ny, mToN: metresToNormalized(done.centre.lat) }
      project = planProjection(done.centre)
      laid = done.shapes; source = done.source; colors = done.colors; field = done.field
      liftLines = ski.lifts.filter((l) => l.kind !== 'magic_carpet').map((l) => line(l.line))
      woods = isSkiResort(ski) ? ski.woods.map(line) : []
      yield
      packed = yield* packFieldSteps(field)
      data = ski
      applyWinter()
      prepareMs = performance.now() - t0
    },

    clears(nx, ny) {
      if (!data || !field) return false
      const x = (nx - anchor.nx) / anchor.mToN, z = -(ny - anchor.ny) / anchor.mToN
      return cleared(field, liftLines, x, z)
    },

    *buildSteps(opts, plans, hasRelief) {
      next?.dispose(); next = null
      if (!data || !field) return
      const t0 = performance.now()
      const f = field, ski = data
      const frame = groundFrameFor(opts)
      const groundAt = (x: number, z: number): number | null => {
        const y = frame.groundZ(anchor.nx + x * anchor.mToN, anchor.ny - z * anchor.mToN) / anchor.mToN
        return Number.isFinite(y) ? y : null
      }
      const k = opts.exaggeration && opts.exaggeration > 0 ? opts.exaggeration : 1
      const elevation = { scale: 1 / k, offset: opts.anchorElevationM ?? 0 }

      const reliefBox: FieldBox = { minX: -RELIEF_HALF_M, minZ: -RELIEF_HALF_M, maxX: RELIEF_HALF_M, maxZ: RELIEF_HALF_M }
      const relief = yield* skiReliefSteps({ box: reliefBox, cellM: isMemoryConstrained() ? 50 : 30, groundAt, woods })

      // The model takes the place of the station it stands on (ski-context `skiReplacedBy`).
      const rings: LonLat[][] = plans.map((p) => p.map((v) => {
        const g = normalizedToLatLon(v.x, v.y)
        return [g.lon, g.lat] as LonLat
      }))
      const taken = skiReplacedBy(ski, rings)
      const docks = new Map<string, { first?: LiftDock; last?: LiftDock }>()
      for (const { liftId, end } of taken.liftEnds) {
        const lift = ski.lifts.find((l) => l.id === liftId)
        if (!lift) continue
        const l = line(lift.line)
        const at = dockPoint(end === 'first' ? l[0] : l[l.length - 1], end === 'first' ? l[1] : l[l.length - 2],
          plans.map((p) => p.map((v) => ({ x: (v.x - anchor.nx) / anchor.mToN, z: -(v.y - anchor.ny) / anchor.mToN }))))
        docks.set(liftId, { ...docks.get(liftId), [end]: { ...at, y: null } })
      }
      yield

      const scale = propCapScale()
      const proj = { project, groundAt }
      const stations = ski.stations.filter((s) => !taken.stationIds.includes(s.id))
      const lifts: BuiltLifts3d = yield* buildLifts3dSteps(ski.lifts, stations, proj, {
        capScale: scale, maxVehicles: MAX_CONTEXT_VEHICLES, docks, buildingsElsewhere: true,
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
      const signs = buildSkiSigns([...lifts.signs, ...huts.signs])
      if (signs) group.add(signs.mesh)
      yield
      const poles = pistePoles(f, laid, 45, Math.round(1500 * scale), { x: 0, z: 0 })
      const furniture = buildPisteFurniture({
        poles, field: f, groundAt,
        pistes: laid.map((p, i) => ({ ref: source[i].ref, color: colors[p.cls] ?? null, difficulty: source[i].difficulty })),
        wands: ski.pistes.filter((p) => !p.area && (p.type === 'freeride' || p.type === 'skitour')).map((p) => line(p.line)),
        plans: laid,
      })
      if (furniture.group) group.add(furniture.group)
      yield
      const veg = winter() || woods.length > 0 ? createWoods(woods, f, liftLines, groundAt, elevation, Math.round(FAR_TREES * scale)) : null
      if (veg) { group.add(veg.built.group); veg.update(0, 0, 700) }

      const ends = ski.lifts.flatMap((l) => [l.line[0], l.line[l.line.length - 1]]).map(([lon, lat]) => {
        const p = project(lon, lat)
        return (groundAt(p.x, p.z) ?? 0) / k + elevation.offset
      })
      // On the flat map there is no altitude to go by: the whole resort is under snow.
      const snowLineM = hasRelief ? illustrativeSnowLineM(ends) : -1e4
      // What rides the ropes is moved by its vertex shader, which the shadow pass does not know of.
      group.traverse((o) => { o.receiveShadow = /ski-hut/.test(o.name); if (/stations|pylon|hut-houses/.test(o.name)) o.castShadow = true })
      next = {
        group, elevation, veg,
        ground: { field: f, packed, relief: relief.data, rw: relief.w, rh: relief.h, reliefBox, colors, snowLineM },
        stats: {
          pistes: laid.length, lifts: ski.lifts.length, vehicles: lifts.stats.vehicles, pylons: lifts.stats.pylons,
          stations: lifts.stats.stations, poles: poles.length, trees: veg?.built.stats.trees ?? 0,
          huts: huts.houses, terraces: huts.terraces,
          triangles: lifts.stats.triangles + furniture.triangles + huts.triangles + (signs?.triangles ?? 0), drawCalls: 0, docked: lifts.stats.docked, snowLineM,
          prepareMs, buildMs: performance.now() - t0,
        },
        setWinter: huts.setWinter,
        dispose() {
          group.removeFromParent()
          huts.dispose(); signs?.dispose()
          lifts.dispose(); furniture.dispose(); veg?.built.dispose()
          cables?.geometry.dispose(); (cables?.material as THREE.Material | undefined)?.dispose()
          group.clear()
        },
      }
    },

    commit(root) {
      if (!next) { if (!data) layer.clear(); return }
      shown?.dispose()
      shown = next; next = null
      const g = shown.group
      g.position.set(anchor.nx, anchor.ny, 0)
      g.scale.setScalar(anchor.mToN)
      // Metres with y up into the map's plane with z up.
      g.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
      root.add(g)
      showSkiGround(isSkiResort(data) ? shown.ground : null)
      applyWinter()
      layer.place()
    },

    setWinter(on) { winterAsked = on; applyWinter() },
    setOverlay(share) { SKI_GROUND.uSkiOverlay.value = Math.min(1, Math.max(0, share)) },
    setLight(toSun, keyColor) { lightSkiGround(toSun, keyColor) },
    setWaterColor(hex, wood = null) {
      if (hex) SKI_GROUND.uSkiWater.value.set(hex); else SKI_GROUND.uSkiWater.value.setRGB(-1, -1, -1)
      if (wood) SKI_GROUND.uSkiWood.value.set(wood); else SKI_GROUND.uSkiWood.value.setRGB(-1, -1, -1)
    },

    place() {
      if (!shown?.group.parent) return
      shown.group.updateWorldMatrix(true, false)
      // World y back to metres over the plane is the group's own y.
      placeSkiGround(shown.group.matrixWorld, shown.elevation)
    },

    snowOn(object) {
      if (!data) return
      object.traverse((o) => {
        const m = (o as THREE.Mesh).material
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) attachSnowCap(mat)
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
      if (!isSkiResort(data)) return features
      const f = field, halls = new Map<string, number>()
      for (const s of data.stations) {
        if (!s.footprint) continue
        const under = groundM ? s.footprint.map(([lon, lat]) => groundM(lat, lon)).filter((g): g is number => g !== null) : []
        for (const l of data.lifts) for (const [lon, lat] of [l.line[0], l.line[l.line.length - 1]]) {
          if (insideOrNearRing([lon, lat], s.footprint, 4)) halls.set(s.id, Math.max(halls.get(s.id) ?? 0, hallHeightM(liftSpec(l).stationM, groundM?.(lat, lon) ?? null, under)))
        }
      }
      const huts = new Set(data.places.map((p) => p.buildingId).filter((id): id is string => !!id))
      return alpineFeatures(features, winter(), {
        halls, huts,
        piste: f ? (lat, lon) => { const p = project(lon, lat); return insidePisteM(f, p.x, p.z) } : undefined,
      })
    },

    update(focus, distanceM) {
      layer.place()
      if (!shown?.veg || !shown.group.parent) return
      const p = shown.group.worldToLocal(focus.clone())
      if (shown.veg.update(p.x, p.z, distanceM)) shown.stats.trees = shown.veg.built.stats.trees
    },

    stats: () => {
      if (!shown) return null
      let calls = 0
      // The near half of a pair with nothing near is no call.
      shown.group.traverseVisible((o) => { if (((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine) && (o as THREE.InstancedMesh).count !== 0) calls++ })
      return { ...shown.stats, drawCalls: calls }
    },

    clear() {
      next?.dispose(); next = null
      if (!shown) return
      shown.dispose(); shown = null
      showSkiGround(null)
    },
  }
  setSkiColors([])
  return layer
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

// ── The woods past the district ───────────────────────────────────────────────

interface Woods { built: BuiltVegetation; update(x: number, z: number, distanceM: number): boolean }

function createWoods(
  rings: ReadonlyArray<ReadonlyArray<Pt>>, f: PisteField, lifts: ReadonlyArray<ReadonlyArray<Pt>>,
  groundAt: (x: number, z: number) => number | null, elevation: { scale: number; offset: number }, cap: number,
): Woods | null {
  if (rings.length === 0) return null
  const half = FIELD_HALF_M, n = 720, cell = (2 * half) / n
  const wood = new Uint8Array(n * n)
  for (const ring of rings) {
    const xs: number[] = []
    for (let j = 0; j < n; j++) {
      const z = -half + (j + 0.5) * cell
      xs.length = 0
      for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
        const a = ring[l], b = ring[k]
        if ((a.z > z) !== (b.z > z)) xs.push(a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x))
      }
      xs.sort((a, b) => a - b)
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let i = Math.max(0, Math.ceil((xs[k] + half) / cell - 0.5)); i < Math.min(n, (xs[k + 1] + half) / cell - 0.5); i++) {
          // The district plants its own woods.
          const x = -half + (i + 0.5) * cell
          if (Math.abs(x) >= DISTRICT_HALF_M || Math.abs(z) >= DISTRICT_HALF_M) wood[j * n + i] = 1
        }
      }
    }
  }
  const built = createVegetationLayer({ trees: cap, scrub: 1, rocks: 1 })
  let last: { x: number; z: number; near: number } | null = null
  return {
    built,
    update(x, z, distanceM) {
      // Only round the view: further off the ground itself is painted as wood from above.
      const near = Math.min(950, Math.max(300, distanceM * 0.9))
      if (last && Math.hypot(x - last.x, z - last.z) < near * 0.3 && Math.abs(near - last.near) / last.near < 0.35) return false
      last = { x, z, near }
      const reach = near * 1.25
      let covered = 0
      const ia = Math.max(0, Math.floor((x - reach + half) / cell)), ib = Math.min(n - 1, Math.floor((x + reach + half) / cell))
      const ja = Math.max(0, Math.floor((z - reach + half) / cell)), jb = Math.min(n - 1, Math.floor((z + reach + half) / cell))
      for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) covered += wood[j * n + i]
      const gap = Math.max(6.5, Math.sqrt((covered * cell * cell) / cap))
      const trees: PlantedTree[] = []
      // A lattice fixed to the ground, each tree shaken off its node: moving the view never moves a tree.
      for (let j = Math.ceil((z - reach) / gap); j <= (z + reach) / gap && trees.length < cap; j++) {
        for (let i = Math.ceil((x - reach) / gap); i <= (x + reach) / gap && trees.length < cap; i++) {
          const u = hash(i, j), v = hash(j + 57, i - 131)
          const tx = (i + (u - 0.5) * 0.9) * gap, tz = (j + (v - 0.5) * 0.9) * gap
          const a = Math.floor((tx + half) / cell), b = Math.floor((tz + half) / cell)
          if (a < 0 || b < 0 || a >= n || b >= n || wood[b * n + a] === 0) continue
          if ((tx - x) ** 2 + (tz - z) ** 2 > reach * reach || cleared(f, lifts, tx, tz)) continue
          const g = groundAt(tx, tz)
          if (g === null) continue
          // Height in the wood is unmapped: an estimate that falls towards the tree line.
          const high = Math.min(1, Math.max(0, (g * elevation.scale + elevation.offset - 1700) / 600))
          trees.push({ lon: tx, lat: tz, species: high > 0.25 ? 'uncinata' : 'sylvestris', heightM: (15 - 7 * high) * (0.75 + 0.5 * v), u })
        }
      }
      // Its `project` takes whatever pair the plan carries: here, metres already.
      built.update({ trees, scrub: [], rocks: [] } as unknown as VegetationPlan, { project: (px, pz) => ({ x: px, z: pz }), groundAt })
      return true
    },
  }
}

function hash(i: number, j: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// ── What the district's own features become in a ski area ─────────────────────

/**
 * How high a mapped hall must be for its rope: the wheel over the ground it stands on, its
 * own room, and what the ground falls to the lowest corner, where the building is measured
 * from. On level measures the cabins of a hall on a slope ran over its roof. An estimate.
 */
export function hallHeightM(stationM: number, at: number | null, corners: readonly number[]): number {
  const flat = stationM + 3.2
  if (at === null || corners.length === 0) return flat
  const fall = Math.max(0, at - Math.min(...corners)), rise = Math.min(2.2, Math.max(0, Math.max(...corners) - at))
  return Math.min(flat + 9, flat + fall + rise)
}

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
}

/** The features as a mountain village has them; `winter` also takes away what lies under the snow. */
export function alpineFeatures(features: OsmFeature[], winter: boolean, knows?: ResortKnows): OsmFeature[] {
  const own = knows ? features.map((f) => resortBuilding(f, knows)) : features
  return withAlpineRoofs(own).flatMap((f) => {
    // A paved walk nobody mapped, guessed along a river: right in a city, wrong down a ski slope.
    if (f.kind === 'road' && f.id.startsWith('promenade-')) return []
    if (winter && f.kind === 'road' && !f.style.bridge) {
      // Nobody clears a farm track or a mountain path: under snow there is nothing of it to see.
      if (UNCLEARED.has(f.style.highway ?? '')) return []
      // Nor the access road a piste goes over: it ends at one edge and goes on at the other.
      if (knows?.piste && GROOMED_OVER.has(f.style.highway ?? '')) return offPiste(f, knows.piste)
    }
    // Woods at the height of a ski lift are conifers unless the map says otherwise.
    if (f.kind === 'green' && f.style.coverShape === undefined) return [{ ...f, style: { ...f.style, coverShape: 'needleleaf' as const } }]
    return [f]
  })
}

function resortBuilding(f: OsmFeature, knows: ResortKnows): OsmFeature {
  if (f.kind !== 'building' || f.isBuildingPart) return f
  const hall = knows.halls.get(f.id)
  if (hall !== undefined) {
    // A guess of three metres put a low roof across the cabins' way in.
    const height = f.height.estimated && f.height.heightM < hall ? { ...f.height, heightM: hall } : f.height
    // One roof over a hall of many corners is level: a ridge laid along its longest wall came out bent.
    return { ...f, height, style: { ...f.style, roofTagged: f.style.roofTagged || isAngled(f.ring), wallMaterial: f.style.wallMaterial ?? 'concrete' } }
  }
  if (knows.huts.has(f.id)) return { ...f, style: { ...f.style, wallMaterial: f.style.wallMaterial ?? 'wood' } }
  if (f.style.wallMaterial || f.style.wallColor || f.style.monument || f.height.heightM > 24) return f
  // Walls nobody mapped, as mountain villages have them: boards, stone, or left as they are. An estimate.
  let h = 7
  for (let i = 0; i < f.id.length; i++) h = Math.imul(h ^ f.id.charCodeAt(i), 16777619) >>> 0
  const wall = h % 10 < 4 ? 'wood' : h % 10 < 6 ? 'stone' : null
  return wall ? { ...f, style: { ...f.style, wallMaterial: wall } } : f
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
    if (area < 35 || area > 1400) return f
    return { ...f, style: { ...f.style, roofShape: 'gabled' as const, roofAngleDeg: 24 } }
  })
}
