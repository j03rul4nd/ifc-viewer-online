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
import type { Steps } from './render-scheduler'
import { isMemoryConstrained } from '../loading/device-profile'
import { propCapScale } from './scene-budget'
import {
  isSkiArea, pisteColor, pisteConvention, skiReplacedBy, typicalPisteWidthM, type ContextPiste, type SkiContext,
} from './ski-context'
import type { LonLat } from '../ski/ski-data'
import { FIELD_REACH_M, insidePisteM, pisteFieldSteps, pistePoles, roundLine, type FieldBox, type FieldPiste, type PisteField } from '../ski/piste-field'
import {
  SKI_GROUND, SNOW_CAP, attachSnowCap, lightSkiGround, placeSkiGround, setSkiColors, showSkiGround, type SkiGroundData,
} from '../ski/ski-ground-shader'
import { illustrativeSnowLineM, skiReliefSteps } from '../ski/ski-relief'
import { buildLifts3d, sagPoint, offsetTrack, liftFamily, FAMILY, SAG_RATIO, type BuiltLifts3d, type LiftDock } from '../ski/ski-lifts3d'
import { buildPisteFurniture } from '../ski/piste-furniture'
import {
  createVegetationLayer, localFrame, planVegetation, toLocal, VEGETATION_CONFIG, WC, OSM_COVER, type BuiltVegetation, type LandcoverGrid,
} from '../ski/ski-vegetation'

/** Half the side of the painted area, metres: the query's reach and a little for what leaves it. */
const FIELD_HALF_M = 3600
/** Half the side of the relief picture: past it the mountains keep the light of its edge. */
const RELIEF_HALF_M = 9000
/** The district's own trees cover this much, geo-system's BUILDINGS_HALF_SIZE_M. */
const DISTRICT_HALF_M = 700
/** Lifts reach further than anything else drawn; so many vehicles are plenty. */
const MAX_CONTEXT_VEHICLES = 1300
const FAR_TREES = 5200

export interface SkiSceneStats {
  pistes: number; lifts: number; vehicles: number; pylons: number; stations: number; poles: number; trees: number
  triangles: number; drawCalls: number; docked: number; snowLineM: number
  prepareMs: number; buildMs: number
}

export interface SkiMapLayer {
  /** True when the last data holds a ski area. */
  readonly present: boolean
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
  setWaterColor(hex: string | null): void
  /** After the map's root moved. */
  place(): void
  snowOn(object: THREE.Object3D): void
  /** Per frame: the far woods follow the view. */
  update(focus: THREE.Vector3, distanceM: number): void
  stats(): SkiSceneStats | null
  clear(): void
}

type Pt = { x: number; z: number }

export function createSkiMapLayer(): SkiMapLayer {
  let data: SkiContext | null = null
  let asked: SkiContext | null = null
  let key = ''
  let winterAsked: boolean | null = null
  let anchor = { lat: 0, lon: 0, nx: 0, ny: 0, mToN: 1 }
  let field: PisteField | null = null
  let laid: FieldPiste[] = []
  let source: ContextPiste[] = []
  let colors: Array<string | null> = [null]
  let liftLines: Pt[][] = []
  let woods: Pt[][] = []
  let next: { group: THREE.Group; ground: SkiGroundData; dispose(): void; stats: SkiSceneStats; elevation: { scale: number; offset: number }; veg: Woods | null } | null = null
  let shown: typeof next = null
  let prepareMs = 0

  const project = (lon: number, lat: number): Pt => {
    const n = latLonToNormalized(lat, lon)
    return { x: (n.nx - anchor.nx) / anchor.mToN, z: -(n.ny - anchor.ny) / anchor.mToN }
  }
  const line = (l: readonly LonLat[]): Pt[] => l.map(([lon, lat]) => project(lon, lat))
  const winter = (): boolean => data !== null && (winterAsked ?? true)
  const applyWinter = (): void => {
    SKI_GROUND.uSkiSnow.value = winter() ? 1 : 0
    SNOW_CAP.uSnowCap.value = winter() ? 0.94 : 0
  }

  const layer: SkiMapLayer = {
    get present() { return data !== null },
    get winter() { return winter() },

    *prepareSteps(ski, at) {
      const k = `${at.lat},${at.lon}`
      if (ski === asked && k === key) return
      asked = ski; key = k
      data = null; field = null; laid = []; source = []; liftLines = []; woods = []
      if (!isSkiArea(ski)) { applyWinter(); return }
      const t0 = performance.now()
      const n = latLonToNormalized(at.lat, at.lon)
      anchor = { lat: at.lat, lon: at.lon, nx: n.nx, ny: n.ny, mToN: metresToNormalized(at.lat) }
      const where = pisteConvention(at.lat, at.lon)
      // One colour class per sign colour. A link with no grade has no colour: it is only groomed.
      colors = [null, null]
      const classOf = (p: ContextPiste): number => {
        if (p.difficulty === 'unknown' && (p.type === 'connection' || p.type === 'downhill')) return 1
        const c = pisteColor(p, where)
        const i = colors.indexOf(c)
        return i > 0 ? i : colors.push(c) - 1
      }
      for (const p of ski.pistes) {
        const width = p.area ? 0 : p.widthM ?? typicalPisteWidthM(p)
        // Off the groomed ground: no surface of its own, only its wands (piste-furniture).
        if (!p.area && (width <= 0 || !p.groomed)) continue
        if (p.area && (p.type === 'freeride' || p.type === 'skitour')) continue
        source.push(p)
        laid.push({
          pts: p.area ? line(p.line) : roundLine(line(p.line)), area: p.area, holes: p.holes.map(line),
          widthM: Math.min(90, Math.max(4, width)), cls: classOf(p),
        })
      }
      liftLines = ski.lifts.filter((l) => l.kind !== 'magic_carpet').map((l) => line(l.line))
      woods = ski.woods.map(line)
      yield
      const box: FieldBox = { minX: -FIELD_HALF_M, minZ: -FIELD_HALF_M, maxX: FIELD_HALF_M, maxZ: FIELD_HALF_M }
      field = yield* pisteFieldSteps(laid, box, isMemoryConstrained() ? 1024 : 2048)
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
      const relief = yield* skiReliefSteps({ box: reliefBox, cellM: isMemoryConstrained() ? 40 : 24, groundAt, woods })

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
      const lifts: BuiltLifts3d = buildLifts3d(ski.lifts, stations, proj, {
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
      group.traverse((o) => { o.receiveShadow = false; if ((o as THREE.InstancedMesh).isInstancedMesh && /station|pylon/.test(o.name)) o.castShadow = true })
      next = {
        group, elevation, veg,
        ground: { field: f, relief: relief.data, rw: relief.w, rh: relief.h, reliefBox, colors, snowLineM },
        stats: {
          pistes: laid.length, lifts: ski.lifts.length, vehicles: lifts.stats.vehicles, pylons: lifts.stats.pylons,
          stations: lifts.stats.stations, poles: poles.length, trees: veg?.built.stats.trees ?? 0,
          triangles: lifts.stats.triangles + furniture.triangles, drawCalls: 0, docked: lifts.stats.docked, snowLineM,
          prepareMs, buildMs: performance.now() - t0,
        },
        dispose() {
          group.removeFromParent()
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
      showSkiGround(shown.ground)
      applyWinter()
      layer.place()
    },

    setWinter(on) { winterAsked = on; applyWinter() },
    setOverlay(share) { SKI_GROUND.uSkiOverlay.value = Math.min(1, Math.max(0, share)) },
    setLight(toSun, keyColor) { lightSkiGround(toSun, keyColor) },
    setWaterColor(hex) { if (hex) SKI_GROUND.uSkiWater.value.set(hex); else SKI_GROUND.uSkiWater.value.setRGB(-1, -1, -1) },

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

    update(focus, distanceM) {
      layer.place()
      if (!shown?.veg || !shown.group.parent) return
      const p = shown.group.worldToLocal(focus.clone())
      if (shown.veg.update(p.x, p.z, distanceM)) shown.stats.trees = shown.veg.built.stats.trees
    },

    stats: () => {
      if (!shown) return null
      let calls = 0
      shown.group.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine) calls++ })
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
    const fam = liftFamily(lift.kind), sup = lifts.supports.get(lift.id)
    if (!sup || fam === 'carpet') continue
    const half = FAMILY[fam].trackM / 2
    for (const t of [offsetTrack(sup, half), offsetTrack(sup, -half)]) for (let i = 1; i < t.length; i++) {
      let a = t[i - 1]
      for (let k = 1; k <= 8; k++) {
        const b = k === 8 ? t[i] : sagPoint(t[i - 1], t[i], k / 8, SAG_RATIO)
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z)
        a = b
      }
    }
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
  // The planner wants degrees; here a degree is made of plain metres round (0, 0).
  const frame = localFrame(0, 0)
  const half = FIELD_HALF_M, n = 720, cell = (2 * half) / n
  const cover = new Uint8Array(n * n * 3)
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
          if (Math.abs(x) < DISTRICT_HALF_M && Math.abs(z) < DISTRICT_HALF_M) continue
          const at = (j * n + i) * 3
          cover[at] = WC.tree; cover[at + 1] = OSM_COVER.wood; cover[at + 2] = 230
        }
      }
    }
  }
  const deg = { lon: half / frame.mx, lat: half / frame.my }
  const grid: LandcoverGrid = { width: n, height: n, bounds: [-deg.lon, -deg.lat, deg.lon, deg.lat], data: cover, stride: 3 }
  const built = createVegetationLayer({ trees: cap, scrub: 1, rocks: 1 })
  const toXZ = (lon: number, lat: number): Pt => { const [x, y] = toLocal(frame, lon, lat); return { x, z: -y } }
  // The map says where a wood is; altitude only chooses the pine.
  const cfg = { ...VEGETATION_CONFIG, forestLineM: 9000, treeLineM: 9000 } as unknown as typeof VEGETATION_CONFIG
  let last: { x: number; z: number; near: number } | null = null
  return {
    built,
    update(x, z, distanceM) {
      const near = Math.min(3000, Math.max(300, distanceM * 0.6))
      if (last && Math.hypot(x - last.x, z - last.z) < near * 0.3 && Math.abs(near - last.near) / last.near < 0.35) return false
      last = { x, z, near }
      const plan = planVegetation({
        grid, frame, nearM: near, focus: { x, y: -z }, caps: { trees: cap, scrub: 0, rocks: 0 }, cfg,
        corridors: { blocked: (px, py) => cleared(f, lifts, px, -py) },
        terrain: { elevationM: (lon, lat) => { const p = toXZ(lon, lat); const g = groundAt(p.x, p.z); return g === null ? null : g * elevation.scale + elevation.offset } },
      })
      built.update(plan, { project: toXZ, groundAt })
      return true
    },
  }
}

// ── Chalets ───────────────────────────────────────────────────────────────────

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
    return { ...f, style: { ...f.style, roofShape: 'gabled' as const, roofAngleDeg: 24, roofEstimated: true } }
  })
}
