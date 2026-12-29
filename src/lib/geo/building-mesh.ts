// ─── building-mesh ────────────────────────────────────────────────────────────
// Extrudes OSM footprints into ONE merged mesh in the normalized planar frame
// (the same frame as the basemap tiles and the terrain patch, so it inherits
// placement, yaw and scale from geoRoot for free).
//
// Why one merged geometry rather than a mesh per building: a town centre is
// easily 2000 footprints, and 2000 draw calls costs more than the whole IFC
// model. Merging makes buildings a single draw call, and since they are pure
// context — never selectable, never measured — nothing is lost by giving up
// per-building objects.
//
// Bases are FLAT per building, sampled at the footprint centroid, plus a skirt
// pushed below ground. Following the terrain per-vertex would shear each
// building into a parallelogram on a slope; a flat base with a hidden skirt is
// what reads as correct, and is what every city renderer does.

import * as THREE from 'three'
import { stationForm, stationGeometry } from './shanghai-stations'
import { latLonToNormalized, WEB_MERCATOR_WORLD_M, cosLatScale } from './geo-math'
import {
  facadeColor, storeyBanding, storeysFor, buildingRegion, roofColorFor, materialTone,
  defaultRoofShape, defaultRoofFraction, hashId, variate, type FacadeContext,
} from './feature-variation'
import { createGroundFrame } from './ground-frame'
import { subdivideMesh } from './surface-tessellation'
import { MALL_MAX_M, MALL_TYPOLOGY, STATION_MAX_M, genericFacadeTypology, stationTypology, towerFacadeTypology, TOWER_MIN_M } from './facade-typologies'
import { GrowableArray, type NumberSink } from './growable-array'
import { REGION_ROOF_TONES } from './city-cells-look'
import { settleRoof, settleTagged, settleWall, toLinear } from './city-palette'
import { facadeRuns, insetRing, straightSpans } from './facade-runs'
import { estimatedMonumentHeightM, inscribed, monumentGeometry, MONUMENT_TONES, standsAsMonument } from './monument-shapes'
import { runToEnd, type Steps } from './steps'
import { deckPlan, parkingDecks, roofBays } from './parking-decks'
import { mallForm } from './mall-form'
import { greySoup, Soup, type P2, type RGB } from './building-soup'
import type { SkinSoup } from './skin-soup'
import { SKIN } from './store-skin-shader'
import { mallBlock } from './mall-block'
import { shopSigns } from './shop-signs'
import { streetSide } from './mall-kinds'
import { sacredBuilding } from './japanese-halls'
import { machiyaBuilding } from './machiya'
import { standsOut, streetCut, streetRoof, streetTypology, streetWall, type StreetCut, type StreetSide } from './street-forms'
import { boxOf, chineseBuilding } from './chinese-forms'
import { MASONRY_TYPOLOGY, masonryFront } from './masonry-front'
import { stoneFront, stoneTypology } from './stone-front'
import { LANE_TYPOLOGY, laneHouses } from './lane-houses'
import { alpineRoof, alpineTypology } from './alpine-houses'
import { houseCountry, houseRoof, houseTypology, roofCovering } from './house-families'
import { housePlan, isPitchedForm } from './house-build'
import { villaFloorM, villaFoot, volumeFloorM, villaRoof, villaTypology } from './villas'
import { openingFinder, ringOpenings, wallPieces, type WallOpening } from './wall-openings'
import { ReliefKit, realBalconies, reliefOf, type ReliefFamily } from './house-relief'
import { streetBefore, type StreetFinder } from './house-streets'
import { yardThing } from './housing-yards'
import { type HousingSide, flatDeck, housingFront, housingRoof, housingSide, housingTypology, oneSlab, YARD_GROUND_M } from './housing-front'
import { plainRing } from './roof-form'
import { atticFloor, setBack, terraceKit } from './roof-terrace'
import { runSliced, type SliceOptions } from './render-scheduler'
import type { BuildingHeight } from './buildings'
import type { HostCut } from './host-building'
import { onCut, sectionFace, porchCeiling, walkRail } from './host-section'
import type { FeatureStyle } from './osm-features'

/**
 * What this module needs from a building. Structural rather than tied to one
 * parser, so both the plain footprint list and the richer OSM feature stream
 * can be extruded by the same code.
 */
export interface BuildingLike {
  /** Stable id — seeds the deterministic facade variation. */
  id?: string
  ring: ReadonlyArray<{ lat: number; lon: number }>
  /**
   * Courtyards and light wells: inner rings cut out of the footprint. Each gets
   * its own walls facing INTO the void, and the roof is not laid over it.
   */
  holes?: ReadonlyArray<ReadonlyArray<{ lat: number; lon: number }>>
  height: BuildingHeight
  /** Roof shape and tagged colours; absent means a plain flat grey block. */
  style?: FeatureStyle
  /** A piece of a building mapped piece by piece: no house of its own. */
  isBuildingPart?: boolean
  /**
   * The back of a perimeter-block plot — ground floor only, roofed as a
   * terrace or a garden. See `perimeter-blocks`.
   */
  interior?: boolean
  /** One piece of a building opened for the flat a model is of (host-building). */
  host?: HostCut
  /** Plots cut out of it (model-in-block): party walls stand along them. */
  plots?: ReadonlyArray<ReadonlyArray<{ lat: number; lon: number }>>
  /**
   * A building standing inside a park — a pavilion, a greenhouse, the wings
   * of a monumental fountain. It is not part of the street fabric, so it gets
   * no fabric facade (no apartment windows, no balconies).
   */
  pavilion?: boolean
}

/**
 * How a local building fabric looks, for the procedural facade: the rhythm of
 * its openings, the colour of its shutters, how tall its floors are. Supplied
 * per building by the caller (see `barcelona-barris`); absent everywhere the
 * caller knows nothing, which keeps the storey-banded facade.
 */
export interface FacadeTypology {
  palette: ReadonlyArray<readonly [number, number, number]>
  roofTones: ReadonlyArray<readonly [number, number, number]>
  groundFloorM: number
  storeyM: number
  /** Centre-to-centre window spacing along a facade, m. */
  bayM: number
  windowWidthM: number
  shutterTone: readonly [number, number, number]
  /** Share of facades whose upper openings are balconies with iron railings. */
  balconyProbability: number
  /**
   * The window patterns of this fabric, one picked per building (repeat one to make it
   * commoner). Punched walls: 0 shutters, 1 framed sash, 2 wide band, 3 tall and plain.
   * Curtain walls: 0 ribbons, 1 all glass, 2 upright piers, 3 a grid. Absent = 0.
   */
  rhythms?: ReadonlyArray<number>
  /** Ribbon glazing between spandrels instead of single windows — towers, offices. */
  curtain?: boolean
  /** What its balconies, doors and blinds are like, where the quarter has its own way (house-relief). */
  relief?: ReliefFamily
  /** Stone foot, boards above, timber rails (alpine-houses). */
  alpine?: boolean
}

/** The section through a storey whose inside nobody knows. */
const CUT_TONE: [number, number, number] = [0.52, 0.49, 0.45]

/** Parapet upstand on a flat roof, metres. */
const PARAPET_M = 0.9

function insideRing(x: number, y: number, r: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > y !== r[j].y > y && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

/** Out to here a church has its windows and buttresses, metres. */
const STONE_M = 1400

/** Out to here the dark corner at the foot of a parapet is wide enough to see. */
const ROOF_SHADE_M = 300
/** Out to here a flat roof carries its stair head: that is what gives a distant skyline its relief. */
const NEAR_ROOF_M = 800
/** Out to here a temple has its rails, brackets and rafters. */
const NEAR_CARVED_M = 260
/** …and of a street of wooden houses, of which there are hundreds. */
const NEAR_LATTICE_M = 130
/** Out to here a store has its doors and roof garden, and a narrow one its signs. */
const NEAR_STORE_M = 380, NEAR_SIGNS_M = 640

/** Out to here balconies, bays, sills and doors are bodies (house-relief); past it the shader draws them. */
const RELIEF_M = 330
const TOWER_RELIEF_M = 700
/** And out to here an East Asian front has its smallest ones: letter boxes, vents, washing. */
const NEAR_PARTS_M = 170

/** How far the base is pushed below the sampled ground, metres. */
const SKIRT_M = 6

/** The bay a wall gets: the typology's own, fitted to a whole number of them. */
const bayOf = (lenM: number, bayM: number): number => lenM / Math.max(1, Math.floor(lenM / bayM + 0.35))

export interface BuildingMeshResult {
  geometry: THREE.BufferGeometry
  /** Add this translation to the mesh when localOrigin is enabled. */
  origin?: THREE.Vector2
  /** Buildings actually included (some rings fail triangulation). */
  count: number
  /** How many of those had an estimated rather than surveyed height. */
  estimatedCount: number
  /**
   * Which slice of the merged buffer each building owns, in vertex indices and
   * in build order. The whole neighbourhood is ONE geometry for the sake of
   * draw calls, which costs the ability to tell what was clicked — this hands
   * that back: a hit vertex index maps to the building it belongs to.
   */
  ranges: BuildingRange[]
  /** What stands out of the near walls, metres round `origin` (house-relief-layer draws it). */
  relief?: ReliefKit
  /** Houses that carry a pitched roof nobody tagged, and their own chimneys: no other kit goes on them. */
  roofed: Set<string>
  /** The openings the walls were cut for, as they were cut (wall-openings). */
  opened: ReadonlyMap<string, WallOpening>
}

export interface BuildingRange {
  id: string
  /** First vertex index (inclusive). */
  start: number
  /** Last vertex index (exclusive). */
  end: number
}

/**
 * How much of a facade to model.
 *
 * 'simple'   — one quad per wall with a top-to-bottom gradient. Cheapest, and
 *              the right answer when the surroundings are just context.
 * 'detailed' — storey-by-storey bands (glazing vs spandrel), a darker ground
 *              floor and a parapet lip. Reads as a street of buildings rather
 *              than a block of extrusions, at roughly 6x the triangles — still
 *              one merged geometry and one draw call.
 */
export type BuildingDetail = 'simple' | 'detailed' | 'showcase'

/**
 * How much the surroundings are allowed to compete with the model.
 *
 * Orthogonal to BuildingDetail: 'neutral' is a treatment, not a level, so a
 * showcase view can still have a quiet street behind the subject.
 */
export type ContextTone = 'natural' | 'neutral'

export interface BuildingMeshOptions {
  /** Preserve sub-metre facade detail before converting to Float32. */
  localOrigin?: boolean
  /** Anchor latitude — sets the metres→normalized scale for the whole patch. */
  anchorLat: number
  /** Facade modelling level. Defaults to 'simple'. */
  detail?: BuildingDetail
  /**
   * True when a lit material will shade the result. Directional shading is then
   * left OUT of the vertex colours — baking it in as well would light every
   * facade twice, from two different suns.
   */
  lit?: boolean
  /**
   * Ground height in METRES at a normalized position, or null for a flat map.
   * Supplied by the terrain patch when 3D terrain is on.
   */
  sampleGroundM?: ((nx: number, ny: number) => number) | null
  /**
   * Elevation the map plane represents, metres. Building bases are expressed
   * relative to it, exactly like terrain vertices, so everything shares a datum.
   */
  anchorElevationM?: number
  /** Vertical exaggeration the terrain is displaying — see ground-frame. */
  exaggeration?: number
  /**
   * Anchor longitude. With the latitude it is the whole of what the palette
   * needs to know about where it is — a block in Kyoto is not painted like a
   * block in Rotterdam, and until this arrived it was.
   */
  anchorLon?: number
  /**
   * 'neutral' draws the surroundings as near-monochrome masses: same skyline,
   * same footprints, none of the colour. For a view whose subject is the IFC
   * model and whose context is only there to give it scale.
   *
   * Deliberately ORTHOGONAL to `detail` rather than a fourth level of it. "How
   * much of this is modelled" and "how much is it allowed to compete with the
   * model" are two independent questions, and folding them into one control
   * would mean giving up storey-banded facades to get a quiet street.
   */
  contextTone?: ContextTone
  /**
   * The local fabric at a point, or null. Consulted once per building, and
   * only on the detailed lit path — the procedural facade is a shader feature.
   */
  typologyAt?: ((lat: number, lon: number) => FacadeTypology | null) | null
  /**
   * Give every building the procedural facade suited to its use, height and
   * region where `typologyAt` has no answer — see facade-typologies. Off by
   * default so a caller that never asked keeps the banded walls.
   */
  genericFacades?: boolean
  /** Where the nearest street is, in metres of the map (normalized / metre): doors and gables turn to it. */
  street?: StreetFinder | null
  /** Bicycle stands, bins and washing lines (housing-yards): copies of the same boxes. */
  yards?: ReadonlyArray<{ id: string; point?: { lat: number; lon: number }; style: FeatureStyle }>
  /** Collect what stands out of the near walls. Needs `localOrigin`. */
  relief?: boolean
  /** Openings to cut in the walls (wall-openings), metres from the origin. Needs `localOrigin`. */
  openings?: ReadonlyArray<WallOpening> | null
}

/**
 * Build the merged geometry. Returns null when nothing survived — callers
 * should treat that as "no buildings here", not an error.
 */
/** What shows of a building over the highest ground at its walls, metres: a storey, or what a measured one leaves. */
const SHOWS_M = 2.6, SHOWS_MEASURED_M = 1

/**
 * The level a building stands on, elevation in metres. It is the lowest ground under its
 * outline, unless the hill then closes over it: fifty metres of low building across a slope
 * were a line in the grass. It is raised by no more than what is missing.
 */
export function standingFloorM(minM: number, maxM: number, heightM: number, measured: boolean): number {
  return Math.max(minM, maxM + Math.min(heightM, measured ? SHOWS_MEASURED_M : SHOWS_M) - heightM)
}

export function buildBuildingsGeometry(
  footprints: ReadonlyArray<BuildingLike>,
  opts: BuildingMeshOptions,
): BuildingMeshResult | null {
  return runToEnd(buildingsGeometrySteps(footprints, opts))
}

/**
 * `buildBuildingsGeometry`, handing the main thread back between buildings —
 * see `steps`. A district's blocks are a few hundred milliseconds of mesh, and
 * they used to be built in the very first task of a scene rebuild. The mesh is
 * the same bytes either way; `undefined` means `alive()` cancelled it.
 */
export function buildBuildingsGeometrySliced(
  footprints: ReadonlyArray<BuildingLike>,
  opts: BuildingMeshOptions,
  slice: SliceOptions = {},
): Promise<BuildingMeshResult | null | undefined> {
  return runSliced(buildingsGeometrySteps(footprints, opts), slice)
}

function* buildingsGeometrySteps(
  footprints: ReadonlyArray<BuildingLike>,
  opts: BuildingMeshOptions,
): Steps<BuildingMeshResult | null> {
  const metresToNormalized = 1 / (WEB_MERCATOR_WORLD_M * cosLatScale(opts.anchorLat))
  const frame = createGroundFrame({
    anchorLat: opts.anchorLat,
    anchorElevationM: opts.anchorElevationM,
    sampleGroundM: opts.sampleGroundM,
    exaggeration: opts.exaggeration,
  })
  // 'showcase' is 'detailed' plus authored props; the facades are the same.
  const detailed = opts.detail === 'detailed' || opts.detail === 'showcase'
  const lit = opts.lit === true
  // One answer for the whole patch: every building in a 1.4 km box is in the
  // same place, and asking per building would be the same lookup 2500 times.
  const region = opts.anchorLon === undefined
    ? 'generic'
    : buildingRegion(opts.anchorLat, opts.anchorLon)
  const contextTone = opts.contextTone ?? 'natural'
  const neutral = contextTone === 'neutral'
  /** Facade contrast, 0-1. Discreet context keeps the mass and drops the detail. */
  const contrast = neutral ? 0.25 : 1

  // Typed, growing sinks — see growable-array.
  const positions = new GrowableArray('f64')
  const ranges: BuildingRange[] = []
  const normals = new GrowableArray('f32')
  // Vertex colours carry a subtle height gradient, so a block of flat-topped
  // extrusions still reads as three-dimensional under an unlit material.
  const colors = new GrowableArray('f32')

  let count = 0
  let estimatedCount = 0
  const country = opts.anchorLon === undefined ? 'other' as const : houseCountry(opts.anchorLat, opts.anchorLon)
  const origin = opts.localOrigin
    ? latLonToNormalized(opts.anchorLat, opts.anchorLon ?? footprints[0]?.ring[0].lon ?? 0) : undefined
  const kit = opts.relief && origin && detailed && lit && !neutral ? new ReliefKit() : null
  const roofed = new Set<string>(), opened = new Map<string, WallOpening>()
  const holesIn = opts.openings?.length && origin && detailed && lit ? openingFinder(opts.openings) : null

  // The procedural facade's inputs, per vertex. Zero-filled for everything that
  // is not a procedural wall (roofs, banded facades), which the shader reads as
  // "not mine".
  const facA = new GrowableArray('f32')
  const facB = new GrowableArray('f32')
  const facC = new GrowableArray('f32')
  const padFacade = (): void => {
    const n = positions.length
    while (facA.length < (n / 3) * 4) { facA.push(0, 0, 0, 0); facB.push(0, 0, 0, 0); facC.push(0, 0, 0, 0) }
  }
  // Each vertex's BUILDING height (metres), so a shader can tell a tower from
  // a block: night lighting picks landmarks with it. Filled by vertex range
  // after each building, so every emission path (stations, arches, detailed
  // walls) is covered without touching any of them.
  const tops = new GrowableArray('f32')
  let pendingTop = 0
  const fillTops = (): void => {
    const n = positions.length / 3
    while (tops.length < n) tops.push(pendingTop)
  }

  /** What touches a building or stands in it, for the few whose windows must start over a lower roof. */
  const besides = (bi: number): Array<{ ring: P2[]; topM: number }> => {
    const span = (r: BuildingLike['ring']): [number, number, number, number] => { let s = 90, w = 180, n = -90, e = -180; for (const p of r) { s = Math.min(s, p.lat); n = Math.max(n, p.lat); w = Math.min(w, p.lon); e = Math.max(e, p.lon) } return [s, w, n, e] }
    spans ??= footprints.map((f) => span(f.ring))
    const [s, w, n, e] = spans[bi], d = 1e-5, out: Array<{ ring: P2[]; topM: number }> = []
    spans.forEach((o, i) => {
      if (i === bi || o[0] > n + d || o[2] < s - d || o[1] > e + d || o[3] < w - d || footprints[i].style?.openCanopy) return
      out.push({ ring: footprints[i].ring.map((p) => { const q = latLonToNormalized(p.lat, p.lon); return { x: q.nx, y: q.ny } }), topM: footprints[i].height.heightM })
    })
    return out
  }
  let spans: Array<[number, number, number, number]> | undefined
  const party = (opts.typologyAt || opts.genericFacades) && detailed && lit
    ? partyWallIndex(footprints, metresToNormalized)
    : null

  /**
   * One footprint's geometry, appended to the sinks above.
   *
   * A plain function the generator calls once per building, NOT the body of
   * the generator's own loop. Left inside the loop, this several-hundred-line
   * body made the mesh twice as slow on a first build and half as slow again
   * warm — a hot loop inside a generator is not optimised mid-run the way a
   * plain function is. Called from here it is faster than before slicing.
   */
  const emitBuilding = (bi: number, b: BuildingLike): void => {
    // Project the ring into the normalized frame once.
    const ring2d: THREE.Vector2[] = b.ring.map((p) => {
      const { nx, ny } = latLonToNormalized(p.lat, p.lon)
      return new THREE.Vector2(nx, ny)
    })
    if (ring2d.length < 3) return

    // ShapeUtils triangulates counter-clockwise contours; an OSM ring can be
    // either winding, and the wrong one yields zero triangles (a silent hole).
    if (THREE.ShapeUtils.isClockWise(ring2d)) ring2d.reverse()

    // Triangulate in METRES, not normalized units. A 20 m wall is ~3e-8 in
    // normalized space, which is close enough to earcut's degeneracy epsilon
    // that most footprints collapse to zero triangles — measured: only ~11 %
    // of a real city block survived before this. The triangulation is
    // topological, so the indices it returns apply unchanged to the normalized
    // ring; only the numbers fed to the solver need to be well-scaled.
    const metricRing = ring2d.map((p) =>
      new THREE.Vector2(p.x / metresToNormalized, p.y / metresToNormalized),
    )

    // Courtyards. Wound CLOCKWISE, the opposite of the outer ring, so the one
    // outward-normal rule used for every wall below points each courtyard wall
    // into the void — which is the side its windows are on.
    const holes2d: THREE.Vector2[][] = (b.holes ?? [])
      .map((h) => h.map((p) => {
        const { nx, ny } = latLonToNormalized(p.lat, p.lon)
        return new THREE.Vector2(nx, ny)
      }))
      .filter((h) => h.length >= 3)
    for (const h of holes2d) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse()

    let faces: number[][]
    try {
      faces = THREE.ShapeUtils.triangulateShape(
        metricRing,
        holes2d.map((h) => h.map((p) =>
          new THREE.Vector2(p.x / metresToNormalized, p.y / metresToNormalized))),
      )
    } catch {
      return // self-intersecting footprint — skip it, never fail the batch
    }
    if (faces.length === 0) return
    // Triangle indices address the outer ring followed by every hole, in order.
    const capPoints: THREE.Vector2[] = holes2d.length ? [...ring2d, ...holes2d.flat()] : ring2d

    const rangeStart = positions.length / 3

    // Ground under the WHOLE FOOTPRINT, not just under the centroid.
    //
    // A building is a rigid box: it has one base elevation, and the question is
    // which one. The centroid was the wrong answer on any slope — half the
    // footprint ends up below the ground it was measured at, so the downhill
    // corner floats and the uphill corner is buried, and a 6 m skirt only hides
    // it while the fall across the plan stays under 6 m.
    //
    // The right answer is the LOWEST ground the footprint covers: that is where
    // the building meets the ground on its downhill side, which is the edge the
    // eye checks. The uphill side is then correctly cut into the slope, and the
    // skirt is sized from the actual fall so it always reaches the hillside.
    const centroid = ringCentroid(ring2d)
    const focus = opts.anchorLon === undefined ? null : latLonToNormalized(opts.anchorLat,opts.anchorLon)
    const awayM = focus ? Math.hypot(centroid.x-focus.nx,centroid.y-focus.ny)/metresToNormalized : 0
    const nearFacade = awayM < 450
    // Roofs are what a map is mostly made of, and people do look past the site.
    const nearRoof = awayM < NEAR_ROOF_M
    // A house on its own plot has one level, whatever its volumes are and however the hill runs (villas).
    const villa = b.style?.villa && !b.style.alpine && !b.interior && !b.pavilion && !neutral && !b.host ? b.style.villa : undefined
    const { minM, maxM } = frame.groundRangeM(villa?.all ? villa.all.flatMap((r) => r.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: n.nx, y: n.ny } })) : ring2d)
    // A piece of an opened building stands on the ground of the whole of it.
    const cut = b.host, sliced = cut !== undefined && cut.piece !== 'over' && cut.piece !== 'rest'
    const groundM = cut?.groundM ?? (villa ? volumeFloorM(villaFloorM(minM, maxM), villa.all ? frame.groundRangeM(ring2d).maxM : maxM, b.height.heightM)
      : b.isBuildingPart || b.interior || b.height.minHeightM > 0.5 ? minM : standingFloorM(minM, maxM, b.height.heightM, b.height.basis === 'height' && !b.height.estimated))
    const skirtM = SKIRT_M + Math.max(0, maxM - minM)
    const baseM = groundM + b.height.minHeightM
    const topM = groundM + b.height.heightM

    // Heights stay TRUE metres while the ground follows the exaggerated relief:
    // a 20 m building is 20 m tall whatever the terrain slider says.
    const groundZ = frame.zAtElevationM(groundM)
    const baseZ = groundZ + (b.height.minHeightM - (b.height.minHeightM > 0 ? 0 : skirtM)) * metresToNormalized
    const topZ = groundZ + b.height.heightM * metresToNormalized

    const station = stationForm(b)
    if(station) {
      const local=ring2d.map(p=>new THREE.Vector2((p.x-centroid.x)/metresToNormalized,(p.y-centroid.y)/metresToNormalized))
      const g=stationGeometry(station,local)
      if(!b.height.estimated) g.scale(1,1,b.height.heightM/(station==='south'?36:station==='canopy'?10:30))
      const p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color')
      for(let i=0;i<p.count;i++) {
        positions.push(centroid.x+p.getX(i)*metresToNormalized,centroid.y+p.getY(i)*metresToNormalized,groundZ+p.getZ(i)*metresToNormalized)
        normals.push(n.getX(i),n.getY(i),n.getZ(i)); colors.push(c.getX(i),c.getY(i),c.getZ(i))
      }
      g.dispose()
      if(b.id) ranges.push({id:b.id,start:rangeStart,end:positions.length/3})
      count++;estimatedCount++;return
    }

    // ── Buildings a prism with windows cannot stand for (building-soup) ─────────
    const m2n = metresToNormalized
    const local = (p: THREE.Vector2): P2 => ({ x: (p.x - centroid.x) / m2n, y: (p.y - centroid.y) / m2n })
    const place = (p: { lat: number; lon: number }): P2 => { const q = latLonToNormalized(p.lat, p.lon); return local(new THREE.Vector2(q.nx, q.ny)) }
    const pushSoup = (s: Soup): void => {
      padFacade()
      for (let i = 0; i < s.pos.length; i += 3) {
        const x = s.nor[i], y = s.nor[i + 1], z = s.nor[i + 2], k = lit ? 1 : Math.abs(z) < 0.5 ? wallShade(x, y) : z > 0 ? 0.86 : 0.5
        positions.push(centroid.x + s.pos[i] * m2n, centroid.y + s.pos[i + 1] * m2n, groundZ + s.pos[i + 2] * m2n)
        normals.push(x, y, z)
        colors.push(clamp1(s.col[i] * k), clamp1(s.col[i + 1] * k), clamp1(s.col[i + 2] * k))
      }
    }
    const cutWays = cut?.openings?.map((r) => r.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return local(new THREE.Vector2(n.nx, n.ny)) }))
    /** The same with what each quad is clad in (store-skin-shader). */
    const pushSkins = (s: SkinSoup): void => {
      pushSoup(s)
      for (let i = 0; i < s.fa.length; i += 4) { facA.push(s.fa[i], s.fa[i + 1], s.fa[i + 2], s.fa[i + 3]); facB.push(s.fb[i], s.fb[i + 1], s.fb[i + 2], s.fb[i + 3]); facC.push(s.fc[i], s.fc[i + 1], s.fc[i + 2], s.fc[i + 3]) }
    }
    if (b.style?.sacred && !neutral) {
      // The way in is on the level of the ground before it, not of the lowest corner.
      const s = b.style.sacred, standing = s.form === 'torii' || s.form === 'lantern' || s.form === 'figure'
      const kit = sacredBuilding(s, ring2d.map(local), b.height.estimated && !standing ? null : b.height.heightM, skirtM, detailed && awayM < NEAR_CARVED_M, holes2d.map((h) => h.map(local)))
      pushSoup(kit)
      // Its roofs are tiled per pixel (store-skin-shader).
      const cover = s.cover === 'tile' ? 1 : s.cover === 'copper' ? 2 : 3
      if (detailed && lit) for (let i = 0; i < kit.uv.length; i += 2) if (Number.isNaN(kit.uv[i])) { facA.push(0, 0, 0, 0); facB.push(0, 0, 0, 0); facC.push(0, 0, 0, 0) } else { facA.push(kit.uv[i], kit.uv[i + 1], 1, 1); facB.push(SKIN.roof, 0, cover, 0); facC.push(0, 0, 0, (s.seed % 250) / 8) }
      if (b.id) ranges.push({ id: b.id, start: rangeStart, end: positions.length / 3 })
      count++; estimatedCount++
      return
    }
    if (b.style?.machiya && !neutral && detailed) {
      const kit = machiyaBuilding(b.style.machiya, ring2d.map(local), skirtM, awayM < NEAR_LATTICE_M)
      pushSoup(kit)
      if (lit) for (let i = 0; i < kit.uv.length; i += 2) if (Number.isNaN(kit.uv[i])) { facA.push(0, 0, 0, 0); facB.push(0, 0, 0, 0); facC.push(0, 0, 0, 0) } else { facA.push(kit.uv[i], kit.uv[i + 1], 1, 1); facB.push(SKIN.roof, 0, 1, 0); facC.push(0, 0, 0, (b.style.machiya.seed % 250) / 8) }
      if (b.id) ranges.push({ id: b.id, start: rangeStart, end: positions.length / 3 })
      count++; estimatedCount++
      return
    }
    if (b.style?.chinese && detailed) {
      const hex = (v: string | undefined): RGB | undefined => { const c = v ? hexToRgb(v) : null; return c ? settleTagged(c) : undefined }
      const soup = chineseBuilding(ring2d.map(local), b.style.chinese, {
        skirtM, near: awayM < 320, statedM: b.height.basis === 'height' ? b.height.heightM : undefined, roof: hex(b.style.roofColor), walls: hex(b.style.wallColor),
      })
      if (neutral) greySoup(soup, facadeColor(b.id ?? '', { use: 'temple', region, tone: contextTone }))
      pushSoup(soup)
      if (b.id) ranges.push({ id: b.id, start: rangeStart, end: positions.length / 3 })
      count++; estimatedCount++
      return
    }
    if (b.style?.decks && detailed) {
      const plan = deckPlan(b.height.heightM, b.style.decks.levels)
      pendingTop = plan.levels * plan.storeyM
      pushSoup(parkingDecks(ring2d.map(local), holes2d.map((h) => h.map(local)), plan, hashId(b.id ?? ''), skirtM))
      if (b.id) ranges.push({ id: b.id, start: rangeStart, end: positions.length / 3 })
      count++; estimatedCount++
      return
    }

    // ── Monuments whose form the outline cannot carry ─────────────────────────
    const monumentRing = b.style?.monument ? ring2d.map((p) => [
      (p.x - centroid.x) / metresToNormalized, (p.y - centroid.y) / metresToNormalized,
    ] as const) : []
    const monument = b.style?.monument === 'monument' && !standsAsMonument(monumentRing) ? undefined : b.style?.monument
    if (monument) {
      const key = b.id ?? `${b.ring[0].lat},${b.ring[0].lon}`
      const tagged = b.style?.wallColor ? hexToRgb(b.style.wallColor) : null
      const stone = neutral
        ? facadeColor(key, { use: b.style?.use, region, tone: contextTone })
        : tagged ? settleTagged(tagged)
          : toLinear(materialTone(b.style?.wallMaterial) ?? jitterTone([...MONUMENT_TONES[monument]], key))
      if (monument === 'arch') {
        pushArch(
          positions, normals, colors, ring2d, metresToNormalized,
          groundZ, b.height.heightM, lit, stone,
        )
      } else {
        // A default storey count is not a column's height: with nothing measured
        // the footprint says more (monument-shapes). A counted level still wins.
        const heightM = b.height.basis === 'guess'
          ? estimatedMonumentHeightM(monument, monumentRing) : b.height.heightM
        pendingTop = heightM
        const soup = monumentGeometry(monument, monumentRing, heightM)
        for (let i = 0; i < soup.shades.length; i++) {
          const x = soup.normals[i * 3], y = soup.normals[i * 3 + 1], z = soup.normals[i * 3 + 2]
          positions.push(
            centroid.x + soup.positions[i * 3] * metresToNormalized,
            centroid.y + soup.positions[i * 3 + 1] * metresToNormalized,
            groundZ + soup.positions[i * 3 + 2] * metresToNormalized,
          )
          normals.push(x, y, z)
          const s = soup.shades[i] * (lit ? 1 : Math.abs(z) < 0.5 ? wallShade(x, y) : 0.86)
          colors.push(clamp1(stone[0] * s), clamp1(stone[1] * s), clamp1(stone[2] * s))
        }
      }
      if (b.id) ranges.push({ id: b.id, start: rangeStart, end: positions.length / 3 })
      count++
      if (b.height.estimated) estimatedCount++
      return
    }

    // ── Roof ───────────────────────────────────────────────────────────────────
    // A shaped roof eats into the tagged total height rather than adding to it:
    // `height` in OSM is to the ridge, so raising walls to it and then stacking
    // a roof on top would make every gabled building too tall.
    // What the building IS decides its roof when nobody tagged one — which is
    // almost always. A tagged `roof:shape` is the mapper's own answer and still
    // wins outright; `roofTagged` is what lets the two be told apart.
    const facade: FacadeContext = { use: b.style?.use, region, tone: contextTone }
    const seed = b.id ?? `${b.ring[0].lat.toFixed(6)},${b.ring[0].lon.toFixed(6)}`
    const ringM = ring2d.map(local)
    const inMap = (p: P2) => new THREE.Vector2(centroid.x + p.x * m2n, centroid.y + p.y * m2n)
    const shared = party ? (p: P2, q: P2): boolean => party.isParty(bi, inMap(p), inMap(q)) : undefined
    // The wall that looks at the street, and how much of the outline stands against a neighbour.
    let front: { at: P2; n: P2 } | undefined, attached = 0
    if (shared && nearRoof) {
      let nearest = Infinity, against = 0, round = 0
      for (let i = 0; i < ringM.length; i++) {
        const p = ringM[i], q = ringM[(i + 1) % ringM.length], l = Math.hypot(q.x - p.x, q.y - p.y)
        round += l
        if (l < 0.5) continue
        if (shared(p, q)) { against += l; continue }
        if (l < 2.4 || !opts.street) continue
        const n = { x: (q.y - p.y) / l, y: -(q.x - p.x) / l }, at = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
        // Of two walls as near to a street, the longer.
        const d = streetBefore(opts.street, centroid.x / m2n + at.x, centroid.y / m2n + at.y, n.x, n.y) - Math.min(l, 8) * 0.4
        if (d < nearest) { nearest = d; front = { at, n } }
      }
      attached = against / Math.max(1, round)
    }
    const mall = b.style?.mall === true && b.height.heightM <= MALL_MAX_M
    const block = b.style?.store?.kind === 'block' && !!party && !neutral && !sliced
    const alpine = !!b.style?.alpine && !neutral && !b.pavilion
    const stone = neutral || alpine || sliced || cut ? undefined : b.style?.stone
    const own0 = b.pavilion || b.interior || mall || !!stone || alpine || !!b.style?.chinese || !!b.style?.masonry || !!b.style?.lane || !!b.style?.store && b.style.store.kind === 'block' || !!b.style?.stationHall || !!b.style?.decks
    const housing = neutral || !party || own0 || (b.height.minHeightM ?? 0) > 3 ? undefined : b.style?.housing
    /** An ordinary building of an East Asian street (street-forms). */
    const urban = neutral || !party || own0 || housing || b.isBuildingPart || cut || (b.height.minHeightM ?? 0) > 0.5 || b.style?.street?.form === 'flats' ? undefined : b.style?.street
    const looks = urban || housing?.family === 'mansion' && b.style?.street ? streetSide(b.style!.street!.faces.map((f) => { const n = latLonToNormalized(f.lat, f.lon); return { ...local(new THREE.Vector2(n.nx, n.ny)), street: f.gap ? -1 : f.street + 0.01 } }), -2) : null
    /** What the pieces of one slab agree on is drawn from the slab's name. */
    const toneSeed = housing && oneSlab(housing) ? housing.slab : villa?.of ?? seed
    const own = !!urban || !!housing && !(housing.family === 'zeile' || housing.family === 'reihe' || housing.family === 'blockrand') || b.pavilion || neutral || b.interior || b.isBuildingPart && !villa || mall || !!b.style?.store || !!b.style?.chinese || !!b.style?.masonry || !!b.style?.lane || !!stone || alpine || b.style?.stationHall || b.style?.decks
    const asBuilt = houseRoof({
      id: seed, use: b.style?.use, region, country, areaM2: Math.abs(ringAreaXY(ringM)), heightM: b.height.heightM, attached,
      holes: holes2d.length > 0, flatFabric: !!opts.typologyAt?.(b.ring[0].lat, b.ring[0].lon),
    })
    const house = villa && !own ? villaRoof(asBuilt, villa, Math.abs(ringAreaXY(ringM))) : asBuilt
    const old = party && !neutral ? b.style?.masonry ? MASONRY_TYPOLOGY : b.style?.lane ? LANE_TYPOLOGY[b.style.lane.tone] : stone ? stoneTypology(region) : null : null
    const typ = old ?? (housing ? housingTypology(housing) : null) ?? (urban ? streetTypology(urban) : null) ?? (party && alpine ? alpineTypology(b.id ?? '', b.style?.alpine) : party && !neutral && mall ? MALL_TYPOLOGY : party && !neutral && b.style?.stationHall && b.height.heightM <= STATION_MAX_M ? stationTypology(region) : party && !neutral && !b.pavilion
      // A tower is not its quarter's street building, whatever the quarter is.
      ? ((opts.genericFacades && b.height.heightM >= TOWER_MIN_M ? towerFacadeTypology(b.style?.use, b.height.heightM) : null)
        ?? (villa && !own ? villaTypology(villa) : null)
        ?? (opts.genericFacades && !own ? houseTypology(house.family) : null)
        ?? opts.typologyAt?.(b.ring[0].lat, b.ring[0].lon)
        ?? (opts.genericFacades ? towerFacadeTypology(b.style?.use, b.height.heightM) : null)
        ?? (opts.genericFacades ? genericFacadeTypology(b.style?.use, b.height.heightM, region) : null))
      : null)
    // Only a building nobody has said anything about gets a shape invented for
    // it. An explicit `roof:shape` says so through `roofTagged`; a caller that
    // simply hands us a pitched shape has plainly stated one too, and honouring
    // that keeps the structural BuildingLike contract meaning what it reads as.
    const stated = b.style?.roofTagged === true || (b.style?.roofShape ?? 'flat') !== 'flat'
    // A pitched roof is built by fanning the OUTER ring to a ridge; over a
    // courtyard that would roof the void, so an inferred shape stays flat there.
    const roofShape = stated ? (b.style?.roofShape ?? 'flat')
      : holes2d.length > 0 ? 'flat'
        : !detailed || own || facade.use === 'temple' || facade.use === 'shrine' || facade.use === 'shed' ? defaultRoofShape(facade) : house.shape
    // A SURVEYED pitched roof over a courtyard building is drawn over the whole
    // outline — its ridge maths only knows the outer ring — so the cap has to
    // be triangulated the same way.
    if (roofShape !== 'flat' && holes2d.length > 0) {
      try { faces = THREE.ShapeUtils.triangulateShape(metricRing, []) } catch { return }
    }
    // A tagged colour always wins. Without one, pick a deterministic muted
    // facade tone: a block of identical grey extrusions is the clearest tell
    // that a scene was generated, and real streets are not one colour.
    const facadeSeed = (hashId(`${villa?.of ?? seed}#fac`) % 997) / 997
    // Three rungs, strongest evidence first. A tagged COLOUR is somebody
    // stating the answer. A tagged MATERIAL is surveyed fact and outranks
    // `facadeColor`, which is only a deterministic guess from region and use —
    // `building:material` is on 8.2% of the Lujiazui patch and lands on the
    // towers, where glass and mirror against concrete is most of what makes
    // that skyline read as itself.
    const typRoof = typ ? pickTone(b.interior ? INTERIOR_ROOF_TONES : housing && roofShape === 'flat' ? flatDeck(housing) : typ.roofTones, toneSeed, 11) : null
    const typWall = typ ? jitterTone(pickTone(typ.palette, toneSeed, 12)!, toneSeed)
      : b.pavilion ? jitterTone(pickTone(PAVILION_WALL_TONES, seed, 12)!, seed) : null
    // The last word on every tone is the city's own palette (city-palette).
    const tagged = (hex: string) => { const c = hexToRgb(hex); return c && settleTagged(c) }
    // Simple detail has no fabric to ask: the region's own roofs, one per building, as in
    // the far city. One terracotta for every roof was a single red sheet.
    const use = b.style?.use
    const plainRoof = !detailed && !neutral && use !== 'temple' && use !== 'shrine' ? pickTone(REGION_ROOF_TONES[region], seed, 11) : null
    const cover = detailed && !neutral ? roofCovering(b.style?.roofMaterial, region, seed) : null
    const batch = detailed && !own && roofShape !== 'flat' ? pickTone(house.tones, toneSeed, 11) : null
    const settledRoof = cover ?? materialTone(b.style?.roofMaterial) ?? batch ?? typRoof ?? plainRoof ?? roofColorFor(facade)
    // Nobody tiles a spire: what comes to a point over a church is its own stone.
    const spire = stone?.form === 'church' && !b.style?.roofMaterial && roofShape === 'pyramidal' && typWall
    const roofTint = b.style?.roofColor
      ? tagged(b.style.roofColor)
      : spire ? settleWall(materialTone(b.style?.wallMaterial) ?? spire)
      : alpine && typRoof ? typRoof : settledRoof && settleRoof(b.interior && isPlanted(settledRoof) ? PLANTED_ROOF : settledRoof)
    const wallTint = neutral
      ? facadeColor(seed, facade)
      : b.style?.wallColor
        ? tagged(b.style.wallColor)
        // Boards and rubble are what they are: pulled towards a city's plaster they came out pink.
        : alpine && typWall ? typWall : settleWall(materialTone(b.style?.wallMaterial) ?? typWall ?? facadeColor(seed, facade))
    // Lit: the shader does the light, so these are albedo only.
    const roofBase = lit ? 0.88 : roofShade(b.height.heightM)

    // ── How high the walls stand, and the slopes over them ──────────────────────
    const wallSpanM = Math.max(0, topM - baseM)
    const minM0 = b.height.minHeightM
    const simpleBox = alpine && roofShape === 'gabled' && plainRing(ringM).length <= 4
    const bearing = b.style?.roofDirectionDeg
    const faces1 = bearing === undefined ? undefined : { x: Math.sin((bearing * Math.PI) / 180), y: Math.cos((bearing * Math.PI) / 180) }
    const long = roofShape === 'flat' ? { x: 1, y: 0 } : ridgeAxis(ring2d, b.style?.roofAcross === true)
    const plan = roofShape === 'flat' || b.style?.openCanopy || simpleBox || b.style?.lane || !isPitchedForm(roofShape) ? null : housePlan({
      id: seed, ring: ringM, shape: roofShape, heightM: b.height.heightM, footM: minM0,
      house: alpine ? { ...house, family: 'plain', pitchDeg: 24, overhangM: 0.85, rakeM: 0.85, upstandM: 0, board: [0.24, 0.155, 0.10], dormers: 0, skylights: 0, chimneys: 0 } : house,
      // Counted storeys are walls: the roof stands on them.
      onTop: (stated && b.height.basis === 'levels' && !b.style?.roofCounted || !!villa && b.height.source === 'catastro') && !alpine,
      riseM: stated && b.style?.roofHeightTagged ? b.style.roofHeightM : undefined,
      angleDeg: b.style?.roofAngleDeg,
      ridge: b.style?.roofAcross && !faces1 ? long : faces1 && roofShape !== 'skillion' ? { x: -faces1.y, y: faces1.x } : undefined,
      downhill: faces1 ?? { x: long.y, y: -long.x },
      party: shared, front,
      wall: wallTint ?? [0.6, 0.6, 0.6], roof: roofTint ?? [0.45, 0.45, 0.45],
      trims: detailed && nearFacade && !neutral, extras: !own && minM0 < 0.5 && house.family !== 'plain',
    })
    // `roof:angle` with the half-span across the ridge IS a height, and it outranks the
    // placeholder an untagged `roof:height` falls back to.
    const roofWantedM = plan ? 0 : !stated ? wallSpanM * defaultRoofFraction(facade)
      : b.style?.roofHeightTagged || b.style?.roofAngleDeg === undefined ? (b.style?.roofHeightM ?? 0)
        : Math.tan((b.style.roofAngleDeg * Math.PI) / 180) * (roofFrame(ring2d, centroid, long).halfAcross / m2n)
    const roofM = roofShape === 'flat' ? 0 : Math.min(roofWantedM, wallSpanM * 0.5)
    const eaveZ = plan ? groundZ + plan.eaveM * m2n : topZ - roofM * m2n
    if (plan && !stated && b.id) roofed.add(b.id)

    if (plan) {
      pushSoup(plan.soup)
    } else if (roofShape === 'flat' || roofM <= 0) {
      // The roof surface sits BELOW the top of the wall in detailed mode, so
      // the wall continues past it as a parapet. A flat roof flush with its
      // walls is the "sheared box" look — every real flat roof has an upstand,
      // and that one edge is what gives a skyline its bite.
      const parapet = detailed && !b.style?.openCanopy && !sliced
        ? Math.min(PARAPET_M, (topM - baseM) * 0.08) * metresToNormalized
        : 0
      const capZ = topZ - parapet
      // A storey cut through is plain: what is in the flats beside is nobody's to draw.
      const deck = tinted(roofBase * (detailed ? 0.9 : 1), sliced ? CUT_TONE : roofTint)
      const kind = typ && !b.interior && !sliced ? flatRoofKind(roofTint, typ.curtain === true, seed) : 0
      if (kind > 0) padFacade()
      const roofAxis = kind > 0 ? longestAxis(ring2d) : null
      for (const [a, bIdx, c] of faces) {
        pushTriangle(
          positions, normals, colors,
          capPoints[a], capPoints[bIdx], capPoints[c],
          capZ, capZ, capZ,
          0, 0, 1,
          // Roof deck reads darker than the parapet coping that surrounds it.
          deck,
        )
        if (roofAxis) for (const k of [a, bIdx, c]) {
          const dx = (capPoints[k].x - ring2d[0].x) / metresToNormalized, dy = (capPoints[k].y - ring2d[0].y) / metresToNormalized
          facA.push(dx * roofAxis.x + dy * roofAxis.y, dy * roofAxis.x - dx * roofAxis.y, facadeSeed * 6.283, 0)
          facB.push(kind, 0, 0, 0); facC.push(0, 0, 0, 0)
        }
      }
      // What stands over a street has an underside. Lit by the light off the ground,
      // which no lamp stands for: as if it looked up, and dark.
      if (b.height.minHeightM >= 2.5 && !b.style?.openCanopy && (!cut || cut.piece === 'over' && cut.openings)) {
        const under = tinted(roofBase * 0.5, wallTint)
        for (const [a, bIdx, c] of faces) pushTriangle(positions, normals, colors, capPoints[a], capPoints[c], capPoints[bIdx], baseZ, baseZ, baseZ, 0, 0, 1, under)
        if (kind > 0) padFacade()
      }
      // THE PARAPET IS A WALL WITH TWO SIDES AND A TOP. Single-sided, the far
      // upstand vanished from above and the roof was a sheet of paper laid on
      // the building; the coping is the line the eye reads as its edge.
      if (lit && parapet > 0 && nearRoof && !b.interior && !block) {
        const coping = tinted(roofBase * 1.06, wallTint), inside = tinted(roofBase * 0.92, wallTint)
        const dark = deck.map(([r, g, bl]) => [r * 0.70, g * 0.70, bl * 0.72])[0] as [number, number, number]
        const wide = Math.sqrt(Math.abs(ringAreaXY(ring2d))) > 9 * metresToNormalized
        const lift = 0.06 * metresToNormalized
        // A coping costs a quad an edge, and past the near ring it is a pixel wide.
        for (const ring of nearFacade ? [ring2d, ...holes2d] : []) {
          const inner = insetRing(ring, 0.28 * metresToNormalized)
          const shade = wide && awayM < ROOF_SHADE_M ? insetRing(ring, 1.5 * metresToNormalized) : null
          for (let i = 0; i < ring.length; i++) {
            const j = (i + 1) % ring.length
            const p0 = ring[i], p1 = ring[j], q0 = inner[i], q1 = inner[j]
            const len = Math.hypot(p1.x - p0.x, p1.y - p0.y)
            if (len < 0.05 * metresToNormalized) continue
            const inX = -(p1.y - p0.y) / len, inY = (p1.x - p0.x) / len
            pushTriangle(positions, normals, colors, p0, p1, q1, topZ, topZ, topZ, 0, 0, 1, coping)
            pushTriangle(positions, normals, colors, p0, q1, q0, topZ, topZ, topZ, 0, 0, 1, coping)
            pushTriangle(positions, normals, colors, q1, q0, q0, capZ, capZ, topZ, inX, inY, 0, inside)
            pushTriangle(positions, normals, colors, q1, q0, q1, capZ, topZ, topZ, inX, inY, 0, inside)
            // The corner between deck and upstand never sees the whole sky.
            if (!shade || len < 0.8 * metresToNormalized) continue
            const z = capZ + lift, soft = deck[0]
            pushTriangle(positions, normals, colors, q0, q1, shade[j], z, z, z, 0, 0, 1, [dark, dark, soft])
            pushTriangle(positions, normals, colors, q0, shade[j], shade[i], z, z, z, 0, 0, 1, [dark, soft, soft])
          }
        }
        // What stands on a roof nobody surveyed: the stair that reaches it and a
        // flue. Invented, like the windows, and only where there is room. The
        // authored kit does this in Showcase.
        const deckM = (capZ - groundZ) / m2n, lived = typ !== null && !urban && !typ.curtain && !mall && !block && !old && !b.isBuildingPart && !b.style?.stationHall
          && facade.use !== 'civic' && facade.use !== 'retail' && facade.use !== 'temple' && minM0 < 0.5
        const south = region === 'mediterranean' && !alpine
        const mine = shared && lived && nearFacade && opts.detail === 'detailed' ? ringM.map((p, i) => shared(p, ringM[(i + 1) % ringM.length])) : null
        // A floor set back: storeys were counted, not measured, and a mapper leaves this one out.
        const attic = mine && south && !housing && b.height.basis !== 'height' && b.height.heightM > 14 && b.height.heightM < 34 && variate(seed, 80) < 0.46
          ? setBack(ringM, mine, 2.9) : null
        if (attic) {
          const s = new Soup()
          const lid = deck[0], w = tinted(roofBase * 1.02, wallTint)[0]
          const over = atticFloor(s, attic, mine!, deckM, w, lid)
          const ax = longestAxis(ring2d), mid = inscribed(attic.map((p) => [p.x, p.y] as const))
          if (mid.r > 1.9) { s.box(mid, ax, 1.6, 1.2, over, over + 2.3, w, lid); s.box(mid, ax, 1.75, 1.35, over + 2.3, over + 2.42, w, lid) }
          pushSoup(s)
        } else if (housing && !b.isBuildingPart && (housing.family === 'bloc-es' || housing.family === 'comunidad' || housing.family === 'danchi' || housing.family === 'platte') || housing && b.isBuildingPart && b.height.heightM > 15) {
          const s = new Soup()
          housingRoof(s, housing!, ringM, housing!.doors.map(place), deckM, tinted(roofBase * 0.95, wallTint)[0], deck[0], nearFacade)
          pushSoup(s)
        } else if (opts.detail === 'detailed' && typ && !mall && !block && !sliced && !b.style?.masonry && !stone && b.height.heightM > 7 && holes2d.length === 0) {
          pushRoofBoxes(positions, normals, colors, metricRing, metresToNormalized, capZ, seed,
            typ.curtain === true, tinted(roofBase * 0.95, wallTint)[0], deck[0], nearFacade)
        }
        if (kit && urban?.form === 'zakkyo' && awayM < RELIEF_M) {
          const spot = inscribed(ringM.map((p) => [p.x, p.y] as const)), ax = longestAxis(ring2d)
          kit.from((centroid.x - origin!.nx) / m2n, (centroid.y - origin!.ny) / m2n, groundZ / m2n)
          streetRoof(kit, seed, spot, ax, spot.r, deckM, awayM < NEAR_PARTS_M)
        }
        if (kit && mine && awayM < RELIEF_M && b.height.heightM > 4) {
          kit.from((centroid.x - origin!.nx) / m2n, (centroid.y - origin!.ny) / m2n, groundZ / m2n)
          terraceKit(kit, seed, ringM, mine, attic, deckM, wallTint ?? [0.6, 0.6, 0.6], south)
        }
      }
    } else if (roofShape === 'dome') {
      // Rings of triangles on a spherical profile, each ring the FOOTPRINT
      // shrunk toward its centroid — so a dome over a rectangular hall is an
      // elongated dome rather than a sphere floating on a box. At height
      // fraction t the radius fraction is sqrt(1 - t^2), which is the circle
      // the eye expects; a cone gets the silhouette of a basilica or a market
      // hall most obviously wrong, and that is what this replaces.
      const apex = new THREE.Vector2(centroid.x, centroid.y)
      const at = (i: number, k: number): THREE.Vector2 => {
        const t = k / DOME_RINGS
        const r = Math.sqrt(Math.max(0, 1 - t * t))
        return new THREE.Vector2(
          apex.x + (ring2d[i].x - apex.x) * r,
          apex.y + (ring2d[i].y - apex.y) * r,
        )
      }
      const zOf = (k: number): number => eaveZ + (k / DOME_RINGS) * (topZ - eaveZ)
      for (let k = 0; k < DOME_RINGS; k++) {
        // Each band darkens as it turns away from the sky, which is what makes
        // a dome read as curved rather than as a stack of shrinking lids.
        const shade = roofBase * (0.90 + 0.10 * (k / DOME_RINGS))
        for (let i = 0; i < ring2d.length; i++) {
          const j = (i + 1) % ring2d.length
          const a = at(i, k)
          const b = at(j, k)
          const c = at(j, k + 1)
          const d = at(i, k + 1)
          pushTriangle(positions, normals, colors, a, b, c,
            zOf(k), zOf(k), zOf(k + 1), 0, 0, 1, tinted(shade, roofTint))
          pushTriangle(positions, normals, colors, a, c, d,
            zOf(k), zOf(k + 1), zOf(k + 1), 0, 0, 1, tinted(shade, roofTint))
        }
      }
    } else if (roofShape !== 'gabled' && roofShape !== 'pyramidal') {
      // An outline the slopes could not be worked out for, or an open canopy.
      // HIPPED, exactly. The roof of the footprint's ridge-aligned box is four
      // planes; each plane owns a convex region of that box (two trapezoids
      // and two triangles meeting at the ridge). Clipping the real footprint
      // against each region and lifting every clipped piece onto its own plane
      // gives the true ridge and hips over ANY outline — no fan to fake them,
      // and an L-shaped house still gets one continuous roof.
      const axis = ridgeAxis(ring2d, b.style?.roofAcross === true)
      const frame = roofFrame(ring2d, centroid, axis)
      const fill = Math.abs(ringAreaXY(ring2d)) / Math.max(1e-30, 4 * frame.halfAlong * frame.halfAcross)
      if (fill < HIPPED_BOX_FILL) {
        // NOT A BOX: an L, a T, a bent terrace. The box's four planes would
        // leave the inside corner standing open, so the roof is the footprint's
        // own distance field instead — height grows with the distance to the
        // nearest eave, which IS the hipped roof on every straight run and
        // the right valley in every inside corner (the straight skeleton,
        // rounded by the mesh only where a reflex corner throws a cone).
        const tris = THREE.ShapeUtils.triangulateShape(ring2d, [])
        const spanN = Math.max(frame.halfAlong, frame.halfAcross) * 2
        const fine = subdivideMesh(ring2d.map((p) => ({ x: p.x, y: p.y })),
          tris.map((t) => [t[0], t[1], t[2]] as [number, number, number]),
          { maxEdgeM: spanN / 32, maxPoints: ring2d.length + 1000 })
        const depth = fine.points.map((p) => distanceToRingXY(p, ring2d))
        // Equal slopes everywhere, so the deepest point is the ridge.
        const scale = Math.max(1e-30, ...depth)
        const z = (i: number) => eaveZ + (topZ - eaveZ) * Math.min(1, depth[i] / scale)
        for (const [ia, ib, ic] of fine.faces) {
          const pa = fine.points[ia]; const pb = fine.points[ib]; const pc = fine.points[ic]
          const va = new THREE.Vector2(pa.x, pa.y); const vb = new THREE.Vector2(pb.x, pb.y); const vc = new THREE.Vector2(pc.x, pc.y)
          const n = new THREE.Vector3(vb.x - va.x, vb.y - va.y, z(ib) - z(ia))
            .cross(new THREE.Vector3(vc.x - va.x, vc.y - va.y, z(ic) - z(ia))).normalize()
          if (n.z < 0) n.negate()
          pushTriangle(positions, normals, colors, va, vb, vc, z(ia), z(ib), z(ic), n.x, n.y, n.z,
            tinted(roofBase * (0.84 + 0.16 * Math.max(0, n.y * 0.6 - n.x * 0.4 + 0.6)), roofTint))
        }
      } else for (const facet of hippedFacets(ring2d, centroid, axis, eaveZ, topZ)) {
        const piece = clipConvex(ring2d, facet.region)
        if (piece.length < 3) continue
        let tris: number[][]
        try { tris = THREE.ShapeUtils.triangulateShape(piece, []) } catch { continue }
        const shade = roofBase * facet.shade
        for (const [ia, ib, ic] of tris) {
          const pa = piece[ia]; const pb = piece[ib]; const pc = piece[ic]
          pushTriangle(positions, normals, colors, pa, pb, pc,
            facet.z(pa), facet.z(pb), facet.z(pc), facet.n.x, facet.n.y, facet.n.z, tinted(shade, roofTint))
        }
      }
    } else if (roofShape === 'pyramidal') {
      // Fan every edge up to the centroid — works for any convex-ish outline.
      const apex = new THREE.Vector2(centroid.x, centroid.y)
      for (let i = 0; i < ring2d.length; i++) {
        const p0 = ring2d[i]
        const p1 = ring2d[(i + 1) % ring2d.length]
        pushTriangle(
          positions, normals, colors, p0, p1, apex, eaveZ, eaveZ, topZ,
          0, 0, 1, tinted(roofBase * 0.94, roofTint),
        )
      }
    } else {
      // Gabled: a ridge along the footprint's LONG axis. Running it along the
      // short axis is the classic giveaway of a fake roof — real ridges follow
      // the building, so the axis is measured rather than assumed.
      //
      // Unless the survey says otherwise. `roof:orientation=across` states that
      // the ridge runs the OTHER way, and 8 of the 10 tagged in the Lujiazui
      // patch say exactly that — as do all 10 in Barcelona. Preferring our own
      // rule over their measurement is the inversion this codebase avoids
      // everywhere else, and it was drawing every one of them ninety degrees
      // out.
      const axis = ridgeAxis(ring2d, b.style?.roofAcross === true)
      if (alpine) {
        pushSoup(alpineRoof({
          ring: ring2d.map(local), axis, eaveM: (eaveZ - groundZ) / m2n, ridgeM: (topZ - groundZ) / m2n,
          roof: roofTint ? [roofTint[0], roofTint[1], roofTint[2]] : [0.3, 0.3, 0.31], wall: wallTint ? [wallTint[0], wallTint[1], wallTint[2]] : [0.42, 0.28, 0.18],
        }))
      }
      const half = ring2d.map((p) => signedOffset(p, centroid, axis))
      if (!alpine) for (let i = 0; i < ring2d.length; i++) {
        const j = (i + 1) % ring2d.length
        const p0 = ring2d[i]
        const p1 = ring2d[j]
        // Ridge points are each eave point projected onto the ridge line.
        const r0 = projectToAxis(p0, centroid, axis)
        const r1 = projectToAxis(p1, centroid, axis)
        const shade = roofBase * (half[i] + half[j] > 0 ? 1.0 : 0.86)
        pushTriangle(positions, normals, colors, p0, p1, r1, eaveZ, eaveZ, topZ, 0, 0, 1, tinted(shade, roofTint))
        pushTriangle(positions, normals, colors, p0, r1, r0, eaveZ, topZ, topZ, 0, 0, 1, tinted(shade, roofTint))
      }
    }

    if(b.style?.openCanopy) {
      // OSM building=roof describes open space, not a solid building block.
      // Slim supports are illustrative; their locations are not surveyed.
      const half=.18*metresToNormalized, bottom=groundZ+b.height.minHeightM*metresToNormalized
      const slabBottom=Math.max(bottom, eaveZ-.25*metresToNormalized), posts=canopyPosts(ring2d)
      for(let i=0;i<ring2d.length;i++) {
        const p=ring2d[i],next=ring2d[(i+1)%ring2d.length]
        const corners=[new THREE.Vector2(p.x-half,p.y-half),new THREE.Vector2(p.x+half,p.y-half),new THREE.Vector2(p.x+half,p.y+half),new THREE.Vector2(p.x-half,p.y+half)]
        if(posts.has(i)) for(let k=0;k<4;k++) {
          const a=corners[k],c=corners[(k+1)%4],dx=c.x-a.x,dy=c.y-a.y,len=Math.hypot(dx,dy)
          pushTriangle(positions,normals,colors,a,c,c,bottom,bottom,slabBottom,dy/len,-dx/len,0,tinted(roofBase,wallTint))
          pushTriangle(positions,normals,colors,a,c,a,bottom,slabBottom,slabBottom,dy/len,-dx/len,0,tinted(roofBase,wallTint))
        }
        const dx=next.x-p.x,dy=next.y-p.y,len=Math.hypot(dx,dy)||1
        pushTriangle(positions,normals,colors,p,next,next,slabBottom,slabBottom,eaveZ,dy/len,-dx/len,0,tinted(roofBase,roofTint))
        pushTriangle(positions,normals,colors,p,next,p,slabBottom,eaveZ,eaveZ,dy/len,-dx/len,0,tinted(roofBase,roofTint))
      }
    }
    // ── Walls ──────────────────────────────────────────────────────────────────
    // The outer ring and every courtyard. A hole's walls use the same rule —
    // its clockwise winding is what turns them to face the void.
    const wallRings = b.style?.openCanopy || block ? [] : roofShape === 'flat' ? [ring2d, ...holes2d] : [ring2d]
    // One storey rhythm per building, fitted to its own height so the top
    // floor is a whole floor rather than whatever the division leaves over.
    const balcony = typ ? variate(seed, 13) < typ.balconyProbability : false
    const rhythm = typ?.rhythms?.length ? typ.rhythms[hashId(`${villa?.of ?? seed}#rhythm`) % typ.rhythms.length] : 0
    const shutter = typ ? toLinear(typ.shutterTone) : null
    const aboveGroundM = Math.max(0, (eaveZ - groundZ) / m2n)
    // The shader leaves the last metre to a parapet; under a pitched roof there is none.
    const spareM = sliced ? PARAPET_M : roofShape === 'flat' ? 0 : 0.65
    // A tower is looked at from further off than a street.
    const relief = urban && kit && awayM < (urban.form === 'office' ? Math.max(RELIEF_M, Math.min(TOWER_RELIEF_M, 4 * b.height.heightM)) : RELIEF_M) ? kit : kit && typ && !old && !typ.curtain && !mall && !b.interior && !b.pavilion && !b.style?.stationHall && (minM0 < 0.5 || cut?.piece === 'over') && cut?.piece !== 'beside' && awayM < RELIEF_M
      && (b.style?.alpine === undefined || b.style.alpine === true) && b.style?.use !== 'civic' && b.style?.use !== 'retail' ? kit : null
    const family: ReliefFamily = alpine ? 'alpine' : house.family !== 'plain' && !own ? house.family
      : typ?.relief ? typ.relief : opts.typologyAt?.(b.ring[0].lat, b.ring[0].lon) && b.height.heightM > 13 ? 'eixample' : country === 'jp' ? 'mansion-jp' : 'street'
    const bodied = relief !== null && family !== 'street' && family !== 'mansion-jp' && family !== 'eixample' && family !== 'old-town' && family !== 'haussmann'
    if (relief) relief.from((centroid.x - origin!.nx) / m2n, (centroid.y - origin!.ny) / m2n, groundZ / m2n)
    const wallM = aboveGroundM + spareM - PARAPET_M
    // Over the flat the storeys are counted from its ceiling, beside it the storey is the flat's own.
    const { groundFloorM, fittedStorey } = !typ ? { groundFloorM: 0, fittedStorey: 0 }
      : cut?.piece === 'beside' ? { groundFloorM: cut.footM, fittedStorey: cut.headM - cut.footM }
        : cut?.piece === 'over' ? { groundFloorM: cut.headM, fittedStorey: Math.max(2, wallM - cut.headM) / Math.max(1, Math.round((wallM - cut.headM) / typ.storeyM)) }
          : fitStoreys(wallM, typ.groundFloorM, typ.storeyM)
    const yardFit = housing?.shops && typ ? fitStoreys(wallM, YARD_GROUND_M, typ.storeyM) : null
    for (const [ri, wallRing] of wallRings.entries()) {
     // One grid of windows along each face, however many segments drew it.
     const runs = typ ? facadeRuns(wallRing, metresToNormalized, (i) =>
       ri === 0 && party!.isParty(bi, wallRing[i], wallRing[(i + 1) % wallRing.length])
       // Over its own garage a house has windows like on its other sides.
       && !(villa && party!.topM(bi, wallRing[i], wallRing[(i + 1) % wallRing.length]) < b.height.heightM - 1.5)
       // What stands against it is much lower: from over its roof up this is a front like the others.
       && !(looks && looks(local(wallRing[i]), local(wallRing[(i + 1) % wallRing.length])) >= 0)) : null
     const spans = (housing || urban) && runs ? straightSpans(wallRing, runs) : null
     const sides = spans?.map((span, i): HousingSide | StreetSide => {
       const q0 = wallRing[span.from], q1 = wallRing[span.to], l = Math.hypot(q1.x - q0.x, q1.y - q0.y) || 1, n = { x: (q1.y - q0.y) / l, y: -(q1.x - q0.x) / l }
       // -2: no wall of the map's lies there any more, which says nothing.
       const met = looks && ri === 0 ? looks(local(q0), local(q1)) : 0, seen = met < -1.5 ? 0 : met
       if (urban) return ri > 0 ? 'side' : seen < 0 ? 'gap' : seen > 0.55 ? 'front' : 'side'
       if (looks && seen < 0) return 'gable'
       return housingSide(housing!, n, runs![i].lengthM, !!opts.street && streetBefore(opts.street, (q0.x + q1.x) / 2 / m2n, (q0.y + q1.y) / 2 / m2n, n.x, n.y) < 26)
     })
     const fitOf = (i: number): { groundFloorM: number; fittedStorey: number } => (yardFit && sides?.[i] === 'court' ? yardFit : { groundFloorM, fittedStorey })
     const shut = (i: number): boolean => sides?.[i] === 'gable' || sides?.[i] === 'gap'
     // Where a garage or a shop opens the wall is in pieces round the hole.
     let openings = typ && holesIn && !b.interior && minM0 < 0.5 ? ringOpenings(wallRing.map((p, i) => {
       const run = runs![i], bay = run.lengthM < 2.2 || shut(i) || typ.bayM <= 0 ? 0 : bayOf(run.lengthM, typ.bayM)
       return {
         at: { x: (p.x - origin!.nx) / m2n, y: (p.y - origin!.ny) / m2n }, blind: run.party, u0: run.u0, topM: eaveZ / m2n,
         bays: bay > 0 && !typ.curtain && !typ.alpine ? { bayM: bay, u0: run.u0, footM: groundZ / m2n, floorM: groundZ / m2n + fitOf(i).groundFloorM } : undefined,
       }
     }), holesIn) : null
     // The front with the doors: the best street, and of two the longer. A narrow building's way in is cut out of it.
     let lead = -1, way: StreetCut | null = null
     const footAt = (a: P2, c: P2, n: P2): number => Math.max(0, Math.min(1.6, (frame.groundZ(centroid.x + ((a.x + c.x) / 2 + n.x * 1.2) * m2n, centroid.y + ((a.y + c.y) / 2 + n.y * 1.2) * m2n) - groundZ) / m2n))
     if (urban && ri === 0 && relief) {
       let best = 0
       spans!.forEach((s, i) => { if (s.from !== i || sides![i] !== 'front') return; const a = local(wallRing[s.from]), c = local(wallRing[s.to]), v = looks!(a, c) * Math.min(Math.hypot(c.x - a.x, c.y - a.y), 14); if (v > best) { best = v; lead = i } })
       if (lead >= 0 && urban.form === 'zakkyo' && spans![lead].to === (lead + 1) % wallRing.length) {
         const a = local(wallRing[lead]), c = local(wallRing[spans![lead].to]), run = runs![lead], l = Math.hypot(c.x - a.x, c.y - a.y), fit = fitOf(lead)
         const taken = openings ? [...openings[lead].bare, ...openings[lead].holes.map((h) => [h.u0, h.u1] as const)] : []
         way = streetCut({ lengthM: run.lengthM, u0: run.u0, len: l, bayM: run.lengthM < 2.2 ? 0 : bayOf(run.lengthM, typ!.bayM), groundM: fit.groundFloorM, storeyM: fit.fittedStorey, wallTopM: aboveGroundM, seed, footM: footAt(a, c, { x: (c.y - a.y) / l, y: -(c.x - a.x) / l }), taken })
         if (way) {
           openings ??= wallRing.map(() => ({ holes: [], bare: [] }))
           openings[lead] = { holes: [...openings[lead].holes, { id: '', u0: way.c - way.half, u1: way.c + way.half, z0: groundZ / m2n + way.z0, z1: groundZ / m2n + way.z1 }].sort((p, q) => p.u0 - q.u0), bare: [...openings[lead].bare, [way.bay[0], way.bay[1]] as [number, number]].sort((p, q) => p[0] - q[0]) }
         }
       }
     }
     for (let i = 0; i < wallRing.length; i++) {
      const p0 = wallRing[i]
      const p1 = wallRing[(i + 1) % wallRing.length]
      const ex = p1.x - p0.x
      const ey = p1.y - p0.y
      const len = Math.hypot(ex, ey)
      if (len === 0) continue
      // Outward normal of a CCW ring is the edge rotated -90°.
      const nx = ey / len
      const ny = -ex / len

      // Storey banding gives the eye a sense of scale: a flat wall of one
      // colour reads as a solid block at any distance, while faint floor lines
      // say "eight storeys" rather than "one tall thing".
      const storeys = storeysFor((eaveZ - groundZ) / m2n - minM0)
      const face = lit ? 1 : wallShade(nx, ny)
      const shadeTop = face * storeyBanding(1, storeys, 0.06 * contrast)
      // Contact shading at grade survives lighting: it is ambient occlusion,
      // not sun, and it is what stops a building from floating.
      const shadeBottom = face * (lit ? 0.86 : 0.72) * storeyBanding(0, storeys, 0.06 * contrast)

      // Walls rise to the EAVES, not the ridge — the roof covers the rest.
      const wallTopZ = eaveZ

      if (typ) {
        const run = runs![i]
        const lenM = run.lengthM, u1 = run.u0 + len / metresToNormalized
        const span = spans?.[i], side = sides?.[i], fit = fitOf(i)
        const plain = run.party || b.interior === true || lenM < 2.2 || shut(i)
        // The bay is fitted to the wall HERE, once, not per pixel.
        const bay = plain || typ.bayM <= 0 ? 0 : bayOf(lenM, typ.bayM)
        padFacade()
        const tone = tintedTriple([face, face, face], wallTint)
        const [n0, n1] = [run.n0, run.n1]
        const holes = openings?.[i].holes ?? [], bare = openings?.[i].bare ?? []
        for (const h of holes) if (h.of) opened.set(h.id, h.of)
        // Hidden to here by a lower volume of the house.
        const hidM = villa && ri === 0 && !run.party ? party!.topM(bi, p0, p1) : 0
        const pieces: ReturnType<typeof wallPieces> | null = hidM > 0.5 ? [[0, len / m2n, baseZ / m2n, groundZ / m2n + hidM, 1], [0, len / m2n, groundZ / m2n + hidM, wallTopZ / m2n, 0]] : holes.length || bare.length ? wallPieces(len / m2n, baseZ / m2n, wallTopZ / m2n, holes, bare, groundZ / m2n + fit.groundFloorM) : null
        for (let q = 0; q < (pieces?.length ?? 1); q++) {
          const [s0, s1, z0, z1] = pieces ? [pieces[q][0] * m2n / len, pieces[q][1] * m2n / len, pieces[q][2] * m2n, pieces[q][3] * m2n] : [0, 1, baseZ, wallTopZ]
          const ax = p0.x + ex * s0, ay = p0.y + ey * s0, bx = p0.x + ex * s1, by = p0.y + ey * s1
          const na = { x: n0.x + (n1.x - n0.x) * s0, y: n0.y + (n1.y - n0.y) * s0 }, nb = { x: n0.x + (n1.x - n0.x) * s1, y: n0.y + (n1.y - n0.y) * s1 }
          // Twelve at a time is the most a sink takes (growable-array).
          positions.push(ax, ay, z0, bx, by, z0, bx, by, z1)
          positions.push(ax, ay, z0, bx, by, z1, ax, ay, z1)
          normals.push(na.x, na.y, 0, nb.x, nb.y, 0, nb.x, nb.y, 0)
          normals.push(na.x, na.y, 0, nb.x, nb.y, 0, na.x, na.y, 0)
          for (let k = 0; k < 6; k++) colors.push(tone[0][0], tone[0][1], tone[0][2])
        }
        const topAbove = (wallTopZ - groundZ) / metresToNormalized + spareM
        // Kind, pattern and seed as kind + 8 · pattern + (n + 0.5) / 256: the shader reads them back as
        // integers, so interpolation cannot disturb them (see facade-shader).
        const stands = relief !== null && ri === 0 && !plain && bay > 0
        const drawn = side ? side === 'living' && typ.balconyProbability > 0 : balcony
        if (relief && urban && ri === 0 && span!.from === i && (side === 'gap' || !run.party)) {
          const a = local(wallRing[span!.from]), c = local(wallRing[span!.to]), front = side === 'front'
          const taken = openings ? spans!.flatMap((q, e) => (q.from === i ? [...openings![e].bare, ...openings![e].holes.map((h) => [h.u0, h.u1] as const)].map(([p, r]) => [p + runs![e].u0 - run.u0, r + runs![e].u0 - run.u0] as const) : [])) : []
          streetWall(relief, {
            a, b: c, u0: run.u0, lengthM: lenM, bayM: bay, windowM: typ.windowWidthM, groundM: fit.groundFloorM, storeyM: fit.fittedStorey, topM: topAbove, wallTopM: aboveGroundM,
            style: rhythm, balconies: false, flatRoof: true, wall: wallTint ?? [0.6, 0.6, 0.6], seed, family: 'street', front, footM: front ? footAt(a, c, { x: nx, y: ny }) : 0, taken,
          }, urban.form === 'office' ? 'office' : 'zakkyo', side as StreetSide, i === lead ? way ?? true : false, awayM < NEAR_PARTS_M)
        }
        if (relief && housing && side && span!.from === i && !run.party && lenM >= 2.2) {
          const a = local(wallRing[span!.from]), c = local(wallRing[span!.to]), wide = Math.hypot(c.x - a.x, c.y - a.y), ux = (c.x - a.x) / wide, uy = (c.y - a.y) / wide
          const entry = side === 'entry' || housing!.family === 'mansion' && side === 'living' ? housing!.doors.map(place).map((d) => ({ x: (d.x - a.x) * ux + (d.y - a.y) * uy, out: (d.x - a.x) * uy - (d.y - a.y) * ux })).filter((d) => d.x > 0 && d.x < wide && d.out > -1.5 && d.out < 7).map((d) => d.x) : []
          const foot = side !== 'entry' && !entry.length ? 0 : (frame.groundZ(centroid.x + ((a.x + c.x) / 2 + nx * 1.2) * m2n, centroid.y + ((a.y + c.y) / 2 + ny * 1.2) * m2n) - groundZ) / m2n
          // What else opens along the whole piece: a garage, a shop.
          const taken = openings ? spans!.flatMap((q, e) => (q.from === i ? [...openings![e].bare, ...openings![e].holes.map((h) => [h.u0, h.u1] as const)].map(([p, r]) => [p + runs![e].u0 - run.u0, r + runs![e].u0 - run.u0] as const) : [])) : []
          housingFront(relief, {
            a, b: c, u0: run.u0, lengthM: lenM, bayM: bay, windowM: typ.windowWidthM, groundM: fit.groundFloorM, storeyM: fit.fittedStorey, topM: topAbove, wallTopM: topAbove - spareM,
            style: rhythm, balconies: drawn, flatRoof: roofShape === 'flat', wall: wallTint ?? [0.6, 0.6, 0.6], seed, family: 'street', front: side === 'entry', footM: Math.max(0, Math.min(1.6, foot)), taken, spare: housing.family === 'mansion' && awayM > NEAR_PARTS_M,
          }, housing, side as HousingSide, entry)
        }
        const iron = side ? relief !== null && drawn : stands && realBalconies({ balconies: balcony, lengthM: lenM, bayM: bay })
        if (stands && !side) {
          const a = local(p0), c = local(p1), mid = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }, wn = { x: nx, y: ny }
          const faces2 = bodied || family === 'street' && house.family !== 'plain'
            ? !!front && front.n.x * nx + front.n.y * ny > 0.93 && Math.abs((mid.x - front.at.x) * front.n.x + (mid.y - front.at.y) * front.n.y) < 1.2
            : !!opts.street && streetBefore(opts.street, centroid.x / m2n + mid.x, centroid.y / m2n + mid.y, wn.x, wn.y) < 26
          reliefOf(relief, {
            a, b: c, u0: run.u0, lengthM: lenM, bayM: bay, windowM: typ.windowWidthM, groundM: groundFloorM, storeyM: fittedStorey,
            topM: topAbove, wallTopM: topAbove - spareM, style: rhythm, balconies: iron, flatRoof: roofShape === 'flat',
            wall: wallTint ?? [0.6, 0.6, 0.6], seed, family, front: faces2 && cut?.piece !== 'over', coolers: region === 'mediterranean' || region === 'east-asia',
            taken: hidM > 0.5 ? [[-1e3, 1e3]] : holes.length || bare.length ? bare : undefined, hidM, volume: villa && villa.role !== 'main' ? villa.role : undefined,
            spare: family === 'house-jp' && awayM > NEAR_PARTS_M * 0.65, footM: faces2 && bodied ? Math.max(0, Math.min(1.6, (frame.groundZ(centroid.x + (mid.x + nx * 1.2) * m2n, centroid.y + (mid.y + ny * 1.2) * m2n) - groundZ) / m2n)) : 0,
          })
        }
        // Against a neighbour nobody lays tiles or hangs glass: panels.
        const bareWall = side === 'gap'
        const kindSeed = (iron ? (typ.alpine ? 7 : 6) : (typ.alpine ? 3 : 0) + (bareWall ? 0 : typ.curtain ? 2 : drawn ? 1 : 0)) + 8 * (bareWall ? 4 : rhythm) + (Math.floor(facadeSeed * 256) + 0.5) / 256
        for (let q = 0; q < (pieces?.length ?? 1); q++) for (let k = 0; k < 6; k++) {
          const end = k === 1 || k === 2 || k === 4, up = k === 2 || k > 3
          const along = pieces ? run.u0 + pieces[q][end ? 1 : 0] : end ? u1 : run.u0
          const z = pieces ? pieces[q][up ? 3 : 2] * m2n : up ? wallTopZ : baseZ
          facA.push(along, (z - groundZ) / metresToNormalized, lenM, topAbove)
          facB.push(fit.groundFloorM, fit.fittedStorey, pieces?.[q][4] ? 0 : bay, bodied || housing || urban ? -typ.windowWidthM : typ.windowWidthM)
          facC.push(shutter![0], shutter![1], shutter![2], kindSeed)
        }
        continue
      }

      // A pavilion's wall is masonry, not a curtain of glazing strips.
      if (detailed && !b.pavilion) {
        const facadeBaseZ = groundZ + b.height.minHeightM * metresToNormalized
        // The buried skirt is foundation geometry, not an extra window storey.
        if (baseZ < facadeBaseZ) {
          const skirtTint=tintedTriple([shadeBottom,shadeBottom,shadeBottom],wallTint)
          pushTriangle(positions,normals,colors,p0,p1,p1,baseZ,baseZ,facadeBaseZ,nx,ny,0,skirtTint)
          pushTriangle(positions,normals,colors,p0,p1,p0,baseZ,facadeBaseZ,facadeBaseZ,nx,ny,0,skirtTint)
        }
        pushDetailedWall(
          positions, normals, colors, p0, p1, nx, ny,
          facadeBaseZ, wallTopZ, storeys, face, wallTint, contrast, nearFacade ? b.style?.use : undefined, len/metresToNormalized, b.style?.wallMaterial,
        )
        continue
      }
      pushTriangle(positions, normals, colors, p0, p1, p1, baseZ, baseZ, wallTopZ, nx, ny, 0,
        tintedTriple([shadeBottom, shadeBottom, shadeTop], wallTint))
      pushTriangle(positions, normals, colors, p0, p1, p0, baseZ, wallTopZ, wallTopZ, nx, ny, 0,
        tintedTriple([shadeBottom, shadeTop, shadeTop], wallTint))
     }
    }

    // The foot it stands on where the hill falls away, and the terrace built out over it.
    if (villa && typ && nearFacade && wallTint && lit) {
      const soup = new Soup(), low = (p: P2): number => (frame.groundZ(centroid.x + p.x * m2n, centroid.y + p.y * m2n) - groundZ) / m2n
      villaFoot(soup, relief, villa, ringM.map((a, i) => { const c = ringM[(i + 1) % ringM.length], l = Math.hypot(c.x - a.x, c.y - a.y) || 1, n = { x: (c.y - a.y) / l, y: -(c.x - a.x) / l }; return { a, b: c, n, lengthM: l, shared: shared!(a, c), groundM: (out: number): number => Math.min(low({ x: a.x + n.x * out, y: a.y + n.y * out }), low({ x: (a.x + c.x) / 2 + n.x * out, y: (a.y + c.y) / 2 + n.y * out }), low({ x: c.x + n.x * out, y: c.y + n.y * out })), street: !!front && n.x * front.n.x + n.y * front.n.y > 0.9 } }), wallTint)
      pushSoup(soup)
    }

    const isShared = (p: P2, q: P2): boolean => party!.isParty(bi, new THREE.Vector2(centroid.x + p.x * m2n, centroid.y + p.y * m2n), new THREE.Vector2(centroid.x + q.x * m2n, centroid.y + q.y * m2n))
    if (b.style?.store && b.style.store.kind !== 'hall' && party && !neutral && roofShape === 'flat' && !b.interior && !sliced && (block || (typ && awayM < NEAR_SIGNS_M))) {
      const s = b.style.store, ringM = ring2d.map(local), raised = b.height.minHeightM > 0.5 && !cutWays, deckM = b.height.heightM - Math.min(PARAPET_M, (topM - baseM) * 0.08)
      const street = streetSide(s.faces.map((f) => { const n = latLonToNormalized(f.lat, f.lon); return { ...local(new THREE.Vector2(n.nx, n.ny)), street: f.street } }))
      pushSkins(block ? mallBlock({
        ring: ringM, holes: holes2d.map((h) => h.map(local)), footM: raised ? b.height.minHeightM : -skirtM, deckM, topM: b.height.heightM, raised, seed: s.seed, street, blocked: isShared,
        ...(b.style.wallColor && wallTint ? { tone: wallTint } : {}),
        groundM: (p) => (frame.groundZ(centroid.x + p.x * m2n, centroid.y + p.y * m2n) - groundZ) / m2n, roof: !b.style.roofLots?.length, fine: awayM < NEAR_STORE_M,
        ...(cutWays ? { cut: (p: P2, q: P2) => onCut(p, q, cutWays), ...(b.height.minHeightM > 0.5 ? { fromM: b.height.minHeightM } : {}) } : {}),
      }) : shopSigns({ quiet: s.quiet, ring: ringM, topM: b.height.heightM, deckM, seed: s.seed, street, blocked: isShared, fine: awayM < 240, outM: urban ? standsOut(seed) : 0 }))
    }
    if (stone && party && wallTint && awayM < STONE_M) {
      const ringM = ring2d.map(local), beside = besides(bi)
      pushSoup(stoneFront({
        ring: ringM, holes: roofShape === 'flat' ? holes2d.map((h) => h.map(local)) : [], footM: minM0, topM: aboveGroundM, tone: wallTint, fine: nearFacade,
        doors: [...(stone.doors ?? []).map((d) => { const q = latLonToNormalized(d.lat, d.lon); return local(new THREE.Vector2(q.nx, q.ny)) }), ...(!stone.doors && !b.isBuildingPart && front ? [front.at] : [])],
        hiddenTo: (p) => { let h = 0; for (const o of beside) if (o.topM > h && insideRing(centroid.x + p.x * m2n, centroid.y + p.y * m2n, o.ring)) h = o.topM; return h },
      }, stone))
    }
    // What throws a shadow on an old front, near enough to be seen: chinese-fabric.
    if (old && nearFacade && wallTint) {
      const ringM = ring2d.map(local), at = (p: P2) => new THREE.Vector2(centroid.x + p.x * m2n, centroid.y + p.y * m2n)
      const blocked = (p: P2, q: P2) => party!.isParty(bi, at(p), at(q))
      if (b.style?.masonry && roofShape === 'flat') pushSoup(masonryFront({
        ring: ringM, topM: aboveGroundM, groundFloorM, storeyM: fittedStorey, bayM: old.bayM, tone: wallTint, seed: hashId(seed), blocked,
      }, b.style.masonry))
      else if (b.style?.lane && roofShape === 'gabled') pushSoup(laneHouses({ rect: boxOf(ringM), eaveM: aboveGroundM, riseM: roofM, wall: wallTint, roof: roofTint ?? wallTint, seed: hashId(seed), blocked }, b.style.lane))
    }

    if (detailed && roofShape === 'flat' && (b.height.minHeightM ?? 0) < 0.5) {
      const parapet = Math.min(PARAPET_M, (topM - baseM) * 0.08), deckM = b.height.heightM - parapet
      if (b.style?.roofLots?.length) {
        const lots = b.style.roofLots.map((r) => r.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return local(new THREE.Vector2(n.nx, n.ny)) }))
        pushSoup(roofBays(lots, ringM, holes2d.map((h) => h.map(local)), deckM))
      }
      if (b.style?.mall && typ && !block) {
       const hall = b.style.store?.kind === 'hall' ? b.style.store : null
       const doors = hall ? (opts.openings ?? []).map((o) => ({ x: o.at.x - (centroid.x - (origin?.nx ?? 0)) / m2n, y: o.at.y - (centroid.y - (origin?.ny ?? 0)) / m2n, r: o.halfM + 1 })) : []
       pushSkins(mallForm({
        ...(hall ? { seed: hall.seed, street: streetSide(hall.faces.map((f) => { const n = latLonToNormalized(f.lat, f.lon); return { ...local(new THREE.Vector2(n.nx, n.ny)), street: f.street } })), doors, fine: awayM < NEAR_STORE_M } : {}),
        ring: ringM, holes: holes2d.map((h) => h.map(local)), deckM, topM: b.height.heightM,
        roof: mall && !sliced && !b.style.roofLots?.length,
        blocked: isShared,
        blockedTo: (p, q) => party!.topM(bi, new THREE.Vector2(centroid.x + p.x * m2n, centroid.y + p.y * m2n), new THREE.Vector2(centroid.x + q.x * m2n, centroid.y + q.y * m2n)),
        groundM: (p) => (frame.groundZ(centroid.x + p.x * m2n, centroid.y + p.y * m2n) - groundZ) / m2n,
       }))
      }
    }

    // Where a hall was cut open over a shop, its floors show.
    if (cut && cutWays) {
      for (const r of [ring2d, ...holes2d]) pushSkins(sectionFace(r.map(local), cutWays, { from: b.height.minHeightM, to: b.height.heightM, footM: cut.footM, headM: cut.headM }))
      if (cut.piece === 'over' && b.height.minHeightM > cut.headM + 2) pushSkins(porchCeiling(ring2d.map(local), cutWays, b.height.minHeightM))
    }
    if (cut?.rails) pushSkins(walkRail(cut.rails.map((r) => { const [p, q] = r.map((c) => { const n = latLonToNormalized(c.lat, c.lon); return local(new THREE.Vector2(n.nx, n.ny)) }); return [p, q] as const }), b.height.heightM))
    if (b.id) ranges.push({ id: b.id, start: rangeStart, end: positions.length / 3 })
    count++
    if (b.height.estimated) estimatedCount++
  }
  for (const [bi, b] of footprints.entries()) {
    fillTops()
    pendingTop = b.height.heightM
    yield
    emitBuilding(bi, b)
  }

  if (count === 0) return null
  fillTops()
  if (kit) for (const y of opts.yards ?? []) {
    if (!y.point || !y.style.yard) continue
    const { nx, ny } = latLonToNormalized(y.point.lat, y.point.lon), x = (nx - origin!.nx) / metresToNormalized, yy = (ny - origin!.ny) / metresToNormalized, away = Math.hypot(x, yy)
    if (away > RELIEF_M) continue
    kit.from(x, yy, frame.groundZ(nx, ny) / metresToNormalized)
    const a = ((y.style.directionDeg ?? 0) * Math.PI) / 180
    yardThing(kit, y.id, y.style.yard, { x: Math.sin(a), y: Math.cos(a) }, away < 170)
  }
  yield

  // Rebased in float64, before the float32 cast, so a city-wide mesh keeps
  // its centimetres. Every whole-buffer pass goes a chunk per step.
  if (origin) yield* positions.rebaseSteps(origin.nx, origin.ny)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(yield* positions.toFloat32Steps(), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(yield* normals.toFloat32Steps(), 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(yield* colors.toFloat32Steps(), 3))
  geometry.setAttribute('aTopH', new THREE.BufferAttribute(yield* tops.toFloat32Steps(), 1))
  if (facA.length > 0) {
    padFacade()
    geometry.setAttribute('aFacA', new THREE.BufferAttribute(yield* facA.toFloat32Steps(), 4))
    geometry.setAttribute('aFacB', new THREE.BufferAttribute(yield* facB.toFloat32Steps(), 4))
    geometry.setAttribute('aFacC', new THREE.BufferAttribute(yield* facC.toFloat32Steps(), 4))
  }
  yield
  geometry.computeBoundingSphere()

  return { geometry, count, estimatedCount, ranges, roofed, opened, relief: kit && !kit.empty ? kit : undefined,
    origin: origin ? new THREE.Vector2(origin.nx,origin.ny) : undefined }
}

/**
 * Area-weighted centroid of a simple polygon (falls back to the mean).
 *
 * SHIFTED TO A LOCAL ORIGIN FIRST, and that is not a micro-optimisation — it is
 * the whole reason this function returns a usable answer. Rings arrive in the
 * NORMALIZED frame, where a 5 m building is ~1.5e-7 across sitting at an
 * absolute coordinate around 0.38. The shoelace terms are then differences of
 * numbers that agree to thirteen significant digits: `a.x * b.y - b.x * a.y`
 * keeps only the last two or three bits of signal, and dividing two such sums
 * by each other throws the result anywhere. Measured on a 4.65 m shrine in
 * Kyoto, the absolute-coordinate centroid came out 1151 m from the building.
 *
 * That was invisible for a long time because only an INFERRED pitched roof
 * consults it — the pyramidal apex and the gabled ridge are placed relative to
 * this point, so they shot off across the map as kilometre-long shards, while
 * every flat-roofed block (i.e. almost all of a European city) was unaffected.
 * It took a site where `building=shrine` infers a pyramidal roof to show it.
 *
 * Same class of bug as the triangulation above, and the same fix: do the
 * arithmetic where the numbers have room, then put the answer back.
 */
function ringCentroid(ring: ReadonlyArray<THREE.Vector2>): { x: number; y: number } {
  const ox = ring[0].x
  const oy = ring[0].y
  let area = 0
  let cx = 0
  let cy = 0
  let scale = 0
  for (let i = 0; i < ring.length; i++) {
    const ax = ring[i].x - ox
    const ay = ring[i].y - oy
    const j = (i + 1) % ring.length
    const bx = ring[j].x - ox
    const by = ring[j].y - oy
    const cross = ax * by - bx * ay
    area += cross
    cx += (ax + bx) * cross
    cy += (ay + by) * cross
    const r = Math.max(Math.abs(ax), Math.abs(ay))
    if (r > scale) scale = r
  }
  // The degeneracy test has to be RELATIVE to the ring's own size: a fixed
  // epsilon is meaningless against areas that are ~1e-14 in this frame for a
  // perfectly healthy building, and would send every one of them to the mean.
  if (Math.abs(area) < scale * scale * 1e-9) {
    // Degenerate (collinear) ring — the mean is the only sane answer.
    let mx = 0
    let my = 0
    for (const p of ring) { mx += p.x - ox; my += p.y - oy }
    return { x: ox + mx / ring.length, y: oy + my / ring.length }
  }
  return { x: ox + cx / (3 * area), y: oy + cy / (3 * area) }
}

/**
 * Walls of a park pavilion: the Ciutadella's 1888 brick and Montjuïc
 * sandstone, and the stucco of a park kiosk. The generic facade guess is a
 * street palette; in a park it came out as slate-dark boxes beside the Cascada.
 */
const PAVILION_WALL_TONES: ReadonlyArray<readonly [number, number, number]> = [
  [0.78, 0.66, 0.50], [0.74, 0.62, 0.46],   // Montjuïc sandstone
  [0.66, 0.40, 0.30],                       // exposed brick
  [0.86, 0.80, 0.68],                       // stucco
]

/** Roofs of a block interior: planted terraces, clay-tiled terrats, gravel, membrane. */
const INTERIOR_ROOF_TONES: ReadonlyArray<readonly [number, number, number]> = [
  [0.36, 0.47, 0.25], [0.40, 0.52, 0.28], [0.33, 0.43, 0.24],   // planted — the "jardí interior"
  [0.66, 0.46, 0.35], [0.62, 0.43, 0.33],                       // rajola de terrat
  [0.60, 0.58, 0.54],                                           // gravel
  [0.82, 0.81, 0.78],                                           // membrane
]

/** A roof garden keeps a green the city palette would grey out. */
const PLANTED_ROOF: [number, number, number] = [0.36, 0.50, 0.24]
const isPlanted = (c: readonly [number, number, number]): boolean => c[1] > c[0] * 1.15 && c[1] > c[2] * 1.3

function pickTone(
  tones: ReadonlyArray<readonly [number, number, number]>, seed: string, channel: number,
): [number, number, number] | null {
  if (tones.length === 0) return null
  const t = tones[hashId(`${seed}#${channel}`) % tones.length]
  return [t[0], t[1], t[2]]
}

/** What a flat roof is laid with, from its own colour: 1 tiles, 2 gravel, 3 membrane. */
function flatRoofKind(tint: [number, number, number] | null, curtain: boolean, seed: string): number {
  // As light, which is what a settled tone is.
  if (tint && tint[0] > tint[2] * 1.6) return 1
  return curtain ? 3 : variate(seed, 31) < 0.55 ? 2 : 3
}

/** A stair head and a flue, square to the building, standing on its deck. */
function pushRoofBoxes(
  positions: NumberSink, normals: NumberSink, colors: NumberSink,
  ringM: ReadonlyArray<THREE.Vector2>, mToN: number, deckZ: number, seed: string,
  plant: boolean, wall: [number, number, number], top: [number, number, number], small: boolean,
): void {
  const o = ringM[0]
  const spot = inscribed(ringM.map((p) => [p.x - o.x, p.y - o.y] as const))
  if (spot.r < 4) return
  const ax = longestAxis(ringM)
  const box = (along: number, across: number, w: number, d: number, h: number, tone: [number, number, number]) => {
    const cx = o.x + spot.x + ax.x * along - ax.y * across, cy = o.y + spot.y + ax.y * along + ax.x * across
    const c = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]) =>
      new THREE.Vector2((cx + ax.x * u * w / 2 - ax.y * v * d / 2) * mToN, (cy + ax.y * u * w / 2 + ax.x * v * d / 2) * mToN))
    const z0 = deckZ, z1 = deckZ + h * mToN
    for (let i = 0; i < 4; i++) {
      const p = c[i], q = c[(i + 1) % 4], l = Math.hypot(q.x - p.x, q.y - p.y)
      const nx = (q.y - p.y) / l, ny = -(q.x - p.x) / l
      const foot = tone.map((v) => v * 0.80) as [number, number, number]
      pushTriangle(positions, normals, colors, p, q, q, z0, z0, z1, nx, ny, 0, [foot, foot, tone])
      pushTriangle(positions, normals, colors, p, q, p, z0, z1, z1, nx, ny, 0, [foot, tone, tone])
    }
    const lid = top.map((v) => Math.min(1, v * 1.04)) as [number, number, number]
    pushTriangle(positions, normals, colors, c[0], c[1], c[2], z1, z1, z1, 0, 0, 1, [lid, lid, lid])
    pushTriangle(positions, normals, colors, c[0], c[2], c[3], z1, z1, z1, 0, 0, 1, [lid, lid, lid])
  }
  const side = variate(seed, 32) < 0.5 ? -1 : 1, slack = Math.max(0, spot.r - 3.4)
  const metal: [number, number, number] = [0.52, 0.54, 0.55]
  if (plant) {
    box(side * slack * 0.5, 0, 4.6, 3.2, 2.7, wall)
    if (small && spot.r > 6) box(-side * (slack * 0.5 + 1.5), 0, 2.6, 1.8, 1.4, metal)
    return
  }
  box(side * slack * 0.6, slack * (variate(seed, 33) - 0.5), 3.4, 2.5, 2.5, wall)
  if (small) box(-side * spot.r * 0.55, spot.r * 0.25, 0.95, 0.5, 1.9, wall)
}

/**
 * The heights of the ground floor and of the storeys over it. A low house whose
 * rest over a shop is no storey is two equal floors, or one if it is lower still:
 * the leftover came out as a row of slits under the cornice.
 */
export function fitStoreys(wallM: number, groundM: number, storeyM: number): { groundFloorM: number; fittedStorey: number } {
  const upper = wallM - groundM
  if (upper >= 2.2) return { groundFloorM: groundM, fittedStorey: upper / Math.max(1, Math.round(upper / storeyM)) }
  if (wallM >= 4.8) return { groundFloorM: wallM * 0.52, fittedStorey: wallM * 0.48 }
  return { groundFloorM: Math.max(2.4, wallM), fittedStorey: storeyM }
}

/** The same render is never quite the same twice along a street. */
function jitterTone(t: [number, number, number], seed: string): [number, number, number] {
  const k = 0.93 + variate(seed, 14) * 0.14
  return [Math.min(1, t[0] * k), Math.min(1, t[1] * k), Math.min(1, t[2] * k)]
}

/**
 * Which wall edges are PARTY WALLS — shared with a neighbour.
 *
 * A party wall has no windows: in a street of attached buildings the side of
 * a taller one rising over a lower neighbour is the blank "mitgera" every
 * Eixample skyline is full of, and windows punched into it are the tell of a
 * generated city. An edge counts as shared when another building has an edge
 * lying along it (parallel, within 0.6 m, overlapping) and looking the other way.
 * One that looks the same way is no neighbour but the same building mapped twice, as
 * its outline and as a part of it: counted, it blinded every street front of an old
 * town, where most houses are mapped so.
 */
export function partyWallIndex(
  footprints: ReadonlyArray<BuildingLike>, mToN: number,
): { isParty(building: number, a: THREE.Vector2, b: THREE.Vector2): boolean; /** How high the neighbour stands against it, metres: 0 without one, no end where the building was cut open. */ topM(building: number, a: THREE.Vector2, b: THREE.Vector2): number } {
  const CELL = 12
  type E = { owner: number; ax: number; ay: number; bx: number; by: number }
  // Two cells on one number only mean a few more edges to look at.
  const cell = (x: number, y: number): number => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) | 0
  const grid = new Map<number, E[]>()
  const toM = (p: { lat: number; lon: number }) => {
    const n = latLonToNormalized(p.lat, p.lon)
    return { x: n.nx / mToN, y: n.ny / mToN }
  }
  footprints.forEach((f, owner) => {
    const r = f.ring.map(toM)
    // Counter-clockwise, as the walls are asked for.
    if (r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + (p.x - r[0].x) * (q.y - r[0].y) - (q.x - r[0].x) * (p.y - r[0].y) }, 0) < 0) r.reverse()
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length]
      const e = { owner, ax: a.x, ay: a.y, bx: b.x, by: b.y }
      const mx = Math.floor((a.x + b.x) / 2 / CELL), my = Math.floor((a.y + b.y) / 2 / CELL)
      const k = cell(mx, my)
      const list = grid.get(k)
      if (list) list.push(e); else grid.set(k, [e])
    }
  })
  const cuts = footprints.map((f) => (f.host?.openings ?? f.plots)?.map((r) => r.map(toM)))
  const topM = (building: number, a: THREE.Vector2, b: THREE.Vector2, first: boolean): number => {
    let top = 0
      const ax = a.x / mToN, ay = a.y / mToN, bx = b.x / mToN, by = b.y / mToN
      const len = Math.hypot(bx - ax, by - ay)
      if (len < 0.5) return 0
      // A wall where the building was cut open has neither windows nor shops.
      if (cuts[building] && onCut({ x: ax, y: ay }, { x: bx, y: by }, cuts[building])) return Infinity
      const ux = (bx - ax) / len, uy = (by - ay) / len
      const mx = (ax + bx) / 2, my = (ay + by) / 2
      const cx = Math.floor(mx / CELL), cy = Math.floor(my / CELL)
      const reach = Math.ceil(len / 2 / CELL) + 1
      for (let gx = cx - reach; gx <= cx + reach; gx++) for (let gy = cy - reach; gy <= cy + reach; gy++) {
        for (const e of grid.get(cell(gx, gy)) ?? []) {
          if (e.owner === building || (footprints[building].host && footprints[e.owner].id === footprints[building].id)) continue
          // A roof on posts hides no wall.
          if (footprints[e.owner].style?.openCanopy) continue
          // Distance between the lines: what nearly every other wall fails at once.
          if (Math.abs((e.ax - ax) * -uy + (e.ay - ay) * ux) > 0.6) continue
          const el = Math.hypot(e.bx - e.ax, e.by - e.ay)
          if (el < 0.5) continue
          const vx = (e.bx - e.ax) / el, vy = (e.by - e.ay) / el
          if (Math.abs(ux * vy - uy * vx) > 0.08 || ux * vx + uy * vy > 0) continue // not parallel, or the same wall
          const t0 = (e.ax - ax) * ux + (e.ay - ay) * uy
          const t1 = (e.bx - ax) * ux + (e.by - ay) * uy
          const overlap = Math.min(len, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1))
          if (overlap > len * 0.6) { top = Math.max(top, footprints[e.owner].height.heightM, 0.01); if (first) return top }
        }
      }
      return top
  }
  return { isParty: (building, a, b) => topM(building, a, b, true) > 0, topM: (building, a, b) => topM(building, a, b, false) }
}

/**
 * Fixed directional shading for walls, matching the terrain's default
 * north-west light so buildings and ground agree about where the sun is.
 */
function wallShade(nx: number, ny: number): number {
  const lx = -0.707
  const ly = 0.707
  const ndotl = Math.max(0, nx * lx + ny * ly)
  return 0.42 + 0.48 * ndotl
}

/** Taller buildings get a slightly lighter roof — cheap depth cue from above. */
function roofShade(heightM: number): number {
  return 0.62 + 0.22 * Math.min(1, heightM / 60)
}

/** '#rrggbb' → linear-ish 0-1 triple, or null when unparseable. */
function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/**
 * Combine a shade with an optional tagged colour. Without a colour the shade
 * IS the greyscale value; with one it modulates the colour, so a tagged
 * terracotta roof still shows relief instead of turning into a flat sticker.
 */
function tinted(shade: number, rgb: [number, number, number] | null): ShadedVertices {
  const c: [number, number, number] = rgb
    ? [clamp1(rgb[0] * shade), clamp1(rgb[1] * shade), clamp1(rgb[2] * shade)]
    : [clamp1(shade), clamp1(shade), clamp1(shade)]
  return [c, c, c]
}

/**
 * Colour channels are 0–1. Shades above 1 are deliberate (a lit spandrel is
 * brighter than the base tone), so the clamp lives here rather than forcing
 * every caller to stay under one — a tagged near-white wall must not wrap.
 */
function clamp1(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function tintedTriple(
  shades: [number, number, number], rgb: [number, number, number] | null,
): ShadedVertices {
  return shades.map((s) => (
    rgb
      ? [clamp1(rgb[0] * s), clamp1(rgb[1] * s), clamp1(rgb[2] * s)]
      : [clamp1(s), clamp1(s), clamp1(s)]
  ) as [number, number, number]) as ShadedVertices
}

/**
 * The vertices where an open roof stands on a post: its corners. A mapped edge has
 * vertices along it too, and a post at each of those stood in the middle of the stairs
 * under the roof (King's Cross). A round roof has no corner: six posts, evenly spread.
 */
export function canopyPosts(ring: ReadonlyArray<{ x: number; y: number }>): Set<number> {
  const n = ring.length, at = new Set<number>()
  for (let i = 0; i < n; i++) {
    const p = ring[i], a = ring[(i + n - 1) % n], b = ring[(i + 1) % n]
    const ux = p.x - a.x, uy = p.y - a.y, vx = b.x - p.x, vy = b.y - p.y
    if (Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) > 0.43) at.add(i)
  }
  if (at.size < 3) for (let k = 0; k < Math.min(6, n); k++) at.add(Math.floor((k * n) / Math.min(6, n)))
  return at
}

/** Per-vertex RGB for a triangle, when the three corners differ in colour. */
type ShadedVertices = [
  [number, number, number], [number, number, number], [number, number, number],
]

/**
 * Fraction of a storey taken by the glazing band. The rest is spandrel — the
 * solid strip between one floor's windows and the next.
 */
const WINDOW_BAND = 0.58

/** Storeys modelled band-by-band before it stops being worth the triangles. */
const MAX_BANDED_STOREYS = 30

/** Height of the parapet lip on a flat roof, as a share of one storey. */
const PARAPET_SHARE = 0.22

/**
 * A facade modelled storey by storey.
 *
 * The bands are pure vertex colour on flat quads — no textures, no extra
 * attributes, and it merges into the same single geometry as everything else.
 * That is the whole trick: what makes a building read as a building at this
 * scale is the horizontal rhythm of floors and a darker ground floor, not
 * geometric window reveals nobody can resolve from across a street.
 */
function pushDetailedWall(
  positions: NumberSink, normals: NumberSink, colors: NumberSink,
  p0: THREE.Vector2, p1: THREE.Vector2,
  nx: number, ny: number,
  baseZ: number, topZ: number,
  storeys: number,
  faceShade: number,
  tint: [number, number, number] | null,
  /** 1 = full glazing rhythm, 0 = a plain wall. Discreet context runs low. */
  contrast = 1,
  use?: FeatureStyle['use'], widthM = 0, material?: string,
): void {
  const bands = Math.max(1, Math.min(MAX_BANDED_STOREYS, storeys))
  const span = topZ - baseZ
  if (span <= 0) return

  // The skirt below ground is not a storey — band only what is above grade.
  const storeyH = span / bands

  const quad = (z0: number, z1: number, shade: number): void => {
    pushTriangle(positions, normals, colors, p0, p1, p1, z0, z0, z1, nx, ny, 0,
      tintedTriple([shade, shade, shade], tint))
    pushTriangle(positions, normals, colors, p0, p1, p0, z0, z1, z1, nx, ny, 0,
      tintedTriple([shade, shade, shade], tint))
  }

  for (let i = 0; i < bands; i++) {
    const z0 = baseZ + i * storeyH
    const z1 = z0 + storeyH
    const glassTop = z0 + storeyH * WINDOW_BAND

    // Ground floor: taller glazing and a darker frame — shopfronts and lobbies
    // are what make a street read as inhabited rather than as a wall.
    //
    // The gap between the two bands is what carries at distance. Too narrow and
    // the floors dissolve into a flat wall a hundred metres out; the values
    // below keep the rhythm legible from across a block while staying inside
    // the muted range that keeps context behind the model.
    const ground = i === 0
    // Blended towards a flat wall rather than switched off, so the discreet
    // treatment keeps a hint of the rhythm instead of becoming a slab.
    const mix = (v: number): number => 1 + (v - 1) * contrast
    const glazing = faceShade * mix(ground ? 0.30 : 0.44)
    const spandrel = faceShade * mix(ground ? 0.98 : 1.16)

    const punched = material !== 'glass' && material !== 'mirror'
      && (use === 'house' || use === 'apartments' || use === 'civic' || use === 'industrial' || use === 'shed')
    if (!punched) {
      quad(z0, glassTop, glazing)
      quad(glassTop, z1, spandrel)
    } else {
      // Distinct solid masonry bays; warehouses have sparse high windows.
      // This is typological detail, not a claim of surveyed window positions.
      const industrial = use === 'industrial' || use === 'shed'
      const bays = Math.max(1,Math.min(24,Math.round(widthM/(industrial?8:3.6))))
      const sill = z0+storeyH*(industrial ? .65 : .23), head=z0+storeyH*.82
      quad(z0,sill,spandrel);quad(head,z1,spandrel)
      const strip=(a:number,b:number,shade:number)=>{
        const q0=p0.clone().lerp(p1,a),q1=p0.clone().lerp(p1,b)
        const c=tintedTriple([shade,shade,shade],tint)
        pushTriangle(positions,normals,colors,q0,q1,q1,sill,sill,head,nx,ny,0,c)
        pushTriangle(positions,normals,colors,q0,q1,q0,sill,head,head,nx,ny,0,c)
      }
      for(let j=0;j<bays;j++){
        strip(j/bays,(j+.22)/bays,spandrel)
        strip((j+.22)/bays,(j+.78)/bays,glazing)
        strip((j+.78)/bays,(j+1)/bays,spandrel)
      }
    }
  }
}

// ── Arch ──────────────────────────────────────────────────────────────────────

/** Half-width of the opening, as a share of the monument's own half-width. */
const ARCH_OPENING_HALF = 0.34

/** Height of the springing line — where the curve starts — as a share of total. */
const ARCH_SPRING_FRACTION = 0.42

/** Segments in the semicircular soffit. Twelve reads as a curve at any distance. */
const ARCH_SEGMENTS = 12

/**
 * The smallest rectangle that contains the footprint, and its axes.
 *
 * The minimum-area rectangle has a side collinear with an edge of the convex
 * hull, so trying every edge direction of the ring finds it — the ring's edges
 * are a superset of the hull's, and the extra directions can only lose. O(n²)
 * once, for the handful of features that are monuments.
 *
 * Needed because a traced monument is not axis-aligned and not a rectangle: the
 * Arc de Triomf is 38 vertices on Barcelona's diagonal grid, and both "the
 * longest edge" and "the longest diagonal" point somewhere between its two
 * axes. Getting this wrong turns the arch 20° and puts its opening through a
 * corner.
 */
export function orientedFootprint(ring: ReadonlyArray<THREE.Vector2>): {
  centre: THREE.Vector2
  /** Unit vector along the long side. */
  u: THREE.Vector2
  /** Unit vector across it. */
  v: THREE.Vector2
  halfU: number
  halfV: number
} {
  const fallback = {
    centre: new THREE.Vector2(), u: new THREE.Vector2(1, 0), v: new THREE.Vector2(0, 1),
    halfU: 0, halfV: 0,
  }
  if (ring.length < 3) return fallback

  const ox = ring[0].x
  const oy = ring[0].y
  let best: { area: number; ux: number; uy: number; lo: [number, number]; hi: [number, number] } | null = null

  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length
    const ex = ring[j].x - ring[i].x
    const ey = ring[j].y - ring[i].y
    const len = Math.hypot(ex, ey)
    if (len === 0) continue
    const ux = ex / len
    const uy = ey / len
    let minA = Infinity; let maxA = -Infinity
    let minB = Infinity; let maxB = -Infinity
    for (const p of ring) {
      const px = p.x - ox
      const py = p.y - oy
      const a = px * ux + py * uy
      const bb = -px * uy + py * ux
      if (a < minA) minA = a
      if (a > maxA) maxA = a
      if (bb < minB) minB = bb
      if (bb > maxB) maxB = bb
    }
    const area = (maxA - minA) * (maxB - minB)
    if (!best || area < best.area) {
      best = { area, ux, uy, lo: [minA, minB], hi: [maxA, maxB] }
    }
  }
  if (!best) return fallback

  const midA = (best.lo[0] + best.hi[0]) / 2
  const midB = (best.lo[1] + best.hi[1]) / 2
  const centre = new THREE.Vector2(
    ox + midA * best.ux - midB * best.uy,
    oy + midA * best.uy + midB * best.ux,
  )
  let u = new THREE.Vector2(best.ux, best.uy)
  let v = new THREE.Vector2(-best.uy, best.ux)
  let halfU = (best.hi[0] - best.lo[0]) / 2
  let halfV = (best.hi[1] - best.lo[1]) / 2
  // `u` is the LONG side by contract — a caller reasoning about "along the
  // facade" and "through the opening" needs that fixed, not left to which edge
  // the ring happened to start on.
  if (halfV > halfU) {
    const swapAxis = u; u = v; v = new THREE.Vector2(-swapAxis.x, -swapAxis.y)
    const swapHalf = halfU; halfU = halfV; halfV = swapHalf
  }
  return { centre, u, v, halfU, halfV }
}

/**
 * A triumphal arch: two piers, an attic, and a hole you can see the sky through.
 *
 * Built from the oriented box of the footprint rather than from the traced
 * outline. That loses the mouldings and the reliefs — at map scale nobody is
 * looking for those — and gains the one thing the outline cannot give at all,
 * which is the opening. A solid extrusion of the same footprint is a brick cube
 * 29 m tall, and on a site that has the Arc de Triomf in it, that cube is the
 * first thing anybody looks at.
 *
 * The passage runs through the SHORT axis, which is what an arch is: wide face
 * to the street it terminates, shallow depth front to back.
 */
function pushArch(
  positions: NumberSink, normals: NumberSink, colors: NumberSink,
  ring: ReadonlyArray<THREE.Vector2>,
  metresToNormalized: number,
  groundZ: number,
  heightM: number,
  lit: boolean,
  tint: [number, number, number] | null,
): void {
  const box = orientedFootprint(ring)
  if (box.halfU <= 0 || box.halfV <= 0) return

  const topZ = groundZ + heightM * metresToNormalized
  const baseZ = groundZ - SKIRT_M * metresToNormalized
  const openHalf = box.halfU * ARCH_OPENING_HALF
  const springZ = groundZ + heightM * ARCH_SPRING_FRACTION * metresToNormalized
  // A semicircular head: the rise equals the half-span, which is what makes it
  // read as an arch rather than as a rounded-off rectangle.
  const crownZ = springZ + openHalf
  // A monument whose opening would break through its own attic is not an arch;
  // fall back on filling the whole block rather than producing a broken one.
  if (crownZ >= topZ) return

  /** Plan point at (along the facade, through the passage) in metres of the box. */
  const at = (a: number, t: number): THREE.Vector2 => new THREE.Vector2(
    box.centre.x + box.u.x * a + box.v.x * t,
    box.centre.y + box.u.y * a + box.v.y * t,
  )

  const shade = (k: number): ShadedVertices => {
    const s = lit ? k : k * 0.92
    return tinted(s, tint)
  }

  /** One flat quad, wound so its normal points the way it is given. */
  const quad = (
    p0: THREE.Vector2, p1: THREE.Vector2, p2: THREE.Vector2, p3: THREE.Vector2,
    z0: number, z1: number, z2: number, z3: number,
    nx: number, ny: number, nz: number, k: number,
  ): void => {
    pushTriangle(positions, normals, colors, p0, p1, p2, z0, z1, z2, nx, ny, nz, shade(k))
    pushTriangle(positions, normals, colors, p0, p2, p3, z0, z2, z3, nx, ny, nz, shade(k))
  }

  /** The four sides and the top of a block spanning `a0..a1` of the facade. */
  const block = (a0: number, a1: number, z0: number, z1: number): void => {
    const corners: Array<[number, number]> = [
      [a0, -box.halfV], [a1, -box.halfV], [a1, box.halfV], [a0, box.halfV],
    ]
    for (let i = 0; i < 4; i++) {
      const [ca, ct] = corners[i]
      const [na, nt] = corners[(i + 1) % 4]
      const p0 = at(ca, ct)
      const p1 = at(na, nt)
      const ex = p1.x - p0.x
      const ey = p1.y - p0.y
      const len = Math.hypot(ex, ey)
      if (len === 0) continue
      // Outward normal of this counter-clockwise loop.
      const nx = ey / len
      const ny = -ex / len
      quad(p0, p1, p1, p0, z0, z0, z1, z1, nx, ny, 0, wallShade(nx, ny))
    }
    const [c0, c1, c2, c3] = corners.map(([a, t]) => at(a, t))
    quad(c0, c1, c2, c3, z1, z1, z1, z1, 0, 0, 1, 0.95)
  }

  // Piers, carrying the spandrels up to the crown of the opening.
  block(-box.halfU, -openHalf, baseZ, crownZ)
  block(openHalf, box.halfU, baseZ, crownZ)
  // The attic above, spanning the whole width — this is the block the opening
  // is cut out from below.
  block(-box.halfU, box.halfU, crownZ, topZ)

  // The head of the opening: a soffit under the curve, and the spandrel wall
  // between that curve and the flat underside of the attic, on both faces.
  for (let i = 0; i < ARCH_SEGMENTS; i++) {
    const t0 = (i / ARCH_SEGMENTS) * Math.PI
    const t1 = ((i + 1) / ARCH_SEGMENTS) * Math.PI
    const a0 = -Math.cos(t0) * openHalf
    const a1 = -Math.cos(t1) * openHalf
    const z0 = springZ + Math.sin(t0) * openHalf
    const z1 = springZ + Math.sin(t1) * openHalf

    // Soffit: the curved underside, seen from inside the passage.
    quad(
      at(a0, -box.halfV), at(a1, -box.halfV), at(a1, box.halfV), at(a0, box.halfV),
      z0, z1, z1, z0, 0, 0, -1, 0.62,
    )
    // Spandrel on each face, filling up to the crown.
    for (const side of [-1, 1] as const) {
      const t = side * box.halfV
      const ex = box.v.x * side
      const ey = box.v.y * side
      quad(
        at(a0, t), at(a1, t), at(a1, t), at(a0, t),
        z0, z1, crownZ, crownZ,
        ex, ey, 0, wallShade(ex, ey),
      )
    }
  }

  // The reveals: the flat side walls of the passage below the springing.
  for (const side of [-1, 1] as const) {
    const a = side * openHalf
    const p0 = at(a, -box.halfV)
    const p1 = at(a, box.halfV)
    // Facing INTO the opening, which is back towards the centre.
    const nx = -box.u.x * side
    const ny = -box.u.y * side
    quad(p0, p1, p1, p0, baseZ, baseZ, springZ, springZ, nx, ny, 0, 0.7)
  }
}

/**
 * Unit vector along the footprint's LONG SIDE — the natural ridge line.
 *
 * Not the longest distance between two vertices: on a rectangle that is the
 * DIAGONAL, and every ridge in the city ran corner to corner across its roof.
 * The long side of the minimum-area enclosing rectangle is what a builder
 * means by "along the building"; it is found by trying each edge direction
 * (rotating calipers without the hull — footprints are a few dozen vertices).
 */
export function longestAxis(ring: ReadonlyArray<THREE.Vector2>): { x: number; y: number } {
  let best = { x: 1, y: 0 }
  let bestArea = Infinity
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]; const q = ring[(i + 1) % ring.length]
    const len = Math.hypot(q.x - p.x, q.y - p.y)
    if (len === 0) continue
    const ux = (q.x - p.x) / len; const uy = (q.y - p.y) / len
    let uMin = Infinity; let uMax = -Infinity; let vMin = Infinity; let vMax = -Infinity
    for (const r of ring) {
      const u = r.x * ux + r.y * uy; const v = -r.x * uy + r.y * ux
      if (u < uMin) uMin = u; if (u > uMax) uMax = u
      if (v < vMin) vMin = v; if (v > vMax) vMax = v
    }
    const area = (uMax - uMin) * (vMax - vMin)
    // Strictly smaller by a hair, so a rectangle's two equal answers do not
    // flip with float noise between rebuilds.
    if (area < bestArea * (1 - 1e-9)) {
      bestArea = area
      best = uMax - uMin >= vMax - vMin ? { x: ux, y: uy } : { x: -uy, y: ux }
    }
  }
  return best
}

/** Below this share of its ridge-aligned box, a footprint is not a box. */
const HIPPED_BOX_FILL = 0.88

function ringAreaXY(r: ReadonlyArray<{ x: number; y: number }>): number {
  let a = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y
  return a / 2
}

/** Distance from p to the nearest edge of a closed ring. */
function distanceToRingXY(p: { x: number; y: number }, r: ReadonlyArray<{ x: number; y: number }>): number {
  let best = Infinity
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j]; const b = r[i]
    const dx = b.x - a.x; const dy = b.y - a.y
    const l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y))
  }
  return best
}

/**
 * The footprint's box in the ridge frame: half-lengths along and across the
 * ridge axis, and the box's centre (which is not the centroid on an L).
 */
export function roofFrame(
  ring: ReadonlyArray<THREE.Vector2>, centre: { x: number; y: number }, axis: { x: number; y: number },
): { cx: number; cy: number; halfAlong: number; halfAcross: number } {
  let uMin = Infinity; let uMax = -Infinity; let vMin = Infinity; let vMax = -Infinity
  for (const p of ring) {
    const dx = p.x - centre.x; const dy = p.y - centre.y
    const u = dx * axis.x + dy * axis.y
    const v = -dx * axis.y + dy * axis.x
    uMin = Math.min(uMin, u); uMax = Math.max(uMax, u); vMin = Math.min(vMin, v); vMax = Math.max(vMax, v)
  }
  const uc = (uMin + uMax) / 2; const vc = (vMin + vMax) / 2
  return {
    cx: centre.x + axis.x * uc - axis.y * vc,
    cy: centre.y + axis.y * uc + axis.x * vc,
    halfAlong: (uMax - uMin) / 2, halfAcross: (vMax - vMin) / 2,
  }
}

/** One plane of a hipped roof: the convex region it owns, its height and normal. */
export interface RoofFacet {
  region: THREE.Vector2[]
  z: (p: THREE.Vector2) => number
  n: THREE.Vector3
  shade: number
}

/**
 * The four planes of a hipped roof over the footprint's ridge-aligned box.
 * Sides (long faces) are trapezoids, ends (hips) triangles; slopes are equal,
 * so the ridge is the box's length less its width. Regions are padded past the
 * box so clipping never shaves the footprint's own corners.
 */
export function hippedFacets(
  ring: ReadonlyArray<THREE.Vector2>, centroid: { x: number; y: number },
  axis: { x: number; y: number }, eaveZ: number, topZ: number,
): RoofFacet[] {
  const f = roofFrame(ring, centroid, axis)
  const a = Math.max(f.halfAlong, 1e-12); const b = Math.max(f.halfAcross, 1e-12)
  const m = Math.min(a, b)
  const h = topZ - eaveZ
  const pad = 1 + 1e-6
  const P = (u: number, v: number) => new THREE.Vector2(
    f.cx + (axis.x * u - axis.y * v), f.cy + (axis.y * u + axis.x * v))
  const local = (p: THREE.Vector2) => {
    const dx = p.x - f.cx; const dy = p.y - f.cy
    return { u: dx * axis.x + dy * axis.y, v: -dx * axis.y + dy * axis.x }
  }
  const A = a * pad; const B = b * pad
  const ra = a - m; const rb = b - m
  // Normal of a plane rising inward from an edge whose outward unit (ox, oy)
  // and slope h/m: (ox*h/m, oy*h/m, 1) normalised.
  const normal = (ox: number, oy: number) => new THREE.Vector3(ox * (h / m), oy * (h / m), 1).normalize()
  const world = (u: number, v: number) => ({ x: axis.x * u - axis.y * v, y: axis.y * u + axis.x * v })
  const facets: RoofFacet[] = []
  for (const s of [1, -1]) {
    const o = world(0, s)
    facets.push({
      region: s > 0 ? [P(-A, B), P(-ra, rb), P(ra, rb), P(A, B)] : [P(A, -B), P(ra, -rb), P(-ra, -rb), P(-A, -B)],
      z: (p) => eaveZ + h * Math.max(0, b - s * local(p).v) / m,
      n: normal(o.x, o.y), shade: s > 0 ? 1.0 : 0.84,
    })
    const e = world(s, 0)
    facets.push({
      region: s > 0 ? [P(A, B), P(ra, rb), P(ra, -rb), P(A, -B)] : [P(-A, -B), P(-ra, -rb), P(-ra, rb), P(-A, B)],
      z: (p) => eaveZ + h * Math.max(0, a - s * local(p).u) / m,
      n: normal(e.x, e.y), shade: 0.92,
    })
  }
  return facets
}

/**
 * Sutherland–Hodgman: clip any simple polygon (concave allowed) to a CONVEX
 * clip polygon. Either winding for both.
 */
export function clipConvex(subject: ReadonlyArray<THREE.Vector2>, clip: ReadonlyArray<THREE.Vector2>): THREE.Vector2[] {
  let area = 0
  for (let i = 0, j = clip.length - 1; i < clip.length; j = i++) area += clip[j].x * clip[i].y - clip[i].x * clip[j].y
  const ccw = area > 0
  let out: THREE.Vector2[] = subject.slice()
  for (let i = 0; i < clip.length && out.length; i++) {
    const c0 = clip[i]; const c1 = clip[(i + 1) % clip.length]
    const inside = (p: THREE.Vector2) => {
      const cr = (c1.x - c0.x) * (p.y - c0.y) - (c1.y - c0.y) * (p.x - c0.x)
      return ccw ? cr >= 0 : cr <= 0
    }
    const cut = (p: THREE.Vector2, q: THREE.Vector2) => {
      const dx = q.x - p.x; const dy = q.y - p.y
      const ex = c1.x - c0.x; const ey = c1.y - c0.y
      const den = dx * ey - dy * ex
      const t = den === 0 ? 0 : ((c0.x - p.x) * ey - (c0.y - p.y) * ex) / den
      return new THREE.Vector2(p.x + dx * t, p.y + dy * t)
    }
    const input = out
    out = []
    for (let k = 0; k < input.length; k++) {
      const p = input[k]; const q = input[(k + 1) % input.length]
      const pin = inside(p); const qin = inside(q)
      if (pin) out.push(p)
      if (pin !== qin) out.push(cut(p, q))
    }
  }
  return out
}

/** How many bands a dome is built from. Enough to read as curved, few enough
 * that 23 domes in a district do not cost what 23 towers do. */
const DOME_RINGS = 4

/**
 * The axis a ridge runs along.
 *
 * `along` (the default) is the footprint's longest axis, because real ridges
 * follow the building. `across` is the surveyed statement that this one does
 * not, and it is the perpendicular — not a different measurement, the same one
 * turned ninety degrees.
 */
function ridgeAxis(
  ring: ReadonlyArray<THREE.Vector2>, across: boolean,
): { x: number; y: number } {
  const a = longestAxis(ring)
  return across ? { x: -a.y, y: a.x } : a
}

/** Which side of the ridge a point falls on (sign only). */
function signedOffset(
  p: THREE.Vector2, centre: { x: number; y: number }, axis: { x: number; y: number },
): number {
  return (p.x - centre.x) * -axis.y + (p.y - centre.y) * axis.x
}

/** Foot of the perpendicular from p onto the ridge line through `centre`. */
function projectToAxis(
  p: THREE.Vector2, centre: { x: number; y: number }, axis: { x: number; y: number },
): THREE.Vector2 {
  const t = (p.x - centre.x) * axis.x + (p.y - centre.y) * axis.y
  return new THREE.Vector2(centre.x + axis.x * t, centre.y + axis.y * t)
}

function pushTriangle(
  positions: NumberSink, normals: NumberSink, colors: NumberSink,
  a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2,
  az: number, bz: number, cz: number,
  nx: number, ny: number, nz: number,
  /**
   * Either ONE uniform grey, or an explicit RGB per vertex. A bare triple of
   * numbers is deliberately NOT accepted: it is indistinguishable from three
   * per-vertex greys, and that ambiguity silently painted tinted faces in
   * greyscale (caught by the roof-colour test).
   */
  shade: number | ShadedVertices,
): void {
  // "Up" is what the roof builders say for any roof; a pitched plane has a real
  // normal, and without it both slopes of every ridge took the same light.
  if (nz === 1 && (az !== bz || bz !== cz)) {
    const ux = b.x - a.x, uy = b.y - a.y, uz = bz - az, vx = c.x - a.x, vy = c.y - a.y, vz = cz - az
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    const l = Math.hypot(x, y, z) * (z < 0 ? -1 : 1)
    // An upright gable end keeps "up": it has no side of the sky of its own.
    if (l !== 0 && Math.abs(z / l) > 0.05) { nx = x / l; ny = y / l; nz = z / l }
  }
  positions.push(a.x, a.y, az, b.x, b.y, bz, c.x, c.y, cz)
  normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
  if (typeof shade === 'number') {
    for (let i = 0; i < 3; i++) colors.push(shade, shade, shade)
    return
  }
  for (const v of shade) colors.push(v[0], v[1], v[2])
}
