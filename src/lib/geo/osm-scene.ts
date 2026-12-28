// ─── osm-scene ────────────────────────────────────────────────────────────────
// Meshes for the non-building OSM layers: water, greenery, sand, rock, trees,
// bridges, roads and rail. Everything lands in the normalized planar frame under
// geoRoot, so it inherits placement, yaw and scale like the terrain and
// buildings do.
//
// One merged geometry per layer, not per feature: a neighbourhood is hundreds
// of polygons and thousands of trees, and each layer must toggle as a unit
// anyway. Trees are the exception — they use an InstancedMesh, which is what
// makes a few thousand of them free.
//
// Ground handling differs per layer ON PURPOSE:
//   • green/sand/rock — follow the terrain per vertex. A park on a hillside is
//               on the hillside; a flat patch would slice through it.
//   • water   — FLAT, at the lowest ground under its own outline. Water is
//               level by definition, and taking the minimum keeps a river in
//               its bed instead of floating over the banks.
//   • bridge  — flat deck at its own height; that is the whole point of a bridge.
//
// TWO QUALITY LEVELS. 'simple' is the original flat-coloured surface: one
// triangle fan per polygon, unlit, cheap. 'detailed' subdivides the polygon,
// samples the ground and its slope at every new vertex, and hands the result to
// the procedural materials in surface-shaders. The subdivision is not decoration
// — without interior vertices a park on a slope is a flat lid over the hill and
// a river has no idea where its own bank is.

import { endInset } from './road-end-clear'
import * as THREE from 'three'
import { GrowableArray } from './growable-array'
import { isBarcelona } from './barcelona-barris'
import { appendRailDetail, carriagewayTest, trackRuns } from './rail-detail'
import { gantryForm, planDeckMasts, type Gantry } from './deck-masts'
import { mastForm, mastSignal } from './mast-form'
import { createTrackDetail, stonyBed, type SleeperAt } from './track-detail'
import { latLonToNormalized, metresToNormalized, normalizedToLatLon } from './geo-math'
import {
  jitter, foliageColor, variate, altitudeShape, clumpTone, lushAccent, vegetationRegion, isMontane, coverSpeciesMix, speciesFor, regionalShape, regionalGreenTone,
  broadleafVariant,
  type TreeShape, type VegetationRegion, type BroadleafVariant,
} from './feature-variation'
import { canopyGeometry, trunkGeometry, TREE_PROPORTIONS } from './tree-geometry'
import { attachNearTrees, createCrownMaterial, createFarTrunkMaterial, crownAtlas, crownBase, crownRadiusFor, leafMass, shadeCrown, trunkRadiusM, type NearTree } from './tree-crowns'
import { forcesFastFidelity } from './scene-budget'
import {
  groundNoise, mappedGreenColor, naturalGroundColor, natureLines, softShade, type NatureLines,
} from './natural-ground'
import { plantingClearanceSteps } from './planting-clearance'
import { moatLevelM } from './moat-level'
import { WATER_TINT } from './water-kind'
import { leafAtlas, leafCardGeometry, createLeafCardMaterial, contactShadowGeometry, contactShadowMaterial, type CardSpecies } from './leaf-cards'
import { seedUndergrowth, type UndergrowthPlant } from './undergrowth'
import { isShanghai } from './shanghai-region'
import { roofPropAnchors } from './roof-props'
import type { RoofProp, RoofPropBuilding, RoofPropKind } from './roof-props'
import {
  seedRegion, seedFringe, allocateDensity, naturalTotalFor, ringArea, ringPerimeter,
  buildKeepOut, buildPointKeepOut, SEEDED_TREE_PREFIX,
  type SeedRegion, type SeededTree, type SeededTreePoint,
} from './tree-seeding'
import {
  subdivideMesh, distanceToRing, longestEdge, groundCuts, type Vec2, type Face,
} from './surface-tessellation'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { getSceneMapStyle } from './basemap/map-styles'
import {
  compassRose, floorLook, inlayCircle, mainDirection, splitTriangle, islandsInFloor, outsetRing, pavedAreaOrder, routingOverPaving, SAULO_TONE, type FloorLook,
} from './plaza-paving'
import {
  createSurfaceMaterial, createFoliageMaterial, GROUND_CODE, type SurfaceKind, type SurfaceSun,
} from './surface-shaders'
import { metricAttributes, type RoughnessBand } from './surface-attributes'
import {
  verticalNetworkSteps, sampleProfile, junctionElevationM,
  type SolvedProfile, type VerticalWay, type ProfileSampler,
} from './vertical-network'
import { createGroundResolver } from './terrain-truth'
import {
  mitredBorders, roadNetworkSteps, trimPolyline,
  type NetworkWay, type RoadNetwork, type RoadRibbon, type RoadSpan,
} from './road-network'
import { bankGround } from './bank-paving'
import { buildFootprintIndex, clearCentreline, type FootprintIndex, reachTo } from './road-clearance'
import { pavementRings, type PavementSide } from './street-pavement'
import {
  islandSurfaces, streetSurfaceSteps, stripRings, triangulateSurface,
  type P2, type StreetSurfaceInput, type StreetSurfaces, type SurfaceFloor, type SurfacePolygon,
} from './street-surface'
import { groundCaps, groundRuns, groundTest, ON_GROUND_M, type GroundTest, type SurfaceSpan, type SurfaceStrip } from './street-plan'
import { crossingGrid, kerbRuns, type KerbRun, KERB_HEIGHT_M, KERB_STONE_M, type CrossingAxis } from './street-kerbs'
import { attachShore, hasShore } from './shoreline'
import { waterField } from './water-field'
import { riverSurface } from './river-surface'
import { ASPHALT_TONE, SIDEWALK_TONE } from './sidewalks'
import { drivesOnLeft } from './driving-side'
import { reservedLanes } from './lane-tags'
import { paintRoad, type PaintQuad } from './road-paint'
import { paintPlan, type HoldPoint, type PaintPlan, type PlanSpan } from './paint-plan'
import { crossingPlacer, sameCrossing, joinCrossings, segmentDistance } from './crossing-nodes'
import { dropWhere, findGores, laneDropTapers, type FoundGore, type GoreRoad, type LaneDrop } from './gore-areas'
import { appendSheet, sceneDeckMergeSteps, type SceneDecks, type SheetDraw } from './deck-merge-scene'
import type { DeckLevel, DeckSheet } from './deck-merge'
import { runToEnd, type Steps } from './steps'
import { mouthLid } from './tunnel-portal'
import { sceneEarthworksSteps, sceneStreetBridges, sceneStreetBridgeSteps, type SceneEarthworks } from './street-earthworks'
import { appendStreetBridge } from './bridge-body'
import { isChineseBuilt } from './chinese-kinds'
import { appendSceneDecks, appendSceneMotorways, deckEdgeOf, sceneDeckSteps } from './bridge-scene'
import { NO_BRIDGES } from './street-bridges'
import { CUT_FROM_M, CUT_WORTH_M, outsideCutsSteps } from './earthworks'
import { groundForSolver, roadContextOf, sceneRoadContextSteps } from './scene-road-context'
import {
  appendEarthworks, CAST_DEPTH, deckBay, isRampTop, lidMesh, LID_TOP_LIFT_M, platformBase, SLAB_M, structureMesh,
  INTERIOR_ORDER, LID_LIFT_M, StructureSink, timberRail, vaultsBeside, type DeckEdge,
} from './road-structures'
import { isSeaCut } from './coastline'
import { busPlanOptions, busPlansFor } from './bus-stop-mesh'
import { kerbShares, stopPaint } from './bus-paint'
import { terminalAprons } from './bus-island-mesh'
import { settleOnKerb, stopPavement } from './bus-stop-plan'
import { segmentM } from './bus-stops'
import { runSliced, type SliceOptions } from './render-scheduler'
import { deckProfile, PARAPET_T_M } from './deck-profile'
import { appendBridgeRailing } from './bridge-railing'
import { solveAccessProfiles, appendAccessFlight, appendAccessElevator, accessPoint, connectedDeck, railingOutsideElevators } from './bridge-access'
import { ENTRANCE_DEFAULTS } from './metro-entrance'
import { clearOfRoad, flightFor, stairLayerSteps, type StairFrame, type StairRun } from './stair-mesh'
import { createGroundFrame, DEFAULT_GROUND_STEP_M, type GroundFrame } from './ground-frame'
import { ringTester } from './pond-carve'
import { hallTester } from './station-yard'
import { levelRaisedStations, platformRiseM, roomUnderDecks } from './elevated-station-levels'
import { stationTester, type V as V2 } from './station-form'
import { appendRailViaducts, TrackField, trackSides, type ViaductPoint, type ViaductTrack } from './rail-viaduct'
import { openWaterLevelAt, waterLevelAt, WATER_BED_DEPTH_M } from './water-bed'
import { parkingLotSteps } from './parking-lots'
import { courtLines } from './court-lines'
import { conformSteps, drawnGroundM } from './ground-conform'
import { drapeSteps } from './ground-drape'
import { samplePatchM, type PatchSamples } from './ground-samples'
import { buildHydroNetwork, solveWaterLevels, nodeKey, type HydroStructure, type LL } from './hydro-network'
import { levelAlongFn } from './level-along'
import {
  ROAD_CLASS_ROUGHNESS, ROAD_CLASS_KERB_M, COVER_SPACING_M, SURFACE_ROUGHNESS,
  type OsmFeature, type LatLonPoint, type RoadClass, type GreenCover, type CrossingMarkings,
} from './osm-features'

/** How much work a layer is allowed to spend on looking real. */
export type SurfaceQuality = 'simple' | 'detailed'

/** Polygon layers that describe ground cover. */
export type SurfaceLayerKind = 'water' | 'green' | 'sand' | 'rock'

/** Which procedural material each ground layer is drawn with. */
const SURFACE_MATERIAL: Record<SurfaceLayerKind, SurfaceKind> = {
  water: 'water', green: 'grass', sand: 'sand', rock: 'rock',
}

export interface LayerMeshOptions {
  /**
   * Who joins the streets into surfaces. Absent, it is done here. The app sends
   * it to a worker (street-surface-runner), which only a sliced build can wait for.
   */
  joinStreets?: (input: StreetSurfaceInput) => Steps<StreetSurfaces>
  anchorLat: number
  /**
   * Site longitude. Only the canopy reads it, and only to decide what an
   * UNTAGGED wood grows — see `coverSpeciesMix`. Absent means "no region", not
   * "somewhere in Europe": the mix falls back to its global default.
   */
  anchorLon?: number
  /** Ground height in metres at a normalized position; null on the flat map. */
  sampleGroundM?: ((nx: number, ny: number) => number) | null
  /** The elevation before any correction, for the level of the water (ground-frame). */
  sampleSurveyM?: ((nx: number, ny: number) => number) | null
  /**
   * The grid the ground is drawn with. With it, what lies on the ground is cut
   * along its triangles (ground-conform); without it, split until short enough.
   */
  groundGrid?: PatchSamples | null
  /** Elevation the map plane represents, metres. */
  anchorElevationM?: number
  /**
   * Vertical exaggeration the terrain patch is displaying, x k. Everything laid
   * on the ground has to move with it — see ground-frame.
   */
  exaggeration?: number
  /** DEM vertex spacing, metres — what geometry is densified against. */
  groundStepM?: number
  /** The mapped shore in metres from (ox, oy), the water on the left of every piece (shoreline). */
  shoreLine?: { edges: ReadonlyArray<{ a: { x: number; y: number }; b: { x: number; y: number }; sea?: boolean }>; ox: number; oy: number } | null
  /** The level of the mapped water at a point, metres, or null on land (water-bed). */
  waterLevelM?: ((nx: number, ny: number) => number | null) | null
  /** Mean sea level in the elevation's own datum, metres (water-bed seaDatumM). 0 when absent. */
  seaLevelM?: number
  /**
   * The solved vertical field, keyed by feature id.
   *
   * Computed ONCE for the whole scene (see `solveSceneVertical`) rather than
   * per layer, because grade separation is a question about pairs: a road only
   * knows how much room the flyover above it needs if both were solved together.
   * Absent means "everything is on the ground", which is what the flat basemap
   * and every pre-existing caller get.
   */
  vertical?: ReadonlyMap<string, SolvedProfile> | null
  /** Flat colour, or procedural surfaces. Defaults to 'simple'. */
  quality?: SurfaceQuality
  /** Relief light. Shared with the terrain hillshade so the scene has one sun. */
  sun?: SurfaceSun
  /**
   * Authored geometry, present only in showcase mode and only once it has
   * downloaded. Absent means "use the procedural version", which is also what a
   * failed download looks like — so a missing asset degrades one species at a
   * time rather than emptying the canopy.
   */
  assets?: Map<string, THREE.BufferGeometry> | null
  /** The model's own plan (+ a metre or two): where nothing at all may grow. */
  footprintAt?: ((nx: number, ny: number) => boolean) | null
  /**
   * Ground the model already occupies, in normalized coordinates. Only the
   * seeded canopy consults it: a mapped tree inside the model is dropped by
   * context-suppression before it ever reaches a builder, but a park polygon
   * survives suppression on purpose (a tower does not replace the park it sits
   * in) — and growing a wood up through the model out of that polygon would be
   * a new way of doing the exact thing suppression exists to prevent.
   */
  excludeAt?: ((nx: number, ny: number) => boolean) | null
  /**
   * Where the subject of the view is, in normalized coordinates — the model's
   * own placement. What lets a budget spend itself on the ground the reader is
   * looking at rather than spreading itself evenly over a square kilometre.
   *
   * NOT the camera, deliberately. A budget that depended on where the camera
   * was would mean rebuilding the ground on every orbit, and one rebuild per
   * camera move is the single thing this architecture refuses to do. The model
   * does not move, it sits at the centre of the query box, and every view is of
   * it.
   */
  focusN?: { nx: number; ny: number } | null
  /**
   * Plan outlines of the loaded models, normalized. The road builder keeps
   * carriageways out of them as it does out of OSM buildings (road-clearance):
   * the model's own OSM footprint has been suppressed, so without this the
   * asphalt would run straight under it.
   */
  solidFootprints?: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>> | null
}

/** Fallback light, matching DEFAULT_TERRAIN_LOOK — NW at 45°, cartographic. */
const FALLBACK_SUN: SurfaceSun = { azimuthDeg: 315, altitudeDeg: 45 }

/** Surface colours. Deliberately muted — this is context, not the subject. */
/**
 * Water until the scene is told which map it lies on. The real colour is the
 * map style's own (map-water): geo-system sets it, because this mesh covers only
 * the fetched square and the same sea goes on beyond it as paint.
 */
const WATER_COLOR = new THREE.Color(getSceneMapStyle('standard').palette.water)
const BRIDGE_COLOR = new THREE.Color(0x6b6b6e)
const TRUNK_COLOR = new THREE.Color(0x5b4636)

/** Default tone per ground layer when the feature carries none. */
const FALLBACK_TONE: Record<SurfaceLayerKind, [number, number, number]> = {
  water: [0.052, 0.130, 0.160],
  green: [0.130, 0.205, 0.066],
  sand: [0.642, 0.516, 0.296],
  rock: [0.205, 0.196, 0.178],
}

/**
 * Lift each layer off the ground by a hair so coplanar surfaces do not
 * z-fight. Metres, applied before the normalized conversion.
 */
const LIFT_M: Record<SurfaceLayerKind, number> =
  { water: 0.15, green: 0.05, sand: 0.06, rock: 0.07 }

/**
 * Ground layers are coplanar; the order here IS what resolves them. No two alike:
 * three.js then sorts by distance, and a sand pit in a park went under the grass
 * from one side and over it from the other.
 */
const SURFACE_RENDER_ORDER: Record<SurfaceLayerKind, number> =
  { green: 2, sand: 2.1, rock: 2.2, water: 3 }

/** A layer's tone, with greenery as dry as its part of the world. */
function greenOf(f: OsmFeature, layer: SurfaceLayerKind, opts: LayerMeshOptions, tone: readonly [number, number, number]): readonly [number, number, number] {
  if (layer !== 'green' || opts.anchorLon === undefined || opts.quality !== 'detailed') return tone
  return regionalGreenTone(tone, f.style.cover, f.style.roughness ?? 0.4, vegetationRegion(opts.anchorLat, opts.anchorLon, opts.anchorElevationM))
}

/**
 * Target edge length per layer, metres — how fine the subdivision goes in
 * detailed mode. Water is finest because its foam fringe is only metres wide;
 * rock is coarsest because mountain polygons are square kilometres and their
 * detail comes from the shader, not from geometry.
 */
const DETAIL_EDGE_M: Record<SurfaceLayerKind, number> =
  { water: 8, green: 9, sand: 9, rock: 9 }

/**
 * The same, for a piece already cut along the ground (ground-conform): just over
 * the diagonal of the patch's cell, so only the wide cells beyond it are split.
 */
const CONFORMED_EDGE_M = 16

/**
 * Most points one polygon may take to be cut along the ground, about 6 km² of
 * the patch's grid. A forest larger than that keeps the uniform split.
 */
const CONFORM_MAX_POINTS = 120_000

/**
 * Edge target for a paved AREA — a square, an esplanade, a pedestrianised street.
 *
 * Under the terrain mesh's own grain (GRID_SEGMENTS: ~9.5 m), for paving and
 * ground cover alike. Coarser than that, the terrain vertices between two of the
 * floor's stood above it and showed through as long pale shards at eye level —
 * walking the Lujiazui riverside, where the DEM is anything but flat.
 */
const PAVED_AREA_EDGE_M = 8

/**
 * Refinement vertices ONE paved area may spend, over and above its own outline.
 *
 * A budget, not a resolution. `subdivideOnGround` has only a recursion cap, and
 * a cap of N levels on a 365 m plaza is 4^N triangles whatever the polygon
 * actually needs — measured at 59 412 vertices for the five plazas in the
 * benchmark box. Capping POINTS instead means a big square gets as much detail
 * as the budget buys and then stops, which is what every other ground surface
 * in the scene already does.
 */
const PAVED_AREA_SPARE_POINTS = 600

/** Most points it may take to be cut along the ground instead: about 20 ha. */
const PAVED_AREA_LAID_POINTS = 8000

/**
 * How far a road may leave the ground between two cuts, metres, before a cut
 * is spent there. Under the ribbon's own lift above the terrain, so the ground
 * never shows through it.
 */
export const ROAD_GROUND_TOL_M = 0.03

/**
 * Vertex ceiling per layer. Reached only by something like a forest covering
 * the whole query box; the subdivision stops one level short rather than
 * degrading, so the surface stays conformal.
 */
const DETAIL_MAX_POINTS = 40_000

/** Baseline over which the ground slope is measured, metres. */
const SLOPE_STEP_M = 4

export interface LayerMesh<T extends THREE.Object3D = THREE.Object3D> {
  object: T
  count: number
  /**
   * Features that were asked for and produced no geometry at all — a ring the
   * triangulator refused (self-intersecting, collinear, degenerate). Reported
   * rather than swallowed: a layer that silently loses a third of its polygons
   * looks exactly like a layer that was never there, and the only way to tell
   * the two apart is a number.
   */
  dropped?: number
  /**
   * Features drawn at their base triangulation because the vertex budget could
   * not fund the subdivision they wanted. They are on screen and correct in
   * outline, just flatter against the relief.
   */
  degraded?: number
}

// ── Shared helpers ─────────────────────────────────────────────────────────────

function projectRing(ring: ReadonlyArray<LatLonPoint>): THREE.Vector2[] {
  return ring.map((p) => {
    const { nx, ny } = latLonToNormalized(p.lat, p.lon)
    return new THREE.Vector2(nx, ny)
  })
}

/**
 * Triangulate a ring. Runs in METRES: in normalized units a 20 m edge is ~3e-8,
 * which sits close enough to earcut's degeneracy epsilon that most real
 * polygons collapse to nothing (this cost us ~89 % of buildings once — see
 * building-mesh). Indices are topological, so they apply to the normalized ring.
 */
/** Triangulate an outer ring with holes; indices run over [outer, ...holes] flattened. */
function triangulateWithHoles(outer: THREE.Vector2[], holes: THREE.Vector2[][], mToN: number): number[][] | null {
  const o = outer[0]
  const metric = (r: THREE.Vector2[]) => r.map((p) => new THREE.Vector2((p.x - o.x) / mToN, (p.y - o.y) / mToN))
  try {
    const faces = THREE.ShapeUtils.triangulateShape(metric(outer), holes.map(metric))
    return faces.length > 0 ? faces : null
  } catch {
    return null
  }
}

function triangulate(
  ring: THREE.Vector2[], mToN: number, holes: ReadonlyArray<THREE.Vector2[]> = [],
): number[][] | null {
  if (ring.length < 3) return null
  if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse()
  const metric = ring.map((p) => new THREE.Vector2(p.x / mToN, p.y / mToN))
  try {
    const faces = THREE.ShapeUtils.triangulateShape(
      metric, holes.map((h) => h.map((p) => new THREE.Vector2(p.x / mToN, p.y / mToN))),
    )
    return faces.length > 0 ? faces : null
  } catch {
    return null
  }
}

// ── Ground cover (water, green, sand, rock) ────────────────────────────────────

/**
 * Build one merged surface for a ground-cover layer.
 *
 * Dispatches on quality: 'simple' keeps the original flat translucent tint,
 * 'detailed' builds a subdivided, terrain-following, procedurally shaded
 * surface. Both produce ONE mesh for the whole layer.
 */
export function buildSurfaceLayer(
  features: ReadonlyArray<OsmFeature>,
  layer: SurfaceLayerKind,
  opts: LayerMeshOptions,
): LayerMesh<THREE.Mesh> | null {
  return runToEnd(surfaceLayerSteps(features, layer, opts))
}

/**
 * `buildSurfaceLayer`, handing the main thread back between polygons — see
 * `steps`. Same mesh either way; `undefined` means `alive()` cancelled it.
 */
export function buildSurfaceLayerSliced(
  features: ReadonlyArray<OsmFeature>,
  layer: SurfaceLayerKind,
  opts: LayerMeshOptions,
  slice: SliceOptions = {},
): Promise<LayerMesh<THREE.Mesh> | null | undefined> {
  return runSliced(surfaceLayerSteps(features, layer, opts), slice)
}

function surfaceLayerSteps(
  features: ReadonlyArray<OsmFeature>,
  layer: SurfaceLayerKind,
  opts: LayerMeshOptions,
): Steps<LayerMesh<THREE.Mesh> | null> {
  // On a mountain site the mapped greens are painted in the natural-ground
  // palette (T-363) - the simple builder's job. The detailed one draws them in
  // the textured, lit grass material, a dark teal that clashed with the
  // painted relief around it: hard-edged pale patches wherever the two met
  // (T-364). Greens only; roads, water and sand keep their detailed surfaces.
  const montaneGreen = layer === 'green' && groundFrameFor(opts).hasTerrain
    && isMontane(opts.anchorLat, opts.anchorElevationM)
  return opts.quality === 'detailed' && !montaneGreen
    ? buildDetailedSurface(features, layer, opts)
    : buildSimpleSurface(features, layer, opts)
}

/**
 * A park or a beach mapped out over the water it borders stays under it: the
 * drawn ground does (water-bed), and the layer lying on it has to as well, or it
 * comes out of the river in rows of specks.
 */
function underWater(
  features: ReadonlyArray<OsmFeature>, layer: SurfaceLayerKind, frame: GroundFrame,
): (nx: number, ny: number, z: number) => number {
  const level = layer !== 'water' && frame.hasTerrain
    ? waterLevelAt(features, frame, (ring, isSea) => waterLevelM(ring, frame, isSea), riverSurfacesFor(features, frame)) : null
  if (!level) return (_nx, _ny, z) => z
  const open = openWaterLevelAt(level, frame, DEFAULT_GROUND_STEP_M)
  return (nx, ny, z) => {
    const l = open(nx, ny)
    return l === null ? z : Math.min(z, frame.zAtElevationM(l - WATER_BED_DEPTH_M / 2))
  }
}

const montaneTone = new THREE.Color()

/** Linear RGB for a mapped green polygon's vertex on a montane site. */
function montaneGreenAt(
  frame: GroundFrame, nx: number, ny: number, cover: GreenCover, lines: NatureLines,
): [number, number, number] {
  const d = 6 * frame.mToN // metres either side for the slope
  const h = frame.groundM(nx, ny)
  const gx = (frame.groundM(nx + d, ny) - frame.groundM(nx - d, ny)) / 12
  const gy = (frame.groundM(nx, ny + d) - frame.groundM(nx, ny - d)) / 12
  const slopeDeg = (Math.atan(Math.hypot(gx, gy)) * 180) / Math.PI
  const xM = nx / frame.mToN, yM = ny / frame.mToN
  const noise = groundNoise(xM % 100000, yM % 100000, 45) * 0.7 + groundNoise(xM % 100000, yM % 100000, 11) * 0.3
  const c = mappedGreenColor(naturalGroundColor(h, slopeDeg, lines), cover, softShade(gx, gy), noise)
  montaneTone.setRGB(c.r, c.g, c.b, THREE.SRGBColorSpace)
  return [montaneTone.r, montaneTone.g, montaneTone.b]
}

/**
 * Corners counted from the first of them, in place, and where that one is. In
 * float32 the map's own units step by a metre: a shore laid in them stood a metre
 * off, and moved with the camera as the card rounded it again.
 */
function fromFirstCorner(positions: number[]): { x: number; y: number } {
  const at = { x: positions[0] ?? 0, y: positions[1] ?? 0 }
  for (let i = 0; i < positions.length; i += 3) { positions[i] -= at.x; positions[i + 1] -= at.y }
  return at
}

function* buildSimpleSurface(
  features: ReadonlyArray<OsmFeature>,
  layer: SurfaceLayerKind,
  opts: LayerMeshOptions,
): Steps<LayerMesh<THREE.Mesh> | null> {
  const frame = groundFrameFor(opts)
  const mToN = frame.mToN
  const lift = LIFT_M[layer]
  const montane = frame.hasTerrain && isMontane(opts.anchorLat, opts.anchorElevationM)
  const sink = underWater(features, layer, frame)
  const natureLinesHere = montane ? natureLines(opts.anchorLat) : null
  const grid = layer !== 'water' && frame.hasTerrain ? opts.groundGrid ?? null : null
  const groundZ = grid ? (x: number, y: number) => frame.zAtElevationM(drawnGroundM(grid, x, y)) : frame.groundZ

  // Typed, growing sinks — see growable-array. Plain arrays here were most of
  // the greenery layer's cost on a district, and all of it garbage collection.
  const positions = new GrowableArray('f64')
  const colors = new GrowableArray('f32')
  let count = 0
  let dropped = 0
  /** See fromFirstCorner. */
  let at: { x: number; y: number } | null = null

  for (const f of features) {
    if (f.kind !== layer || !f.ring) continue
    yield
    const ring = projectRing(f.ring)
    if(ring.length<3){dropped++;continue}
    at ??= { x: ring[0].x, y: ring[0].y }
    const holes = (f.holes ?? []).filter(r => r.length >= 3).map(projectRing)
    const origin = ring[0]
    const metric = (r: THREE.Vector2[]) => r.map(p => new THREE.Vector2((p.x-origin.x)/mToN, (p.y-origin.y)/mToN))
    const outerM = metric(ring), holesM = holes.map(metric)
    let faces: number[][] | null = null
    try { faces = THREE.ShapeUtils.triangulateShape(outerM, holesM) } catch { /* counted below */ }
    const vertices = [outerM, ...holesM].flat().map(p => new THREE.Vector2(origin.x+p.x*mToN, origin.y+p.y*mToN))
    // A ring the triangulator refuses is a feature the user asked for and will
    // not see. Counted, not swallowed — see LayerMesh.dropped.
    if (!faces?.length) { dropped++; continue }

    // Water: one level for the whole polygon, taken as the MINIMUM ground under
    // it — the surface of a river is not the height of its banks.
    let flatZ = 0
    const course = layer === 'water' ? waterSurfacesFor(features, frame).get(f.id) : undefined
    if (layer === 'water') {
      flatZ = frame.zAtElevationM(waterLevelM(ring, frame, f.isSea === true) + lift)
    }

    // Ground cover is coloured by WHAT IT IS: a forest is much darker than a
    // lawn, shingle is not dune sand, and OSM already tells us. Painting them
    // all one colour per layer throws that away.
    const tone = layer === 'water' ? null : greenOf(f, layer, opts, f.style.tone ?? FALLBACK_TONE[layer])
    // On a mountain site a mapped meadow or wood takes the open-ground colour
    // of where it lies, shifted by what it is, shaded and mottled (T-363).
    const montaneCover = montane && layer === 'green' ? (f.style.cover ?? 'bare') : null
    // T-364: on a mountain the painted relief already carries meadows and
    // pasture (natural-ground). Drawing them again as polygons only adds a
    // flat sheet with a hard edge that dips in and out of the coarse DEM - the
    // lime patches and dark shards. Woods keep their floor, lifted clear.
    if (montaneCover && montaneCover !== 'forest') continue
    // The shore of a beach: how far each vertex is from the sea, in metres.
    const shoreOf = layer === 'sand' ? seaDistanceFor(features, frame) : null

    // A triangle spanning a whole park is a flat lid over the hill under it, so
    // on real terrain each face is split until its edges are shorter than the
    // DEM can resolve. On the flat map this is a no-op and costs nothing.
    // A river or a reservoir is one feature of thousands of faces, each split
    // many times over the relief: a pause point every few faces keeps it from
    // being one long task (T-361b). Only WHEN changes, not what.
    const laid = grid && (yield* conformSteps([outerM, ...holesM].flat(), faces, grid, origin, mToN, CONFORM_MAX_POINTS))
    const laidAt = laid ? laid.points.map((p) => new THREE.Vector2(origin.x + p.x * mToN, origin.y + p.y * mToN)) : vertices
    if (laid) yield
    let sinceYield = 0
    for (const [a, b, c] of laid ? laid.faces : faces) {
      if (++sinceYield >= SURFACE_FACES_PER_STEP) { sinceYield = 0; yield }
      const face: [THREE.Vector2, THREE.Vector2, THREE.Vector2] = [laidAt[a], laidAt[b], laidAt[c]]
      // Still water is one plane: nothing under it to follow, so nothing to split.
      const level = layer === 'water' && !course
      for (const tri of level || laid ? [face] : subdivideOnGround(face, frame)) {
        for (const p of tri) {
          const z = layer === 'water'
            ? (course ? frame.zAtElevationM(course(p.x, p.y) + lift) : flatZ)
            : sink(p.x, p.y, groundZ(p.x, p.y) + (montaneCover ? Math.max(lift, 1.2) : lift) * mToN)
          positions.push(p.x - at.x, p.y - at.y, z)
          if (montaneCover) {
            const c = montaneGreenAt(frame, p.x, p.y, montaneCover, natureLinesHere!)
            colors.push(c[0], c[1], c[2])
          } else if (tone && shoreOf) {
            const t = shoreTone(tone, shoreOf(p.x, p.y), p.x / mToN, p.y / mToN)
            colors.push(t[0], t[1], t[2])
          } else if (tone) colors.push(tone[0], tone[1], tone[2])
        }
      }
    }
    count++
  }

  if (count === 0 || !at) return null
  yield

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(yield* positions.toFloat32Steps(), 3))
  if (colors.length > 0) {
    geometry.setAttribute('color', new THREE.BufferAttribute(yield* colors.toFloat32Steps(), 3))
  }
  yield* vertexNormalSteps(geometry)
  yield
  geometry.computeBoundingSphere()

  // WATER IS OPAQUE, and this is the third and last layer to make that
  // correction for the same reason.
  //
  // Greenery went 0.45 → 0.92 because the raster park printed on the basemap
  // tile read straight through our own. The road layer made the same move (see
  // the OPAQUE note in buildLinearLayer). Water was left translucent on the
  // argument that "a river genuinely shows what is under it" — true of a river
  // over modelled bed, and false of everything this viewer actually draws:
  // there is no bathymetry under the sea here, so the 28 % showing through was
  // never water depth. It was the basemap photograph, and over a harbour that
  // photograph has ROAD CASINGS AND PLACE LABELS PRINTED ON IT. That is the
  // "Rambla de Mar" caption and the carriageway lines floating across the open
  // span in every screenshot of the bridge.
  //
  // Nothing was drawn over the water. The water was drawn over a map.
  const isWaterLayer = layer === 'water'
  const material = applyGroundDepthNudge(new THREE.MeshBasicMaterial({
    color: isWaterLayer ? WATER_COLOR : 0xffffff,
    vertexColors: colors.length > 0,
    // Still in the transparent pass, which is what lets render order stack the
    // ground layers; but fully opaque. At 0.92 the raster tile under every park
    // printed its paths and labels through the grass — the same correction the
    // road layer and the water already made, see the notes above and in
    // buildLinearLayer.
    transparent: !isWaterLayer,
    opacity: 1,
    // An opaque sea must write depth, or the tiles it covers z-fight through it.
    depthWrite: isWaterLayer,
    side: THREE.DoubleSide,
    // Biased toward the camera against the TERRAIN, which is opaque and writes
    // depth. See the note in `createSurfaceMaterial`: render order settles the
    // ground layers among themselves, and only a depth-buffer-unit bias settles
    // them against a surface that participates in the depth test at all.
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  }))
  if (isWaterLayer) material.userData.mapWater = true
  else if (hasShore()) attachShore(material)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(at.x, at.y, 0)
  mesh.name = `osm-${layer}`
  mesh.renderOrder = SURFACE_RENDER_ORDER[layer]
  return { object: mesh, count, dropped }
}

/**
 * Level a water body sits at, in the DEM's own datum.
 *
 * TWO KINDS OF WATER, TWO DATUMS, and conflating them is what left the harbour
 * hanging.
 *
 * Inland water — a river, a lake, a dock — sits at a local level that only the
 * terrain around it knows, so it is levelled at the LOWEST ground under its own
 * outline: the surface of a river is not the height of its banks.
 *
 * The sea is not a local level. It sits at the sea datum by definition, and the
 * DEM is the worst available witness to where that is: over this harbour the
 * raster reads +8.5 m on a flat quay and +4.7 m on open water, because it is a
 * surface model full of moored vessels and terminal roofs. Taking the minimum
 * of THAT put the sea surface below the datum the quays are built on, so every
 * quay's 3 m skirt stopped reaching the water and its underside hung in the
 * air — the floating-quay symptom, which was never a missing wall.
 *
 * `buildPierLayer` has always used the sea datum. This is the other half of
 * that decision, and until now the two halves disagreed.
 */
/**
 * Sloped water for the river NETWORK (hydro-network).
 *
 * A ribbon drawn from a centreline used to be one level, the floor of its own
 * banks: a mountain stream lay flat along its valley, and two rivers that met
 * stepped against each other. Here every watercourse gets a level that falls
 * along its course, matches its tributaries where they join, never sinks below
 * the lake or the sea it ends in, and drops at a mapped weir, waterfall or dam.
 * Junction pads, mouths and white water take the level of their node.
 *
 * Returns, per feature id, the water level in metres at a normalized (x, y).
 * Features not in the map keep the single level of `waterLevelM`. Cached per
 * feature list and frame — both surface paths ask.
 */
const waterSurfaceCache = new WeakMap<ReadonlyArray<OsmFeature>, { frame: GroundFrame; map: Map<string, (nx: number, ny: number) => number> }>()

const riverCache = new WeakMap<object, { probe: number; at: ((nx: number, ny: number) => number) | null }>()

/** The rivers mapped as areas that have a fall of their own (river-surface) and the moats that lie under their banks, by feature id. */
export function riverSurfacesFor(
  features: ReadonlyArray<OsmFeature>, frame: GroundFrame,
): Map<string, (nx: number, ny: number) => number> {
  const map = new Map<string, (nx: number, ny: number) => number>()
  if (!frame.hasTerrain) return map
  for (const f of features) {
    if (f.kind !== 'water' || f.isSea || f.waterCourse || f.waterJoin || (f.style.waterRegime !== 'flowing' && !f.style.moat) || !f.ring || f.ring.length < 3) continue
    const ring = f.ring.map((p) => latLonToNormalized(p.lat, p.lon)), o = ring[0], k = frame.mToN
    if (f.style.moat) {
      const level = moatLevelM(ring.map((p) => ({ x: (p.nx - o.nx) / k, y: (p.ny - o.ny) / k })), (x, y) => frame.surveyM(o.nx + x * k, o.ny + y * k))
      if (level !== null) map.set(f.id, () => level)
      continue
    }
    // The same river on the same elevation is asked for several times a build.
    let probe = 0
    for (let i = 0; i < 16; i++) { const p = ring[Math.floor((i * ring.length) / 16)]; probe = probe * 1.7 + frame.surveyM(p.nx, p.ny) }
    let hit = riverCache.get(f.ring)
    if (!hit || hit.probe !== probe) {
      const at = riverSurface(ring.map((p) => ({ x: (p.nx - o.nx) / k, y: (p.ny - o.ny) / k })), (x, y) => frame.surveyM(o.nx + x * k, o.ny + y * k))
      riverCache.set(f.ring, hit = { probe, at: at && ((nx, ny) => at((nx - o.nx) / k, (ny - o.ny) / k)) })
    }
    if (hit.at) map.set(f.id, hit.at)
  }
  return map
}

export function waterSurfacesFor(
  features: ReadonlyArray<OsmFeature>, frame: GroundFrame,
): Map<string, (nx: number, ny: number) => number> {
  const hit = waterSurfaceCache.get(features)
  if (hit && hit.frame === frame) return hit.map
  const map = new Map<string, (nx: number, ny: number) => number>()
  waterSurfaceCache.set(features, { frame, map })
  for (const [id, at] of riverSurfacesFor(features, frame)) map.set(id, at)

  const courses = features.filter((f) => f.kind === 'water' && f.waterCourse)
  if (courses.length === 0) return map
  const toN = (p: LL) => latLonToNormalized(p.lat, p.lon)
  const groundM = (p: LL): number => { const n = toN(p); return frame.groundM(n.nx, n.ny) }
  const bodies = features.filter((f) => f.kind === 'water' && !f.waterCourse && !f.waterJoin
    && f.ring && f.ring.length >= 3 && (f.isSea || f.style.waterRegime !== 'flowing'))
  const bodyLevel = new Map<string, number>()
  for (const b of bodies) {
    const ring = b.ring!.map((p) => { const n = toN(p); return new THREE.Vector2(n.nx, n.ny) })
    bodyLevel.set(b.id, waterLevelM(ring, frame, b.isSea === true))
  }
  const structures: HydroStructure[] = []
  for (const f of features) if (f.waterJoin?.structure) structures.push(f.waterJoin.structure)

  const net = buildHydroNetwork(
    courses.map((f) => ({ id: f.id, line: f.waterCourse!.line, widthM: f.waterCourse!.widthM })),
    structures,
    bodies.map((b) => ({ id: b.id, ring: b.ring!, isSea: b.isSea === true })),
  )
  const profiles = solveWaterLevels(net, groundM, (id) => bodyLevel.get(id))

  const nodeLevel = new Map<string, number>()
  const keep = (k: string, v: number) => {
    const prev = nodeLevel.get(k)
    nodeLevel.set(k, prev === undefined ? v : Math.min(prev, v))
  }
  for (const prof of profiles.values()) {
    const line = prof.line.map(toN)
    prof.line.forEach((p, i) => keep(nodeKey(p), prof.levelsM[i]))
    map.set(prof.lineId, levelAlongFn(line, prof.levelsM))
  }
  for (const f of features) {
    if (!f.waterJoin) continue
    const lv = nodeLevel.get(f.waterJoin.nodeKey)
    if (lv !== undefined) map.set(f.id, () => lv)
  }
  return map
}

/**
 * THE SHORE OF A BEACH, in its colour. Sand within a few metres of the sea is
 * wet — darker, a shade cooler — where the swash runs up and back; a little
 * higher up the waves leave a line of wrack (seaweed, shells, the day's
 * debris) where the last high water reached. Both read from far away and are
 * most of what makes a strip of sand look like a beach and not a sandpit.
 *
 * Distances in metres from the sea's edge; `mx, my` in metres for the noise
 * that keeps the line from being ruled. Typical Mediterranean beach widths:
 * wet band ~6 m, wrack ~10 m up.
 */
export function shoreTone(
  tone: ReadonlyArray<number>, dM: number, mx: number, my: number,
): [number, number, number] {
  if (!(dM < 30)) return [tone[0], tone[1], tone[2]]
  const wobble = Math.sin(mx * 0.21 + my * 0.13) * 1.4 + Math.sin(mx * 0.047 - my * 0.071) * 2.2
  const d = Math.max(0, dM + wobble)
  // Wet: full at the water, gone by ~7 m.
  const wet = 1 - Math.min(1, Math.max(0, (d - 1.5) / 5.5))
  // Wrack: a thin, broken, darker line ~10 m up.
  const band = Math.exp(-(((d - 10.5) / 1.1) ** 2))
  const broken = 0.5 + 0.5 * Math.sin(mx * 0.9 + Math.sin(my * 0.37) * 3)
  const wrack = band * (0.35 + 0.65 * broken) * 0.22
  const k = 1 - 0.38 * wet - wrack
  return [tone[0] * k * (1 - 0.06 * wet), tone[1] * k * (1 - 0.02 * wet), tone[2] * k * (1 + 0.05 * wet)]
}

/**
 * Distance to the nearest SEA edge (OSM's sea rings), in metres, at a
 * normalized point; null when the scene has no sea. Cached per feature list:
 * both surface paths ask, per vertex.
 */
const seaDistanceCache = new WeakMap<ReadonlyArray<OsmFeature>, ((nx: number, ny: number) => number) | null>()

export function seaDistanceFor(
  features: ReadonlyArray<OsmFeature>, frame: GroundFrame,
): ((nx: number, ny: number) => number) | null {
  if (seaDistanceCache.has(features)) return seaDistanceCache.get(features)!
  const edges: number[] = []
  for (const f of features) {
    if (f.kind !== 'water' || !f.isSea || !f.ring) continue
    for (const ring of [f.ring, ...(f.holes ?? [])]) {
      const r = ring.map((p) => latLonToNormalized(p.lat, p.lon))
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length]
        // Where the sea was cut at the fetched box there is water beyond.
        if (isSeaCut((b.nx - a.nx) / frame.mToN, (b.ny - a.ny) / frame.mToN)) continue
        edges.push(a.nx, a.ny, b.nx, b.ny)
      }
    }
  }
  if (edges.length === 0) { seaDistanceCache.set(features, null); return null }
  const mToN = frame.mToN
  const cut = 30 * mToN
  const fn = (x: number, y: number): number => {
    let best = Infinity
    for (let k = 0; k < edges.length; k += 4) {
      const ax = edges[k], ay = edges[k + 1], bx = edges[k + 2], by = edges[k + 3]
      // Cheap reject: outside the segment's box grown by the band.
      if (x < Math.min(ax, bx) - cut || x > Math.max(ax, bx) + cut || y < Math.min(ay, by) - cut || y > Math.max(ay, by) + cut) continue
      const dx = bx - ax, dy = by - ay
      const l2 = dx * dx + dy * dy
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0
      const d = Math.hypot(ax + t * dx - x, ay + t * dy - y)
      if (d < best) best = d
    }
    return best / mToN
  }
  seaDistanceCache.set(features, fn)
  return fn
}

export function waterLevelM(
  ring: ReadonlyArray<THREE.Vector2>, frame: GroundFrame, isSea: boolean,
): number {
  if (isSea) return frame.seaLevelM

  return lowGroundM(ring, frame)
}

/**
 * The floor of a ring's own ground samples, robustly.
 *
 * A STRICT MINIMUM IS ONE BAD PIXEL AWAY FROM A HOLE, and `terrain-truth` says
 * exactly that about the same raster: "voids and water artefacts really do go
 * negative", which is why it takes a low percentile rather than a minimum.
 * This function is that reasoning applied to a water body.
 *
 * It matters most on a big river, because the error scales with the ring. The
 * Huangpu's outline runs for kilometres past a fraction of a per cent of void
 * pixels, and the minimum over it found one: measured over Lujiazui the river
 * levelled at −48 m while the terrain around it sat near zero, so a district
 * defined by its river bend rendered with no visible water at all.
 *
 * A low percentile keeps the original intent — the surface of a river is not
 * the height of its banks, so the floor of the samples is the right estimate —
 * and spends one sample in a hundred on not believing the worst pixel.
 */
function lowGroundM(ring: ReadonlyArray<THREE.Vector2>, frame: GroundFrame): number {
  if (ring.length === 0) return frame.groundRangeM(ring).minM
  const samples: number[] = []
  // As surveyed: a bank mended since (bank-mend) must not lift the water with it.
  for (const p of ring) samples.push(frame.surveyM(p.x, p.y))
  samples.sort((a, b) => a - b)
  // Round rather than floor: on a short ring, flooring collapses to the
  // minimum and the robustness is lost exactly where a single vertex counts
  // for most.
  const i = Math.min(samples.length - 1, Math.round(0.05 * (samples.length - 1)))
  return samples[i]
}

/**
 * The vertical frame these options describe. Built once per layer builder.
 *
 * Exported so anything drawing INTO this scene resolves height the same way
 * rather than reconstructing the parameters itself. Two places deriving one
 * datum from the same inputs is how the sea and the quays drifted apart.
 */
export function groundFrameFor(opts: LayerMeshOptions): GroundFrame {
  return createGroundFrame({
    anchorLat: opts.anchorLat,
    anchorElevationM: opts.anchorElevationM,
    sampleGroundM: opts.sampleGroundM,
    sampleSurveyM: opts.sampleSurveyM,
    exaggeration: opts.exaggeration,
    groundStepM: opts.groundStepM,
    seaLevelM: opts.seaLevelM,
  })
}

/**
 * Split a triangle until no edge outruns the terrain's own resolution.
 *
 * Recursive 4-way split on the longest edge is overkill here; splitting all
 * three edges at once keeps the result conformal (neighbouring triangles split
 * their shared edge identically, because the decision depends only on that
 * edge's own length), which is what stops cracks appearing between faces.
 */
function subdivideOnGround(
  tri: [THREE.Vector2, THREE.Vector2, THREE.Vector2], frame: GroundFrame, depth = 0,
): Array<[THREE.Vector2, THREE.Vector2, THREE.Vector2]> {
  const [a, b, c] = tri
  const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a))
  // Depth cap: a mountain polygon is square kilometres, and splitting it to DEM
  // resolution would allocate the whole patch as greenery.
  if (depth >= MAX_SURFACE_SPLITS || !frame.hasTerrain || longest <= frame.stepN) return [tri]
  const ab = a.clone().lerp(b, 0.5)
  const bc = b.clone().lerp(c, 0.5)
  const ca = c.clone().lerp(a, 0.5)
  return [
    ...subdivideOnGround([a, ab, ca], frame, depth + 1),
    ...subdivideOnGround([ab, b, bc], frame, depth + 1),
    ...subdivideOnGround([ca, bc, c], frame, depth + 1),
    ...subdivideOnGround([ab, bc, ca], frame, depth + 1),
  ]
}

/** 4^5 = 1024 triangles from one face is already more than any view needs. */
const MAX_SURFACE_SPLITS = 5

/** One feature that survived triangulation, ready to be subdivided. */
interface SurfacePiece {
  f: OsmFeature
  /** Ring in layer-local metres, wound counter-clockwise. */
  /** Outer ring then every hole, concatenated — what `faces` indexes. */
  ringM: Vec2[]
  faces: Face[]
  areaM2: number
  /** The closed rings themselves, for anything that measures distance to an edge. */
  boundaries: Vec2[][]
}

/** Distance from each point to the nearest of several closed rings. */
function distanceToRings(
  points: ReadonlyArray<Vec2>, rings: ReadonlyArray<ReadonlyArray<Vec2>>, ignore?: (dx: number, dy: number) => boolean,
): Float32Array {
  const out = distanceToRing(points, rings[0], ignore)
  for (let r = 1; r < rings.length; r++) {
    const d = distanceToRing(points, rings[r], ignore)
    for (let i = 0; i < out.length; i++) if (d[i] < out[i]) out[i] = d[i]
  }
  return out
}

/** Shoelace area of a ring given in metres. Sign discarded. */
function ringAreaM2(ring: ReadonlyArray<Vec2>): number {
  let twice = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    twice += (ring[j].x + ring[i].x) * (ring[j].y - ring[i].y)
  }
  return Math.abs(twice) / 2
}

/**
 * Project and triangulate every feature of a layer, counting what falls out.
 *
 * Separated from the meshing so the budget can be shared out with the WHOLE
 * layer in hand. Anything the triangulator refuses is counted rather than
 * quietly skipped — see LayerMesh.dropped.
 */
function collectSurfacePieces(
  wanted: ReadonlyArray<OsmFeature>,
  originX: number, originY: number, mToN: number,
): { items: SurfacePiece[]; dropped: number } {
  const items: SurfacePiece[] = []
  let dropped = 0

  for (const f of wanted) {
    const project = (ring: NonNullable<OsmFeature['ring']>) => ring.map(p => {
      const { nx, ny } = latLonToNormalized(p.lat, p.lon)
      return new THREE.Vector2((nx - originX) / mToN, (ny - originY) / mToN)
    })
    const asVectors = project(f.ring!)
    const holes = (f.holes ?? []).filter(r => r.length >= 3).map(project)

    let faces: Face[]
    try {
      const raw = THREE.ShapeUtils.triangulateShape(asVectors, holes)
      if (raw.length === 0) { dropped++; continue }
      faces = raw.map((t) => [t[0], t[1], t[2]] as Face)
    } catch {
      dropped++
      continue
    }

    // triangulateShape removes duplicate closing vertices; flatten afterwards.
    const boundaries = [asVectors, ...holes]
    const ringM = boundaries.flat()
    items.push({ f, ringM, boundaries, faces,
      areaM2: Math.max(0, ringAreaM2(asVectors) - holes.reduce((sum, h) => sum + ringAreaM2(h), 0)) })
  }

  return { items, dropped }
}

/**
 * The detailed path.
 *
 * Everything is worked out in planar METRES relative to a single origin shared
 * by the whole layer. That origin matters twice over: it is what keeps
 * subdivision maths away from the float32 cliff (a metre is ~4e-8 of a
 * normalized coordinate), and it is what makes the procedural pattern continue
 * across polygon boundaries instead of restarting identically in every park —
 * two neighbouring lawns with the same noise are as obvious a tell as one flat
 * green.
 */
function* buildDetailedSurface(
  features: ReadonlyArray<OsmFeature>,
  layer: SurfaceLayerKind,
  opts: LayerMeshOptions,
): Steps<LayerMesh<THREE.Mesh> | null> {
  const frame = groundFrameFor(opts)
  const mToN = frame.mToN
  const sample = opts.sampleGroundM
  const lift = LIFT_M[layer]
  const isWater = layer === 'water'
  const sink = underWater(features, layer, frame)
  const grid = !isWater && frame.hasTerrain ? opts.groundGrid ?? null : null
  const groundZ = grid ? (x: number, y: number) => frame.zAtElevationM(drawnGroundM(grid, x, y)) : frame.groundZ

  const wanted = features.filter((f) => f.kind === layer && f.ring && f.ring.length >= 3)
  if (wanted.length === 0) return null

  // Layer-wide origin, in normalized units.
  const first = latLonToNormalized(wanted[0].ring![0].lat, wanted[0].ring![0].lon)
  const originX = first.nx
  const originY = first.ny

  // Typed sinks, like the simple path's: copying six plain arrays into attributes at
  // the end was four tenths of the layer, in one piece and with all of its garbage.
  const positions = new GrowableArray('f32')
  const normals = new GrowableArray('f32')
  const colors = new GrowableArray('f32')
  const surf = new GrowableArray('f32')
  const rough = new GrowableArray('f32')
  const shore = new GrowableArray('f32')
  const indices: Uint32Array[] = []
  let vertexBase = 0
  let count = 0
  let dropped = 0
  let degraded = 0

  /** Ground height in metres at a point given in layer-local metres. */
  const groundAt = (mx: number, my: number): number =>
    // What lies on the drawn ground takes its slope from it: the exact levels of
    // the streets and pools beside it are a hundred times the work.
    grid ? samplePatchM(grid, originX + mx * mToN, originY + my * mToN) : frame.groundM(originX + mx * mToN, originY + my * mToN)

  // PASS 1 — triangulate EVERY feature before a single vertex of budget is spent.
  //
  // The budget used to be handed out first come, first served, with a `break`
  // the moment it ran out. That abandoned whole features half way down the list:
  // on a dense site the parks that happened to arrive late did not exist at all,
  // and which ones survived depended on the order Overpass emitted them in —
  // which is neither stable nor anything to do with what matters in the view.
  //
  // A vertex budget is a statement about how FINE a surface may be, never about
  // how much of the world gets drawn. So every feature is guaranteed the points
  // it needs merely to exist (its own ring), and only what is left over is
  // shared out — by AREA, because that is what the subdivision is actually
  // buying. A starved polygon degrades to its base triangulation; it never
  // disappears.
  const pieces = collectSurfacePieces(wanted, originX, originY, mToN)
  dropped = pieces.dropped

  const basePoints = pieces.items.reduce((n, it) => n + it.ringM.length, 0)
  /** Vertices left for refinement once existence is paid for. */
  const spare = Math.max(0, DETAIL_MAX_POINTS - basePoints)

  // Area is what the subdivision buys, but not all ground is worth the same.
  // A park the reader is standing in earns its interior vertices; the ridge at
  // the back of the shot follows the slope just as convincingly at a quarter
  // the resolution, and spending the same on both is how the near ground ends
  // up coarse. Weighting by distance to the model is what turned a flat
  // per-area split into one that shows up in the picture.
  const focusM = opts.focusN
    ? { x: (opts.focusN.nx - originX) / mToN, y: (opts.focusN.ny - originY) / mToN }
    : null
  const weightOf = (it: { ringM: Vec2[] }): number => {
    if (!focusM) return 1
    let cx = 0
    let cy = 0
    for (const pt of it.ringM) { cx += pt.x; cy += pt.y }
    cx /= it.ringM.length
    cy /= it.ringM.length
    // Gentle, and floored: a hard falloff would draw a visible resolution seam
    // straight across the middle of a continuous hillside.
    return Math.max(0.3, 1 - Math.hypot(cx - focusM.x, cy - focusM.y) / 1200)
  }
  const totalClaim = pieces.items.reduce((a, it) => a + it.areaM2 * weightOf(it), 0)

  // PASS 2 — subdivide each feature within its own share.
  yield
  for (const { f, ringM, faces, areaM2, boundaries } of pieces.items) {
    yield
    const share = totalClaim > 0
      ? (spare * areaM2 * weightOf({ ringM })) / totalClaim
      : spare / pieces.items.length
    // Cut along the ground's own triangles first, whatever the share: a lawn
    // starved of points had the ground standing out of it in pale shards. The
    // share then only buys shading, inside pieces that already lie true.
    const laid = grid && (yield* conformSteps(ringM, faces, grid, { x: originX, y: originY }, mToN, CONFORM_MAX_POINTS))
    const mesh = subdivideMesh(laid ? laid.points : ringM, laid ? laid.faces : faces, {
      maxEdgeM: laid ? CONFORMED_EDGE_M : DETAIL_EDGE_M[layer],
      maxPoints: ringM.length + share,
    })
    // "Degraded" means it ASKED for refinement and did not get it. A small
    // polygon already inside the edge target is finished, not starved.
    if (!laid && mesh.points.length === ringM.length && longestEdge(ringM, faces) > DETAIL_EDGE_M[layer]) {
      degraded++
    }

    const parkWater = isWater && isShanghai(opts.anchorLat, opts.anchorLon) &&
      !f.isSea && f.style.waterKind !== 'river' && areaM2 < 150000
    const tint = isWater && f.style.waterBody ? WATER_TINT[f.style.waterBody] : null, base = greenOf(f, layer, opts, f.style.tone ?? FALLBACK_TONE[layer])
    const tone = parkWater ? [0.12, 0.29, 0.25] : tint ? base.map((c, i) => c * tint[i]) : base
    // Water uses the otherwise-unused roughness channel for shelter from wind.
    // STANDING WATER is calm: a pond or a small lake has no fetch for the wind
    // to raise a chop on, and no current to drift it. A big lake still does.
    const still = !f.isSea && f.style.waterRegime === 'still' && areaM2 < 1_000_000
    const roughness = parkWater ? 1 : still ? 0.8 : f.style.roughness ?? 0.4
    // Water is level across the whole polygon; the rest follows the ground.
    const flatZ = isWater
      ? frame.zAtElevationM(waterLevelM(
          boundaries[0].map((p) => new THREE.Vector2(originX + p.x * mToN, originY + p.y * mToN)),
          frame, f.isSea === true,
        ) + lift)
      : 0
    // The shore distance drives the foam and the shallows, which are metres
    // wide. Interpolated over a starved mesh's long triangles it draws them as
    // fans across the open water; such a surface is better left uniform — as
    // OPEN water. Zero meant "on the shore": the whole basin foamed white.
    const starved = isWater && longestEdge(mesh.points, mesh.faces) > DETAIL_EDGE_M[layer] * 3
    const shoreDist = isWater
      ? (starved ? new Array<number>(mesh.points.length).fill(OPEN_WATER_SHORE_M) : distanceToRings(mesh.points, boundaries, f.isSea ? isSeaCut : undefined).map((d) => Math.min(d, OPEN_WATER_SHORE_M)))
      : null
    const shoreOfSand = layer === 'sand' ? seaDistanceFor(features, frame) : null
    const course = isWater ? waterSurfacesFor(features, frame).get(f.id) : undefined

    for (let i = 0; i < mesh.points.length; i++) {
      const p = mesh.points[i]
      const nx = originX + p.x * mToN
      const ny = originY + p.y * mToN
      const z = isWater
        ? (course ? frame.zAtElevationM(course(nx, ny) + lift) : flatZ)
        : sink(nx, ny, groundZ(nx, ny) + lift * mToN)
      // From the layer's origin, where the mesh stands: see fromFirstCorner.
      positions.push(p.x * mToN, p.y * mToN, z)

      // Normals from the SLOPE OF THE GROUND, not from the triangles. Face
      // normals on a draped mesh give faceted lighting that reads as low-poly;
      // the terrain's own gradient is both smooth and true to the relief.
      if (isWater || !sample) {
        normals.push(0, 0, 1)
      } else {
        const dzx = (groundAt(p.x + SLOPE_STEP_M, p.y) - groundAt(p.x - SLOPE_STEP_M, p.y))
          / (2 * SLOPE_STEP_M)
        const dzy = (groundAt(p.x, p.y + SLOPE_STEP_M) - groundAt(p.x, p.y - SLOPE_STEP_M))
          / (2 * SLOPE_STEP_M)
        const len = Math.hypot(dzx, dzy, 1)
        normals.push(-dzx / len, -dzy / len, 1 / len)
      }

      // With the field in force the sand draws its own shore, per pixel (water-shaders).
      if (shoreOfSand && !waterField()) {
        const t = shoreTone(tone, shoreOfSand(nx, ny), p.x, p.y)
        colors.push(t[0], t[1], t[2])
      } else colors.push(tone[0], tone[1], tone[2])
      surf.push(p.x, p.y)
      rough.push(roughness)
      if (shoreDist) shore.push(shoreDist[i])
    }

    const corners = new Uint32Array(mesh.faces.length * 3)
    let at = 0
    for (const [a, b, c] of mesh.faces) { corners[at++] = vertexBase + a; corners[at++] = vertexBase + b; corners[at++] = vertexBase + c }
    indices.push(corners)
    vertexBase += mesh.points.length
    count++
  }

  if (count === 0) return null
  yield

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(yield* positions.toFloat32Steps(), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(yield* normals.toFloat32Steps(), 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(yield* colors.toFloat32Steps(), 3))
  geometry.setAttribute('aSurf', new THREE.BufferAttribute(yield* surf.toFloat32Steps(), 2))
  geometry.setAttribute('aRough', new THREE.BufferAttribute(yield* rough.toFloat32Steps(), 1))
  if (isWater) geometry.setAttribute('aShore', new THREE.BufferAttribute(yield* shore.toFloat32Steps(), 1))
  const length = indices.reduce((n, part) => n + part.length, 0)
  const index = vertexBase > 65_535 ? new Uint32Array(length) : new Uint16Array(length)
  let filled = 0
  for (const part of indices) { index.set(part, filled); filled += part.length }
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  yield
  geometry.computeBoundingSphere()

  // Nudged toward the eye so the terrain it is draped on never wins the depth
  // test — see ground-depth-nudge.
  const material = applyGroundDepthNudge(createSurfaceMaterial(SURFACE_MATERIAL[layer], {
    sun: opts.sun ?? FALLBACK_SUN,
  }))
  if (!isWater && hasShore()) attachShore(material)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(originX, originY, 0)
  mesh.name = `osm-${layer}`
  mesh.renderOrder = SURFACE_RENDER_ORDER[layer]
  return { object: mesh, count, dropped, degraded }
}

// ── Bridges ────────────────────────────────────────────────────────────────────

/**
 * The painted line of a platform, inside its edge. Where the platform is too
 * narrow for one each side, at its pointed ends, there is none: laid across the
 * outline they folded over each other and hung in the air.
 */
export function platformEdgeStrips(
  ring: ReadonlyArray<THREE.Vector2>, mToN: number, from0 = 0, to0 = PLATFORM_EDGE_M,
  /** Is this point of the map on another platform? An edge between two of them is no edge. */
  joined?: (x: number, y: number) => boolean,
): THREE.Vector2[][] {
  const out: THREE.Vector2[][] = [], o = ring[0], pts = ring.map((p) => ({ x: (p.x - o.x) / mToN, y: (p.y - o.y) / mToN }))
  const inside = ringTester(pts), side = THREE.ShapeUtils.area(ring as THREE.Vector2[]) >= 0 ? 1 : -1
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.05) continue
    const nx = (-(b.y - a.y) / l) * side, ny = ((b.x - a.x) / l) * side
    const n = Math.max(1, Math.ceil(l)), at = (s: number, d: number): { x: number; y: number } => ({ x: a.x + (b.x - a.x) * s + nx * d, y: a.y + (b.y - a.y) * s + ny * d })
    const wide = (s: number): boolean => {
      const p = at(s, to0 + PLATFORM_EDGE_M * 2), q = at(s, -0.5)
      return inside(p.x, p.y) && !joined?.(o.x + q.x * mToN, o.y + q.y * mToN)
    }
    for (let k = 0, from = -1; k <= n; k++) {
      const on = k < n && wide((k + 0.5) / n)
      if (on && from < 0) from = k
      if (on || from < 0) continue
      out.push([at(from / n, from0), at(k / n, from0), at(k / n, to0), at(from / n, to0)].map((p) => new THREE.Vector2(o.x + p.x * mToN, o.y + p.y * mToN)))
      from = -1
    }
  }
  return out
}

/**
 * Buffer an open centreline into a deck polygon of the given width.
 * A simple per-segment quad strip: joins are left un-mitred because at deck
 * width the overlap is invisible, and mitring introduces self-intersections on
 * tight curves that would fail triangulation outright.
 */
export function bufferCentreline(
  line: ReadonlyArray<THREE.Vector2>, halfWidth: number,
): THREE.Vector2[][] {
  const quads: THREE.Vector2[][] = []
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]
    const b = line[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len === 0) continue
    const nx = (-dy / len) * halfWidth
    const ny = (dx / len) * halfWidth
    quads.push([
      new THREE.Vector2(a.x + nx, a.y + ny),
      new THREE.Vector2(b.x + nx, b.y + ny),
      new THREE.Vector2(b.x - nx, b.y - ny),
      new THREE.Vector2(a.x - nx, a.y - ny),
    ])
  }
  return quads
}

/** Deck thickness, metres — enough to read as structure from an oblique view. */
const DECK_THICKNESS_M = 1.2

/**
 * Baked shade per deck face, against BRIDGE_COLOR. Top a touch lighter (it
 * catches the sky), edges at the kerb-face shade the carriageway already uses,
 * soffit darkest (it is in its own shadow).
 */
export const DECK_FACE_SHADE = { top: 1.12, side: 0.62, soffit: 0.45 } as const

/**
 * Clearance for a bridge OUTLINE that carries nothing we solved.
 *
 * The last resort, and deliberately a constant. It used to be `height` when the
 * tag was present — but `height` on a bridge is the STRUCTURE, as vertical.ts
 * says in as many words, so reading it as headroom put a `height=8` outline at
 * 8 m of clearance plus its own depth. What the outline is actually at is
 * whatever the way it carries was solved to; this number is only for an outline
 * with no such way in the box.
 */
const ORPHAN_OUTLINE_CLEARANCE_M = 6

/** At least this many profile stations must fall inside an outline to trust it. */
const OUTLINE_MIN_STATIONS = 2

/**
 * Where a bridge OUTLINE's deck sits, taken from the way it carries.
 *
 * An outline is a footprint, not an alignment: it has no ends, no gradient and
 * nothing to solve. The thing that DOES have all three is the `bridge=yes` way
 * running through it, and the vertical field has already solved that — with its
 * approaches, its ramps, its clearance over whatever it crosses and its
 * agreement with every junction at either end.
 *
 * Reading it here is what stops the two disagreeing. They used to: the outline
 * invented a clearance from its own tags while the carriageway obeyed the
 * solver, so the standard tagging pair — an outline plus the way it carries —
 * produced a slab and a road at two independently-guessed heights, and on the
 * real Port Vell box that was a deck at 6.00 m with the footbridge it belongs
 * to somewhere else entirely.
 *
 * Returns the mean ground and mean deck elevation of the stations inside the
 * outline, so the caller can apply the one height formula the whole scene uses.
 * Null when nothing raised runs through it.
 */
function outlineDeckM(
  poly: ReadonlyArray<THREE.Vector2>,
  vertical: ReadonlyMap<string, SolvedProfile> | null | undefined,
): { elevationM: number; groundM: number } | null {
  if (!vertical || vertical.size === 0 || poly.length < 3) return null
  let minX = Infinity; let minY = Infinity
  let maxX = -Infinity; let maxY = -Infinity
  for (const q of poly) {
    if (q.x < minX) minX = q.x
    if (q.x > maxX) maxX = q.x
    if (q.y < minY) minY = q.y
    if (q.y > maxY) maxY = q.y
  }

  let elevSum = 0
  let groundSum = 0
  let n = 0
  for (const profile of vertical.values()) {
    // Only what is CARRIED. The road passing underneath is inside the outline's
    // plan too, and averaging it in would drag the deck down onto the traffic
    // it is meant to clear.
    if (profile.structure !== 'bridge') continue
    for (let i = 0; i < profile.points.length; i++) {
      const q = profile.points[i]
      if (q.x < minX || q.x > maxX || q.y < minY || q.y > maxY) continue
      // Only the DECK itself: a ramp station is on its way up and is not what
      // this footprint is the footprint of.
      if (profile.phase[i] !== 'core') continue
      if (!pointInRing(q.x, q.y, poly)) continue
      elevSum += profile.elevationM[i]
      groundSum += profile.groundM[i]
      n++
    }
  }
  if (n >= OUTLINE_MIN_STATIONS) return { elevationM: elevSum / n, groundM: groundSum / n }
  // A short bridge over a moat has no level stretch at all: its way runs from bank to bank, and
  // the outline is the deck of it. Without this the deck hung five metres over its own path.
  let best: { elevationM: number; groundM: number } | null = null, most = 1
  for (const profile of vertical.values()) {
    if (profile.structure !== 'bridge') continue
    let e = 0, g = 0, k = 0
    for (let i = 0; i < profile.points.length; i++) {
      const q = profile.points[i]
      if (q.x < minX || q.x > maxX || q.y < minY || q.y > maxY || !pointInRing(q.x, q.y, poly)) continue
      e += profile.elevationM[i]; g += profile.groundM[i]; k++
    }
    // Most of the way is on it: one that only brushes the edge is another bridge.
    if (k > most && k * 2 > profile.points.length) { most = k; best = { elevationM: e / k, groundM: g / k } }
  }
  return best
}

/** How far under the ways it carries a bridge outline is drawn, metres. */
const OUTLINE_BELOW_M = 0.2
/** Two ways of one outline this far apart in level, and this near in plan, are one over the other, metres. */
const OUTLINE_STACK_M = 3, OUTLINE_STACK_NEAR_M = 8

/** The height of a carried outline at a point: under the nearest deck on it. */
function outlineFollows(
  poly: ReadonlyArray<THREE.Vector2>, vertical: ReadonlyMap<string, SolvedProfile>, frame: GroundFrame, fallbackZ: number,
): (p: THREE.Vector2) => number {
  const pad = 15 * frame.mToN
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const q of poly) { x0 = Math.min(x0, q.x - pad); x1 = Math.max(x1, q.x + pad); y0 = Math.min(y0, q.y - pad); y1 = Math.max(y1, q.y + pad) }
  const ways: Array<Array<{ x: number; y: number; z: number; e: number; on: boolean }>> = []
  for (const profile of vertical.values()) {
    if (profile.structure !== 'bridge') continue
    const way = profile.points.flatMap((q, i) => (q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1 ? [] : [{
      x: q.x, y: q.y, e: profile.elevationM[i], on: pointInRing(q.x, q.y, poly),
      z: frame.zAtElevationM(profile.groundM[i]) + (profile.elevationM[i] - profile.groundM[i] - OUTLINE_BELOW_M) * frame.mToN,
    }]))
    if (way.length) ways.push(way)
  }
  // A bridge of two decks has one outline, and it is the upper one's: between
  // both it was a sheet leaning from one level to the other, over the lower road.
  const reach = OUTLINE_STACK_NEAR_M * frame.mToN
  const under = (way: (typeof ways)[number]): boolean => way.some((q) => q.on && ways.some((o) => o !== way
    && o.some((r) => r.on && r.e - q.e > OUTLINE_STACK_M && Math.hypot(r.x - q.x, r.y - q.y) < reach)))
  const near = ways.filter((way) => !under(way)).flat()
  return (p) => {
    // The lowest of what is about as near as the nearest: never through a deck.
    let best = Infinity
    for (const q of near) best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y))
    let z = Infinity
    for (const q of near) if (Math.hypot(q.x - p.x, q.y - p.y) <= best + 3 * frame.mToN) z = Math.min(z, q.z)
    return Number.isFinite(z) ? z : fallbackZ
  }
}

/** Ray-cast point-in-polygon on the normalized planar frame. */
function pointInRing(x: number, y: number, poly: ReadonlyArray<THREE.Vector2>): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside
    }
  }
  return inside
}

export function buildBridgeLayer(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
): LayerMesh<THREE.Mesh> | null {
  const frame = groundFrameFor(opts)
  const mToN = frame.mToN

  const positions: number[] = []
  /** One shade per vertex, see DECK_FACE_SHADE. */
  const shades: number[] = []
  const shade = (k: number, verts: number): void => { for (let i = 0; i < verts; i++) shades.push(k) }
  let count = 0

  /** Vertex runs of undersides, lit as in road-structures: never black. */
  const soffits: Array<[number, number]> = []
  const depthN = DECK_THICKNESS_M * mToN
  const pushDeck = (poly: THREE.Vector2[], topAt: (p: THREE.Vector2) => number, holes: THREE.Vector2[][] = [], topOnly = false): void => {
    // An outline with holes is a ring of deck — the Lujiazui circular footbridge
    // — and triangulating its outer ring alone lidded the whole roundabout.
    const ring = holes.length > 0 ? [...poly, ...holes.flat()] : poly
    const faces = holes.length > 0 ? triangulateWithHoles(poly, holes, mToN) : triangulate(poly, mToN)
    if (!faces) return
    for (const [a, b, c] of faces) {
      for (const idx of [a, b, c]) positions.push(ring[idx].x, ring[idx].y, topAt(ring[idx]))
      shade(DECK_FACE_SHADE.top, 3)
    }
    if (topOnly) return
    // Soffit. `triangulate` leaves the ring CCW, so the top faces +z and the
    // same winding reversed faces −z. Without it the simple path — whose
    // MeshBasicMaterial is FrontSide by default — is transparent from below,
    // and looking up at a bridge from the quay under it is exactly the view
    // that makes a bridge read as a bridge.
    const under = positions.length / 3
    for (const [a, b, c] of faces) {
      for (const idx of [c, b, a]) positions.push(ring[idx].x, ring[idx].y, topAt(ring[idx]) - depthN)
      shade(DECK_FACE_SHADE.soffit, 3)
    }
    soffits.push([under, positions.length / 3])
    // Sides, so the deck has visible thickness rather than being a decal.
    for (const edge of [poly, ...holes]) {
      for (let i = 0; i < edge.length; i++) {
        const p0 = edge[i]
        const p1 = edge[(i + 1) % edge.length]
        const z0 = topAt(p0), z1 = topAt(p1)
        positions.push(p0.x, p0.y, z0 - depthN, p1.x, p1.y, z1 - depthN, p1.x, p1.y, z1)
        positions.push(p0.x, p0.y, z0 - depthN, p1.x, p1.y, z1, p0.x, p0.y, z0)
        shade(DECK_FACE_SHADE.side, 6)
      }
    }
  }

  // The outline of a street bridge is the plan of its deck, drawn with the streets.
  const streetDecks = new Set(opts.vertical ? sceneStreetBridges(features, opts).list.map((b) => b.outline) : [])
  for (const f of features) {
    if (f.kind !== 'bridge' || !f.ring || streetDecks.has(f.id) || f.style.bridge?.support) continue
    const line = projectRing(f.ring)

    // Deck height: its own tagged height above the ground it spans, or a
    // default clearance that reads as "over" rather than "on".
    // The deck clears the HIGHEST ground it crosses, not the ground at its
    // midpoint: a bridge whose middle span is over water but whose abutment is
    // up a bank was burying its own ends in the hillside.
    //
    // The ground is sampled on the DENSIFIED centreline, not on the raw OSM
    // vertices. A bridge is mapped with as few points as the curve allows, so
    // two stations can be 80 m apart with a hill between them that no sample
    // ever sees — and the deck goes straight through it. The road ribbon has
    // solved this since `subdivisionsFor` existed; the deck never asked.
    // ASK THE SOLVER FIRST. The way this outline carries has already been given
    // a height, with its ramps and its junctions; anything derived here instead
    // is a second opinion about the same deck.
    const carried = outlineDeckM(line, opts.vertical)
    const groundMaxM = frame.groundRangeM(frame.densify(line)).maxM
    // GROUND is exaggerated, the STRUCTURE ON IT is not — the same formula
    // `structuralZ` uses for the carriageway, so the slab and the road it holds
    // up cannot drift apart at the ×3 slider. Folding the whole absolute
    // elevation into `zAtElevationM` is precisely the bug that floated decks
    // 18 m; see ground-frame's header for the rule this obeys.
    // `min_height` is the one tag that genuinely states a soffit — "the
    // underside of a structure above its own ground", which is what a clearance
    // IS. `height` is not, whatever it looks like: on a bridge it is the
    // structure (vertical.ts:99), so reading it as headroom put a `height=8`
    // outline at 8 m of clearance PLUS its own 1.2 m of deck.
    const taggedClearanceM = f.height.minHeightM > 0
      ? f.height.minHeightM : ORPHAN_OUTLINE_CLEARANCE_M
    const topZ = carried
      ? frame.zAtElevationM(carried.groundM) + (carried.elevationM - carried.groundM) * mToN
      : frame.zAtElevationM(groundMaxM) + taggedClearanceM * mToN
    // Carried: the outline is only what fills the gaps between the ways on it,
    // so it follows them a hand lower. Level at their mean height it came up
    // through one end of a sloping deck and covered its lanes and its kerbs.
    const topAt = carried ? outlineFollows(line, opts.vertical!, frame, topZ) : () => topZ

    if (f.widthM !== undefined) {
      // Linear way → buffer into quads.
      const half = (f.widthM / 2) * mToN
      for (const quad of bufferCentreline(line, half)) pushDeck(quad, topAt)
      count++
    } else {
      const fine = (ring: THREE.Vector2[]): THREE.Vector2[] => carried ? frame.densify([...ring, ring[0]]).slice(0, -1) : ring
      // Its edge and its underside are cast with the decks on it (bridge-scene).
      pushDeck(fine(line), topAt, (f.holes ?? []).filter((h) => h.length >= 3).map((h) => fine(projectRing(h))), carried !== null && opts.quality === 'detailed')
      count++
    }
  }

  if (count === 0) return null

  const at = fromFirstCorner(positions)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  // Every deck vertex carries the bridge tone.
  //
  // This is not decoration: the detailed path uses the shared asphalt material,
  // which declares `vertexColors: true`. A material that expects a colour
  // attribute and does not get one reads zero — so the decks rendered BLACK,
  // and a black slab across a river is the most visible thing in an aerial
  // view. It survived because the simple path uses a flat-coloured
  // MeshBasicMaterial that never needed the attribute, so nothing looked wrong
  // until the deck moved to PBR.
  //
  // Shaded per face (top / side / soffit). The simple path is UNLIT, and a deck
  // whose top, edges and underside are one flat grey reads as a dark decal on
  // the map — its 1.2 m of thickness, the one thing that says "this is above
  // the street", was invisible. The detailed path is lit; the shade there only
  // deepens the edge a little, which is what an overhang does anyway.
  const colors = new Float32Array(positions.length)
  for (let i = 0, v = 0; i < colors.length; i += 3, v++) {
    const k = shades[v] ?? 1
    colors[i] = BRIDGE_COLOR.r * k
    colors[i + 1] = BRIDGE_COLOR.g * k
    colors[i + 2] = BRIDGE_COLOR.b * k
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const normal = geometry.getAttribute('normal')
  for (const [a, b] of soffits) for (let i = a; i < b; i++) normal.setXYZ(i, 0, 0, 1)
  geometry.computeBoundingSphere()

  if (opts.quality === 'detailed') {
    metricAttributes(geometry, mToN, 0.3)
    const deck = new THREE.Mesh(geometry, createSurfaceMaterial('asphalt', { opacity: 1 }))
    deck.name = 'osm-bridges'
    deck.position.set(at.x, at.y, 0)
    deck.renderOrder = 4
    // A deck has real thickness and real sides, so unlike the ground layers it
    // must write depth or its own underside shows through the top.
    deck.material.depthWrite = true
    deck.material.transparent = false
    // As thin as the solver's own decks: its underside must not stripe its top.
    deck.customDepthMaterial = CAST_DEPTH
    return { object: deck, count }
  }

  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }))
  mesh.name = 'osm-bridges'
  mesh.position.set(at.x, at.y, 0)
  mesh.renderOrder = 4
  return { object: mesh, count }
}

// ── Piers, quays and breakwaters ───────────────────────────────────────────────

/**
 * Freeboard: how far a deck stands above the water it is built over, metres.
 *
 * A working quay is about this far above mean sea level — enough to keep the
 * deck dry in a swell, low enough to work a boat from. It is a structural
 * height, in true metres, and is never exaggerated.
 */
const PIER_DECK_M = 2.0
/** A rubble mole is higher and rougher than a walkable deck. */
const MOLE_DECK_M = 3.2
/** Deck thickness, so a pier reads as a structure and not a decal on the water. */
const PIER_THICKNESS_M = 0.9
/**
 * How far a QUAY's face runs below the water it holds back.
 *
 * A quay is not a deck on legs, it is the built edge of the land: the wall goes
 * to the bed. Drawing the visible part of that wall — deck down to a little
 * under the waterline — is what separates a quay from a plank in every view
 * that is not straight down, which is every view a person actually takes.
 * A metre is plenty: below the surface it is not seen, and paying for depth
 * nobody looks at is how a harbour gets expensive.
 */
const QUAY_FACE_M = 1.0

const PIER_COLOR = new THREE.Color(0x8d8a83)
const MOLE_COLOR = new THREE.Color(0x77736c)
/** Slightly warmer and lighter than a pontoon: worn concrete rather than wet timber. */
const QUAY_COLOR = new THREE.Color(0x97938b)
/**
 * A deck's colour when the survey says what it is made of.
 *
 * The harbour's most-walked structure, the Rambla de Mar, is `surface=wood` —
 * a timber boardwalk — and was being painted the same worn concrete as a
 * commercial quay because the tag never left the parser.
 */
const DECK_SURFACE_COLORS: Partial<Record<string, THREE.Color>> = {
  wood: new THREE.Color(0x7a5a3c),
  metal: new THREE.Color(0x8e9298),
  concrete: new THREE.Color(0x97938b),
  paving_stones: new THREE.Color(0x9b968d),
  gravel: new THREE.Color(0x8b8377),
}

/**
 * Decks at the water's edge: piers, quays, breakwaters, groynes and docks.
 *
 * THE DATUM IS THE SEA, and that is the whole point of the layer. Draping these
 * on the terrain is what put the Moll d'Espanya inside its own harbour: over
 * the benchmark district the raster reads +8.5 m on a flat quay and +4.7 m on
 * open water, because it is a surface model full of moored vessels and terminal
 * roofs. A quay's height is not a property of the ground under it — there is no
 * ground under it — it is a property of the water it stands in.
 *
 * The mechanism is the one railway platforms have always used: triangulate the
 * polygon, lift it a constant unexaggerated height above its datum, and give it
 * a side face so it has thickness from an oblique view. Only the datum changed.
 */
export function buildPierLayer(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
): LayerMesh<THREE.Mesh> | null {
  const frame = groundFrameFor(opts)
  const mToN = frame.mToN

  const positions: number[] = []
  const colors: number[] = []
  let count = 0
  let dropped = 0

  const pushDeck = (
    poly: THREE.Vector2[], topZ: number, tone: THREE.Color, thicknessM: number,
  ): void => {
    const faces = triangulate(poly, mToN)
    if (!faces) { dropped++; return }
    const bottomZ = topZ - thicknessM * mToN
    const paint = (n: number, c: THREE.Color): void => {
      for (let i = 0; i < n; i++) colors.push(c.r, c.g, c.b)
    }
    for (const [a, b, c] of faces) {
      for (const idx of [a, b, c]) positions.push(poly[idx].x, poly[idx].y, topZ)
    }
    paint(faces.length * 3, tone)
    // Sides. Shaded down: a vertical face never catches the sun, and without
    // that the deck and its own edge read as one flat shape.
    const side = tone.clone().multiplyScalar(0.62)
    for (let i = 0; i < poly.length; i++) {
      const p0 = poly[i]
      const p1 = poly[(i + 1) % poly.length]
      positions.push(p0.x, p0.y, bottomZ, p1.x, p1.y, bottomZ, p1.x, p1.y, topZ)
      positions.push(p0.x, p0.y, bottomZ, p1.x, p1.y, topZ, p0.x, p0.y, topZ)
      paint(6, side)
    }
  }

  for (const f of features) {
    if (f.kind !== 'pier' || !f.ring || f.style.pierKind === 'marina' || f.style.pierKind === 'yard' || f.style.pierKind === 'crane') continue
    const mole = f.style.pierKind === 'mole'
    const quay = f.style.pierKind === 'quay'
    const tone = (f.style.surface ? DECK_SURFACE_COLORS[f.style.surface] : undefined)
      ?? (mole ? MOLE_COLOR : quay ? QUAY_COLOR : PIER_COLOR)
    // What is UNDER it, which is the difference between the three. A pontoon
    // and a mole are objects in the water with water beneath them, so they get
    // a deck's thickness; a quay is the edge of the land and its face runs on
    // down past the waterline.
    const thicknessM = quay ? PIER_DECK_M + QUAY_FACE_M : PIER_THICKNESS_M
    // A surveyed `ele` is an absolute height and beats the default outright.
    const deckM = f.vertical?.eleM ?? (mole ? MOLE_DECK_M : PIER_DECK_M)
    const topZ = f.vertical?.eleM !== null && f.vertical?.eleM !== undefined
      ? frame.zAtElevationM(deckM)
      : frame.zAboveDatum('sea', 0, 0, deckM)

    const line = projectRing(f.ring)
    if (f.widthM !== undefined) {
      const half = (f.widthM / 2) * mToN
      for (const quad of bufferCentreline(line, half)) pushDeck(quad, topZ, tone, thicknessM)
      count++
    } else {
      pushDeck(line, topZ, tone, thicknessM)
      count++
    }
  }

  if (count === 0) return null

  const at = fromFirstCorner(positions)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()

  // Asphalt is the closest surface the shader library has to dock concrete —
  // a hard, matte, slightly granular deck — and reusing it keeps piers on the
  // same lighting model as every other paved thing in the scene.
  const mesh = new THREE.Mesh(geometry, opts.quality === 'detailed'
    ? createSurfaceMaterial('asphalt', { opacity: 1, sun: opts.sun ?? FALLBACK_SUN })
    : new THREE.MeshBasicMaterial({ vertexColors: true }))
  mesh.name = 'osm-piers'
  mesh.position.set(at.x, at.y, 0)
  // Over the water it stands in, under the buildings that stand on it.
  mesh.renderOrder = 4
  // A deck has real thickness and real sides, so it must write depth or its own
  // underside shows through the top.
  mesh.material.depthWrite = true
  mesh.material.transparent = false
  return { object: mesh, count, dropped }
}

// ── Roads and rail ─────────────────────────────────────────────────────────────

/** Cap per linear layer. A dense city block can map thousands of service ways. */
export const MAX_LINEAR = 3000

/**
 * How far each layer floats above the ground, in metres. Ground surfaces are
 * coplanar by nature, so the order here IS the draw order: greenery, then
 * asphalt over it, then ballast over that, then the rails on top.
 */
/** Shore distance given to a starved water mesh, metres: past every foam and shallows band. */
export const OPEN_WATER_SHORE_M = 1000

const LINEAR_LIFT_M: Record<'road' | 'rail', number> = { road: 0.25, rail: 0.40 }

/**
 * Greatest disagreement between a junction's arms that can still be one node.
 *
 * Arms that truly meet are pinned to a single elevation by the vertical solver,
 * so a real junction's spread is numerically zero. Anything approaching a
 * storey means two different levels have been snapped together, and the
 * junction is not real. Generous enough to absorb a kerb, a camber and the
 * projection rounding.
 */
const JUNCTION_MAX_SPREAD_M = 1.5

/**
 * How far under the ground a carriageway must be before it stops being drawn.
 *
 * Small: the point is to stop emitting geometry the terrain is going to occlude
 * or fight with, and half a metre of cover is already enough for both. Larger
 * would leave a visible stub of road sunk into the hillside at each portal.
 */
const BURIED_MARGIN_M = 0.5

/** Steel rail heads sitting on the ballast. */
/** Depth of the kerb face along a carriageway / the ballast shoulder, metres. */
const SIDE_DROP_M: Record<'road' | 'rail', number> = { road: 0.16, rail: 0.45 }
/** Shading of that vertical face — it faces sideways, so it never catches light. */
const SIDE_SHADE = 0.58
/** Camber: the crown of a road is fractionally lighter than its gutters. */
const CROWN_GAIN = 1.09
/** What a raised road laps over the street it joins, metres. */
const JOINT_M = 0.8
/** Set out for speed: their bends are curves, and go on over a change of tag. */
const FAST = new Set(['motorway', 'trunk'])
const isFast = (f: OsmFeature | undefined): boolean => !!f && !f.style.roundabout && (!!f.style.link || FAST.has(f.style.highway ?? ''))

/**
 * A point of a road's edge, `t` along a piece and a little past it for a lap. Past
 * the end it goes on as the CENTRE does: on a piece of a few centimetres a mitred
 * edge points anywhere, and a lap measured along it was a dark bar of asphalt a
 * hundred metres long over the streets around an interchange.
 */
export function lapped(edge: ReadonlyArray<THREE.Vector2>, centre: ReadonlyArray<THREE.Vector2>, i: number, t: number): THREE.Vector2 {
  const on = Math.max(0, Math.min(1, t))
  return edge[i].clone().lerp(edge[i + 1], on).add(centre[i + 1].clone().sub(centre[i]).multiplyScalar(t - on))
}
/** Within this of the ground a road leans as the ground does, metres. */
const SETTLE_M = 2.2
const GUTTER_GAIN = 0.9
/** Carriageways at least this wide get a centre line painted. */
const CENTRE_LINE_MIN_WIDTH_M = 6.5
/** Narrower than this a road is a drive, and nobody paints one. */
const MIN_PAINTED_WIDTH_M = 2.8
/** Roads whose edges are painted: the fast ones. */
const EDGE_LINED = new Set(['motorway', 'trunk'])
/** Paint over the asphalt it lies on, metres. */
const PAINT_LIFT_M = 0.02
/** Width of a crossing mapped only as a node: estimated, the usual zebra. */
const CROSSING_NODE_M = 4
const CROSSING_NODE_TONE: [number, number, number] = [0.82, 0.80, 0.72]
/** The tint of a cycle lane painted on a carriageway. */
const CYCLE_LANE_TONE: [number, number, number] = [0.32, 0.2, 0.18]
/** The yellow of a bus stop's box, worn. */
const BUS_YELLOW_TONE: [number, number, number] = [0.66, 0.43, 0.05]
/** Stripe and gap of a zebra, metres. */
const ZEBRA_STRIPE_M = 0.55
const ZEBRA_GAP_M = 0.45
/**
 * How wide a tunnel trace is against the carriageway it stands in for, and how
 * much darker. Narrow and dim on purpose — it marks an alignment, it is not a
 * road surface, and it must not be mistakable for one.
 */
export const TUNNEL_TRACE_FRACTION = 0.34
export const TUNNEL_TRACE_GAIN = 0.55

/** Width of the edge line on a `lines` / `dashes` / `dots` crossing, metres. */
const EDGE_LINE_M = 0.3
/** Dash and gap of a `dashes` crossing edge, metres. */
const EDGE_DASH_M = 0.9
const EDGE_DASH_GAP_M = 0.6
/** A `dots` edge is the same idea, shorter: near-square marks, close together. */
const EDGE_DOT_M = 0.35
const EDGE_DOT_GAP_M = 0.35

/** Worn road-marking white. */
const CENTRE_LINE_TONE: [number, number, number] = [0.80, 0.78, 0.68]

/** The carriageway over the ground, metres. The kerb and the pavement stand on it. */
const ROAD_LIFT_M = 0.16
/** Rails in a street, a hair over its asphalt. */
export const STREET_RAIL_LIFT_M = 0.2
/** Top of the rails over the level of their track: the bed, and the rail on it (rail-detail). */
export const RAIL_TOP_M = LINEAR_LIFT_M.rail + 0.33
/** Tracks at grade no further apart than this lie in the same ballast; a platform needs more. */
const BALLAST_JOIN_M = 6.4
/** Granite or concrete kerb stone, lighter than what lies either side of it. */
const KERB_TONE: [number, number, number] = [0.418, 0.405, 0.366]
const KERB_FACE_SHADE = 0.62
/** How far a pavement may stand off lower ground before a wall closes it, metres. */
const WALL_FROM_M = 0.12
/** The stone between paving and earth: next to the slabs, not a second kerb. */
const EDGING_TONE: [number, number, number] = [0.253, 0.243, 0.214]
const COURT_LINE_TONE: [number, number, number] = [0.72, 0.72, 0.70]
/** The ground of a bay kept for disabled people. */
const BLUE_BAY_TONE: [number, number, number] = [0.12, 0.34, 0.8]
/** Where the kerb comes down for a crossing: the paler, ribbed slab. */
const DROPPED_KERB_TONE: [number, number, number] = [0.366, 0.296, 0.205]
/** How far a street surface may stand off the ground it lies on, metres. */
const DRAPE_TOLERANCE_M = 0.03
/** The same for a deck, which is painted on and bends less, metres; and between two looks at it. */
const DECK_TOLERANCE_M = 0.02
const DECK_SAMPLE_M = 3
/** Triangles laid between two pauses. */
const SURFACE_TRIANGLES_PER_STEP = 1000
/** The strip behind a kerb where the street has no pavement to speak of, metres. */
const KERB_VERGE_M = 0.5
/** How much wider than usual a pavement may be found, up to the façade, metres. */
const PAVEMENT_STRETCH_M = 5
/** The most a one-way street may stop short of another and still run into it, metres. */
const SHORT_WAY_M = 4
/** And how much towards a kerb, where a sidewalk is mapped well back from it. */
const KERB_STRETCH_M = 11

/** The painted safety line along a platform edge. */
const PLATFORM_EDGE: [number, number, number] = [0.86, 0.72, 0.25]
/** Width of that line, metres. */
const PLATFORM_EDGE_M = 0.4
const PLATFORM_COPING: [number, number, number] = [0.502, 0.487, 0.459]
const PLATFORM_COPING_M = 0.55
/** Where an overhead line mast stands, and which way its cantilever reaches. */
interface Mast { at: THREE.Vector2; yaw: number; z?: number; /** To its track, metres. */ reach?: number }

/** Spacing and size of overhead line masts along an electrified track. */
const MAST_SPACING_M = 45
/** How far off the centreline a mast stands, metres. */
const MAST_OFFSET_M = 3.4
const SIGNAL_EVERY = 7, MAST_NEAR_M = 450
/** Hard cap per layer — a safety valve, never reached by a real neighbourhood. */
const MAX_MASTS = 4000
const MAST_HEIGHT_M = 6.5
const MAST_RADIUS_M = 0.22
const MAST_COLOR = new THREE.Color(0x53565c)


/**
 * A point-in-water test over the mapped water polygons.
 *
 * The raster cannot answer this. Over Barcelona's Port Vell the terrarium tiles
 * read +4.7 m across the open basin, because the radar came back off moored
 * vessels and terminal roofs — and no neighbourhood statistic can rescue a
 * whole harbour of artefacts, because there is no ground in the window to find.
 * What CAN rescue it is knowing that the surface is water, and OSM says so.
 *
 * Bucketed on a uniform grid: a district can hold hundreds of water polygons
 * and this is asked once per terrain sample.
 */
export function buildWaterMask(
  features: ReadonlyArray<OsmFeature>,
  opts: { mToN: number; cellM?: number },
): ((nx: number, ny: number) => boolean) | null {
  const rings: THREE.Vector2[][] = []
  const islands: Array<Array<(x: number, y: number) => boolean>> = []
  for (const f of features) {
    if (f.kind !== 'water' || !f.ring || f.ring.length < 3) continue
    rings.push(projectRing(f.ring))
    islands.push((f.holes ?? []).filter((h) => h.length >= 3).map((h) => ringTester(projectRing(h))))
  }
  if (rings.length === 0) return null

  const cell = Math.max(1e-12, (opts.cellM ?? 120) * opts.mToN)
  const buckets = new Map<string, number[]>()
  const bounds = rings.map((r) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of r) {
      if (p.x < x0) x0 = p.x
      if (p.x > x1) x1 = p.x
      if (p.y < y0) y0 = p.y
      if (p.y > y1) y1 = p.y
    }
    return { x0, y0, x1, y1 }
  })
  for (let i = 0; i < rings.length; i++) {
    const b = bounds[i]
    const cx0 = Math.floor(b.x0 / cell)
    const cx1 = Math.floor(b.x1 / cell)
    const cy0 = Math.floor(b.y0 / cell)
    const cy1 = Math.floor(b.y1 / cell)
    // A polygon spanning the whole patch would fill every bucket; the fetch box
    // is bounded, so this stays a few hundred entries at worst.
    for (let x = cx0; x <= cx1 && x - cx0 < 512; x++) {
      for (let y = cy0; y <= cy1 && y - cy0 < 512; y++) {
        const k = `${x}:${y}`
        const list = buckets.get(k)
        if (list) list.push(i)
        else buckets.set(k, [i])
      }
    }
  }

  const inside = rings.map(ringTester)

  return (nx: number, ny: number): boolean => {
    const list = buckets.get(`${Math.floor(nx / cell)}:${Math.floor(ny / cell)}`)
    if (!list) return false
    for (const i of list) {
      const b = bounds[i]
      if (nx < b.x0 || nx > b.x1 || ny < b.y0 || ny > b.y1) continue
      if (inside[i](nx, ny) && !islands[i].some((isle) => isle(nx, ny))) return true
    }
    return false
  }
}

/**
 * Solve the whole scene's vertical field, once.
 *
 * WHY ONCE, AND WHY HERE. Grade separation is a question about PAIRS — a deck
 * only knows how much headroom it owes from what passes beneath it — so a
 * per-layer solve would ask a road about the railway under it after the railway
 * had already been drawn somewhere else. Roads and rails therefore go in
 * together, and the answer is handed to every builder as `opts.vertical`.
 *
 * The ground handed to the solver is the RESOLVED one, never the raster: see
 * `terrain-truth` for what the raster does over a harbour.
 */
export function solveSceneVertical(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
  waterAt?: ((nx: number, ny: number) => boolean) | null,
): Map<string, SolvedProfile> {
  return runToEnd(sceneVerticalSteps(features, opts, waterAt))
}

/**
 * `solveSceneVertical`, handing the main thread back between ways and chains.
 * On Poblenou the solve was one 240-770 ms task in front of the roads; the
 * answer is the same map either way. `undefined` means `alive()` cancelled it.
 */
export function solveSceneVerticalSliced(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
  waterAt: ((nx: number, ny: number) => boolean) | null | undefined,
  slice: SliceOptions = {},
): Promise<Map<string, SolvedProfile> | undefined> {
  return runSliced(sceneVerticalSteps(features, opts, waterAt), slice)
}

const RANKS = ['motorway', 'trunk', 'primary', 'secondary']
/** 0 is a motorway: which road gives way to which where they meet. */
const roadRank = (highway: string | undefined): number => {
  const at = RANKS.indexOf((highway ?? '').replace('_link', ''))
  return at < 0 ? 4 : at
}

/** The profile of a way that has its level from the bridge it is on. */
function bridgeProfile(
  wayId: string, line: ReadonlyArray<THREE.Vector2>, functional: SolvedProfile['functional'], mToN: number,
  levelM: (p: THREE.Vector2) => { groundM: number; riseM: number },
): SolvedProfile {
  const points = [line[0]], stationM = [0]
  for (let i = 1; i < line.length; i++) {
    const l = line[i].distanceTo(line[i - 1]) / mToN, n = Math.max(1, Math.ceil(l / 5)), s = stationM[stationM.length - 1]
    for (let k = 1; k <= n; k++) { points.push(line[i - 1].clone().lerp(line[i], k / n)); stationM.push(s + (l * k) / n) }
  }
  const at = points.map(levelM)
  return {
    wayId, points, stationM, functional, structure: 'bridge', confidence: 'inferred', relaxed: false,
    elevationM: at.map((z) => z.groundM + z.riseM), groundM: at.map((z) => z.groundM),
    phase: at.map((z) => (z.riseM < 0.05 ? 'surface' : 'core')), breakpoints: stationM.slice(1, -1),
  }
}

function* sceneVerticalSteps(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
  waterAt?: ((nx: number, ny: number) => boolean) | null,
): Steps<Map<string, SolvedProfile>> {
  const frame = groundFrameFor(opts)
  const resolver = createGroundResolver({
    // The ground the streets are laid on, or a ramp starts beside its street.
    rawSample: opts.sampleGroundM && opts.groundGrid ? (nx, ny) => {
      const m = drawnGroundM(opts.groundGrid!, nx, ny)
      return Number.isFinite(m) ? m : opts.sampleGroundM!(nx, ny)
    } : opts.sampleGroundM ?? null,
    mToN: frame.mToN,
    seaLevelM: frame.seaLevelM,
    // With no raster the frame answers `anchorElevationM`; the resolver must
    // say the same thing or every profile lands at the wrong datum.
    flatGroundM: frame.anchorElevationM,
    waterAt,
    waterLevelM: opts.waterLevelM,
  })

  // A bridge that is part of the street has its level already, and its ends lie
  // on the ground: the streets that lead to it have nothing to climb.
  const bridges = yield* sceneStreetBridgeSteps(features, opts), at = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  yield
  const profiles = new Map<string, SolvedProfile>()
  const ways: VerticalWay[] = []
  for (const f of features) {
    if (!f.vertical || !f.ring || f.ring.length < 2) continue
    if (f.style.accessKind) continue
    if (f.kind !== 'road' && f.kind !== 'rail') continue
    // A paved area and a painted crossing are not alignments; they have no
    // profile to solve and no structure to carry.
    if (f.widthM === undefined || f.style.crossing) continue
    const bridge = bridges.byWay.get(f.id)
    if (bridge) {
      profiles.set(f.id, bridgeProfile(f.id, projectRing(f.ring), f.functional ?? (f.kind === 'rail' ? 'railway' : 'road'), frame.mToN,
        (p) => bridge.levelM({ x: (p.x - at.nx) / frame.mToN, y: (p.y - at.ny) / frame.mToN })))
      continue
    }
    ways.push({
      id: f.id,
      points: projectRing(f.ring),
      functional: f.functional ?? (f.kind === 'rail' ? 'railway' : 'road'),
      tags: f.vertical,
      road: f.kind === 'road' && f.style.roadClass === 'vehicular' ? { halfWidthM: f.widthM / 2, link: !!f.style.link, rank: roadRank(f.style.highway) } : undefined,
    })
  }
  if (ways.length === 0) return profiles

  // The sunk roads, as read before the ground was corrected; on the flat map, from their tags.
  const sunk = roadContextOf(features) ?? (opts.sampleGroundM ? null : yield* sceneRoadContextSteps(features, frame.mToN, null, false, frame.anchorElevationM))
  const groundM = (nx: number, ny: number): number => resolver.groundM(nx, ny)
  const solved = yield* verticalNetworkSteps(ways, {
    mToN: frame.mToN,
    groundM: sunk ? groundForSolver(sunk, groundM) : groundM,
    groundTrusted: (nx, ny) => resolver.resolve(nx, ny).confidence !== 'low',
    stepM: opts.groundStepM,
  })
  for (const p of solved) profiles.set(p.wayId, p)
  yield
  const local = (p: { x: number; y: number }): V2 => ({ x: (p.x - at.nx) / frame.mToN, y: (p.y - at.ny) / frame.mToN })
  yield* levelRaisedStations(features, profiles, (p) => { const n = latLonToNormalized(p.lat, p.lon); return local({ x: n.nx, y: n.ny }) }, local)
  solveAccessProfiles(features, profiles, frame.mToN, (x,y)=>resolver.groundM(x,y))
  return profiles
}

/**
 * Ground-hugging ribbons for roads and railways.
 *
 * Both are the same problem — a centreline plus a width, draped on whatever the
 * ground is doing — so they share one builder and differ only in tone and lift.
 * Colour travels per vertex, which keeps a motorway, a footpath and a tramway in
 * ONE draw call instead of one per class.
 *
 * Why draw them at all when the basemap already shows streets: a raster street
 * is a picture painted on the terrain. It has no width when you tilt the camera,
 * it slides over a hill instead of following it, and it cannot pass under a
 * bridge. For a client-facing view, that difference is the whole point.
 */
export function buildLinearLayer(
  features: ReadonlyArray<OsmFeature>,
  kind: 'road' | 'rail',
  opts: LayerMeshOptions,
): LayerMesh<THREE.Object3D> | null {
  return runToEnd(linearLayerSteps(features, kind, opts))
}

/**
 * `buildLinearLayer`, handing the main thread back whenever a slice is spent.
 *
 * Measured in the app on Poblenou (2 895 ways, 1.17 M vertices) the road layer
 * was one 1.3–1.4 s task, and no stage of it dominated — the cost is spread
 * over every vertex, so there was no single loop to make fast. The builder now
 * pauses between features, ribbons and junctions instead, and the scene
 * pipeline awaits it: the longest slice is ~50 ms. What comes out is
 * byte-for-byte what `buildLinearLayer` returns; `undefined` means `alive()`
 * cancelled it.
 */
export function buildLinearLayerSliced(
  features: ReadonlyArray<OsmFeature>,
  kind: 'road' | 'rail',
  opts: LayerMeshOptions,
  slice: SliceOptions = {},
): Promise<LayerMesh<THREE.Object3D> | null | undefined> {
  return runSliced(linearLayerSteps(features, kind, opts), slice)
}

export function* linearLayerSteps(
  features: ReadonlyArray<OsmFeature>,
  kind: 'road' | 'rail',
  opts: LayerMeshOptions,
): Steps<LayerMesh<THREE.Object3D> | null> {
  const inBarcelona = isBarcelona(opts.anchorLat, opts.anchorLon ?? 0)
  const frame = groundFrameFor(opts)
  const mToN = frame.mToN
  const baseLift = LINEAR_LIFT_M[kind] * mToN
  const solidRanges: Array<[number, number]> = []
  /** Vertex runs of what stands on a structure, and of what lies in an open cut. */
  const raisedRanges: Array<[number, number]> = []
  const openRanges: Array<[number, number]> = []
  const openPaintRanges: Array<[number, number]> = []
  const linearOrigin = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  const works = yield* sceneEarthworksSteps(features, opts, kind)
  /** Ground as DRAWN, which is what a surface cut along it has to sit on. */
  const drawnM = (x: number, y: number): number => {
    if (!frame.hasTerrain || !opts.groundGrid) return frame.groundM(x, y)
    const drawn = drawnGroundM(opts.groundGrid, x, y)
    // On a graded street the street's own level, which the ground under it is
    // kept below; anywhere the ground stands higher, over the ground.
    return opts.groundGrid.near ? Math.max(drawn, frame.groundM(x, y)) : drawn
  }
  /**
   * Scene z of a road that has just left the ground, or is about to come back to
   * it. A profile has one level across the road and the street it joins follows
   * the ground: with little between them the road takes the ground's cross slope,
   * and at the joint both are the same surface.
   */
  const settledZ = (elevationM: number, groundM: number, nx: number, ny: number): number => {
    const flat = frame.zAtElevationM(groundM), off = elevationM - groundM, a = Math.abs(off)
    if (kind !== 'road' || a > SETTLE_M) return flat + off * mToN
    const ramp = (v: number, from: number, to: number): number => { const t = Math.max(0, Math.min(1, (v - from) / (to - from))); return t * t * (3 - 2 * t) }
    const w = 1 - ramp(a, ON_GROUND_M, SETTLE_M)
    const here = bridgeZ(nx, ny) ?? frame.zAtElevationM(drawnM(nx, ny))
    // Raised roads are laid a little higher over their level than streets are.
    return flat + (here - flat) * w + off * ramp(a, ON_GROUND_M * 0.9, 0.6) * mToN - (LINEAR_LIFT_M.road - ROAD_LIFT_M) * w * mToN
  }
  const structures = works ? new StructureSink({
    mToN, detailed: opts.quality === 'detailed',
    z: (e, g) => frame.zAtElevationM(g) + (e - g) * mToN,
    roadZ: (e, g, x, y) => settledZ(e, g, linearOrigin.nx + x * mToN, linearOrigin.ny + y * mToN),
    groundZ: (x, y) => frame.groundZ(linearOrigin.nx + x * mToN, linearOrigin.ny + y * mToN),
  }) : null
  const toLocal = (p: { x: number; y: number }): { x: number; y: number } =>
    ({ x: (p.x - linearOrigin.nx) / mToN, y: (p.y - linearOrigin.ny) / mToN })
  /** Bridges that are part of the street: drawn with it, on their own level. */
  const bridges = opts.vertical ? yield* sceneStreetBridgeSteps(features, opts) : NO_BRIDGES
  const onBridge = (id: string): boolean => bridges.byWay.has(id)
  /** Scene z of a street bridge at a point, normalized in, or null off every one. */
  const bridgeZ = (nx: number, ny: number): number | null => {
    if (!bridges.list.length) return null
    const p = toLocal({ x: nx, y: ny }), l = bridges.at(p.x, p.y)?.levelM(p)
    return l ? frame.zAtElevationM(l.groundM) + l.riseM * mToN : null
  }
  /** Streets are being laid: from here on a point on a bridge is up on it. */
  let laying = false
  yield
  const featureById = new Map(features.map(f=>[f.id,f]))
  const liftCentres = features.filter(f=>f.style.accessKind==='elevator' && f.point
    && opts.vertical && connectedDeck(accessPoint(f.point),features,opts.vertical,mToN)).map(f=>accessPoint(f.point!))
  /**
   * The seam height every push routine below adds to `structuralZ`.
   *
   * Deliberately `let`: the road-class loop raises it per class so the two
   * overlapping networks stop sharing a plane — see `CLASS_LIFT_M`. Read at
   * call time by the closures below rather than captured, which is what lets
   * one assignment move a whole class of geometry without touching any of them.
   */
  let lift = baseLift

  /**
   * Buildings a carriageway must not enter: OSM footprints standing on the
   * ground (an open canopy or a part lifted over the street does not count)
   * plus the loaded models' plans.
   */
  const clearanceOpts = { margin: 0.5 * mToN, minHalf: 1.5 * mToN, step: 1.5 * mToN }
  let footprints: FootprintIndex | null = null
  const clearSpans = function* (net: RoadNetwork, test: GroundTest): Steps<RoadSpan[]> {
    const rings: Array<ReadonlyArray<{ x: number; y: number }>> = []
    for (const f of features) {
      if (f.kind !== 'building' || !f.ring || f.style.openCanopy) continue
      if ((f.height.minHeightM ?? 0) > 2) continue
      rings.push(projectRing(f.ring))
      if (rings.length % 400 === 0) yield
    }
    for (const r of opts.solidFootprints ?? []) rings.push(r)
    yield
    const index = footprints = buildFootprintIndex(rings, 50 * mToN)
    yield
    if (index.size === 0) return net.spans
    const out: RoadSpan[] = []
    for (const r of net.spans) {
      out.push(test.whole(r) ? clearCentreline(r, index, clearanceOpts) : r)
      yield
    }
    return out
  }

  // Typed, growing sinks — see growable-array for the 1.5 s this saves.
  // Sized by what a mapped street usually takes, because growing copies tens of
  // megabytes at once; what is never written is never backed by memory.
  const room = kind === 'road' ? Math.min(6_000_000, 8192 + 1600 * features.reduce((n, f) => n + (f.kind === 'road' ? 1 : 0), 0)) : undefined
  const positions = new GrowableArray('f64', room)
  const colors = new GrowableArray('f32', room)
  /** Where to stand an overhead line mast, for electrified track. */
  const masts: Mast[] = []
  let count = 0
  /** Stairs that climb the relief, built after the ribbons — see stair-mesh. */
  const stairRuns: StairRun[] = []
  const stairFrame: StairFrame = {
    origin: latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0), mToN,
    groundZ: (x, y) => frame.hasTerrain && opts.groundGrid ? frame.zAtElevationM(drawnGroundM(opts.groundGrid, x, y)) : frame.groundZ(x, y),
  }

  /**
   * THE ONE VERTICAL SEAM for everything this builder draws.
   *
   * It answers STRUCTURAL elevation — where the carriageway physically is,
   * ground plus whatever structure carries it. It is deliberately NOT where the
   * triangle ends up: the small constants added at the call sites (`lift`,
   * `extraLift`, `platformLift`, the kerb `drop`) are RENDER OFFSETS, existing
   * only to keep coplanar things from fighting for the same depth. Two rules
   * follow, and both matter:
   *
   *   • a render offset is centimetres and never feeds back into the solver,
   *     the profile, or the elevation two segments agree on at their join;
   *   • a structural height is metres and never appears as a magic constant at
   *     a call site.
   *
   * Blurring them is how "+0.2 to stop the flicker" becomes load-bearing.
   *
   * Every push routine below — camber, kerb faces, lane paint, junction fans,
   * platform lips — asks this and nothing else. That is deliberate: replacing
   * this single closure is what lets a carriageway climb onto a viaduct and
   * dive into a bore while the camber, the kerbs and the dashed lines follow it
   * without a line of code in any of them changing.
   *
   * `activeProfile` is set to the current way's solved profile before its
   * geometry is emitted and cleared afterwards. Statefulness in exchange for
   * not threading an elevation function through nine call sites; the scope is
   * this one function.
   */
  let activeProfile: ProfileSampler | null = null
  /** A junction is shared asphalt: ONE level for the whole fan. */
  let junctionZ: number | null = null

  /**
   * How many pieces a run of length `lenN` must be cut into.
   *
   * TWO independent reasons to subdivide, and the maximum of them wins:
   * the terrain, which is what `subdivisionsFor` has always answered, and the
   * VERTICAL PROFILE, which the terrain knows nothing about. Only the second
   * exists when the terrain is switched off, which is exactly the case where a
   * bridge was being drawn as one flat quad between its own ramp ends.
   */
  /**
   * Subdivision demanded by the TERRAIN alone — the DEM's own resolution.
   *
   * It used to also subdivide uniformly at the profile's station spacing, which
   * is correct and enormously wasteful: measured on a 90-way grid city that
   * turned 2 700 vertices into 286 500, because every dead-straight residential
   * street was cut every 9.5 m to express a profile that is a flat line. The
   * profile's needs are met by `stationsBetween`, which spends vertices where
   * the shape actually bends and nowhere else.
   */
  const localOf = (nx: number, ny: number): [number, number] => { const p = toLocal({ x: nx, y: ny }); return [p.x, p.y] }
  const stepsFor = (lenN: number): number => frame.subdivisionsFor(lenN) + 1

  /**
   * Where to cut a run between two planar points, as fractions in (0, 1).
   *
   * THE RULE THIS ENCODES: a correct profile is worth nothing if the mesh has
   * nowhere to express it. Three sources, in order of authority.
   *
   *   1. MANDATORY breakpoints — ramp start, deck start, deck end, portal.
   *      Never dropped, never traded against a budget. A deck whose ends are
   *      kept and whose middle is not is a flat quad between two ramps.
   *   2. ADAPTIVE samples — wherever a straight line between neighbours would
   *      misrepresent the profile by more than the error bound. Error-driven,
   *      so a straight kilometre is cheap and a short ramp is dense.
   *   3. TERRAIN — the DEM's own resolution, which is what has always been
   *      here. Independent of the other two: flat ground still needs a ramp
   *      subdivided, and flat ROAD still needs a hill subdivided.
   */
  const cutsFor = (a: THREE.Vector2, b: THREE.Vector2): number[] => {
    // The graded ground bends on a finer grid than the relief's (ground-near).
    const terrainSteps = stepsFor(a.distanceTo(b)) * (opts.groundGrid?.near ? 3 : 1)
    const every: number[] = []
    for (let s = 1; s < terrainSteps; s++) every.push(s / terrainSteps)
    // Only the cuts where the ground bends (surface-tessellation, groundCuts).
    const deckZ = laying && !activeProfile ? bridges.at(...localOf((a.x + b.x) / 2, (a.y + b.y) / 2)) ?? bridges.at(...localOf(a.x, a.y)) ?? bridges.at(...localOf(b.x, b.y)) : null
    if (deckZ) {
      const n = Math.ceil(a.distanceTo(b) / (4 * mToN))
      return Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i + 1) / n)
    }
    const uniform = frame.hasTerrain
      ? groundCuts(every, (t) => frame.groundM(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t), ROAD_GROUND_TOL_M)
      : every
    if (!activeProfile) return uniform

    const s0 = activeProfile.stationAt(a.x, a.y)
    const s1 = activeProfile.stationAt(b.x, b.y)
    const span = s1 - s0
    if (Math.abs(span) < 1e-9) return uniform

    const cuts = new Set(uniform)
    for (const st of activeProfile.stationsBetween(s0, s1)) {
      const t = (st - s0) / span
      if (t > 1e-6 && t < 1 - 1e-6) cuts.add(t)
    }
    // …and where the ground opens over it, or closes.
    for (const run of works?.openOn.get(samplerId.get(activeProfile)!) ?? []) for (const st of run) {
      const t = (st - s0) / span
      if (t > 1e-6 && t < 1 - 1e-6) cuts.add(t)
    }
    return [...cuts].sort((x, y) => x - y)
  }

  /** A densified line as runs of one zone each: what is asked per quad elsewhere. */
  const zoneRuns = (line: THREE.Vector2[]): Array<{ zone: Zone; line: THREE.Vector2[] }> => {
    const out: Array<{ zone: Zone; line: THREE.Vector2[] }> = []
    for (let i = 0; i + 1 < line.length; i++) {
      const zone = zoneAt((line[i].x + line[i + 1].x) / 2, (line[i].y + line[i + 1].y) / 2)
      const last = out[out.length - 1]
      if (last?.zone === zone) last.line.push(line[i + 1])
      else out.push({ zone, line: [line[i], line[i + 1]] })
    }
    return out
  }

  /** Split a polyline so no segment outruns the terrain OR the profile. */
  const densifyFor = (line: ReadonlyArray<THREE.Vector2>): THREE.Vector2[] => {
    if (line.length < 2) return line.map((p) => p.clone())
    const out: THREE.Vector2[] = [line[0].clone()]
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i]
      const b = line[i + 1]
      for (const t of cutsFor(a, b)) out.push(a.clone().lerp(b, t))
      out.push(b.clone())
    }
    return out
  }

  /**
   * Is the carriageway BELOW the ground here — and therefore not to be drawn?
   *
   * A tunnel is the one piece of infrastructure whose correct appearance is
   * absence. Drawn, it either z-fights its way through the hillside above it or
   * is occluded anyway, so the only thing emitting it achieves is artefacts.
   * Skipping it puts the PORTAL exactly where the alignment crosses the ground,
   * which is where a portal is — no portal geometry, no special case, no
   * hand-placed marker. The ramps descending into it stay, so the eye reads
   * "it goes under" rather than "it stops".
   *
   * The terrain is NOT cut to suit: a bridge lives above the ground and a
   * tunnel below it, and deforming the surface to accommodate either would be a
   * different decision from correcting a DEM that is wrong.
   */
  const buriedAt = (x: number, y: number): boolean => zoneAt(x, y) === 'hidden'

  /**
   * What a point of the current way is part of: the ground's own stack of
   * sheets, an open cut (drawn before the ground, see road-structures), a
   * structure standing over it, or nothing anybody can see.
   */
  const zoneAt = (x: number, y: number): Zone => {
    if (!activeProfile) return junctionZone
    const { elevationM, groundM } = activeProfile.sample(x, y)
    const rise = elevationM - groundM, id = samplerId.get(activeProfile)!
    if (rise > RAISED_FROM_M) return 'raised'
    if (rise >= (opts.vertical?.get(id)?.sunk ? -CUT_FROM_M : -BURIED_MARGIN_M)) return 'ground'
    const open = works?.openOn.get(id)
    // Too shallow for anybody to have opened the ground for it: it lies on it.
    if (!open?.length) return rise > -CUT_WORTH_M ? 'ground' : 'hidden'
    const s = activeProfile.stationAt(x, y)
    return open.some(([a, b]) => s >= a - 0.05 && s <= b + 0.05) ? 'open' : rise > -CUT_WORTH_M ? 'ground' : 'hidden'
  }
  let junctionZone: Zone = 'ground'
  /** Middle of the piece being laid, before its laps: they do not count for where it is. */
  let pieceAt: THREE.Vector2 | null = null
  const routeFrom = (start: number, at: ReadonlyArray<THREE.Vector2>, paint = false): void => {
    if (!works) return
    let x = 0, y = 0
    for (const p of at) { x += p.x; y += p.y }
    const zone = pieceAt ? zoneAt(pieceAt.x, pieceAt.y) : zoneAt(x / at.length, y / at.length)
    // Paint on a deck stays in the ordered stack: it is a sheet on a sheet, and
    // only the order keeps the two apart.
    const list = zone === 'open' ? (paint ? openPaintRanges : openRanges) : zone === 'raised' && !paint ? raisedRanges : null
    if (list) list.push([start, positions.length / 3])
  }

  /**
   * The same question for a polygon, asked at its centroid.
   *
   * Applied inside the push routines rather than at their call sites, because
   * every one of them — carriageway, kerb face, mitre wedge, centre line, lane
   * dash, zebra — has to answer it the same way. Guarding only the carriageway
   * leaves the PAINT of a buried road hanging in the hillside, which is a
   * stranger sight than the road was.
   */
  const buriedHere = (quad: ReadonlyArray<THREE.Vector2>): boolean => {
    if (!activeProfile || quad.length === 0) return false
    let cx = 0
    let cy = 0
    for (const p of quad) { cx += p.x; cy += p.y }
    return buriedAt(cx / quad.length, cy / quad.length)
  }

  /**
   * The GROUND at a point, ignoring whatever the alignment is doing above or
   * below it. `structuralZ` deliberately follows a way onto its viaduct and
   * into its bore; this is the surface that way passes over or under.
   */
  const groundOnlyZ = (x: number, y: number): number => {
    if (activeProfile) return frame.zAtElevationM(activeProfile.sample(x, y).groundM)
    return frame.groundZ(x, y)
  }

  /** Raised roads joined where they meet, and the one of them being painted on. */
  let decks: SceneDecks | null = null
  let onSheet: DeckSheet | null = null
  const sheetZ = (l: DeckLevel, x: number, y: number): number => settledZ(l.elevationM, l.groundM, x, y)

  const structuralZ = (x: number, y: number): number => {
    if (junctionZ !== null) return junctionZ
    if (onSheet) return sheetZ(onSheet.levelAt(...localOf(x, y)), x, y)
    if (activeProfile) {
      const { elevationM, groundM } = activeProfile.sample(x, y)
      if (elevationM < groundM && elevationM > groundM - CUT_WORTH_M && zoneAt(x, y) === 'ground') return frame.zAtElevationM(groundM)
      // GROUND is exaggerated, the STRUCTURE ON IT is not. Running the whole
      // absolute elevation through `zAtElevationM` is precisely the bug that
      // made bridge decks float 18 m at the x3 slider.
      return settledZ(elevationM, groundM, x, y)
    }
    return (laying ? bridgeZ(x, y) : null) ?? frame.groundZ(x, y)
  }

  /**
   * The solved profile for a FEATURE, or null where nothing was solved for it.
   *
   * Always keyed by the source feature id, never by a generated geometry id:
   * the network builder splits a way at every shared node, and all the pieces
   * share one alignment and therefore one profile. `RoadRibbon.sourceId` says
   * which feature a piece came from, so nothing here has to unpick a name.
   */
  const samplers = new Map<string, ProfileSampler | null>()
  const samplerId = new Map<ProfileSampler, string>()
  const profileFor = (sourceId: string): ProfileSampler | null => {
    const hit = samplers.get(sourceId)
    if (hit !== undefined) return hit
    const solved = opts.vertical?.get(sourceId)
    const made = solved ? sampleProfile(solved) : null
    samplers.set(sourceId, made)
    if (made) samplerId.set(made, sourceId)
    return made
  }

  /** Two triangles per quad, each vertex draped and tinted. */
  const pushQuad = (
    quad: THREE.Vector2[], tone: [number, number, number], extraLift: number,
  ): void => {
    if (buriedHere(quad)) return
    const from = positions.length / 3
    const [a, b, c, d] = quad
    // On the joined asphalt, which has a height of its own: nine centimetres over
    // it, the paint slid towards the eye, off its lane and under the kerb.
    const onStreet = kind === 'road' && !activeProfile && !onSheet && junctionZ === null && streets !== null
    for (const [p0, p1, p2] of [[a, b, c], [a, c, d]] as const) {
      for (const v of [p0, p1, p2]) {
        positions.push(v.x, v.y, (onStreet ? drawnZ(v.x, v.y) + ROAD_LIFT_M * mToN : structuralZ(v.x, v.y) + lift) + extraLift)
        colors.push(tone[0], tone[1], tone[2])
      }
    }
    routeFrom(from, quad, true)
  }

  /** Scale a tone without letting it wrap past white. */
  const gain = (t: [number, number, number], k: number): [number, number, number] =>
    [Math.min(1, t[0] * k), Math.min(1, t[1] * k), Math.min(1, t[2] * k)]

  /**
   * A carriageway quad with a camber and a kerb.
   *
   * Flat translucent ribbons read as a tint painted on the map. Three things
   * turn that into a surface you believe: the crown is fractionally lighter
   * than the gutters, the edges drop to a vertical face so the ribbon has
   * thickness from an oblique view, and the ends are left open (the next
   * segment closes them, and at a junction the overlap hides it).
   */
  const pushSurfaceQuad = (
    quad: THREE.Vector2[], tone: [number, number, number], drop: number,
    deck: { soffit: boolean; parapet: number; thickness: number } =
      { soffit: false, parapet: 0, thickness: 0 },
  ): void => {
    if (buriedHere(quad)) return
    const [l0, l1, r1, r0] = quad
    const c0 = new THREE.Vector2((l0.x + r0.x) / 2, (l0.y + r0.y) / 2)
    const c1 = new THREE.Vector2((l1.x + r1.x) / 2, (l1.y + r1.y) / 2)
    // Asphalt goes on from the street in one tone.
    const even = tone === ASPHALT_TONE
    const crown = even ? tone : gain(tone, CROWN_GAIN)
    const gutter = even ? tone : gain(tone, GUTTER_GAIN)
    const side = gain(tone, SIDE_SHADE)

    // Two half-ribbons meeting at the crown, wound to face up: the shadow lookup
    // steps off along the normal, and a deck facing down stepped into its own.
    pushShaded([c0, c1, l1, l0], [crown, crown, gutter, gutter])
    pushShaded([r0, r1, c1, c0], [gutter, gutter, crown, crown])

    if (deck.soffit && structures && works) {
      const id = samplerId.get(activeProfile!) ?? ''
      const p = { l0: toLocal(l0), l1: toLocal(l1), r1: toLocal(r1), r0: toLocal(r0) }
      const z = { l0: structuralZ(l0.x, l0.y) + lift, l1: structuralZ(l1.x, l1.y) + lift,
        r1: structuralZ(r1.x, r1.y) + lift, r0: structuralZ(r0.x, r0.y) + lift }
      // A second carriageway at the same level is the same deck: nothing
      // stands between the two.
      const at = activeProfile!.sample(c0.x, c0.y)
      const gap = (a: { x: number; y: number }, b: { x: number; y: number }, o: { x: number; y: number }): number | null => {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, l = Math.hypot(mx - o.x, my - o.y) || 1
        return works.gapM(mx, my, { x: (mx - o.x) / l, y: (my - o.y) / l }, at.elevationM, id, DECK_GAP_M)
      }
      const mid = toLocal(new THREE.Vector2((c0.x + c1.x) / 2, (c0.y + c1.y) / 2))
      const left = gap(p.l0, p.l1, mid), right = gap(p.r0, p.r1, mid)
      deckBay(structures, p, z, drop / mToN, { left, right, barrier: deck.parapet === 0 && at.elevationM - at.groundM > BARRIER_FROM_M && deckEdgeOf(featureById.get(id)) })
      if (deck.parapet > 0) for (const [on, a, b] of [[left, l0, l1], [right, r1, r0]] as const) {
        if (on !== null) continue
        for (const [q0, q1] of railingOutsideElevators(
          new THREE.Vector3(a.x, a.y, structuralZ(a.x, a.y) + lift),
          new THREE.Vector3(b.x, b.y, structuralZ(b.x, b.y) + lift), liftCentres, 1.9 * mToN)) {
          const a0 = toLocal(q0), b0 = toLocal(q1)
          if (deckEdgeOf(featureById.get(id)) === 'timber') {
            const l = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1, k = (mid.x - a0.x) * -(b0.y - a0.y) + (mid.y - a0.y) * (b0.x - a0.x) > 0 ? -1 : 1
            timberRail(structures, a0, b0, q0.z, q1.z, { x: (-(b0.y - a0.y) / l) * k, y: ((b0.x - a0.x) / l) * k })
          } else structures.handrail(a0, b0, q0.z, q1.z, HANDRAIL_H_M)
        }
      }
      return
    }

    // Edge faces down both sides. On the ground this is a kerb; held clear of
    // it, the same faces are the deck's fascia — see `deck-profile`.
    // The walls of a ramp up to a bridge are not here: see road-structures.
    // Nor has the road of an open cut any: the bed goes on beside it.
    const mx = (l0.x + l1.x + r0.x + r1.x) / 4, my = (l0.y + l1.y + r0.y + r1.y) / 4
    const faces = positions.length / 3
    if (!works || zoneAt(mx, my) !== 'open') for (const [e0, e1] of [[l0, l1], [r1, r0]] as const) {
      const z0 = structuralZ(e0.x, e0.y) + lift
      const z1 = structuralZ(e1.x, e1.y) + lift
      const b0 = z0 - drop
      const b1 = z1 - drop
      const c = side
      for (const [v, z] of [[e0, z0], [e1, z1], [e1, b1]] as const) {
        positions.push(v.x, v.y, z)
        colors.push(c[0], c[1], c[2])
      }
      for (const [v, z] of [[e0, z0], [e1, b1], [e0, b0]] as const) {
        positions.push(v.x, v.y, z)
        colors.push(c[0], c[1], c[2])
      }
    }
    // With the asphalt they belong to.
    routeFrom(faces, quad)

    if (deck.soffit) {
      // The underside, wound the opposite way so it faces down. Without it a
      // deck is transparent from below on the unlit path — and looking up at a
      // walkway from the street is most of how one is ever seen.
      const under = gain(tone, SIDE_SHADE * 0.85)
      const z = (v: THREE.Vector2): number => structuralZ(v.x, v.y) + lift - drop
      for (const tri of [[l0, r1, r0], [l0, l1, r1]] as const) {
        for (const v of tri) {
          positions.push(v.x, v.y, z(v))
          colors.push(under[0], under[1], under[2])
        }
      }
    }

    if (deck.parapet > 0) {
      if (opts.quality === 'detailed') {
        for (const [a, b] of [[l0, l1], [r1, r0]]) {
          for(const [p,q] of railingOutsideElevators(
            new THREE.Vector3(a.x,a.y,structuralZ(a.x,a.y)+lift),
            new THREE.Vector3(b.x,b.y,structuralZ(b.x,b.y)+lift),liftCentres,1.9*mToN)) {
            appendBridgeRailing(positions,colors,p,q,mToN,gain(tone,1.18))
          }
        }
        return
      }
      // A raised walkway without an edge does not read as a walkway, it reads
      // as a mistake. Drawn double-sided: at this width the inner face is as
      // visible as the outer one, and a single winding leaves it missing from
      // half the views.
      const rail = gain(tone, 1.18)
      const railIn = gain(tone, 0.92)
      // GIVEN REAL THICKNESS, not emitted twice in place.
      //
      // The first version drew each parapet as one quad wound both ways to make
      // it visible from inside and out. Two coincident coplanar faces is the
      // textbook z-fight, and it showed: the deck edge shimmered into a comb of
      // vertical stripes at any oblique angle. A slab a hand's width across
      // costs the same six triangles a double-sided plane would have, and it is
      // what a parapet is anyway.
      for (const [e0, e1, o0, o1] of [[l0, l1, r0, r1], [r1, r0, l1, l0]] as const) {
        const z0 = structuralZ(e0.x, e0.y) + lift
        const z1 = structuralZ(e1.x, e1.y) + lift
        // Inward, toward the opposite edge of this quad.
        const t = Math.min(0.45, deck.thickness / Math.max(1e-9, e0.distanceTo(o0)))
        const i0 = e0.clone().lerp(o0, t)
        const i1 = e1.clone().lerp(o1, t)
        const face = (
          a: THREE.Vector2, az: number, b: THREE.Vector2, bz: number,
          c: [number, number, number],
        ): void => {
          for (const [v, z] of [
            [a, az], [b, bz], [b, bz + deck.parapet],
            [a, az], [b, bz + deck.parapet], [a, az + deck.parapet],
          ] as const) {
            positions.push(v.x, v.y, z)
            colors.push(c[0], c[1], c[2])
          }
        }
        face(e0, z0, e1, z1, rail)          // outer
        face(i1, z1, i0, z0, railIn)        // inner, wound the other way
        // Coping, so the top is a surface rather than an open edge.
        for (const tri of [
          [[e0, z0], [e1, z1], [i1, z1]], [[e0, z0], [i1, z1], [i0, z0]],
        ] as const) {
          for (const [v, z] of tri) {
            positions.push(v.x, v.y, z + deck.parapet)
            colors.push(rail[0], rail[1], rail[2])
          }
        }
      }
    }
  }


  /** Quad with a tone per corner, draped on the ground. */
  function pushShaded(quad: THREE.Vector2[], tones: [number, number, number][]): void {
    if (buriedHere(quad)) return
    const from = positions.length / 3
    const idx = [[0, 1, 2], [0, 2, 3]] as const
    for (const tri of idx) {
      for (const i of tri) {
        const v = quad[i]
        positions.push(v.x, v.y, structuralZ(v.x, v.y) + lift)
        colors.push(tones[i][0], tones[i][1], tones[i][2])
      }
    }
    routeFrom(from, quad)
  }

  /**
   * Ways collected per CLASS, each solved as its own network once all are known.
   *
   * Two graphs, not one. A footway that dies on an avenue used to be a vertex of
   * that avenue: it split the carriageway in two and produced a three-armed node
   * whose outer arms are nearly antiparallel, which is precisely the wedge whose
   * border intersection lands hundreds of metres away — so a pavement joining a
   * street cost that street tens of metres of asphalt and a junction slab that
   * has no business existing. Pedestrian ways touch roads constantly and almost
   * never MERGE with them, so the honest model is two networks that overlap in
   * plan and share no topology at all.
   */
  /** The tone a way was given here, when it is not the one its tags ask for. */
  const toneOf = new Map<string, [number, number, number]>()
  const networkWays: Record<RoadClass, NetworkWay[]> =
    { vehicular: [], pedestrian: [], track: [] }

  /** Per-class grain, as vertex ranges into the merged geometry. */
  const roughBands: RoughnessBand[] = []
  /**
   * Grain overrides for the ways that say what they are made of.
   *
   * Collected separately and appended AFTER the per-class bands, because
   * `metricAttributes` lets a later band win: the class value is the guess for
   * everything, and a surveyed `surface` overrides just its own ribbon. On the
   * benchmark harbour that is 36 paving-stone ways against 40 asphalt ones —
   * close to half the paved ground, all of it wearing motorway grain.
   */
  const surfaceBands: RoughnessBand[] = []
  /** Vertices of floors cut along the ground, lit as the level places they are. */
  const levelFloors: Array<[number, number]> = []
  /** Upright faces laid out flat for the grain (vertex, metres east, metres north):
   *  read from straight above, theirs was one column of texels drawn into stripes. */
  const unfolded: number[] = []
  /**
   * Rings the triangulator refused.
   *
   * A plaza that fails to triangulate and a plaza nobody mapped look identical
   * on screen, and until this was counted there was no way to tell them apart —
   * `buildLinearLayer` returned only what it drew.
   */
  let dropped = 0
  /** Runs of vertices whose pattern follows something else than the map: kerbs. */
  const surfRuns: Array<{ start: number; uv: number[] }> = []
  const surfaceOf = new Map<string, number>()
  for (const f of features) {
    if (f.style.surface) surfaceOf.set(f.id, SURFACE_ROUGHNESS[f.style.surface])
  }

  // Walkways drawn across a square only to route over it are not paths
  // anybody can see — the square is one floor. See plaza-paving.
  const routing = kind === 'road' ? routingOverPaving(features) : null
  /** Figures laid into floors — see buildInlayMesh. Absolute frame, like `positions`. */
  const inlayPositions: number[] = []
  const inlayColors: number[] = []
  const groundCover = kind === 'road'
    ? features.filter((f) => (f.kind === 'green' || f.kind === 'water') && f.ring && !f.isSea)
    : []
  const wanted = pavedAreaOrder(
    features.filter((f) => f.kind === kind && f.ring && !routing?.has(f.id)).slice(0, MAX_LINEAR),
  )
  const trackRiseN = (ring: THREE.Vector2[]): number => {
    if (!works) return 0
    let rise = 0
    for (const p of ring) { const l = toLocal(p); rise = Math.max(rise, works.riseBesideM(l.x, l.y, 4)) }
    return rise * mToN
  }
  /** Squares, courts and car parks that lie on the ground. */
  const groundFloors: OsmFeature[] = []
  /** Where people cross: the kerb is lowered there. */
  const crossings: Array<{ line: THREE.Vector2[]; half: number }> = []
  /** A crossing is mapped from pavement to pavement; its paint is not. */
  const onAsphalt = (quad: ReadonlyArray<THREE.Vector2>): boolean => {
    if (!streets) return true
    // By its middle: the pavement is drawn over what of a stripe runs under it.
    const c = toLocal({ x: (quad[0].x + quad[2].x) / 2, y: (quad[0].y + quad[2].y) / 2 })
    return streets.onCarriageway(c.x, c.y)
  }
  /** Straight zebras on the ground: those side by side are painted as one. */
  const zebras: Array<CrossingAxis & { tone: [number, number, number] }> = []
  const paintZebras = function* (): Steps<void> {
    for (const [i, c] of joinCrossings(zebras).entries()) {
      if (!c) continue
      yield
      for (const quad of dashCentreline([toMap(c.a), toMap(c.b)], c.half * mToN, ZEBRA_STRIPE_M * mToN, ZEBRA_GAP_M * mToN)) {
        if (onAsphalt(quad)) pushQuad(quad, zebras[i].tone, PAINT_LIFT_M * mToN)
      }
    }
  }
  /** Paint lies on asphalt, so it waits until the asphalt has been laid. */
  const paintLater: Array<() => void> = []
  const addCrossing = (
    line: THREE.Vector2[], half: number, markings: CrossingMarkings, tone: [number, number, number],
    profile: ProfileSampler | null = null,
  ): void => {
    crossings.push({ line, half })
    paintLater.push(() => {
      activeProfile = profile
      const stripe = (quad: THREE.Vector2[]): void => {
        if (profile || onAsphalt(quad)) pushQuad(quad, tone, PAINT_LIFT_M * mToN)
      }
      if (markings === 'zebra') {
        const a = toLocal(line[0]), b = toLocal(line[line.length - 1])
        if (!profile && line.every((p) => segmentDistance(toLocal(p), a, b) < 0.4)) { zebras.push({ a, b, half: half / mToN, tone }); activeProfile = null; return }
        dashCentreline(line, half, ZEBRA_STRIPE_M * mToN, ZEBRA_GAP_M * mToN).forEach(stripe)
      } else {
        // `lines`, `dashes` and `dots` are NOT stripes across the path — they
        // mark its two long EDGES, which is a different drawing entirely.
        // Widths in NORMALIZED units, like `half`.
        const edge = (EDGE_LINE_M / 2) * mToN
        const [dash, gap] = markings === 'edges' ? [0, 0]
          : markings === 'dashes' ? [EDGE_DASH_M, EDGE_DASH_GAP_M] : [EDGE_DOT_M, EDGE_DOT_GAP_M]
        for (const side of [-1, 1]) {
          const rail = offsetCentreline(densifyFor(line), side * (half - edge))
          for (const quad of dash > 0
            ? dashAlong(rail, edge, dash * mToN, gap * mToN) : bufferCentreline(rail, edge)) stripe(quad)
        }
      }
      activeProfile = null
    })
  }
  const railFocus = new THREE.Vector2(linearOrigin.nx, linearOrigin.ny)
  // Under a roof the wire hangs from the roof: a mast there came out through it.
  const halls = kind === 'rail' ? hallTester(features) : null
  const roomOver = kind === 'rail' && opts.vertical ? roomUnderDecks(features, opts.vertical, mToN) : null
  const platformRings = kind !== 'rail' ? [] : features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform' && f.ring && f.ring.length >= 3)
    .map((f) => ({ id: f.id, structure: f.vertical?.structure ?? 'ground', test: ringTester(projectRing(f.style.clearRing ?? f.ring!)) }))
  /** Where each sleeper lies, for those that are dressed near the eye. */
  const sleepers: SleeperAt[] = []
  const railSegments = kind==='rail' ? wanted.filter(f=>f.style.railKind!=='platform' && f.vertical?.structure!=='tunnel').flatMap(f=>{
    const line=projectRing(f.ring!)
    return line.slice(1).map((b,i)=>({a:line[i],b,id:f.id}))
  }) : []
  /**
   * A wind rose set into the floor. Its own mesh, drawn after the whole road
   * layer: emission order inside one draw call did not hold it over its floor in
   * the app, and a separate render order always does.
   */
  const layRose = (f: OsmFeature, line: THREE.Vector2[], up: number): void => {
    const rose = f.style.inlay === 'compass' ? inlayCircle(line) : null
    if (!rose) return
    // Split to the floor's own grain: a 20 m point drawn as one flat triangle
    // sags under the relief between its corners, and the terrain paints it out.
    const maxEdge = PAVED_AREA_EDGE_M * 0.25 * mToN
    for (const t of compassRose(rose.cx, rose.cy, rose.r)) {
      for (const tri of splitTriangle(t.a, t.b, t.c, maxEdge)) {
        for (const v of tri) {
          inlayPositions.push(v.x, v.y, structuralZ(v.x, v.y) + up)
          inlayColors.push(t.tone[0], t.tone[1], t.tone[2])
        }
      }
    }
  }
  // Trams run in the street: there is no ballast on the asphalt, and none under a tram bridge's.
  const streetAt = kind === 'rail' ? carriagewayTest(features.filter((f) => f.kind === 'road' && f.ring && f.widthM !== undefined
    && f.style.roadClass === 'vehicular' && !f.style.crossing && (onBridge(f.id) || !f.vertical || f.vertical.structure === 'ground' || f.vertical.structure === 'covered'))
    .map((f) => ({ line: projectRing(f.ring!), half: f.widthM! / 2 * mToN })), 40 * mToN) : null
  // Tracks side by side share one bed: which ones is known when all have been seen (rail-viaduct).
  /** Tracks with a wire over them, and beams that hold it where tracks lie side by side (deck-masts). */
  const wired = new Set<string>(), gantries: Gantry[] = []
  const raisedTracks: ViaductTrack[] = [], gradeTracks: Array<{ id: string; pts: ViaductPoint[]; half: number; tone: [number, number, number] }> = []
  const bedPoints = (line: ReadonlyArray<THREE.Vector2>): ViaductPoint[] => line.map((p) => {
    const at = toLocal(p), l = activeProfile?.sample(p.x, p.y), ground = (l ? frame.zAtElevationM(l.groundM) : frame.groundZ(p.x, p.y)) / mToN
    return { x: at.x, y: at.y, z: (structuralZ(p.x, p.y) + lift) / mToN, groundZ: ground }
  })
  for (const f of wanted) {
    yield
    // A line below the street is drawn where its cutting is open and nowhere
    // else, which is for the profile to say. Without one there is no telling.
    if (kind === 'rail' && (f.vertical?.structure === 'tunnel' || (f.vertical?.layer ?? 0) < 0)
      && opts.vertical?.get(f.id)?.structure !== 'covered' && !(works && works.openOn.get(f.id)?.length)) continue
    const line = projectRing(f.style.clearRing ?? f.ring!)
    // SAULÓ. Barcelona's park paths are compacted granite sand — the warm,
    // pale ground of the Ciutadella, Montjuïc and every Eixample square — and
    // the generic compacted/gravel tones read as grey dirt beside it.
    const tone = (inBarcelona && (f.style.surface === 'compacted' || f.style.surface === 'gravel')
      ? SAULO_TONE : f.style.tone) ?? [0.14, 0.14, 0.15]
    // Rail, platforms, paved areas and crossings are emitted here and now, so
    // their profile has to be active for the whole of it.
    activeProfile = profileFor(f.id)

    if (f.widthM === undefined) {
      // Polygon interiors have no centreline profile. A tagged underground
      // concourse must not become a new paved square on the surface.
      if (f.vertical?.structure === 'tunnel') continue
      // A paved AREA — a square, an esplanade, a pedestrianised street. Same
      // fill as a platform and deliberately so, but flat on the ground and with
      // no painted edge: a plaza has no platform lip, and drawing one put a
      // white line around every square in the city.
      if (kind === 'road') {
        // On the ground it is one of the street's surfaces (streetsOnGround).
        const holds = opts.vertical?.get(f.id)?.structure
        if (holds === undefined || holds === 'ground' || holds === 'covered') {
          groundFloors.push(f)
          layRose(f, line, (ROAD_LIFT_M + KERB_HEIGHT_M) * mToN)
          count++
          continue
        }
        // A SQUARE IS NOT A LID. Triangulating the raw outline gives a fan
        // between the mapper's own corners, and a mapper spends corners on
        // shape, not on relief: measured on the benchmark harbour, the Passeig
        // del Trencaones is 4 589 m2 spanning 365 m carried by SEVEN vertices.
        // Over terrain that is one flat plate hanging across a third of a
        // kilometre of ground. Densifying the outline and splitting the
        // interior against the DEM is the same treatment every other ground
        // surface in the scene already gets — see buildSurfaceLayer — and it
        // costs nothing on the flat map, where `subdivideOnGround` returns the
        // triangle it was given.
        // Over relief, grow the floor a little so it OVERLAPS its neighbours.
        // Each floor is refined on its own budget, so two that share an edge do
        // not share its vertices and their edges sit at different heights: a
        // hairline crack to the terrain, seen at an angle. Overlap closes it;
        // on the flat map there is no crack and the outline stays exact.
        const outline = frame.hasTerrain
          ? outsetRing(line, PAVED_AREA_OUTSET_M * mToN, (x, y) => new THREE.Vector2(x, y))
          : line
        const dense = frame.densify(outline)
        const mapped = (f.holes ?? []).map(h=>frame.densify(projectRing(h)))
        // Gardens and basins set into the square are cut out of its floor, or
        // it paints them out — see islandsInFloor.
        const islands = islandsInFloor(f, groundCover).map(h=>frame.densify(projectRing(h)))
        const metric=(r:THREE.Vector2[])=>r.map(p=>new THREE.Vector2(p.x/mToN,p.y/mToN))
        const cut=(holes:THREE.Vector2[][]):number[][]|null=>{
          try { return THREE.ShapeUtils.triangulateShape(metric(dense),holes.map(metric)) }
          catch { return null }
        }
        let holes = [...mapped, ...islands]
        let faces: number[][] | null
        if(holes.length){
          faces=cut(holes)
          // An island that touches the outline can defeat the triangulator; the
          // floor without it beats no floor at all.
          if(!faces?.length && islands.length){ holes=mapped; faces=holes.length ? cut(holes) : triangulate(dense, mToN) }
          dense.push(...holes.flat())
        } else faces = triangulate(dense, mToN)
        if (!faces) { dropped++; continue }
        // Refined against the ground, within a budget. On the flat map
        // `hasTerrain` is false and this is the base triangulation, unchanged.
        // Along the ground's own triangles where they are known (ground-conform).
        const laid = frame.hasTerrain && opts.groundGrid
          ? yield* conformSteps(dense, faces, opts.groundGrid, { x: 0, y: 0 }, 1, dense.length + PAVED_AREA_LAID_POINTS) : null
        const refined = laid ?? (frame.hasTerrain
          ? subdivideMesh(
              dense.map((v) => ({ x: v.x, y: v.y })),
              faces.map((t) => [t[0], t[1], t[2]] as [number, number, number]),
              {
                maxEdgeM: PAVED_AREA_EDGE_M * mToN,
                maxPoints: dense.length + PAVED_AREA_SPARE_POINTS,
              },
            )
          : { points: dense.map((v) => ({ x: v.x, y: v.y })), faces })
        // `baseLift`, not `lift`: the class loop below raises `lift` per road
        // class, and an area must not inherit whichever class happened to run
        // last. Naming the constant here removes an ordering dependency that
        // would otherwise be invisible until somebody moved a loop.
        const areaZ = baseLift + PAVED_AREA_LIFT_M * mToN
        const areaStart = positions.length / 3
        for (const [i0, i1, i2] of refined.faces) {
          if(buriedHere([i0,i1,i2].map(i=>new THREE.Vector2(refined.points[i].x,refined.points[i].y)))) continue
          for (const idx of [i0, i1, i2]) {
            const v = refined.points[idx]
            const z = laid && !activeProfile && junctionZ === null
              ? frame.zAtElevationM(drawnGroundM(opts.groundGrid!, v.x, v.y)) : structuralZ(v.x, v.y)
            positions.push(v.x, v.y, z + areaZ)
            colors.push(tone[0], tone[1], tone[2])
          }
        }
        layRose(f, line, areaZ)
        // The floor's own material drives the shader's grain, as a way's does:
        // a square tagged `paving_stones` is laid in slabs, not poured like
        // tarmac. A pedestrian floor that says nothing is paved, the commonest
        // answer for a square by far.
        if (laid && !activeProfile) levelFloors.push([areaStart, positions.length / 3])
        const areaSurface = f.style.surface
          ?? (f.style.roadClass === 'pedestrian' && !f.style.court ? 'paving_stones' : undefined)
        if (areaSurface) {
          surfaceBands.push({ start: areaStart, end: positions.length / 3, value: SURFACE_ROUGHNESS[areaSurface] })
        }
        count++
        continue
      }

      // Part of a raised station, which has it at the height of its trains (elevated-station).
      if (f.style.raisedStation && opts.vertical) continue
      // A platform is a real polygon: fill it, slightly proud of the ballast.
      const faces = triangulate(line, mToN)
      if (!faces) { dropped++; continue }
      // A platform belongs to its track: beside a line on an embankment it is
      // up there with it.
      const rise = (f.style.platformTracks?.length === 0 ? 0 : platformRiseM(f.style.platformTracks, line, opts.vertical) ?? trackRiseN(line) / mToN) * mToN
      const platformLift = (f.style.platformHeightM ?? .55) * mToN + rise
      const raisedM = rise / mToN
      if (structures && works && raisedM > 1) {
        const ring = line.map(toLocal), z = structures.frame.groundZ
        const mean = ring.reduce((s, p) => s + frame.groundM(linearOrigin.nx + p.x * mToN, linearOrigin.ny + p.y * mToN), 0) / ring.length
        platformBase(structures, works, ring, faces, (p) => z(p.x, p.y) + lift + platformLift, mean + platformLift / mToN,
          ring.some((p) => works.bridgedBeside(p.x, p.y, 4)) && ring.every((p) => works.bridgedBeside(p.x, p.y, 4) || works.riseBesideM(p.x, p.y, 4) === 0))
      }
      // Drawn whole with the other platforms (platforms/), by the layer that has the raised ones.
      if (f.style.platformStrip && opts.quality === 'detailed' && opts.vertical) { count++; continue }
      const platformStart = positions.length / 3
      for (const [i0, i1, i2] of faces) {
        for (const idx of [i0, i1, i2]) {
          const v = line[idx]
          positions.push(v.x, v.y, structuralZ(v.x, v.y) + lift + platformLift)
          colors.push(tone[0], tone[1], tone[2])
        }
      }
      // The painted edge line. Nothing else says "platform" as immediately —
      // it is the one marking every station on earth has.
      const closed = [...line, line[0]]
      const out = THREE.ShapeUtils.area(line as THREE.Vector2[]) >= 0 ? 1 : -1
      if (!structures || raisedM <= 1) for (let i=1;i<closed.length;i++) {
        const a=closed[i-1], b=closed[i]
        const za=structuralZ(a.x,a.y)+lift, zb=structuralZ(b.x,b.y)+lift
        const vertices=[[a.x,a.y,za],[b.x,b.y,zb],[b.x,b.y,zb+platformLift],[a.x,a.y,za+platformLift]]
        // The grain is read from above: unfolded outwards, or an upright face is all stripes.
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, up = (platformLift / mToN) * out
        for(const j of [0,1,2,0,2,3]) {
          if (j > 1) unfolded.push(positions.length / 3, ((b.y - a.y) / l) * up, (-(b.x - a.x) / l) * up)
          const v=vertices[j]; positions.push(v[0],v[1],v[2]); colors.push(tone[0]*.72,tone[1]*.72,tone[2]*.72)
        }
      }
      const joined = (x: number, y: number): boolean => platformRings.some((r) => r.id !== f.id && r.structure === (f.vertical?.structure ?? 'ground') && r.test(x, y))
      // Coping stones at the edge, then the strip that warns whoever cannot see it.
      if (opts.quality === 'detailed') {
        for (const quad of platformEdgeStrips(line, mToN, 0, PLATFORM_COPING_M, joined)) pushQuad(quad, PLATFORM_COPING, platformLift + 0.02 * mToN)
        for (const quad of platformEdgeStrips(line, mToN, PLATFORM_COPING_M + 0.12, PLATFORM_COPING_M + 0.12 + PLATFORM_EDGE_M, joined)) pushQuad(quad, PLATFORM_EDGE, platformLift + 0.02 * mToN)
      } else for (const quad of platformEdgeStrips(line, mToN, 0, PLATFORM_EDGE_M, joined)) pushQuad(quad, PLATFORM_EDGE, platformLift + 0.02 * mToN)
      solidRanges.push([platformStart,positions.length/3])
      count++
      continue
    }

    const half = (f.widthM / 2) * mToN

    // A crossing is paint on somebody else's asphalt: no surface, no kerb, just
    // the stripes, laid a hair above the carriageway it belongs to.
    if (f.style.crossing) {
      addCrossing(line, half, f.style.crossingMarkings ?? 'zebra', tone)
      count++
      continue
    }

    // Carriageways are NOT drawn here. They go into the network builder below,
    // which recovers the shared nodes OSM gives us no ids for, splits the ways
    // at them and solves each junction as one surface. Drawing a road the moment
    // we see it is precisely what made forks, merges and roundabouts a pile of
    // overlapping rectangles: at that point we do not yet know what it meets.
    if (kind === 'road') {
      const cls = f.style.roadClass ?? 'vehicular'
      toneOf.set(f.id, tone)
      const surface = f.style.surface
      // A deck wears the asphalt of the street it carries on.
      const laid = cls === 'vehicular' && (surface === undefined || surface === 'asphalt') ? ASPHALT_TONE : tone
      networkWays[cls].push({
        id: f.id,
        sourceId: f.id,
        points: line,
        elevations: activeProfile ? line.map(p=>activeProfile!.sample(p.x,p.y).elevationM*mToN) : undefined,
        smooth: !f.style.accessKind,
        fast: cls === 'vehicular' && isFast(f),
        halfWidth: half,
        tone: laid,
        // Paint belongs to carriageways. A centre line down a footpath is the
        // clearest possible statement that nobody looked at what it is.
        centreLine: cls === 'vehicular' && f.widthM >= CENTRE_LINE_MIN_WIDTH_M,
        lanes: cls === 'vehicular' ? f.style.lanes : undefined,
        oneway: f.style.oneway,
        onewayReverse: f.style.onewayReverse,
        turnLanes: cls === 'vehicular' ? f.style.turnLanes : undefined,
        roundabout: f.style.roundabout,
      })
      continue
    }

    const railBridge = kind === 'rail' && f.vertical?.structure === 'bridge' && !onBridge(f.id)
    // A railway viaduct needs a closed structural section, not a floating
    // 18 cm ballast sheet. Depth is an illustrative fallback, not a survey.
    const drop = (railBridge ? 1.1 : SIDE_DROP_M[kind]) * mToN
    const level = f.vertical?.structure ?? 'ground'
    const underRoof = halls && (level === 'ground' || level === 'covered') ? halls : null
    const wire = f.style.overheadWire && (underRoof || roomOver) ? (x: number, y: number): boolean | number => !underRoof?.(x, y) && (roomOver?.(f.id, x, y) ?? true) : f.style.overheadWire
    const runs = streetAt && f.style.railKind !== 'platform' && (onBridge(f.id) || level === 'ground' || level === 'covered')
      ? trackRuns(line, onBridge(f.id) ? () => true : streetAt, 2 * mToN) : [{ street: false, line }]
    for (const run of runs) {
    const draped = densifyFor(run.line)
    if (run.street) {
      appendRailDetail(positions, colors, draped, mToN, (x, y) => structuralZ(x, y) + STREET_RAIL_LIFT_M * mToN,
        f.style.railGaugeM ?? 1.435, opts.quality === 'detailed', opts.anchorLon === undefined ? undefined : railFocus, wire, true)
      continue
    }
    const shared = railBridge && !!structures && !!works
    if (kind === 'rail' && (f.style.overheadWire ?? f.style.electrified)) wired.add(f.id)
    if (shared) raisedTracks.push({ id: f.id, pts: bedPoints(draped), ballast: f.style.railSystem === 'rail' })
    else if (kind === 'rail') gradeTracks.push({ id: f.id, pts: bedPoints(draped), half: f.widthM / 2, tone })
    if (!shared) for (const quad of bufferCentreline(draped, half)) pushSurfaceQuad(quad, tone, drop,
      { soffit: railBridge, parapet: 0, thickness: 0 })
    // Corners: a buffered polyline leaves a wedge open on the outside of every
    // turn. Rail alignments have long radii, so a per-segment buffer plus these
    // wedges is enough; roads go through the mitred path instead.
    if (!shared) for (const tri of centrelineJoins(draped, half)) {
      pushShaded(
        [tri[0], tri[1], tri[2], tri[0]],
        [tone, tone, tone, tone],
      )
    }

    // Rails on top of the ballast: two thin steel ribbons. This is what makes a
    // corridor read as "railway" rather than "grey path" from any distance.
    if (kind === 'rail' && f.style.railKind !== 'platform') {
      for (const run of zoneRuns(draped)) {
        if (run.zone === 'hidden') continue
        const railStart = positions.length / 3
        appendRailDetail(positions,colors,run.line,mToN,(x,y)=>structuralZ(x,y)+lift,
          f.style.railGaugeM ?? 1.435,opts.quality==='detailed',opts.anchorLon===undefined?undefined:railFocus,wire,false,
          run.zone === 'open' ? undefined : (x, y, z, yaw) => { sleepers.push({ x: x - linearOrigin.nx, y: y - linearOrigin.ny, z, yaw, gauge: f.style.railGaugeM ?? 1.435, stone: f.style.railSystem === 'rail' }) })
        ;(run.zone === 'open' ? openRanges : run.zone === 'raised' ? raisedRanges : solidRanges).push([railStart, positions.length / 3])
      }
    }
    }
    if (kind === 'rail' && (f.style.overheadWire ?? f.style.electrified) && masts.length < MAX_MASTS) {
      for (const at of mastPoints(line, MAST_SPACING_M * mToN, MAST_OFFSET_M * mToN)) {
        if (masts.length >= MAX_MASTS) break
        // No floating mast foundations outside a narrow mapped viaduct.
        // Cantilever brackets require geometry we do not have in these tags.
        const mastLevel = activeProfile?.sample(at.at.x, at.at.y)
        const elevatedMast = railBridge || (mastLevel !== undefined
          && mastLevel.elevationM - mastLevel.groundM > 0.5)
        if (elevatedMast && f.widthM / 2 < MAST_OFFSET_M + 0.35) continue
        // Side poles cannot stand inside an adjacent track's loading envelope.
        // Dense station yards need surveyed gantries, not a pole through a train.
        const blocked=underRoof?.(at.at.x,at.at.y) || (roomOver && roomOver(f.id,at.at.x,at.at.y)!==true) || railSegments.some(s=>{
          if(s.id===f.id)return false
          const dx=s.b.x-s.a.x,dy=s.b.y-s.a.y,l2=dx*dx+dy*dy
          const t=l2?Math.max(0,Math.min(1,((at.at.x-s.a.x)*dx+(at.at.y-s.a.y)*dy)/l2)):0
          return Math.hypot(at.at.x-s.a.x-dx*t,at.at.y-s.a.y-dy*t)<1.9*mToN
        })
        if(!blocked) masts.push({...at,z:structuralZ(at.at.x,at.at.y)+lift})
      }
    }
    count++
  }

  if (kind === 'rail' && structures && works) {
    yield
    const inStation = stationTester(features, (p) => { const n = latLonToNormalized(p.lat, p.lon); return toLocal({ x: n.nx, y: n.ny }) })
    appendRailViaducts(structures, raisedTracks, (p, z, id) => !works.under(p.x, p.y, frame.anchorElevationM + z, 1.2, id), inStation)
    if (opts.quality === 'detailed') {
      yield
      const up = planDeckMasts(raisedTracks, wired, inStation), down = planDeckMasts(gradeTracks, wired, inStation, false)
      const open = (p: { x: number; y: number }): boolean => { const X = linearOrigin.nx + p.x * mToN, Y = linearOrigin.ny + p.y * mToN; return !halls?.(X, Y) }
      gantries.push(...up.gantries.filter(open), ...down.gantries.filter(open))
      for (const m of up.masts) if (masts.length < MAX_MASTS && open(m)) masts.push({ at: new THREE.Vector2(linearOrigin.nx + m.x * mToN, linearOrigin.ny + m.y * mToN), yaw: m.yaw, z: m.z * mToN, reach: m.reach })
    }
  }
  // The ballast of a throat runs on from track to track.
  if (gradeTracks.length > 1) {
    const field = new TrackField(gradeTracks), toN = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(linearOrigin.nx + x * mToN, linearOrigin.ny + y * mToN)
    for (const t of gradeTracks) {
      yield
      activeProfile = profileFor(t.id)
      const secs = trackSides(t, field, t.half, BALLAST_JOIN_M, 6)
      for (let i = 1; i < secs.length; i++) for (const s of [1, -1]) {
        const a = secs[i - 1], b = secs[i], ea = s > 0 ? a.left : a.right, eb = s > 0 ? b.left : b.right
        if ((s > 0 ? a.freeLeft || b.freeLeft : a.freeRight || b.freeRight) || Math.max(ea, eb) <= t.half + 0.02) continue
        const P = (p: typeof a, d: number): THREE.Vector2 => toN(p.x - p.uy * d * s, p.y + p.ux * d * s), from = t.half - 0.05
        const q = [P(a, from), P(b, from), P(b, Math.max(from, eb)), P(a, Math.max(from, ea))]
        pushQuad(s > 0 ? q : q.reverse(), t.tone, 0)
      }
    }
    activeProfile = null
  }

  // One network per class, each with its own kerb, its own paint and its own
  // Alignment traces belong to the schematic view only. In detailed 3D a
  // tunnel must not paint a fictitious road across the surface park or plaza.
  const pushTunnelTrace = (
    a: THREE.Vector2, b: THREE.Vector2, halfWidth: number,
    tone: [number, number, number],
  ): void => {
    const half = halfWidth * TUNNEL_TRACE_FRACTION
    if (!(half > 0)) return
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len < 1e-12) return
    const nx = (-dy / len) * half
    const ny = (dx / len) * half
    const muted = gain(tone, TUNNEL_TRACE_GAIN)
    const quad = [
      new THREE.Vector2(a.x + nx, a.y + ny),
      new THREE.Vector2(b.x + nx, b.y + ny),
      new THREE.Vector2(b.x - nx, b.y - ny),
      new THREE.Vector2(a.x - nx, a.y - ny),
    ]
    // ON THE GROUND, not on the alignment. `structuralZ` follows a tunnel DOWN
    // — that is its job — and a trace at the invert is six metres inside the
    // hillside, invisible, which is precisely the nothing this replaces. The
    // trace marks where the road passes beneath you, so it belongs at your feet.
    //
    // Straight to the vertex arrays because `pushQuad` and `pushSurfaceQuad`
    // both refuse anything buried, which is the whole reason this exists.
    for (const [p0, p1, p2] of [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]] as const) {
      for (const v of [p0, p1, p2]) {
        positions.push(v.x, v.y, groundOnlyZ(v.x, v.y) + lift)
        colors.push(muted[0], muted[1], muted[2])
      }
    }
  }

  const nets: Partial<Record<RoadClass, RoadNetwork>> = {}
  const tests: Partial<Record<RoadClass, GroundTest>> = {}
  /** Metres from the anchor, east and north: what the street modules work in. */
  const streetOrigin = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  const toMap = (p: P2): THREE.Vector2 =>
    new THREE.Vector2(p.x * mToN + streetOrigin.nx, p.y * mToN + streetOrigin.ny)
  const drawnZ = (x: number, y: number): number => bridgeZ(x, y) ?? frame.zAtElevationM(drawnM(x, y))

  const localGroundM = (x: number, y: number): number => {
    const nx = x * mToN + streetOrigin.nx, ny = y * mToN + streetOrigin.ny
    const m = drawnM(nx, ny)
    return Number.isFinite(m) ? m : frame.anchorElevationM
  }
  /** Level of a street, metres: the ground, or the bridge that carries it. */
  const streetM = bridges.list.length ? (x: number, y: number): number => {
    const l = bridges.at(x, y)?.levelM({ x, y })
    return l ? l.groundM + l.riseM : localGroundM(x, y)
  } : localGroundM
  /** Close enough to see every fold of the drawn ground, metres: on a slope a third of a cell hid 20 cm. */
  const groundSampleM = opts.groundGrid?.near
    ? opts.groundGrid.sizeN / opts.groundGrid.grid / opts.groundGrid.near.n / mToN / 1.5
    : Math.max(0.7, frame.stepN / mToN / 5)

  /** Every opening of the ground, the railway's too (worked out once, kept for its layer). */
  const openings = kind === 'road' && works
    ? [...works.cuts, ...((yield* sceneEarthworksSteps(features, opts, 'rail'))?.cuts ?? [])] : []

  const nearBridge = (ring: ReadonlyArray<P2>): boolean => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    return bridges.near(x0, y0, x1, y1)
  }

  /** Lay flat pieces on the ground, `liftM` above it, in one tone. */
  const pushSurface = function* (
    polygons: ReadonlyArray<SurfacePolygon>, tone: [number, number, number], liftM: number, rough: number,
  ): Steps<void> {
    const start = positions.length / 3
    const z0 = liftM * mToN
    let work = 0
    // The lid hides what hangs over a cutting from above, not from inside it.
    for (const polygon of yield* outsideCutsSteps(polygons, openings)) {
      const tri = triangulateSurface(polygon)
      if (!tri) { dropped++; continue }
      const deck = bridges.list.length > 0 && nearBridge(polygon.outer)
      const draped = frame.hasTerrain || deck
        ? yield* drapeSteps(tri.points, tri.faces, { heightM: deck ? streetM : bankGround(localGroundM, waterEdge, polygon.outer), toleranceM: DRAPE_TOLERANCE_M, sample: groundSampleM })
        : null
      const faces = draped?.faces ?? tri.faces
      const at = (draped?.points ?? tri.points).map((p, i) => {
        const v = toMap(p)
        const z = (deck ? bridgeZ(v.x, v.y) : null) ?? frame.zAtElevationM(draped ? draped.heights[i] : localGroundM(p.x, p.y))
        return { x: v.x, y: v.y, z: z + z0 }
      })
      for (const [i, j, k] of faces) {
        const a = at[i], b = at[j], c = at[k]
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
        colors.push(tone[0], tone[1], tone[2], tone[0], tone[1], tone[2], tone[0], tone[1], tone[2])
      }
      work += faces.length
      if (work > SURFACE_TRIANGLES_PER_STEP) { work = 0; yield }
    }
    const end = positions.length / 3
    if (end === start) return
    levelFloors.push([start, end])
    surfaceBands.push({ start, end, value: rough })
  }

  const onGroundAt = (cls: RoadClass, sourceId: string, at: P2): boolean => {
    const test = tests[cls]
    return !!test && (spansOf.get(sourceId) ?? []).some((s) => test.at(s, at.x, at.y))
  }
  const spansOf = new Map<string, RoadSpan[]>()

  /**
   * Is a street built up on either side? Asked where nobody tagged a pavement:
   * a street between façades has one, a road between fields does not.
   */
  const builtUp = function* (): Steps<(span: RoadSpan) => boolean> {
    const cell = 25 * mToN
    const taken = new Set<string>()
    let read = 0
    for (const f of features) {
      if (f.kind !== 'building' || !f.ring) continue
      if (++read % 400 === 0) yield
      for (const p of f.ring) {
        const { nx, ny } = latLonToNormalized(p.lat, p.lon)
        taken.add(`${Math.floor(nx / cell)}:${Math.floor(ny / cell)}`)
      }
    }
    return (span) => {
      let hits = 0, asked = 0
      for (let i = 0; i < span.centre.length - 1; i++) {
        const a = span.centre[i], b = span.centre[i + 1]
        const n = Math.max(1, Math.round(a.distanceTo(b) / cell))
        for (let k = 0; k < n; k++) {
          const x = a.x + ((b.x - a.x) * (k + 0.5)) / n, y = a.y + ((b.y - a.y) * (k + 0.5)) / n
          const ix = Math.floor(x / cell), iy = Math.floor(y / cell)
          asked++
          let near = false
          for (let dx = -1; dx <= 1 && !near; dx++) for (let dy = -1; dy <= 1; dy++) {
            if (taken.has(`${ix + dx}:${iy + dy}`)) { near = true; break }
          }
          if (near) hits++
        }
      }
      return hits * 2 >= asked
    }
  }

  /** Join what lies on the ground into surfaces, and lay the ones people drive on. */
  const streetsOnGround = function* (): Steps<StreetSurfaces> {
    const spans: SurfaceSpan[] = []
    const pavement: Array<{ ring: P2[]; firm: boolean }> = []
    /** Pavements wait until every kerb is known: they are measured up to them. */
    const measure: Array<{ centre: P2[]; left: PavementSide | null; right: PavementSide | null; firm: boolean }> = []
    const walks: SurfaceStrip[] = []
    const caps: Array<{ at: P2; radius: number }> = []
    const walkCaps: Array<{ at: P2; radius: number; key: string }> = []
    const looks = new Map<string, { tone: [number, number, number]; rough: number }>()
    const overPavement = new Set<string>()
    const inTown = yield* builtUp()
    yield
    const toStrip = (r: { centre: ReadonlyArray<P2>; halfWidths: ReadonlyArray<number> }): { centre: P2[]; halfWidths: number[] } =>
      ({ centre: r.centre.map(toLocal), halfWidths: r.halfWidths.map((h) => h / mToN) })

    for (const cls of ROAD_CLASSES) {
      const net = nets[cls], test = tests[cls]
      if (!net || !test) continue
      if (cls === 'vehicular') net.spans = yield* clearSpans(net, test)
      for (const span of net.spans) {
        const list = spansOf.get(span.sourceId)
        if (list) list.push(span)
        else spansOf.set(span.sourceId, [span])
      }
      const keyOf = (id: string): string => {
        const st = featureById.get(id)?.style
        const surface = st?.surface
        // A paved path is the pavement's own stone, whatever number its tag has.
        const paved = cls === 'pedestrian' && st && st.highway !== 'cycleway'
          && (surface ? PAVED_WALKS.has(surface) : st.highway === 'pedestrian') ? floorLook(st) : null
        const tone = paved?.tone ?? toneOf.get(id) ?? st?.tone ?? ASPHALT_TONE
        if (cls === 'vehicular' && (surface === undefined || surface === 'asphalt')) return ''
        const key = `${cls}:${surface ?? st?.highway ?? ''}:${tone.join()}`
        if (!looks.has(key)) {
          looks.set(key, { tone, rough: surface ? SURFACE_ROUGHNESS[surface] : ROAD_CLASS_ROUGHNESS[cls] })
          if (st?.highway === 'cycleway' || cls === 'track') overPavement.add(key)
        }
        return key
      }
      // Setts end where the asphalt street they run into begins, not in the
      // middle of the junction; through a node they go on in, they stay.
      const met = new Map<string, string[]>()
      const nodeKey = (p: THREE.Vector2): string => `${Math.round(p.x / mToN)}:${Math.round(p.y / mToN)}`
      if (cls === 'vehicular') for (const s of net.spans) {
        for (const p of [s.centre[0], s.centre[s.centre.length - 1]]) {
          const k = nodeKey(p), list = met.get(k)
          if (list) list.push(keyOf(s.sourceId))
          else met.set(k, [keyOf(s.sourceId)])
        }
      }
      const endsAt = (p: THREE.Vector2, key: string): boolean => {
        const list = met.get(nodeKey(p)) ?? []
        return list.length > 1 && list.filter((k) => k === key).length < 2
      }
      const plain = met.size ? net.spans.filter((s) => keyOf(s.sourceId) === '').map(toStrip) : []
      for (const span of net.spans) {
        yield
        const st = featureById.get(span.sourceId)?.style
        if (st?.accessKind) continue
        activeProfile = test.profileOf(span)
        const runs = groundRuns(span, test, cutsFor)
        activeProfile = null
        const side = st?.sidewalk
        const town = side !== undefined && (inBarcelona || inTown(span))
        const reachOf = (width: number, half: number): PavementSide => ({
          from: half,
          // In a town even a street without a pavement has a kerb to it.
          width: Math.max(width, town ? KERB_VERGE_M : 0),
          reach: width > 0 && town ? width + PAVEMENT_STRETCH_M : Math.max(width, KERB_VERGE_M),
        })
        for (const run of runs) {
          const strip = toStrip(run)
          if (cls === 'vehicular') {
            const key = keyOf(span.sourceId), a = span.centre[0], b = span.centre[span.centre.length - 1]
            const at = (p: P2, q: P2): boolean => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 1e-3 * mToN
            const inset: [number, number] | undefined = key ? [
              at(run.centre[0], a) && endsAt(a, key) ? Math.max(span.trimStart / mToN, endInset(strip, true, plain)) : 0,
              at(run.centre[run.centre.length - 1], b) && endsAt(b, key) ? Math.max(span.trimEnd / mToN, endInset(strip, false, plain)) : 0,
            ] : undefined
            spans.push({ ...strip, ring: st?.roundabout, key, inset })
            if (side && !onBridge(span.sourceId) && (town || (side.stated && side.left + side.right > 0))) {
              const half = Math.max(...strip.halfWidths)
              measure.push({ centre: strip.centre, left: reachOf(side.left, half), right: reachOf(side.right, half), firm: side.stated })
            }
          } else if (st?.sidewalkWay) {
            // A deck is pavement from edge to edge: see below.
            if (onBridge(span.sourceId)) continue
            const half = Math.max(...strip.halfWidths)
            const walk: PavementSide = {
              from: 0, width: half, reach: half + PAVEMENT_STRETCH_M, kerbReach: inTown(span) ? half + KERB_STRETCH_M : undefined,
            }
            measure.push({ centre: strip.centre, left: walk, right: walk, firm: true })
          }
          else walks.push({ ...strip, key: keyOf(span.sourceId) })
        }
      }
      for (const cap of groundCaps(net.caps, (id, at) => onGroundAt(cls, id, at))) {
        const c = { at: toLocal(cap.at), radius: cap.radius / mToN }
        if (cls === 'vehicular') { caps.push(c); continue }
        const walk = cap.sourceIds.find((id) => {
          const st = featureById.get(id)?.style
          return !st?.sidewalkWay && !st?.accessKind
        })
        if (walk) walkCaps.push({ ...c, key: keyOf(walk) })
      }
    }
    const localRings = function* (list: ReadonlyArray<OsmFeature>): Steps<P2[][]> {
      const out: P2[][] = []
      for (const f of list) {
        out.push(projectRing(f.ring!).map(toLocal))
        if (out.length % 400 === 0) yield
      }
      yield
      return out
    }
    const soft = yield* localRings(features.filter((f) => f.ring && !f.isSea && (f.kind === 'green' || f.kind === 'water' || f.kind === 'sand')))
    pavingAngle = mainDirection(spans.map((s) => s.centre))
    const metric = (rings: ReadonlyArray<ReadonlyArray<P2>>): FootprintIndex => buildFootprintIndex(rings, 50)
    const floors: SurfaceFloor[] = []
    for (const f of groundFloors) {
      const look = floorLook(f.style, inBarcelona)
      floorLooks.set(look.key, look)
      // Gardens and basins set into a square are cut out of its floor, or it
      // paints them out: see islandsInFloor.
      const holes = [...f.holes ?? [], ...islandsInFloor(f, groundCover)].map((h) => projectRing(h).map(toLocal))
      floors.push({ outer: projectRing(f.ring!).map(toLocal), holes, key: look.key, flat: look.flat, framed: look.framed })
      if (floors.length % 50 === 0) yield
    }
    const walls = metric(yield* localRings(features.filter((f) => f.kind === 'building' && f.ring && (f.height.minHeightM ?? 0) <= 2)))
    yield
    const edges: P2[][] = []
    for (let i = 0; i < spans.length; i++) {
      if (i % 200 === 199) yield
      edges.push(...stripRings(spans[i].centre, spans[i].halfWidths))
    }
    yield
    const kerbs = metric(edges)
    yield
    // A one-way street cannot end a car's length short of the next: the way was
    // drawn that short, so the asphalt goes on.
    const missing: P2[][] = []
    for (const span of nets.vehicular?.spans ?? []) {
      if (!featureById.get(span.sourceId)?.style.oneway || !tests.vehicular!.whole(span)) continue
      const c = span.centre, last = c.length - 1
      for (const [arms, tip, back, half] of [[span.armsStart, c[0], c[1], span.halfWidths[0]], [span.armsEnd, c[last], c[last - 1], span.halfWidths[last]]] as const) {
        if (arms !== 1) continue
        const p = toLocal(tip), q = toLocal(back), l = Math.hypot(p.x - q.x, p.y - q.y) || 1, h = half / mToN
        const d = { x: (p.x - q.x) / l, y: (p.y - q.y) / l }
        const gap = reachTo(kerbs, { x: p.x + d.x * 0.1, y: p.y + d.y * 0.1 }, d, SHORT_WAY_M)
        if (gap === Infinity) continue
        const at = (u: number, v: number): { x: number; y: number } => ({ x: p.x + d.x * u - d.y * v, y: p.y + d.y * u + d.x * v })
        missing.push([at(-0.2, -h), at(gap + 0.5, -h), at(gap + 0.5, h), at(-0.2, h)])
      }
    }
    const gardens = metric(soft)
    yield
    const asMapped = (side: PavementSide | null): PavementSide | null => side && { from: side.from, width: side.width, reach: 0 }
    for (const m of measure) {
      yield
      // Only the width somebody stated holds against a garden; what it was
      // stretched by gives way, or it would pave the grass beside the kerb.
      const xs = m.centre.map((p) => p.x), ys = m.centre.map((p) => p.y), by = 15
      const split = m.firm && gardens.query(Math.min(...xs) - by, Math.min(...ys) - by, Math.max(...xs) + by, Math.max(...ys) + by).length > 0
      if (split) for (const ring of pavementRings(m.centre, asMapped(m.left), asMapped(m.right), walls, kerbs)) pavement.push({ ring, firm: true })
      for (const ring of pavementRings(m.centre, m.left, m.right, walls, kerbs)) pavement.push({ ring, firm: m.firm && !split })
    }
    for (const stop of yield* busPlansFor(features, opts.anchorLat, opts.anchorLon ?? 0, mToN)) { const ring = stopPavement(stop); if (ring) pavement.push({ ring, firm: true }) }
    // On the ground or on a deck: a gore is found the same way, and laid below.
    const fast: GoreRoad[] = [], fastAt: number[] = []
    ;(nets.vehicular?.spans ?? []).forEach((span, i) => {
      const st = featureById.get(span.sourceId)?.style
      if (!st?.highway || (!st.link && !EDGE_LINED.has(st.highway))) return
      fast.push({ ...toStrip(span), link: !!st.link, fast: isFast(featureById.get(span.sourceId)) }); fastAt.push(i)
    })
    gores = findGores(fast).map((g) => ({ ...g, roads: [fastAt[g.roads[0]], fastAt[g.roads[1]]], lanes: g.lanes.map((l) => ({ ...l, roads: l.roads.map((r) => fastAt[r]) })) }))
    const flat = gores.filter((g) => g.roads.every((r) => tests.vehicular!.whole(nets.vehicular!.spans[r])))
    yield
    // Whatever of a bridge is not asphalt is its pavement, and tracks lie in the asphalt.
    const tracks: P2[][] = []
    for (const b of bridges.list) {
      pavement.push({ ring: b.deck, firm: true })
      if (b.rails) for (const id of b.ways) {
        const f = featureById.get(id)
        if (f?.kind !== 'rail' || !f.ring || !f.widthM) continue
        const line = projectRing(f.ring).map(toLocal)
        tracks.push(...stripRings(line, line.map(() => f.widthM! / 2 + 0.6)))
      }
    }
    drops = laneDropTapers((nets.vehicular?.spans ?? []).map((span) => ({ ...toStrip(span), fast: isFast(featureById.get(span.sourceId)) })))
    // The ones on a deck are the deck's.
    const down = (road: number, p: P2): boolean => { const v = toMap(p); return tests.vehicular!.at(nets.vehicular!.spans[road], v.x, v.y) }
    const tapers = [...drops.flatMap((d) => dropWhere(d, (p) => down(d.span, p))),
      ...gores.flatMap(({ lanes }) => lanes.flatMap((l) => dropWhere(l, (p, i) => down(l.roads[i], p))))].map((d) => d.ring)
    yield
    const surfaces = yield* (opts.joinStreets ?? streetSurfaceSteps)({ spans, caps, patches: [...flat.map((g) => g.outline), ...tapers, ...missing, ...tracks, ...terminalAprons(features, (p) => toLocal(projectRing([p])[0]))], pavement, walks, walkCaps, overPavement, soft, floors })
    streetSoft = soft
    if (frame.hasTerrain) waterEdge = metric(yield* localRings(features.filter((f) => f.ring && !f.isSea && f.kind === 'water')))
    streetLooks = looks
    for (const c of surfaces.carriageway) {
      const look = looks.get(c.key)
      yield* pushSurface(c.polygons, look?.tone ?? ASPHALT_TONE, ROAD_LIFT_M, look?.rough ?? ROAD_CLASS_ROUGHNESS.vehicular)
    }
    for (const c of surfaces.floors) {
      const look = floorLooks.get(c.key)
      if (look?.flat) yield* pushSurface(c.polygons, look.tone, ROAD_LIFT_M, look.rough)
    }
    return surfaces
  }
  let streetSoft: P2[][] = []
  /** The mapped water, to know which paving ends at it. */
  let waterEdge = buildFootprintIndex([], 50)
  const floorLooks = new Map<string, FloorLook>()
  let gores: FoundGore[] = []
  let drops: LaneDrop[] = []
  /** Slabs are laid along the streets of the place, not along the meridian. */
  let pavingAngle = 0
  let streetLooks = new Map<string, { tone: [number, number, number]; rough: number }>()

  /**
   * Where a street runs above the next one its pavement ends over lower ground:
   * a low wall closes it, or it was a shelf with nothing under it.
   */
  const pushWalls = (p: SurfacePolygon, s: StreetSurfaces, liftM: number, tone: [number, number, number]): void => {
    const grid = opts.groundGrid!
    for (const ring of [p.outer, ...p.holes]) {
      let area = 0
      ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; area += a.x * b.y - b.x * a.y })
      // The paving on the left of the walk, whichever way the ring runs.
      const turn = (area > 0) === (ring === p.outer)
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length, a = ring[turn ? i : j], b = ring[turn ? j : i], len = Math.hypot(b.x - a.x, b.y - a.y)
        if (len < 0.05) continue
        // Cut by a work tile, not by an edge of the pavement.
        const seam = (u: number, v: number): boolean => Math.abs(u - v) < 2e-3 && Math.abs(u - Math.round(u / 100) * 100) < 2e-3
        if (seam(a.x, b.x) || seam(a.y, b.y)) continue
        const nx = (b.y - a.y) / len, ny = -(b.x - a.x) / len
        const n = Math.ceil(len / 2.5), at = Array.from({ length: n + 1 }, (_, k) => {
          const x = a.x + ((b.x - a.x) * k) / n, y = a.y + ((b.y - a.y) * k) / n, v = toMap({ x, y })
          let foot = drawnGroundM(grid, v.x, v.y)
          // Beside a carriageway it stands on the asphalt, not on the ground kept under it.
          for (const o of [0.4, 1.2]) {
            const q = { x: x + nx * o, y: y + ny * o }, w = toMap(q)
            if (s.onCarriageway(q.x, q.y)) foot = Math.max(foot, drawnM(w.x, w.y) + ROAD_LIFT_M + 0.1)
          }
          return { v, x, y, top: drawnM(v.x, v.y), foot }
        })
        for (let k = 0; k < n; k++) {
          const c = at[k], d = at[k + 1]
          if (Math.max(c.top - c.foot, d.top - d.foot) < WALL_FROM_M) continue
          const zt = (q: typeof c): number => frame.zAtElevationM(q.top) + liftM * mToN
          const zb = (q: typeof c): number => frame.zAtElevationM(q.foot) - 0.1 * mToN
          for (const [q, up] of [[c, 0], [d, 0], [d, 1], [c, 0], [d, 1], [c, 1]] as const) {
            if (up) unfolded.push(positions.length / 3, -nx * (q.top - q.foot + liftM), -ny * (q.top - q.foot + liftM))
            positions.push(q.v.x, q.v.y, up ? zt(q) : zb(q))
            colors.push(tone[0], tone[1], tone[2])
          }
        }
      }
    }
  }

  /**
   * What stands at the edge of the asphalt, in the order a painter needs: this
   * layer writes no depth, so a kerb's face goes before the pavement behind it,
   * which covers it from the side it cannot be seen from.
   */
  const pushKerbsAndPavement = function* (s: StreetSurfaces): Steps<void> {
    const near = crossingGrid(crossingAxes())
    const islands = islandSurfaces(s.kerbs, streetSoft)
    yield
    const runs: KerbRun[] = []
    let worked = 0
    for (const k of s.kerbs) {
      runs.push(...kerbRuns(k, near))
      if ((worked += k.points.length) > 1000) { worked = 0; yield }
    }
    yield
    const face = gain(KERB_TONE, KERB_FACE_SHADE)
    let kerbUv: number[] = []
    // `s0`, `s1`: metres along the kerb, so that its stones are laid along it.
    const strip = (
      a: P2, b: P2, c: P2, d: P2, za: number, zb: number, zc: number, zd: number, tone: [number, number, number], s0: number, s1: number,
    ): void => {
      const A = toMap(a), B = toMap(b), C = toMap(c), D = toMap(d)
      // Cut where the ground bends, like the paint beside it.
      const ts = [0, ...cutsFor(A, B), 1]
      for (let i = 0; i < ts.length - 1; i++) {
        const [t, u] = [ts[i], ts[i + 1]]
        const v = [[D, C, t, zd, zc], [D, C, u, zd, zc], [A, B, u, za, zb], [A, B, t, za, zb]] as const
        const q = v.map(([p, r, k, zp, zr]) => {
          const x = p.x + (r.x - p.x) * k, y = p.y + (r.y - p.y) * k
          return [x, y, drawnZ(x, y) + (ROAD_LIFT_M + zp + (zr - zp) * k) * mToN, s0 + (s1 - s0) * k] as const
        })
        for (const m of [0, 1, 2, 0, 2, 3]) {
          positions.push(q[m][0], q[m][1], q[m][2])
          kerbUv.push(q[m][3], m < 2 ? KERB_STONE_M : 0)
          colors.push(tone[0], tone[1], tone[2])
        }
      }
    }
    // A kerb over a cutting is nobody's: the wall's coping stands there.
    const hangs = (a: P2, b: P2): boolean => !!works?.cuts.length && works.cutAt((a.x + b.x) / 2, (a.y + b.y) / 2) !== null
    const stones = (from: number): void => {
      surfaceBands.push({ start: from, end: positions.length / 3, value: GROUND_CODE.kerb })
      surfRuns.push({ start: from, uv: kerbUv })
      kerbUv = []
    }
    const along = runs.map((r) => {
      const at = [0]
      for (let i = 1; i < r.edge.length; i++) at.push(at[i - 1] + Math.hypot(r.edge[i].x - r.edge[i - 1].x, r.edge[i].y - r.edge[i - 1].y))
      return at
    })
    const faces = positions.length / 3
    for (const [n, r] of runs.entries()) {
      yield
      for (let i = 0; i < r.edge.length - 1; i++) {
        if (hangs(r.edge[i], r.edge[i + 1])) continue
        strip(r.edge[i], r.edge[i + 1], r.edge[i + 1], r.edge[i], 0, 0, r.height[i + 1], r.height[i], face, along[n][i], along[n][i + 1])
      }
    }
    stones(faces)
    const paveLift = ROAD_LIFT_M + KERB_HEIGHT_M
    if (frame.hasTerrain && opts.groundGrid?.near) for (const p of [...islands, ...s.pavement]) { yield; pushWalls(p, s, paveLift, face) }
    yield* pushSurface([...islands, ...s.pavement], SIDEWALK_TONE, paveLift, SURFACE_ROUGHNESS.paving_stones)
    for (const c of s.floors) {
      const look = floorLooks.get(c.key)
      if (look && !look.flat) yield* pushSurface(c.polygons, look.tone, paveLift, look.rough)
    }
    for (const c of s.borders) {
      const look = floorLooks.get(c.key)
      yield* pushSurface(c.polygons, look ? look.border : EDGING_TONE, paveLift, look ? GROUND_CODE.border : GROUND_CODE.plain)
    }
    const start = positions.length / 3
    for (const [n, r] of runs.entries()) {
      yield
      for (let i = 0; i < r.edge.length - 1; i++) {
        if (hangs(r.edge[i], r.edge[i + 1])) continue
        // Round a tight nose the back of the stone runs the other way: a wedge, then.
        const tail = (rail: P2[]): [P2, P2] => {
          const [a, b] = [r.edge[i], r.edge[i + 1]], [p, q] = [rail[i], rail[i + 1]]
          if ((q.x - p.x) * (b.x - a.x) + (q.y - p.y) * (b.y - a.y) > 0) return [q, p]
          const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
          return [m, m]
        }
        const low = Math.min(r.height[i], r.height[i + 1]) < KERB_HEIGHT_M - 1e-6
        if (low) strip(r.edge[i], r.edge[i + 1], ...tail(r.ramp), r.height[i], r.height[i + 1], KERB_HEIGHT_M, KERB_HEIGHT_M, DROPPED_KERB_TONE, along[n][i], along[n][i + 1])
        strip(r.edge[i], r.edge[i + 1], ...tail(r.back), r.height[i], r.height[i + 1], r.height[i + 1], r.height[i], KERB_TONE, along[n][i], along[n][i + 1])
      }
    }
    stones(start)
    levelFloors.push([start, positions.length / 3])
    for (const w of s.walks) {
      const look = streetLooks.get(w.key)
      if (look) yield* pushSurface(w.polygons, look.tone, paveLift + (w.key.startsWith('pedestrian') ? 0.02 : 0.01), look.rough)
    }
    // A court's lines, on its floor or on its grass, where its outline is that court's.
    for (const f of features) {
      if (!f.style.sport || !f.ring || f.ring.length < 4) continue
      const lines = courtLines(f.style.sport, projectRing(f.ring).map(toLocal))
      if (lines.length) yield* pushSurface(lines.map((outer) => ({ outer, holes: [] })), COURT_LINE_TONE, f.style.court ? paveLift : LIFT_M.green, SURFACE_ROUGHNESS.asphalt)
    }
    // The bays of the car parks: their lines, and the blue ones (parking-lots).
    for (const { plan } of yield* parkingLotSteps(features, opts.anchorLat, opts.anchorLon ?? 0)) {
      const lay = (rings: ReadonlyArray<P2[]>): SurfacePolygon[] => rings.map((outer) => ({ outer, holes: [] }))
      yield* pushSurface(lay(plan.blue), BLUE_BAY_TONE, ROAD_LIFT_M + PAINT_LIFT_M, SURFACE_ROUGHNESS.asphalt)
      yield* pushSurface(lay(plan.paint), COURT_LINE_TONE, ROAD_LIFT_M + 1.5 * PAINT_LIFT_M, SURFACE_ROUGHNESS.asphalt)
    }
  }

  // ── Paint ──
  const drivesLeft = drivesOnLeft(opts.anchorLat, opts.anchorLon ?? 0)
  const busWord = busPlanOptions(opts.anchorLat, opts.anchorLon ?? 0).style.laneWord
  const planSpans = new Map<string, PlanSpan>()

  /** What a road shares its asphalt by: its height where a deck carries it, its tags where none does. */
  const levelOf = (span: RoadSpan, tagged: string): Pick<PlanSpan, 'level' | 'riseM'> => {
    const prof = decks?.sheets.some((s) => s.runs.has(span.id)) ? tests.vehicular!.profileOf(span) : null
    if (!prof) return { level: tagged }
    return { level: '', riseM: (x, y) => {
      const v = toMap({ x, y }), l = prof.sample(v.x, v.y)
      return l.elevationM - l.groundM
    } }
  }

  /** Raised roads in sheets (deck-merge), once the streets they come down to are known. */
  const joinDecks = function* (): Steps<SceneDecks | null> {
    const net = nets.vehicular, test = tests.vehicular
    if (!net || !test || !works) return null
    const under = <T>(span: RoadSpan, ask: () => T): T => { activeProfile = test.profileOf(span); const v = ask(); activeProfile = null; return v }
    return yield* sceneDeckMergeSteps({
      net, test, mToN, toLocal, gores, drops,
      cuts: (span, a, b) => under(span, () => cutsFor(a, b)),
      skip: (span, x, y) => under(span, () => { const z = zoneAt(x, y); return z === 'hidden' || z === 'open' }),
      carried: (span, x, y) => {
        const s = opts.vertical?.get(span.sourceId)?.structure
        if (s === 'bridge' || s === 'floating') return true
        const runs = works.carriedOn.get(span.sourceId)
        if (!runs) return false
        const at = test.profileOf(span)!.stationAt(x, y)
        return runs.some(([a, b]) => at >= a - 0.05 && at <= b + 0.05)
      },
      street: (x, y) => !!streets?.onCarriageway(x, y),
    })
  }
  /** Is this piece of a raised road part of a sheet? */
  const sheeted = (cls: RoadClass, spanId: string, x: number, y: number): boolean => cls === 'vehicular' && !!decks && zoneAt(x, y) !== 'open'
    && decks.of(spanId, ...localOf(x, y)) !== null

  /** The decks: asphalt, sides, undersides, ramp walls, barriers. */
  const pushDecks = function* (d: SceneDecks): Steps<void> {
    const draw: SheetDraw = {
      z: (l, p) => { const v = toMap(p); return sheetZ(l, v.x, v.y) + lift },
      // The beams under it are the viaducts' (bridge-viaduct), which hang from this slab.
      depthM: opts.quality === 'detailed' ? SLAB_M : deckProfile('bridge', 'vehicular', 0).edgeDropM,
      edge: 'jersey',
    }
    const spanById = new Map((nets.vehicular?.spans ?? []).map((q) => [q.id, q]))
    for (const sheet of d.sheets) {
      yield
      // Laid in what most of its roads are: a concrete carriageway stays one on its bridge.
      const laid = new Map<string, { tone: readonly [number, number, number]; m: number }>()
      const edges = new Map<DeckEdge, number>()
      for (const id of sheet.runs) {
        const q = spanById.get(id)
        if (!q) continue
        const surface = featureById.get(q.sourceId)?.style.surface
        const tone = surface === undefined || surface === 'asphalt' ? ASPHALT_TONE : toneOf.get(q.sourceId) ?? ASPHALT_TONE, key = tone.join(), l = laid.get(key) ?? { tone, m: 0 }
        let long = 0
        for (let i = 1; i < q.centre.length; i++) long += q.centre[i].distanceTo(q.centre[i - 1])
        l.m += long
        laid.set(key, l)
        const edge = deckEdgeOf(featureById.get(q.sourceId))
        edges.set(edge, (edges.get(edge) ?? 0) + long)
      }
      const edge = [...edges].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'jersey'
      const tone = [...laid.values()].sort((a, b) => b.m - a.m)[0]?.tone ?? ASPHALT_TONE
      for (const polygon of sheet.polygons) {
        const tri = triangulateSurface(polygon)
        if (!tri) { dropped++; continue }
        const z = (x: number, y: number): number => draw.z(sheet.levelAt(x, y), { x, y }) / mToN
        const { points, faces, heights } = yield* drapeSteps(tri.points, tri.faces, { heightM: z, toleranceM: DECK_TOLERANCE_M, sample: DECK_SAMPLE_M })
        const at = points.map(toMap)
        const rises = points.map((p) => { const l = sheet.levelAt(p.x, p.y); return l.elevationM - l.groundM })
        for (const f of faces) {
          const start = positions.length / 3
          for (const i of f) { positions.push(at[i].x, at[i].y, heights[i] * mToN); colors.push(tone[0], tone[1], tone[2]) }
          // Close to the street it is one more sheet on the ground, in its order.
          if (rises[f[0]] + rises[f[1]] + rises[f[2]] > 3 * RAISED_FROM_M) { const last = raisedRanges[raisedRanges.length - 1]; if (last?.[1] === start) last[1] = start + 3; else raisedRanges.push([start, start + 3]) }
        }
      }
      if (structures) yield* appendSheet(structures, sheet, { ...draw, edge })
    }
  }

  /** Crossings mapped as nodes, then where every road's paint ends. */
  const planPaint = function* (): Steps<PaintPlan | null> {
    const net = nets.vehicular
    if (!net) return null
    for (const span of net.spans) {
      if (planSpans.size % 200 === 199) yield
      const st = featureById.get(span.sourceId)?.style
      const v = opts.vertical?.get(span.sourceId)
      const off = v && v.structure !== 'ground' && v.structure !== 'covered' && !onBridge(span.sourceId)
      planSpans.set(span.id, {
        id: span.id, sourceId: span.sourceId, centre: span.centre.map(toLocal), halfWidths: span.halfWidths.map((h) => h / mToN),
        trimStart: span.trimStart / mToN, trimEnd: span.trimEnd / mToN,
        highway: st?.highway ?? '', link: !!st?.link, roundabout: !!st?.roundabout,
        ...levelOf(span, off ? `${v.structure}:${featureById.get(span.sourceId)?.vertical?.layer ?? 0}` : ''),
      })
    }
    yield
    const list = [...planSpans.values()]
    const pointOf = (f: OsmFeature): P2 => {
      const { nx, ny } = latLonToNormalized(f.point!.lat, f.point!.lon)
      return toLocal({ x: nx, y: ny })
    }
    const nodes = features.filter((f) => f.style.crossingNode && f.point)
    if (nodes.length) {
      const axes = crossingGrid(crossingAxes())
      const drawn = (p: P2): CrossingAxis[] => axes({ x: p.x - 9, y: p.y - 9 }, { x: p.x + 9, y: p.y + 9 })
      const place = crossingPlacer(list)
      for (const f of nodes) {
        yield
        const at = pointOf(f)
        const made = place(at)
        // A crossing drawn as a way is the better survey of the same one.
        if (!made || drawn(at).some((c) => sameCrossing(at, made, c))) continue
        const span = net.spans.find((s) => s.id === made.id)
        addCrossing([toMap(made.a), toMap(made.b)], (CROSSING_NODE_M / 2) * mToN, f.style.crossingNode!, CROSSING_NODE_TONE,
          span && !tests.vehicular!.at(span, toMap(at).x, toMap(at).y) ? tests.vehicular!.profileOf(span) : null)
      }
    }
    const holds: HoldPoint[] = features
      .filter((f) => f.point && (f.style.hold || (f.kind === 'signal' && !f.style.pedestrianSignal)))
      .map((f) => ({ at: pointOf(f), hold: f.style.hold ?? 'stop', direction: f.style.signalDirection }))
    yield
    return paintPlan(list, holds, crossingAxes())
  }
  const crossingAxes = (): CrossingAxis[] => crossings.flatMap(({ line, half }) => {
    const pts = line.map(toLocal)
    return pts.slice(1).map((b, i) => ({ a: pts[i], b, half: half / mToN }))
  })

  /** Everything painted on one span, in the local frame. */
  const paintOf = (span: RoadSpan, paint: PaintPlan): PaintQuad[] | null => {
    const st = featureById.get(span.sourceId)?.style
    const s = planSpans.get(span.id)
    if (!st || !s) return null
    const width = 2 * Math.min(...s.halfWidths)
    const surface = st.surface
    if (width < MIN_PAINTED_WIDTH_M || (surface !== undefined && surface !== 'asphalt' && surface !== 'concrete')) return null
    if (s.highway === 'service' && st.lanes === undefined) return null
    const ends = paint.ends(s)
    if (!ends) return null
    const oneway = !!st.oneway, reverse = !!st.onewayReverse
    const reserved = st.laneTags ? reservedLanes(st.laneTags, { lanes: st.lanes, oneway, reverse, drivesLeft }) : null
    const free = paint.owns(s)
    const test = tests.vehicular!, whole = test.whole(span)
    const owns = (x: number, y: number): boolean => {
      if (!free(x, y)) return false
      if (!whole) { const v = toMap({ x, y }); if (!test.at(span, v.x, v.y)) return true }
      return !streets || streets.onCarriageway(x, y)
    }
    const room = width - (reserved ? reserved.cycle[0] + reserved.cycle[1] : 0)
    const cycle = reserved && room >= 2.6 * Math.max(1, st.lanes ?? (oneway ? 1 : 2)) - 0.6 ? reserved.cycle : undefined
    return paintRoad({
      centre: s.centre, halfWidths: s.halfWidths, lanes: st.lanes, oneway, reverse,
      turns: st.turnLanes, turnsBack: st.turnLanesBackward,
      centreLine: !oneway && width >= CENTRE_LINE_MIN_WIDTH_M,
      edgeLines: EDGE_LINED.has(s.highway),
      start: ends.start, end: ends.end, drivesLeft, busLanes: reserved?.bus, busWord, cycle,
    }, owns)
  }
  /** Lay one painted quad, cut along its length where the ground or a deck bends. */
  const pushPaint = ({ quad, tone }: PaintQuad): void => {
    const [a, b, c, d] = quad.map(toMap)
    const colour = tone === 'cycle' ? CYCLE_LANE_TONE : tone === 'yellow' ? BUS_YELLOW_TONE : CENTRE_LINE_TONE
    const up = tone === 'cycle' ? 0.01 : PAINT_LIFT_M
    const ts = [0, ...cutsFor(a.clone().lerp(d, 0.5), b.clone().lerp(c, 0.5)), 1]
    for (let i = 0; i < ts.length - 1; i++) {
      pushQuad([a.clone().lerp(b, ts[i]), a.clone().lerp(b, ts[i + 1]), d.clone().lerp(c, ts[i + 1]), d.clone().lerp(c, ts[i])], colour, up * mToN)
    }
  }

  /** Where the buses stop (bus-paint): on the asphalt and clear of the crossings. */
  const paintBusStops = function* (on: StreetSurfaces): Steps<void> {
    const { style } = busPlanOptions(opts.anchorLat, opts.anchorLon ?? 0)
    const zebras = crossingGrid(crossingAxes())
    const free = (x: number, y: number): boolean => on.onCarriageway(x, y) && !zebras({ x: x - 1, y: y - 1 }, { x: x + 1, y: y + 1 })
      .some((c) => segmentM({ x, y }, c.a, c.b).d < c.half + 0.8)
    const stops = yield* busPlansFor(features, opts.anchorLat, opts.anchorLon ?? 0, mToN), behind = kerbShares(stops)
    // Now the asphalt is laid, and near a junction it can be wider than the survey says.
    for (const stop of stops) settleOnKerb(stop, (x, y) => on.onCarriageway(x, y))
    for (const stop of stops) {
      yield
      for (const quad of stopPaint(stop, style, free, behind.get(stop.id))) pushPaint(quad)
    }
  }

  let streets: StreetSurfaces | null = null
  let plan: PaintPlan | null = null
  if (kind === 'road') {
    laying = true
    for (const cls of ROAD_CLASSES) {
      if (networkWays[cls].length === 0) continue
      const net = nets[cls] = yield* roadNetworkSteps(networkWays[cls], { mToN })
      tests[cls] = groundTest(net.spans, mToN, (id) => (onBridge(id) ? 'ground' : opts.vertical?.get(id)?.structure), (id) => (onBridge(id) ? null : profileFor(id)))
      yield
    }
    streets = yield* streetsOnGround()
    decks = yield* joinDecks()
    plan = yield* planPaint()
  }

  // Carriageways first, then the softer surfaces over them. The parts that lie
  // on the ground are already drawn (streetsOnGround); what is left here is
  // what a structure carries, and the paint.
  /** The paint, then what stands on the edge of the asphalt: once, before the softer ways. */
  let finished = false
  const finishStreets = function* (): Steps<void> {
    if (finished) return
    finished = true
    activeProfile = null
    for (const paint of paintLater.splice(0)) { yield; paint() }
    yield* paintZebras()
    for (const [i, g] of gores.entries()) {
      yield
      onSheet = decks?.goreOn.get(i) ?? null
      if (onSheet || g.roads.every((r) => tests.vehicular!.whole(nets.vehicular!.spans[r]))) for (const quad of g.chevrons) pushPaint({ quad, tone: 'white' })
      onSheet = null
    }
    if (streets) yield* paintBusStops(streets)
    if (streets) yield* pushKerbsAndPavement(streets)
  }
  for (const cls of ROAD_CLASSES) {
    if (cls !== 'vehicular') { lift = baseLift + CLASS_LIFT_M.vehicular * mToN; yield* finishStreets() }
    const network = nets[cls]
    const test = tests[cls]
    if (!network || !test) continue
    // Make the draw order above TRUE IN THE GEOMETRY. Order alone decides
    // nothing at equal depth, and equal depth is exactly what two overlapping
    // networks produce.
    lift = baseLift + CLASS_LIFT_M[cls] * mToN
    const bandStart = positions.length / 3
    const spanById = new Map(network.spans.map((s) => [s.id, s]))
    if (cls === 'vehicular' && decks) yield* pushDecks(decks)

    for (const solvedRibbon of network.ribbons) {
      yield
      const span = spanById.get(solvedRibbon.id)
      const ribbon = span ? ribbonOfSpan(solvedRibbon, span) : solvedRibbon
      const structuralStart = positions.length / 3
      // The ribbon carries the id of the way it came from, which is the whole
      // reason a trimmed, mitred, tapered ribbon can still be given the right
      // height: it can still say whose it is. The same id answers what it is
      // PAVED IN.
      activeProfile = test.profileOf(ribbon)
      const grounded = test.whole(ribbon)
      // WHAT HOLDS THIS RIBBON UP decides how its edge is built. A kerb is what
      // a surface has when the ground carries it; a way with air under it needs
      // a deck. Read per ribbon rather than per class, because one street is
      // routinely both along its length — it runs on the ground, climbs a ramp
      // and crosses on a bridge, and the edge has to change with it.
      const solved = opts.vertical?.get(ribbon.sourceId)
      const profile = deckProfile(solved?.structure ?? 'ground', cls, ROAD_CLASS_KERB_M[cls])
      const ribbonDrop = profile.edgeDropM * mToN
      const ribbonDeck = {
        soffit: profile.soffit,
        parapet: profile.parapetM * mToN,
        thickness: PARAPET_T_M * mToN,
      }
      const ribbonRough = surfaceOf.get(ribbon.sourceId)
      const ribbonStart = ribbonRough === undefined ? -1 : positions.length / 3
      const access = featureById.get(ribbon.sourceId)?.style.accessKind
      const stairStart = positions.length / 3
      const stair = (access === 'stairs' || access === 'escalator') && activeProfile
      // A stair with no deck to reach climbs the relief itself, in meshes of its
      // own: stair-mesh.
      const hillStair = access && !stair ? featureById.get(ribbon.sourceId)!.style : null
      if (hillStair) {
        const roads = streets
        // The node solver holds a ribbon back to make room for a junction piece.
        // Joined surfaces have none, and the kerb is where a stair ends: without
        // this it stopped metres short, over bare ground.
        const near = roads && span ? ribbonOfSpan(solvedRibbon, {
          ...span, trimStart: Math.min(span.trimStart, span.halfWidths[0]),
          trimEnd: Math.min(span.trimEnd, span.halfWidths[span.halfWidths.length - 1]),
        }) : ribbon
        const whole: StairRun = {
          centre: near.centre, left: near.left, right: near.right, lift, tone: ribbon.tone,
          escalator: access === 'escalator', handrail: hillStair.handrail, rampM: hillStair.stairRampM,
          // A way cut at its shared nodes shares out its count by length.
          stepCount: hillStair.stepCount && Math.round(hillStair.stepCount * shareOfWay(ribbon, featureById.get(ribbon.sourceId)!)),
        }
        const run = roads ? clearOfRoad(whole, stairFrame, (p) => roads.onCarriageway(p.x, p.y)) : whole
        if (!run) continue
        if (opts.quality === 'detailed' && flightFor(run, stairFrame)) { stairRuns.push(run); continue }
        // No climb to be seen (a flat map, a relief that misses it) or no detail
        // wanted: the lines of its steps, as on a plan, still say what it is.
        const band = STAIR_BAND_M * mToN
        let along = 0
        for (let i = 0; i < run.centre.length - 1; i++) {
          const len = run.centre[i].distanceTo(run.centre[i + 1])
          if (len < 1e-15) continue
          const cuts = new Set([0, 1, ...cutsFor(run.centre[i], run.centre[i + 1])])
          for (let d = band - (along % band); d < len; d += band) cuts.add(d / len)
          const t = [...cuts].sort((a, b) => a - b)
          for (let q = 1; q < t.length; q++) {
            const dark = Math.floor((along + ((t[q - 1] + t[q]) / 2) * len) / band) % 2 === 1
            const tone = gain(ribbon.tone, dark ? 0.74 : 1.14)
            pushShaded([
              run.left[i].clone().lerp(run.left[i + 1], t[q - 1]), run.left[i].clone().lerp(run.left[i + 1], t[q]),
              run.right[i].clone().lerp(run.right[i + 1], t[q]), run.right[i].clone().lerp(run.right[i + 1], t[q - 1]),
            ], [tone, tone, tone, tone])
          }
          along += len
        }
      }
      if (stair) {
        const mappedSteps=featureById.get(ribbon.sourceId)?.style.stepCount
        const elevations=solved?.elevationM??[]
        const sourceRise=elevations.reduce((sum,z,i)=>sum+(i?Math.abs(z-elevations[i-1]):0),0)*mToN
        // Trimming consumes the approach landing, not its height: both ends
        // still meet their original node elevation exactly.
        const z0 = structuralZ(ribbon.startNode.x,ribbon.startNode.y)+lift
        const z1 = structuralZ(ribbon.endNode.x,ribbon.endNode.y)+lift
        const lengths = ribbon.centre.slice(1).map((p,i)=>p.distanceTo(ribbon.centre[i]))
        const pads = lengths.map(len=>Math.min(.9*mToN,len*.18))
        for(let i=0;i<lengths.length;i++){
          const len=lengths[i]
          if(len<1e-15)continue
          const cuts=[0,pads[i]/len,1-pads[i]/len,1]
          const a=ribbon.centre[i],b=ribbon.centre[i+1]
          const startZ=i===0?z0:structuralZ(a.x,a.y)+lift
          const endZ=i===lengths.length-1?z1:structuralZ(b.x,b.y)+lift
          const heights=[startZ,startZ,endZ,endZ]
          for(let k=0;k<3;k++) appendAccessFlight(positions,colors,
            ribbon.left[i].clone().lerp(ribbon.left[i+1],cuts[k]),ribbon.left[i].clone().lerp(ribbon.left[i+1],cuts[k+1]),
            ribbon.right[i].clone().lerp(ribbon.right[i+1],cuts[k]),ribbon.right[i].clone().lerp(ribbon.right[i+1],cuts[k+1]),
            heights[k],heights[k+1],mToN,access,mappedSteps && sourceRise>1e-15
              ? Math.max(1,Math.round(mappedSteps*Math.abs(heights[k+1]-heights[k])/sourceRise)) : undefined)
        }
      }
      if (stair) solidRanges.push([stairStart, positions.length / 3])
      // One quad per station, cut on the MITRED borders rather than on each
      // segment's own normals — which is what lets the edge of a curve run
      // continuously instead of stepping at every vertex.
      //
      // Stations are also split against the DEM spacing. An OSM way crossing a
      // hillside can run 200 m between vertices, and a quad that long is a
      // straight chord through the slope: the road either buries itself in the
      // hill or flies over the valley between its own endpoints.
      for (let i = 0; i < ribbon.centre.length - 1; i++) {
        if (stair || hillStair || grounded) break
        // Two stations at one point: the joint below, as a share of nothing, reached ten
        // thousand kilometres, and a dark line crossed the sea.
        if (ribbon.centre[i].distanceTo(ribbon.centre[i + 1]) < 0.01 * mToN) continue
        const fences = [0, ...cutsFor(ribbon.centre[i], ribbon.centre[i + 1]), 1]
        for (let s = 0; s < fences.length - 1; s++) {
          let t0 = fences[s]
          let t1 = fences[s + 1]
          // Below the surface: the portal is wherever this first becomes true.
          const midC = ribbon.centre[i].clone().lerp(ribbon.centre[i + 1], (t0 + t1) / 2)
          if (test.at(ribbon, midC.x, midC.y)) continue
          // A step onto the street it comes from: two edges that only touch
          // leave a line of ground between them.
          const e = (JOINT_M * mToN) / Math.max(1e-15, ribbon.centre[i].distanceTo(ribbon.centre[i + 1]))
          const street = (t: number): boolean => test.at(ribbon, ribbon.centre[i].x + (ribbon.centre[i + 1].x - ribbon.centre[i].x) * t, ribbon.centre[i].y + (ribbon.centre[i + 1].y - ribbon.centre[i].y) * t)
          // And over the next piece of its own deck: each is cut square to itself,
          // and where the road bends that leaves a wedge open.
          if (street(t0 - e)) t0 -= e
          else if (i === 0 && s === 0) t0 -= e * 0.4
          if (street(t1 + e)) t1 += e
          else if (i === ribbon.centre.length - 2 && s === fences.length - 2) t1 += e * 0.4
          if (buriedAt(midC.x, midC.y)) {
            // Where the mouths are drawn the road is seen to go under: a trace
            // across the streets above it would be a dark road that is not there.
            if (opts.quality !== 'detailed' && !works?.portals.length) pushTunnelTrace(
              ribbon.centre[i].clone().lerp(ribbon.centre[i + 1], t0),
              ribbon.centre[i].clone().lerp(ribbon.centre[i + 1], t1),
              ribbon.halfWidths[i], ribbon.tone,
            )
            continue
          }
          if (sheeted(cls, ribbon.id, midC.x, midC.y)) continue
          pieceAt = midC
          pushSurfaceQuad([
            lapped(ribbon.left, ribbon.centre, i, t0), lapped(ribbon.left, ribbon.centre, i, t1),
            lapped(ribbon.right, ribbon.centre, i, t1), lapped(ribbon.right, ribbon.centre, i, t0),
          ], ribbon.tone, ribbonDrop, ribbonDeck)
          pieceAt = null
        }
      }
      // Whatever the miter had to give up on a sharp turn.
      for (const tri of ribbon.joins) {
        if (stair || hillStair || test.at(ribbon, tri[0].x, tri[0].y) || sheeted(cls, ribbon.id, tri[0].x, tri[0].y)) continue
        pushShaded([tri[0], tri[1], tri[2], tri[0]],
          [ribbon.tone, ribbon.tone, ribbon.tone, ribbon.tone])
      }

      const roadPaint = span && plan ? paintOf(span, plan) : null
      if (roadPaint) for (const q of roadPaint) {
        const c = q.quad.reduce((p, v) => ({ x: p.x + v.x / 4, y: p.y + v.y / 4 }), { x: 0, y: 0 }), v = toMap(c)
        onSheet = decks && !grounded && !test.at(ribbon, v.x, v.y) && zoneAt(v.x, v.y) !== 'open' ? decks.of(ribbon.id, c.x, c.y) : null
        pushPaint(q)
        onSheet = null
      }

      // Close this ribbon's grain band. Its markings are inside it on purpose:
      // paint takes the grain of the surface it is painted on.
      if (ribbonStart >= 0) {
        surfaceBands.push({
          start: ribbonStart, end: positions.length / 3, value: ribbonRough!,
        })
      }
    }

    // One surface per node, fanned from the node itself. This is the piece that
    // did not exist before: the asphalt a fork, a merge or a roundabout entry
    // actually stands on. No kerb — a junction is where the kerb is interrupted.
    activeProfile = null
    for (const j of network.junctions) {
      yield
      if (j.sourceIds.every((id) => onGroundAt(cls, id, j.at))) continue
      const junctionStart = positions.length / 3
      // A junction is where several arms MEET, so it has one height, and the
      // vertical solver has already forced every arm to agree on it. Sampling
      // the arms that actually end here — rather than any profile that happens
      // to pass overhead — is what keeps a crossroads on the ground when a
      // flyover crosses above it.
      // THE VERTICAL TEST FOR A JUNCTION.
      //
      // The plan test alone is not enough. A junction is built from a SHARED
      // NODE, and OSM's convention means a flyover and the street beneath it
      // share none — so a false junction cannot normally arise. But the node
      // index snaps coincident vertices within 30 cm, and stacked carriageways
      // do occasionally put two different levels at the same plan position; a
      // junction welded across that gap would tie a deck to the road under it
      // with a sheet of asphalt.
      //
      // So the arms are collected first and their SPREAD is checked. Arms that
      // genuinely meet agree to the millimetre, because the solver pinned them.
      // A large spread is proof this is not one node, and the honest response is
      // to draw no junction at all: a small gap is a blemish, a ramp fused to
      // the road passing under it is a lie about the city.
      const armZ: number[] = []
      if (opts.vertical) {
        const zones: Zone[] = []
        for (const sourceId of j.sourceIds) {
          const prof = profileFor(sourceId)
          if (!prof) continue
          activeProfile = prof
          zones.push(zoneAt(j.at.x, j.at.y))
          activeProfile = null
          const { elevationM, groundM } = prof.sample(j.at.x, j.at.y)
          armZ.push(frame.zAtElevationM(groundM) + (elevationM - groundM) * mToN)
        }
        junctionZone = zones.includes('open') ? 'open' : zones.length > 0 && zones.every((z) => z === 'hidden') ? 'hidden'
          : zones.includes('raised') ? 'raised' : 'ground'
      }
      if (junctionZone === 'hidden' || (cls === 'vehicular' && decks && junctionZone !== 'open')) { junctionZone = 'ground'; continue }
      if (armZ.length > 1) {
        const spreadM = (Math.max(...armZ) - Math.min(...armZ)) / mToN
        if (spreadM > JUNCTION_MAX_SPREAD_M) { junctionZone = 'ground'; continue }
      }
      junctionZ = armZ.length === 0
        ? null
        : armZ.reduce((a, b) => a + b, 0) / armZ.length
      const poly = j.polygon
      const fan = (p0: THREE.Vector2, p1: THREE.Vector2): void => {
        for (const tri of subdivideOnGround([j.at, p0, p1], frame)) {
          pushShaded([tri[0], tri[1], tri[2], tri[0]],
            [j.tone, j.tone, j.tone, j.tone])
        }
      }
      for (let i = 1; i < poly.length; i++) fan(poly[i - 1], poly[i])
      if (poly.length > 2) fan(poly[poly.length - 1], poly[0])
      // Elevated junctions are volumes too. Leave each incident arm open and
      // close only the exposed boundary, including its railing.
      const elevated = j.sourceIds.every(id => opts.vertical?.get(id)?.structure === 'bridge')
      if (elevated && junctionZ !== null) {
        const depth = deckProfile('bridge', cls, ROAD_CLASS_KERB_M[cls]).edgeDropM * mToN
        const top = junctionZ + lift
        const bottom = top - depth
        const onMouth = (p: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2): boolean => {
          const ab = b.clone().sub(a)
          const t = p.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 1e-30)
          return t >= -1e-5 && t <= 1.00001 && p.distanceTo(a.clone().addScaledVector(ab, t)) < .01 * mToN
        }
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length]
          if (!structures || !works) break
          const la = toLocal(a), lb = toLocal(b), lc = toLocal(j.at)
          structures.down([lc, la, lb, lb], [bottom, bottom, bottom, bottom], [0.342, 0.33, 0.296])
          if (j.mouths.some(([p, q]) => onMouth(a, p, q) && onMouth(b, p, q))) continue
          const l = Math.hypot(lb.x - la.x, lb.y - la.y) || 1
          let n = { x: -(lb.y - la.y) / l, y: (lb.x - la.x) / l }
          if ((lc.x - la.x) * n.x + (lc.y - la.y) * n.y > 0) n = { x: -n.x, y: -n.y }
          structures.wall(la, lb, bottom, bottom, top, top, n, [0.342, 0.33, 0.296], 0.9)
          const level = profileFor(j.sourceIds[0])?.sample(j.at.x, j.at.y)
          if (!level || level.elevationM - level.groundM < BARRIER_FROM_M
            || works.besideM((la.x + lb.x) / 2 + n.x * DECK_GAP_M, (la.y + lb.y) / 2 + n.y * DECK_GAP_M, level.elevationM, '')) continue
          if (cls !== 'pedestrian') structures.beam(la, lb, top, top, 0.85, 0.28, [0.502, 0.487, 0.445])
          else for(const [p,q] of railingOutsideElevators(new THREE.Vector3(a.x,a.y,top),new THREE.Vector3(b.x,b.y,top),liftCentres,1.9*mToN)) {
            structures.handrail(toLocal(p), toLocal(q), p.z, q.z, HANDRAIL_H_M)
          }
        }
      }
      junctionZ = null
      junctionZone = 'ground'
    }

    // Grain is a property of the SURFACE, not of the layer, so it travels as a
    // band of vertices rather than as one number for every ribbon in the patch.
    roughBands.push({ start: bandStart, end: positions.length / 3, value: ROAD_CLASS_ROUGHNESS[cls] })
    count += network.count
  }
  yield* finishStreets()

  if (kind === 'road' && opts.vertical) for (const f of features) {
    if (f.style.accessKind !== 'elevator' || !f.point) continue
    const at=accessPoint(f.point),deck=connectedDeck(at,features,opts.vertical,mToN)
    if (!deck) continue
    const groundM=frame.groundM(at.x,at.y)
    const groundZ=frame.zAtElevationM(groundM)
    const start=positions.length/3
    appendAccessElevator(positions,colors,at,deck.direction,groundZ,
      groundZ+(deck.heightM-groundM)*mToN+baseLift+CLASS_LIFT_M.pedestrian*mToN,mToN)
    solidRanges.push([start,positions.length/3])
    count++
  }

  // The openings of a metro belong to the street furniture, which this quality
  // leaves out, and their stairs are no ribbons any more: without a mark there
  // would be a blank in the square. Its bands darken the way they go down.
  if (kind === 'road' && opts.quality !== 'detailed') {
    lift = baseLift + CLASS_LIFT_M.pedestrian * mToN
    for (const f of features) {
      const way = f.style.access
      if (!way?.head || !way.foot || way.lift || way.evidence !== 'steps') continue
      yield
      const a = accessPoint(way.head), b = accessPoint(way.foot), len = a.distanceTo(b)
      if (!(len > mToN)) continue
      const half = ((way.widthM ?? (way.escalator ? ENTRANCE_DEFAULTS.minWidthM : ENTRANCE_DEFAULTS.widthM)) / 2) * mToN
      const side = new THREE.Vector2(a.y - b.y, b.x - a.x).multiplyScalar(half / len)
      const n = Math.max(2, Math.round(len / (STAIR_BAND_M * mToN)))
      for (let i = 0; i < n; i++) {
        const p = a.clone().lerp(b, i / n), q = a.clone().lerp(b, (i + 1) / n)
        const tone = gain(SIDEWALK_TONE, (i % 2 ? 0.62 : 0.8) * (1 - (0.55 * i) / n))
        pushShaded([p.clone().add(side), q.clone().add(side), q.clone().sub(side), p.clone().sub(side)], [tone, tone, tone, tone])
      }
    }
  }

  if (count === 0) return null
  yield
  const stairs = stairRuns.length > 0 ? yield* stairLayerSteps(stairRuns, stairFrame,
    features.filter((f) => f.kind === 'building' && f.ring && f.ring.length > 2 && !((f.height?.minHeightM ?? 0) > 2.5)).map((f) => [...f.ring!, f.ring![0]].map((p) => {
      const n = latLonToNormalized(p.lat, p.lon)
      return new THREE.Vector2(n.nx, n.ny)
    }))) : null
  // ── What the levels need besides asphalt ───────────────────────────────────
  const extras: THREE.Mesh[] = []
  if (structures && works) {
    yield* appendEarthworks(structures, works)
    // Beams, piers and abutments only where the scene is looked at rather than
    // read: `simple` keeps to its budget with a plain slab (vertical-mesh.test).
    const decks = opts.quality === 'detailed' ? yield* sceneDeckSteps(features, opts, works, bridges) : null
    if (decks) yield* appendSceneDecks(structures, decks,
      (id) => LINEAR_LIFT_M[kind] + (kind === 'road' ? CLASS_LIFT_M[featureById.get(id)?.style.roadClass ?? 'vehicular'] : 0), kind === 'rail', isChineseBuilt(opts.anchorLat, opts.anchorLon ?? 0))
    if (decks && kind === 'road') yield* appendSceneMotorways(structures, features, opts, works, LINEAR_LIFT_M.road + CLASS_LIFT_M.vehicular)
    if (kind === 'road') for (const b of bridges.list) {
      yield
      appendStreetBridge(structures, b, (p) => { const v = toMap(p); return bridgeZ(v.x, v.y) ?? drawnZ(v.x, v.y) }, frame.zAtElevationM(b.lowM), decks?.hangs.has(b.ways[0]))
    }
    const concrete = structureMesh(structures, { x: linearOrigin.nx, y: linearOrigin.ny })
    if (concrete) extras.push(concrete)
    yield
    const lid = lidMesh(yield* lidSteps(works, opts, frame, linearOrigin), { x: linearOrigin.nx, y: linearOrigin.ny })
    if (lid) extras.push(lid)
    yield
  }

  // At Shanghai's longitude Float32 Mercator loses ~1 m. Rebase BEFORE casting
  // so centimetre railings and curved fascia survive into the GPU buffer.
  // A district is millions of numbers each way, so everything that walks the
  // whole buffer goes a chunk per step: measured on Poblenou the rebase and
  // cast were one 150 ms task on a cold build, and the normals another 50-65.
  yield* positions.rebaseSteps(linearOrigin.nx, linearOrigin.ny)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(yield* positions.toFloat32Steps(), 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(yield* colors.toFloat32Steps(), 3))
  yield* vertexNormalSteps(geometry)
  // The elevation drops from quay to water inside one cell, and a floor that
  // follows it exactly had a dark facet per triangle all along the edge.
  const floorNormals = geometry.getAttribute('normal') as THREE.BufferAttribute
  for (const [start, end] of levelFloors) {
    for (let v = start; v < end; v++) {
      floorNormals.setXYZ(v, 0, 0, 1)
      if (v % 100_000 === 0) yield
    }
  }
  yield
  geometry.computeBoundingSphere()
  yield

  // One side only: where the ground falls away behind a rise, the asphalt beyond
  // it is seen from below, and being laid over the relief it showed through the
  // rise as black cracks. Rails have sides of their own and stay as they were.
  const groundSide = kind === 'road' ? THREE.FrontSide : THREE.DoubleSide
  if (kind === 'road') yield* faceUpSteps(geometry, mergeRanges([...solidRanges, ...raisedRanges, ...openRanges]))

  // What lies in an open cut is drawn with the inside of the cut, before the
  // ground closes round it: the same vertices, an index of their own.
  const hiddenFromGround = mergeRanges([...openRanges, ...openPaintRanges])
  const openMesh = hiddenFromGround.length ? new THREE.Mesh(new THREE.BufferGeometry()) : null
  const openPaint = <M extends THREE.Material>(m: M): M => {
    m.transparent = false
    m.depthWrite = false
    return applyGroundDepthNudge(m)
  }
  if (openMesh) {
    const g = openMesh.geometry
    const surface = indexOf(mergeRanges(openRanges)), paint = indexOf(mergeRanges(openPaintRanges))
    const index = new Uint32Array(surface.length + paint.length)
    index.set(surface)
    index.set(paint, surface.length)
    g.setIndex(new THREE.BufferAttribute(index, 1))
    g.addGroup(0, surface.length, 0)
    g.addGroup(surface.length, paint.length, 1)
    openMesh.name = `osm-${kind}-below`
    openMesh.position.set(linearOrigin.nx, linearOrigin.ny, 0)
    openMesh.renderOrder = INTERIOR_ORDER
    openMesh.userData.approximate = true
    extras.push(openMesh)
    yield
  }
  /** The open mesh reads the layer's own vertices, whatever they carry by now. */
  const shareVertices = (): void => {
    if (!openMesh) return
    for (const [name, a] of Object.entries(geometry.attributes)) openMesh.geometry.setAttribute(name, a)
    openMesh.geometry.boundingSphere = geometry.boundingSphere
  }

  // Detailed: the carriageway joins the same PBR pass as the ground it lies on.
  // A ribbon of unlit tarmac beside lit grass is the last thing in the scene
  // that still reads as a diagram.
  if (opts.quality === 'detailed') {
    // Surveyed materials last: a band pushed later wins, so a class guess
    // covers everything and each way that knows better overrides its own run.
    metricAttributes(geometry, mToN, ROUGHNESS_BY_KIND[kind], [...roughBands, ...surfaceBands], { angle: pavingAngle, runs: surfRuns })
    const grain = geometry.getAttribute('aSurf').array as Float32Array
    const c = Math.cos(pavingAngle), s = Math.sin(pavingAngle)
    for (let i = 0; i < unfolded.length; i += 3) {
      const at = unfolded[i] * 2, x = unfolded[i + 1], y = unfolded[i + 2]
      grain[at] += x * c + y * s; grain[at + 1] += y * c - x * s
    }
    yield
    // OPAQUE, like the flat-map branch below. At 0.94 the raster tile under a
    // plaza printed its footpaths through the paving as a web of grey lines.
    const groundMaterial = applyGroundDepthNudge(createSurfaceMaterial('asphalt', { opacity: 1 }))
    if (kind === 'rail') {
      const beds = [...new Map(gradeTracks.map((t) => [t.tone.map((v) => v.toFixed(3)).join(), t.tone])).values()].slice(0, 4)
      if (beds.length) stonyBed(groundMaterial, beds)
    }
    // Drawn once, in the order it was laid: asphalt, paint, kerb, pavement. By
    // default three draws a transparent two-sided mesh as all its back faces and
    // then all its front ones, which put half the paint under the asphalt.
    groundMaterial.forceSinglePass = true
    groundMaterial.side = groundSide
    // Ground overlays need ordering; a bridge needs depth occlusion. Drawing
    // its underside through its fascia produced alternating dark panels.
    const solid = (): THREE.MeshStandardMaterial => {
      const m = createSurfaceMaterial('asphalt', { opacity: 1 })
      m.transparent = false
      m.depthWrite = true
      m.polygonOffset = false
      return m
    }
    const split = yield* groupRanges(geometry, mergeRanges([...solidRanges, ...raisedRanges]), hiddenFromGround)
    const materials = split
      ? [groundMaterial, solid()] : groundMaterial
    if (openMesh) openMesh.material = [solid(), openPaint(createSurfaceMaterial('asphalt', { opacity: 1 }))]
    const paved = new THREE.Mesh(geometry, materials)
    paved.name = `osm-${kind}`
    paved.position.set(linearOrigin.nx, linearOrigin.ny, 0)
    // Rails lie on whatever street they cross, whichever of the two was built first.
    paved.renderOrder = kind === 'rail' ? 4.05 : 4
    shareVertices()
    const beams = gantryForm(gantries)
    if (beams) {
      const mesh = new THREE.Mesh(beams, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.6 }))
      mesh.name = 'osm-rail-gantries'; mesh.position.set(linearOrigin.nx, linearOrigin.ny, 0); mesh.scale.setScalar(mToN); mesh.userData.approximate = true
      extras.push(mesh)
    }
    const dressed = createTrackDetail(sleepers, mToN)
    if (dressed) dressed.position.set(linearOrigin.nx, linearOrigin.ny, 0)
    return withExtras(withInlays(
      finishLinear(paved, masts, kind, mToN, structuralZ, lift, count, opts.assets, dropped, opts.anchorLon === undefined ? undefined : railFocus),
      buildInlayMesh(inlayPositions, inlayColors, linearOrigin, mToN, true),
    ), [...extras, ...(stairs ? [stairs.object] : []), ...(dressed ? [dressed] : [])])
  }

  const solidBasic = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const lifted = yield* groupRanges(geometry, mergeRanges(raisedRanges), hiddenFromGround)
  if (openMesh) openMesh.material = [solidBasic(), openPaint(solidBasic())]
  const flat = applyGroundDepthNudge(new THREE.MeshBasicMaterial({
    vertexColors: true,
    // OPAQUE: asphalt is a surface, not a tint over the map underneath, and
    // letting the raster street show through was what made these read as a
    // decal. Depth writing stays off because these layers are coplanar with the
    // basemap and with each other — a few centimetres cannot survive a depth
    // buffer at city scale, so the stack is ordered by renderOrder instead.
    depthWrite: false,
    // In the TRANSPARENT pass although fully opaque (opacity stays 1). The
    // relief's material is transparent (its rim fades), so three.js draws it
    // after every opaque mesh — and a carriageway that writes no depth, drawn
    // in the opaque pass, was simply painted over by the relief: the whole
    // simple-path road layer (≈ 450 k triangles at Plaça de Catalunya) was
    // built every time and never seen. In the transparent pass the order is
    // renderOrder again: relief 1, greenery 2, water 3, roads 4. The detailed
    // path's createSurfaceMaterial has always been transparent for this reason.
    transparent: true,
    side: groundSide,
    // Once, in the order it was laid: see the detailed path above.
    forceSinglePass: true,
  }))
  const surface = new THREE.Mesh(geometry, lifted ? [flat, solidBasic()] : flat)
  surface.name = `osm-${kind}`
  surface.position.set(linearOrigin.nx, linearOrigin.ny, 0)
  // Above greenery (2) and water (3). Rail is added after road, so where a
  // tramway shares a street the track lands on top of the asphalt.
  surface.renderOrder = kind === 'rail' ? 4.05 : 4

  shareVertices()
  return withExtras(withInlays(
    finishLinear(surface, masts, kind, mToN, structuralZ, lift, count, opts.assets, dropped),
    buildInlayMesh(inlayPositions, inlayColors, linearOrigin, mToN, false),
  ), extras)
}

/** Where a point of a way is, for whoever draws it. */
type Zone = 'ground' | 'raised' | 'open' | 'hidden'
/** Off the ground by this much, a carriageway writes depth, metres. */
const RAISED_FROM_M = 0.3
/** Decks nearer than this side by side are one deck, metres. */
const DECK_GAP_M = 2.4
/** From this height a deck has something at its edge, metres. */
const BARRIER_FROM_M = 0.9
const HANDRAIL_H_M = 1.1

/** Sorted, disjoint vertex runs. */
function mergeRanges(ranges: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    if (b <= a) continue
    const last = out[out.length - 1]
    if (last && a <= last[1]) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  return out
}

function indexOf(ranges: ReadonlyArray<readonly [number, number]>): Uint32Array {
  const out = new Uint32Array(ranges.reduce((n, [a, b]) => n + b - a, 0))
  let k = 0
  for (const [a, b] of ranges) for (let i = a; i < b; i++) out[k++] = i
  return out
}

/**
 * Split a layer's triangles into its ordered sheets (group 0) and what writes
 * depth (group 1), leaving out the runs drawn elsewhere. False: nothing to split.
 */
function* groupRanges(
  geometry: THREE.BufferGeometry, solid: ReadonlyArray<readonly [number, number]>, without: ReadonlyArray<readonly [number, number]>,
): Steps<boolean> {
  if (!solid.length && !without.length) return false
  const count = geometry.getAttribute('position').count
  const index = new Uint32Array(count)
  const taken = mergeRanges([...solid, ...without])
  let g = 0, cursor = 0
  for (const [a, b] of taken) {
    for (; cursor < a; cursor++) index[g++] = cursor
    cursor = b
  }
  for (; cursor < count; cursor++) index[g++] = cursor
  yield
  let end = g, skip = 0
  for (const [a, b] of solid) for (let i = a; i < b; i++) {
    while (skip < without.length && without[skip][1] <= i) skip++
    if (skip < without.length && i >= without[skip][0]) continue
    index[end++] = i
  }
  geometry.setIndex(new THREE.BufferAttribute(end === count ? index : index.slice(0, end), 1))
  geometry.addGroup(0, g, 0)
  geometry.addGroup(g, end - g, 1)
  yield
  return true
}

/** The lid over every opening, cut along the ground it closes, normalized z. */
function* lidSteps(
  works: SceneEarthworks, opts: LayerMeshOptions, frame: GroundFrame, origin: { nx: number; ny: number },
): Steps<Float32Array> {
  const mToN = frame.mToN, out: number[] = []
  for (const p of works.portals) if (p.vault) {
    const b = vaultsBeside(p, works.portals)
    out.push(...mouthLid(p, works.ways.find((w) => w.id === p.wayId), Math.min(b.left ?? Infinity, b.right ?? Infinity) < 40, frame.zAtElevationM(p.groundM) + (p.bedM - p.groundM) * mToN, mToN))
  }
  for (const r of works.cuts) {
    yield
    // At the top of a ramp the lid comes down to the street: standing over it, it
    // let the ground be seen under its edge, a pale line across every carriageway.
    const tops = [r.outer, ...r.holes].flatMap((ring) => ring.flatMap((a, i) => {
      const b = ring[(i + 1) % ring.length]
      return isRampTop(a, b) ? [a, b] : []
    }))
    const lift = (p: { x: number; y: number }): number =>
      (tops.some((t) => Math.abs(t.x - p.x) < 0.02 && Math.abs(t.y - p.y) < 0.02) ? LID_TOP_LIFT_M : LID_LIFT_M) * mToN
    const v2 = (p: { x: number; y: number }): THREE.Vector2 => new THREE.Vector2(p.x, p.y)
    const outer = r.outer.map(v2), holes = r.holes.map((h) => h.map(v2))
    let faces: number[][]
    try { faces = THREE.ShapeUtils.triangulateShape(outer, holes) } catch { continue }
    let points: ReadonlyArray<{ x: number; y: number }> = [...outer, ...holes.flat()]
    let tris: ReadonlyArray<ReadonlyArray<number>> = faces
    if (frame.hasTerrain && opts.groundGrid) {
      const laid = yield* conformSteps(points, faces, opts.groundGrid, { x: origin.nx, y: origin.ny }, mToN, points.length + PAVED_AREA_LAID_POINTS)
      if (laid) { points = laid.points; tris = laid.faces }
    }
    const z = points.map((p) => {
      const nx = origin.nx + p.x * mToN, ny = origin.ny + p.y * mToN
      return (frame.hasTerrain && opts.groundGrid ? frame.zAtElevationM(drawnGroundM(opts.groundGrid, nx, ny)) : frame.groundZ(nx, ny)) + lift(p)
    })
    for (const [i, j, k] of tris) {
      const a = points[i], b = points[j], c = points[k]
      // Facing up, whatever the triangulator returned: one side only.
      const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0
      for (const q of up ? [i, j, k] : [i, k, j]) out.push(points[q].x * mToN, points[q].y * mToN, z[q])
    }
  }
  return new Float32Array(out)
}

function withExtras(layer: LayerMesh<THREE.Object3D>, extras: ReadonlyArray<THREE.Object3D>): LayerMesh<THREE.Object3D> {
  if (!extras.length) return layer
  // NOT a THREE.Group: a group's render order goes before its children's own,
  // and these have to be drawn ahead of every other layer.
  const group = new THREE.Object3D()
  group.name = layer.object.name
  group.add(layer.object, ...extras)
  return { ...layer, object: group }
}

/**
 * A ribbon on its span's own centreline, so the paint follows a carriageway that
 * was narrowed to clear a building instead of the width OSM guessed.
 */
function ribbonOfSpan(ribbon: RoadRibbon, span: RoadSpan): RoadRibbon {
  const centre = trimPolyline(span.centre, span.trimStart, span.trimEnd)
  if (!centre) return ribbon
  const cum = [0]
  for (let i = 1; i < span.centre.length; i++) cum.push(cum[i - 1] + span.centre[i].distanceTo(span.centre[i - 1]))
  let at = span.trimStart, k = 1
  const halfWidths = centre.map((p, i) => {
    if (i > 0) at += p.distanceTo(centre[i - 1])
    while (k < cum.length - 1 && cum[k] < at) k++
    const t = Math.max(0, Math.min(1, (at - cum[k - 1]) / Math.max(1e-15, cum[k] - cum[k - 1])))
    return span.halfWidths[k - 1] + (span.halfWidths[k] - span.halfWidths[k - 1]) * t
  })
  return { ...ribbon, centre, halfWidths, ...mitredBorders(centre, halfWidths) }
}

/** Triangles per step when the linear layer's normals are computed. */
const NORMAL_TRIANGLES_PER_STEP = 1 << 14
/** Source faces of one surface feature between pause points (each may split many times). */
const SURFACE_FACES_PER_STEP = 64

/**
 * `geometry.computeVertexNormals()`, a run of triangles per step.
 *
 * Only for a NON-INDEXED geometry, which is what the linear layer has when it
 * asks for normals — the solid/ground index is attached later. There, three
 * takes each triangle's normal from its own three vertices and normalises each
 * vertex on its own, so running three's routine over consecutive runs of whole
 * triangles, as views onto one shared buffer, writes exactly what a single call
 * would. The maths stays three's; only the pauses are new.
 */
function* vertexNormalSteps(geometry: THREE.BufferGeometry): Steps<void> {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const points = position.array as Float32Array
  const normals = new Float32Array(position.count * 3)
  const run = NORMAL_TRIANGLES_PER_STEP * 3
  for (let v = 0; v < position.count; v += run) {
    yield
    const end = Math.min(position.count, v + run)
    const part = new THREE.BufferGeometry()
    part.setAttribute('position', new THREE.BufferAttribute(points.subarray(v * 3, end * 3), 3))
    part.setAttribute('normal', new THREE.BufferAttribute(normals.subarray(v * 3, end * 3), 3))
    part.computeVertexNormals()
  }
  const normal = new THREE.BufferAttribute(normals, 3)
  normal.needsUpdate = true
  geometry.setAttribute('normal', normal)
}

/**
 * Turn every floor that was wound facing down, outside the runs given (what has
 * an underside of its own). Uprights, the kerb's face among them, keep their side.
 */
function* faceUpSteps(geometry: THREE.BufferGeometry, except: ReadonlyArray<readonly [number, number]>): Steps<void> {
  const normal = geometry.getAttribute('normal').array as Float32Array
  const swapped = [geometry.getAttribute('position').array, geometry.getAttribute('color').array] as Float32Array[]
  const end = normal.length / 3
  let skip = 0
  for (let v = 0; v < end; v += 3) {
    if (v % 90_000 === 0) yield
    while (skip < except.length && except[skip][1] <= v) skip++
    if (skip < except.length && v >= except[skip][0]) continue
    if (normal[v * 3 + 2] > -0.05) continue
    for (const a of swapped) for (let k = 0; k < 3; k++) {
      const b = (v + 1) * 3 + k, c = b + 3, t = a[b]
      a[b] = a[c]
      a[c] = t
    }
    for (let k = v * 3; k < v * 3 + 9; k++) normal[k] = -normal[k]
  }
}

/**
 * The figures laid into paved floors — a wind rose — as one mesh of their own.
 *
 * Drawn one step after the road layer (render order 4.5) so it lands on the
 * floor it is set into whatever the floor's triangulation is doing. Same
 * material family as the floor, so it takes the same light and grain.
 */
function buildInlayMesh(
  positions: number[], colors: number[], origin: { nx: number; ny: number }, mToN: number, detailed: boolean,
): THREE.Mesh | null {
  if (positions.length === 0) return null
  const local = new Float32Array(positions.length)
  for (let i = 0; i < positions.length; i += 3) {
    local[i] = positions[i] - origin.nx
    local[i + 1] = positions[i + 1] - origin.ny
    local[i + 2] = positions[i + 2]
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(local, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  let material: THREE.Material
  if (detailed) {
    metricAttributes(geometry, mToN, SURFACE_ROUGHNESS.paving_stones, [])
    material = applyGroundDepthNudge(createSurfaceMaterial('asphalt', { opacity: 1 }))
  } else {
    material = applyGroundDepthNudge(new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }))
  }
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'osm-inlays'
  mesh.position.set(origin.nx, origin.ny, 0)
  mesh.renderOrder = 4.5
  return mesh
}

/** Hang the inlay mesh off a built linear layer, keeping its contract. */
function withInlays(layer: LayerMesh<THREE.Object3D>, inlays: THREE.Object3D | null): LayerMesh<THREE.Object3D> {
  if (!inlays) return layer
  if (layer.object instanceof THREE.Group) { layer.object.add(inlays); return layer }
  const group = new THREE.Group()
  group.name = layer.object.name
  // Left at 0 on purpose: three sorts a Group's children AFTER every lower group,
  // whatever their own order, and the paving then covered the metro traces.
  group.add(layer.object, inlays)
  return { ...layer, object: group }
}

/**
 * Aggregate coarseness per linear layer, used for everything the road classes do
 * not cover: ballast, platforms, painted crossings.
 */
const ROUGHNESS_BY_KIND: Record<'road' | 'rail', number> = { road: 0.22, rail: 0.85 }

/** What a path may be laid in and still be pavement, not a track through a park. */
const PAVED_WALKS: ReadonlySet<string> = new Set(['asphalt', 'concrete', 'paving_stones', 'sett', 'cobblestone'])

/** Solve order for the road networks. Softest surfaces land last, so on top. */
const ROAD_CLASSES: readonly RoadClass[] = ['vehicular', 'track', 'pedestrian']

/**
 * A render offset PER ROAD CLASS, metres.
 *
 * ── The flicker this exists to remove ─────────────────────────────────────────
 *
 * The pedestrian and vehicular networks are solved as two separate graphs that
 * "overlap in plan and share no topology at all" — deliberately, because a
 * footway dying on an avenue must not split that avenue into a junction. The
 * consequence is that wherever a path crosses a street, and in a city that is
 * every corner, two ribbons occupy the SAME PLANE at the SAME height.
 *
 * That is exact coplanarity, and `depth-range` says plainly what happens to it:
 * "no depth precision resolves them: Δz is zero at any near plane. That needs
 * polygonOffset or de-duplicated geometry." The buffer resolves 0.36 mm at
 * 300 m here and it does not matter — the two surfaces hold the same depth
 * value, and which one wins is decided per fragment, so the seam crawls as the
 * camera moves.
 *
 * ── Why draw order was not enough ─────────────────────────────────────────────
 *
 * `ROAD_CLASSES` already orders the classes so the softer surface lands last,
 * and the comment above the loop says that is "for coplanar resolution". Draw
 * order settles which fragment is written only when the depth test lets it
 * through, and at equal depth it does not: the later triangle is rejected as
 * often as it is accepted. Order expresses the INTENT correctly and cannot
 * carry it out; this makes the same intent true in the geometry.
 *
 * ── Why centimetres ──────────────────────────────────────────────────────────
 *
 * Big enough to clear the depth buffer with room to spare — 3 cm against
 * 1.2 mm resolvable at a kilometre — and small enough to stay a render offset
 * rather than a structural claim. It never feeds the vertical solver, the same
 * rule `structuralZ` states for every other constant at these call sites.
 */
const CLASS_LIFT_M: Record<RoadClass, number> = {
  vehicular: 0,
  track: 0.03,
  pedestrian: 0.06,
}

/**
 * The same offset for a paved AREA — a square, an esplanade, a pedestrianised
 * street — and it is BELOW every way, which is the point.
 *
 * An area was pushed at the bare seam height, so it shared a plane with
 * whichever class also sat there: all three of them before `CLASS_LIFT_M`, and
 * carriageways still afterwards, since vehicular is the zero rung. A service
 * road crossing a square, or an avenue clipping an esplanade, fought for the
 * same depth exactly as the two networks did.
 *
 * Negative because a square IS the ground the ways are drawn on. A path across
 * a plaza should read as a path across a plaza; lifting the plaza instead would
 * erase the path it carries. That also keeps the class ladder above unchanged,
 * so no carriageway moves.
 */
const PAVED_AREA_LIFT_M = -0.03

/** One stripe per tread where a stair is drawn flat, metres. */
const STAIR_BAND_M = 0.32

/** How much of its way a ribbon is, by length: 1 for a way nothing cuts. */
function shareOfWay(ribbon: RoadRibbon, f: OsmFeature): number {
  const total = lengthOf(f.ring!.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(n.nx, n.ny) }))
  return total > 0 ? Math.min(1, ribbon.startNode.distanceTo(ribbon.endNode) > 0 ? (lengthOf(ribbon.centre)
    + ribbon.centre[0].distanceTo(ribbon.startNode) + ribbon.centre[ribbon.centre.length - 1].distanceTo(ribbon.endNode)) / total : 1) : 1
}
const lengthOf = (pts: ReadonlyArray<THREE.Vector2>): number => pts.reduce((n, p, i) => (i ? n + p.distanceTo(pts[i - 1]) : 0), 0)

/**
 * How far a paved area is grown over relief so neighbouring floors overlap,
 * metres. Wider than any step their independent refinements leave between
 * them on city slopes, and narrower than a kerb, so no outline visibly moves.
 */
const PAVED_AREA_OUTSET_M = 0.35

/**
 * Attach the overhead line masts, if any, and hand back the layer.
 *
 * A line of posts along a corridor is the silhouette that says "main line" from
 * a distance where the rails themselves are a grey smudge — and they are the
 * one piece of rail infrastructure that actually stands up out of the ground.
 */
function finishLinear(
  surface: THREE.Mesh,
  masts: Mast[],
  kind: 'road' | 'rail',
  mToN: number,
  groundZ: (x: number, y: number) => number,
  lift: number,
  count: number,
  assets: Map<string, THREE.BufferGeometry> | null | undefined,
  /** Rings the triangulator refused, carried through so the caller can say so. */
  dropped: number,
  /** Where the railway is drawn in detail, for a detailed city. */
  focus?: THREE.Vector2,
): LayerMesh<THREE.Object3D> {
  if (masts.length === 0) return { object: surface, count, dropped }

  // Those one can come close to are built in full (mast-form); the rest are a shape against the sky.
  const near = focus ? masts.filter((k) => k.at.distanceTo(focus) < MAST_NEAR_M * mToN) : [], rest = near.length ? masts.filter((k) => !near.includes(k)) : masts
  const group = new THREE.Group()
  group.name = `osm-${kind}`
  group.renderOrder = 4
  group.add(surface)
  if (near.length) group.add(...dressedMasts(near, surface, mToN, (x, y) => groundZ(x, y) + lift))
  if (rest.length === 0) return { object: group, count, dropped }

  const authored = assets?.get('catenary-mast') ?? null

  let mastGeo: THREE.BufferGeometry
  let material: THREE.Material
  if (authored) {
    mastGeo = authored.clone()
    // The authored mast carries its own painted metal and concrete footing.
    material = new THREE.MeshStandardMaterial({
      vertexColors: true, metalness: 0.1, roughness: 0.7,
    })
  } else {
    mastGeo = new THREE.CylinderGeometry(MAST_RADIUS_M, MAST_RADIUS_M * 1.5, 1, 5)
    mastGeo.rotateX(Math.PI / 2)
    mastGeo.translate(0, 0, 0.5)
    // Galvanised steel: matte, but not paper. Lit with everything else.
    material = new THREE.MeshStandardMaterial({
      color: MAST_COLOR, metalness: 0.1, roughness: 0.7,
    })
  }

  const posts = new THREE.InstancedMesh(mastGeo, material, rest.length)
  posts.position.copy(surface.position)
  posts.name = `osm-${kind}-masts`
  const m = new THREE.Matrix4()
  const p = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const sc = new THREE.Vector3()
  const zAxis = new THREE.Vector3(0, 0, 1)
  rest.forEach((mast, i) => {
    p.set(mast.at.x-surface.position.x, mast.at.y-surface.position.y, mast.z ?? groundZ(mast.at.x, mast.at.y) + lift)
    // The authored mast is modelled at true size, so it scales like every other
    // prop. The procedural post is a unit cylinder stretched to height.
    if (authored) {
      sc.set(mToN, mToN, mToN)
      q.setFromAxisAngle(zAxis, mast.yaw)
    } else {
      sc.set(MAST_RADIUS_M * mToN, MAST_RADIUS_M * mToN, MAST_HEIGHT_M * mToN)
      q.identity()
    }
    posts.setMatrixAt(i, m.compose(p, q, sc))
  })
  posts.instanceMatrix.needsUpdate = true
  group.add(posts)

  return { object: group, count, dropped }
}

/** Masts with their brackets, and a signal on one in seven, always the same ones. */
function dressedMasts(masts: ReadonlyArray<Mast>, surface: THREE.Object3D, mToN: number, foot: (x: number, y: number) => number): THREE.InstancedMesh[] {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.6 })
  const at = masts.map((mast) => new THREE.Matrix4().compose(
    new THREE.Vector3(mast.at.x - surface.position.x, mast.at.y - surface.position.y, mast.z ?? foot(mast.at.x, mast.at.y)),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), mast.yaw), new THREE.Vector3(mToN * (mast.reach ?? MAST_OFFSET_M) / MAST_OFFSET_M, mToN, mToN)))
  return ([['masts-near', mastForm(MAST_OFFSET_M), at], ['signals', mastSignal(), at.filter((_, i) => i % SIGNAL_EVERY === 3)]] as const).flatMap(([name, form, where]) => {
    if (where.length === 0) return []
    const mesh = new THREE.InstancedMesh(form, material, where.length)
    mesh.name = `osm-rail-${name}`; mesh.position.copy(surface.position); mesh.userData.approximate = true
    where.forEach((m, i) => mesh.setMatrixAt(i, m))
    return [mesh]
  })
}

/**
 * Triangles that fill the wedge left open at each interior vertex of a buffered
 * polyline. Emitted for BOTH sides: the one on the inside of the turn falls
 * within the ribbon already drawn and costs nothing but two triangles, which is
 * far cheaper than working out which side is which.
 */
function centrelineJoins(line: ReadonlyArray<THREE.Vector2>, half: number): THREE.Vector2[][] {
  const out: THREE.Vector2[][] = []
  for (let i = 1; i < line.length - 1; i++) {
    const prev = line[i - 1]
    const at = line[i]
    const next = line[i + 1]

    const n1 = normalOf(prev, at, half)
    const n2 = normalOf(at, next, half)
    if (!n1 || !n2) continue
    // A vertex that does not actually turn leaves no wedge to fill, and its
    // join triangles would be degenerate. A long straight road carries plenty
    // of such vertices, so this is most of them.
    if (Math.abs(n1.x * n2.y - n1.y * n2.x) < half * half * 1e-6) continue

    for (const sign of [1, -1]) {
      out.push([
        at.clone(),
        new THREE.Vector2(at.x + n1.x * sign, at.y + n1.y * sign),
        new THREE.Vector2(at.x + n2.x * sign, at.y + n2.y * sign),
      ])
    }
  }
  return out
}

/** Left-hand normal of a segment, scaled to `half`. Null on a zero-length one. */
function normalOf(a: THREE.Vector2, b: THREE.Vector2, half: number): THREE.Vector2 | null {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len === 0) return null
  return new THREE.Vector2((-dy / len) * half, (dx / len) * half)
}

/**
 * Quads for a DASHED line running along a polyline.
 *
 * The opposite orientation to `dashCentreline`, which lays stripes ACROSS the
 * line it is given — that is a zebra. This cuts the line itself into dash-long
 * runs and buffers each, which is what an edge marking is: a broken line
 * following the crossing rather than crossing it.
 *
 * Walked by arc length and addressed by index, so a degenerate segment cannot
 * spin the loop, and capped for the same reason `dashCentreline` is: a
 * mis-scaled dash would otherwise ask for millions of quads.
 */
export function dashAlong(
  line: ReadonlyArray<THREE.Vector2>, half: number, dash: number, gap: number,
): THREE.Vector2[][] {
  const out: THREE.Vector2[][] = []
  const period = dash + gap
  if (!(dash > 0) || !(period > 0) || line.length < 2) return out

  const at = [0]
  let total = 0
  for (let i = 0; i < line.length - 1; i++) {
    total += line[i].distanceTo(line[i + 1])
    at.push(total)
  }
  if (!(total > 0)) return out
  const count = Math.min(MAX_DASHES, Math.ceil(total / period))

  const pointAt = (sIn: number): THREE.Vector2 => {
    const s = Math.max(0, Math.min(total, sIn))
    let i = 0
    while (i < at.length - 2 && at[i + 1] < s) i++
    const seg = at[i + 1] - at[i]
    const t = seg > 0 ? (s - at[i]) / seg : 0
    return new THREE.Vector2(
      line[i].x + (line[i + 1].x - line[i].x) * t,
      line[i].y + (line[i + 1].y - line[i].y) * t,
    )
  }

  for (let k = 0; k < count; k++) {
    const s0 = k * period
    if (s0 >= total) break
    const s1 = Math.min(total, s0 + dash)
    if (s1 - s0 < 1e-12) continue
    out.push(...bufferCentreline([pointAt(s0), pointAt(s1)], half))
  }
  return out
}

/**
 * Quads for alternating dashes along a polyline — the stripes of a zebra.
 *
 * Walked in arc length so the rhythm is even across segment joins, and the
 * stripes run ACROSS the way, which is the direction of travel of the traffic
 * they interrupt. That is what a zebra looks like from above.
 */
export function dashCentreline(
  line: ReadonlyArray<THREE.Vector2>, half: number, dash: number, gap: number,
): THREE.Vector2[][] {
  const out: THREE.Vector2[][] = []
  const period = dash + gap
  if (!(dash > 0) || !(period > 0) || line.length < 2) return out

  // Cumulative arc length. Everything below indexes into this rather than
  // stepping a running total: these coordinates are normalized (a metre is
  // ~2.5e-8), and at that magnitude a `(travelled + t) % period` walk loses
  // enough precision that the remainder can round to zero and the walk stops
  // advancing. Addressing stripes BY INDEX cannot fail to terminate.
  const cum = [0]
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + line[i - 1].distanceTo(line[i]))
  const total = cum[cum.length - 1]
  if (total <= 0) return out

  const count = Math.floor(total / period) + 1
  // Sanity valve: a mis-scaled dash would otherwise ask for millions of quads.
  if (count > MAX_DASHES) return out

  /** Point and left normal at an arc length along the line. */
  const at = (sAt: number): { p: THREE.Vector2; n: THREE.Vector2 } | null => {
    // `<=` rather than `<`: it steps PAST a degenerate segment (a repeated
    // node, which OSM ways do carry) instead of landing on one and giving up.
    let i = 1
    while (i < cum.length - 1 && cum[i] <= sAt) i++
    const a = line[i - 1]
    const b = line[i]
    const segLen = cum[i] - cum[i - 1]
    if (segLen <= 0) return null
    const t = Math.min(1, Math.max(0, (sAt - cum[i - 1]) / segLen))
    const n = normalOf(a, b, half)
    if (!n) return null
    return { p: a.clone().lerp(b, t), n }
  }

  for (let i = 0; i < count; i++) {
    const s0 = i * period
    const s1 = Math.min(total, s0 + dash)
    if (s1 <= s0) continue
    const A = at(s0)
    const B = at(s1)
    if (!A || !B) continue
    out.push([
      new THREE.Vector2(A.p.x + A.n.x, A.p.y + A.n.y),
      new THREE.Vector2(B.p.x + B.n.x, B.p.y + B.n.y),
      new THREE.Vector2(B.p.x - B.n.x, B.p.y - B.n.y),
      new THREE.Vector2(A.p.x - A.n.x, A.p.y - A.n.y),
    ])
  }
  return out
}

/** Upper bound on stripes per way — a mis-scaled dash must not allocate a city. */
const MAX_DASHES = 4000

/**
 * Points along a polyline at a fixed spacing, offset to one side — where the
 * masts of an overhead line stand. Spacing is walked in arc length so a curve
 * gets the same rhythm as a straight, which is what makes it read as regular
 * infrastructure rather than as scattered posts.
 */
function mastPoints(line: THREE.Vector2[], spacing: number, lateral: number): Mast[] {
  // Everything here is in normalized units; a metre value slipping in would
  // offset the line by a fraction of the planet and spin the walk below.
  if (!Number.isFinite(spacing) || spacing <= 0 || line.length < 2) return []
  const side = offsetCentreline(line, lateral)
  const out: Mast[] = []
  let carried = spacing * 0.5
  for (let i = 0; i < side.length - 1; i++) {
    const a = side[i]
    const b = side[i + 1]
    const seg = a.distanceTo(b)
    if (seg === 0) continue
    // The mast stands `lateral` to one side, so its cantilever has to reach
    // back ACROSS the track. A bare post did not care which way it faced; an
    // authored mast whose arm points down the line instead of over it is the
    // one thing everybody who has stood on a platform would notice.
    const yaw = Math.atan2(b.y - a.y, b.x - a.x) - Math.sign(lateral) * (Math.PI / 2)
    let t = carried
    while (t <= seg) {
      out.push({
        at: new THREE.Vector2(a.x + ((b.x - a.x) * t) / seg, a.y + ((b.y - a.y) * t) / seg),
        yaw,
      })
      t += spacing
    }
    carried = t - seg
  }
  return out
}

/**
 * Shift a polyline sideways by `offset` (signed, normalized units). Used for the
 * two rails of a track; simple per-segment offsetting is enough at this scale
 * because rail alignments have long radii and no sharp corners.
 */
function offsetCentreline(line: THREE.Vector2[], offset: number): THREE.Vector2[] {
  const out: THREE.Vector2[] = []
  for (let i = 0; i < line.length; i++) {
    const prev = line[Math.max(0, i - 1)]
    const next = line[Math.min(line.length - 1, i + 1)]
    const dx = next.x - prev.x
    const dy = next.y - prev.y
    const len = Math.hypot(dx, dy)
    if (len === 0) { out.push(line[i].clone()); continue }
    out.push(new THREE.Vector2(line[i].x - (dy / len) * offset, line[i].y + (dx / len) * offset))
  }
  return out
}

// ── Trees ──────────────────────────────────────────────────────────────────────

/** Cap on rendered trees; beyond this the visual gain is nil and the cost is not. */
export const MAX_TREES = 4000

/**
 * Cap on trees GROWN from greenery polygons, on top of the mapped ones.
 *
 * The cost of a tree here is an instance, not a draw call: every tree in the
 * patch of a given species goes into the same InstancedMesh whether a mapper
 * placed it or this module grew it, so the neighbourhood stays at one draw call
 * per authored species and two per procedural one however many trees there are.
 * That property is the whole reason instancing was chosen and nothing below is
 * allowed to break it.
 *
 * What the number costs is vertex work, and that is why it is not simply large.
 * A wooded site now runs to roughly three times the instances it used to; the
 * budget is thinned by area and by proximity to the model rather than raised
 * further, because a ridge two kilometres out reads identically at half the
 * stems and the near ground does not.
 */
export const MAX_SEEDED_TREES = 8000

/**
 * A tree ready to be written into an instance buffer, wherever it came from.
 *
 * Mapped nodes and grown canopy converge here deliberately. Keeping two paths
 * would have meant two sets of instanced meshes and twice the draw calls, for
 * two things that are the same object once they have a position and a size.
 */
interface PlacedTree {
  id: string
  nx: number
  ny: number
  shape: TreeShape
  totalM: number
  radiusM: number
}

/**
 * Grow trees on every greenery polygon that should have them.
 *
 * Returns positions in NORMALIZED coordinates, converted from the metres the
 * seeding module works in — that module is pure planar geometry and knows
 * nothing about the map projection, which is what keeps it testable in numbers
 * a person can read.
 */
function* seededTrees(
  features: ReadonlyArray<OsmFeature>,
  mToN: number,
  excludeAt: ((nx: number, ny: number) => boolean) | null | undefined,
  regionName: VegetationRegion,
  focus: { nx: number; ny: number },
): Steps<PlacedTree[]> {
  const green = features.filter(
    (f) => f.kind === 'green' && f.ring && f.ring.length >= 3
      && f.style.cover && f.style.cover !== 'bare' && !f.style.plantedApart,
  )
  if (green.length === 0) return []

  // One origin for the whole layer, exactly as the surface builders use: metres
  // measured from a single point keep the arithmetic away from the float32
  // cliff that normalized units fall off at building scale.
  const first = latLonToNormalized(green[0].ring![0].lat, green[0].ring![0].lon)
  const originX = first.nx
  const originY = first.ny

  const toMetres = (pt: LatLonPoint): { x: number; y: number } => {
    const { nx, ny } = latLonToNormalized(pt.lat, pt.lon)
    return { x: (nx - originX) / mToN, y: (ny - originY) / mToN }
  }

  // Procedural trunks must respect paths, paved squares and rail corridors.
  // Surveyed tree points are handled separately and remain authoritative.
  const clearance = yield* plantingClearanceSteps(features, toMetres)
  // Nothing is grown on top of a real tree (OSM or the Barcelona inventory):
  // the seeder only fills the gaps between surveyed ones (F5).
  const realTrees = buildPointKeepOut(features
    .filter((f) => f.kind === 'tree' && f.point && !f.id.startsWith(SEEDED_TREE_PREFIX))
    .map((f) => toMetres(f.point!)))
  // Bamboo is stems, not crowns (japan-lanes-mesh), and rows of graves leave no room for a wood:
  // neither for their own trees nor for those of a larger wood mapped over them.
  const bare = (f: OsmFeature): boolean => !!f.style.bamboo || !!f.style.graves || f.style.garden?.kind === 'dry'
  const kept = buildKeepOut(features.filter((f) => bare(f) && f.ring).map((f) => f.ring!.map(toMetres)))
  const blocked = (x: number, y: number): boolean => clearance(x, y) || realTrees(x, y) || kept(x, y)

  /**
   * What each polygon grows, kept beside the seed regions rather than inside
   * them: `SeedRegion` belongs to a module that is pure planar geometry, and
   * species mixing is not geometry.
   */
  const speciesOf = new Map<string, { cover: GreenCover; tagged: boolean }>(
    green.map((f) => [f.id, { cover: f.style.cover!, tagged: f.style.coverShape !== undefined }]),
  )

  const regions: Array<SeedRegion & { tagged: boolean }> = green.filter((f) => !bare(f)).map((f) => ({
    id: f.id,
    ringM: f.ring!.map(toMetres),
    cover: f.style.cover!,
    // The seeding module wants ONE species per region: it is planar geometry
    // and has no business knowing about mixtures. So it is handed the mix's
    // dominant, and each tree's actual species is resolved below — the layout
    // is the same either way, only the silhouette on top of it changes.
    shape: f.style.coverShape ?? coverSpeciesMix(f.style.cover!, regionName)[0][0],
    // A tagged `leaf_type` is data about this wood and beats any regional
    // guess, so it also stops the mixing: the mapper said what grows here.
    tagged: f.style.coverShape !== undefined,
  }))

  // Proximity to the middle of the patch stands in for "is this in the shot".
  // NOT the camera: a density that depends on where the camera is would mean
  // rebuilding the canopy on every orbit, and one rebuild per camera move is the
  // single thing this architecture refuses to do. The model is at the centre of
  // the query box, it does not move, and it is what every view is of.
  const weighted = regions.map((r) => {
    let cx = 0
    let cy = 0
    for (const pt of r.ringM) { cx += pt.x; cy += pt.y }
    cx /= r.ringM.length
    cy /= r.ringM.length
    // From the model, not from the first park of the list, where the metres are counted from.
    const distanceM = Math.hypot(cx - (focus.nx - originX) / mToN, cy - (focus.ny - originY) / mToN)
    return {
      id: r.id,
      areaM2: ringArea(r.ringM),
      perimeterM: ringPerimeter(r.ringM),
      // Full weight within a couple of hundred metres, tapering to a third at
      // the edge of the query box. Gentle on purpose — a hard falloff would put
      // a visible density seam across the middle of a continuous wood.
      weight: Math.max(0.33, 1 - distanceM / 1400),
    }
  })

  // The yardstick is the forest spacing, for every cover alike: measuring each
  // class against its own would let a site full of sparse parkland claim the
  // same budget as a site full of woodland, which is backwards. Margins are
  // priced in alongside interiors, because both get planted and a budget that
  // ignores half its own spend truncates instead of thinning.
  const byId = new Map(weighted.map((w) => [w.id, w]))
  const density = allocateDensity(weighted, MAX_SEEDED_TREES, (areaM2, id) =>
    naturalTotalFor(areaM2, byId.get(id)?.perimeterM ?? 0, COVER_SPACING_M.forest))

  const holesById = new Map(green.map(f => [f.id, buildKeepOut((f.holes ?? []).map(r => r.map(toMetres)))]))
  const out: PlacedTree[] = []
  for (const region of regions) {
    yield
    if (out.length >= MAX_SEEDED_TREES) break
    const d = density.get(region.id) ?? 1
    const room = MAX_SEEDED_TREES - out.length
    const regionBlocked = (x: number, y: number) => blocked(x, y) || !!holesById.get(region.id)?.(x, y)
    const grown: SeededTree[] = [
      ...seedRegion(region, { density: d, maxTrees: room, blocked: regionBlocked }),
      ...seedFringe(region, { density: d, maxTrees: Math.max(0, room - 1), blocked: regionBlocked }),
    ]
    for (const t of grown) {
      if (out.length >= MAX_SEEDED_TREES) break
      const nx = originX + t.x * mToN
      const ny = originY + t.y * mToN
      if (excludeAt?.(nx, ny)) continue
      const species = speciesOf.get(region.id)
      out.push({
        id: t.id, nx, ny,
        // Untagged: the wood is a mixture, drawn per tree from the region's
        // mix. Tagged: the mapper already answered, for every tree in it.
        shape: region.tagged || !species
          ? regionalShape(t.shape, regionName)
          : speciesFor(t.id, species.cover, regionName),
        totalM: t.heightM, radiusM: t.radiusM,
      })
    }
  }
  return out
}

/**
 * Instanced trees: one cone canopy + one cylinder trunk, each an InstancedMesh.
 * Two draw calls for the whole neighbourhood, which is what makes thousands of
 * trees affordable. Deliberately low-poly — at map scale a tree is a silhouette,
 * and detail here would buy nothing but triangles.
 */
/**
 * Which authored asset stands in for which species. The rest stay procedural.
 *
 * All four silhouettes are authored now. `broadleaf` names the plain one; the
 * regional variants (blossom, olive) are chosen per tree below and fall back to
 * this entry when their asset did not load, so a partial download degrades to
 * plain broadleaf rather than to a procedural cone standing in a showcase view.
 */
const AUTHORED_TREE: Partial<Record<TreeShape, string>> = {
  broadleaf: 'tree-broadleaf',
  needleleaf: 'tree-conifer',
  columnar: 'tree-columnar',
  palm: 'tree-palm',
}

/** Authored assets that Presentation redraws as leaf cards (T-367). */
const LEAF_CARD_SPECIES: Record<string, CardSpecies | undefined> = {
  'tree-broadleaf': 'broadleaf', 'tree-blossom': 'broadleaf', 'tree-olive': 'broadleaf', 'tree-conifer': 'conifer',
}

/** Authored asset per broadleaf variant — see `broadleafVariant`. */
const AUTHORED_BROADLEAF: Record<BroadleafVariant, string> = {
  plain: 'tree-broadleaf',
  blossom: 'tree-blossom',
  olive: 'tree-olive',
}

/**
 * An authored tree scaled into a unit box — base on z=0, one unit tall, one
 * unit across — so the instance matrix can size it from the OSM crown radius
 * and height exactly as the procedural canopies are sized.
 *
 * It also derives LEAFNESS from the baked vertex colour. The Blender build
 * paints bark brown and foliage green, so green dominance separates the two
 * without a second attribute to author, and that is what lets a per-instance
 * tint recolour the canopy while leaving the trunk brown. Without it, tinting
 * an instanced tree tints its trunk too, and a forest of green trunks is worse
 * than a forest of identical greens.
 */
function unitTree(source: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const col = source.getAttribute('color')
  if (!col) return null

  const geo = source.clone()
  geo.computeBoundingBox()
  const bb = geo.boundingBox!
  const height = Math.max(1e-9, bb.max.z - bb.min.z)
  const radius = Math.max(1e-9, Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y) / 2)
  geo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z)
  geo.scale(1 / radius, 1 / radius, 1 / height)

  const c = geo.getAttribute('color')
  const leaf = new Float32Array(c.count)
  for (let i = 0; i < c.count; i++) {
    const g = c.getY(i)
    leaf[i] = g > c.getX(i) && g > c.getZ(i) * 0.9 ? 1 : 0
  }
  geo.setAttribute('aLeaf', new THREE.BufferAttribute(leaf, 1))
  softenCrownNormals(geo, leaf)
  return geo
}

/**
 * Stylized crown shading (T-364): bend the leaves' normals toward the normal
 * of the ellipsoid the crown fills, so the canopy is lit as one soft, rounded
 * mass instead of a cluster of hard facets. Bark keeps its own normals. Done
 * once on the CPU per species: no shader cost, and the cheap path (unlit)
 * ignores normals anyway.
 */
export function softenCrownNormals(geo: THREE.BufferGeometry, leaf: ArrayLike<number>, amount = 0.8): void {
  const p = geo.getAttribute('position')
  if (!p) return
  // Authored crowns may ship without normals (the shader then derives flat
  // facets per pixel): give them geometric ones first, then soften those.
  if (!geo.getAttribute('normal')) geo.computeVertexNormals()
  const n = geo.getAttribute('normal')
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity)
  const v = new THREE.Vector3()
  let any = false
  for (let i = 0; i < p.count; i++) {
    if (!leaf[i]) continue
    v.set(p.getX(i), p.getY(i), p.getZ(i)); lo.min(v); hi.max(v); any = true
  }
  if (!any) return
  const c = lo.clone().add(hi).multiplyScalar(0.5)
  const h = hi.clone().sub(lo).multiplyScalar(0.5).max(new THREE.Vector3(1e-6, 1e-6, 1e-6))
  const r = new THREE.Vector3()
  const out = new Float32Array(n.count * 3)
  for (let i = 0; i < n.count; i++) {
    v.set(n.getX(i), n.getY(i), n.getZ(i))
    if (leaf[i]) {
      r.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c).divide(h).divide(h).normalize()
      v.lerp(r, amount).normalize()
    }
    out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3))
}

/**
 * Lit material for the authored trees, with a per-instance foliage tint that
 * only touches the leaves.
 */
function createAuthoredTreeMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 0, roughness: 0.86,
  })
  mat.name = 'authored-tree'
  mat.customProgramCacheKey = () => 'authored-tree'
  // Wind sway on the map clock (setSurfaceTime finds `uniforms` + `animated`).
  const uniforms = { uTime: { value: 0 } }
  mat.userData.uniforms = uniforms
  mat.userData.animated = true
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute float aLeaf;
        attribute vec3 aTint;
        uniform float uTime;
        varying float vLeafness;
        varying vec3 vLeafTint;
        varying float vUp;
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        vLeafness = aLeaf;
        vLeafTint = aTint;
        vUp = position.z;
        #ifdef USE_INSTANCING
          // A breeze: the crown sways more toward the top, each tree on its
          // own phase so a wood ripples rather than marching in step.
          vec2 seat = instanceMatrix[3].xy * 4.0e5;
          float ph = (fract(seat.x) + fract(seat.y * 1.31)) * 6.2832;
          float hh = clamp(position.z, 0.0, 1.0);
          float gust = sin(uTime * 1.2 + ph) * 0.6 + sin(uTime * 2.7 + ph * 1.7) * 0.25;
          transformed.xy += vec2(0.8, 0.45) * gust * 0.04 * hh * hh * (0.35 + 0.65 * aLeaf);
        #endif
      `)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying float vLeafness;
        varying vec3 vLeafTint;
        varying float vUp;
      `)
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vLeafTint, vLeafness * 0.9);
        // Painterly grade: sunlit tops warm toward yellow-green, the skirt
        // cools toward teal - colour turns with the form, not only value.
        vec3 grade = mix(vec3(0.80, 0.93, 1.02), vec3(1.10, 1.05, 0.78), smoothstep(0.3, 1.0, vUp));
        diffuseColor.rgb *= mix(vec3(1.0), grade, vLeafness);
      `)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        #include <emissivemap_fragment>
        // Soft rim against the sky.
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.92, 0.7) * rim * 0.5 * vLeafness;
      `)
  }
  return mat
}

/**
 * Everything standing on the roofs: chimneys, plant, tanks, stair overruns.
 *
 * Showcase only, and on the same rule as the platform shelter — there is NO
 * procedural fallback. A grey box on a roof is worse than a bare roof, because
 * a bare roof is merely plain while a wrong box is a mistake the viewer can name.
 *
 * The anchors come from `roof-props`, which is pure arithmetic; this function
 * only turns them into instanced meshes. One draw call per KIND — four for a
 * whole city, however many roofs it has.
 */
export function buildRoofPropLayer(
  buildings: ReadonlyArray<RoofPropBuilding>,
  opts: LayerMeshOptions,
): LayerMesh<THREE.Group> | null {
  if (!opts.assets) return null
  const frame = groundFrameFor(opts)
  const mToN = frame.mToN

  const anchors = roofPropAnchors(buildings, {
    anchorLat: opts.anchorLat, anchorLon: opts.anchorLon,
  })
  if (anchors.length === 0) return null

  const byKind = new Map<RoofPropKind, RoofProp[]>()
  for (const a of anchors) {
    const list = byKind.get(a.kind)
    if (list) list.push(a)
    else byKind.set(a.kind, [a])
  }

  const group = new THREE.Group()
  group.name = 'osm-roof-props'
  // With the buildings, not over them: these ARE part of the building mass and
  // must sort against it the same way.
  group.renderOrder = 5

  const m = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const scale = new THREE.Vector3(mToN, mToN, mToN)
  const zAxis = new THREE.Vector3(0, 0, 1)
  let count = 0

  for (const [kind, list] of byKind) {
    const geo = opts.assets.get(ROOF_PROP_ASSET[kind])
    if (!geo) continue
    const mesh = new THREE.InstancedMesh(
      geo.clone(),
      // Painted metal and render. Rougher than vehicle paint: rooftop plant is
      // weathered, and a mirror-finish air handler is the giveaway of a prop
      // that was given a material rather than a surface.
      new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.74 }),
      list.length,
    )
    mesh.name = `osm-roof-${kind}`
    list.forEach((a, i) => {
      // The anchor's height is measured from the building's BASE, so the ground
      // under the building is added here — the same datum every other layer
      // stands on. Getting this from the prop's own x/y instead would put a
      // chimney on a slope at the height of the slope, not of its house.
      pos.set(a.nx, a.ny, frame.groundZ(a.nx, a.ny) + a.deckM * mToN)
      quat.setFromAxisAngle(zAxis, a.yaw)
      mesh.setMatrixAt(i, m.compose(pos, quat, scale))
    })
    mesh.instanceMatrix.needsUpdate = true
    group.add(mesh)
    count += list.length
  }

  if (count === 0) return null
  return { object: group, count, dropped: 0 }
}

/** Which authored asset stands for which rooftop anchor. */
const ROOF_PROP_ASSET: Record<RoofPropKind, string> = {
  chimney: 'roof-chimney',
  hvac: 'roof-hvac',
  tank: 'roof-tank',
  stairbox: 'roof-stairbox',
}

/** The canopy, plus where its SEEDED trees stand (procedural, T-359). */
export interface TreeLayerMesh extends LayerMesh<THREE.Group> {
  seeded: SeededTreePoint[]
}

export function buildTreeLayer(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
): TreeLayerMesh | null {
  return runToEnd(treeLayerSteps(features, opts))
}

/**
 * `buildTreeLayer`, handing the main thread back between seeded woods and
 * species — see `steps`. Same canopy either way; `undefined` means `alive()`
 * cancelled it.
 */
export function buildTreeLayerSliced(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
  slice: SliceOptions = {},
): Promise<TreeLayerMesh | null | undefined> {
  return runSliced(treeLayerSteps(features, opts), slice)
}

function* treeLayerSteps(
  features: ReadonlyArray<OsmFeature>,
  opts: LayerMeshOptions,
): Steps<TreeLayerMesh | null> {
  const frame = groundFrameFor(opts)
  const mToN = frame.mToN

  // Mapped nodes first — somebody stood on that pavement and recorded that
  // tree, and a surveyed position outranks a grown one wherever the two meet.
  const mapped: PlacedTree[] = features
    .filter((f) => f.kind === 'tree' && f.point)
    .slice(0, MAX_TREES)
    .map((f) => {
      const shape = f.style.treeShape ?? 'broadleaf'
      const { nx, ny } = latLonToNormalized(f.point!.lat, f.point!.lon)
      return {
        id: f.id,
        nx,
        ny,
        shape,
        // Deterministic per-tree variation: same tree, same look, every time.
        totalM: jitter(f.id, 0, f.height.heightM, 0.22),
        radiusM: jitter(
          f.id, 1, (f.style.crownRadiusM ?? 3) * TREE_PROPORTIONS[shape].crown, 0.25,
        ),
      }
    })

  // Untagged woods are given the species their part of the world grows. Without
  // a longitude there is no region to ask, so the guess falls back to the
  // broadleaf-dominant default rather than inventing a location.
  const regionName: VegetationRegion = opts.anchorLon === undefined
    ? 'generic'
    : vegetationRegion(opts.anchorLat, opts.anchorLon, opts.anchorElevationM)
  const parkKeepOut = isShanghai(opts.anchorLat, opts.anchorLon) ? buildKeepOut(features.flatMap(f => {
    if (!f.ring) return []
    if (f.kind === 'green' && f.style.cover === 'bare') return [f.ring.map(p => {
      const n=latLonToNormalized(p.lat,p.lon);return {x:n.nx/mToN,y:n.ny/mToN}
    })]
    if (f.kind !== 'road') return []
    const line=f.ring.map(p=>{const n=latLonToNormalized(p.lat,p.lon);return new THREE.Vector2(n.nx,n.ny)})
    return bufferCentreline(line,((f.widthM??2)/2+1.2)*mToN).map(r=>r.map(p=>({x:p.x/mToN,y:p.y/mToN})))
  })) : null
  const excludePlanting = (x:number,y:number) => !!opts.excludeAt?.(x,y) || !!parkKeepOut?.(x/mToN,y/mToN)
  yield
  const grown = yield* seededTrees(features, mToN, excludePlanting, regionName, latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0))
  // Presentation, mountain sites (T-366): species by altitude and aspect, so
  // conifer bands climb the slopes and the shaded side, broadleaf the valley.
  const showcaseLook = opts.quality === 'detailed' && !!opts.assets && frame.hasTerrain
    && isMontane(opts.anchorLat, opts.anchorElevationM)
  const focusN = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  if (showcaseLook) {
    const z0 = frame.groundZ(focusN.nx, focusN.ny)
    const d = 8 * mToN
    for (const t of grown) {
      const relief = (frame.groundZ(t.nx, t.ny) - z0) / mToN
      // Map +y is north: ground rising to the south faces north.
      const slopeNS = (frame.groundZ(t.nx, t.ny - d) - frame.groundZ(t.nx, t.ny + d)) / (2 * d)
      t.shape = altitudeShape(t.id, t.shape, relief, Math.max(-1, Math.min(1, slopeNS * 3)))
    }
  }
  const toneAt = (nx: number, ny: number): [number, number, number] =>
    showcaseLook ? clumpTone((nx - focusN.nx) / mToN, (ny - focusN.ny) / mToN) : [1, 1, 1]
  const trees = [...mapped, ...grown]
  if (trees.length === 0) return null
  const focus = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  // Spend the regional mesh budget near the model; distant trees retain their
  // existing geometry and positions instead of disappearing when detail rises.
  const regionalTrees = new Set(isShanghai(opts.anchorLat, opts.anchorLon) ? [...trees]
    .filter(t => Math.hypot(t.nx-focus.nx,t.ny-focus.ny)/mToN < 850)
    .sort((a,b) => Math.hypot(a.nx-focus.nx,a.ny-focus.ny)-Math.hypot(b.nx-focus.nx,b.ny-focus.ny) || a.id.localeCompare(b.id))
    .slice(0,1800).map(t => t.id) : [])

  const group = new THREE.Group()
  group.name = 'osm-trees'
  group.renderOrder = 4
  // Matrices are float32: written in world units, a tree in Barcelona snapped to
  // a 45 cm grid northwards and every crown came out dented. Local ones do not.
  const originN = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  group.position.set(originN.nx, originN.ny, 0)

  const m = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const scale = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const color = new THREE.Color()
  const zAxis = new THREE.Vector3(0, 0, 1)

  /**
   * Everything a placed tree needs, derived once and shared by both meshes.
   *
   * Every tree stands on the REAL ground, sampled where it is — which is what
   * makes a wood follow the hillside it grew on instead of hovering over one
   * height for the whole polygon.
   */
  const measure = (t: PlacedTree) => {
    const p = TREE_PROPORTIONS[t.shape]
    return {
      shape: t.shape, p, nx: t.nx, ny: t.ny,
      baseZ: frame.groundZ(t.nx, t.ny),
      totalM: t.totalM,
      radiusM: crownRadiusFor(t.radiusM, t.totalM, t.shape, !t.id.startsWith(SEEDED_TREE_PREFIX)),
      trunkM: t.totalM * p.trunk,
    }
  }

  // One instanced mesh per species: a handful of draw calls for the whole
  // canopy, no matter how many trees the neighbourhood has. Mapped and grown
  // trees share these meshes rather than getting their own — which is what
  // keeps that count independent of where the trees came from.
  const bySpecies = new Map<TreeShape, PlacedTree[]>()
  for (const t of trees) {
    const list = bySpecies.get(t.shape)
    if (list) list.push(t)
    else bySpecies.set(t.shape, [t])
  }

  // Detailed ground with unlit trees standing on it looks worse than both did
  // before, so the canopies join the same sun. `clump` breaks the silhouette
  // into leaf masses; the trunk reuses the material with it turned down and no
  // backlit glow, since bark does not transmit light.
  const sun = opts.sun ?? FALLBACK_SUN
  const detailed = opts.quality === 'detailed'
  // Painted once a page, each in a step of its own.
  if (detailed) { leafMass(); yield; crownAtlas(); yield }

  /**
   * Split one species into the authored assets that can stand for it.
   *
   * Only broadleaf splits, and only when the variant's own asset is present.
   * The draw-call property is preserved by construction: this returns one group
   * per ASSET, never one per tree, so the count still depends on how many
   * distinct trees exist and not on how many are planted.
   */
  const byAsset = (shape: TreeShape, subset: PlacedTree[]): Array<[string, PlacedTree[]]> => {
    const base = AUTHORED_TREE[shape]
    if (base && isShanghai(opts.anchorLat, opts.anchorLon) && opts.assets?.has('shanghai/tree-camphor') &&
        (shape === 'broadleaf' || shape === 'needleleaf' || shape === 'columnar')) {
      const groups = new Map<string, PlacedTree[]>()
      for (const t of subset) {
        const name = !regionalTrees.has(t.id) ? base : shape !== 'broadleaf' ? 'shanghai/tree-metasequoia'
          : variate(t.id, 17) < .18 ? 'shanghai/tree-willow'
          : variate(t.id, 17) < .38 ? 'shanghai/tree-ginkgo' : 'shanghai/tree-camphor'
        const resolved = opts.assets.has(name) ? name : base
        const list = groups.get(resolved) ?? []; list.push(t); groups.set(resolved, list)
      }
      return [...groups]
    }
    if (shape !== 'broadleaf' || !base) return base ? [[base, subset]] : []
    const groups = new Map<string, PlacedTree[]>()
    for (const t of subset) {
      const wanted = AUTHORED_BROADLEAF[broadleafVariant(t.id, regionName)]
      // A variant whose asset did not load falls back to plain broadleaf, which
      // is the difference between a missing download and a missing tree.
      const name = opts.assets?.get(wanted) ? wanted : base
      const list = groups.get(name)
      if (list) list.push(t)
      else groups.set(name, [t])
    }
    return [...groups]
  }

  const lean = new THREE.Quaternion()
  const leanAxis = new THREE.Vector3()
  for (const [shape, subset] of bySpecies) {
    yield
    // Showcase: one authored mesh IS the whole tree — trunk, limbs and crown in
    // a single instanced draw, half the draw calls of the procedural pair.
    const groups = byAsset(shape, subset)
      .map(([name, list]) => {
        const authored = opts.assets?.get(name) ?? null
        return { name, list, unit: authored ? unitTree(authored) : null }
      })
      .filter((g) => g.unit !== null)

    if (groups.length > 0) {
      for (const g of groups) {
        const unit = g.unit!
        // Presentation (T-367): broadleaf and conifer crowns become leaf
        // cards — alpha-tested foliage lit as a volume — instead of the
        // smooth authored blobs. Regional assets (Shanghai, palms, poplars)
        // keep their authored meshes.
        const cardSpecies = LEAF_CARD_SPECIES[g.name]
        const cards = !!cardSpecies && leafAtlas() !== null
        const mesh = cards
          ? new THREE.InstancedMesh(leafCardGeometry(cardSpecies!), createLeafCardMaterial({ sun, mToN }), g.list.length)
          : new THREE.InstancedMesh(unit, createAuthoredTreeMaterial(), g.list.length)
        const meshGeo = mesh.geometry
        if (cards) {
          // Shadows cut by the leaf alpha, not by each card's square.
          mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking, map: leafAtlas(), alphaTest: 0.42, side: THREE.DoubleSide,
          })
        }
        // Named by SPECIES, not by asset file: 'tree-broadleaf' is the plain
        // broadleaf, and a layer name that leaked the filename would change the
        // name of a mesh nothing else about it changed.
        mesh.name = `osm-trees-${g.name.replace(/^tree-/, '')}-authored`
        const tint = new Float32Array(g.list.length * 3)
        g.list.forEach((placed, i) => {
          const t = measure(placed)
          quat.setFromAxisAngle(zAxis, variate(placed.id, 4) * Math.PI * 2)
          // Base-anchored: the authored geometry stands on its own z=0, so the
          // trunk meets the ground without the crown/trunk split the procedural
          // canopies need.
          pos.set(t.nx - originN.nx, t.ny - originN.ny, t.baseZ)
          // Break the stamped look (T-364): each crown a little wider one way
          // than the other, squatter or lankier, and leaning a few degrees.
          // Presentation widens the spread (T-366): squat bushy crowns beside
          // tall narrow ones, not one lollipop stamped across a hillside.
          const spread = showcaseLook ? 0.6 : 0.36
          const sx = 1 - spread / 2 + variate(placed.id, 21) * spread, sy = 1 - spread / 2 + variate(placed.id, 22) * spread
          const tall = showcaseLook ? 0.76 + variate(placed.id, 23) * 0.5 : 0.88 + variate(placed.id, 23) * 0.24
          scale.set(t.radiusM * mToN * sx, t.radiusM * mToN * sy, t.totalM * mToN * tall)
          lean.setFromAxisAngle(leanAxis.set(Math.cos(variate(placed.id, 24) * 6.283), Math.sin(variate(placed.id, 24) * 6.283), 0), (variate(placed.id, 25) - 0.5) * 0.12)
          quat.premultiply(lean)
          mesh.setMatrixAt(i, m.compose(pos, quat, scale))
          const [r0, g0, b0] = foliageColor(placed.id, shape, regionName)
          const k = toneAt(placed.nx, placed.ny)
          const base: [number, number, number] = [Math.min(1, r0 * k[0]), Math.min(1, g0 * k[1]), Math.min(1, b0 * k[2])]
          const [r, gr, b] = showcaseLook ? lushAccent(placed.id, shape, base) : base
          tint[i * 3] = r
          tint[i * 3 + 1] = gr
          tint[i * 3 + 2] = b
        })
        mesh.instanceMatrix.needsUpdate = true
        meshGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3))
        group.add(mesh)
        if (cards) {
          // Soft contact shadow under every card tree: one transparent draw.
          const disc = new THREE.InstancedMesh(contactShadowGeometry(), contactShadowMaterial(), g.list.length)
          disc.name = `${mesh.name}-contact`
          disc.renderOrder = 3
          disc.userData.noShadow = true
          g.list.forEach((placed, i) => {
            const t = measure(placed)
            pos.set(t.nx - originN.nx, t.ny - originN.ny, t.baseZ + 0.05 * mToN)
            const rr = t.radiusM * 0.9 * mToN
            disc.setMatrixAt(i, m.compose(pos, quat.identity(), scale.set(rr, rr, 1)))
          })
          disc.instanceMatrix.needsUpdate = true
          group.add(disc)
        }
      }
      continue
    }

    const treeUniforms = { uTime: { value: 0 }, uNearR: { value: 1 } }
    const canopy = new THREE.InstancedMesh(
      detailed ? canopyGeometry(shape) : shadeCrown(canopyGeometry(shape)),
      // Unlit, a crown has no shade side of its own: half the light is what one shows on average.
      detailed ? createCrownMaterial(treeUniforms, shape) : new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb4b8b0 }), subset.length,
    )
    canopy.name = `osm-trees-${shape}`
    const trunks = new THREE.InstancedMesh(
      trunkGeometry(shape),
      detailed ? createFarTrunkMaterial(treeUniforms, TRUNK_COLOR) : new THREE.MeshBasicMaterial({ color: TRUNK_COLOR }), subset.length,
    )
    trunks.name = `osm-trunks-${shape}`
    const base = crownBase(shape), whole: NearTree[] = []
    const unitCrown = new THREE.Matrix4().makeTranslation(0, 0, base).multiply(new THREE.Matrix4().makeScale(1, 1, 1 - base))

    subset.forEach((placed, i) => {
      const t = measure(placed)
      // Turned, a couple of degrees out of plumb, and a little wider one way:
      // street trees reach for the light, and a row of clones is the giveaway.
      quat.setFromAxisAngle(zAxis, variate(placed.id, 4) * Math.PI * 2)
      const bearing = variate(placed.id, 24) * Math.PI * 2
      lean.setFromAxisAngle(leanAxis.set(Math.cos(bearing), Math.sin(bearing), 0), (variate(placed.id, 25) - 0.5) * 0.08)
      quat.premultiply(lean)
      pos.set(t.nx - originN.nx, t.ny - originN.ny, t.baseZ)
      const wide = 0.9 + variate(placed.id, 21) * 0.2
      const tree = new THREE.Matrix4().compose(pos, quat, scale.set(t.radiusM * wide * mToN, t.radiusM * (2 - wide) * mToN, t.totalM * mToN))
      // The crown fills the tree from its species' own height up; the tree
      // keeps its tagged height whatever share of it is trunk.
      canopy.setMatrixAt(i, m.multiplyMatrices(tree, unitCrown))
      const fc = foliageColor(placed.id, t.shape, regionName), k = toneAt(placed.nx, placed.ny)
      canopy.setColorAt(i, color.setRGB(fc[0] * k[0], fc[1] * k[1], fc[2] * k[2]))
      const trunkM = trunkRadiusM(t.radiusM, t.totalM, shape)
      trunks.setMatrixAt(i, m.compose(pos, quat, scale.set(trunkM * mToN, trunkM * mToN, t.totalM * (base + (1 - base) * 0.18) * mToN)))
      if (detailed) whole.push({ x: pos.x, y: pos.y, z: pos.z, matrix: tree, trunkM })
    })

    canopy.instanceMatrix.needsUpdate = true
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true
    trunks.instanceMatrix.needsUpdate = true
    group.add(trunks, canopy)
    if (detailed && !forcesFastFidelity()) group.add(attachNearTrees(canopy, whole, shape, treeUniforms, mToN, TRUNK_COLOR))
  }

  // Presentation only (T-365): shrubs at the feet of the trees and grass clumps
  // across the open ground near the model. Two more draws, bounded instances.
  if (detailed && opts.assets && frame.hasTerrain) {
    const under = yield* undergrowthMeshes(features, trees, opts, frame, focus, sun)
    if (under) group.add(...under)
  }

  // Where the grown trees stand, for the provenance map and the census: they
  // are procedural and must be counted as such (T-359, D-353).
  const seeded = grown.map((t) => { const ll = normalizedToLatLon(t.nx, t.ny); return { id: t.id, lat: ll.lat, lon: ll.lon, shape: t.shape } })
  return { object: group, count: trees.length, seeded }
}


/** Unit shrub: a squashed low-poly blob resting on z=0, one unit across. */
function shrubGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.5, 0)
  g.translate(0, 0, 0.32)
  return g
}

/** Unit grass clump: nine tapered blades fanning from a common foot, one unit tall. */
function grassClumpGeometry(): THREE.BufferGeometry {
  const pos: number[] = []
  const nrm: number[] = []
  const BLADES = 9
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * Math.PI * 2 + (i % 2) * 0.35
    const c = Math.cos(a), sn = Math.sin(a)
    // Feet spread over the clump, tips leaning out: a tussock, not a star.
    const fx = c * 0.12, fy = sn * 0.12
    const w = 0.13
    const lean = 0.22 + (i % 3) * 0.09
    const h = 1 - (i % 3) * 0.2
    pos.push(fx - sn * w, fy + c * w, 0, fx + sn * w, fy - c * w, 0, c * lean, sn * lean, h)
    // Up-facing normals: grass lit like the ground it grows from, no dark backs.
    for (let k = 0; k < 3; k++) nrm.push(c * 0.3, sn * 0.3, 0.95)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  return g
}

function* undergrowthMeshes(
  features: ReadonlyArray<OsmFeature>,
  trees: ReadonlyArray<PlacedTree>,
  opts: LayerMeshOptions,
  frame: ReturnType<typeof groundFrameFor>,
  focus: { nx: number; ny: number },
  sun: NonNullable<LayerMeshOptions['sun']>,
): Steps<THREE.InstancedMesh[] | null> {
  const mToN = frame.mToN
  const toMetres = (pt: LatLonPoint) => {
    const { nx, ny } = latLonToNormalized(pt.lat, pt.lon)
    return { x: (nx - focus.nx) / mToN, y: (ny - focus.ny) / mToN }
  }
  const clearance = yield* plantingClearanceSteps(features, toMetres)
  const blocked = (x: number, y: number) =>
    clearance(x, y) || !!opts.excludeAt?.(focus.nx + x * mToN, focus.ny + y * mToN)
  // Grass is a lawn, not a tree: it grows right up to the house (T-367).
  const grassBlocked = (x: number, y: number) =>
    clearance(x, y) || !!(opts.footprintAt ?? opts.excludeAt)?.(focus.nx + x * mToN, focus.ny + y * mToN)
  const greens = features
    .filter((f) => f.kind === 'green' && f.ring && f.ring.length >= 3 && f.style.cover && f.style.cover !== 'bare')
    .map((f) => f.ring!.map(toMetres))
  yield
  const { shrubs, grass } = seedUndergrowth({
    trees: trees.map((t) => ({ id: t.id, x: (t.nx - focus.nx) / mToN, y: (t.ny - focus.ny) / mToN, radiusM: t.radiusM })),
    greens,
    openGround: isMontane(opts.anchorLat, opts.anchorElevationM),
    blocked,
    grassBlocked,
  })
  if (shrubs.length + grass.length === 0) return null
  const m = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const scale = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const zAxis = new THREE.Vector3(0, 0, 1)
  const color = new THREE.Color()
  const out: THREE.InstancedMesh[] = []
  const build = (
    list: UndergrowthPlant[], geometry: THREE.BufferGeometry, name: string,
    tone: (id: string) => [number, number, number],
  ) => {
    if (list.length === 0) return
    const material = createFoliageMaterial({ sun, clump: name === 'osm-shrubs' ? 1 : 0.6 })
    if (name !== 'osm-shrubs') material.side = THREE.DoubleSide
    const mesh = new THREE.InstancedMesh(geometry, material, list.length)
    mesh.name = name
    list.forEach((p, i) => {
      const nx = focus.nx + p.x * mToN, ny = focus.ny + p.y * mToN
      quat.setFromAxisAngle(zAxis, variate(p.id, 57) * Math.PI * 2)
      // Sunk a little, so no clump floats over a downhill side.
      pos.set(nx - focus.nx, ny - focus.ny, frame.groundZ(nx, ny) - 0.08 * mToN)
      scale.set(p.radiusM * 2 * mToN, p.radiusM * 2 * mToN * (0.8 + variate(p.id, 58) * 0.4), p.heightM * mToN)
      mesh.setMatrixAt(i, m.compose(pos, quat, scale))
      mesh.setColorAt(i, color.setRGB(...tone(p.id)))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    out.push(mesh)
  }
  // Painted palette: deep bush greens with the odd olive and autumn-warm one;
  // grass a sunlit yellow-green so the clumps catch the golden light.
  build(shrubs, shrubGeometry(), 'osm-shrubs', (id) => {
    const v = variate(id, 59)
    // Flowering scrub (T-367): broom yellow, heather pink, white rose among
    // the greens, so the margins of the wood read as alive, not as filler.
    return v < 0.07 ? [0.85, 0.70, 0.12] : v < 0.13 ? [0.72, 0.36, 0.56] : v < 0.17 ? [0.85, 0.85, 0.78]
      : v < 0.3 ? [0.30, 0.44, 0.12] : [0.14 + v * 0.06, 0.34 + v * 0.1, 0.10]
  })
  build(grass, grassClumpGeometry(), 'osm-grass-clumps', (id) => {
    const v = variate(id, 66)
    // Ground-matched greens with the odd dry stem: the sward should read as
    // the meadow standing up, not as yellow confetti on it.
    // Wildflower tufts among the grass: buttercup, daisy, poppy, cornflower.
    return v < 0.05 ? [0.95, 0.78, 0.10] : v < 0.08 ? [0.95, 0.95, 0.88] : v < 0.1 ? [0.85, 0.20, 0.12]
      : v < 0.12 ? [0.35, 0.45, 0.90] : v < 0.17 ? [0.52, 0.50, 0.24] : [0.24 + v * 0.1, 0.44 + v * 0.1, 0.12]
  })
  return out
}

/** Dispose a layer's GPU resources, whatever shape it took. */
export function disposeLayer(object: THREE.Object3D): void {
  object.removeFromParent()
  object.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.geometry) mesh.geometry.dispose()
    const mat = mesh.material
    if (Array.isArray(mat)) for (const mm of mat) mm.dispose()
    else if (mat) (mat as THREE.Material).dispose()
  })
}
