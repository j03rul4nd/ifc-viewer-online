// ─── geo-system ───────────────────────────────────────────────────────────────
// GIS lifecycle owner (plan T6 + T9). createGeoSystem() owns ALL Three.js GPU
// resources of map mode (geoRoot group, basemap engine, terrain); geoStore owns
// the product state. The viewer only carries a ~15-line lazy hook (getGeo()).
//
// Invariants enforced here:
//   INV-2 — the map aligns to the model, never the reverse: the model is never
//           moved/scaled; the basemap group receives the full GeoRootTransform.
//   INV-3 — scoped environment overrides: everything touched on enable() is
//           snapshotted and restored EXACTLY on disable().
//
// This module is loaded via dynamic import (separate chunk) — never import it
// statically from entry-path code.

import { tunnelAxes, type TunnelAxis } from './tunnel-axis'
import { tunnelSets } from './tunnel-set'
import { readAlignments, type AlignmentSource, type ReadAlignment } from './alignment-read'
import { isMontane, variate } from './feature-variation'
import * as THREE from 'three'
import { createBasemapEngine, type BasemapEngine } from './basemap-engine'
import { createQualityGovernor, lodResolution } from './basemap/tile-quality'
import type { Ray6 } from './building-hulls'
import { castFeatures, featureOfFace, featureTrianglesOf } from './district-pick'
import { cellsWanted, packingWanted, packObjectsSteps } from './city-batches'
import { shrinkLayer } from './city-lod-budget'
import { createCityLevels, levelsWanted, shareOutInstances, type LevelStats } from './city-levels'
import { createCityLod, type CityLod, type CityLodStats } from './city-lod'
import { ownedStreets } from './city-streets-owned'
import { cityTriangleBudget, cityByteBudget, cityAdmitTriangles } from './city-cells'
import { loadTileJson } from './basemap/tilejson'
import { OPENFREEMAP_TILEJSON } from './providers'
import { isMemoryConstrained } from '../loading/device-profile'
import { buildTerrainPatch, tileNormalizedCenter, TERRAIN_EDGE_FADE, type GroundUnder, type TerrainPatch } from './geo-terrain'
import { footprintToMap } from './footprint/to-map'
import { footprintFromFragments, footprintFromObjects, withOrigin, type FragmentsGeometrySource, type SceneFootprint } from './footprint/scene-adapter'
import type { Provenance, ProviderRef } from './elevation/types'
import { MOSAIC_REF_ID } from './elevation/mosaic'
import { clampTerrainLook, DEFAULT_TERRAIN_LOOK } from './terrain-look'
import { houseReliefSteps } from './house-relief-layer'
import { lowHouses } from './house-families'
import { houseStreets } from './house-streets'
import {
  buildBuildingsGeometrySliced,
  type BuildingDetail, type ContextTone,
} from './building-mesh'
import {
  DEFAULT_MARGIN_M,
  expandPolygon, pointInPolygon, withAttachedPartsRemoved,
  explainSuppression, isBuildingKind, type FacilityKind, type SuppressionPolicy,
} from './context-suppression'
import { createModelStaging, type ModelStaging } from './model-staging'
import { createFacadeMaterial, createUnlitFacadeMaterial, currentLightTint, setFacadeGround, setFacadeLook, setFacadeSun } from './facade-shader'
import {
  BUILDING_FINISHES, DEFAULT_LOOK_TUNING, LIGHT_PRESETS, LOOK_HEMISPHERE, clampLookTuning, easeInOut, keyColorFor, keyIntensityFor, groundShade, lerpHex, lerpLightPreset, paintedTint, resolveLook,
  tunedLight, type LightPreset, type LookTuning, type MapLook,
} from './map-look'
import type { SimLift, SkiStates, SkiThing } from '../ski/ski-states'
import { buildVehicleLayer } from './props-scene'
import { isTrainTunnel } from './station-levels'
import type { TrainLayer } from '../trains/train-layer'
import type { SceneRails } from '../scene-doc/scene-rails'
import type { InteriorSetting } from '../scene-doc/scene-interior'
import type { RoomSource } from './room-light'
import { tunnelGround } from './tunnel-ground'
import { railCutGround } from './rail-cutting'
import { buildInfraLayerSliced, damGround, infraGround, isLargeWork, wallGround } from './infra-layer'
import { buildWallLayerSliced } from './wall-mesh'
import { moatBanks } from './moat-level'
import { buildCityWallsSliced } from './city-wall-mesh'
import { buildFurnitureLayerSliced, buildPlacedSignalLayerSliced, localFrame } from './street-furniture'
import { buildEntranceLayerSliced } from './metro-entrance-mesh'
import { buildYardLayerSliced } from './station-yard'
import { buildRaisedStationsSliced } from './elevated-station'
import { buildParkingEntrancesSliced } from './parking-entrance-mesh'
import { buildShopFrontsSliced } from './shop-front-mesh'
import { wallOpenings, type WallOpening } from './wall-openings'
import { buildBusStopsSliced } from './bus-stop-mesh'
import { buildStandingBuses } from './bus-standing'
import { buildMarinaBoatLayer, buildLakeBoatLayer } from './marina-boats'
import { buildWaterfront } from './port-waterfront'
import { streamGullyGround } from './stream-bed'
import { buildLakeBanks, buildStreamBeds } from './lake-banks'
import { buildReservoirShores } from './reservoir-shore'
import { buildContainerYards, buildCranes } from './port-cargo'
import { yieldToMain, precompile, deviceBudget } from './render-scheduler'
import { dressLayer, STREET_KINDS } from './layer-dress'
import { uploadGeometry } from './gpu-upload'
import { landmarksIn, landmarksByPosition, loadLandmark, buildLandmarkLayer, replacedFeatureIds, type Landmark } from './landmarks'
import { buildTreeContact } from './tree-contact'
import { buildBuildingContactSliced, createContactMaterial } from './building-contact'
import { barcelonaFabricSliced, barcelonaFacadeAt } from './barcelona-fabric'
import { capSquareKiosks, capParkPavilions } from './plaza-paving'
import { buildPigeonLayer } from './pigeons'
import { isBarcelona } from './barcelona-barris'
import { loadPropAssetList, neededPropAssets, loadShanghaiParkAssets, type PropAsset } from './props-assets'
import { isShanghai } from './shanghai-region'
import { buildShanghaiParkDetails } from './shanghai-parks'
import {
  buildSurfaceLayerSliced, buildBridgeLayer, buildTreeLayerSliced, buildLinearLayerSliced, disposeLayer,
  solveSceneVerticalSliced, buildWaterMask, buildPierLayer, waterLevelM, riverSurfacesFor, type LayerMeshOptions,
} from './osm-scene'
import { streetSurfacesElsewhere } from './street-surface-runner'
import { describeProfile, summariseProfiles } from './vertical-network'
import { awayM } from './map-object-export'
import { createMapObjects, type MapObjects, type ModelVolume, type ObjectScene } from './map-object-system'
import { sourceIdOf } from './feature-audit'
import {
  buildRoofPropLayer, groundFrameFor, seaDistanceFor,
} from './osm-scene'
import { runSliced } from './render-scheduler'
import type { Steps } from './steps'
import { clearOfOpenings, openingAt, sceneEarthworksSteps } from './street-earthworks'
import { keepRoadContext, onStreet, raisedM, sceneRoadContextSteps, withRoofs, type SceneRoadContext } from './scene-road-context'
import { streetBridgeZ } from './street-bridges'
import { GROUND_LID } from './road-structures'
import { insideRing, ModelParts, modelGroundSteps, type ModelGround } from './model-ground'
import { drawnTopSteps, type PlanBox } from './drawn-top'
import { buildModelGround, MODEL_ORDER, PAVING_M } from './model-ground-mesh'
import { floorOf, INSIDE_CUT_M, openHosts, type FlatHost, type HostCut, type HostView, type Openable } from './host-building'
import { openBlocks } from './model-in-block'
import { planBox, shopFront } from './host-section'
import { hiddenByModels, modelFootprintsFor, type HiddenByModel } from './model-context'
import { roomForModels } from './model-room'
import { endWaysAtModels } from './model-way-ends'
import { drawnGroundM } from './ground-conform'
import { heldFloors, pickAnchorModel, satelliteOffset, satelliteYaw, shouldPlaceSatellite, sameOriginOffset, type BoundsLike, type ScenePoint, type SeatedModel } from './multi-placement'
import { placementOverGround, liftAboveGround, absoluteGroundM, localDatumAt, DEM_AGREEMENT_M } from './vertical-frame'
import { demSourceFor, type DemSourceId } from './dem-sources'
import { sampleElevation } from './elevation'
import { distanceM } from './model-sites'

/**
 * How near a loaded model must be to the map's placement to BE its anchor.
 *
 * Generous: a placement is derived from a bounding-box centre, so it can sit
 * tens of metres from where a hand-edited one was dropped, and still obviously
 * describe the same building. Beyond a city block it is describing something
 * else and the map should not claim otherwise.
 */
const ANCHOR_MATCH_M = 250
import { SHADOW_ROLES } from './shadow-policy'
import { installCascadeShader, NO_MAP, SUN_SHADE, SunCascade } from './sun-cascade'
import { ModelAndMap } from './map-with-model-host'
import { terrainZoomFor } from './terrain-sampling'
import { FULL_HALF_M, isOutOfMemory, mapShareOff, type ModelLoad } from './map-with-model'
import { modelFirst } from './map-with-model-pace'
import { areaBoxes, districtArea, needsStrip, overpassPolygon, shrinkArea, squareArea, toPlan, trimToArea } from './map-with-model-area'
import { modelRegistry } from '../model-registry'
import { useLoadingStore } from '../../stores/loadingStore'
import { depthRangeFor, depthRangeChanged, type DepthRange } from './depth-range'
import { auditVertical, describeAudit } from './vertical-audit'
import { buildVerticalOverlay, disposeVerticalOverlay, type VerticalOverlay } from './vertical-overlay'
import { buildProvenanceOverlay, disposeProvenanceOverlay, type ProvenanceOverlay, type LegendEntry } from './provenance-overlay'
import type { ProvenanceSource } from './provenance'
import { getMapStyle, getSceneMapStyle } from './basemap/map-styles'
import {
  fidelityAllows, fidelityOrthoCap, fidelityProfileById, fidelitySourceFields, planFidelity,
  type FidelityPlan, type FidelityProfileId,
} from './scene-presets'
import { bcnCovers } from './bcn-trees'
import { setNetOffline } from './net-gate'
import { createSceneHold } from './scene-hold'
import { catastroCovers } from './catastro-buildings'
import { orthoInfoForSite, orthoProvenanceSource, orthoRetryInMs } from './ortho-metadata'
import { seededTreeFeatures, type SeededTreePoint } from './tree-seeding'
import { applyStreetGlow, setStreetGlow, setSurfaceTime, hasAnimatedMaterial } from './surface-shaders'
import { AMBIENT_REDRAW_MS, QUIET_REDRAW_MS } from '../perf/render-governor'
import { setNatureLight, wildPictures } from './natural-ground-shader'
import { isPhotoMap, paintMapWater, settleMapWater } from './map-water'
import { placeShore, setShore, shoreEdges, shoreMap, showShore } from './shoreline'
import { createStars, type Stars } from './night-sky'
import { opennessSteps, opennessWanted, placeOpenness, setOpenness } from './city-openness'
import { placeWaterField, setWaterField, waterFieldSteps, type WaterField } from './water-field'
import { beachShores, shoreGroundFor, shoreKinds } from './beach-shore'
import { seaDatumM, waterLevelAt, type MappedWater } from './water-bed'
import { tileGround, type TileGround } from './basemap/tile-ground'
import { prebakeSurfaceTextures } from './surface-textures'
import {
  budgetGate, createFrameWatch, forcesFastFidelity, isLowMemoryDevice, TRIANGLE_BUDGET,
  type BudgetGate, type DeviceTier, type FrameVerdict, type LayerKey, type SceneLayerStat, type SceneReport,
} from './scene-budget'
import { buildSkyEnvironment, isSkyWarm, releaseSkyShaders, warmSkyShaders } from './sky-environment'
import { buildSkyDomePixels, sunDirection, hazeRangeFor, hazeRangeChanged, type HazeRange } from './atmosphere'
import { rampApproaches } from './ramp-approach'
import { streetGradingSteps } from './terrain-grading'
import { clipLineToBox } from './way-clip'
import {
  ERROR_BACKOFF_MS, blockBounds, blockKey, blockRequest, blockToFetch, boxAround, createFollowState,
  doubledBuildings, inBox, mergeDistrict, touchLru, type BlockId,
} from './district-blocks'
import { FEATURE_KINDS, type LatLonPoint, type OsmFeature, type FeatureKind } from './osm-features'
import type { BuildingsRequest, BuildingsResponse, BuildingsWorkerMessage } from '../../workers/geo-buildings.worker'
import { applyBuildingPatch, joinUpdates, LATE_KINDS, lateUpdateApplies, PLOT_KINDS, type CatastroUpdate } from './catastro-late'
import type { CatastroStatus } from './catastro-source'
import {
  composeGeoRootTransform, groundAnchorY, mapYawRad, normalizedToLatLon, northDirection, latLonToTile,
  latLonToNormalized, metresToNormalized, type LatLon,
} from './geo-math'
import { createLogger } from '../logger'
import { createGroundFrame, DEFAULT_GROUND_STEP_M, type GroundFrame } from './ground-frame'
import type { GeoPlacement, MapProvider, TerrainStyle, TerrainLook, MapMeasureHit } from './geo-types'
import type { Hydrology, OsmContext } from './osm-hydro'
import type { SkiContext } from './ski-context'
import { aimMountains, mountainsShown, placeMountains, showMountains } from './mountain-relief'
import { createSkiMapLayer, isWood, type SkiSceneStats } from './ski-context-layer'
import { showSnowDepth } from '../ski/ski-ground-shader'
import { findWaterCrossings, type WaterCrossing } from './water-crossings'
import { waterExposureAt, type WaterExposure } from './water-exposure'
import { buildCurrentParticles, setLiveCurrent } from './current-particles'
import { buildBeachEdgeLayer, pavedNearFor, seaBeaches } from './beach-edge'
import { carveGround, planBeachWalls } from './beach-carve'
import { carvePonds, pondLevelM, ringTester } from './pond-carve'
import { riverBanks } from './river-bank'
import { fetchMarine, marineAt, type MarineNow } from './marine-feed'
import {
  applyMode as applySubsurfaceMode, assessBurial, buildPitWalls, cutPlanes, cutRect, maxPolarFor, xrayDepthOf, xrayRole, XRAY_BODY_ORDER,
  buildSurfaceOutline, pitMaterial, restoreMaterial, saveMaterial, type BurialAssessment, type MaterialState, type SubsurfaceMode,
  cutAround, inCut, levelPlane, type CutPlan,
} from './subsurface'
import { createInteriorLight } from './interior-light'
import { createOpenLamps } from './open-lamps'
import { FoundationDepth, foundationItems, type WorksSource } from './foundations'
import type { UnderView } from './underworld/under-view'
import { createSectionGround, crossings, heightAt, putInGround, sheetOf, standingInGround, type CutFrame, type SectionedModel, type SheetSection } from './section-ground'
import { nearestScreenPoint } from './point-pick'
import { buildBasementFloors } from './basement-floors'
import { buildUndergroundLayerSliced, buildUndergroundTraces, disposeUndergroundLayer, levelKeys, type UndergroundCounts, type UndergroundLayer } from './underground-layer'

const log = createLogger('GeoSystem')

// Environment override targets (plan T9 / §3.9)
const MAP_FAR_M = 60_000
/** Precision leash (§4.7): worst-case float32 error ≈ 30 km / 2²⁴ ≈ 2 mm. */
const MAP_MAX_DISTANCE_M = 30_000
/** Keep the camera just above the horizon — can't go under the map (surface mode). */
const MAP_MAX_POLAR_RAD = maxPolarFor('surface')
/** Frames between sweeps that bring freshly streamed tiles and layers into the subsurface view. */
const SUBSURFACE_SWEEP_FRAMES = 10
/** Client-side ceiling on a building query, longer than the worker's own. */
const BUILDINGS_TIMEOUT_MS = 120_000
/** How long a worker is kept for its next word on the Catastro (its own budget is 75 s, then 60 s for the plots). */
const LATE_CATASTRO_WAIT_MS = 80_000
/** The full city may wait in a public queue twice (city-source): longer than both waits. */
const LATE_CITY_WAIT_MS = 220_000
/** The BCN inventory's download budget is 60 s in the worker: wait a little longer (T-359c). */
const LATE_TREES_WAIT_MS = 65_000
/** Longest settled() waits for late passes before answering anyway. */
const SETTLED_LATE_CAP_MS = 70_000
/** Longest settled() waits for a scene that is owed but not yet requested. */
const SCENE_HOLD_CAP_MS = 30_000

/**
 * Cache key for one Overpass query. Four decimals is ~11 m — far finer than the
 * 1.4 km box the query covers, so nudging a placement by a few metres reuses the
 * reply while genuinely relocating the model fetches a new one.
 */
function osmCacheKey(lat: number, lon: number): string {
  return `${lat.toFixed(4)},${lon.toFixed(4)}`
}

/**
 * `__geoForceFallback = true` (or localStorage 'ifc-dev-force-fallback' = '1',
 * which survives a reload) in dev builds the city from the vector tiles as if
 * Overpass were down — the only way to QA the fallback without waiting for the
 * public server to fail.
 */
function devForceFallback(): boolean {
  return import.meta.env.DEV && (
    (globalThis as Record<string, unknown>).__geoForceFallback === true
    || (() => { try { return localStorage.getItem('ifc-dev-force-fallback') === '1' } catch { return false } })()
  )
}

/** What `setBuildings` reports back, so the UI can be specific about failures. */
export type BuildingsOutcome =
  | { status: 'off' }
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      /** Features drawn per layer. */
      counts: Record<FeatureKind, number>
      /** How many building heights were inferred rather than surveyed. */
      estimatedCount: number
      /** True when the query hit its element cap and the picture is partial. */
      truncated?: boolean
      /** Footprints added from the shipped Overture extract. Drives attribution. */
      overture?: number
      /** Built from the basemap's vector tiles because Overpass failed. */
      fallback?: boolean
    }

/** Which scene layers are currently drawn. */
export type FeatureLayerVisibility = Record<FeatureKind, boolean>

// ── Scene build pipeline: constants and shapes ──────────────────────────────────

/**
 * Slider-driven rebuilds (exaggeration, micro-relief) wait for the drag to
 * settle. The terrain itself follows the slider live — it is one mesh with a
 * matrix — so only what stands on it lags, and only for this long.
 */
const SLIDER_REBUILD_MS = 220
/**
 * Frames right after a scene swap compile shaders and upload buffers. That
 * stall is a one-off and must not read as the scene being slow.
 */
const REBUILD_GRACE_MS = 2500
/** Progress reports while building are throttled to this interval. */
const PROGRESS_REPORT_MS = 100
/** Camera lower than this over the ground: moving water and trees keep the full frame rate. */
const NEAR_MOTION_M = 60

/**
 * THE CASCADE ORDER. Each phase is built, precompiled and committed before the
 * next begins, so what makes a site recognisable is on screen first — and, the
 * budget being admitted in this same order, is what a tight budget keeps.
 */
/** The district waits this long, at most, for the far city to step aside. */
const HANDOVER_CAP_MS = 4_000
/** The camera waits this long, at most, for the first cells before it pulls back. */
const TAKEOFF_CAP_MS = 5_000
/** The first district waits this long, at most, for the relief it will stand on. */
const RELIEF_WAIT_MS = 10_000

const BUILD_PHASES: ReadonlyArray<ReadonlyArray<LayerKey>> = [
  ['building'],
  ['green', 'sand', 'rock', 'water'],
  ['pier'],
  ['road'],
  ['rail'],
  ['signal', 'furniture', 'barrier'],
  ['scenery'],
  ['bridge'],
  ['tree'],
]

/** Layers that read the solved vertical field. */
const NEEDS_VERTICAL: ReadonlySet<LayerKey> = new Set<LayerKey>(['pier', 'road', 'rail', 'bridge'])

/** Everything every layer builder reads, solved once per full build. */
interface ScenePrelude {
  features: OsmFeature[]
  opts: LayerMeshOptions
  waterMask: ReturnType<typeof buildWaterMask>
  parkDetails: ReturnType<typeof buildShanghaiParkDetails>
  exclusion: ((nx: number, ny: number) => boolean) | null
  loadedLandmarks: Array<{ landmark: Landmark; geometry: THREE.BufferGeometry }>
  inBarcelona: boolean
  /** The vertical field is solved lazily, before the first layer that reads it. */
  verticalSolved: boolean
  /** What the walls were cut for when the buildings went up (wall-openings). */
  opened?: ReadonlyMap<string, WallOpening> | null
}

/** What one layer job produced, before it is admitted to the scene. */
interface StagedLayer {
  key: LayerKey
  objects: THREE.Object3D[]
  triangles: number
  ms: number
  failed: boolean
  /** Left out because the device cannot afford it (invented scenery only). */
  unaffordable?: boolean
  /** Building layer only: the pickable merged mesh and its per-feature slices. */
  buildingMesh?: THREE.Object3D
  estimated?: number
}

type LayerJobOutput = Pick<StagedLayer, 'objects' | 'buildingMesh' | 'estimated' | 'unaffordable'>

/** Triangles the GPU will draw for these objects, instances counted. */
function countTriangles(objects: ReadonlyArray<THREE.Object3D>): number {
  let n = 0
  for (const root of objects) {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || !mesh.geometry) return
      const g = mesh.geometry
      const perCopy = g.index ? g.index.count / 3 : (g.getAttribute('position')?.count ?? 0) / 3
      const copies = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1
      n += perCopy * copies
    })
  }
  return Math.round(n)
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

// ── Context provided by viewer.ts ───────────────────────────────────────────────

/** Subset of camera-controls the geo system drives. */
export interface GeoControlsLike {
  getPosition(out: THREE.Vector3): THREE.Vector3
  getTarget(out: THREE.Vector3): THREE.Vector3
  setLookAt(
    px: number, py: number, pz: number,
    tx: number, ty: number, tz: number,
    animate?: boolean,
  ): Promise<void> | void
  maxDistance: number
  maxPolarAngle: number
}

export interface GeoSystemContext {
  scene: THREE.Scene
  perspCamera: THREE.PerspectiveCamera
  orthoCamera: THREE.OrthographicCamera
  getActiveCamera(): THREE.Camera
  renderer: THREE.WebGLRenderer
  /**
   * The pixel ratio of the picture at rest. The renderer's own drops while the
   * camera moves on a slow GPU, and following it threw away every place name
   * and sharp ground square at each step, to paint them again on stopping.
   */
  getRestPixelRatio?(): number
  /** The camera as seen, any hidden orbit offset included (viewer's readPose). */
  getCameraPose?(): { position: THREE.Vector3; target: THREE.Vector3 }
  controls: GeoControlsLike
  /** Subscribe to ortho/persp swaps. Returns an unsubscribe function. */
  onProjectionChanged(cb: (camera: THREE.Camera) => void): () => void
  getGridVisible(): boolean
  setGridVisible(v: boolean): void
  /** Freeze viewer-side near/far/fog re-tuning while map mode owns them. */
  setSceneTuneLock(locked: boolean): void
  /** Suppress model hover/select raycasts (placement editor drag). */
  setPointerSuppressed(s: boolean): void
  /**
   * The scene's key light, so map mode can aim it at the same sun the relief
   * hillshade and the sky environment use. Optional: without it the map still
   * works, it just keeps whatever direction the viewer had.
   */
  keyLight?: THREE.DirectionalLight
  /**
   * True while Sun Study owns the key light. Map mode must not fight it — a
   * real solar position beats a cartographic one, and the user asked for it.
   */
  isSolarActive?: () => boolean
  /** The map has just put its own sky behind the scene. */
  onSkyDrawn?: () => void
  /** True while frames are drawn for a clip or a report picture, at a size of their own. */
  isCapturing?: () => boolean
  /** Id of the active model: the one a manual placement belongs to. */
  getActiveModelId?(): string | null
  /** False while that model is switched off in the project panel. */
  isModelShown?(modelId: string): boolean
  /** World-space bounds of the active model (viewer.getModelBounds shape). */
  /** Each model on screen: its plan, and its lowest and highest point (map-object-system). */
  getModelVolumes?(): ModelVolume[]
  getActiveModelBounds(): {
    center: { x: number; y: number; z: number }
    size: { x: number; y: number; z: number }
  } | null
  /**
   * The active model's ORIENTED plan outline in world space, when the viewer
   * can supply one. Optional: without it the suppression falls back to the
   * axis-aligned bounds, which is correct but coarse for a rotated model.
   */
  getActiveModelFootprint?(): Array<{ x: number; z: number }> | null
  /**
   * EVERY loaded model's oriented plan outline, one entry per model.
   *
   * A FEDERATED SET IS ONE BUILDING, and the active model is only one file of
   * it. Loading Architecture, Structure and MEP leaves whichever finished last
   * as the active one — usually the MEP file, whose plan is a plant room and a
   * couple of risers. Suppression keyed off that footprint refuses to claim the
   * mapped block it stands in (rightly: a 20 m plan cannot be entitled to
   * delete an 8 000 m2 polygon), so the mapped mass survives and stands right
   * through the model the user came to look at.
   *
   * Optional, and falls back to the active model then to the bounds: a host
   * that cannot enumerate its models still gets the single-model behaviour.
   */
  getModelFootprints?(): Array<Array<{ x: number; z: number }>> | null
  /**
   * Scene Y of the TOP of each loaded model, in the same order as
   * `getModelFootprints`. A plan says where a model is, not what it is: a
   * station under a square and a tower have the same kind of outline. With
   * the top, the map can tell that a model which barely leaves the ground is
   * not the 20 m building standing in its plan (context-suppression,
   * DWARFED_SHARE). Optional: without it every model is taken at its plan.
   */
  getModelTops?(): number[] | null
  /**
   * Scene Y of the model's LOCAL ORIGIN — where its own y = 0 ended up.
   *
   * The map plane is measured from the model's GROUND FLOOR, and the origin is
   * what a building model's ground floor is: it is what
   * `IfcMapConversion.OrthogonalHeight` states the elevation of. The bounding
   * box bottom is not — for anything with a basement it is the underside of
   * the foundations, which is how the whole of Barcelona ended up 9.8 m below
   * the Hotel Vela. See geo-math.groundAnchorY.
   */
  getModelOriginY?(): number | null
  /**
   * Every loaded model OTHER than the map's anchor that carries its own usable
   * georeferencing, with the bounds needed to place it.
   *
   * Optional, and its absence is the previous behaviour: one model on the map
   * and the rest wherever the scene put them. Supplied by the host because
   * resolving a placement needs the georef store and per-model bounds, neither
   * of which this module should know about.
   */
  getSatelliteModels?(): Array<{
    modelId: string
    placement: GeoPlacement
    bounds: { center: { x: number; y: number; z: number }; size: { x: number; y: number; z: number } }
    /** World Y of the model's own origin (its stated ground floor). */
    originY?: number | null
    /** World position of the model's own origin: where its stated height applies. */
    origin?: { x: number; y: number; z: number } | null
    /** The model's current pivot position (scene). */
    pivot?: { x: number; y: number; z: number }
    /** Same key = files of one project sharing an IfcMapConversion. */
    georefKey?: string | null
    /** The model's current pivot yaw (radians, about +Y). */
    yawRad?: number
  }> | null
  /**
   * The root object of every loaded model (one per model), for the projected
   * plan footprint (footprint/scene-adapter). Optional: without it the
   * oriented outlines and then the bounds are used, as before.
   */
  getModelObjects?(): THREE.Object3D[] | null
  /** Per model, its fragments geometry API + root object (GPU meshes drop their vertices). */
  getModelFragments?(): Array<{ id?: string; model: FragmentsGeometrySource; object: THREE.Object3D }> | null
  /** The section planes in force, and the tone of what they cut in a model (null: not filled). */
  getSectionCuts?(): { cuts: Array<{ point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } }>; cap: string | null }
  /** The scene asks for the file's own colours: a model under the ground gets light of its own. */
  wantsInteriorLight?(): boolean
  /** Fill the solids these models are cut through, or stop filling them (null). */
  fillCuts?(modelIds: ReadonlyArray<string> | null): void
  /** What each loaded model holds on the card (perf/model-load). */
  getModelLoads?(): Array<ModelLoad & { id: string }>
  /** Most the engine keeps for a model (perf/engine-budget). */
  getEngineBytes?(): number
  /** When the engine last sent a tile up, performance.now(). */
  getLastTileAt?(): number
  /** Settles when the models stand again after a lost WebGL context. */
  whenModelsStand?(): Promise<void>
  /** Translate one model by a scene-space delta. */
  setModelOffset?(modelId: string, offset: { x: number; y: number; z: number }): void
  /** Turn one model to an absolute pivot yaw about a world point, which stays put. */
  setModelYaw?(modelId: string, yawRad: number, about: { x: number; z: number }): void
}

// ── Public API ──────────────────────────────────────────────────────────────────

/** What the pointer is over: an OSM building we can actually describe. */
export interface ContextHover {
  /** `name` as mapped, when there is one. */
  name?: string
  /** What it is — 'Train station', 'School'. */
  label?: string
  /** Screen position to anchor a tooltip to. */
  x: number
  y: number
}

export interface GeoSystemAPI {
  /** Build the geoRoot, start tile streaming, apply env overrides, fly in. */
  enable(placement: GeoPlacement, provider: MapProvider): Promise<void>
  /** Reverse everything enable() did (INV-3) and dispose GPU resources. */
  disable(): void
  /** Re-apply a placement live (editor drags call this per move). */
  setPlacement(p: GeoPlacement): void
  /**
   * Re-run geographic placement for the non-anchor models.
   *
   * Needed because models arrive AFTER the map is placed: a second file loads
   * a minute into the session, and the placement that would have positioned it
   * ran while it did not exist. Cheap and idempotent — the offsets it computes
   * for models already sitting on their coordinates are zero.
   */
  refreshSatellites(): void
  setProvider(p: MapProvider): void
  /** Toggle the 3D terrain patch. */
  setTerrain(enabled: boolean): Promise<void>
  /** Terrain visualization style — sticky across rebuilds/toggles. */
  setTerrainStyle(style: TerrainStyle): void
  /** Vertical exaggeration ×k (1–3 typical) — live, sticky across rebuilds. */
  setTerrainExaggeration(k: number): void
  /**
   * Advanced terrain look (sun direction, shading softness, sky occlusion,
   * synthetic detail, contours) — live, sticky across rebuilds.
   */
  setTerrainLook(look: TerrainLook): void
  /**
   * `at` cuts the model itself at a storey, world Y of its floor and of the one
   * above, to look down on it from the street; null shows all of it again.
   *
   * How the map treats what is under it (see subsurface.ts): `surface` is the
   * normal map, `xray` turns every map surface translucent, `cut` opens a pit
   * over the model's footprint. Off the surface the camera may go under the
   * ground plane. Sticky across rebuilds; reset to `surface` by disable().
   */
  setSubsurfaceMode(mode: SubsurfaceMode, at?: { y: number; nextY?: number | null } | null): void
  getSubsurfaceMode(): SubsurfaceMode
  /** The view below the street (`under`), once somebody has gone down: its stations, floors, lines and trains. */
  underground(): UnderView | null
  setUnderViewCallback(cb: ((view: UnderView) => void) | null): void
  /** Something is mapped under the street here: a railway, its platforms. */
  hasUnderground(): boolean
  /** How much of the active model is under the ground, or null with no model/map. */
  assessSubsurface(): BurialAssessment | null
  /**
   * What the underground OSM layer is drawing (road/rail/metro tunnels and
   * platforms, at ESTIMATED depth), each time it is built or torn down.
   * Null when nothing is drawn.
   */
  /**
   * Mark what is under the ground ON the ground — a buried model's outline and
   * the OSM metro/tunnel traces — in every mode, the surface map included.
   * "Show from above"; the x-ray/cut modes are "show from below". Default on,
   * but on a surface map with no buried model the traces wait to be asked for.
   */
  setSubsurfaceMarkers(on: boolean): void
  setUndergroundCallback(cb: ((counts: UndergroundCounts | null) => void) | null): void
  /** The mapped tunnels at their estimated depth and their traces on the ground: hidden while one looks closely at a tunnel of one's own. */
  setMappedTunnels(shown: boolean): void
  /**
   * Toggle surrounding OpenStreetMap buildings, extruded onto the ground.
   * Resolves once the fetch settles; failures leave the map usable and are
   * reported through the returned status rather than thrown.
   */
  setBuildings(enabled: boolean): Promise<BuildingsOutcome>
  /**
   * Show/hide individual OSM layers. Rebuilds only from the cached features —
   * never refetches, so toggling a layer is instant.
   */
  setFeatureLayers(visible: FeatureLayerVisibility): void
  /**
   * Show or hide the provenance map (T-358): every feature outlined in the
   * colour of its provenance class. Returns the legend, or null when off,
   * nothing to draw, or the device is on the low-memory profile (D-354).
   */
  setProvenanceOverlay(on: boolean): LegendEntry[] | null
  /** The provenance source table of the last buildings reply; empty when none. */
  getProvenanceSources(): readonly ProvenanceSource[]
  /** The legend of the provenance map as last drawn; null when off (T-359). */
  getProvenanceLegend(): LegendEntry[] | null
  /**
   * The orthophoto draping the relief near the model (T-357): PNOA / ICGC with
   * its flight date and resolution, asked once per site. Null when the style
   * has no ortho or the site is outside Spain.
   */
  getOrthoProvenance(): Promise<ProvenanceSource | null>
  /** ms until a dateless ortho answer will be asked again (backoff, max 2), or null. */
  getOrthoRetryMs(): number | null
  /**
   * Whether the OSM context yields where the model stands, what the model IS,
   * and any per-layer override of the defaults.
   *
   * `kind` is the lever that matters. A model that IS a bridge or a tunnel
   * replaces the mapped bridge and the way it carries; a building replaces only
   * the mapped building and the furniture inside its plan, and never the street
   * outside. Defaults live in context-suppression.
   */
  setContextSuppression(opts: {
    enabled?: boolean
    kind?: FacilityKind
    /** What each loaded file is a model of, by model id. */
    kinds?: Readonly<Record<string, FacilityKind>>
    overrides?: SuppressionPolicy
    /** Mapped features to draw although a model stands in for them. */
    keep?: ReadonlyArray<string>
    /** For a file that is one flat of a building: whether the storeys over it are drawn. */
    hostView?: HostView
    /** Cut a model's plot out of a mapped building far larger than it, such as a block drawn as one. True unless told. */
    openBlocks?: boolean
  }): void
  /** The building each flat was found in, whenever a build has opened it. */
  onFlatHosts(cb: ((list: ReadonlyArray<FlatHost>) => void) | null): void
  /** Heights that say whether the active model stands where it should (model-fit). */
  measureFit(): { zeroY: number; pavementY: number; topM: number; bottomM: number; reachesStreet: boolean; liftM: number; stated: boolean } | null
  /** What the models took off the map and why, after every build. */
  onHiddenByModels(cb: ((list: HiddenByModel[]) => void) | null): void
  /** How each model meets the street, whenever it has been measured again. */
  onModelGrounds(cb: ((list: ReadonlyArray<{ id: string; ids: string[]; ground: ModelGround; foundationM: number }>) => void) | null): void
  /** Switch the surrounding facades between plain extrusions and storey bands. */
  setContextDetail(level: BuildingDetail): void
  /**
   * How loud the context is: its own palette, or near-monochrome masses that
   * only give the model scale. Independent of the detail level.
   */
  setContextTone(tone: ContextTone): void
  /**
   * Decorative cars and trains. Deliberately NOT a feature layer: their
   * placement is invented, and the UI has to be able to say so separately.
   */
  setVehicles(enabled: boolean): void
  /**
   * Trains that move along the mapped rails (lib/trains). Loaded on the first
   * `true`; resolves to the layer the answers of a feed go to, null when off.
   */
  setMovingTrains(on: boolean): Promise<TrainLayer | null>
  /** The light inside a model under the ground (interior-light): what the visitor chose, and whether there are lamps to light. */
  setInterior(s: InteriorSetting): void
  /** The light worked out so far, for tests and pictures. */
  interiorRooms(): ReturnType<ReturnType<typeof createInteriorLight>['rooms']>
  onInteriorLamps(cb: ((lamps: number) => void) | null): void
  /** Rails whose height a scene gives, top of the rail in scene Y; the map's typical depth is not used there. */
  setSceneRails(rails: ReadonlyArray<SceneRails>): void
  /**
   * Fidelity profile (T-359a): which optional sources the scene may pull and
   * with what budget. null = the device default. Takes effect on the next
   * fetch; the caller rebuilds the surroundings to apply it now.
   */
  setFidelityProfile(id: FidelityProfileId | null): void
  /** The admitted / omitted optional layers at this site, with the budget. */
  getFidelityPlan(): FidelityPlan
  /** Raycast the map ground plane at client pixel coords → WGS84. */
  pickGround(clientX: number, clientY: number): LatLon | null
  /**
   * Raycast the map ground plane → scene-space plan coords. Used by the
   * placement editor's drag loop (geo-math.panPlacement needs scene deltas).
   */
  pickGroundScene(clientX: number, clientY: number): { x: number; z: number } | null
  /** Scene-space direction of geographic north (for the compass UI). */
  /**
   * World Y of the ground under a world (x, z) — the same surface the map and
   * terrain are drawn on (relief exaggeration included). Null without a map.
   * Data layers drape on it so a route sits on the street, not under a hill.
   */
  groundAtWorld(x: number, z: number): number | null
  /** The building of the map under a client-space point, near or far. */
  buildingPointAt(clientX: number, clientY: number): THREE.Vector3 | null
  // ── Measuring on the map (lib/measure) ───────────────────────────────────
  /** What the measurement tools may land on: the OSM buildings and the relief. */
  measureTargets(): THREE.Object3D[]
  /** What a measurement hit on the map is: an OSM building (whole) or the ground. */
  describeMapHit(object: THREE.Object3D, faceIndex: number | null | undefined): MapMeasureHit | null
  /**
   * Where the cursor meets the map's ground when nothing drawn is under it —
   * the flat map has no mesh to hit, and a street is still somewhere to measure.
   * With relief loaded the relief is hit instead (measureTargets), so null.
   */
  groundHitAt(clientX: number, clientY: number): THREE.Vector3 | null
  /** A WGS84 position as a scene point on the ground (relief when loaded). */
  sceneOfLatLon(lat: number, lon: number): THREE.Vector3 | null
  /** One OSM building's triangles in world space (flat xyz, 9 per triangle). */
  featureTriangles(id: string): Float32Array | null
  /**
   * WGS84 position of a scene point, and its elevation above sea level when
   * the map can say (relief loaded or flat map at the anchor's elevation).
   */
  geoOfScenePoint(p: THREE.Vector3, onTerrain: boolean): { lat: number; lon: number; elevationM: number | null } | null
  /**
   * The lat/lon ↔ scene pairing the map is aligned with right now: the
   * placement, the scene point it lands on (the ANCHOR model's plan centre,
   * not the active model's) and that model's floor. Null while the map is off.
   * Anything else that projects coordinates — data layers above all — must use
   * this pairing, or it drifts from the basemap by the distance between models.
   */
  getAnchor(): { placement: GeoPlacement; scene: { x: number; z: number }; floorY: number } | null
  getNorthDirection(): { x: number; y: number; z: number }
  getAttributions(): string[]
  getGpuBytesEstimate(): number
  /** What the model leaves the map, and what it did about it (map-with-model); for measurements. */
  getShareStats?(): Record<string, unknown>
  /** While true, model hover/select raycasts are suppressed (editor drag). */
  setEditorPointerLock(locked: boolean): void
  /**
   * Art direction (map-look.ts): light colours, building finish, exposure,
   * fog, ground tint. Instant — no rebuild. The sun's position is set through
   * setTerrainLook so there is only ever one sun.
   */
  setMapLook(id: string): void
  /** The user's multipliers on top of the look (exposure, city lights). */
  setLookTuning(t: Partial<LookTuning>): void
  /**
   * Play a time-of-day transition between two looks (for presentation clips).
   * Resolves when it lands; the caller then commits the target look so the
   * sun is persisted where the transition left it.
   */
  animateLook(
    fromId: string, toId: string, durationMs: number,
    suns?: { from?: { azimuth: number; altitude: number } | null; to?: { azimuth: number; altitude: number } | null },
  ): Promise<void>
  /** Subscribe to the tile-failure degraded signal (null to clear). */
  setDegradedCallback(cb: ((degraded: boolean) => void) | null): void
  /**
   * The map plane moved against the models without the placement changing: the
   * ground height under a file's stated elevation is fetched, and lands seconds
   * after the map is up. Whatever stands on the map must follow.
   */
  setAlignmentCallback(cb: (() => void) | null): void
  /**
   * Report what the pointer is over among the SURROUNDING buildings. Null when
   * it is over nothing, or over something we know no name or use for — an
   * unmapped block must stay silent rather than announce itself as "Building".
   */
  setContextHoverCallback(cb: ((info: ContextHover | null) => void) | null): void
  /**
   * The OSM feature at a screen position, whole and including the anonymous
   * ones. Hover suppresses those (a tooltip saying nothing is noise); a click
   * asking "what is this?" deserves the height and storeys even when the
   * building has no name.
   */
  pickContextFeature(clientX: number, clientY: number): OsmFeature | null
  /** Any thing of the map, not only a building: press, outline, measures, distance to the model, export. */
  objects(): MapObjects
  /**
   * Mapped features the user has struck out BY HAND, as OSM ids.
   *
   * The automatic suppression above answers "the model and the map describe the
   * same thing" from geometry, and geometry can only ever be mostly right: a
   * mapper draws one polygon for two towers, a model arrives with no
   * georeference and lands next door, a neighbour is modelled in the file and
   * mapped in OSM. This is the escape hatch for every one of those, and its
   * inverse — remove an id here and the feature comes straight back — is why it
   * is a set of ids rather than a destructive edit of the feature list.
   *
   * Replaces the whole set; the caller owns it (the store persists it).
   */
  setHiddenFeatures(ids: ReadonlyArray<string>): void
  /** Mapped buildings only up to this far from the site, metres; null = all of them, and the far city. */
  setBuildingReach(metres: number | null): void
  /**
   * Resolves once every requested scene rebuild has landed, or been dropped by
   * a teardown. Flushes a pending slider debounce first, so a caller that must
   * see the result (a test, an SDK `done`) is never left waiting on a timer.
   */
  settled(): Promise<void>
  /**
   * The host will not build surroundings now (switch off at start-up): drop
   * the hold enable() set, so settled() does not wait for a scene never asked.
   */
  releaseSceneHold(): void
  /** Rebuild the surroundings from memory — the retry after a failed layer. */
  rebuildScene(): Promise<void>
  /**
   * Lift (true) or restore (false) the triangle budget for this session. The
   * budget exists to keep the tab alive; lifting it is the user's call, made
   * with the numbers in front of them.
   */
  setBudgetOverride(lifted: boolean): void
  /**
   * Detail by distance (default on): beyond the full-detail district the city
   * is drawn in cells that follow the camera — simple buildings near, volumes
   * far, unloaded out of range (city-cells). Off = the district alone, all at
   * full detail, as before.
   */
  setAutoDetail(on: boolean): void
  /** The district blocks that follow the camera (dev handle, bench). */
  getDistrictStats(): { blocks: string[]; fetches: number; inFlight: boolean; busy: boolean; features: number; doubled: number }
  /** What the far city is holding right now; null when it is off. */
  getCityStats(): CityLodStats | null
  /** Squares of the district's trees and furniture: how many are not drawn, or drawn lighter. */
  getLevelStats(): LevelStats
  /** What of a ski area is drawn here; null where there is none. Its snow is illustrative. */
  getSkiStats(): SkiSceneStats | null
  /** Snow on the ground, roofs and trees. null = on by itself in a ski area, and only there. */
  setWinterGround(on: boolean | null): void
  /** 0..1: fill the pistes with the colour of their grade, over the thin edge they always have. */
  setPisteOverlay(share: number): void
  /** The lifts and pistes on the map: names and ids, for whoever has their states (lib/ski/ski-states). */
  getSkiThings(): { lifts: SimLift[]; pistes: SkiThing[] }
  /** What each of them is doing: seen in the motion, on signs over them and on the runs. Null = as mapped. */
  setSkiStates(states: SkiStates | null): void
  /** Snow depth by height as somebody measured it (measured-snow `snowByHeight`): the white of the ground follows it. Null = the rule of height, slope and side. */
  setMeasuredSnow(knots: ReadonlyArray<{ altM: number; cm: number }> | null): void
  /** Drive wheels found in the user's models, scene points: the rope of the lift that ends there goes onto them. */
  setLiftWheels(wheels: ReadonlyArray<{ x: number; y: number; z: number }>): void
  /** Scene build progress and results, for the panel. Null to clear. */
  setSceneReportCallback(cb: ((report: SceneReport) => void) | null): void
  /** The frame watch — one verdict per second while the map is on. */
  setPerformanceCallback(cb: ((verdict: FrameVerdict) => void) | null): void
  isActive(): boolean
  /**
   * Scene Y of the ground (the terrain, or the flat map) under scene (x, z),
   * through the same GroundFrame every map layer stands on. Null when the map
   * is off or not built yet. For analyses: the relief as measured, never the
   * cuttings opened for sunk roads, whose depth is an estimate of ours.
   */
  groundHeightAt(x: number, z: number): number | null
  /**
   * What one stands on: groundAtWorld, or in an open cutting the road at its
   * bottom. For the camera, which would otherwise be held up by nothing.
   */
  walkHeightAt(x: number, z: number): number | null
  /** The line one drives through each tunnel of the open models, scene metres: see tunnel-axis.ts. */
  getTunnelAxes(): TunnelAxis[]
  /** The road of a model's own tunnel under a point that is inside its tube; null anywhere else. */
  tunnelRoadUnder(p: { x: number; y: number; z: number }): number | null
  /**
   * Show the ground open over sunk roads (it is by default), or closed. Closed
   * while something is drawn ON the relief everywhere, like flood water, which
   * has no way of knowing about our estimated cuttings.
   */
  setGroundOpenings(shown: boolean): void
  /**
   * The same ground WITHOUT the relief exaggeration: real heights in scene Y,
   * for analyses that run physics on the terrain (the flood simulation). Equal
   * to groundHeightAt on the flat map or at ×1. Null when the map is off.
   */
  trueGroundHeightAt(x: number, z: number): number | null
  /**
   * Scene Y, in the same TRUE heights as trueGroundHeightAt, of an absolute
   * elevation (metres above the DEM's datum ≈ mean sea level): where the sea
   * stands for the flood's coast. Null when the map is off.
   */
  sceneYOfElevation(elevationM: number): number | null
  /** The same on the relief AS DRAWN, its exaggeration included. Null on the flat map, which stands at no level. */
  reliefYOfElevation(elevationM: number): number | null
  /** The ground under the map: relief on or off, its exaggeration and the DEM it came from. Null when off. */
  getTerrainInfo(): { relief: boolean; exaggeration: number; source: DemSourceId | null } | null
  /**
   * Elevation provider for the relief (lib/geo/elevation). null = the site's
   * default RGB tiles. Rebuilds the patch only when the choice changed.
   */
  setElevationSource?(ref: ProviderRef | null): Promise<void>
  /** Provenance of the current relief when built from a named provider, else null. */
  getTerrainProvenance?(): Provenance | null
  /** Recompute the models' projected plan footprints (after loads/moves). */
  refreshModelFootprints?(): Promise<void>
  /** The models' plan as [lon, lat] rings (projected plan when computed, else the box). Empty when off. */
  getModelFootprint4326?(): Array<Array<[number, number]>>
  /** How getModelFootprint4326 was obtained (site report). */
  getModelFootprintMethod?(): 'aabb' | 'projected-hull' | 'projected-outline'
  /** Why the method is 'aabb' (null when projected or unknown). */
  getModelFootprintReason?(): string | null
  /** The map's root object (terrain, buildings, trees…): occluders for the solar analysis. Null when off. */
  getContextRoot(): THREE.Object3D | null
  /**
   * The neighbourhood's OpenStreetMap data for an analysis (the flood): the
   * classified features, the hydrology (osm-hydro) and a lat/lon → scene
   * mapping. Fetched once with the same query and cache as the City view —
   * which it does not build — so asking for it in the Relief view costs one
   * Overpass request, and nothing afterwards. Null when the map is off.
   */
  getOsmContext(): Promise<OsmContext | null>
  /**
   * How the site's water is crossed — bridges, tunnels, ferries, fords — read
   * from the OSM already fetched for the City view (water-crossings). Empty
   * when the map or its context is off; never triggers a fetch of its own.
   */
  getWaterCrossings(): WaterCrossing[]
  /** The water nearest the model and what it is like (water-exposure); null when none is near. */
  getWaterExposure(): WaterExposure | null
  /**
   * The sea off the site NOW (marine-feed: Copernicus Marine via Open-Meteo),
   * interpolated to this minute; null before it has loaded, inland, or off.
   */
  getMarineNow(): (NonNullable<ReturnType<typeof marineAt>> & { cell: MarineNow['cell']; source: MarineNow['source'] }) | null
  /** Aim the camera at a map point from above, `spanM` of ground in view. */
  flyToLatLon(lat: number, lon: number, spanM: number): void
  dispose(): void
}

interface EnvSnapshot {
  perspNear: number
  perspFar: number
  orthoNear: number
  orthoFar: number
  fogNear: number
  fogFar: number
  maxDistance: number
  maxPolarAngle: number
  gridVisible: boolean
  cameraPos: THREE.Vector3
  cameraTarget: THREE.Vector3
  /** Whatever was lighting the scene indirectly before the map took over. */
  environment: THREE.Texture | null
  /** Where the key light was pointing before the map aimed it. */
  keyLightPos: THREE.Vector3 | null
  /**
   * The shadow camera the viewer had framed around the MODEL.
   *
   * Map mode widens it to cover a district, which is the difference between a
   * building casting onto its own plot and casting onto the street. Restoring
   * it matters as much as taking it: leaving a district-sized frustum behind
   * would quietly coarsen every shadow in ordinary model view, and nothing in
   * that view would explain why.
   */
  shadowFrustum: { left: number; right: number; top: number; bottom: number; far: number; normalBias: number; radius: number } | null
  /** What a map look repaints: key light colour/intensity, exposure, fog, sky. */
  keyColor: THREE.Color | null
  keyIntensity: number
  exposure: number
  fogColor: THREE.Color | null
  background: THREE.Scene['background']
}

/**
 * Map layers a measurement never lands on: things that move (pigeons,
 * traffic, boats) and line traces with no surface (the underground's).
 */
const UNMEASURABLE_LAYER = /^osm-(pigeons|vehicles|marina|lake-boat|underground-traces)/

export function createGeoSystem(ctx: GeoSystemContext): GeoSystemAPI {
  let engine: BasemapEngine | null = null
  let geoRoot: THREE.Group | null = null
  let snapshot: EnvSnapshot | null = null
  /** The layer options of the last build, so the overlay can be raised later. */
  let lastLayerOpts: LayerMeshOptions | null = null
  let verticalOverlay: VerticalOverlay | null = null
  let verticalOverlayOpts: { includeConfident?: boolean } | null = null
  let provenanceOverlay: ProvenanceOverlay | null = null
  /** The request survives rebuilds, like verticalOverlayOpts. */
  let provenanceOverlayOn = false
  /** Last ortho credit getOrthoProvenance() resolved, for getAttributions(). */
  let orthoCredit: { lat: number; lon: number; text: string } | null = null
  /** `sources` of the last buildings reply (T-358); emptied by disable(). */
  let provenanceSources: readonly ProvenanceSource[] = []
  /** How Catastro ended for the standing scene (T-361); null = not asked. */
  let catastroStatus: CatastroStatus | null = null
  /** Where the canopy's SEEDED trees stand (procedural); from the last tree build. */
  let seededTreePoints: SeededTreePoint[] = []
  /** Legend of the provenance map as last drawn, so a rebuild can refresh the store. */
  let provenanceLegendNow: LegendEntry[] | null = null
  let depthRange: DepthRange | null = null
  /** Reused per frame: the depth re-tune runs in the RAF and must not allocate. */
  const scratchCam = new THREE.Vector3()
  const scratchTarget = new THREE.Vector3()
  let placement: GeoPlacement | null = null
  /** What applyPlacement last aligned the map with (see getAnchor). */
  let lastAnchor: { placement: GeoPlacement; scene: { x: number; z: number }; floorY: number } | null = null
  /**
   * Ground height (absolute metres) under the current placement, from the
   * terrain patch when there is one, else from a single DEM sample. Decides how
   * high the model stands (vertical-frame.ts) - the same with or without the
   * relief shown, so switching terrain on or off never moves the building.
   */
  let groundAtAnchor: { key: string; m: number } | null = null
  /** DEV: what the last placement decided about height, for QA from the console. */
  let lastVertical: Record<string, unknown> | null = null
  let groundSamplePending: string | null = null
  const placementKey = (p: GeoPlacement): string => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`
  let provider: MapProvider | null = null
  let rafId: number | null = null
  let unsubscribeProjection: (() => void) | null = null
  let disposed = false
  let terrain: TerrainPatch | null = null
  /** What the scene lays on the ground, for the tiles beyond the patch (tile-ground). */
  let laidGround: TileGround | null = null
  /** Bumped on teardown — invalidates terrain builds still in flight. */
  let terrainToken = 0
  /** Debounce for placement-driven terrain rebuilds (editor nudges). */
  let terrainRebuildTimer: ReturnType<typeof setTimeout> | null = null
  /** Sticky terrain visuals — survive patch rebuilds and toggles. */
  let terrainStyle: TerrainStyle = 'imagery'
  let terrainExaggeration = 1
  let terrainLook: TerrainLook = { ...DEFAULT_TERRAIN_LOOK }
  // Subsurface view. Saved states are keyed by material so a sweep is
  // idempotent and a restore puts back exactly what each surface had.
  let subsurfaceMode: SubsurfaceMode = 'surface'
  let subsurfacePlanes: THREE.Plane[] | null = null
  let subsurfaceSaved = new Map<THREE.Material, MaterialState>()
  let subsurfaceFrames = 0
  /** The view below the street: none of its code is loaded until somebody goes down (underworld/). */
  let underView: UnderView | null = null
  let underAsked = false, underOf: unknown[] = []
  let underCb: ((view: UnderView) => void) | null = null
  /** The city is put out: nothing of it needs updating or answers a press. */
  let cityOut = false, namesOut = false
  /** Stations under the street have light of their own where the scene asks for it (interior-light). */
  const interiorLight = createInteriorLight(isLowMemoryDevice())
  const openLamps = createOpenLamps()
  /** Highest thing any model has over a point. */
  const modelPeakAt = (x: number, z: number): number | null | undefined => {
    if (modelGrounds.length === 0) return undefined
    let top: number | null = null
    for (const { ground } of modelGrounds) { const y = ground.peakAt?.(x, z) ?? null; if (y !== null && (top === null || y > top)) top = y }
    return top
  }
  let interiorFrames = 0
  /** A section plane shows the ground cut, not the sky under a sheet (section-ground). */
  const sectionGround = createSectionGround({ scene: ctx.scene, streetProfile, sections: sectionsInGround, lids: lidsAcross, focus: sectionFocus })
  let pitMesh: THREE.Mesh | null = null
  // OSM tunnels and metro at estimated depth (underground-layer.ts), built for
  // the feature set it was made from and rebuilt when that changes.
  let undergroundLayer: THREE.Object3D | null = null
  let mappedTunnels = true
  /** The build under way; a newer one, or leaving the view, abandons it. */
  let undergroundRun = 0
  /** What went into it, kept: a station is solved once per set of features. */
  let undergroundParts: { of: OsmFeature[]; features: OsmFeature[] } | null = null
  let undergroundFor: OsmFeature[] | null = null
  let markersEnabled = true
  // The metro and tunnel traces on an ordinary surface map: only once somebody
  // turns the marks on by hand. By default they crossed every square as coloured
  // threads that were nothing you could see there.
  let tracesAsked = false
  let markerObjs: THREE.Object3D[] = []
  let markersFor: OsmFeature[] | null | undefined
  let undergroundCb: ((counts: UndergroundCounts | null) => void) | null = null
  /**
   * The ground with no context layers built (the plain map, or relief only):
   * what groundAtWorld / groundHeightAt read then. Cached on what it depends
   * on — the flood grid asks once per cell, up to a million times.
   */
  let bareGround: { terrain: TerrainPatch | null; exaggeration: number; lat: number; frame: ReturnType<typeof createGroundFrame> } | null = null
  const bareGroundFrame = (): ReturnType<typeof createGroundFrame> | null => {
    if (!placement) return null
    const b = bareGround
    if (b && b.terrain === terrain && b.exaggeration === terrainExaggeration && b.lat === placement.lat) return b.frame
    const t = terrain
    const frame = createGroundFrame({
      anchorLat: placement.lat,
      anchorElevationM: t?.anchorElevation ?? 0,
      sampleGroundM: t ? (nx: number, ny: number) => t.sampleGroundM(nx, ny) : null,
      exaggeration: terrainExaggeration,
    })
    bareGround = { terrain: t, exaggeration: terrainExaggeration, lat: placement.lat, frame }
    return frame
  }
  /** Pistes, lifts and winter ground where the site is in a ski area (ski-context-layer). */
  const skiLayer = createSkiMapLayer()
  /** The detail somebody chose; `contextDetail` is what the model beside it leaves room for. */
  let wantedDetail: BuildingDetail = 'simple'
  /** The ground the district was asked for: the square, or a strip along a long model. */
  let area = squareArea()
  /** The last ground asked for, and the plan it was for. */
  let heldArea: { key: string; area: typeof area } | null = null
  /** One budget, one queue and one look for the model and the map (map-with-model). */
  const both = new ModelAndMap({
    renderer: ctx.renderer,
    camera: () => ctx.getActiveCamera(),
    tier: () => deviceTier(),
    constrained: isMemoryConstrained(),
    loads: () => (ctx.getModelLoads?.() ?? []).map((m) => ({ ...m, fileBytes: modelRegistry.get(m.id)?.ifcBuffer.byteLength })),
    engineBytes: () => ctx.getEngineBytes?.() ?? 0,
    lastTileAt: () => ctx.getLastTileAt?.() ?? -Infinity,
    converting: () => useLoadingStore.getState().summary.managedActive > 0,
    models: () => (ctx.getModelFragments?.() ?? []).filter((f) => f.object.visible && f.object.parent?.visible !== false)
      .map((f) => ({ object: f.object, box: new THREE.Box3().copy((f.model as unknown as { box: THREE.Box3 }).box) })),
    apply: (share, rebuild) => {
      engine?.setCacheShare(share.tiles)
      fitFarShadow()
      while (extraBlocks.size > share.extraBlocks) extraBlocks.delete(extraBlocks.keys().next().value as string)
      if (contextDetail !== detailAllowed()) { contextDetail = detailAllowed(); dressRelief() }
      if (rebuild) buildAgain()
      emitReport()
    },
  })
  /** The district again, from the features already here, at the share in force. */
  function buildAgain(): void {
    if (!osmFeatures || !geoRoot) return
    if (osmCache && osmCache.key === (placement ? siteKey(placement.lat, placement.lon) : null)) osmFeatures = districtFeatures()
    void requestRebuild()
  }
  const detailAllowed = (): BuildingDetail => (wantedDetail === 'showcase' && !both.share.authored ? 'detailed' : wantedDetail)
  /** The wide shadow map at the size the share allows; drawn again when it is another. */
  function fitFarShadow(): void {
    if (!sunCascade || !ctx.keyLight) return
    const shadow = sunCascade.far.shadow, side = ctx.keyLight.shadow.mapSize.x * (isMemoryConstrained() ? 0.5 : both.share.farShadow)
    if (shadow.mapSize.x === side) return
    shadow.mapSize.set(side, side)
    if (!shadow.map) return
    shadow.map.dispose()
    shadow.map = null
    SUN_SHADE.uSunFar.value = NO_MAP
    shadow.needsUpdate = true   // the same box, in the very next frame
    sunCascade.forget()
  }
  /** Is the ground drawn open over sunk roads? See setGroundOpenings. */
  let openingsShown = true
  let buildings: THREE.Mesh | null = null
  /** Bumped on teardown — invalidates building fetches still in flight. */
  let buildingsToken = 0
  let buildingsEnabled = false
  /**
   * The toggle in flight, so two callers cannot start two Overpass queries.
   *
   * This is not an optimisation. Enabling map mode re-applies the persisted
   * surroundings preference, and a deep link (`?map=buildings`) or an SDK host
   * asks for the same thing again a moment later — so two `setBuildings(true)`
   * ran side by side, each hitting a shared public service for the SAME
   * neighbourhood, and the loser of the token race resolved 'off'. Whichever
   * settled last is what the panel believed, so a perfectly good query landed
   * as "idle, zero buildings" over a district that was plainly on screen, and
   * the per-layer toggles and the count never appeared.
   *
   * Same target: share the run. Different target: QUEUE it, never overlap —
   * an off that lands after an on tore the layers down behind it.
   */
  let buildingsRun: { enabled: boolean; promise: Promise<BuildingsOutcome> } | null = null
  /** How much of a surrounding facade to model. */
  let contextDetail: BuildingDetail = 'simple'
  /**
   * How loud the surroundings are allowed to be. Independent of `contextDetail`
   * on purpose — see BuildingMeshOptions.contextTone.
   */
  let contextTone: ContextTone = 'natural'
  /** Invalidates an asset fetch the user has already navigated away from. */
  /** Asset batches still downloading — see ensurePropAssets. */
  let assetBatchesPending = 0
  /** Decorative vehicles. Not a feature layer: OSM does not map them. */
  let vehiclesEnabled = false
  /** Moving trains: null, and none of its code loaded, until somebody asks. */
  let trains: TrainLayer | null = null
  let trainsWanted = false, trainsUnder = false, trainsBaseY = 0
  let trainsDepths: ReturnType<UnderView['depths']> = null
  let sceneRails: ReadonlyArray<SceneRails> = []
  /** The city whose rails they run on. */
  let trainsOn: ScenePrelude | null = null
  /** The first district is being built, and a station of the scene says how high its rails are: its trains need nothing else of it. */
  let railsFirst: ScenePrelude | null = null, trainsFirst = false
  /** Prop groups, disposed with the rest but not part of layerObjects. */
  const propObjects: THREE.Object3D[] = []
  // ── Scene build scheduling (see "Scene build pipeline" below) ────────────────
  /** Bumped by every request and every teardown; a build that sees it move stops. */
  let buildGen = 0
  let buildRunning = false
  /** The build in flight is the whole district, not some of its layers. */
  let fullBuildRunning = false
  /** A late pass that landed while the district was being built: it goes in once that one stands. */
  let heldLate: CatastroUpdate | null = null
  /** Gardens and pools arrived while the district was being drawn: it is drawn again once it stands. */
  let plotsOwed = false
  let buildKickScheduled = false
  let buildDebounce: ReturnType<typeof setTimeout> | null = null
  /** Everyone waiting on the next build to land, resolved with its estimate. */
  let buildWaiters: Array<(estimated: number) => void> = []
  /** A full rebuild is owed (anything but a layer switch changed). */
  let fullBuildPending = false
  /** Layers switched on since the last build, to be built alone. */
  const partialKeys = new Set<LayerKey>()
  /** The prelude of the last COMPLETED full build — what a partial build reuses. */
  let lastPrelude: ScenePrelude | null = null
  let lastEstimated = 0
  let lastBuildMs = 0
  let lastProgressAt = 0
  /** Per-layer outcome of the builds that produced the current scene. */
  let layerStats = new Map<LayerKey, SceneLayerStat>()
  let budgetLifted = false
  /** The far city in cells (city-lod); null while map mode is off. */
  let cityLod: CityLod | null = null
  let autoDetail = true
  let viewDetailFailed = false
  /**
   * Halved on every lost WebGL context. A context loss in map mode is almost
   * always memory pressure from the scene we built, so the restore rebuilds
   * against a smaller budget rather than walking straight back into it.
   */
  let budgetScale = 1
  /**
   * A scene that is owed but not yet requested (start-up, profile switch):
   * set SYNCHRONOUSLY so a settled() called in the gap before the rebuild is
   * registered still waits for it. Released when the surroundings build
   * lands, or after SCENE_HOLD_CAP_MS (T-359d).
   */
  const sceneHold = createSceneHold(SCENE_HOLD_CAP_MS)
  const holdScene = (): void => sceneHold.hold()
  const releaseScene = (): void => sceneHold.release()
  /** The chosen fidelity profile (T-359a); null = device default. */
  let fidelity: FidelityProfileId | null = null

  const restPixelRatio = (): number => ctx.getRestPixelRatio?.() ?? ctx.renderer.getPixelRatio()

  function fidelityPlan(opts: { terrainOn?: boolean } = {}): FidelityPlan {
    const box = placement ? boxAround(placement.lat, placement.lon, BUILDINGS_HALF_SIZE_M) : null
    return planFidelity(fidelity, {
      lowMemory: forcesFastFidelity(),
      inCatastro: !!box && catastroCovers([box.west, box.south, box.east, box.north]),
      inBcn: !!box && bcnCovers(box),
      orthoStyle: !!provider?.vector && getMapStyle(provider.vector.styleId).rasters.some((r) => r.source === 'pnoa'),
      terrainOn: opts.terrainOn ?? terrain !== null,
    })
  }

  /**
   * The cached neighbourhood's key: the site AND the sources the profile
   * admitted, so switching profile refetches (from the caches first).
   */
  function siteKey(lat: number, lon: number): string {
    const f = fidelitySourceFields(fidelityPlan())
    return `${osmCacheKey(lat, lon)}${area.outline ? `~${area.boxes.length}:${Math.round(area.areaM2)}` : ''}|${f.offline ? 'off' : 'net'}:${f.catastroHalfM}:${f.bcnTrees ? (f.allowBcnDownload ? 'dl' : 'c') : '-'}`
  }
  let contextLosses = 0
  let sceneReportCb: ((report: SceneReport) => void) | null = null
  let perfCb: ((verdict: FrameVerdict) => void) | null = null
  const frameWatch = createFrameWatch()
  /** Lowers the basemap's sharpness in a slow view and gives it back after. */
  const basemapQuality = createQualityGovernor()
  /** DEV only: the bench holds one quality mode to measure it. */
  let basemapQualityHeld = false
  let contextListeners: { lost: (e: Event) => void; restored: () => void } | null = null
  /** Authored props, once fetched. Null until showcase mode asks for them. */
  let propAssets: Map<string, THREE.BufferGeometry> | null = null
  let shanghaiAssets: Map<string, THREE.BufferGeometry> | null = null
  let shanghaiAssetsLoading = false
  /**
   * Last fetched footprints for the current site. Cached so toggling terrain
   * (which changes the ground the buildings sit on) re-extrudes locally
   * instead of issuing another Overpass query for data we already have.
   */
  let osmFeatures: OsmFeature[] | null = null
  /** Vertex slices of the merged buildings mesh, for hit-testing. */
  /** The district's blocks: one mesh, or an object with their cells (city-batches). */
  let buildingsMesh: THREE.Object3D | null = null
  /** The district's own layers are on screen; until then the far city's cells draw it. */
  let districtShown = false
  /** The scene brings snow depths measured here. */
  let snowMeasured = false
  /** A built scene about to take the cells' place. */
  let handover: ScenePrelude | null = null
  /** The relief being fetched, settled either way when it is here or has failed. */
  let reliefPending: Promise<void> | null = null
  /** The camera as the map came on, until it pulls back (takeOffWhenThereIsAMap). */
  let takeoff: { at: number; position: THREE.Vector3; target: THREE.Vector3 } | null = null
  let hoverCallback: ((info: ContextHover | null) => void) | null = null
  let hoverAttached: ((e: PointerEvent) => void) | null = null
  /** Last thing reported, so an unchanged hover does not re-render the UI. */
  let hoverKey: string | null = null
  /**
   * The last Overpass reply, kept across teardown and even across map-mode
   * disable so that turning the surroundings back on at the same site is
   * instant instead of another round trip to a shared public service.
   *
   * Exactly ONE entry: a neighbourhood is a few MB of plain data, and moving
   * the model past the key's resolution (~11 m, well inside the 1.4 km box)
   * replaces it. Nothing here holds a Three.js resource.
   */
  let osmCache: {
    key: string
    features: OsmFeature[]
    counts: Record<FeatureKind, number>
    hydro: Hydrology
    /** The ski area round the site, or null (ski-context). */
    ski?: SkiContext | null
    truncated: boolean
    overture: number
    fallback: boolean
    /** The reply's provenance source table (provenance.ts). */
    sources: ProvenanceSource[]
  } | null = null
  /** When getOsmContext may ask Overpass again over a cached tiles fallback (ms epoch). */
  let osmRetryAt = 0
  /**
   * THE DISTRICT FOLLOWS THE CAMERA (district-blocks): extra full-detail blocks
   * fetched where the camera rests, most recently looked-at last. They belong
   * to one anchor (`extraAnchorKey`); a new anchor drops them.
   */
  const extraBlocks = new Map<string, { id: BlockId; features: OsmFeature[] }>()
  let extraAnchorKey: string | null = null
  /** Feature ids that came from extra blocks: their ways are not clipped to the fine patch. */
  let extraIds = new Set<string>()
  let followState = createFollowState()
  /** A block fetch failed: the zone stays at the cells' level for a while (panel notice). */
  let districtBusy = false
  /** Worker requests made for extra blocks (dev handle, bench). */
  let blockFetches = 0
  /** Extra blocks whose rebuild has landed: only these are left out of the city cells. */
  let drawnBlocks = new Set<string>()
  /** Crossings derived from the cached features, recomputed when they change. */
  let crossingsCache: { features: unknown; list: WaterCrossing[] } | null = null
  /** The current specks, and the live sea that drives them (marine-feed). */
  let currentPoints: THREE.Points | null = null
  let marine: MarineNow | null = null
  let marineKey = ''
  let marineTimer: ReturnType<typeof setInterval> | null = null
  const applyMarine = (): void => {
    if (!currentPoints) return
    const now = marine ? marineAt(marine, Date.now()) : null
    setLiveCurrent(currentPoints, now)
  }
  /** Fetch the sea off the site (cached an hour on the device) and follow it every five minutes. */
  const startMarine = (): void => {
    if (!placement) return
    const p = placement
    const key = `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`
    const load = () => {
      void fetchMarine(p.lat, p.lon).then((m) => {
        if (key !== `${placement?.lat.toFixed(2)},${placement?.lon.toFixed(2)}`) return
        marine = m
        applyMarine()
      }).catch((err: unknown) => {
        // Offline or the service is down: the specks keep the coast's typical tide.
        console.warn('marine feed unavailable:', err instanceof Error ? err.message : err)
      })
    }
    if (marineKey !== key) { marine = null; marineKey = key; load() } else applyMarine()
    if (!marineTimer) {
      marineTimer = setInterval(() => {
        if (!placement) return
        // Past the cached hour, fetch again; in between, follow the hours already held.
        if (!marine || Date.now() - marine.fetchedAt > 60 * 60_000) load()
        applyMarine()
      }, 5 * 60_000)
    }
  }
  /** Built meshes per layer, so each can be added or dropped independently. */
  // A LIST per kind: a layer can be several objects — the buildings and their
  // rooftop kit are both 'building'. One slot per kind let the roof props
  // overwrite the building mesh, which then was never removed: every rebuild
  // left another copy of the whole district in the scene, and unticking
  // Buildings left the blocks standing.
  const layerObjects = new Map<FeatureKind, THREE.Object3D[]>()
  /**
   * Subset of the above that needs a per-frame uniform update (water). Kept as
   * its own list so the RAF does not traverse the whole scene graph every frame
   * looking for something that is usually not there.
   */
  const animatedLayers: THREE.Object3D[] = []
  let layerVisibility: FeatureLayerVisibility = {
    building: true, water: true, green: true, sand: true, rock: true,
    tree: true, bridge: true, road: true, rail: true, pier: true,
    // Opt-in: signals are real, but a junction full of masts is a choice.
    signal: false,
    furniture: true, barrier: true,
  }
  /**
   * Whether the OSM context yields to the model where the two overlap, what the
   * model IS (which decides what it is entitled to replace), and any per-layer
   * override. On by default: a mapped building standing inside the surveyed one
   * is never what anybody wants to look at.
   */
  let suppressContext = true
  let facilityKind: FacilityKind = 'unknown'
  let suppressionOverrides: SuppressionPolicy | undefined
  let openBlocksToo = true
  /** What each file is a model of, by model id; the active one's kind is for a host that cannot say. */
  let facilityKinds: Readonly<Record<string, FacilityKind>> = {}
  /** Mapped features the user asked back although a model stands in for them. */
  let keptFeatureIds: ReadonlySet<string> = new Set()
  let hiddenByModelCb: ((list: HiddenByModel[]) => void) | null = null
  /**
   * Mapped features struck out BY HAND, as OSM ids.
   *
   * Automatic suppression reasons from geometry, and geometry is only ever
   * mostly right — a mapper draws one polygon over two towers, a model with no
   * georeference lands on the plot next door, a neighbour is in the file AND in
   * OSM. Rather than keep widening the automatic rule until it starts deleting
   * streets, the user gets to name the exception. Held as ids, never as an edit
   * to the feature list, so putting one back is deleting a string.
   */
  let hiddenFeatureIds: ReadonlySet<string> = new Set()
  /** Buildings farther from the site than this are not drawn, metres; null draws all. */
  let buildingReachM: number | null = null
  const withinReach = (f: OsmFeature): boolean => buildingReachM === null || f.kind !== 'building' || !placement || awayM(f, placement) <= buildingReachM

  /**
   * EVERY loaded model's plan in normalized coordinates, one polygon per model.
   *
   * Shared by the feature suppressor and the seeded canopy, so the two can
   * never disagree about where the models are — and PLURAL, because a federated
   * delivery is one building split across an architectural, a structural and a
   * services file. Reading only the active one is how the mapped block survived
   * a model that filled it: the last file to finish loading was the MEP set,
   * whose plan is a plant room, and a plan that small is not entitled to claim
   * the polygon around it (nor should it be — see CONTAINMENT_AREA_RATIO).
   *
   * The ladder is deliberate. Every model's own oriented outline is the honest
   * answer; the active model alone is the fallback for a host that cannot
   * enumerate them; the axis-aligned bounds are the last resort, coarse for a
   * rotated model but never absent.
   */
  function modelPlanPolygons(projectedOnly = false): THREE.Vector2[][] {
    if (!geoRoot || !placement) return []
    // Every model switched off: nothing stands here, and the last resorts below would
    // still answer with the box of the active one (its lift docked to thin air).
    const loaded = ctx.getModelFragments?.()
    if (loaded?.length && loaded.every((f) => !f.object.visible)) return []
    const scratch = new THREE.Vector3()
    const mToNEarly = metresToNormalized(placement.lat)
    // geoRoot carries placement, yaw and scale, so its inverse is exactly the
    // world -> normalized-planar conversion every layer is drawn in. Deriving it
    // here rather than recomposing the transform by hand is what keeps this
    // correct when the user drags the model's placement.
    const toNormalized = (wx: number, wz: number): { x: number; y: number } => {
      const local = geoRoot!.worldToLocal(scratch.set(wx, 0, wz))
      return { x: local.x, y: local.y }
    }
    const toPolygon = (outline: ReadonlyArray<{ x: number; z: number }>): THREE.Vector2[] =>
      outline.map((c) => {
        const n = toNormalized(c.x, c.z)
        return new THREE.Vector2(n.x, n.y)
      })

    // The REAL plan, projected from each model's own geometry (T-344b), when
    // it has been computed: an L-shaped or courtyard block is not its box.
    const boundsEarly = ctx.getActiveModelBounds()
    if (projectedFootprints && projectedFootprints.length > 0 && boundsEarly) {
      const polys = projectedFootprints.flatMap((pf) => footprintToMap(
        pf.footprint, boundsEarly, withOrigin(toNormalized, pf.originX, pf.originZ),
        facilityKind, DEFAULT_MARGIN_M * mToNEarly,
      ).footprints.map((f) => f.polygon)).filter((poly) => poly.length >= 3)
      if (polys.length > 0) return polys
    }
    // A box is fine for deleting the OSM block under a model, but far too
    // coarse to trim streets against: a wedge's box covers the road beside it.
    if (projectedOnly) return []

    // Prefer the ORIENTED outlines. A building at an angle to the world axes —
    // which, on the Cerda grid, is every building — has an axis-aligned box
    // about twice its own area, and suppression keyed off that box reaches into
    // the plot next door and deletes the neighbour.
    const every = ctx.getModelFootprints?.()
    if (every) {
      const polys = every.filter((o) => o && o.length >= 3).map(toPolygon)
      if (polys.length > 0) return polys
    }
    const oriented = ctx.getActiveModelFootprint?.()
    if (oriented && oriented.length >= 3) return [toPolygon(oriented)]

    const bounds = ctx.getActiveModelBounds()
    if (!bounds) return []
    const mToN = metresToNormalized(placement.lat)
    return footprintToMap(null, bounds, toNormalized, facilityKind, DEFAULT_MARGIN_M * mToN)
      .footprints.map((f) => f.polygon)
  }

  /** The models' plan in EPSG:4326 for site queries (official flood, reports). */
  function modelPlanRings4326(): Array<Array<[number, number]>> {
    if (!geoRoot || !placement) return []
    const bounds = ctx.getActiveModelBounds()
    if (!bounds) return []
    const scratch = new THREE.Vector3()
    const toNormalized = (wx: number, wz: number): { x: number; y: number } => {
      const local = geoRoot!.worldToLocal(scratch.set(wx, 0, wz))
      return { x: local.x, y: local.y }
    }
    const marginN = DEFAULT_MARGIN_M * metresToNormalized(placement.lat)
    if (projectedFootprints && projectedFootprints.length > 0) {
      const rings = projectedFootprints.flatMap((pf) => footprintToMap(
        pf.footprint, bounds, withOrigin(toNormalized, pf.originX, pf.originZ), facilityKind, marginN,
      ).rings4326).filter((r) => r.length >= 3)
      if (rings.length > 0) return rings
    }
    return footprintToMap(null, bounds, toNormalized, facilityKind, marginN).rings4326
  }

  /** Per model, its projected plan (re-centred frame + origin), once computed. */
  let projectedFootprints: SceneFootprint[] | null = null
  /** The geometry each model was last read with, and how it meets the drawn ground (model-ground). */
  let modelParts: Array<{ id: string; parts: ModelParts }> = []
  /** One for each thing that stands in the ground: the files of one tunnel (`ids`) are one. */
  let modelGrounds: Array<{ id: string; ids: string[]; kind: FacilityKind; ground: ModelGround }> = []
  const groundOf = (id: string | null | undefined): ModelGround | undefined => modelGrounds.find((m) => m.ids.includes(id ?? ''))?.ground
  let modelGroundMesh: THREE.Group | null = null
  let modelGroundRun = 0
  let modelGroundTimer: ReturnType<typeof setTimeout> | null = null
  /** Objects whose draw order the openings changed, to put it back. */
  const orderedModels = new Set<THREE.Object3D>()

  /** The ground as the layers lie on it, world Y. */
  function drawnGroundY(x: number, z: number): number {
    if (geoRoot && lastLayerOpts?.groundGrid) {
      const local = geoRoot.worldToLocal(new THREE.Vector3(x, 0, z))
      const m = drawnGroundM(lastLayerOpts.groundGrid, local.x, local.y)
      if (Number.isFinite(m)) return geoRoot.localToWorld(new THREE.Vector3(local.x, local.y, groundFrameFor(lastLayerOpts).zAtElevationM(m))).y
    }
    return api.groundAtWorld(x, z) ?? geoRoot?.position.y ?? 0
  }

  /** Every model against a ground: the one drawn, or the bare relief before a build. */
  function* measureGrounds(groundAt: (x: number, z: number) => number): Steps<typeof modelGrounds> {
    const out: typeof modelGrounds = []
    for (const { id, ids, kind, parts } of tunnelSets(modelParts.map(({ id, parts }) => ({ id, parts, kind: facilityKinds[id] ?? facilityKind })))) {
      const ground = yield* modelGroundSteps(parts, groundAt, geoRoot?.position.y ?? 0, kind === 'road' || kind === 'tunnel')
      if (ground) out.push({ id, ids, kind, ground })
    }
    return out
  }
  async function computeModelGrounds(): Promise<boolean> {
    const run = ++modelGroundRun
    const alive = (): boolean => run === modelGroundRun && geoRoot !== null
    const out = await runSliced(measureGrounds(drawnGroundY), { alive })
    if (!out || !alive()) return false
    modelGrounds = out
    const laidAt = await runSliced(laidNearOpenings(), { alive })
    if (!alive()) return false
    drawModelGround(laidAt)
    // The line over a buried model waits for this: it may turn out to be a road that needs none.
    if (markerObjs.length > 0) buildMarkers()
    tellGrounds()
    return true
  }
  /** `foundationM`: how much of its depth is only foundations. */
  let modelGroundsCb: ((list: ReadonlyArray<{ id: string; ids: string[]; ground: ModelGround; foundationM: number }>) => void) | null = null
  const tellGrounds = (): void => modelGroundsCb?.(modelGrounds.map((g) => ({ ...g, foundationM: Math.min(...g.ids.map((id) => foundationM.get(id) ?? 0)) })))

  /** IfcAlignment of a model, read once; null while it is being read. The axes are asked for again every little while. */
  const alignmentsRead = new WeakMap<object, ReadAlignment[] | null>()
  function saidLines(model: object): ReadAlignment[] | null {
    const had = alignmentsRead.get(model)
    if (had !== undefined) return had
    alignmentsRead.set(model, null)
    void readAlignments(model as AlignmentSource).catch(() => []).then((l) => { alignmentsRead.set(model, l) })
    return null
  }

  function clearModelGround(): void {
    modelGroundMesh?.removeFromParent()
    modelGroundMesh?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } })
    modelGroundMesh = null
    for (const o of orderedModels) o.renderOrder = 0
    orderedModels.clear()
  }
  /** What lies on the relief near the openings: streets, paving, squares. */
  function* laidNearOpenings(): Steps<(x: number, z: number) => number | null> {
    const boxes: PlanBox[] = modelGrounds.flatMap((g) => g.ground.rings).map((r) => ({
      x0: Math.min(...r.outer.map((p) => p.x)) - 1, x1: Math.max(...r.outer.map((p) => p.x)) + 1,
      z0: Math.min(...r.outer.map((p) => p.y)) - 1, z1: Math.max(...r.outer.map((p) => p.y)) + 1,
    }))
    const laid: THREE.Mesh[] = []
    if (boxes.length) geoRoot?.traverseVisible((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && o.name.startsWith('osm-') && o.renderOrder > 1 && o.renderOrder < 4.6) laid.push(m)
    })
    return yield* drawnTopSteps(laid, boxes, drawnGroundY)
  }
  let laidNow: ((x: number, z: number) => number | null) | undefined
  function drawModelGround(laidAt = laidNow): void {
    laidNow = laidAt
    clearModelGround()
    if (!geoRoot || !suppressContext) return
    const made = buildModelGround(modelGrounds.map((g) => g.ground), drawnGroundY, contextDetail !== 'simple', laidAt)
    if (!made) return
    modelGroundMesh = made.object
    modelGroundMesh.visible = subsurfaceMode === 'surface'
    ctx.scene.add(modelGroundMesh)
    orderModels()
  }
  /** The model before the lid over its openings, tiles that streamed in since included. */
  function orderModels(): void {
    if (!modelGroundMesh) return
    for (const f of ctx.getModelFragments?.() ?? []) f.object.traverse((o) => {
      if (o.renderOrder === 0 && (o as THREE.Mesh).isMesh) { o.renderOrder = MODEL_ORDER; orderedModels.add(o) }
    })
  }
  /** The ground moved under the model, or the model over it. */
  function scheduleModelGround(moved = false): void {
    if (modelParts.length === 0) return
    modelMoved ||= moved
    if (modelGroundTimer) clearTimeout(modelGroundTimer)
    modelGroundTimer = setTimeout(() => {
      modelGroundTimer = null
      // Beside the one the map hangs from, a model is put in its place after it was read: read it again there.
      void (strayed() ? computeModelFootprints().then(() => true) : computeModelGrounds()).then((done) => {
        if (!done) return
        restage()
        if (subsurfaceMode === 'cut') applySubsurface()
        if (modelMoved) refits = 0
        modelMoved = false
        // Built again when the ground as drawn changes what the model takes. Twice at most: a build
        // shifts the ground by centimetres, and one that asked for the next would never end.
        if (!osmFeatures || !suppressContext || refits >= 2 || buildRunning || fullBuildPending) return
        const now = hiddenByModels(standingAsked, modelSuppression(), keptFeatureIds).hidden
        if (now.map((h) => h.id).join() === hiddenLast) {
          const again: LayerKey[] = flatFloorsKey() !== builtFloors ? ['building'] : []
          // The trees the viewer planted are not in that list: they kept standing on a plot found to be the file's own.
          const own = takenPolygons().map((r) => ringTester(r))
          if (seededTreePoints.some((q) => { const n = latLonToNormalized(q.lat, q.lon); return own.some((inside) => inside(n.nx, n.ny)) })) again.push('tree')
          if (again.length > 0) { refits++; void requestPartial(again) }
          return
        }
        refits++
        void requestRebuild()
      }).catch((err: unknown) => log.warn('model ground failed:', errorMessage(err)))
    }, 200)
  }
  const strayed = (): boolean => readAt.some(({ object, at }) => {
    object.updateMatrixWorld(true)
    const e = object.matrixWorld.elements
    return at.elements.some((v, i) => Math.abs(v - e[i]) > 0.002)
  })
  let modelMoved = false
  /** Where each model stood when its parts were read. */
  let readAt: Array<{ object: THREE.Object3D; at: THREE.Matrix4 }> = []
  let refits = 0
  /** What the last build asked the models about, and what they took of it. */
  let standingAsked: ReadonlyArray<OsmFeature> = []
  let hiddenLast = ''
  let footprintRun = 0
  /** How far the foundations of each model go under the rest of it (foundations), and whether models are being read now. */
  const foundationM = new Map<string, number>()
  let readingModels = false
  /** The box of a model from its lowest part that is not foundation: what says whether it is under the ground. */
  function bodyBox(f: { id?: string; model: unknown }): THREE.Box3 {
    const box = boxOf(f.model), lift = foundationM.get(f.id ?? '') ?? 0
    return lift > 0 ? new THREE.Box3(box.min.clone().setY(Math.min(box.min.y + lift, box.max.y)), box.max) : box
  }
  /** The same for the active model, as the assessment asks for it. */
  function bodyBounds(): ReturnType<GeoSystemContext['getActiveModelBounds']> {
    const b = ctx.getActiveModelBounds(), lift = Math.min(foundationM.get(ctx.getActiveModelId?.() ?? '') ?? 0, b?.size.y ?? 0)
    return b && lift > 0 ? { center: { x: b.center.x, y: b.center.y + lift / 2, z: b.center.z }, size: { x: b.size.x, y: b.size.y - lift, z: b.size.z } } : b
  }
  /** The read of the models' plans that began with the map. */
  let footprintPass: Promise<void> = Promise.resolve()
  /** Why the projected footprint is missing (AABB fallback), for the report. */
  let footprintReason: string | null = null
  async function computeModelFootprints(): Promise<void> {
    const frags = ctx.getModelFragments?.() ?? null
    const roots = ctx.getModelObjects?.()
    if ((!frags || frags.length === 0) && (!roots || roots.length === 0)) { projectedFootprints = null; modelParts = []; readAt = []; modelGrounds = []; clearModelGround(); return }
    const run = ++footprintRun
    readingModels = true
    try { await readFootprints(run, frags, roots) } finally { if (run === footprintRun) readingModels = false }
    // Put in its place while it was being read: again now, beside the build of the city, not after
    // it. Until then the relief runs through the rooms of a model under the ground.
    if (run === footprintRun && strayed()) scheduleModelGround(true)
  }
  async function readFootprints(run: number, frags: ReturnType<NonNullable<typeof ctx.getModelFragments>>, roots: ReturnType<NonNullable<typeof ctx.getModelObjects>> | undefined): Promise<void> {
    const t0 = performance.now()
    const out: SceneFootprint[] = []
    footprintReason = null
    if (frags && frags.length) {
      const read: typeof modelParts = [], stood: typeof readAt = []
      for (const f of frags) {
        // A model switched off describes nothing: what it replaced comes back.
        if (!f.object.visible) continue
        f.object.updateMatrixWorld(true)
        stood.push({ object: f.object, at: f.object.matrixWorld.clone() })
        const parts = new ModelParts(), depth = new FoundationDepth(await foundationItems(f.model as WorksSource))
        const fp = await footprintFromFragments(f.model, f.object.matrixWorld, {
          onPart: (cls, p, i, m, id) => { parts.add(cls, p, i, m.elements); depth.add(cls, id, p, m.elements) }, onCut: () => depth.incomplete(),
        })
        if (run !== footprintRun) return
        foundationM.set(f.id ?? '', depth.liftM)
        read.push({ id: f.id ?? '', parts })
        if (fp.footprint) { out.push(fp); if (fp.reason) footprintReason = fp.reason }
        else footprintReason = fp.reason ?? 'no footprint'
      }
      modelParts = read; readAt = stood
      await computeModelGrounds()
      if (run !== footprintRun) return
    } else {
      for (const root of roots ?? []) {
        let fp: SceneFootprint
        try { fp = await footprintFromObjects([root]) } catch (e) { footprintReason = e instanceof Error ? e.message : String(e); continue }
        if (run !== footprintRun) return
        if (fp.footprint) out.push(fp)
      }
    }
    projectedFootprints = out.length > 0 ? out : null
    log.info(`projected footprints: ${out.length}/${(frags?.length || roots?.length) ?? 0} models (${frags?.length ? "fragments" : "meshes"}), ${(performance.now() - t0).toFixed(0)} ms`)
    restage()
    if (osmFeatures && footprintKey() !== builtFootprintKey) void requestRebuild()
  }

  /** Chosen elevation provider; null = default tiles. */
  let elevationRef: ProviderRef | null = null
  const elevationKey = (r: ProviderRef | null): string => {
    if (!r) return ''
    const f = r.params?.file as { name?: string; size?: number; lastModified?: number } | undefined
    return `${r.id}|${f ? `${f.name}:${f.size}:${f.lastModified}` : ''}|${r.params?.paidEnabled === true}`
  }

  /**
   * Ground the seeded canopy must leave alone.
   *
   * A park polygon deliberately SURVIVES context suppression — a tower does not
   * replace the park it stands in — so without this a wood grown from that
   * polygon would come up straight through the model, which is the very artefact
   * suppression exists to prevent, arriving by a new route.
   */
  /** Garden rings around the model, innermost first: [metres, share of trees kept]. */
  const TREE_GARDEN_RINGS_M: ReadonlyArray<readonly [number, number]> = [[22, 0], [34, 0.3], [46, 0.55], [58, 0.8]]
  /**
   * Where the models really take the ground: what stands over it and what opens
   * it. Not their plan: a street, its trees and its lamps go on over a station.
   */
  function standingPolygons(): Array<{ polygon: THREE.Vector2[]; riseM: number; bore: boolean }> {
    if (!geoRoot || modelGrounds.length === 0) return []
    const v = new THREE.Vector3()
    return modelGrounds.flatMap(({ ground: g }) => [...g.above, ...g.rings.map((r) => r.outer)].map((ring) => ({
      riseM: g.topM, bore: !!g.boreLines?.length, polygon: ring.map((p) => { const l = geoRoot!.worldToLocal(v.set(p.x, 0, p.y)); return new THREE.Vector2(l.x, l.y) }),
    })))
  }
  /** The same for the layers: the measured ground, or the plan while there is none. */
  function takenPolygons(): THREE.Vector2[][] {
    return modelGrounds.length > 0 ? standingPolygons().map((p) => p.polygon) : modelPlanPolygons()
  }
  /** The model's plan plus 1.5 m: ground nothing may grow on (T-367). */
  function modelFootprint(): ((nx: number, ny: number) => boolean) | null {
    if (!placement) return null
    const polys = takenPolygons()
    if (polys.length === 0) return null
    const grown = polys.map((poly) => ringTester(expandPolygon(poly, 1.5 * metresToNormalized(placement!.lat))))
    return (nx, ny) => grown.some((inside) => inside(nx, ny))
  }
  function modelExclusion(forTrees = false): ((nx: number, ny: number) => boolean) | null {
    // Trees never grow through the model, whether or not the context around
    // it is suppressed (T-364): a wood planted across the house is always wrong.
    if (!suppressContext && !forTrees) return null
    if (!placement) return null
    const polys = takenPolygons()
    if (polys.length === 0) return null
    // A tree is a point with a crown; a couple of metres of clearance keeps
    // branches out of the facades rather than merely out of the plan. Trees
    // get a garden around the house: 15 m.
    const mToN = metresToNormalized(placement.lat)
    // The garden is a house's: a stair in a pavement keeps the trees of its street.
    const low = modelGrounds.length > 0 && modelGrounds.every((g) => g.ground.topM < 4.5)
    if (!forTrees || low) {
      const grown = polys.map((poly) => ringTester(expandPolygon(poly, (low ? 1 : DEFAULT_MARGIN_M * 2) * mToN)))
      return (nx, ny) => grown.some((inside) => inside(nx, ny))
    }
    // T-365: a hard 15 m ring still left the house sunk in a wood. Trees now
    // keep 22 m clear and then thin out gradually to 58 m, so the house stands
    // in an open garden that blends into the wood instead of a cut-out hole.
    const rings = TREE_GARDEN_RINGS_M.map(([m, keep]) => ({ keep, polys: polys.map((poly) => ringTester(expandPolygon(poly, m * mToN))) }))
    return (nx, ny) => {
      for (const r of rings) {
        if (!r.polys.some((inside) => inside(nx, ny))) continue
        if (r.keep <= 0) return true
        // Stable per position: a tree that survives keeps surviving.
        return variate(`${Math.round(nx / mToN)},${Math.round(ny / mToN)}`, 41) > r.keep
      }
      return false
    }
  }

  /**
   * The predicate for the current model placement.
   *
   * Rebuilt per layer rebuild rather than cached: the model bounds change when
   * a model is added, removed or re-placed, and a stale footprint deletes the
   * wrong block. It is a handful of vector maths against one box.
   */
  /** The footprints the scene was last filtered against (see refreshSatellites). */
  let builtFootprintKey = ''
  /** A cheap signature of every model's plan, rounded to ~10 cm. */
  function footprintKey(): string {
    return [...modelPlanPolygons(), ...standingPolygons().map((p) => p.polygon)]
      .map((poly) => poly.map((v) => `${Math.round(v.x * 1e8)},${Math.round(v.y * 1e8)}`).join(';'))
      .sort()
      .join('|')
  }

  function modelSuppressor(): (f: OsmFeature) => boolean {
    const why = modelSuppression()
    return (f) => why(f) === null
  }

  function modelSuppression(): ReturnType<typeof explainSuppression> {
    if (!geoRoot || !placement) return () => null
    builtFootprintKey = footprintKey()
    const project = (p: { lat: number; lon: number }): { x: number; y: number } => {
      const n = latLonToNormalized(p.lat, p.lon)
      return { x: n.nx, y: n.ny }
    }
    if (modelGrounds.length > 0) {
      const v = new THREE.Vector3()
      const toN = (p: { x: number; y: number }): THREE.Vector2 => { const l = geoRoot!.worldToLocal(v.set(p.x, 0, p.y)); return new THREE.Vector2(l.x, l.y) }
      return explainSuppression(modelGrounds.flatMap(({ id, kind, ground }) => modelFootprintsFor(
        ground, kind, id, toN, metresToNormalized(placement!.lat),
      )), project, suppressionOverrides)
    }
    const polys = modelPlanPolygons()
    if (polys.length === 0) return () => null
    const marginN = DEFAULT_MARGIN_M * metresToNormalized(placement.lat)

    // One footprint per model, NOT their union: createSuppressor already ORs
    // the list, and a hull around three disciplines of the same building would
    // also swallow whatever sits in the notch between them. Each file speaks
    // only for the ground it actually covers.
    // How far each model rises above the ground at its own centre — only when
    // the host lists a top for every outline it listed, so the two cannot be
    // read against each other's models.
    const outlines = ctx.getModelFootprints?.()?.filter((o) => o && o.length >= 3) ?? null
    const tops = ctx.getModelTops?.() ?? null
    const rises = outlines && tops && outlines.length === polys.length && tops.length === polys.length
      ? outlines.map((outline, i) => {
          let x = 0
          let z = 0
          for (const c of outline) { x += c.x; z += c.z }
          const ground = api.groundHeightAt(x / outline.length, z / outline.length) ?? geoRoot!.position.y
          return Number.isFinite(tops[i]) ? Math.max(0, tops[i] - ground) : undefined
        })
      : null
    return explainSuppression(
      polys.map((polygon, i) => ({ polygon, kind: facilityKind, marginN, riseM: rises?.[i] })), project, suppressionOverrides,
    )
  }

  /** The building of every file that is one flat of it, opened where the flat is. */
  function openForFlats<T extends Openable>(buildings: T[], opts: LayerMeshOptions): T[] {
    if (flatHosts.length > 0) flatHostsCb?.(flatHosts = [])
    builtFloors = flatFloorsKey()
    const flats = modelGrounds.filter((g) => standsInside(g.id))
    if (!suppressContext || !geoRoot || flats.length === 0) { cutFlats(new Map()); return buildings }
    const root = geoRoot, v = new THREE.Vector3(), frame = groundFrameFor(opts), mToN = frame.mToN
    root.updateMatrixWorld(true)
    // Metres round the first flat: numbers with room in them for the clipper.
    const first = root.worldToLocal(v.set(flats[0].ground.box[0].x, 0, flats[0].ground.box[0].y)), ox = first.x, oy = first.y
    const inPlan = (nx: number, ny: number) => ({ x: (nx - ox) / mToN, y: (ny - oy) / mToN })
    const toPlan = (x: number, z: number) => { const l = root.worldToLocal(v.set(x, 0, z)); return inPlan(l.x, l.y) }
    const plans = flats.map(({ id, ground }) => {
      const parts = modelParts.find((m) => m.id === id)!.parts, plan = ground.above.map((r) => r.map((c) => toPlan(c.x, c.y))), gallery = facilityKinds[id] === 'mall'
      return { modelId: id, floorY: floorOf(parts) ?? ground.minY, topY: topOf(id), plan, gallery, front: gallery ? null : shopFront(parts.parts, planBox(plan), toPlan) }
    })
    const grounds = new Map<T, { ring: Array<{ x: number; y: number }>; holes: Array<Array<{ x: number; y: number }>>; groundM: number; baseY: number }>()
    const opened = openHosts(buildings, plans, hostView, (f, flat) => {
      let g = grounds.get(f)
      if (!g) {
        const toN = (r: ReadonlyArray<{ lat: number; lon: number }>) => r.map((q) => { const n = latLonToNormalized(q.lat, q.lon); return { x: n.nx, y: n.ny } })
        const ring = toN(f.ring), groundM = f.host?.groundM ?? frame.groundRangeM(ring).minM
        grounds.set(f, g = {
          ring: ring.map((q) => inPlan(q.x, q.y)), holes: (f.holes ?? []).map((h) => toN(h).map((q) => inPlan(q.x, q.y))), groundM,
          baseY: root.localToWorld(v.set(ring[0].x, ring[0].y, frame.zAtElevationM(groundM))).y,
        })
      }
      const at = plans.find((q) => q.modelId === flat.modelId)!
      return { ...g, floorM: at.floorY - g.baseY, topM: at.topY - g.baseY }
    }, (q) => { const n = normalizedToLatLon(q.x * mToN + ox, q.y * mToN + oy); return { lat: n.lat, lon: n.lon } })
    flatHosts = opened.hosts
    flatHostsCb?.(flatHosts)
    // A shop in a gallery is cut where the gallery is: one plan, not two.
    cutFlats(new Map(hostView === 'inside' ? flatHosts.map((h) => [h.modelId, plans.find((q) => q.modelId === (h.within ?? h.modelId))!.floorY + INSIDE_CUT_M]) : []))
    return opened.features
  }
  /** The blocks the map has as one building, opened where a house of them is a model (model-in-block). */
  function openForHouses<T extends Openable>(buildings: T[], opts: LayerMeshOptions): T[] {
    if (!suppressContext || !openBlocksToo || !geoRoot) return buildings
    const root = geoRoot, v = new THREE.Vector3(), mToN = groundFrameFor(opts).mToN
    // A model that stands on a roof, or hangs over the street, is no house of the block.
    const houses = modelGrounds.filter(({ id, ground }) => {
      if (standsInside(id) || !isBuildingKind(facilityKinds[id] ?? facilityKind) || ground.topM <= 2 || ground.above.length === 0) return false
      const x = ground.box.reduce((a, p) => a + p.x, 0) / ground.box.length, z = ground.box.reduce((a, p) => a + p.y, 0) / ground.box.length
      return ground.minY - (api.groundHeightAt(x, z) ?? ground.minY) < 2.5
    })
    if (houses.length === 0) return buildings
    root.updateMatrixWorld(true)
    const first = root.worldToLocal(v.set(houses[0].ground.box[0].x, 0, houses[0].ground.box[0].y)), ox = first.x, oy = first.y
    const inPlan = (nx: number, ny: number) => ({ x: (nx - ox) / mToN, y: (ny - oy) / mToN })
    const plan = (r: ReadonlyArray<{ lat: number; lon: number }>) => r.map((q) => { const n = latLonToNormalized(q.lat, q.lon); return inPlan(n.nx, n.ny) })
    return openBlocks(
      buildings, houses.map(({ id, ground }) => ({ modelId: id, plan: ground.above.map((r) => r.map((c) => { const l = root.worldToLocal(v.set(c.x, 0, c.y)); return inPlan(l.x, l.y) })) })), keptFeatureIds,
      (f) => ({ ring: plan(f.ring), holes: (f.holes ?? []).map(plan) }),
      (q) => { const n = normalizedToLatLon(q.x * mToN + ox, q.y * mToN + oy); return { lat: n.lat, lon: n.lon } },
    )
  }
  // ── A flat cut over its floor, to look into its rooms: its file alone, never the city ──
  let flatCuts = new Map<string, THREE.Plane>()
  const flatClipped = new Map<THREE.Material, THREE.Plane[] | null>()
  let flatCutFrames = 0
  function cutFlats(at: ReadonlyMap<string, number>): void {
    if (at.size === flatCuts.size && [...at].every(([id, y]) => Math.abs((flatCuts.get(id)?.constant ?? Infinity) - y) < 1e-3)) return
    for (const [m, planes] of flatClipped) { m.clippingPlanes = planes; m.needsUpdate = true }
    flatClipped.clear()
    flatCuts = new Map([...at].map(([id, y]) => [id, new THREE.Plane(new THREE.Vector3(0, -1, 0), y)]))
    ctx.fillCuts?.(flatCuts.size > 0 ? [...flatCuts.keys()] : null)
    if (flatCuts.size > 0) ctx.renderer.localClippingEnabled = true
    sweepFlatCuts()
  }
  /** Tiles of the file keep arriving, each with materials of its own. */
  function sweepFlatCuts(): void {
    if (flatCuts.size === 0) return
    for (const f of ctx.getModelFragments?.() ?? []) {
      const plane = f.id ? flatCuts.get(f.id) : undefined
      if (plane) f.object.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
        for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          if (m.clippingPlanes?.includes(plane)) continue
          if (!flatClipped.has(m)) flatClipped.set(m, m.clippingPlanes)
          m.clippingPlanes = [...(m.clippingPlanes ?? []), plane]
          m.needsUpdate = true
        }
      })
    }
  }
  function topOf(id: string): number {
    let top = -Infinity
    for (const p of modelParts.find((m) => m.id === id)?.parts.parts ?? []) for (let i = 1; i < p.tris.length; i += 3) if (p.tris[i] > top) top = p.tris[i]
    return top
  }
  /** What can be a piece of a building that stands: a flat, a shop, the gallery of a centre. */
  const standsInside = (id: string): boolean => facilityKinds[id] === 'flat' || facilityKinds[id] === 'mall'
  /** At what height the flats stand, to 5 cm: another one opens its building elsewhere. */
  function flatFloorsKey(): string {
    return modelGrounds.filter((g) => standsInside(g.id)).map((g) => `${g.id}:${Math.round(g.ground.minY * 20)}`).join('|')
  }
  const facilityKindsAs = (next?: Readonly<Record<string, FacilityKind>>): boolean =>
    next === undefined || JSON.stringify(next) === JSON.stringify(facilityKinds)
  let builtFloors = ''
  let flatHosts: FlatHost[] = []
  let flatHostsCb: ((list: ReadonlyArray<FlatHost>) => void) | null = null
  let hostView: HostView = 'open'

  let alignmentCallback: (() => void) | null = null
  let degradedCallback: ((degraded: boolean) => void) | null = null
  /**
   * Prefiltered sky driving image-based lighting while the map is on.
   *
   * Physically based materials take roughly half their light from the
   * environment; with `scene.environment` unset they are lit by direct lights
   * alone, which is the "plastic in a black room" look. This is the missing
   * term, and it is built from the SAME sun as the terrain hillshade so the
   * whole scene agrees on where the light comes from.
   */
  let skyEnvironment: THREE.Texture | null = null
  /** The art direction in force (map-look.ts); null = the viewer's own light. */
  let mapLook: MapLook | null = null
  let lookTuning: LookTuning = { ...DEFAULT_LOOK_TUNING }
  /**
   * The light while a time-of-day transition plays (null otherwise). It wins
   * over the look's preset AND over the terrain-look sun, so one interpolated
   * value drives sky, key light, facades and tints in the same frame.
   */
  let lightOverride: LightPreset | null = null
  let lookAnim: { raf: number; resolve: () => void } | null = null

  /** The light in force: the transition frame, else the tuned look. */
  function currentLight(): LightPreset | null {
    if (lightOverride) return tunedLight(lightOverride, lookTuning)
    return mapLook ? tunedLight(LIGHT_PRESETS[mapLook.light], lookTuning) : null
  }
  /** The map the relief shows: the provider, once its drape has been painted. */
  let draped: MapProvider | null = null
  /**
   * The look's light on a map. A night map is dark paint already and takes a
   * gentle tint; any other map is a noon picture and takes the whole night, or it
   * lies like snow between the houses (kept on purpose, or until the dark one
   * arrives).
   */
  function mapTintOn(p: MapProvider | null): string {
    const light = currentLight()
    if (!light) return '#ffffff'
    const style = p?.vector ? getMapStyle(p.vector.styleId) : null
    if (!style || style.knobs.imagery) return light.groundTint
    if (style.dark) return light.mapTint
    // Our own day map is ground: by day it stands in the light the paving stands in.
    return lerpHex(paintedTint(light, sunNow().alt), light.groundTint, Math.min(1, Math.max(0, (light.windowGlow - 0.3) / 0.7)))
  }
  /** Where the sun is: the transition's, else the one the relief uses. */
  function sunNow(): { az: number; alt: number } {
    return lightOverride
      ? { az: lightOverride.sunAzimuth, alt: lightOverride.sunAltitude }
      : { az: terrainLook.sunAzimuth, alt: terrainLook.sunAltitude }
  }
  /**
   * The viewer's fill lights and their ORIGINAL intensities, captured the first
   * time a look dims them and put back when map mode turns off — a look must
   * never leave the ordinary model view darker than it found it.
   */
  const fillLights = new Map<THREE.Light, number>()
  const fillColours = new Map<THREE.Light, THREE.Color>()
  /** Contact shadow + floodlight around the model (model-staging.ts). */
  let staging: ModelStaging | null = null
  /** The look's sky dome; owned here, disposed on change and on disable. */
  let skyBackdrop: THREE.Texture | null = null
  /** The sun's two shadow maps (sun-cascade.ts); null without a key light. */
  let sunCascade: SunCascade | null = null
  /** The fog range last pushed to the scene (atmosphere.ts); null = not yet. */
  let hazeRange: HazeRange | null = null
  /** The patch whose ground currently carries a correction (applyGroundCorrections). */
  let correctedPatch: TerrainPatch | null = null
  /** Rebuilding costs a PMREM pass, so a slider drag must not do it per frame. */
  let skyTimer: ReturnType<typeof setTimeout> | null = null
  /** A sky is waiting for its shaders (`skyShadersReady`). */
  let skyWarmPending = false

  /** Pressing things of the map (map-object-system); made when first asked for. */
  let mapObjects: MapObjects | null = null
  let skiStated = false
  let objectSceneNow: { of: unknown[]; scene: ObjectScene } | null = null
  function objectScene(): ObjectScene | null {
    if (!lastPrelude || !lastLayerOpts || !placement || !geoRoot) return null
    // Lifts and runs can be pressed where something is known of them.
    const ski = skiStated ? skiLayer.features() : null
    const of = [lastPrelude.features, seededTreePoints, lastLayerOpts, lastLayerOpts.vertical, ski]
    if (!objectSceneNow || of.some((x, i) => x !== objectSceneNow!.of[i])) {
      const { features, sources } = sceneProvenance()
      objectSceneNow = { of, scene: {
        key: of, features: ski ? [...features, ...ski] : features, sources, frame: groundFrameFor(lastLayerOpts), profiles: lastLayerOpts.vertical ?? null,
        at: { lat: placement.lat, lon: placement.lon },
      } }
    }
    return objectSceneNow.scene
  }

  const raycaster = new THREE.Raycaster()
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const inMetres = (at: number) => (lat: number, lon: number) => { const n = latLonToNormalized(lat, lon), k = metresToNormalized(at); return { x: n.nx / k, y: n.ny / k } }

  const api: GeoSystemAPI = {
    measureTargets() {
      const out: THREE.Object3D[] = []
      if (buildingsMesh && buildingsMesh.visible) out.push(buildingsMesh)
      if (terrain && terrain.group.visible) out.push(terrain.group)
      // The rest of the city is measurable too — a pavement's width, a bridge
      // deck's clearance, a landmark's height, a railing on the Bund — but not
      // what moves (a measurement must not follow a pigeon) nor line traces.
      // Top-level layers only: intersectObjects recurses into them.
      geoRoot?.traverse((o) => {
        if (o === buildingsMesh || !o.name.startsWith('osm-')) return
        if (o.parent && o.parent.name.startsWith('osm-')) return
        if (!o.visible || UNMEASURABLE_LAYER.test(o.name)) return
        out.push(o)
      })
      return out
    },

    buildingPointAt(clientX, clientY) {
      const rect = ctx.renderer.domElement.getBoundingClientRect()
      if (!geoRoot || rect.width === 0 || rect.height === 0) return null
      raycaster.setFromCamera(new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2,
      ), ctx.getActiveCamera() as THREE.PerspectiveCamera)
      const { origin, direction } = raycaster.ray
      // The same metres in every space: a direction carried along unscaled.
      const within = (o: THREE.Object3D): Ray6 => {
        o.updateWorldMatrix(true, false)
        const inverse = o.matrixWorld.clone().invert()
        const a = origin.clone().applyMatrix4(inverse)
        const b = origin.clone().add(direction).applyMatrix4(inverse).sub(a)
        return { x: a.x, y: a.y, z: a.z, dx: b.x, dy: b.y, dz: b.z }
      }
      const near = buildingsMesh?.visible ? castFeatures(buildingsMesh, within) : Infinity
      const far = cityLod?.group.visible ? cityLod.cast(within(cityLod.group)) : Infinity
      const t = Math.min(near, far)
      return Number.isFinite(t) ? direction.clone().multiplyScalar(t).add(origin) : null
    },

    describeMapHit(object, faceIndex) {
      if (buildingsMesh && (object === buildingsMesh || object.parent === buildingsMesh)) {
        const f = featureById(featureOfFace(object, faceIndex))
        if (!f) return { kind: 'building', id: null }
        return {
          kind: 'building', id: f.id, name: f.name, label: f.label,
          heightM: Number.isFinite(f.height?.heightM) ? f.height.heightM : undefined,
          heightBasis: f.height?.basis,
        }
      }
      for (let o: THREE.Object3D | null = object; o; o = o.parent) {
        if (terrain && o === terrain.group) return { kind: 'terrain' }
      }
      return null
    },

    sceneOfLatLon(lat, lon) {
      if (!geoRoot || !placement) return null
      geoRoot.updateMatrixWorld()
      const { nx, ny } = latLonToNormalized(lat, lon)
      const w = geoRoot.localToWorld(new THREE.Vector3(nx, ny, 0))
      const g = api.groundAtWorld(w.x, w.z)
      if (g !== null) w.y = g
      return Number.isFinite(w.x) && Number.isFinite(w.z) ? w : null
    },

    groundHitAt(clientX, clientY) {
      if (terrain && terrain.group.visible) return null
      return intersectGround(clientX, clientY)
    },

    featureTriangles(id) {
      return featureTrianglesOf(buildingsMesh, id)
    },

    geoOfScenePoint(p, onTerrain) {
      if (!geoRoot || !placement) return null
      geoRoot.updateMatrixWorld()
      const local = geoRoot.worldToLocal(p.clone())
      const { lat, lon } = normalizedToLatLon(local.x, local.y)
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
      // Scene metres above the map plane, read as metres above the anchor's
      // elevation. On exaggerated relief only a point ON the relief can be
      // undone (vertical-frame.absoluteGroundM); a roof's height cannot.
      const anchorElev = terrain?.anchorElevation ?? null
      let elevationM: number | null = null
      if (anchorElev !== null) {
        if (terrainExaggeration === 1) elevationM = anchorElev + (p.y - geoRoot.position.y)
        else if (onTerrain) elevationM = absoluteGroundM(p.y, geoRoot.position.y, anchorElev, terrainExaggeration)
      }
      return { lat, lon, elevationM }
    },

    async enable(p, prov) {
      if (disposed || engine) return
      // The initial scene is owed from now: settled() waits for it (T-359d).
      holdScene()
      placement = p
      provider = prov
      // Off the critical path: time-sliced, re-filters the scene when ready.
      footprintPass = computeModelFootprints().catch((err: unknown) => log.warn('projected footprint failed:', err instanceof Error ? err.message : err))

      // 1 — snapshot everything we are about to touch (INV-3)
      snapshot = takeSnapshot()

      // 2 — scoped environment overrides
      ctx.setSceneTuneLock(true)
      ctx.setGridVisible(false)
      applyCameraPlanes(Math.min(ctx.perspCamera.near, 0.5), MAP_FAR_M)
      hazeRange = null
      retuneAtmosphere()
      ctx.controls.maxDistance = MAP_MAX_DISTANCE_M
      ctx.controls.maxPolarAngle = MAP_MAX_POLAR_RAD

      // 3 — geoRoot + engine
      geoRoot = new THREE.Group()
      geoRoot.name = 'geo-root'
      geoRoot.userData.redrawEveryMs = redrawEveryMs
      ctx.scene.add(geoRoot)

      if (ctx.keyLight && installCascadeShader()) sunCascade = new SunCascade(ctx.scene, ctx.keyLight, ctx.renderer.domElement, isMemoryConstrained())
      both.start()
      engine = createBasemapEngine()
      engine.onDegraded = degradedCallback
      engine.setCacheShare(both.share.tiles)
      fitFarShadow()
      engine.setLabelKeepOut(modelBoxes)
      engine.setCapturing(() => ctx.isCapturing?.() ?? false)
      engine.setLabelGround((x, z) => (terrain ? api.groundAtWorld(x, z) : null))
      cityLod = createCityLod()
      geoRoot.add(cityLod.group)
      {
        // The far city reads OpenMapTiles whatever the basemap on screen is:
        // same free source the Overpass fallback already uses.
        const city = cityLod
        void loadTileJson(OPENFREEMAP_TILEJSON)
          .then((tj) => { if (cityLod === city) city.setSource(tj.tiles[0]) })
          .catch(() => { /* no far city; the district is unaffected */ })
      }
      geoRoot.add(engine.group)
      engine.setProvider(provider)
      engine.setCamera(ctx.getActiveCamera())
      engine.setResolution(ctx.getActiveCamera(), ctx.renderer, restPixelRatio)

      staging = createModelStaging(ctx.scene)
      applyPlacement(p)
      applySky()
      applyLook()

      // 4 — projection swaps must re-register the camera or LOD freezes (T9)
      unsubscribeProjection = ctx.onProjectionChanged((camera) => {
        engine?.setCamera(camera)
        engine?.setResolution(camera, ctx.renderer, restPixelRatio)
      })

      // 5 — geo-owned RAF driving tile LOD/streaming (see T0 decision block)
      // and the animated surfaces. Water is the only thing that moves; its
      // clock is wall time, so a swell keeps the same speed whatever the frame
      // rate, and it stops dead the moment map mode is off with the RAF.
      const tick = (): void => {
        const activeId = ctx.getActiveModelId?.()
        staging?.setShown(!activeId || ctx.isModelShown?.(activeId) !== false)
        if (!engine) return
        // Nothing of the city shows from inside a closed room: the model alone. Its shadows
        // still need the city, so a frame that draws a shadow map has it. Trains belong to the
        // map too, and run through the model of a station: with one about, the map stays.
        const unseen = both.frame(performance.now()) && !(trains && trains.status().drawn > 0)
        if (geoRoot) geoRoot.visible = true
        if (!unseen && !cityOut) engine.update()
        takeOffWhenThereIsAMap()
        // Sharpening and the far city are extras: if either throws, the map
        // itself must keep ticking — an exception here would stop the loop.
        try { updateViewDetail() } catch (err) {
          if (!viewDetailFailed) { viewDetailFailed = true; log.warn('view detail update failed:', err) }
        }
        retuneDepthRange()
        retuneAtmosphere()
        if (!cityOut) {
          updateShore()
          if (geoRoot) placeOpenness(geoRoot)
        }
        orderModels()
        if (!cityOut) {
          cityLevels.update(ctx.getActiveCamera(), ctx.renderer.domElement.height)
          if (!both.shadowsWait(performance.now())) updateSunCascade(performance.now())
        }
        if (unseen && geoRoot && !ctx.keyLight?.shadow.needsUpdate && !sunCascade?.far.shadow.needsUpdate && !ctx.isCapturing?.()) geoRoot.visible = false
        if (flatCuts.size > 0 && ++flatCutFrames % 12 === 0) sweepFlatCuts()
        if ((subsurfaceMode !== 'surface' || markersEnabled) && ++subsurfaceFrames >= SUBSURFACE_SWEEP_FRAMES) {
          subsurfaceFrames = 0
          sweepSubsurface()
        }
        if (++interiorFrames >= SUBSURFACE_SWEEP_FRAMES) {
          interiorFrames = 0
          const glow = currentLight()?.windowGlow ?? 0
          if (ctx.wantsInteriorLight?.()) {
            const shown = (ctx.getModelFragments?.() ?? []).filter((f) => f.object.visible)
            // Not before it is known what of a model is only its piles: a light once laid stays on its materials.
            interiorLight.sweep(shown.filter((f) => !readingModels || foundationM.has(f.id ?? '')).map((f) => ({ object: f.object, box: bodyBox(f), source: f.model as RoomSource, bore: modelGrounds.find((g) => g.kind === 'tunnel' && g.ids.includes(f.id ?? ''))?.id })), (x, z) => api.groundHeightAt(x, z), glow, subsurfaceMode === 'cut' || subsurfaceMode === 'xray')
            openLamps.sweep(shown.map((f) => ({ object: f.object, source: f.model as RoomSource })), glow, modelPeakAt, modelGrounds)
          } else { interiorLight.clear(); openLamps.clear() }
          updateSectionGround(glow)
        }
        if (trains) runTrains()
        const now = performance.now()
        if (underView?.active()) {
          cityOut = !underView.update(now)
          if (geoRoot && cityOut) geoRoot.visible = false
          if (cityOut) staging?.setShown(false)
          if (nightSky) nightSky.object.visible = !cityOut
        } else cityOut = false
        if (cityOut !== namesOut) {
          namesOut = cityOut
          // The names of the city hang from the scene, not from the map.
          for (const o of ctx.scene.children) if (o.name === 'screen-labels' || o.name === 'label-spots') o.visible = !cityOut
        }
        if (animatedLayers.length > 0) {
          const seconds = now / 1000
          for (const obj of animatedLayers) setSurfaceTime(obj, seconds)
        }
        // A hidden or occluded page is not a slow scene. Chrome does not always
        // freeze the RAF there — it throttles it to a frame or two a second,
        // gaps short enough to read as a slow scene, and adaptive quality would
        // then lower the detail of a view nobody is looking at.
        if (typeof document !== 'undefined' && document.hidden) {
          frameWatch.pause(now + REBUILD_GRACE_MS)
        } else {
          const verdict = frameWatch.sample(now)
          if (verdict) {
            // Basemap sharpness goes first — cheapest thing on screen to lose —
            // and comes back once the view is fast again (tile-quality).
            // DEV bench (`__basemapQuality.hold`) pins the mode to measure it.
            const q = basemapQualityHeld ? null : basemapQuality.step(engine.getQuality(), verdict)
            if (q) engine.setQuality(q)
            perfCb?.(verdict)
          }
        }
        rafId = requestAnimationFrame(tick)
      }
      frameWatch.reset()
      frameWatch.pause(performance.now() + REBUILD_GRACE_MS)
      rafId = requestAnimationFrame(tick)
      attachContextListeners()

      // 6 — camera flight: 45° aerial framing of the model + map context
      takeoff = {
        at: performance.now(),
        position: ctx.controls.getPosition(new THREE.Vector3()), target: ctx.controls.getTarget(new THREE.Vector3()),
      }
      log.info('map mode enabled')
    },

    disable() {
      if (!engine) return
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null }
      unsubscribeProjection?.()
      unsubscribeProjection = null
      detachContextListeners()

      // Buildings first: tearing the terrain down asks for the neighbourhood to
      // be re-seated on the flat map, and there is no point building a scene
      // that is about to be thrown away.
      teardownBuildings()
      teardownTerrain({ reseat: false })
      clearSubsurface()
      interiorLight.clear()
      openLamps.clear()
      sectionGround.clear()
      clearMarkers()
      subsurfaceMode = 'surface'
      trains?.group.removeFromParent()
      underView?.dispose()
      underView = null; underOf = []; cityOut = false
      // Let go of the toggle in flight. Its fetch is already doomed — the token
      // moved — and leaving it in the queue would make the NEXT enable wait out
      // a full Overpass round trip for an answer nobody wants. The orphan comes
      // back 'off', which callers drop.
      buildingsRun = null
      teardownSky()
      both.stop()
      contextDetail = detailAllowed()
      area = squareArea()
      if (hoverAttached) {
        ctx.renderer.domElement.removeEventListener('pointermove', hoverAttached)
        hoverAttached = null
      }
      hoverCallback = null
      hoverKey = null
      buildingsMesh = null
      osmFeatures = null
      buildingsEnabled = false
      extraBlocks.clear()
      extraAnchorKey = null
      drawnBlocks = new Set()
      followState = createFollowState()
      districtBusy = false
      takeoff = null
      stopLookAnim()
      levelCut = null
      clearLevelCut()
      cutFlats(new Map())
      modelGroundRun++
      if (modelGroundTimer) clearTimeout(modelGroundTimer)
      clearModelGround()
      modelParts = []; modelGrounds = []
      staging?.dispose()
      staging = null
      cityLod?.dispose()
      cityLod = null
      trains?.group.removeFromParent()
      trainsOn = null
      railsFirst = null
      engine.dispose()
      if (geoRoot) {
        geoRoot.removeFromParent()
        geoRoot = null
      }
      engine = null
      placement = null
      lastAnchor = null
      provider = null
      lastLayerOpts = null
      verticalOverlayOpts = null
      provenanceOverlayOn = false
      provenanceSources = []
      dropLateCity()
      dropLateCatastro()
      seededTreePoints = []
      provenanceLegendNow = null
      clearProvenanceOverlay()
      mapObjects?.dispose()
      mapObjects = null
      objectSceneNow = null
      depthRange = null

      restoreSnapshot()
      ctx.setSceneTuneLock(false)
      ctx.setPointerSuppressed(false)
      log.info('map mode disabled')
    },

    setPlacement(p) {
      placement = p
      if (engine) applyPlacement(p)
      // The patch is anchored to geographic tiles — once the placement leaves
      // the patch's centre tile, schedule a rebuild (debounced: editor drags
      // and nudges fire this per step). Fixes SDK movers too (plan F6).
      if (terrain) {
        const t = latLonToTile(p.lat, p.lon, terrain.zoom)
        if (t.x !== terrain.centerTx || t.y !== terrain.centerTy) scheduleTerrainRebuild()
      }
    },

    setProvider(p) {
      provider = p
      basemapQuality.reset()
      engine?.setQuality('balanced')
      engine?.setTint(mapTintOn(p))
      engine?.setProvider(p)
      repaintWater()
      // BUG-1 fix: the terrain drape follows the basemap provider. Heights are
      // untouched — redrape() only swaps the imagery texture.
      if (terrain) {
        const t = terrain
        t.redrape(p).then(() => {
          if (terrain !== t) return
          draped = provider
          t.setTint(mapTintOn(draped))
          repaintWater()
        }).catch((err: unknown) => {
          log.warn('terrain redrape failed:', err instanceof Error ? err.message : err)
        })
      }
    },

    async setTerrain(enabled) {
      if (!enabled) {
        await teardownTerrain()
        return
      }
      if (!engine || !geoRoot || !placement || terrain) return
      const token = ++terrainToken
      const bounds = ctx.getActiveModelBounds()
      const building = buildTerrainPatch(placement, provider, {
        modelSpanM: bounds ? Math.hypot(bounds.size.x, bounds.size.z) : null,
        maxAnisotropy: ctx.renderer.capabilities?.getMaxAnisotropy?.() ?? 1,
        // The district is built on this ground; its relief is not the rim's.
        keepHalfM: planArea().reachM + 50,
        // The worker merges a partial DEM with Terrarium, but only if it
        // covers the model itself: tell it how big the model is.
        elevation: elevationRef ? {
          ...elevationRef,
          params: { ...elevationRef.params, footprintRadiusM: bounds ? Math.hypot(bounds.size.x, bounds.size.z) / 2 : 50 },
        } : {
          // Automatic: the ranked multi-source mosaic (T-356, elevation/mosaic).
          id: MOSAIC_REF_ID,
          params: { footprintRadiusM: bounds ? Math.hypot(bounds.size.x, bounds.size.z) / 2 : 50 },
        },
        orthoLevelCap: fidelityOrthoCap(fidelityPlan({ terrainOn: true })),
      })
      const pending = building.then(() => {}, () => {}).finally(() => { if (reliefPending === pending) reliefPending = null })
      reliefPending = pending
      const patch = await building
      if (token !== terrainToken || !engine || !geoRoot) {
        // disabled / re-toggled while the worker ran — drop the stale patch
        patch.dispose()
        return
      }
      terrain = patch
      patch.setPavement(contextDetail === 'showcase')
      draped = provider
      patch.setTint(mapTintOn(draped))
      geoRoot.add(patch.group)
      applyMapLevel()
      // The ground under the anchor is now measured: stand the model on it.
      if (placement) applyPlacement(placement)
      // Re-apply sticky visuals (style/exaggeration survive rebuilds).
      if (terrainStyle !== 'imagery') patch.setStyle(terrainStyle)
      repaintWater()
      if (terrainExaggeration !== 1) patch.setExaggeration(terrainExaggeration)
      // Detailed relief once its maps are baked — see setContextDetail.
      if (contextDetail !== 'simple') {
        void prebakeSurfaceTextures().then(() => {
          if (terrain === patch && contextDetail !== 'simple') patch.setQuality(surfaceQuality())
        })
      }
      patch.setLook(terrainLook)
      // Clip the flat basemap under the patch so valleys BELOW the ground
      // plane are visible (they'd otherwise be hidden by the opaque tiles).
      engine.setHole(computeHolePlanes())
      // The ground under the model just changed: the pit walls follow it.
      applySubsurface()
      void whitenEarly()
      // The ground buildings stand on just changed — re-extrude from cache.
      await reseatBuildings()
    },

    setTerrainStyle(style) {
      terrainStyle = style
      terrain?.setStyle(style)
      repaintWater()
    },

    setSubsurfaceMode(mode, at) {
      const cut = (mode === 'cut' || mode === 'under') && at ? levelPlane(at.y, at.nextY ?? null) : null
      if (mode === subsurfaceMode && (at === undefined || cut?.constant === levelCut?.constant)) return
      if (at !== undefined || mode !== subsurfaceMode) levelCut = cut
      subsurfaceMode = mode
      if (engine) applySubsurface()
    },

    getSubsurfaceMode() {
      return subsurfaceMode
    },

    underground: () => underView,

    hasUnderground: () => !!osmFeatures?.some((f) => f.kind === 'rail' && (f.vertical?.structure === 'tunnel' || (f.style.railKind === 'platform' && (f.vertical?.layer ?? 0) < 0))),

    setUnderViewCallback(cb) {
      underCb = cb
      if (cb && underView) cb(underView)
    },

    setSubsurfaceMarkers(on) {
      if (on === markersEnabled) return
      markersEnabled = on
      tracesAsked = on
      if (engine) buildMarkers()
    },

    setUndergroundCallback(cb) {
      undergroundCb = cb
    },

    setMappedTunnels(shown) {
      mappedTunnels = shown
      if (undergroundLayer) undergroundLayer.visible = shown
      for (const o of markerObjs) o.visible = shown
    },

    assessSubsurface() {
      const b = bodyBounds()
      if (!b || !geoRoot) return null
      return assessBurial(b, (x, z) => api.groundHeightAt(x, z))
    },

    setTerrainExaggeration(k) {
      if (!Number.isFinite(k) || k <= 0) return
      if (k === terrainExaggeration) return
      terrainExaggeration = k
      terrain?.setExaggeration(k)
      applyMapLevel()
      // The ground moved, so everything laid on it has to be re-derived. The
      // terrain can stretch itself with a matrix because it is one mesh; a tree
      // cannot, because scaling z would stretch the tree too. Rebuilding the
      // layers is what keeps the two on the same surface — once the drag
      // settles, not per step of the slider.
      if (terrain && osmFeatures) void requestRebuild(SLIDER_REBUILD_MS)
    },

    setMapLook(id) {
      mapLook = resolveLook(id)
      applyLook()
    },

    animateLook(fromId, toId, durationMs, suns) {
      stopLookAnim()
      const from = resolveLook(fromId), to = resolveLook(toId)
      // The site's real sun at each end when given (site-sun.ts), else the
      // presets' own — the colours always come from the presets.
      const withSun = (l: LightPreset, s: { azimuth: number; altitude: number } | null | undefined): LightPreset =>
        s ? { ...l, sunAzimuth: s.azimuth, sunAltitude: s.altitude } : l
      const a = withSun(LIGHT_PRESETS[from.light], suns?.from), b = withSun(LIGHT_PRESETS[to.light], suns?.to)
      // The finish and the basemap switch at the start; only the LIGHT moves.
      mapLook = to
      const start = performance.now()
      let lastSky = -Infinity
      return new Promise<void>((resolve) => {
        const step = (now: number): void => {
          const t = Math.min(1, (now - start) / Math.max(1, durationMs))
          lightOverride = lerpLightPreset(a, b, easeInOut(t))
          applyLook()
          aimKeyLight()
          // PMREM is a few ms: a handful of refreshes per second is plenty
          // for a sky that changes slowly, and keeps the clip smooth.
          if (now - lastSky > 200 || t >= 1) { applySky(); lastSky = now }
          if (t < 1) { if (lookAnim) lookAnim.raf = requestAnimationFrame(step) } else finish()
        }
        const finish = (): void => {
          lightOverride = null
          lookAnim = null
          applyLook()
          resolve()
        }
        lookAnim = { raf: requestAnimationFrame(step), resolve: finish }
      })
    },

    setLookTuning(t) {
      lookTuning = clampLookTuning(t)
      applyLook()
    },

    setTerrainLook(look) {
      const previous = terrainLook
      terrainLook = clampTerrainLook(look)
      terrain?.setLook(terrainLook)
      // The relief light IS the light on everything standing on it, and under
      // PBR that light arrives through the sky. Rebuilding it is what makes the
      // sun sliders move the whole scene rather than just the hillshade.
      scheduleSky()
      // `detail` is not a look. The sun sliders repaint the terrain; the
      // micro-relief slider MOVES IT — `setLook` calls `applyHeights`, which
      // rewrites the `effective` array that `sampleGroundM` reads, by up to
      // ~2.4 m × exaggeration on a slope. Every road, building, tree, deck and
      // water level was baked against the old surface and stays there, which is
      // the same detachment `setTerrainExaggeration` rebuilds to avoid. Only
      // `detail` needs this: azimuth and altitude do not touch geometry.
      if (terrain && osmFeatures && terrainLook.detail !== previous.detail) {
        void requestRebuild(SLIDER_REBUILD_MS)
      }
    },

    setBuildings(enabled) {
      // Already doing exactly this — hand back the same run rather than racing
      // it. The caller still awaits a real outcome; it is just not a second one.
      if (buildingsRun && buildingsRun.enabled === enabled) return buildingsRun.promise
      const previous = buildingsRun
      const promise = (previous ? previous.promise.then(() => undefined, () => undefined)
        : Promise.resolve()).then(() => applyBuildings(enabled))
      const run = { enabled, promise }
      buildingsRun = run
      if (enabled) {
        holdScene()
        void promise.catch(() => undefined).then(() => { if (buildingsRun === run || buildingsRun === null) releaseScene() })
      }
      void promise.catch(() => undefined).then(() => { if (buildingsRun === run) buildingsRun = null })
      return promise
    },

    measureFit() {
      const g = groundOf(ctx.getActiveModelId?.()) ?? (modelGrounds.length === 1 ? modelGrounds[0].ground : undefined)
      const zeroY = ctx.getModelOriginY?.()
      if (!g || !placement || !lastAnchor || zeroY === undefined || zeroY === null) return null
      const c = g.mouths[0] ?? { x: (g.box[0].x + g.box[2].x) / 2, y: (g.box[0].y + g.box[2].y) / 2 }
      return {
        zeroY, pavementY: drawnGroundY(c.x, c.y) + PAVING_M - 0.03, topM: g.topM, bottomM: g.bottomM, reachesStreet: g.mouths.length > 0,
        liftM: lastAnchor.placement.heightOffsetM, stated: placement.source === 'ifc' && placement.heightOffsetM !== 0,
      }
    },
    onHiddenByModels(cb) { hiddenByModelCb = cb },
    onFlatHosts(cb) { flatHostsCb = cb },
    onModelGrounds(cb) { modelGroundsCb = cb; if (modelGrounds.length) tellGrounds() },

    setContextSuppression(next) {
      const only = next.hostView !== undefined && next.hostView !== hostView && facilityKindsAs(next.kinds) && next.enabled === undefined && next.overrides === undefined
        && next.kind === undefined && (next.keep === undefined || next.keep.join() === [...keptFeatureIds].join())
      if (next.enabled !== undefined) suppressContext = next.enabled
      if (next.kind !== undefined) facilityKind = next.kind
      if (next.kinds !== undefined) facilityKinds = next.kinds
      if (next.overrides !== undefined) suppressionOverrides = next.overrides
      if (next.openBlocks !== undefined) openBlocksToo = next.openBlocks
      if (next.keep !== undefined) keptFeatureIds = new Set(next.keep)
      if (next.hostView !== undefined) hostView = next.hostView
      if (next.enabled !== undefined) drawModelGround()
      // Suppression decides what is BUILT, so it cannot be a visibility flip.
      if (!osmFeatures) return
      if (only && lastPrelude && !fullBuildPending) void requestPartial(['building'])
      else void requestRebuild()
    },

    getProvenanceSources() {
      // The viewer's own source joins the table only while it has trees on the map.
      return seededTreePoints.length > 0 ? sceneProvenance().sources : provenanceSources
    },
    async getOrthoProvenance() {
      if (!placement || !provider?.vector) { orthoCredit = null; return null }
      if (!getMapStyle(provider.vector.styleId).rasters.some((r) => r.source === 'pnoa')) { orthoCredit = null; return null }
      const { lat, lon } = placement
      const info = await orthoInfoForSite(lat, lon)
      const src = info ? orthoProvenanceSource(info, new Date().toISOString()) : null
      // Kept for the synchronous getAttributions(), keyed to the site it answers.
      orthoCredit = src?.attribution ? { lat, lon, text: src.attribution } : null
      return src
    },
    getOrthoRetryMs() {
      return placement ? orthoRetryInMs(placement.lat, placement.lon) : null
    },
    getProvenanceLegend() {
      return provenanceOverlayOn ? provenanceLegendNow : null
    },
    setProvenanceOverlay(on) {
      provenanceOverlayOn = on && fidelityAllows(fidelityPlan(), 'provenance')
      return applyProvenanceOverlay()
    },
    setFeatureLayers(visible) {
      const before = wantedLayers()
      layerVisibility = { ...visible }
      // A layer switch is the one change that does not need the district
      // rebuilt: switching off removes that layer's objects, switching on
      // builds that layer alone against the prelude already solved.
      void updateLayerSet(before, wantedLayers())
    },

    setFidelityProfile(id) {
      const before = fidelityPlan().profile
      fidelity = id
      // The host rebuilds the surroundings under the new profile: owed now.
      if (buildingsEnabled && fidelityPlan().profile !== before) holdScene()
      // Offline: no map tile (basemap, DEM, ortho) leaves the page either.
      setNetOffline(fidelityPlan().profile === 'offline')
      if (!fidelityAllows(fidelityPlan(), 'provenance') && provenanceOverlayOn) {
        provenanceOverlayOn = false
        applyProvenanceOverlay()
      }
    },

    getFidelityPlan() {
      return fidelityPlan()
    },

    async setMovingTrains(on) {
      trainsWanted = on
      if (!on) { dropTrains(); return null }
      const { createTrainLayer } = await import('../trains/train-layer')
      if (!trainsWanted || disposed) return null
      return (trains ??= createTrainLayer({ weak: isLowMemoryDevice() }))
    },

    setInterior(s) { interiorLight.set(s); interiorFrames = SUBSURFACE_SWEEP_FRAMES },
    interiorRooms: () => interiorLight.rooms(),
    onInteriorLamps(cb) { interiorLight.onLamps(cb) },

    setSceneRails(rails) {
      sceneRails = rails
      trainsOn = null
    },

    setVehicles(enabled) {
      if (enabled === vehiclesEnabled) return
      const before = wantedLayers()
      vehiclesEnabled = enabled
      void updateLayerSet(before, wantedLayers())
    },

    setContextTone(tone) {
      if (tone === contextTone) return
      contextTone = tone
      // Pure appearance: rebuilt from the features already in memory, never
      // refetched.
      if (osmFeatures) void requestRebuild()
    },

    setContextDetail(level) {
      if (level === wantedDetail) return
      wantedDetail = level
      level = detailAllowed()
      if (level === contextDetail) return
      contextDetail = level

      // Showcase is the only level that downloads anything. Fetch once, then
      // rebuild — the scene is usable throughout, it just gets better when the
      // assets land instead of blocking on them.
      if (level === 'showcase') ensurePropAssets()
      // One control, whole scene: facades, ground layers AND the relief itself.
      // The detailed relief and every detailed layer share six baked detail
      // maps, and the relief asks for four of them at once — a few hundred
      // milliseconds in one piece on a first switch. They are baked in slices
      // first; the relief changes over when they are ready.
      dressRelief()
      if (osmFeatures) void requestRebuild()
    },

    pickGround(clientX, clientY) {
      const hit = intersectGround(clientX, clientY)
      if (!hit || !geoRoot) return null
      // World → geoRoot local = normalized planar coords (handles yaw/scale/tilt).
      geoRoot.updateMatrixWorld(true)
      const local = geoRoot.worldToLocal(hit.clone())
      return normalizedToLatLon(local.x, local.y)
    },

    pickGroundScene(clientX, clientY) {
      const hit = intersectGround(clientX, clientY)
      return hit ? { x: hit.x, z: hit.z } : null
    },

    getAnchor() {
      return geoRoot && placement ? lastAnchor : null
    },

    groundAtWorld(x, z) {
      const frame = bareGroundFrame()
      if (!geoRoot || !frame) return null
      const local = geoRoot.worldToLocal(new THREE.Vector3(x, 0, z))
      const world = geoRoot.localToWorld(new THREE.Vector3(local.x, local.y, frame.groundZ(local.x, local.y)))
      return Number.isFinite(world.y) ? world.y : null
    },

    getTunnelAxes() {
      const files = ctx.getModelFragments?.() ?? [], at = new THREE.Vector3()
      return tunnelAxes(modelGrounds.map(({ id, ids, ground }) => ({
        id, modelIds: ids, boreLines: ground.boreLines,
        alignments: files.filter((f) => ids.includes(f.id ?? '')).flatMap((f) => (saidLines(f.model) ?? []).map((a) => ({
          startPkM: a.startPkM, points: a.points.map((p) => { at.set(p.x, p.y, p.z).applyMatrix4(f.object.matrixWorld); return { x: at.x, y: at.y, z: at.z } }),
        }))),
      })))
    },

    tunnelRoadUnder({ x, y, z }) {
      for (const { ground: g } of modelGrounds) {
        const road = g.boreRoadAt?.(x, z) ?? null
        if (road !== null && y > road - 1.5 && y < road + 8) return road
      }
      return null
    },

    walkHeightAt(x, z) {
      if (lastLayerOpts && geoRoot) {
        const local = geoRoot.worldToLocal(new THREE.Vector3(x, 0, z)), deck = streetBridgeZ(lastLayerOpts.vertical, local.x, local.y)
        if (deck !== null) return geoRoot.localToWorld(new THREE.Vector3(local.x, local.y, deck)).y
      }
      if (openingsShown && lastLayerOpts && geoRoot) {
        const local = geoRoot.worldToLocal(new THREE.Vector3(x, 0, z))
        const open = openingAt(lastLayerOpts, local.x, local.y)
        if (open) {
          const frame = groundFrameFor(lastLayerOpts)
          const y = geoRoot.localToWorld(new THREE.Vector3(local.x, local.y,
            frame.zAtElevationM(open.roadGroundM) + (open.roadM - open.roadGroundM) * frame.mToN)).y
          if (Number.isFinite(y)) return y
        }
      }
      return api.groundAtWorld(x, z)
    },

    setGroundOpenings(shown) {
      if (shown === openingsShown) return
      openingsShown = shown
      geoRoot?.traverse((o) => { if (o.name === GROUND_LID) o.visible = shown })
    },

    getNorthDirection() {
      // mapYawRad, not rotationDeg: this arrow has to agree with the basemap it
      // is drawn over, and the two differ by a sign.
      const yaw = placement ? mapYawRad(placement.rotationDeg) : 0
      const n = northDirection(yaw)
      return { x: n.x, y: 0, z: n.z }
    },

    getAttributions() {
      const list = [...(engine?.getAttributions() ?? [])]
      // The ortho draping the relief (ICGC / PNOA with flight date), as the
      // on-screen credits list it. Last answer of getOrthoProvenance(), only
      // while the style still drapes an ortho and the site has not moved.
      if (orthoCredit && placement && provider?.vector
        && orthoCredit.lat === placement.lat && orthoCredit.lon === placement.lon
        && getMapStyle(provider.vector.styleId).rasters.some((r) => r.source === 'pnoa')
        && !list.some((l) => l.includes(orthoCredit!.text))) list.push(orthoCredit.text)
      // Every dataset the drawn buildings came from (Catastro, Overture…), as
      // the on-screen credits list them (useGeoController → withSourceCredits).
      if (buildingsEnabled && osmFeatures) {
        for (const src of api.getProvenanceSources()) {
          const credit = src.attribution?.trim()
          if (credit && !list.some((l) => l.includes(credit))) list.push(credit)
        }
      }
      // Copernicus asks to be credited wherever its data is shown; Open-Meteo is CC BY 4.0.
      return marine ? [...list, 'Ocean currents: E.U. Copernicus Marine Service Information · Open-Meteo (CC BY 4.0)'] : list
    },

    getShareStats: () => ({ ...both.stats(), area: { strip: !!area.outline, boxes: area.boxes.length, km2: area.areaM2 / 1e6, reachM: area.reachM }, plan: modelPlan().map((r) => r.length) }),

    getGpuBytesEstimate() {
      return engine?.getGpuBytesEstimate() ?? 0
    },

    refreshSatellites() {
      // Re-runs the WHOLE placement, not just the satellites, and that is the
      // point: a model arriving can change which one the map is anchored to, so
      // the anchor scene point has to be re-derived before anything is offset
      // from it. Idempotent — the same placement resolves to the same transform.
      if (!geoRoot || !placement) return
      applyPlacement(placement)
      void computeModelFootprints().catch(() => undefined)
      // A model arriving, leaving or moving changes WHICH mapped context it
      // replaces. The scene was filtered against the models present when it
      // was built: open the Oriental Pearl after the Shanghai Tower and the
      // mapped Pearl stood through the new model, because nothing asked the
      // suppressor again. Rebuild when the set of footprints has changed.
      const key = footprintKey()
      if (key !== builtFootprintKey && osmFeatures && suppressContext) {
        builtFootprintKey = key
        void requestRebuild()
      }
    },

    setEditorPointerLock(locked) {
      ctx.setPointerSuppressed(locked)
    },

    pickContextFeature(clientX, clientY) {
      return pickFeatureAt(clientX, clientY, true)
    },

    objects() {
      mapObjects ??= createMapObjects({
        scene: ctx.scene, canvas: ctx.renderer.domElement,
        camera: () => ctx.getActiveCamera() as THREE.PerspectiveCamera | THREE.OrthographicCamera,
        root: () => geoRoot,
        read: objectScene,
        buildingRoots: () => [buildingsMesh, geoRoot?.getObjectByName('osm-raised-station') ?? null].filter((o): o is THREE.Object3D => !!o?.visible),
        shown: (f) => 'skiLift' in f.style || 'piste' in f.style || layerStats.get(f.kind)?.status === 'ok',
        under: () => subsurfaceMode !== 'surface',
        models: () => ctx.getModelVolumes?.() ?? [],
      })
      return mapObjects
    },

    setHiddenFeatures(ids) {
      const next = new Set(ids)
      if (next.size === hiddenFeatureIds.size
        && [...next].every((id) => hiddenFeatureIds.has(id))) return
      hiddenFeatureIds = next
      // Like suppression, this decides what is BUILT rather than what is
      // visible: the layers are merged meshes, so there is no per-feature
      // object left to flip once the geometry exists.
      if (osmFeatures) void requestRebuild()
    },

    setBuildingReach(metres) {
      if (metres === buildingReachM) return
      buildingReachM = metres
      if (osmFeatures) void requestRebuild()
    },

    releaseSceneHold() {
      releaseScene()
    },

    async settled() {
      await sceneHold.wait()
      if (buildDebounce !== null) {
        clearTimeout(buildDebounce)
        buildDebounce = null
        kickBuild()
      }
      // Piggyback on the build already owed; never start one of our own —
      // waiting must not be a way to cause work.
      while (buildWaiters.length > 0) {
        await new Promise<void>((resolve) => { buildWaiters.push(() => resolve()) })
      }
      // The final scene includes the late passes (Catastro, BCN trees): wait
      // for one still pending, capped, then for the partial build it causes.
      if (lateCatastro) {
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, SETTLED_LATE_CAP_MS)
          lateWaiters.push(() => { clearTimeout(t); resolve() })
        })
        while (buildWaiters.length > 0) {
          await new Promise<void>((resolve) => { buildWaiters.push(() => resolve()) })
        }
      }
    },

    async rebuildScene() {
      if (!osmFeatures || !geoRoot) return
      await requestRebuild()
    },

    setAutoDetail(on) {
      if (on === autoDetail) return
      autoDetail = on
      // "Detail by distance" off = only the anchor's district.
      if (extraBlocks.size > 0) refreshDistrict()
    },

    getDistrictStats() {
      return {
        blocks: [...extraBlocks.keys()],
        fetches: blockFetches,
        inFlight: followState.inFlight,
        busy: districtBusy,
        features: osmFeatures?.length ?? 0,
        doubled: osmFeatures ? doubledBuildings(osmFeatures) : 0,
      }
    },

    getLevelStats() { return cityLevels.stats() },

    getCityStats() { return cityLod && autoDetail ? cityLod.stats() : null },

    getSkiStats() { return skiLayer.stats() },

    setWinterGround(on) {
      const before = skiLayer.winter
      skiLayer.setWinter(on)
      // The ground cover under the snow is not built in winter, and is in summer.
      if (skiLayer.winter !== before && osmFeatures) void requestRebuild()
    },

    setPisteOverlay(share) { skiLayer.setOverlay(share) },

    getSkiThings() { return skiLayer.things() },
    setSkiStates(states) {
      skiStated = states !== null
      skiLayer.setStates(states)
    },
    setMeasuredSnow(knots) { snowMeasured = !!knots && knots.length > 0; showSnowDepth(knots); void whitenEarly() },
    setLiftWheels(wheels) {
      if (!geoRoot || !osmFeatures) return
      geoRoot.updateWorldMatrix(true, false)
      const at = wheels.map((w) => { const p = geoRoot!.worldToLocal(new THREE.Vector3(w.x, w.y, w.z)); return { nx: p.x, ny: p.y, up: p.z } })
      if (skiLayer.setWheels(at)) void requestRebuild()
    },

    setBudgetOverride(lifted) {
      if (lifted === budgetLifted) return
      budgetLifted = lifted
      if (osmFeatures) void requestRebuild()
      else emitReport()
    },

    setSceneReportCallback(cb) {
      sceneReportCb = cb
      if (cb) emitReport()
    },

    setPerformanceCallback(cb) {
      perfCb = cb
    },

    setContextHoverCallback(cb) {
      hoverCallback = cb
      if (cb && !hoverAttached) {
        // Throttled by the browser's own pointer coalescing plus an early-out
        // on the picked id: a raycast against a merged neighbourhood is cheap,
        // re-rendering React on every pixel of mouse travel is not.
        hoverAttached = (e: PointerEvent): void => {
          // A held button is a drag: nobody reads a label then, and the ray is
          // tested against every triangle of the district.
          if (e.buttons !== 0) {
            if (hoverKey !== null) { hoverKey = null; hoverCallback?.(null) }
            return
          }
          const hit = pickBuilding(e.clientX, e.clientY)
          const key = hit ? `${hit.name ?? ''}|${hit.label ?? ''}` : null
          if (key === null && hoverKey === null) return
          hoverKey = key
          hoverCallback?.(hit)
        }
        ctx.renderer.domElement.addEventListener('pointermove', hoverAttached)
      }
      if (!cb && hoverAttached) {
        ctx.renderer.domElement.removeEventListener('pointermove', hoverAttached)
        hoverAttached = null
        hoverKey = null
      }
    },

    setAlignmentCallback(cb) { alignmentCallback = cb },

    setDegradedCallback(cb) {
      degradedCallback = cb
      if (engine) engine.onDegraded = cb
    },

    isActive() {
      return engine !== null
    },

    groundHeightAt(x: number, z: number) {
      // The frame the context layers were built on when there are any; the
      // bare map's otherwise. Reading only the former returned null for every
      // point in the Relief view (no layers built), and the flood simulation,
      // offered "use the map's relief" exactly there, fell back to a plane.
      const frame = lastLayerOpts ? groundFrameFor(lastLayerOpts) : bareGroundFrame()
      if (!geoRoot || !frame) return null
      // Its own matrix only (parents up, no children): this runs once per
      // flood cell, and the whole map tree under geoRoot is thousands of objects.
      geoRoot.updateWorldMatrix(true, false)
      const local = geoRoot.worldToLocal(new THREE.Vector3(x, 0, z))
      const zLocal = frame.groundZ(local.x, local.y)
      if (!Number.isFinite(zLocal)) return null
      return geoRoot.localToWorld(new THREE.Vector3(local.x, local.y, zLocal)).y
    },

    trueGroundHeightAt(x: number, z: number) {
      const g = api.groundHeightAt(x, z)
      if (g === null || !terrain || !geoRoot || terrainExaggeration === 1) return g
      // The relief is drawn as plane + (E − E_anchor)·k (vertical-frame.absoluteGroundM).
      const planeY = geoRoot.position.y
      return planeY + (g - planeY) / (terrainExaggeration > 0 ? terrainExaggeration : 1)
    },

    sceneYOfElevation(elevationM: number) {
      if (!geoRoot || !placement) return null
      // The inverse of vertical-frame.absoluteGroundM at ×1: the relief is the
      // plane plus (E − E_anchor); on the flat map the anchor is at 0 m.
      return geoRoot.position.y + (elevationM - (terrain?.anchorElevation ?? 0))
    },

    reliefYOfElevation(elevationM: number) {
      if (!geoRoot || !placement || !terrain) return null
      return geoRoot.position.y + (elevationM - terrain.anchorElevation) * (terrainExaggeration > 0 ? terrainExaggeration : 1)
    },

    getTerrainInfo() {
      if (!geoRoot || !placement) return null
      return {
        relief: !!terrain,
        exaggeration: terrainExaggeration,
        source: terrain ? demSourceFor(placement.lat, placement.lon).id : null,
      }
    },

    async setElevationSource(ref) {
      if (elevationKey(ref) === elevationKey(elevationRef)) return
      elevationRef = ref
      if (terrain && engine) {
        teardownTerrain()
        // Awaited, so the caller learns when the relief is back, or why not.
        await api.setTerrain(true)
      }
    },

    getTerrainProvenance() {
      return terrain?.provenance ?? null
    },

    refreshModelFootprints() {
      return computeModelFootprints()
    },

    getModelFootprint4326() {
      return modelPlanRings4326()
    },

    getModelFootprintReason() {
      return footprintReason
    },

    getModelFootprintMethod() {
      if (!projectedFootprints?.length) return 'aabb' as const
      return projectedFootprints.every((pf) => pf.footprint?.method === 'hull') ? 'projected-hull' as const : 'projected-outline' as const
    },

    async getOsmContext() {
      if (!geoRoot || !placement) return null
      const key = siteKey(placement.lat, placement.lon)
      // A neighbourhood from the vector tiles (Overpass was busy) has no
      // watercourses or walls: ask Overpass again — at most once a minute,
      // keeping the tiles' version if it is still busy.
      const retry = osmCache?.key === key && osmCache.fallback && Date.now() >= osmRetryAt
      if (osmCache?.key !== key || retry) {
        const reply = await runBuildingsWorker({
          type: 'fetch-buildings',
          id: crypto.randomUUID(),
          lat: placement.lat,
          lon: placement.lon,
          halfSizeM: BUILDINGS_HALF_SIZE_M,
          strip: stripRequest(),
          forceFallback: devForceFallback(),
          modelPlan: takenPolygons().map((poly) => poly.map((p) => ({ x: p.x, y: p.y }))),
          // F5/F6: Catastro, BCN trees and offline mode as the fidelity profile admits.
          ...fidelitySourceFields(fidelityPlan()),
        }, key)
        if (!geoRoot || !placement) return null
        if (reply.type === 'error') {
          if (!retry) throw new Error(reply.message)
        } else if (!retry || reply.fallback !== true) {
          osmCache = {
            key, features: reply.features, counts: reply.counts, hydro: reply.hydro, ski: reply.ski ?? null,
            truncated: reply.truncated, overture: reply.overture, fallback: reply.fallback === true,
            sources: reply.sources ?? [],
          }
          provenanceSources = osmCache.sources
        }
        if (osmCache?.fallback) osmRetryAt = Date.now() + 60_000
      }
      const root = geoRoot
      const cache = osmCache
      if (!cache) return null
      root.updateWorldMatrix(true, false)
      const v = new THREE.Vector3()
      return {
        features: cache.features,
        hydro: cache.hydro,
        truncated: cache.truncated,
        fallback: cache.fallback,
        toScene: (lat: number, lon: number) => {
          // geoRoot's local frame is normalized Web Mercator (x, y) with height on z.
          const n = latLonToNormalized(lat, lon)
          v.set(n.nx, n.ny, 0)
          root.localToWorld(v)
          return { x: v.x, z: v.z }
        },
      }
    },

    getContextRoot() {
      return geoRoot
    },

    getWaterCrossings() {
      if (!osmCache || !placement) return []
      if (crossingsCache?.features !== osmCache.features) {
        crossingsCache = {
          features: osmCache.features,
          list: findWaterCrossings(osmCache.features, osmCache.hydro?.ferries ?? []),
        }
      }
      return crossingsCache.list
    },

    getWaterExposure() {
      if (!osmCache || !placement || !geoRoot) return null
      const root = geoRoot
      root.updateWorldMatrix(true, false)
      const v = new THREE.Vector3()
      const groundM = (p: { lat: number; lon: number }): number | null => {
        const n = latLonToNormalized(p.lat, p.lon)
        v.set(n.nx, n.ny, 0)
        root.localToWorld(v)
        return api.trueGroundHeightAt(v.x, v.z)
      }
      return waterExposureAt({ lat: placement.lat, lon: placement.lon }, osmCache.features, groundM)
    },

    getMarineNow() {
      if (!marine) return null
      const now = marineAt(marine, Date.now())
      return now ? { ...now, cell: marine.cell, source: marine.source } : null
    },

    flyToLatLon(lat, lon, spanM) {
      if (!geoRoot) return
      geoRoot.updateWorldMatrix(true, false)
      const n = latLonToNormalized(lat, lon)
      const v = new THREE.Vector3(n.nx, n.ny, 0)
      geoRoot.localToWorld(v)
      const d = Math.min(Math.max(spanM * 1.2, 150), MAP_MAX_DISTANCE_M * 0.8)
      const h = d * 0.7071
      void ctx.controls.setLookAt(v.x + h * 0.6, v.y + h, v.z + h * 0.6, v.x, v.y, v.z, true)
    },

    dispose() {
      trainsWanted = false
      dropTrains()
      interiorLight.dispose()
      openLamps.dispose()
      setNetOffline(false)
      api.disable()
      both.dispose()
      disposed = true
    },
  }

  // ── Internals ─────────────────────────────────────────────────────────────────

  // ── Context buildings ───────────────────────────────────────────────────────

  /** Half-side of the building query area, metres (≈1.4 km across). */
  const BUILDINGS_HALF_SIZE_M = FULL_HALF_M

  /** The relief at the detail in force, once its maps are baked. */
  function dressRelief(): void {
    const level = contextDetail
    const set = (): void => { terrain?.setQuality(surfaceQuality()); terrain?.setPavement(level === 'showcase') }
    if (surfaceQuality() === 'detailed') void prebakeSurfaceTextures().then(() => { if (contextDetail === level) set() }); else set()
  }

  /** Longest wait for the plan of a model that leaves the square. */
  const PLAN_WAIT_MS = 25_000
  /** Overpass did not answer for a strip: the square stands in, and it is not asked again for a while. */
  const STRIP_REST_MS = 5 * 60_000
  let stripRestUntil = 0

  /** The ground for the models as they stand: the square, or a strip along a long one. */
  function planArea(): ReturnType<typeof districtArea> {
    if (!placement || !geoRoot || mapShareOff('strip') || Date.now() < stripRestUntil) return squareArea()
    const at = placement
    geoRoot.updateMatrixWorld(true)
    // The relief is the tile the anchor is in and the eight round it: one tile at least to each side.
    const size = ctx.getActiveModelBounds()?.size
    const reach = 40_075_016 * Math.cos((at.lat * Math.PI) / 180) / 2 ** terrainZoomFor(at.lat, size ? Math.hypot(size.x, size.z) : null) - 50
    return districtArea(modelPlan(), both.share.triangles, reach)
  }
  /** The models' plans in metres from the anchor. */
  function modelPlan(): ReturnType<typeof toPlan>[][] {
    const at = placement
    return at ? modelPlanPolygons().map((ring) => ring.map((v) => toPlan(normalizedToLatLon(v.x, v.y), at))) : []
  }
  /** The strip as the worker asks for it, in the one query. */
  function stripRequest(): BuildingsRequest['strip'] {
    const polygon = placement && overpassPolygon(area, placement)
    return polygon ? { polygon, reachM: Math.ceil(area.reachM), share: area.areaM2 / (2 * BUILDINGS_HALF_SIZE_M) ** 2 } : undefined
  }
  /** What of it is drawn: a heavy model leaves less. */
  const drawnBoxes = (): ReturnType<typeof areaBoxes> => (placement ? areaBoxes(shrinkArea(area, both.share.halfM), placement) : [])

  /**
   * (Re)build every visible layer from the cached features. Returns how many
   * building heights were estimated. Never fetches — that is what makes a
   * layer toggle instant.
   */
  /** Surface quality for the current level — showcase renders as detailed. */
  function surfaceQuality(): 'simple' | 'detailed' {
    return contextDetail === 'simple' ? 'simple' : 'detailed'
  }

  /**
   * Say how much of a ground layer made it onto the screen.
   *
   * Quiet when nothing was lost, so a healthy site does not fill the console.
   */
  function reportSurfaceLoss(
    // Every layer that can lose a polygon, not only the ground cover. A plaza
    // the triangulator refuses and a plaza nobody mapped look identical on
    // screen, and the only way to tell them apart is a number — which is the
    // whole reason this function exists, and it was reaching four of the seven
    // layers that can produce one.
    layer: FeatureKind,
    source: ReadonlyArray<OsmFeature>,
    built: { count: number; dropped?: number; degraded?: number } | null,
  ): void {
    const wanted = source.reduce((n, f) => (f.kind === layer && f.ring ? n + 1 : n), 0)
    if (wanted === 0) return
    const drawn = built?.count ?? 0
    const dropped = built?.dropped ?? 0
    const degraded = built?.degraded ?? 0
    if (dropped === 0 && degraded === 0 && drawn === wanted) return
    log.info('surface layer', {
      layer, quality: surfaceQuality(), wanted, drawn, dropped, degraded,
    })
  }

  /**
   * Fetch the authored kit once, and rebuild when it lands.
   *
   * The result is KEPT even when the map is not up yet. It used to be dropped
   * whenever `geoRoot` was missing — and a persisted Showcase preference is
   * applied before map mode is enabled, so after every reload the download
   * finished into nothing and was never asked for again: Showcase showed
   * procedural trees and cars, and no boats at all.
   */
  //
  // ON DEMAND, and in batches: only what the current scene can draw is asked
  // for (see `neededPropAssets`), most visible first, a few downloads at a time
  // — as many as the device budget allows — and a later scene that needs more
  // (the scenery switch turned on, a marina in the next district) adds a batch
  // instead of re-downloading the kit.
  const propAssetsRequested = new Set<PropAsset>()

  /** Hand-modelled landmarks that have loaded, by asset — see landmarks.ts. */
  const landmarkGeometry = new Map<string, THREE.BufferGeometry>()
  const landmarksRequested = new Set<string>()
  function ensureLandmarks(present: ReadonlyArray<Landmark>): void {
    const missing = present.filter((l) => !landmarksRequested.has(l.asset))
    if (missing.length === 0) return
    for (const l of missing) landmarksRequested.add(l.asset)
    void Promise.all(missing.map(async (l) => {
      const g = await loadLandmark(l.asset)
      if (g) landmarkGeometry.set(l.asset, g)
    })).then(() => { if (geoRoot && osmFeatures && contextDetail === 'showcase') void requestRebuild() })
  }
  function ensurePropAssets(): void {
    if (!placement) return
    const wanted = neededPropAssets(osmFeatures ?? [], {
      scenery: vehiclesEnabled,
      barcelona: isBarcelona(placement.lat, placement.lon),
      signals: layerVisibility.signal,
    })
    const missing = wanted.filter((n) => !propAssetsRequested.has(n))
    if (missing.length === 0) return
    for (const n of missing) propAssetsRequested.add(n)
    assetBatchesPending++
    const concurrency = deviceBudget(ctx.renderer.getContext?.() ?? null).fetchConcurrency
    void loadPropAssetList(missing, concurrency).then((assets) => {
      propAssets = new Map([...(propAssets ?? new Map()), ...assets])
      // One rebuild when the LAST outstanding batch lands, whatever order they
      // finish in — a rebuild per batch would redo the whole cascade each time.
      if (--assetBatchesPending === 0 && geoRoot && osmFeatures && contextDetail === 'showcase') void requestRebuild()
    })
  }

  // ── Scene build pipeline ──────────────────────────────────────────────────────
  //
  // THE CASCADE (render-scheduler) turned one frozen multi-second build into
  // phases with the thread handed back between them. This is the scheduling
  // around it, for the failures the cascade alone could not prevent:
  //
  //   COALESCES  — every setter used to start its own cascade, synchronously
  //                extruding the whole district first. Requests landing in the
  //                same tick now share one build; one landing mid-build
  //                supersedes it at the next phase or slice boundary; slider
  //                drags (exaggeration, micro-relief) wait for the drag to end.
  //   ISOLATES   — a builder that throws marks ITS layer failed; the rest of the
  //                scene is still built and committed, instead of the cascade
  //                dying half way with the exception in the panel's lap.
  //   BUDGETS    — each layer is admitted under a triangle budget sized to the
  //                device (scene-budget), in cascade order; what does not fit is
  //                reported as left out, never silently dropped.
  //   INCREMENTS — a layer switched off is removed on the spot; one switched on
  //                is built alone against the prelude already solved, instead
  //                of re-extruding the district for one checkbox.
  //   REPORTS    — per-layer triangles, time and status go to the panel, which
  //                is what makes a heavy view a trade the user can see.

  /** The triangle budget in force right now. */
  function currentBudget(): number {
    return budgetLifted ? Number.POSITIVE_INFINITY : TRIANGLE_BUDGET[deviceTier()] * Math.min(budgetScale, both.share.triangles) * fidelityProfileById(fidelityPlan().profile).triangleScale
  }

  function deviceTier(): DeviceTier {
    return deviceBudget(ctx.renderer.getContext?.() ?? null).tier
  }

  /**
   * Invented scenery is what a weak device drops first (render-scheduler says
   * which devices). Lifting the budget is the user saying "draw it anyway".
   */
  function sceneryAffordable(): boolean {
    return budgetLifted || deviceBudget(ctx.renderer.getContext?.() ?? null).heavyScenery
  }

  /** Which layers the current switches ask for, in cascade order. */
  function wantedLayers(): Set<LayerKey> {
    const out = new Set<LayerKey>()
    for (const phase of BUILD_PHASES) for (const key of phase) {
      if (key === 'scenery') { if (vehiclesEnabled) out.add(key); continue }
      if (!layerVisibility[key]) continue
      // Mapped benches, lamps, fountains, bins and bollards: detail levels only,
      // like the fences and hedges of the barrier layer, which keeps its town walls.
      // At 'simple' the surroundings are orientation, not a street to stand in:
      // of this layer only what is seen from kilometres away stays.
      if (key === 'furniture' && surfaceQuality() !== 'detailed' && !osmFeatures?.some(isLargeWork)) continue
      out.add(key)
    }
    return out
  }

  /**
   * Ask for the whole scene to be rebuilt. Resolves with the number of
   * estimated building heights once a build covering this request has landed
   * (0 if map mode went down first).
   */
  function requestRebuild(debounceMs = 0): Promise<number> {
    buildGen++
    fullBuildPending = true
    const done = new Promise<number>((resolve) => { buildWaiters.push(resolve) })
    if (buildDebounce !== null) { clearTimeout(buildDebounce); buildDebounce = null }
    if (debounceMs > 0) {
      buildDebounce = setTimeout(() => { buildDebounce = null; kickBuild() }, debounceMs)
    } else {
      kickBuild()
    }
    return done
  }

  /** Ask for just these layers to be built and added. */
  function requestPartial(keys: ReadonlyArray<LayerKey>): Promise<number> {
    buildGen++
    for (const k of keys) partialKeys.add(k)
    const done = new Promise<number>((resolve) => { buildWaiters.push(resolve) })
    kickBuild()
    return done
  }

  /** Drop every build in flight or owed, and release whoever was waiting. */
  function cancelBuilds(): void {
    buildGen++
    fullBuildPending = false
    heldLate = null
    plotsOwed = false
    partialKeys.clear()
    if (buildDebounce !== null) { clearTimeout(buildDebounce); buildDebounce = null }
    const waiters = buildWaiters
    buildWaiters = []
    for (const w of waiters) w(0)
  }

  function kickBuild(): void {
    if (buildKickScheduled || buildRunning) return
    buildKickScheduled = true
    void yieldToMain().then(drainBuilds)
  }

  async function drainBuilds(): Promise<void> {
    buildKickScheduled = false
    if (buildRunning) return
    buildRunning = true
    let landed = false
    try {
      while (buildWaiters.length > 0 && buildDebounce === null) {
        const gen = buildGen
        const full = fullBuildPending || !lastPrelude
        const keys = [...partialKeys]
        fullBuildPending = false
        partialKeys.clear()

        let estimated: number | null
        fullBuildRunning = full
        try {
          estimated = await buildScene(gen, full ? null : keys)
        } catch (err) {
          // A bug in the pipeline itself, not in a layer (those are caught per
          // layer). Nobody may be left waiting on it forever.
          log.error('scene build failed:', errorMessage(err))
          estimated = lastEstimated
        }
        fullBuildRunning = false
        if (estimated === null || gen !== buildGen) {
          // Superseded. Put back what this build owed; the newer request is
          // already queued (or debouncing) and the loop decides which. A
          // teardown supersedes too, and owes nothing — it released everyone.
          if (buildWaiters.length > 0) {
            if (full) fullBuildPending = true
            else for (const k of keys) partialKeys.add(k)
          }
          continue
        }
        landed = true
        lastEstimated = estimated
        const waiters = buildWaiters
        buildWaiters = []
        for (const w of waiters) w(estimated)
        // Asked for in the same breath, so nobody waiting for a settled scene sees a gap.
        const late = heldLate
        heldLate = null
        if (plotsOwed && full) {
          plotsOwed = false
          if (osmFeatures && geoRoot) { osmFeatures = districtFeatures(); void requestRebuild() }
        } else if (late) patchBuildingsLayer(late)
      }
    } finally {
      buildRunning = false
      // A request that landed while the last iteration was committing.
      if (buildWaiters.length > 0 && buildDebounce === null) kickBuild()
      // Nothing landed (every build was superseded or cancelled): the last
      // report may still say 'building'. Say where things actually stand.
      else if (!landed) emitReport()
    }
  }

  /**
   * React to a layer switch without rebuilding the district.
   *
   * Removals apply on the spot. Additions build just those layers — unless a
   * full build is already owed (it reads the switches itself), or the prelude
   * carries Shanghai's park detail, whose groups are shared between layers and
   * cannot be rebuilt one layer at a time.
   */
  function updateLayerSet(before: Set<LayerKey>, after: Set<LayerKey>): Promise<number> {
    if (!osmFeatures || !geoRoot) return Promise.resolve(lastEstimated)
    const added = [...after].filter((k) => !before.has(k))
    const removed = [...before].filter((k) => !after.has(k))
    if (added.length === 0 && removed.length === 0) return Promise.resolve(lastEstimated)
    // A switch can bring new authored kit into play (signal heads, the scenery
    // hulls); ask for it now so the partial build that follows is not the one
    // that finds it missing.
    if (contextDetail === 'showcase') ensurePropAssets()

    if (fullBuildPending || buildDebounce !== null || !lastPrelude || lastPrelude.parkDetails) {
      return requestRebuild()
    }

    for (const key of removed) {
      removeLayer(key)
      layerStats.delete(key)
    }
    // Room freed by a removal may admit a layer the budget left out, or cut short.
    const retry = [...layerStats.values()]
      .filter((s) => (s.status === 'skipped' || s.reducedToM !== undefined) && after.has(s.key))
      .map((s) => s.key)
    if (removed.length > 0) {
      fitShadowCamera()
      emitReport()
    }
    const toBuild = [...new Set([...added, ...(removed.length > 0 ? retry : [])])]
    if (toBuild.length === 0) return Promise.resolve(lastEstimated)
    return requestPartial(toBuild)
  }

  /**
   * One build: the prelude (or the cached one, for a partial build), then the
   * cascade phase by phase, each phase precompiled and committed before the
   * next begins. Returns the estimated building heights, or null when a newer
   * request superseded it.
   */
  /** A mountain under snow is white from its first relief on, and not green until its district is built. */
  async function whitenEarly(opts?: LayerMeshOptions): Promise<void> {
    const ground = terrain, p = placement, root = geoRoot
    if (districtShown || !ground || !p || !root || ctx.scene.getObjectByName('ski-ground')) return
    const o = opts ?? { anchorLat: p.lat, anchorLon: p.lon, anchorElevationM: ground.anchorElevation, exaggeration: terrainExaggeration, sampleGroundM: (nx: number, ny: number) => ground.sampleGroundM(nx, ny) } as LayerMeshOptions
    await runSliced(skiLayer.whitenSteps(o, p, root, snowMeasured), { alive: () => !districtShown && terrain === ground && geoRoot === root })
      .catch((err: unknown) => log.warn('early snow failed:', errorMessage(err)))
    if (!districtShown && skiLayer.mountain && cityLod) skiLayer.snowOn(cityLod.group)
  }

  async function buildScene(gen: number, only: ReadonlyArray<LayerKey> | null): Promise<number | null> {
    const started = performance.now()
    if (!geoRoot || !placement || !osmFeatures) {
      clearScene()
      lastPrelude = null
      seededTreePoints = []
      layerStats = new Map()
      emitReport()
      return 0
    }
    const alive = (): boolean => gen === buildGen && geoRoot !== null
    const full = only === null
    const wanted = wantedLayers()
    const targets = new Set<LayerKey>(full ? wanted : only.filter((k) => wanted.has(k)))
    if (!full && targets.size === 0) return lastEstimated

    // A model still arriving has the thread first; the city it stands in can wait a moment.
    if (full && !districtShown) {
      await modelFirst(alive)
      if (!alive()) return null
    }

    // Built on the flat map, the district is thrown away seconds later when the
    // relief lands. With the far city's cells on screen there is no hurry.
    if (full && !districtShown && reliefPending && (cityLod?.stats().cells ?? 0) > 0) {
      emitReport('building', 0)
      await Promise.race([reliefPending, new Promise((resolve) => setTimeout(resolve, RELIEF_WAIT_MS))])
      if (!alive()) return null
    }

    let prelude: ScenePrelude
    if (full || !lastPrelude) {
      if (contextDetail === 'showcase') ensurePropAssets()
      try {
        // In slices: grading a steep district's ground is a second of work.
        const ready = await runSliced(preludeSteps(), { alive })
        if (!ready) return null
        prelude = ready
      } catch (err) {
        // Without a prelude no layer can be built. Keep whatever is standing —
        // a stale neighbourhood beats an empty one — and say so.
        log.error('scene prelude failed:', errorMessage(err))
        for (const key of wanted) {
          if (!layerStats.has(key)) layerStats.set(key, { key, triangles: 0, ms: 0, status: 'failed' })
        }
        emitReport('ready', 1)
        return lastEstimated
      }
    } else {
      prelude = lastPrelude
    }
    if (full && !districtShown) {
      railsFirst = prelude
      await whitenEarly(prelude.opts)
      if (!alive()) return null
    }
    emitReport('building', 0)

    // The detailed materials' shared maps, in slices, before any layer asks for
    // one inside a single builder step.
    if (surfaceQuality() === 'detailed') {
      await prebakeSurfaceTextures()
      if (!alive()) return null
    }

    // What is already standing and staying, for the budget of a partial build.
    const standing = full ? 0 : [...layerStats.values()]
      .filter((s) => s.status === 'ok' && !targets.has(s.key))
      .reduce((n, s) => n + s.triangles, 0)
    const gate = budgetGate(currentBudget(), standing)
    const phases = BUILD_PHASES.filter((phase) => phase.some((k) => targets.has(k) || full))
    let estimated = full ? 0 : lastEstimated
    let done = 0
    // Swapped in as one picture when something already stands in for it: the
    // blocks used to come first, on bare ground, and their streets seconds
    // later. Over an empty view each phase still goes up as it is ready, and so
    // it does on a phone, which has no room for two districts at once.
    const together = full && !isMemoryConstrained()
      && (layerObjects.size > 0 || (cityLod?.stats().cells ?? 0) > 0)
    const waiting: Array<{ staged: StagedLayer[]; drop: LayerKey[] }> = []
    const abandon = (): null => {
      for (const w of waiting) for (const l of w.staged) disposeObjects(l.objects)
      return null
    }

    for (const phase of BUILD_PHASES) {
      const build = phase.filter((k) => targets.has(k))
      // A full build owns every kind: one that is no longer wanted has its old
      // objects removed at its own phase, like the cascade always did.
      const drop = full ? phase.filter((k) => !targets.has(k)) : []
      if (build.length === 0 && drop.length === 0) continue

      // The vertical field — only the structures and the ways on them read it,
      // so it is solved here, after the blocks and the ground are on screen,
      // rather than in front of everything. Once per prelude.
      if (!prelude.verticalSolved && build.some((k) => NEEDS_VERTICAL.has(k))) {
        if (!await solveVertical(prelude, alive)) return abandon()
      }

      const staged: StagedLayer[] = []
      for (const key of build) {
        const t0 = performance.now()
        try {
          const out = await runLayerJob(key, prelude, alive)
          if (out === undefined) {
            // A sliced builder saw the build superseded and stopped.
            for (const l of staged) disposeObjects(l.objects)
            return abandon()
          }
          const before = [...waiting.flatMap((w) => w.staged), ...staged].reduce((n, l) => n + l.triangles, 0)
          if (!await packLayer(key, out, prelude.opts.anchorLat, alive, gate.room - before)) { for (const l of [...staged, out]) disposeObjects(l.objects); return abandon() }
          staged.push({ key, ...out, triangles: countTriangles(out.objects), ms: performance.now() - t0, failed: false })
        } catch (err) {
          if (isOutOfMemory(err)) both.outOfMemory()
          log.error(`layer "${key}" failed to build — left out, the rest of the scene stands:`, errorMessage(err))
          staged.push({ key, objects: [], triangles: 0, ms: performance.now() - t0, failed: true })
        }
      }
      if (!alive()) { for (const l of staged) disposeObjects(l.objects); return abandon() }

      // Each phase's shader programs are compiled in parallel
      // (KHR_parallel_shader_compile) before it joins the scene, so no first
      // frame freezes on a compile. The blocks go straight on: they are what a
      // site view is read by, and they are wanted on screen NOW.
      if (together || phase[0] !== 'building') {
        const holder = new THREE.Group()
        for (const l of staged) for (const o of l.objects) {
          // Dressed first: a patch attached at mounting would be another program,
          // compiled on the spot in the frame that shows the whole district.
          if (l.key !== 'scenery') dressLayer(l.key, o, skiLayer)
          holder.add(o)
        }
        if (holder.children.length > 0) await precompile(ctx.renderer, holder, ctx.getActiveCamera(), ctx.scene)
        // All of it on the GPU before the swap, or the swap is one long frame.
        if (together && alive()) await uploadGeometry(ctx.renderer, holder, alive)
        if (!alive()) { for (const l of staged) disposeObjects(l.objects); return abandon() }
      }
      if (together) {
        waiting.push({ staged, drop })
        done++
        emitReport('building', done / Math.max(1, phases.length))
        await yieldToMain()
        if (!alive()) return abandon()
        continue
      }

      for (const key of drop) {
        removeLayer(key)
        layerStats.delete(key)
      }
      const est = commitPhase(staged, gate)
      if (est !== null) estimated = est
      done++
      emitReport('building', done / Math.max(1, phases.length))
      await yieldToMain()
      if (!alive()) return null
    }

    if (full) {
      const built = await runSliced(skiLayer.buildSteps(prelude.opts, suppressContext ? modelPlanPolygons(true) : [], !!terrain), { alive })
        .then(() => true, (err: unknown) => { log.warn('ski area failed:', errorMessage(err)); return true })
      if (!built || !alive()) return abandon()
    }
    if (together) {
      // The far city's cells draw the district until now: they are built again
      // without it first, and both change in the same frame.
      const swapCells = districtShown || !cityLod ? null : cityLod
      if (swapCells) {
        handover = prelude
        swapCells.hold()
        await swapCells.settled(HANDOVER_CAP_MS)
        handover = null
      }
      if (!alive()) { swapCells?.release(); return abandon() }
      for (const w of waiting) {
        for (const key of w.drop) { removeLayer(key); layerStats.delete(key) }
        const est = commitPhase(w.staged, gate)
        if (est !== null) estimated = est
      }
      swapCells?.release()
    }
    districtShown = true
    if (full) {
      skiLayer.commit(geoRoot)
      if (skiLayer.mountain && cityLod) skiLayer.snowOn(cityLod.group)
      aimNatureLight()
    }

    // Detail groups may have been constructed while their parent layer was
    // off, or left out by the budget.
    if (prelude.parkDetails) {
      for (const group of [prelude.parkDetails.water, prelude.parkDetails.green, prelude.parkDetails.scenery]) {
        if (!group.parent) disposeLayer(group)
      }
    }
    if (full) {
      // Stats for kinds this build did not own (switched off) are gone with
      // their objects; keep the rest in cascade order for the panel.
      for (const key of [...layerStats.keys()]) if (!wanted.has(key)) layerStats.delete(key)
      if (!wanted.has('tree')) seededTreePoints = []
    }
    layerStats = new Map(
      BUILD_PHASES.flat().filter((k) => layerStats.has(k)).map((k) => [k, layerStats.get(k)!]),
    )
    lastPrelude = prelude
    // Kept so the overlay can be switched on later without a rebuild: the
    // profiles are already solved, and re-running Overpass to look at a debug
    // layer would be a rude way to answer a question about data we hold.
    lastLayerOpts = prelude.opts
    // Streets are benched into the relief as they are built: the edges follow.
    scheduleModelGround()
    if (verticalOverlayOpts) applyVerticalOverlay()
    if (provenanceOverlayOn) applyProvenanceOverlay()
    mapObjects?.refresh()
    fitShadowCamera()
    // A different scene deserves a fresh verdict: the old one described the
    // geometry just replaced. Resetting is also what lets adaptive quality take
    // a SECOND step only if the lighter scene is still slow.
    frameWatch.reset()
    frameWatch.pause(performance.now() + REBUILD_GRACE_MS)
    // The card says it had no room only when asked: once per build, now that all of it is up.
    const gl = ctx.renderer.getContext?.()
    if (full && gl && gl.getError() === gl.OUT_OF_MEMORY) both.outOfMemory()
    lastBuildMs = performance.now() - started
    emitReport('ready', 1)
    return estimated
  }

  /**
   * Swap one phase's staged layers into the scene, each under the budget.
   * Returns the estimated building heights when the phase carried the blocks.
   */
  function commitPhase(staged: StagedLayer[], gate: BudgetGate): number | null {
    let estimated: number | null = null
    for (const l of staged) {
      // The old objects of this kind go either way: a failed or left-out layer
      // must not leave the previous ground's version standing in its place.
      removeLayer(l.key)
      if (l.failed) {
        layerStats.set(l.key, { key: l.key, triangles: 0, ms: l.ms, status: 'failed' })
        continue
      }
      if (l.unaffordable) {
        layerStats.set(l.key, { key: l.key, triangles: 0, ms: l.ms, status: 'skipped' })
        continue
      }
      let reducedToM: number | undefined
      if (!gate.fits(l.triangles) && placement && levelsWanted()) {
        const { nx, ny } = latLonToNormalized(placement.lat, placement.lon)
        const small = shrinkLayer(l.objects, gate.room, { x: nx, y: ny }, metresToNormalized(placement.lat))
        if (small) {
          l.triangles = small.triangles
          reducedToM = small.radiusM ?? undefined
        }
      }
      if (!gate.admit(l.triangles)) {
        disposeObjects(l.objects)
        // What it WOULD have cost, so the panel can say why it was left out.
        layerStats.set(l.key, { key: l.key, triangles: l.triangles, ms: l.ms, status: 'skipped' })
        continue
      }
      for (const o of l.objects) mountLayerObject(l.key, o)
      if (l.key === 'building') {
        buildingsMesh = l.buildingMesh ?? null
        estimated = l.estimated ?? 0
      }
      layerStats.set(l.key, { key: l.key, triangles: l.triangles, ms: l.ms, status: 'ok', reducedToM })
    }
    return estimated
  }

  /** Small buffers (city-batches); in cells when the layer is over `room`, so it can be cut short. False: the build was superseded. */
  async function packLayer(key: LayerKey, out: LayerJobOutput, lat: number, alive: () => boolean, room: number): Promise<boolean> {
    if (levelsWanted()) {
      // Read off the whole layer, before its trees are shared out.
      if (key === 'tree') for (const o of out.objects) addTreeContact(o, lat)
      shareOutInstances(out.objects, metresToNormalized(lat))
    }
    if (!packingWanted()) return true
    if (await runSliced(packObjectsSteps(out.objects, metresToNormalized(lat), cellsWanted() || countTriangles(out.objects) > room), { alive }) === undefined) return false
    if (out.buildingMesh) out.buildingMesh = out.objects.find((o) => o.name === 'osm-buildings')
    return true
  }

  /** Mapped ways end where a file of a road, a bridge, a railway or a tunnel begins. */
  function endedAtModels(all: ReadonlyArray<OsmFeature>): ReadonlyArray<OsmFeature> {
    if (!geoRoot || !placement) return all
    const v = new THREE.Vector3(), toN = (p: { x: number; y: number }): { x: number; y: number } => { const l = geoRoot!.worldToLocal(v.set(p.x, 0, p.y)); return { x: l.x, y: l.y } }
    const works = modelGrounds.filter(({ kind }) => ['road', 'tunnel', 'bridge', 'railway'].includes(kind))
    if (works.length === 0) return all
    return endWaysAtModels(all, works.map(({ ground: g }) => ({ floor: g.rings.map((r) => r.outer.map(toN)), above: g.above.map((r) => r.map(toN)), below: g.below.map((r) => r.map(toN)) })),
      (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: n.nx, y: n.ny } }, metresToNormalized(placement.lat), keptFeatureIds)
  }

  /** What the models leave of the map; what they take is told, with its reason. */
  function standingBeside(asked: ReadonlyArray<OsmFeature>): OsmFeature[] {
    const all = endedAtModels(asked)
    const { kept, hidden } = hiddenByModels(all, modelSuppression(), keptFeatureIds)
    standingAsked = all
    hiddenLast = hidden.map((h) => h.id).join()
    hiddenByModelCb?.(hidden)
    return kept
  }

  /** Everything the layer builders share, solved once per full build. */
  function* preludeSteps(): Steps<ScenePrelude> {
    const p = placement!
    // First: the trees and the ground cover ask it where the pistes are.
    // The ski twin draws its own area, on its own ground.
    const twin = !!ctx.scene.getObjectByName('ski-ground')
    yield* skiLayer.prepareSteps(!twin && osmCache?.key === siteKey(p.lat, p.lon) ? osmCache.ski ?? null : null, p)
    // Where the model stands, the model wins. Applied ONCE here rather than in
    // each builder: every layer reads this array, so one filter covers roads,
    // trees, props and buildings alike — and a layer added later inherits it
    // instead of quietly reintroducing the overlap.
    // The hand-picked exceptions go first: a Set lookup per feature against a
    // predicate that projects a ring, and it must apply whether or not the
    // automatic rule is on — the user turning suppression off to compare the
    // two descriptions is not asking for the block they struck out to return.
    // Read here with any late pass in it.
    heldLate = null
    const kept = hiddenFeatureIds.size > 0 || buildingReachM !== null
      // A row of trees or an area of several outlines goes whole, by the id of its element.
      ? osmFeatures!.filter((f) => !hiddenFeatureIds.has(f.id) && !hiddenFeatureIds.has(sourceIdOf(f.id)) && withinReach(f))
      : osmFeatures!
    // Measured against the relief of THIS build: the one before stood on another, or on none.
    if (suppressContext && modelParts.length > 0) {
      geoRoot?.updateMatrixWorld(true)
      modelGrounds = yield* measureGrounds((x, z) => api.groundAtWorld(x, z) ?? geoRoot?.position.y ?? 0)
    }
    const suppressed = suppressContext
      ? withAttachedPartsRemoved(kept, standingBeside(kept), { lat: 1 / 111_320, lon: 1 / (111_320 * Math.cos((p.lat * Math.PI) / 180)) })
      : kept
    // LANDMARKS: in Showcase, a loaded hand-built model replaces the mapped
    // feature it stands for (the building, or the sculpture node). One that no
    // mapped feature stands for is found by the loaded box instead.
    const landmarkArea = (() => {
      const dLat = BUILDINGS_HALF_SIZE_M / 111_320
      const dLon = dLat / Math.cos((p.lat * Math.PI) / 180)
      return { south: p.lat - dLat, north: p.lat + dLat, west: p.lon - dLon, east: p.lon + dLon }
    })()
    const byPosition = contextDetail === 'showcase' && osmCache?.fallback
      ? landmarksByPosition(suppressed, landmarkArea) : null
    const landmarks = byPosition?.landmarks
      ?? (contextDetail === 'showcase' ? landmarksIn(suppressed, landmarkArea) : [])
    if (landmarks.length > 0) ensureLandmarks(landmarks)
    const loadedLandmarks = landmarks
      .filter((l) => landmarkGeometry.has(l.asset))
      .map((l) => ({ landmark: l, geometry: landmarkGeometry.get(l.asset)! }))
    const replaced = byPosition
      ? (loadedLandmarks.length > 0 ? byPosition.replaced : new Set<string>())
      : replacedFeatureIds(loadedLandmarks.map((l) => l.landmark))
    const standing = replaced.size > 0 ? suppressed.filter((f) => !replaced.has(f.id)) : suppressed
    // A way ends where the measured ground ends — see way-clip.
    const clipped = terrain ? clipWaysToMeasuredGround(standing, terrain) : standing
    const laid = skiLayer.village(clipped, (lat, lon) => {
      const n = latLonToNormalized(lat, lon)
      return typeof terrain?.sampleSurveyM === 'function' ? terrain.sampleSurveyM(n.nx, n.ny) : null
    })

    // THE GROUND THE MAP KNOWS BETTER THAN THE RASTER — streets benched into
    // their hillside, sand below its wall, ponds in their beds: corrected
    // first, so the roads, the buildings and every prop stand on the result.
    // The roads that run below the street are read first, each as one road
    // (road-context): their valley in the elevation is not ground.
    const sunkRoads = terrain ? yield* groundCorrectionSteps(terrain, laid, p.lat)
      : yield* sceneRoadContextSteps(laid, metresToNormalized(p.lat), null, false)
    const features = withRoofs(laid, sunkRoads)
    keepRoadContext(features, sunkRoads)

    // Captured, not read through the closure: a partial build reuses this
    // prelude later, and must sample the ground it was solved against.
    const ground = terrain
    const opts: LayerMeshOptions = {
      anchorLat: p.lat,
      // The palette needs to know WHERE it is. Latitude alone cannot tell Kyoto
      // from Rotterdam, and painting both from one list of European renders is
      // what made every neighbourhood on earth look like the same suburb.
      anchorLon: p.lon,
      // What the view is OF. Budgets — ground subdivision, seeded canopy — spend
      // themselves around it rather than spreading evenly over a square
      // kilometre of which the reader will see one corner.
      focusN: (() => {
        const n = latLonToNormalized(p.lat, p.lon)
        return { nx: n.nx, ny: n.ny }
      })(),
      // Sit everything on the terrain when it exists; on the flat map the
      // ground plane is the honest answer.
      sampleGroundM: ground ? (nx: number, ny: number) => ground.sampleGroundM(nx, ny) : null,
      sampleSurveyM: typeof ground?.sampleSurveyM === 'function' ? (nx: number, ny: number) => ground.sampleSurveyM(nx, ny) : null,
      groundGrid: ground?.groundSamples?.() ?? null,
      anchorElevationM: ground?.anchorElevation ?? 0,
      // The terrain shows its relief multiplied by this, so everything standing
      // on the terrain has to be placed against the SAME surface. Leaving it out
      // is what buried every object on a hill and floated every object in a
      // valley the moment the slider left 1x — see ground-frame.
      exaggeration: terrainExaggeration,
      // One control governs how much of everything is modelled: storey-banded
      // facades AND procedural ground. Splitting them would be two switches for
      // one decision — "is this a working view or a view I am presenting".
      // Surfaces know two levels; 'showcase' adds authored props on top of
      // 'detailed' rather than being a third surface treatment.
      quality: surfaceQuality(),
      sun: surfaceSun(),
      // Only showcase draws the authored geometry. The assets stay cached after
      // the user drops back to 'detailed' — re-downloading them if they change
      // their mind would be rude — but the level, not the cache, decides what is
      // on screen. Otherwise 'detailed' would look different depending on where
      // the user had been, which is the kind of state bug nobody can report.
      assets: contextDetail === 'showcase' ? propAssets : null,
    }

    if (contextDetail === 'showcase' && isShanghai(p.lat, p.lon)) {
      if (shanghaiAssets) opts.assets = new Map([...(opts.assets ?? []), ...shanghaiAssets])
      else if (!shanghaiAssetsLoading) {
        shanghaiAssetsLoading = true
        void loadShanghaiParkAssets().then((assets) => {
          shanghaiAssets = assets
          shanghaiAssetsLoading = false
          if (geoRoot && osmFeatures) void requestRebuild()
        }, (err: unknown) => {
          shanghaiAssetsLoading = false
          log.warn('Shanghai park assets failed to load:', errorMessage(err))
        })
      }
    }

    // The sea is level with the elevation's own zero, and the drawn ground lies
    // under the water (water-bed): before anything is placed against either.
    opts.seaLevelM = seaDatumM(features, groundFrameFor(opts))
    const waterFrame = groundFrameFor(opts)
    const mapped = waterLevelAt(features, waterFrame, (ring, isSea) => waterLevelM(ring, waterFrame, isSea), riverSurfacesFor(features, waterFrame))
    if (typeof ground?.setWaterLevel === 'function') {
      laidGround = tileGround(mapped, features)
      ground.setWaterLevel(mapped)
    }
    // What is in the water stands on its level, and the shore is told apart, relief or not.
    opts.waterLevelM = mapped
    yield* findShore(mapped, features, opts.sampleSurveyM)
    opts.shoreLine = shoreHere?.line ?? null
    if (typeof ground?.setWaterLevel === 'function') applyMapLevel() // the tiles beyond the patch go under the water too

    // The water mask goes in first: over a harbour the raster is measuring
    // moored ships, and no statistic can find ground in a window that has none.
    const waterMask = buildWaterMask(features, { mToN: metresToNormalized(p.lat) })
    const exclusion = modelExclusion()
    let parkDetails: ScenePrelude['parkDetails'] = null
    try {
      parkDetails = buildShanghaiParkDetails(features, {
        ...opts, excludeAt: exclusion, scenery: vehiclesEnabled,
        waterElevation: (ring) => groundFrameFor(opts).zAtElevationM(waterLevelM(ring, groundFrameFor(opts), false) + 0.15),
      })
    } catch (err) {
      log.warn('Shanghai park detail failed:', errorMessage(err))
    }

    return {
      features, opts, waterMask, parkDetails, exclusion, loadedLandmarks,
      inBarcelona: isBarcelona(p.lat, p.lon), verticalSolved: false,
    }
  }

  /**
   * THE VERTICAL FIELD, solved once for the whole scene.
   *
   * Grade separation is a question about PAIRS: a carriageway only knows how
   * much headroom it owes from what passes beneath it, so roads and railways
   * are solved together and before either is drawn. Every builder then reads
   * the answer instead of deriving its own — which is the rule that stopped
   * bridges, roads and tunnels each having a private opinion about the
   * vertical axis.
   */
  async function solveVertical(s: ScenePrelude, alive: () => boolean): Promise<boolean> {
    try {
      // Sliced like the roads: on a district it is hundreds of milliseconds.
      const vertical = await solveSceneVerticalSliced(s.features, s.opts, s.waterMask, { alive })
      // A newer build took over mid-solve; the prelude stays unsolved.
      if (vertical === undefined) return false
      s.opts.vertical = vertical
      // Where the ground is open or built up, for every layer that stands on it.
      for (const kind of ['road', 'rail'] as const) {
        if (await runSliced(sceneEarthworksSteps(s.features, s.opts, kind), { alive }) === undefined) return false
      }
    } catch (err) {
      // Without the solve every way lies on the ground. Wrong at an
      // interchange, right almost everywhere else — and a standing scene is
      // worth more than a correct empty one.
      log.warn('vertical solve failed; ways will lie on the ground:', errorMessage(err))
      s.opts.vertical = null
    }
    s.verticalSolved = true
    if (!s.opts.vertical) return true
    if (import.meta.env.DEV) {
      // Console-reachable, dev only. When a road is floating, the geometry
      // cannot say why — every decision that produced it has been forgotten by
      // the time it is a triangle. This is where they are still written down.
      //   __geoVertical.summary()
      //   __geoVertical.describe('w51')
      //   __geoVertical.audit()          — which heights are guesses, worst first
      //   __geoVertical.overlay(true)    — and where they are
      const solvedNow = s.opts.vertical
      ;(globalThis as Record<string, unknown>).__geoVertical = {
        profiles: solvedNow,
        summary: () => summariseProfiles(solvedNow.values()),
        describe: (id: string) => {
          const hit = solvedNow.get(id)
          return hit ? describeProfile(hit) : `no vertical profile for "${id}"`
        },
        audit: () => describeAudit(auditVertical(solvedNow.values())),
        overlay: (on = true, includeConfident = false) =>
          setVerticalOverlay(on ? { includeConfident } : null),
      }
    }
    return true
  }

  /**
   * One layer's builder calls. Pure construction: nothing joins the scene here.
   * Resolves `undefined` only when a sliced builder saw the build superseded.
   */
  async function runLayerJob(
    key: LayerKey, s: ScenePrelude, alive: () => boolean,
  ): Promise<LayerJobOutput | undefined> {
    const { features, opts } = s
    const streetOpts = { ...opts, barcelona: s.inBarcelona, excludeAt: clearOfOpenings(opts, s.exclusion) }
    switch (key) {
      case 'building': {
        let footprints: Array<{
          id: string; ring: NonNullable<OsmFeature['ring']>; holes?: OsmFeature['holes']
          height: OsmFeature['height']; style: OsmFeature['style']; isBuildingPart?: boolean; interior?: boolean; host?: HostCut; plots?: LatLonPoint[][]; name?: string
        }> = features
          // A raised station is drawn with its tracks (elevated-station), not as a block.
          .filter((f) => f.kind === 'building' && f.ring && !f.style.raisedStation)
          .map((f) => ({
            id: f.id, ring: f.ring!, holes: f.holes, height: f.height, style: f.style,
            isBuildingPart: f.isBuildingPart, name: f.name,
          }))
        // Barcelona's fabric, barri by barri: storey counts where OSM has none,
        // and the Eixample's hollow blocks restored — see barcelona-fabric.
        if (s.inBarcelona) {
          const fabric = await barcelonaFabricSliced(footprints, features, opts.anchorLat, { alive })
          if (fabric === undefined) return undefined
          footprints = fabric
        }
        // A lift house or a newsstand in a square, not a 19 m tower — see
        // capSquareKiosks. After the fabric, which only ever raises guesses.
        footprints = capSquareKiosks(footprints, features)
        // ...and a pavilion in a park, not a block of flats — see capParkPavilions.
        footprints = capParkPavilions(footprints, features)
        footprints = lowHouses(footprints)
        // Last: by now every one of them has the height it is drawn with.
        footprints = openForFlats(footprints, opts)
        footprints = openForHouses(footprints, opts)
        // At 'detailed' the facades join the same sun as the ground and the
        // canopies; at 'simple' they stay unlit, which is cheaper and is the
        // right answer when the surroundings are only there for orientation.
        // Showcase is detailed plus authored props, so it is lit too.
        const litFacades = contextDetail !== 'simple'
        const local = litFacades ? localFrame({ ...opts, vertical: null, excludeAt: s.exclusion }) : null
        const built = await buildBuildingsGeometrySliced(footprints, {
          ...opts, openings: local && wallOpenings(features, local.toLocal, local.groundM, { x: 0, y: 0 }).filter((o) => !local.excluded(o.at)), detail: contextDetail, lit: litFacades, contextTone, localOrigin: true,
          typologyAt: s.inBarcelona ? barcelonaFacadeAt : null,
          // Everywhere else — and in Barcelona outside the mapped barris —
          // the procedural facade by use, height and region.
          genericFacades: true,
          street: litFacades ? houseStreets(features, inMetres(opts.anchorLat)) : null,
          // Balconies, bays, sills and doors: not where triangles are short.
          relief: litFacades && deviceTier() !== 'low',
          yards: features.filter((f) => f.style.yard),
        }, { alive })
        if (built === undefined) return undefined
        // The garages and shops of the furniture layer stand in the holes that were cut.
        s.opened = built?.opened ?? null
        const objects: THREE.Object3D[] = []
        let mesh: THREE.Mesh | undefined
        if (built) {
          mesh = new THREE.Mesh(
            built.geometry,
            litFacades
              ? createFacadeMaterial({ sun: opts.sun })
              : createUnlitFacadeMaterial(),
          )
          mesh.name = 'osm-buildings'
          mesh.userData.pickRanges = built.ranges
          if (built.origin) mesh.position.set(built.origin.x, built.origin.y, 0)
          // Above the flat tiles and the surface layers, so grade-level walls do
          // not z-fight with the basemap or with a park drawn under them.
          mesh.renderOrder = 5
          objects.push(mesh)
          const relief = built.relief ? await runSliced(houseReliefSteps(built.relief, mesh.position, metresToNormalized(opts.anchorLat)), { alive }) : null
          if (relief === undefined) return undefined
          if (relief) objects.push(relief)
        }
        // The soft shade on the ground at the foot of the walls (building-contact).
        if (litFacades) {
          const contact = await buildBuildingContactSliced(footprints, {
            anchorLat: opts.anchorLat, anchorLon: opts.anchorLon!, anchorElevationM: opts.anchorElevationM,
            sampleGroundM: opts.sampleGroundM, exaggeration: opts.exaggeration,
          }, { alive })
          if (contact === undefined) return undefined
          if (contact) {
            const shade = new THREE.Mesh(contact.geometry, createContactMaterial())
            shade.name = 'building-contact'
            shade.position.set(contact.origin.x, contact.origin.y, 0)
            // Over the streets (4) and their inlays (4.5), under what stands on them.
            shade.renderOrder = 4.6
            shade.userData.noShadow = true
            objects.push(shade)
          }
          // How the light of the sky dies between them (city-openness).
          const open = !opennessWanted() ? null : await runSliced(opennessSteps(footprints, { lat: opts.anchorLat, lon: opts.anchorLon! }, deviceTier() === 'low' ? 384 : undefined), { alive })
          if (open === undefined) return undefined
          wildPictures()
          setOpenness(open)
        }
        // Rooftop kit rides the SAME layer switch as the buildings, because it
        // is part of them: hiding the blocks and leaving their chimneys hanging
        // in the air is the one outcome nobody would call a feature. Showcase
        // only — `assets` is null at every other level. Not on the block-
        // interior terraces: a chimney four metres up a garden reads as an error.
        const roofProps = buildRoofPropLayer(footprints.filter((f) => !f.interior && !built?.roofed.has(f.id)), opts)
        if (roofProps) objects.push(roofProps.object)
        const landmarkLayer = buildLandmarkLayer(s.loadedLandmarks, opts)
        if (landmarkLayer) objects.push(landmarkLayer)
        return { objects, buildingMesh: mesh, estimated: built?.estimatedCount ?? 0 }
      }

      // Ground cover, coarsest first: greenery, then bare ground over it, then
      // water on top — a river drawn under its own banks would vanish.
      case 'green': case 'sand': case 'rock': case 'water': {
        // Under snow there is no lawn: the ground itself is drawn as winter (ski-ground-shader).
        if (skiLayer.white && key !== 'water') return { objects: [] }
        // In the mountains the ground paints the wood (forest-shader): a lawn over it hid every tree.
        const laid = key === 'green' && mountainsShown() ? features.filter((f) => !isWood(f)) : features
        const built = await buildSurfaceLayerSliced(laid, key, opts, { alive })
        if (built === undefined) return undefined
        const detail = key === 'water' ? s.parkDetails?.water : key === 'green' ? s.parkDetails?.green : null
        // What the layer could NOT draw. A park that fails to triangulate and a
        // park that was never in the data look identical on screen, and the
        // only way to tell them apart is a number.
        reportSurfaceLoss(key, laid, built)
        if (!built && !detail?.children.length) return { objects: [] }
        const group = new THREE.Group()
        if (built) group.add(built.object)
        if (detail) group.add(detail)
        // The rivers' current, drifting on the water (current-particles),
        // and the sea's, from the live marine feed when the site has a sea.
        // The step down from the promenade to the sand (beach-edge).
        if (key === 'sand' && built) {
          const walls = buildBeachEdgeLayer(features, opts, seaDistanceFor(features, groundFrameFor(opts)))
          if (walls) group.add(walls)
        }
        if (key === 'green' && opts.quality === 'detailed') {
          const reeds = buildLakeBanks(features, opts)
          if (reeds) group.add(reeds)
        }
        if (key === 'rock' && opts.quality === 'detailed') {
          const beds = buildStreamBeds(features, opts)
          if (beds) group.add(beds)
        }
        if (key === 'water' && built) {
          const frame = groundFrameFor(opts)
          const shores = buildReservoirShores(features, { ...opts, excludeAt: s.exclusion }, (ring) => waterLevelM(ring.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(n.nx, n.ny) }), frame, false))
          if (shores) group.add(shores)
        }
        if (key === 'water' && built && skiLayer.white) skiLayer.freeze(built.object)
        else if (key === 'water' && built) {
          const flow = buildCurrentParticles(features, opts)
          if (flow) {
            group.add(flow)
            currentPoints = flow
            if (features.some((f) => f.isSea)) startMarine()
            else applyMarine()
          }
        }
        return { objects: [group] }
      }

      // Decks at the water's edge, after the water and before the roads that
      // run out along them. A pier stands IN the water it is drawn over, and a
      // service road on a quay stands ON the pier.
      case 'pier': {
        const built = opts.quality === 'detailed' ? buildWaterfront(features, { ...opts, waterAt: s.waterMask }) : buildPierLayer(features, opts)
        reportSurfaceLoss('pier', features, built)
        const cranes = opts.quality === 'detailed' ? buildCranes(features, opts) : null
        return { objects: [built?.object, cranes].flatMap((o) => (o ? [o] : [])) }
      }

      // Ground ribbons before the things that sit on them. Sliced, not one
      // task: a district's road network is over a million vertices, and the
      // builder hands the thread back between features, ribbons and junctions.
      case 'road': case 'rail': {
        // Roads keep clear of the loaded models as of OSM buildings; the
        // model's own OSM outline was suppressed, so its plan stands in.
        // A road tunnel is no house to keep off: the street runs into it at its full width.
        const linearOpts = key === 'road' && suppressContext
          ? { ...opts, solidFootprints: modelGrounds.length > 0 ? standingPolygons().filter((p) => p.riseM > 2.5 && !p.bore).map((p) => p.polygon) : modelPlanPolygons(true) }
          : opts
        const built = await buildLinearLayerSliced(features, key, { ...linearOpts, joinStreets: streetSurfacesElsewhere }, { alive })
        if (built === undefined) return undefined
        reportSurfaceLoss(key, features, built)
        const raised = key === 'rail' ? await buildRaisedStationsSliced(features, { ...streetOpts, excludeAt: s.exclusion, quality: opts.quality }, { alive }) : null
        if (raised === undefined) return undefined
        return { objects: [built, raised].flatMap((b) => (b ? [b.object] : [])) }
      }

      // Traffic signals are mapped data and get a layer switch like any other.
      // Stood at the kerb, facing the traffic they control — see street-furniture.
      case 'signal': {
        const built = await buildPlacedSignalLayerSliced(features, streetOpts, { alive })
        if (built === undefined) return undefined
        return { objects: built ? [built.object] : [] }
      }
      case 'furniture': {
        if (surfaceQuality() !== 'detailed') {
          const large = await buildInfraLayerSliced(features, { ...opts, excludeAt: s.exclusion }, { alive })
          return large && { objects: large }
        }
        const built = await buildFurnitureLayerSliced(features, streetOpts, { alive })
        if (built === undefined) return undefined
        // Metro entrances, underpass stairs and street lifts (metro-entrance).
        const access = await buildEntranceLayerSliced(features, streetOpts, { alive })
        if (access === undefined) return undefined
        // Where tracks go into a station hall, and what they stop at.
        const yard = await buildYardLayerSliced(features, { ...streetOpts, quality: opts.quality }, { alive })
        if (yard === undefined) return undefined
        // The barriers, signs and garage doors of car parks (parking-access). They
        // stand at openings of the ground: only the model keeps them off.
        const parks = await buildParkingEntrancesSliced(features, { ...streetOpts, excludeAt: s.exclusion, opened: s.opened }, { alive })
        if (parks === undefined) return undefined
        // The fronts of the mapped shops, in the walls cut for them (shop-fronts).
        const shops = await buildShopFrontsSliced(features, { ...streetOpts, excludeAt: s.exclusion, opened: s.opened }, { alive })
        if (shops === undefined) return undefined
        // Bus stops and the platforms of bus terminals (bus-stops).
        const buses = await buildBusStopsSliced(features, streetOpts, { alive })
        if (buses === undefined) return undefined
        const infra = await buildInfraLayerSliced(features, { ...opts, excludeAt: s.exclusion }, { alive })
        if (infra === undefined) return undefined
        return { objects: [...[built, access, yard, parks, shops, buses].flatMap((b) => (b ? [b.object] : [])), ...infra] }
      }
      case 'barrier': {
        const town = await buildCityWallsSliced(features, streetOpts, { alive })
        if (town === undefined) return undefined
        // A town wall is as much of the place as its houses; fences and hedges are detail.
        const built = surfaceQuality() === 'detailed' ? await buildWallLayerSliced(features, streetOpts, { alive }) : null
        if (built === undefined) return undefined
        return { objects: [town, built].flatMap((b) => (b ? [b.object] : [])) }
      }

      // Scenery is NOT data. Separate flag, off by default, and the UI says so.
      // Invented and cheapest to drop: a device that cannot afford it (see
      // render-scheduler) leaves it out — and the panel says that too.
      case 'scenery': {
        if (!sceneryAffordable()) return { objects: [], unaffordable: true }
        const objects: THREE.Object3D[] = []
        const buses = buildStandingBuses(features, opts)
        if (buses.object) objects.push(buses.object)
        const vehicles = buildVehicleLayer(features, { ...opts, buses })
        if (vehicles) objects.push(vehicles.object)
        // Boats in the marinas' berths: invented, like the parked cars, so they
        // ride the same switch.
        const boats = buildMarinaBoatLayer(features, { ...opts, waterAt: s.waterMask })
        if (boats) objects.push(boats.object)
        // Boxes in the yards tagged for them (port-cargo).
        const yards = opts.quality === 'detailed' ? buildContainerYards(features, opts) : null
        if (yards) objects.push(yards.object)
        // Rowing boats on the park lakes, each on its own lake's level.
        const lakeFrame = groundFrameFor(opts)
        const lakes = features.filter((f) => f.kind === 'water' && f.ring && !f.isSea).map((f) => f.ring!.map((pt) => {
          const n = latLonToNormalized(pt.lat, pt.lon)
          return new THREE.Vector2(n.nx, n.ny)
        }))
        const lakeBoats = buildLakeBoatLayer(features, {
          ...opts, waterAt: s.waterMask,
          waterZAt: (nx, ny) => {
            const ring = lakes.find((r) => pointInPolygon({ x: nx, y: ny }, r))
            return ring ? lakeFrame.zAtElevationM(waterLevelM(ring, lakeFrame, false)) : lakeFrame.groundZ(nx, ny)
          },
        })
        if (lakeBoats) objects.push(lakeBoats.object)
        if (s.parkDetails?.scenery.children.length) objects.push(s.parkDetails.scenery)
        // Pigeons on the squares — invented, like the cars. See pigeons.ts.
        const pigeons = buildPigeonLayer(features, opts)
        if (pigeons) objects.push(pigeons.object)
        return { objects }
      }

      case 'bridge': {
        const built = buildBridgeLayer(features, opts)
        return { objects: built ? [built.object] : [] }
      }

      case 'tree': {
        // A tree mapped in the median of a street in a cutting has no ground to
        // stand on once the cutting is open.
        const rooted = features.filter((f) => {
          if (f.kind !== 'tree' || !f.point) return true
          const n = latLonToNormalized(f.point.lat, f.point.lon)
          return openingAt(opts, n.nx, n.ny) === null
        })
        const built = await buildTreeLayerSliced(rooted, { ...opts, excludeAt: clearOfPistes(clearOfOpenings(opts, modelExclusion(true) ?? s.exclusion)), footprintAt: modelFootprint() }, { alive })
        if (built === undefined) return undefined
        seededTreePoints = built?.seeded ?? []
        return { objects: built ? [built.object] : [] }
      }
    }
  }

  /** No tree on a piste or in the strip under a lift. */
  function clearOfPistes(also: ((nx: number, ny: number) => boolean) | null): ((nx: number, ny: number) => boolean) | null {
    if (!skiLayer.present) return also
    return (nx, ny) => skiLayer.clears(nx, ny) || (also?.(nx, ny) ?? false)
  }

  function mountLayerObject(key: LayerKey, object: THREE.Object3D): void {
    if (key === 'scenery') {
      geoRoot!.add(object)
      cityLevels.add(object)
      propObjects.push(object)
      return
    }
    addLayer(key, object)
  }

  function removeLayer(key: LayerKey): void {
    if (key === 'scenery') {
      for (const o of propObjects.splice(0)) disposeLayer(o)
      return
    }
    const objects = layerObjects.get(key)
    if (!objects) return
    for (const o of objects) {
      const i = animatedLayers.indexOf(o)
      if (i >= 0) animatedLayers.splice(i, 1)
      disposeLayer(o)
    }
    layerObjects.delete(key)
    if (key === 'building') {
      buildingsMesh = null
    }
  }

  function disposeObjects(objects: ReadonlyArray<THREE.Object3D>): void {
    for (const o of objects) disposeLayer(o)
  }

  /** Everything the pipeline put in the scene, gone. */
  function clearScene(): void {
    clearLayers()
    districtShown = false
    buildingsMesh = null
  }

  /** Tell the panel where the scene stands. Throttled while building. */
  function emitReport(phase?: SceneReport['phase'], progress = 1): void {
    if (!sceneReportCb) return
    const resolved: SceneReport['phase'] = phase
      ?? (buildRunning || buildKickScheduled ? 'building' : layerStats.size > 0 ? 'ready' : 'idle')
    if (resolved === 'building' && progress > 0 && progress < 1) {
      const now = performance.now()
      if (now - lastProgressAt < PROGRESS_REPORT_MS) return
      lastProgressAt = now
    }
    const layers = [...layerStats.values()]
    const ski = skiLayer.stats()
    sceneReportCb({
      phase: resolved,
      progress: resolved === 'building' ? Math.max(0, Math.min(1, progress)) : 1,
      layers,
      triangles: layers.reduce((n, l) => n + (l.status === 'ok' ? l.triangles : 0), ski?.triangles ?? 0),
      ski: ski && skiLayer.resort ? { pistes: ski.pistes, lifts: ski.lifts, winter: skiLayer.winter } : undefined,
      buildMs: lastBuildMs,
      budget: currentBudget(),
      tier: deviceTier(),
      budgetLifted,
      contextLosses,
      skipped: layers.filter((l) => l.status === 'skipped').map((l) => l.key),
      failed: layers.filter((l) => l.status === 'failed').map((l) => l.key),
      districtBusy,
      thinCity: osmCache?.fallback === true,
      share: { level: both.share.level, reduced: both.share.reduced, why: both.share.why },
      catastro: catastroStatus ?? undefined,
    })
  }

  /**
   * A lost WebGL context is the one failure that takes the MODEL down with the
   * map. three.js already asks the browser to restore it; what map mode adds is
   * not walking straight back into it: the restore rebuilds under half the
   * budget, and the panel is told.
   */
  function attachContextListeners(): void {
    if (contextListeners) return
    const canvas = ctx.renderer.domElement
    if (!canvas?.addEventListener) return
    const lost = (): void => {
      contextLosses++
      budgetScale = Math.max(0.125, budgetScale / 2)
      both.lost()
      log.warn(`WebGL context lost in map mode (#${contextLosses}) — budget now ×${budgetScale}`)
      emitReport()
    }
    const restored = (): void => {
      frameWatch.pause(performance.now() + REBUILD_GRACE_MS)
      // The city's meshes keep no CPU copy for three to re-upload: rebuild them.
      cityLod?.contextRestored()
      // The sky's light was baked into a target on the card: bake it again, or shade stays dark.
      if (geoRoot) applySky()
      // The models first, one at a time, and then the city, lighter: both at once is what ended it.
      void (ctx.whenModelsStand?.() ?? Promise.resolve()).catch(() => undefined).then(buildAgain)
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    contextListeners = { lost, restored }
  }

  function detachContextListeners(): void {
    if (!contextListeners) return
    const canvas = ctx.renderer.domElement
    canvas?.removeEventListener?.('webglcontextlost', contextListeners.lost)
    canvas?.removeEventListener?.('webglcontextrestored', contextListeners.restored)
    contextListeners = null
  }

  /**
   * Show or hide the vertical-confidence overlay. `null` hides it.
   *
   * Dev-facing today, reached through `__geoVertical.overlay()` beside the text
   * census it draws. It answers the question the census cannot: not how many
   * heights are guesses, but WHERE they are — which is what tells you a
   * district's guesses are all one unmapped interchange rather than scattered.
   */
  function clearProvenanceOverlay(): void {
    if (!provenanceOverlay) return
    provenanceOverlay.object.removeFromParent()
    disposeProvenanceOverlay(provenanceOverlay)
    provenanceOverlay = null
  }

  /** Rebuild the provenance map from the features held; off frees its GPU memory. */
  /** Features + sources of the scene, the seeded canopy included as `procedural`. */
  function sceneProvenance(): { features: OsmFeature[]; sources: readonly ProvenanceSource[] } {
    const base = lastPrelude?.features ?? osmCache?.features ?? []
    if (seededTreePoints.length === 0) return { features: [...base], sources: provenanceSources }
    const seeded = seededTreeFeatures(seededTreePoints, provenanceSources)
    return { features: [...base, ...seeded.features], sources: seeded.sources }
  }

  function applyProvenanceOverlay(): LegendEntry[] | null {
    provenanceLegendNow = drawProvenanceOverlay()
    return provenanceLegendNow
  }

  function drawProvenanceOverlay(): LegendEntry[] | null {
    clearProvenanceOverlay()
    if (!provenanceOverlayOn) return null
    // D-354: off on the low-memory phone profile — a second copy of every
    // outline is exactly what that budget cannot afford.
    if (isLowMemoryDevice()) return null
    const { features, sources } = sceneProvenance()
    if (!geoRoot || !osmCache || features.length === 0) return null
    const frame = lastLayerOpts ? groundFrameFor(lastLayerOpts) : bareGroundFrame()
    if (!frame) return null
    const built = buildProvenanceOverlay(features, sources, {
      groundZ: (nx, ny) => frame.groundZ(nx, ny),
      liftZ: frame.mToN * 0.5,
    })
    if (!built) return null
    provenanceOverlay = built
    geoRoot.add(built.object)
    return built.legend
  }

  function setVerticalOverlay(opts: { includeConfident?: boolean } | null): string {
    verticalOverlayOpts = opts
    return applyVerticalOverlay()
  }

  function applyVerticalOverlay(): string {
    if (verticalOverlay) {
      verticalOverlay.object.removeFromParent()
      disposeVerticalOverlay(verticalOverlay)
      verticalOverlay = null
    }
    if (!verticalOverlayOpts) return 'vertical overlay off'
    if (!geoRoot || !lastLayerOpts?.vertical) return 'no solved scene to overlay'

    const frame = groundFrameFor(lastLayerOpts)
    const built = buildVerticalOverlay(lastLayerOpts.vertical.values(), {
      zAtElevationM: frame.zAtElevationM,
      includeConfident: verticalOverlayOpts.includeConfident,
    })
    if (!built) return 'nothing to flag: every solved height carries real evidence'

    verticalOverlay = built
    geoRoot.add(built.object)
    return `overlaying ${built.count} ways (${built.assumedCount} on a default clearance)`
  }

  /**
   * Tell the sun's shadow maps (sun-cascade.ts) what may cast.
   *
   * Measured from the built layers that CAST: geoRoot also carries the basemap,
   * which runs to the horizon, and a river leaves the query box by kilometres.
   */
  function fitShadowCamera(): void {
    if (!sunCascade || !geoRoot) return
    const bounds = new THREE.Box3()
    for (const [kind, objs] of layerObjects) {
      if (SHADOW_ROLES[kind].cast) for (const obj of objs) bounds.expandByObject(obj)
    }
    for (const box of modelBoxes()) bounds.union(box)
    if (bounds.isEmpty()) return
    const { center, radius } = bounds.getBoundingSphere(new THREE.Sphere())
    if (Number.isFinite(radius)) sunCascade.setBounds({ center, radius, minY: bounds.min.y, maxY: bounds.max.y })
  }

  /** Which squares of the district's trees and furniture are drawn, and how fine (city-levels). */
  const cityLevels = createCityLevels()

  /** The shadow maps follow the camera; a look or a new layer reaches them here too. */
  function updateSunCascade(now: number): void {
    if (!sunCascade || !geoRoot) return
    const cam = ctx.getActiveCamera()
    cam.getWorldPosition(detailEye)
    cam.getWorldDirection(detailDir)
    const groundY = api.groundHeightAt(detailEye.x, detailEye.z) ?? geoRoot.position.y
    const light = currentLight()
    const [r, g, b] = light ? groundShade(light, sunNow().alt) : [0.5, 0.5, 0.54]
    sunCascade.shade.setRGB(r, g, b)
    sunCascade.update(now, { eye: detailEye, dir: detailDir, groundY }, ctx.isSolarActive?.() ?? false)
  }

  /** The light every procedural surface uses — the terrain's, deliberately. */
  function surfaceSun(): { azimuthDeg: number; altitudeDeg: number } {
    return { azimuthDeg: terrainLook.sunAzimuth, altitudeDeg: terrainLook.sunAltitude }
  }

  /**
   * Put a plain unlit layer (MeshBasicMaterial: simple-detail roads, parks,
   * water…) in the look's light. Lit layers get the light from the scene; these
   * would otherwise stay at noon under a night sky. The original colour is kept
   * so a later look multiplies from it, not from the previous tint.
   */
  const streetTint = new THREE.Color(1, 1, 1)

  /** The mapped shore of the district, and the relief that ends at it now. */
  let shoreHere: { key: string; line: NonNullable<Parameters<TerrainPatch['setShore']>[0]> } | null = null
  let shoreOn: TerrainPatch | null = null

  function* findShore(water: MappedWater | null, features: ReadonlyArray<OsmFeature>, surveyM?: LayerMeshOptions['sampleSurveyM']): Steps<void> {
    const p = placement && latLonToNormalized(placement.lat, placement.lon)
    const key = water && p ? `${p.nx},${p.ny}|${water.key}` : ''
    if ((shoreHere?.key ?? '') === key) return
    dropShore()
    if (!water || !p) return
    const { bodies, ox, oy, mToN } = water.shore
    const edges = shoreEdges(bodies, (x, y) => water(ox + x * mToN, oy + y * mToN) !== null)
    // A dam stands where the elevation has a ramp of its own making: no ground is drawn in it, no bank against it.
    const dam = damGround(features, surveyM, { ox, oy, mToN })
    const map = shoreMap(bodies, edges, { x: (p.nx - ox) / mToN, y: (p.ny - oy) / mToN }, dam?.works)
    if (!map) return
    yield
    const at = { ox, oy, mToN }
    const field: WaterField | null = yield* waterFieldSteps({
      bodies, edges, centre: { x: (p.nx - ox) / mToN, y: (p.ny - oy) / mToN },
      ...shoreKinds(features, at), texels: deviceTier() === 'low' ? 512 : 1024,
    })
    shoreHere = { key, line: { map, edges: dam ? edges.filter((e) => !dam.beside((e.a.x + e.b.x) / 2, (e.a.y + e.b.y) / 2)) : edges, ox, oy, mToN, ...beachShores(field, at) } }
    setShore(map, at)
    setWaterField(field, at)
  }

  function dropShore(): void {
    showShore(false)
    shoreOn?.setShore(null)
    shoreOn = null
    shoreHere = null
    setShore(null, null)
    setWaterField(null, null)
  }

  /** The ground ends at the shore while the water that takes over there is drawn, and not over a photograph. */
  function updateShore(): void {
    if (!shoreHere || !geoRoot) return
    let wet = false
    if (terrain && !(isPhotoMap(provider) && terrain.showsMap)) {
      for (const o of layerObjects.get('water') ?? []) if (o.visible && o.parent) wet = true
    }
    const on = wet ? terrain : null
    if (on !== shoreOn) {
      if (shoreOn && shoreOn !== terrain) shoreOn = null
      shoreOn?.setShore(null)
      on?.setShore(shoreHere.line)
      shoreOn = on
      showShore(on !== null)
    }
    if (on) placeShore(geoRoot)
    placeWaterField(geoRoot)
  }

  /** Water follows what lies under it, so it is painted again when that changes. */
  function repaintWater(): void {
    for (const obj of layerObjects.get('water') ?? []) tintUnlit(obj, 'water')
  }

  function tintUnlit(object: THREE.Object3D, kind?: string): void {
    // Without relief the flat map is under everything.
    const mapUnder = terrain?.showsMap ?? true
    const tint = kind && STREET_KINDS.has(kind) ? streetTint : currentLightTint()
    object.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of materials) {
        const basic = m as THREE.MeshBasicMaterial
        if (basic.name === 'surface-water') settleMapWater(basic.userData.uniforms, provider, mapTintOn(provider), mapUnder)
        if (!basic.isMeshBasicMaterial || basic.name === 'facade-unlit') continue
        // Water is the map's own water, in the map's own light (map-water).
        if (basic.userData.mapWater) {
          paintMapWater(basic, provider, mapTintOn(provider), mapUnder)
          continue
        }
        const base = (basic.userData.lookBase as THREE.Color | undefined) ?? basic.color.clone()
        basic.userData.lookBase = base
        if (tint === streetTint) applyStreetGlow(basic)
        basic.color.copy(base).multiply(tint)
      }
    })
  }

  function addTreeContact(trees: THREE.Object3D, lat: number): void {
    if (trees.getObjectByName('tree-contact')) return
    const shade = buildTreeContact(trees, 0.06 * metresToNormalized(lat))
    if (shade) trees.add(shade)
  }

  function addLayer(kind: FeatureKind, object: THREE.Object3D): void {
    if (kind === 'tree' && placement) addTreeContact(object, placement.lat)
    tintUnlit(object, kind)
    // Nothing new on a layer that was compiled ahead; the first time on one that was not.
    dressLayer(kind, object, skiLayer)
    // THE ONE PLACE THE CONTEXT JOINS THE SHADOW PASS.
    //
    // Here rather than in each builder, for the reason every other cross-layer
    // decision lives here: the builders in osm-scene are geometry in, geometry
    // out, and giving each one a private opinion about lighting is how the
    // vertical axis went wrong before `solveSceneVertical` centralised it.
    const role = SHADOW_ROLES[kind]
    object.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return
      if (o.name === GROUND_LID) o.visible = openingsShown
      // Decals (contact shadows) neither cast nor take the sun's shadow.
      const decal = !!o.userData.noShadow
      // Ground never casts; what is built on it to carry a road does.
      o.castShadow = (role.cast || !!o.userData.standsUp) && !decal && !o.userData.receiveOnly
      o.receiveShadow = role.receive && !decal
    })
    geoRoot!.add(object)
    cityLevels.add(object)
    const list = layerObjects.get(kind)
    if (list) list.push(object); else layerObjects.set(kind, [object])
    // Water is the only animated layer today, but asking the object rather than
    // hard-coding the kind keeps the RAF honest if that ever changes.
    if (hasAnimatedMaterial(object)) animatedLayers.push(object)
  }

  /** (Re)build the sky environment from the current relief sun, and aim at it. */
  function applySky(): void {
    if (!engine) return
    aimKeyLight()
    if (!skyShadersReady()) return
    // The sun moved, and it is painted on the dome as well as in the light.
    applyBackdrop()
    const next = buildSkyEnvironment(ctx.renderer, {
      sunAzimuthDeg: sunNow().az,
      sunAltitudeDeg: sunNow().alt,
      palette: currentLight()?.sky,
    })
    if (!next) return
    skyEnvironment?.dispose()
    skyEnvironment = next
    ctx.scene.environment = next
  }

  /**
   * Point the scene's key light at the relief sun.
   *
   * Without this there are visibly TWO suns: the hillshade and the sky say the
   * light comes from the north-west, and the viewer's rig — positioned for
   * looking at a building on a turntable, not for standing outdoors — throws it
   * from the south-east. Shadows then fall the opposite way to the shading on
   * the ground they land on, which reads as broken long before anyone works out
   * why.
   *
   * The distance is preserved, not the position: the shadow camera is framed
   * around the model at a particular range, and moving the light closer or
   * further would silently change what the shadow map covers.
   */
  function aimKeyLight(): void {
    const s = sunDirection(sunNow().az, sunNow().alt)
    setFacadeSun(s.x, s.y, s.z)
    const now = currentLight()
    if (now && mapLook) setFacadeLook(BUILDING_FINISHES[mapLook.finish], now, sunNow().alt)
    const key = ctx.keyLight
    // Sun Study is a real solar position for a real date. It wins.
    if (!key || ctx.isSolarActive?.()) return
    const az = (sunNow().az * Math.PI) / 180
    const alt = (sunNow().alt * Math.PI) / 180
    const distance = key.position.length() || 100
    const lit = mapLook && currentLight()
    if (lit) { key.intensity = keyIntensityFor(lit, sunNow().alt); key.color.set(keyColorFor(lit, sunNow().alt)) }
    key.position.set(
      Math.cos(alt) * Math.sin(az),
      Math.sin(alt),
      -Math.cos(alt) * Math.cos(az),
    ).multiplyScalar(distance)
    aimNatureLight()
  }

  /** The painted mountain ground follows the same sun, in the look's colours (T-364). */
  function aimNatureLight(): void {
    const light = mapLook ? currentLight() : null
    if (!light) { setNatureLight(null); return }
    const az = (sunNow().az * Math.PI) / 180
    const alt = (sunNow().alt * Math.PI) / 180
    const toSun = new THREE.Vector3(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az))
    setNatureLight(toSun, light.keyColor, light.sky.zenith)
    skiLayer.setLight(toSun, light.keyColor, light.mapTint, light.windowGlow)
    aimMountains(toSun)
    const paint = provider?.vector ? getSceneMapStyle(provider.vector.styleId).palette : null
    skiLayer.setWaterColor(paint?.water ?? null, paint?.wood ?? null)
  }

  /**
   * Apply a look's colours. The sun POSITION is not set here: it lives in the
   * terrain look (the controller moves it), so the hillshade, the surfaces,
   * the sky and the key light keep agreeing on one sun.
   */
  function applyLook(): void {
    if (!mapLook || !engine) return
    const light = currentLight()!
    aimNatureLight()
    setFacadeLook(BUILDING_FINISHES[mapLook.finish], light, sunNow().alt)
    setStreetGlow(light.glowColor, light.windowGlow)
    engine.setTint(mapTintOn(provider))
    terrain?.setTint(mapTintOn(draped))
    ctx.renderer.toneMappingExposure = light.exposure
    const fog = ctx.scene.fog
    const fogColor = new THREE.Color(light.fog)
    if (fog instanceof THREE.Fog) fog.color.copy(fogColor)
    // A sky that starts in the fog's own colour: the far city dissolves into
    // haze and the haze into the sky, with no line where the world stops.
    applyBackdrop()
    // A look can thin the air (a drawing has less of it than a view).
    hazeRange = null
    retuneAtmosphere()
    restage()
    streetTint.set(light.streetTint).lerp(currentLightTint(), Math.min(1, Math.max(0, (1 - light.windowGlow) * 1.45)))
    cityLod?.streetTint.copy(streetTint)
    for (const [kind, objs] of layerObjects) for (const obj of objs) tintUnlit(obj, kind)
    for (const obj of propObjects) tintUnlit(obj)
    scaleFillLights(light.ambient)
    // Sun Study owns the key light when it is on; a real date beats a mood.
    if (ctx.keyLight && !ctx.isSolarActive?.()) {
      ctx.keyLight.color.set(keyColorFor(light, sunNow().alt))
      ctx.keyLight.intensity = keyIntensityFor(light, sunNow().alt)
    }
    scheduleSky()
  }

  /**
   * The sky behind the map, as a dome anchored to the WORLD (atmosphere.ts).
   *
   * It used to be a gradient in screen space, which put the fog colour at 82 %
   * of the canvas height wherever the horizon actually was: tilt the camera
   * and the far map met a deep blue sky along a ruled line. An equirectangular
   * background turns with the camera, so its haze band is always AT the
   * horizon — the one place the fog needs a sky of its own colour to fade into.
   */
  let nightSky: Stars | null = null
  function applyBackdrop(): void {
    const light = currentLight()
    if (!light || !engine) return
    if (!skyShadersReady()) return
    // Under a sun study its lamp stands where the sun is: the glow belongs there.
    const lamp = ctx.isSolarActive?.() && ctx.keyLight ? ctx.keyLight.position.clone().sub(ctx.keyLight.target.position).normalize() : null
    const sun = lamp && lamp.y > 0.1
      ? { az: (Math.atan2(lamp.x, -lamp.z) * 180) / Math.PI, alt: (Math.asin(lamp.y) * 180) / Math.PI }
      : sunNow()
    const px = buildSkyDomePixels({
      zenith: light.sky.zenith, horizon: light.sky.horizon, haze: light.fog,
      sunHigh: light.sky.sunHigh, sunLow: light.sky.sunLow,
      sunAzimuthDeg: sun.az, sunAltitudeDeg: sun.alt,
      // Full by day, a few pale ones under the moon, none over a drawing.
      clouds: (mapLook?.haze ?? 1) < 1 ? 0 : 1 - 0.65 * light.windowGlow,
    })
    const stars = Math.max(0, light.windowGlow - 0.55) / 0.45
    if (stars > 0 && !nightSky) { nightSky = createStars(); ctx.scene.add(nightSky.object) }
    nightSky?.setAmount(stars)
    const tex = new THREE.DataTexture(px.data, px.width, px.height, THREE.RGBAFormat, THREE.UnsignedByteType)
    tex.mapping = THREE.EquirectangularReflectionMapping
    tex.colorSpace = THREE.SRGBColorSpace
    tex.magFilter = THREE.LinearFilter
    tex.minFilter = THREE.LinearFilter
    tex.needsUpdate = true
    skyBackdrop?.dispose()
    skyBackdrop = tex
    ctx.scene.background = tex
    ctx.onSkyDrawn?.()
  }

  /**
   * Keep the haze in proportion to the view (atmosphere.ts `hazeRangeFor`).
   *
   * Per frame, like the depth range and for the same reason: the right answer
   * depends on how far away the subject is, and that changes with every zoom.
   * Pushed to the fog only when it has moved by more than the eye can see.
   */
  /** Height of the camera over the ground, from updateViewDetail. */
  let eyeHeightM = 0

  /**
   * How often the map must be drawn (render-governor RedrawEvery). Tiles, names,
   * buildings and the sun moving across want every frame. What moves by itself
   * (water, trees, birds) is slow from high up and gets half of them; close by
   * it keeps the full rate. Anything else shows within QUIET_REDRAW_MS.
   */
  function redrawEveryMs(): number {
    if (skiLayer.riding || trains?.moving() || underView?.busy()) return 0
    if (!engine || engine.isChanging() || cityLod?.changing() || terrain?.detailChanging() || skiLayer.planting || lookAnim || sunCascade?.pending) return 0
    if (!animatedLayers.some((o) => o.visible)) return QUIET_REDRAW_MS
    return eyeHeightM < NEAR_MOTION_M ? 0 : AMBIENT_REDRAW_MS
  }

  const detailEye = new THREE.Vector3()
  const detailDir = new THREE.Vector3()
  const detailHit = new THREE.Vector3()
  const detailSize = new THREE.Vector2()

  /**
   * Tell the relief where the camera is looking and how much ground one device
   * pixel covers there, so it can repaint the map sharper around that point
   * (terrain-detail). Two ground reads a frame; the relief does nothing when
   * the answer has not moved a quarter of a square.
   */
  function updateViewDetail(): void {
    if (!geoRoot || (!terrain && !cityLod)) return
    const cam = ctx.getActiveCamera() as THREE.PerspectiveCamera & THREE.OrthographicCamera
    cam.getWorldPosition(detailEye)
    cam.getWorldDirection(detailDir)
    const under = api.groundHeightAt(detailEye.x, detailEye.z) ?? geoRoot.position.y
    const height = Math.max(1, detailEye.y - under)
    eyeHeightM = height
    // Where the middle of the view meets the ground — but never further ahead
    // than three times the camera's height: looking at the horizon, what needs
    // to be sharp is the ground in front of the viewer, not the skyline.
    const flat = Math.hypot(detailDir.x, detailDir.z)
    let t = detailDir.y < -1e-3 ? height / -detailDir.y : Infinity
    if (t * flat > 3 * height) t = (3 * height) / Math.max(1e-6, flat)
    detailHit.copy(detailEye).addScaledVector(detailDir, t)
    const ground = api.groundHeightAt(detailHit.x, detailHit.z) ?? under
    detailHit.y = ground
    const distance = Math.max(1, detailEye.distanceTo(detailHit))
    ctx.renderer.getSize(detailSize)
    const lod = lodResolution(detailSize.x, detailSize.y, restPixelRatio())
    const pixelM = cam.isPerspectiveCamera
      ? (distance * 2 * Math.tan((cam.fov * Math.PI) / 360)) / lod.height
      : (cam.top - cam.bottom) / (cam.zoom || 1) / lod.height
    geoRoot.updateWorldMatrix(true, false)
    const local = geoRoot.worldToLocal(detailHit)
    terrain?.setDetailView({
      focusNx: local.x, focusNy: local.y,
      // geoRoot's scale is metres per normalized unit at this latitude.
      texelN: pixelM / geoRoot.scale.x,
      dpr: Math.min(2, Math.max(1, Math.round(lod.effectiveDpr * 4) / 4)),
    })
    placeMountains(geoRoot.matrixWorld)
    // worldToLocal above wrote over the point: back out of the map.
    skiLayer.update(geoRoot.localToWorld(detailHit.clone()), distance, cam.position)
    updateCity(local.x, local.y, distance)
  }

  /**
   * The far city follows the same view: which cells, at what level, within
   * what budget (city-cells). It is part of the Buildings layer — off with it —
   * and it leaves the district's own box to the district.
   */
  /** Before the district is there, the quick city leaves the models their place (model-room). Asked again once a second. */
  let quickRoom: { at: number; boxes: ReturnType<typeof roomForModels> } = { at: -Infinity, boxes: [] }
  function roomInQuickCity(): ReturnType<typeof roomForModels> {
    const now = performance.now()
    if (now - quickRoom.at < 1000) return quickRoom.boxes
    let boxes: ReturnType<typeof roomForModels> = []
    if (suppressContext && geoRoot && placement) {
      const v = new THREE.Vector3()
      // What rises over the ground: a station under the street takes no house away.
      const plans = modelGrounds.length > 0
        ? modelGrounds.flatMap(({ ground }) => ground.above.map((r) => r.map((c) => { const l = geoRoot!.worldToLocal(v.set(c.x, 0, c.y)); return { x: l.x, y: l.y } })))
        : readingModels ? null : modelPlanPolygons()
      boxes = plans ? roomForModels(plans, metresToNormalized(placement.lat), quickRoom.boxes) : quickRoom.boxes
    }
    quickRoom = { at: now, boxes }
    return boxes
  }
  let ownedFrom: { prelude: ScenePrelude | null; boxes: string } = { prelude: null, boxes: '' }
  function updateCity(focusNx: number, focusNy: number, distanceM: number): void {
    if (!cityLod || !geoRoot || !placement) return
    const on = autoDetail && buildingsEnabled && layerVisibility.building && buildingReachM === null
    cityLod.group.visible = on
    cityLod.setTone(contextTone)
    cityLod.setTrees(!mountainsShown())
    cityLod.setStreets({
      detail: isMemoryConstrained() || deviceTier() === 'low' ? 'majors' : 'full',
      lit: surfaceQuality() === 'detailed', visible: layerVisibility.road,
    })
    const lift = (budgetLifted ? 3 : 1) * both.share.city
    cityLod.setBudget(cityAdmitTriangles(
      cityTriangleBudget(deviceTier(), isMemoryConstrained()) * lift,
      cityByteBudget(deviceTier(), isMemoryConstrained()) * lift,
    ))
    // The district's box, once it has buildings of its own to show there.
    // (Features kept from another anchor do not count: nothing is drawn here.)
    const districtHere = (districtShown || handover !== null) && !!osmFeatures && osmFeatures.length > 0
      && osmCache?.key === siteKey(placement.lat, placement.lon)
    if (districtHere && on) followDistrict(focusNx, focusNy, distanceM)
    const boxes = districtHere ? drawnBoxes().map((b) => {
      const sw = latLonToNormalized(b.south, b.west), ne = latLonToNormalized(b.north, b.east)
      return { minNx: Math.min(sw.nx, ne.nx), maxNx: Math.max(sw.nx, ne.nx), minNy: Math.min(sw.ny, ne.ny), maxNy: Math.max(sw.ny, ne.ny) }
    }) : roomInQuickCity()
    if (districtHere && autoDetail) {
      // Only blocks already drawn (no hole while their rebuild runs), in a
      // stable order (setExclude compares by value and resets on change).
      for (const k of [...drawnBlocks].sort()) {
        const b = extraBlocks.get(k)
        if (!b) continue
        const box = blockBounds(b.id)
        const sw = latLonToNormalized(box.south, box.west)
        const ne = latLonToNormalized(box.north, box.east)
        boxes.push({
          minNx: Math.min(sw.nx, ne.nx), maxNx: Math.max(sw.nx, ne.nx),
          minNy: Math.min(sw.ny, ne.ny), maxNy: Math.max(sw.ny, ne.ny),
        })
      }
    }
    cityLod.setExclude(boxes.length > 0 ? boxes : null)
    // The ways the district draws past those boxes, and the height each stops at.
    // Which blocks, not how many: one can take another's place.
    const boxesKey = boxes.map((b) => `${b.minNx},${b.minNy}`).join()
    const drawn = handover ?? lastPrelude
    if (drawn !== ownedFrom.prelude || boxesKey !== ownedFrom.boxes) {
      ownedFrom = { prelude: drawn, boxes: boxesKey }
      cityLod.setOwnedStreets(drawn && districtHere ? ownedStreets(drawn.features, drawn.opts.vertical ?? null, boxes) : [])
    }
    // Its first cells wait for the plans of the models: built before, they would stand over them.
    const early = readingModels && !districtHere && modelGrounds.length === 0
    if (early) quickRoom.at = -Infinity
    const frame = bareGroundFrame()
    cityLod.update(
      on && !early ? { focusNx, focusNy, distanceM, metresPerUnit: geoRoot.scale.x } : null,
      frame ? {
        key: frame,
        samples: () => terrain && {
          ...terrain.groundSamples(),
          anchorElevationM: frame.anchorElevationM, mToN: frame.mToN, exaggeration: frame.exaggeration,
        },
      } : null,
      { lat: placement.lat, lon: placement.lon },
    )
  }

  /** The anchor's district box (the ±700 m of before), lat/lon. */
  function anchorDistrictBox(): ReturnType<typeof boxAround> | null {
    return placement ? boxAround(placement.lat, placement.lon, BUILDINGS_HALF_SIZE_M) : null
  }

  /**
   * What the build draws: the anchor's features plus, with "Detail by
   * distance" on, the extra blocks' — each building once (district-blocks).
   */
  function districtFeatures(): OsmFeature[] {
    const held = osmCache?.features ?? []
    const anchor = both.share.halfM < BUILDINGS_HALF_SIZE_M || area.outline ? trimToArea(held, drawnBoxes()) : held
    const key = placement ? siteKey(placement.lat, placement.lon) : null
    if (extraAnchorKey !== key) { extraBlocks.clear(); extraAnchorKey = key }
    const box = anchorDistrictBox()
    if (!autoDetail || extraBlocks.size === 0 || !box) { extraIds = new Set(); return anchor }
    const merged = mergeDistrict(anchor, box, [...extraBlocks.values()])
    extraIds = new Set(merged.slice(anchor.length).map((f) => f.id))
    return merged
  }

  /** Re-merge and rebuild after a block came or went. */
  function refreshDistrict(): void {
    if (!buildingsEnabled || !geoRoot || !osmCache || osmCache.features.length === 0) return
    osmFeatures = districtFeatures()
    const keys = autoDetail ? [...extraBlocks.keys()] : []
    void requestRebuild().then(() => { drawnBlocks = new Set(keys) }, () => {})
  }

  /**
   * Per frame, from updateCity: when the camera has rested near the ground
   * over a place no live block covers, fetch that block (one at a time, ≥ 10 s
   * apart, cached per block — district-blocks).
   */
  function followDistrict(focusNx: number, focusNy: number, distanceM: number): void {
    if (!placement) return
    // The minute of quiet is over: the note goes, the next rest may retry.
    if (districtBusy && performance.now() >= followState.quietUntil) { districtBusy = false; emitReport() }
    const focus = normalizedToLatLon(focusNx, focusNy)
    const anchorBox = anchorDistrictBox()
    const id = blockToFetch(followState, { focus, distanceM, now: performance.now() }, (p) => {
      if (anchorBox && inBox(p, anchorBox)) return true
      for (const b of extraBlocks.values()) if (inBox(p, blockBounds(b.id))) return true
      return false
    })
    if (id && both.share.extraBlocks > 0 && !area.outline) { void fetchBlock(id); return }
    // Looking at a live block keeps it the most recent (no rebuild: same set).
    const last = [...extraBlocks.keys()].pop()
    for (const [k, b] of extraBlocks) {
      if (k !== last && inBox(focus, blockBounds(b.id))) { touchLru(extraBlocks, k, b); break }
    }
  }

  async function fetchBlock(id: BlockId): Promise<void> {
    const state = followState
    const anchorKey = extraAnchorKey
    state.inFlight = true
    state.lastRequestAt = performance.now()
    blockFetches++
    const req = blockRequest(id)
    let reply: BuildingsResponse | null = null
    try {
      reply = await runBuildingsWorker({
        type: 'fetch-buildings', id: crypto.randomUUID(),
        lat: req.lat, lon: req.lon, halfSizeM: req.halfSizeM,
        forceFallback: devForceFallback(),
      })
    } catch { reply = null }
    state.inFlight = false
    state.lastRequestAt = performance.now()
    // Another anchor, or the map went away, while it ran: drop it.
    if (state !== followState || anchorKey !== extraAnchorKey || !geoRoot) return
    // Overpass busy or failing (the worker's tiles fallback counts too: it has
    // no streets or props to add): wait a minute, the cells stay there.
    if (!reply || reply.type === 'error' || reply.fallback) {
      state.quietUntil = performance.now() + ERROR_BACKOFF_MS
      if (!districtBusy) { districtBusy = true; emitReport() }
      return
    }
    if (districtBusy) { districtBusy = false; emitReport() }
    touchLru(extraBlocks, blockKey(id), { id, features: reply.features }, both.share.extraBlocks)
    refreshDistrict()
  }

  let modelBoxCache: { at: number; boxes: THREE.Box3[] } | null = null

  /**
   * World boxes of the loaded models, for the map's place names to keep off
   * (screen-labels). Read at most twice a second: a model does not move while
   * the camera does.
   */
  function modelBoxes(): THREE.Box3[] {
    const now = performance.now()
    if (modelBoxCache && now - modelBoxCache.at < 500) return modelBoxCache.boxes
    const boxes: THREE.Box3[] = []
    const outlines = ctx.getModelFootprints?.() ?? null
    const tops = ctx.getModelTops?.() ?? null
    const active = ctx.getActiveModelBounds()
    if (outlines && outlines.length > 0) {
      outlines.forEach((outline, i) => {
        if (outline.length === 0) return
        const box = new THREE.Box3()
        const top = tops?.[i] ?? (active ? active.center.y + active.size.y / 2 : geoRoot?.position.y ?? 0)
        const base = api.groundHeightAt(outline[0].x, outline[0].z) ?? geoRoot?.position.y ?? 0
        for (const c of outline) {
          box.expandByPoint(new THREE.Vector3(c.x, Math.min(base, top), c.z))
          box.expandByPoint(new THREE.Vector3(c.x, Math.max(base, top), c.z))
        }
        boxes.push(box)
      })
    } else if (active) {
      boxes.push(new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(active.center.x, active.center.y, active.center.z),
        new THREE.Vector3(active.size.x, active.size.y, active.size.z),
      ))
    }
    modelBoxCache = { at: now, boxes }
    return boxes
  }

  function retuneAtmosphere(): void {
    const fog = ctx.scene.fog
    if (cityOut) return
    // Sun Study takes the fog away for its own sky; nothing to tune then.
    if (!(fog instanceof THREE.Fog)) return
    const distance = ctx.controls.getPosition(scratchCam)
      .distanceTo(ctx.controls.getTarget(scratchTarget))
    const next = hazeRangeFor(distance, mapLook?.haze ?? 1)
    if (!hazeRangeChanged(hazeRange, next)) return
    hazeRange = next
    fog.near = next.nearM
    fog.far = next.farM
  }

  /** Stop a running time-of-day transition, landing on its target. */
  function stopLookAnim(): void {
    if (!lookAnim) return
    cancelAnimationFrame(lookAnim.raf)
    lookAnim.resolve()
  }

  /** Coalesce a burst of slider moves into one rebuild. */
  function scheduleSky(): void {
    if (skyTimer !== null) clearTimeout(skyTimer)
    skyTimer = setTimeout(() => { skyTimer = null; applySky() }, 160)
  }

  /**
   * Whether the sky can be drawn without compiling its shaders on the spot
   * (sky-environment.ts, "Shader warm-up"). The first time, it cannot: the
   * warm-up starts, the sky waits for it — a few frames, while the tiles are
   * still arriving — and one `applySky` then paints the dome and the light
   * together. That compile used to be most of the long task when the map opened.
   */
  function skyShadersReady(): boolean {
    if (isSkyWarm(ctx.renderer)) return true
    if (!skyWarmPending) {
      skyWarmPending = true
      void warmSkyShaders(ctx.renderer).then(() => {
        skyWarmPending = false
        if (engine) applySky()
      })
    }
    return false
  }

  function teardownSky(): void {
    if (skyTimer !== null) { clearTimeout(skyTimer); skyTimer = null }
    releaseSkyShaders(ctx.renderer)
    skyEnvironment?.dispose()
    skyEnvironment = null
  }

  function clearLayers(): void {
    for (const [, objs] of layerObjects) for (const obj of objs) disposeLayer(obj)
    layerObjects.clear()
    animatedLayers.length = 0
    // The specks go with the water; the feed's clock stops with them.
    currentPoints = null
    if (marineTimer) { clearInterval(marineTimer); marineTimer = null }
    // The scenery goes with the layers. It used to survive `setBuildings(false)`
    // and leak across `disable()`, standing in a district that was gone.
    for (const o of propObjects.splice(0)) disposeLayer(o)
    // The overlay is rebuilt from the next solve rather than carried across it:
    // it describes a specific solved scene, and showing it over a different one
    // would be an instrument reporting on data it no longer holds. The REQUEST
    // (verticalOverlayOpts) survives, so a session left with it on stays on.
    if (verticalOverlay) {
      verticalOverlay.object.removeFromParent()
      disposeVerticalOverlay(verticalOverlay)
      verticalOverlay = null
    }
    clearProvenanceOverlay()
  }

  /** Re-extrude the cached features against the current ground. */
  function reseatBuildings(): Promise<number> | undefined {
    if (!buildingsEnabled || !osmFeatures || !geoRoot) return undefined
    return requestRebuild()
  }

  /**
   * The actual toggle. Reached only through `setBuildings`, which serializes
   * callers — see `buildingsRun` for why running two of these at once left the
   * panel reporting an empty neighbourhood over a full one.
   */
  async function applyBuildings(enabled: boolean): Promise<BuildingsOutcome> {
    buildingsEnabled = enabled
    if (!enabled) {
      teardownBuildings()
      return { status: 'off' }
    }
    if (!geoRoot || !placement) return { status: 'error', message: 'map not active' }

    teardownBuildings()
    const token = ++buildingsToken
    // A long model's box says that it leaves the square but not where it runs: its real plan is worth a wait.
    // The far city is on screen meanwhile, and there is one query to spend: it must not go to the square by a hurry.
    if (!mapShareOff('strip') && needsStrip(modelPlan())) {
      await Promise.race([footprintPass, new Promise((resolve) => setTimeout(resolve, PLAN_WAIT_MS))])
      if (token !== buildingsToken || !geoRoot || !placement || !buildingsEnabled) return { status: 'off' }
    }
    // The same models in the same place keep the ground they were answered for, whatever the
    // share is by now: off and on again must not ask Overpass twice.
    const plan = modelPlan()
    const planKey = `${placement.lat.toFixed(5)},${placement.lon.toFixed(5)}|${plan.map((r) => `${r.length}:${Math.round(r[0]?.x ?? 0)},${Math.round(r[0]?.y ?? 0)}`).join()}`
    if (heldArea?.key !== planKey || heldArea.area.outline === null) heldArea = { key: planKey, area: planArea() }
    area = heldArea.area

    // Already have this neighbourhood — rebuild from memory. Overpass is a
    // shared public service: re-asking it for bytes we are still holding is
    // both slow and rude, and it is the difference between a toggle that
    // responds in a frame and one that spins for several seconds (or fails).
    const key = siteKey(placement.lat, placement.lon)
    if (osmCache?.key === key) {
      osmFeatures = districtFeatures()
      if (osmFeatures.length === 0) return { status: 'empty' }
      const estimatedCount = await requestRebuild()
      if (token !== buildingsToken || !geoRoot || !buildingsEnabled) return { status: 'off' }
      return {
        status: 'ready',
        counts: osmCache.counts,
        estimatedCount,
        truncated: osmCache.truncated,
        overture: osmCache.overture,
        fallback: osmCache.fallback,
      }
    }

    let reply: BuildingsResponse
    try {
      reply = await runBuildingsWorker({
        type: 'fetch-buildings',
        id: crypto.randomUUID(),
        lat: placement.lat,
        lon: placement.lon,
        halfSizeM: BUILDINGS_HALF_SIZE_M,
        strip: stripRequest(),
        forceFallback: devForceFallback(),
        // The model's own plan, so the Overture merge can refuse footprints
        // standing in it. Sent as plain numbers because a worker message is
        // structured-cloned and a THREE.Vector2 does not survive the trip.
        modelPlan: modelPlanPolygons().map(
          (poly) => poly.map((p) => ({ x: p.x, y: p.y })),
        ),
        ...fidelitySourceFields(fidelityPlan()),
      }, key)
    } catch (e) {
      return { status: 'error', message: e instanceof Error ? e.message : String(e) }
    }
    // Disabled or re-triggered while the query ran — drop the result.
    if (token !== buildingsToken || !geoRoot || !buildingsEnabled) return { status: 'off' }
    if (reply.type === 'error') return { status: 'error', message: reply.message }
    if (reply.stripMissed) { stripRestUntil = Date.now() + STRIP_REST_MS; heldArea = null; area = squareArea() }

    // Cache before the empty check: "this area has nothing mapped" is an
    // answer worth keeping too, or every toggle re-asks for the same nothing.
    rememberCity(key, reply)
    if (reply.features.length === 0) return { status: 'empty' }

    osmFeatures = districtFeatures()
    const estimatedCount = await requestRebuild()
    if (token !== buildingsToken || !geoRoot || !buildingsEnabled) return { status: 'off' }
    return {
      status: 'ready', counts: reply.counts, estimatedCount,
      truncated: reply.truncated, overture: reply.overture, fallback: reply.fallback === true,
    }
  }

  function rememberCity(key: string, reply: Extract<BuildingsResponse, { type: 'done' }>): void {
    osmCache = {
      key: reply.stripMissed && placement ? siteKey(placement.lat, placement.lon) : key,
      features: reply.features,
      counts: reply.counts,
      hydro: reply.hydro,
      ski: reply.ski ?? null,
      truncated: reply.truncated,
      overture: reply.overture,
      fallback: reply.fallback === true,
      sources: reply.sources ?? [],
    }
    provenanceSources = osmCache.sources
    setCatastroStatus(reply.catastroStatus ?? null)
  }

  function teardownBuildings(): void {
    skiLayer.clear()
    dropShore()
    setOpenness(null)
    buildingsToken++
    cancelBuilds()
    clearScene()
    lastPrelude = null
    railsFirst = null
    layerStats = new Map()
    emitReport()
  }

  // ── Late Catastro pass (T-355c) ─────────────────────────────────────────────
  // The worker sends the scene without Catastro when it misses the grace
  // window, then a `catastro-update` with only the buildings it changed. The
  // worker stays alive for that one message; anything that changes the area or
  // unmounts the map drops it (and terminates the worker).

  /** The worker still owed a late Catastro pass, and what it was asked for. */
  let lateCatastro: { worker: Worker; id: string; key: string; timer: ReturnType<typeof setTimeout> } | null = null
  /** settled() callers waiting for the late pass to land or be dropped. */
  const lateWaiters: Array<() => void> = []

  function setCatastroStatus(next: CatastroStatus | null | undefined): void {
    if (next === undefined || next === catastroStatus) return
    catastroStatus = next
    emitReport()
  }

  /** The host gave up on the late pass: a Catastro still pending is a timeout, said so. */
  function lateCatastroExpired(): void {
    if (catastroStatus === 'pending') setCatastroStatus('timeout')
    dropLateCatastro()
  }

  /** The worker that still owes the full city (city-source); the scene stands on what answered first. */
  let lateCity: { worker: Worker; key: string; timer: ReturnType<typeof setTimeout> } | null = null

  function dropLateCity(): void {
    if (!lateCity) return
    clearTimeout(lateCity.timer)
    const { worker } = lateCity
    lateCity = null
    if (lateCatastro?.worker !== worker) worker.terminate()
  }

  /** The full answer: the district is drawn again from it, the standing one staying until then. */
  function onFullCity(reply: Extract<BuildingsResponse, { type: 'done' }>, key: string): void {
    const here = placement ? siteKey(placement.lat, placement.lon) : null
    if (here !== key || !geoRoot || !buildingsEnabled || osmCache?.key !== key) return
    rememberCity(key, reply)
    osmFeatures = districtFeatures()
    void requestRebuild()
  }

  function dropLateCatastro(): void {
    if (!lateCatastro) return
    clearTimeout(lateCatastro.timer)
    if (lateCity?.worker !== lateCatastro.worker) lateCatastro.worker.terminate()
    lateCatastro = null
    const wake = lateWaiters.splice(0)
    for (const w of wake) w()
  }

  function onLateCatastro(update: CatastroUpdate): void {
    const late = lateCatastro
    const current = placement ? siteKey(placement.lat, placement.lon) : null
    const ok = !!late && lateUpdateApplies(update, {
      requestId: late.id, requestKey: late.key, currentKey: current, mounted: geoRoot !== null,
    }) && osmCache?.key === late.key
    // More of it is on the way: the worker stays, and is given time again.
    if (ok && update.more) {
      clearTimeout(late.timer)
      late.timer = setTimeout(lateCatastroExpired, LATE_CATASTRO_WAIT_MS)
    } else dropLateCatastro()
    if (!ok || !osmCache) return
    setCatastroStatus(update.catastroStatus)
    // Gardens, pools and walls belong to other layers than the houses.
    const gone = new Set(update.removed)
    const plots = update.upsert.some((f) => !LATE_KINDS.has(f.kind)) || osmCache.features.some((f) => gone.has(f.id) && !LATE_KINDS.has(f.kind))
    const changed = update.upsert.length > 0 || update.removed.length > 0
    osmCache = {
      ...osmCache,
      features: changed ? applyBuildingPatch(osmCache.features, update, PLOT_KINDS) : osmCache.features,
      counts: update.counts,
      overture: update.overture,
      sources: update.sources,
    }
    provenanceSources = osmCache.sources
    if (!changed || !buildingsEnabled || !osmFeatures || !geoRoot) return
    // With plots in it the district is drawn again, the standing one staying until then. Never
    // by stopping one half way: answers kept from an earlier visit come all at once, and each
    // would start it afresh over bare ground.
    if (plotsOwed) return
    if (plots && fullBuildRunning && !fullBuildPending && buildDebounce === null) { plotsOwed = true; return }
    osmFeatures = districtFeatures()
    if (plots) { void requestRebuild(); return }
    patchBuildingsLayer(update)
  }

  /**
   * Swap the changed buildings into the standing scene: only the building
   * layer is rebuilt (sliced, under the device budget, the old mesh disposed
   * by commitPhase), against the prelude already solved. A prelude that
   * cannot be patched (none yet, Shanghai park detail, a full build already
   * owed) falls back to the normal full rebuild.
   */
  function patchBuildingsLayer(update: CatastroUpdate): void {
    // A request now would stop the district half way and start all of it again:
    // the slower the cadastre or the machine, the more often. It waits instead.
    if (fullBuildRunning && !fullBuildPending && buildDebounce === null) { heldLate = joinUpdates(heldLate, update); return }
    const prelude = lastPrelude
    if (!prelude || prelude.parkDetails || fullBuildPending || buildDebounce !== null) {
      void requestRebuild()
      return
    }
    const present = new Set(prelude.features.map((f) => f.id))
    const suppress = suppressContext ? modelSuppressor() : null
    // The suppressor answers "draw this?": a late Catastro building over the
    // model's plan must stay out exactly like one from the first pass, and one
    // already standing that the update now places over the plan comes out.
    const admitted: typeof update.upsert = []
    const removed = [...update.removed]
    // With less ground than was asked for (a strip, a heavy model) the rest is the far city's.
    const here = osmFeatures && osmCache && osmFeatures.length < osmCache.features.length ? new Set(osmFeatures.map((f) => f.id)) : null
    for (const f of update.upsert) {
      if (here && !here.has(f.id)) continue
      const drawn = !suppress || keptFeatureIds.has(f.id) || suppress(f)
      if (drawn && (present.has(f.id) || (!hiddenFeatureIds.has(f.id) && withinReach(f)))) admitted.push(f)
      else if (!drawn && present.has(f.id)) removed.push(f.id)
    }
    prelude.features = applyBuildingPatch(prelude.features, { upsert: admitted, removed })
    // The tree layer is rebuilt too, which re-runs the seeding against the new
    // footprints and any late inventory trees (planting clearance) and disposes
    // the old meshes. Without it a late Catastro house stands inside the wood
    // that was planted before it arrived (T-364).
    void requestPartial(update.bcnTrees || admitted.length > 0 ? ['building', 'tree'] : ['building'])
  }

  function runBuildingsWorker(message: BuildingsRequest, lateKey?: string): Promise<BuildingsResponse> {
    return new Promise<BuildingsResponse>((resolve, reject) => {
      const worker = new Worker(
        new URL('../../workers/geo-buildings.worker.ts', import.meta.url),
        { type: 'module' },
      )
      let answered = false
      const finish = (fn: () => void): void => { clearTimeout(timer); fn(); worker.terminate() }
      const keepForCatastro = (data: Extract<BuildingsResponse, { type: 'done' }>): void => {
        dropLateCatastro()
        lateCatastro = {
          worker, id: message.id, key: lateKey!,
          timer: setTimeout(lateCatastroExpired, data.treesPending ? LATE_TREES_WAIT_MS : LATE_CATASTRO_WAIT_MS),
        }
      }
      const timer = setTimeout(
        () => finish(() => reject(new Error('buildings request timed out'))),
        BUILDINGS_TIMEOUT_MS,
      )
      worker.onmessage = (ev: MessageEvent<BuildingsWorkerMessage>): void => {
        const data = ev.data
        if (!data || data.id !== message.id) return
        if (data.type === 'catastro-update') {
          if (answered) onLateCatastro(data)
          return
        }
        const completes = data.type === 'done' && data.completes === true
        if (data.type === 'city-same' || completes) {
          if (lateCity?.worker !== worker || lateKey === undefined) return
          if (data.type !== 'done') { dropLateCity(); return }
          // Before letting go of it: it may still owe the cadastre of the full city.
          if (data.catastroPending && geoRoot) keepForCatastro(data)
          else if (lateCatastro?.worker === worker) dropLateCatastro()
          dropLateCity()
          onFullCity(data, lateKey)
          return
        }
        if (answered) return
        answered = true
        if (data.type === 'done' && (data.catastroPending || data.cityPending) && lateKey !== undefined && geoRoot) {
          // Keep this worker for the late pass; a newer one supersedes it.
          clearTimeout(timer)
          dropLateCity()
          if (data.cityPending) lateCity = { worker, key: lateKey, timer: setTimeout(dropLateCity, LATE_CITY_WAIT_MS) }
          if (data.catastroPending) keepForCatastro(data)
          else dropLateCatastro()
          resolve(data)
          return
        }
        finish(() => resolve(data))
      }
      worker.onerror = (e): void => {
        // After the reply only the late pass can fail: the scene stands without it.
        if (answered) { if (lateCity?.worker === worker) dropLateCity(); if (lateCatastro?.worker === worker) dropLateCatastro(); return }
        finish(() => reject(new Error(e.message || 'buildings worker error')))
      }
      worker.postMessage(message)
    })
  }

  function teardownTerrain(opts: { reseat?: boolean } = {}): Promise<number> | undefined {
    terrainToken++
    if (terrainRebuildTimer !== null) { clearTimeout(terrainRebuildTimer); terrainRebuildTimer = null }
    if (!terrain) return undefined
    terrain.dispose()
    terrain = null
    laidGround = null
    repaintWater()
    applyMapLevel()
    engine?.setHole(null) // restore the full flat basemap
    // The pit walls stood on the relief that just went away.
    if (engine) applySubsurface()
    // The cached prelude samples the patch just disposed; a partial build must
    // never reuse it.
    lastPrelude = null
    // Buildings were sitting on that terrain; drop them back to the plane.
    return opts.reseat === false ? undefined : reseatBuildings()
  }

  // ── Moving trains ──────────────────────────────────────────────────────────

  function setTrainScene(city: ScenePrelude, features: OsmFeature[], under: boolean, depths?: NonNullable<ReturnType<UnderView['depths']>>): void {
    if (!trains || !geoRoot) return
    const { mToN } = groundFrameFor(city.opts), root = geoRoot
    root.updateMatrixWorld()
    trains.setScene(features, city.opts, under, sceneRails.map((r) => ({ ways: r.ways, carM: r.carM, z: root.worldToLocal(new THREE.Vector3(root.position.x, r.y, root.position.z)).z / mToN })), depths)
  }

  /** One frame of them: on the rails of the last city that was finished. */
  function runTrains(): void {
    if (!trains || !geoRoot) return
    const under = subsurfaceMode !== 'surface'
    // Below, they run in the tunnels that are drawn, and so wait for them.
    const depths = subsurfaceMode === 'under' ? underView?.depths() ?? null : null
    const waits = subsurfaceMode === 'under' && !depths && trainsOn === lastPrelude
    if (districtShown || lastPrelude) railsFirst = null
    if (railsFirst && sceneRails.length > 0 && subsurfaceMode !== 'under' && (trainsOn !== railsFirst || trainsBaseY !== geoRoot.position.y)) {
      trainsOn = railsFirst; trainsFirst = true; trainsBaseY = geoRoot.position.y
      setTrainScene(railsFirst, trainFeatures(railsFirst.features.filter(isTrainTunnel)), under)
    }
    if (lastPrelude?.verticalSolved && !waits && (lastPrelude !== trainsOn || trainsFirst || under !== trainsUnder || depths !== trainsDepths || (sceneRails.length > 0 && trainsBaseY !== geoRoot.position.y))) {
      trainsOn = lastPrelude; trainsFirst = false; trainsUnder = under; trainsDepths = depths; trainsBaseY = geoRoot.position.y
      setTrainScene(lastPrelude, trainFeatures(lastPrelude.features), under, depths ?? undefined)
      showParkedTrains(false)
    }
    const root = cityOut && underView ? underView.root : geoRoot
    if (trains.group.parent !== root) root.add(trains.group)
    trains.group.visible = trainsOn !== null && (layerVisibility.rail || cityOut)
    trains.setNight(cityOut ? 1 : mapLook ? currentLight()?.windowGlow ?? 0 : 0)
    trains.update(Date.now(), ctx.getCameraPose?.().position ?? null)
  }

  /** The model of a station takes the mapped rails off the map; a scene that gives their height still runs trains on them. */
  function trainFeatures(shown: OsmFeature[]): OsmFeature[] {
    if (sceneRails.length === 0 || !osmCache) return shown
    const there = new Set(shown.map((f) => f.id)), given = new Set(sceneRails.flatMap((r) => r.ways))
    return [...shown, ...osmCache.features.filter((f) => !there.has(f.id) && !hiddenFeatureIds.has(f.id)
      && given.has(f.id.replace(/:\d+$/, '')))]
  }

  /** The ones that stand about for scenery would be run through. */
  function showParkedTrains(on: boolean): void {
    geoRoot?.traverse((o) => { if (o.name.startsWith('osm-train')) o.visible = on })
  }

  function dropTrains(): void {
    trains?.dispose()
    trains = null; trainsOn = null
    showParkedTrains(true)
  }

  // ── Subsurface view ────────────────────────────────────────────────────────

  /** The buildings seen through, each with the shape that keeps its far walls out. */
  const xraySkins = new Map<THREE.Mesh, { depth: THREE.Mesh; order: number; of: THREE.Material | THREE.Material[] }>()

  /** Put every surface the view touched back, and take the pit away. */
  function clearSubsurface(): void {
    for (const [mesh, s] of xraySkins) { mesh.renderOrder = s.order; s.depth.removeFromParent() }
    xraySkins.clear()
    for (const [m, st] of subsurfaceSaved) restoreMaterial(m, st)
    subsurfaceSaved = new Map()
    subsurfacePlanes = null
    undergroundRun++
    if (undergroundLayer) {
      disposeUndergroundLayer(undergroundLayer)
      undergroundLayer = null
      undergroundCb?.(null)
    }
    undergroundFor = null
    if (pitMesh) {
      pitMesh.removeFromParent()
      pitMesh.geometry.dispose()
      for (const m of pitMesh.material as THREE.Material[]) m.dispose()
      pitMesh = null
    }
  }

  /**
   * Bring every map surface not yet in the view into it. Runs on a mode change
   * and every few frames after, because the map never stops changing under
   * the view: tiles stream in, layers rebuild, the terrain swaps material.
   * Restore keys off the same map, so a surface is never faded twice.
   */
  function sweepSubsurface(): void {
    if (!geoRoot) return
    if (markersEnabled && osmFeatures !== markersFor) buildMarkers()
    if (subsurfaceMode === 'surface') return
    sweepLevelCut()
    if (subsurfaceMode === 'under') { sweepUnder(); return }
    if (osmFeatures && osmFeatures !== undergroundFor) buildUnderground()
    const names: string[] = [], xray = subsurfaceMode === 'xray', bodies: THREE.Mesh[] = []
    const visit = (obj: THREE.Object3D): void => {
      if (obj === pitMesh || obj.userData.subsurfaceOwned) return
      if (obj !== geoRoot) names.push(obj.name)
      const mesh = obj as THREE.Mesh, mat = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (mat) {
        const role = xray ? xrayRole(names) : 'ground'
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          if (subsurfaceSaved.has(m) || m.userData.subsurfaceOwned) continue
          const st = saveMaterial(m, subsurfaceMode)
          if (applySubsurfaceMode(m, subsurfaceMode, subsurfacePlanes, role)) subsurfaceSaved.set(m, st)
        }
        if (role === 'body' && mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh) bodies.push(mesh)
      }
      for (const c of obj.children) visit(c)
      if (obj !== geoRoot) names.pop()
    }
    visit(geoRoot)
    // A district laid again leaves its old buildings behind.
    for (const [mesh, s] of xraySkins) { let up: THREE.Object3D | null = mesh; while (up && up !== geoRoot) up = up.parent; if (!up) { s.depth.removeFromParent(); xraySkins.delete(mesh) } }
    for (const mesh of bodies) {
      const had = xraySkins.get(mesh)
      if (had && had.depth.geometry === mesh.geometry && had.of === mesh.material) continue
      if (had) had.depth.removeFromParent()
      const depth = xrayDepthOf(mesh)
      xraySkins.set(mesh, { depth, order: had?.order ?? mesh.renderOrder, of: mesh.material })
      mesh.renderOrder = XRAY_BODY_ORDER
      mesh.add(depth)
    }
  }

  /** The view below the street, made the first time somebody goes down. */
  async function goUnder(): Promise<void> {
    if (underView) { underView.enter(); sweepUnder(); return }
    if (underAsked) return
    underAsked = true
    const { createUnderView } = await import('./underworld/under-view').finally(() => { underAsked = false })
    if (disposed || !engine || subsurfaceMode !== 'under') return
    underView = createUnderView({
      scene: ctx.scene, renderer: ctx.renderer, camera: () => ctx.getActiveCamera(), controls: ctx.controls, keyLight: ctx.keyLight,
      cityRoot: () => geoRoot, model: buriedModel, trains: () => trains,
      relight: () => { applyLook(); applyBackdrop() },
      fill: scaleFillLights,
    })
    underCb?.(underView)
    underView.enter()
    sweepUnder()
  }

  /** Built again when the city, the ground or the model it stands round is another one. */
  function sweepUnder(): void {
    if (!underView || !geoRoot || !placement) return
    const ready = lastPrelude?.verticalSolved && osmFeatures ? lastPrelude : null
    if (!ready && buildingsEnabled) return
    const of = [ready, osmFeatures, terrain, terrainExaggeration, modelGrounds, sceneRails]
    if (of.length === underOf.length && of.every((x, i) => x === underOf[i])) return
    underOf = of
    const opts: LayerMeshOptions = ready?.opts ?? lastLayerOpts ?? { anchorLat: placement.lat, anchorLon: placement.lon }
    const { mToN } = groundFrameFor(opts), root = geoRoot, tmp = new THREE.Vector3(), b = ctx.getActiveModelBounds()
    const taken = b && modelGrounds.length > 0 ? takenBelow(cutPlan(b, ctx.getModelFootprints?.() ?? null)) : null
    root.updateWorldMatrix(true, false)
    const own = (f: OsmFeature): boolean => !f.vertical?.carPark
    void underView.build({
      features: (osmFeatures ?? []).filter(own), railFeatures: ready ? trainFeatures(ready.features).filter(own) : [], opts,
      given: sceneRails.map((r) => ({ ways: r.ways, carM: r.carM, z: root.worldToLocal(new THREE.Vector3(root.position.x, r.y, root.position.z)).z / mToN })),
      ...(taken ? { skip: (nx: number, ny: number): boolean => { const w = root.localToWorld(tmp.set(nx, ny, 0)); return taken(w.x, w.z) } } : {}),
    }).catch((err: unknown) => { console.warn('[geo] view under the street:', err) })
  }

  /** A shown model that lies under the street, as the place to go down to. */
  function buriedModel(): { name?: string; box: THREE.Box3; groundY: number } | null {
    for (const f of ctx.getModelFragments?.() ?? []) {
      if (!f.object.visible || f.object.parent?.visible === false) continue
      const box = bodyBox(f), g = api.groundHeightAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2)
      if (g !== null && !box.isEmpty() && (g - box.min.y) / Math.max(box.max.y - box.min.y, 1e-3) > 0.6 && g - box.min.y > 3) return { box, groundY: g }
    }
    return null
  }

  /**
   * The OSM tunnels, metro lines and platforms, at estimated depth. Nothing is
   * drawn inside the model's plan (plus the cut margin): where there is an IFC
   * of the tunnel or the station, the IFC is the truth.
   */
  function buildUnderground(): void {
    if (undergroundLayer) disposeUndergroundLayer(undergroundLayer)
    undergroundLayer = null
    undergroundFor = osmFeatures
    const frame = lastLayerOpts ? groundFrameFor(lastLayerOpts) : bareGroundFrame()
    if (!geoRoot || !osmFeatures || !frame) { undergroundCb?.(null); return }
    const b = ctx.getActiveModelBounds()
    const taken = b ? takenBelow(cutPlan(b, ctx.getModelFootprints?.() ?? null)) : null
    geoRoot.updateWorldMatrix(true, false)
    const tmp = new THREE.Vector3()
    const skip = taken
      ? (nx: number, ny: number): boolean => {
          const w = geoRoot!.localToWorld(tmp.set(nx, ny, 0))
          return taken(w.x, w.z)
        }
      : undefined
    const focus = lastLayerOpts?.anchorLon !== undefined ? latLonToNormalized(lastLayerOpts.anchorLat, lastLayerOpts.anchorLon) : undefined
    // A car park's own ways lie with its floors (basement-floors), not at the depth of a road tunnel.
    // In slices: a large interchange took over a second to solve in one piece.
    const run = ++undergroundRun, asked = osmFeatures
    if (undergroundParts?.of !== asked) undergroundParts = { of: asked, features: asked.filter((f) => !f.vertical?.carPark) }
    void buildUndergroundLayerSliced(undergroundParts.features, { frame, skip, focus, vertical: lastLayerOpts?.vertical }, { alive: () => run === undergroundRun }).then((built) => {
      if (built === undefined) return
      if (run !== undergroundRun || !geoRoot || subsurfaceMode === 'surface') { if (built) disposeUndergroundLayer(built.object); return }
      showUnderground(built, frame, skip)
    }).catch((err: unknown) => { console.warn('[geo] underground layer:', err) })
  }

  function showUnderground(
    built: UndergroundLayer | null, frame: GroundFrame, skip: ((nx: number, ny: number) => boolean) | undefined,
  ): void {
    if (!geoRoot || !osmFeatures) return
    const floors = buildBasementFloors(osmFeatures, { frame, skip, vertical: lastLayerOpts?.vertical })
    if (!built && !floors) { undergroundCb?.(null); return }
    undergroundLayer = built?.object ?? new THREE.Group()
    if (floors) undergroundLayer.add(floors)
    // In an open pit a sign stands where it is; through a see-through ground it shows over all.
    if (subsurfaceMode === 'cut') undergroundLayer.traverse((o) => { if ((o as THREE.Sprite).isSprite) (o as THREE.Sprite).material.depthTest = true })
    undergroundLayer.visible = mappedTunnels
    geoRoot.add(undergroundLayer)
    undergroundCb?.(built ? { ...built.counts, levels: levelKeys(built.stations) } : null)
  }

  function clearMarkers(): void {
    for (const o of markerObjs) {
      o.removeFromParent()
      const l = o as THREE.LineSegments
      l.geometry?.dispose()
      ;(l.material as THREE.Material | undefined)?.dispose()
    }
    markerObjs = []
    markersFor = undefined
  }

  /** The "from above" marks: the buried model's outline and the OSM traces. */
  function buildMarkers(): void {
    clearMarkers()
    if (!markersEnabled || !geoRoot) return
    markersFor = osmFeatures
    // Below, the view has its own street and its own tunnels.
    if (subsurfaceMode === 'under') return
    const b = ctx.getActiveModelBounds()
    const footprints = ctx.getModelFootprints?.() ?? (ctx.getActiveModelFootprint?.() ? [ctx.getActiveModelFootprint!()!] : null)
    // A road that goes into its own tunnel, or lies on the ground, is seen where it is: it needs no line over it.
    const plain = modelGrounds.length > 0 && modelGrounds.every(({ ground: g }) => g.rings.some((r) => (r.by === 'ramp' || r.by === 'floor') && r.areaM2 > 200))
    // Nor does a tunnel with the ground open round it, and the bores of the map beside it wait to be asked for.
    const bare = plain || (subsurfaceMode !== 'surface' && modelGrounds.length > 0 && modelGrounds.every(({ kind }) => kind === 'tunnel'))
    const body = bodyBounds(), burial = body && !bare ? assessBurial(body, (x, z) => api.groundHeightAt(x, z)) : null
    if (b && burial?.buried) {
      const rings = footprints && footprints.length > 0 ? footprints : [[
        { x: b.center.x - b.size.x / 2, z: b.center.z - b.size.z / 2 },
        { x: b.center.x + b.size.x / 2, z: b.center.z - b.size.z / 2 },
        { x: b.center.x + b.size.x / 2, z: b.center.z + b.size.z / 2 },
        { x: b.center.x - b.size.x / 2, z: b.center.z + b.size.z / 2 },
      ]]
      const outline = buildSurfaceOutline(rings, (x, z) => api.groundHeightAt(x, z), geoRoot.position.y)
      if (outline) { ctx.scene.add(outline); markerObjs.push(outline); outline.visible = mappedTunnels }
    }
    // Below ground, or with a buried model, what runs beside it is the point.
    if ((subsurfaceMode === 'surface' || bare) && !burial?.buried && !tracesAsked) return
    const frame = lastLayerOpts ? groundFrameFor(lastLayerOpts) : bareGroundFrame()
    if (osmFeatures && frame) {
      const taken = b ? takenBelow(cutPlan(b, footprints)) : null
      geoRoot.updateWorldMatrix(true, false)
      const tmp = new THREE.Vector3()
      const skip = taken
        ? (nx: number, ny: number): boolean => {
            const w = geoRoot!.localToWorld(tmp.set(nx, ny, 0))
            return taken(w.x, w.z)
          }
        : undefined
      const traces = buildUndergroundTraces(osmFeatures, { frame, skip })
      if (traces) { geoRoot.add(traces); markerObjs.push(traces); traces.visible = mappedTunnels }
    }
  }

  /** The lines of the map that the model draws itself: in the pit all of them, else under its own plan. */
  function takenBelow(rect: CutPlan): (x: number, z: number) => boolean {
    if (subsurfaceMode === 'cut' || modelGrounds.length === 0) return (x, z) => inCut(rect, x, z)
    return (x, z) => modelGrounds.some((m) => m.ground.below.some((ring) => insideRing({ x, y: z }, ring)))
  }

  /** One measured model: its own box, turned as it is. Several: the box round them all. */
  function cutPlan(b: NonNullable<ReturnType<GeoSystemContext['getActiveModelBounds']>>, footprints: Array<Array<{ x: number; z: number }>> | null): CutPlan {
    // A second model without an opening of its own in the ground, a station beside its entrance, counts as well.
    return modelGrounds.length === 1 && (footprints?.length ?? 1) <= modelGrounds[0].ids.length ? cutAround(modelGrounds[0].ground.box) : cutRect(b, footprints)
  }

  // ── The ground cut by a section plane (section-ground) ──
  function boxOf(model: unknown): THREE.Box3 { return (model as { box: THREE.Box3 }).box }
  const BELOW_STREET = new Set(['osm-road-below', 'osm-rail-below'])
  const PROFILE_REACH_M = 300

  function updateSectionGround(glow: number): void {
    const asked = ctx.getSectionCuts?.()
    // A pit has its own walls, and a see-through ground has no face.
    if (!geoRoot || !asked || asked.cuts.length === 0 || subsurfaceMode !== 'surface') { sectionGround.clear(); holdBehind([]); return }
    const models = (ctx.getModelFragments?.() ?? []).filter((f) => f.object.visible)
    const round = (b: THREE.Box3): string => [...b.min.toArray(), ...b.max.toArray()].map((n) => n.toFixed(1)).join()
    let meshes = 0
    for (const o of geoRoot.children) if (o.visible) { meshes += o.id; for (const c of o.children) meshes += c.id }
    const p = geoRoot.position
    const key = [terrain ? 1 : 0, terrainExaggeration, p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2), geoRoot.rotation.y.toFixed(4), meshes, modelGroundMesh?.id ?? 0, ...models.map((f) => `${f.id}:${round(boxOf(f.model))}`)].join()
    const v = (q: { x: number; y: number; z: number }): THREE.Vector3 => new THREE.Vector3(q.x, q.y, q.z)
    const cuts = asked.cuts.map((c) => ({ point: v(c.point), normal: v(c.normal).normalize() }))
    sectionGround.update(cuts, key, { glow, cap: asked.cap })
    holdBehind(cuts.filter((c) => Math.abs(c.normal.y) <= 0.02))
  }

  /** The earth walls round a model's openings end behind the drawn face, or their edge shows on it as a line. */
  function holdBehind(cuts: ReadonlyArray<{ point: THREE.Vector3; normal: THREE.Vector3 }>): void {
    modelGroundMesh?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined
      if (!m || (o.name !== 'model-ground-earth' && o.name !== 'model-ground-hill') || (cuts.length === 0 && !m.clippingPlanes)) return
      if ((m.clippingPlanes?.length ?? 0) !== cuts.length) m.needsUpdate = true
      m.clippingPlanes = cuts.length === 0 ? null : cuts.map((c) => new THREE.Plane().setFromNormalAndCoplanarPoint(c.normal, c.point.clone().addScaledVector(c.normal, 0.06)))
    })
  }

  function sectionFocus(): { x: number; z: number; low: number } {
    const all = new THREE.Box3()
    for (const f of ctx.getModelFragments?.() ?? []) if (f.object.visible) all.union(boxOf(f.model))
    if (all.isEmpty()) return { x: 0, z: 0, low: geoRoot?.position.y ?? 0 }
    return { x: (all.min.x + all.max.x) / 2, z: (all.min.z + all.max.z) / 2, low: Math.min(all.min.y, geoRoot?.position.y ?? 0) }
  }

  /** The street as drawn along a plane: the relief, the asphalt on it, and the carriageway where the ground is open. */
  function streetProfile(f: CutFrame): (s: number) => number {
    const road: number[] = [], lid: number[] = [], below: number[][] = [[], [], [], []]
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(f.normal, f.origin), box = new THREE.Box3()
    geoRoot?.updateMatrixWorld()
    geoRoot?.traverse((o) => {
      const mesh = o as THREE.Mesh
      const kind = o.name === 'osm-road' ? road : o.name === GROUND_LID ? lid : BELOW_STREET.has(o.name) ? below : null
      // A mesh may have let go of its points once they were on the card: nothing to read there.
      if (!kind || !mesh.isMesh || !(mesh.geometry?.attributes.position as THREE.BufferAttribute | undefined)?.array?.length) return
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld).expandByScalar(3)
      if (!plane.intersectsBox(box)) return
      const cross = (into: number[], inward: number): void => {
        const found = crossings(mesh.geometry.attributes.position, mesh.geometry.index, mesh.matrixWorld, f, inward)
        for (let i = 0; i + 3 < found.length; i += 4) if (Math.abs(found[i]) < PROFILE_REACH_M) into.push(found[i], found[i + 1], found[i + 2], found[i + 3])
      }
      // At the wall of a trench the road begins a step further in.
      if (kind === below) [0, 1, 2.5, 5].forEach((inward, i) => cross(below[i], inward))
      else cross(kind as number[], 0)
    })
    const known = new Map<number, number>()
    return (s) => {
      const had = known.get(s)
      if (had !== undefined) return had
      const x = f.origin.x + f.along.x * s, z = f.origin.z + f.along.z * s
      const ground = api.groundHeightAt(x, z) ?? geoRoot?.position.y ?? 0
      let top = ground
      if (Math.abs(s) < PROFILE_REACH_M) {
        const asphalt = heightAt(road, s)
        if (asphalt !== null && asphalt > ground && asphalt < ground + 0.6) top = asphalt
        if (heightAt(lid, s) !== null) {
          const floor = below.map((b) => heightAt(b, s)).find((y) => y !== null)
          if (floor !== undefined && floor !== null && floor < ground) top = floor
        }
      }
      known.set(s, top)
      return top
    }
  }

  /** The lids over the models' openings, where they cross a plane. */
  function lidsAcross(f: CutFrame): number[] {
    const out: number[] = []
    modelGroundMesh?.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || mesh.name !== `${GROUND_LID}-model`) return
      mesh.updateWorldMatrix(true, false)
      for (const v of crossings(mesh.geometry.attributes.position, mesh.geometry.index, mesh.matrixWorld, f)) out.push(v)
    })
    return out
  }

  /** Only the models that go under the street: the others need no hole and are not asked. */
  async function sectionsInGround(f: CutFrame): Promise<SheetSection[]> {
    const out: SheetSection[] = [], plane = new THREE.Plane().setFromNormalAndCoplanarPoint(f.normal, f.origin)
    for (const m of ctx.getModelFragments?.() ?? []) {
      const box = boxOf(m.model)
      if (!m.object.visible || !plane.intersectsBox(box)) continue
      const g = api.groundHeightAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2)
      if (g === null || box.min.y > g - 0.5) continue
      m.object.updateWorldMatrix(true, false)
      const matrix = m.object.matrixWorld.clone()
      const model = m.model as unknown as SectionedModel & { getSection(p: THREE.Plane, ids?: number[]): Promise<{ buffer: Float32Array; index: number; fillsIndices: number[] }> }
      try {
        const ids = await standingInGround(model), local = plane.clone().applyMatrix4(matrix.clone().invert())
        out.push(sheetOf(await model.getSection(local, ids), matrix, f))
        for (const part of await putInGround(model)) out.push({ ...sheetOf(await model.getSection(local, part.ids), matrix, f), colour: part.colour })
      } catch (err) { log.warn('section of a model for the ground:', err) }
    }
    return out
  }

  // ── A model cut at one of its storeys ──
  let levelCut: THREE.Plane | null = null
  const levelClipped = new Map<THREE.Material, THREE.Plane[] | null>()
  function clearLevelCut(): void {
    for (const [m, planes] of levelClipped) { m.clippingPlanes = planes; m.needsUpdate = true }
    levelClipped.clear()
  }
  /** Only the model: the city stays whole round the pit. */
  function sweepLevelCut(): void {
    if (!levelCut || (subsurfaceMode !== 'cut' && subsurfaceMode !== 'under')) return
    for (const f of ctx.getModelFragments?.() ?? []) f.object.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
      for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        if (levelClipped.has(m)) continue
        levelClipped.set(m, m.clippingPlanes)
        m.clippingPlanes = [...(m.clippingPlanes ?? []), levelCut!]
        m.needsUpdate = true
      }
    })
  }

  function applySubsurface(): void {
    clearSubsurface()
    clearLevelCut()
    ctx.controls.maxPolarAngle = maxPolarFor(subsurfaceMode)
    buildMarkers()
    if (modelGroundMesh) modelGroundMesh.visible = subsurfaceMode === 'surface'
    if (subsurfaceMode !== 'under') underView?.leave()
    if (subsurfaceMode === 'surface') return
    if (subsurfaceMode === 'under') { void goUnder(); return }
    if (subsurfaceMode === 'cut') {
      const b = ctx.getActiveModelBounds()
      if (b) {
        const rect = cutPlan(b, ctx.getModelFootprints?.() ?? (ctx.getActiveModelFootprint?.() ? [ctx.getActiveModelFootprint!()!] : null))
        subsurfacePlanes = cutPlanes(rect)
        const floorY = b.center.y - b.size.y / 2 - 1
        const geo = buildPitWalls(rect, floorY, (x, z) => api.groundHeightAt(x, z), geoRoot?.position.y ?? 0)
        pitMesh = new THREE.Mesh(geo, pitMaterial())
        pitMesh.name = 'subsurface-pit'
        ctx.scene.add(pitMesh)
      }
    }
    subsurfaceFrames = 0
    sweepSubsurface()
  }

  /**
   * World-space clipping planes for the flat-basemap hole under the terrain
   * patch (outward normals + clipIntersection — see basemap-engine). The rect
   * is inset by the patch edge fade so the faded terrain rim overlaps flat
   * tiles instead of a void.
   */
  function computeHolePlanes(): THREE.Plane[] | null {
    if (!terrain || !geoRoot) return null
    const c = tileNormalizedCenter(terrain.centerTx, terrain.centerTy, terrain.zoom)
    const half = ((c.size * 3) / 2) * (1 - TERRAIN_EDGE_FADE)
    geoRoot.updateMatrixWorld(true)
    const m = geoRoot.matrixWorld
    const mk = (nx: number, ny: number, px: number, py: number): THREE.Plane =>
      new THREE.Plane()
        .setFromNormalAndCoplanarPoint(new THREE.Vector3(nx, ny, 0), new THREE.Vector3(px, py, 0))
        .applyMatrix4(m)
    return [
      mk(1, 0, c.nx + half, c.ny),
      mk(-1, 0, c.nx - half, c.ny),
      mk(0, 1, c.nx, c.ny + half),
      mk(0, -1, c.nx, c.ny - half),
    ]
  }

  /**
   * Stand the flat map at the level the relief's rim eases onto.
   *
   * The flat tiles are drawn at the ANCHOR's elevation, which is right while
   * there is no relief and arbitrary once there is: a site on a hill had the
   * rest of its city floating at the hill's height, with a band of sky between
   * the two. The patch knows the level of its own edge (`rimDatumM`, see the
   * rim in geo-terrain); the map goes there, scaled like the relief itself.
   * Zero — exactly where it always was — on the flat map and on level ground.
   */
  function applyMapLevel(): void {
    if (!engine) return
    const t = terrain
    showMountains(t?.coarse ?? null, t?.mountain ?? null, placement ? metresToNormalized(placement.lat) : 1)
    // WP2: with the city's coarse relief the tiles are lifted point by point
    // (tile-displace) around the anchor plane, and only scaled like the relief.
    if (t?.coarse && placement) {
      engine.group.position.z = 0
      engine.group.scale.z = terrainExaggeration
      engine.setRelief({
        dem: t.coarse, anchorM: t.anchorElevation, metresToN: metresToNormalized(placement.lat),
        lodDatumM: Number.isFinite(t.rimDatumM) ? t.rimDatumM : t.anchorElevation,
        ground: laidGround,
      })
      return
    }
    engine.setRelief(null)
    engine.group.scale.z = 1
    engine.group.position.z = t && placement && Number.isFinite(t.rimDatumM)
      ? (t.rimDatumM - t.anchorElevation) * metresToNormalized(placement.lat) * terrainExaggeration
      : 0
  }

  function scheduleTerrainRebuild(): void {
    if (terrainRebuildTimer !== null) clearTimeout(terrainRebuildTimer)
    terrainRebuildTimer = setTimeout(() => {
      terrainRebuildTimer = null
      if (!terrain || !engine) return
      teardownTerrain()
      void api.setTerrain(true)
    }, 800)
  }

  /**
   * Which OSM feature is under the cursor, whole. The neighbourhood is a few merged
   * meshes, which costs the ability to tell what was clicked; the runs each one
   * carries (district-pick) hand it back.
   */
  function featureById(id: string | null): OsmFeature | null {
    return id === null ? null : osmFeatures?.find((x) => x.id === id) ?? null
  }

  function pickFeatureAt(clientX: number, clientY: number, withTrees = false): OsmFeature | null {
    if (!osmFeatures || cityOut) return null
    const rect = ctx.renderer.domElement.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    const camera = ctx.getActiveCamera() as THREE.PerspectiveCamera
    raycaster.setFromCamera(ndc, camera)

    let building: OsmFeature | null = null
    let buildingDepth = Infinity
    if (buildingsMesh) {
      const hit = raycaster.intersectObject(buildingsMesh, true)[0]
      building = hit ? featureById(featureOfFace(hit.object, hit.faceIndex)) : null
      if (building) buildingDepth = hit.distance
    }
    // A raised station is a mesh of its own (elevated-station), with its ranges on it.
    const station = geoRoot?.getObjectByName('osm-raised-station')
    if (station) {
      const hit = raycaster.intersectObject(station, true)[0]
      const f = hit && hit.distance < buildingDepth ? featureById(featureOfFace(hit.object, hit.faceIndex)) : null
      if (f) { building = f; buildingDepth = hit.distance }
    }
    // Trees only on a click: hover runs per pointermove and stays a raycast.
    if (!withTrees) return building
    return pickTreeAt(clientX - rect.left, clientY - rect.top, rect, camera, buildingDepth) ?? building
  }

  /**
   * Trees (OSM and seeded) in screen space — see point-pick.ts. Only when the
   * tree layer is drawn, and only trees nearer than the building under the
   * cursor, so a crown in front of a facade wins and one behind it does not.
   */
  function pickTreeAt(
    x: number, y: number, rect: DOMRect, camera: THREE.Camera, maxDepth: number,
  ): OsmFeature | null {
    if (!geoRoot || !layerStats.has('tree')) return null
    const frame = lastLayerOpts ? groundFrameFor(lastLayerOpts) : bareGroundFrame()
    if (!frame) return null
    const trees = sceneProvenance().features.filter((f) => f.kind === 'tree' && f.point)
    if (trees.length === 0) return null
    const crownZ = frame.mToN * 3
    const v = new THREE.Vector3()
    const camPos = camera.getWorldPosition(new THREE.Vector3())
    const i = nearestScreenPoint(trees, (f) => {
      const n = latLonToNormalized(f.point!.lat, f.point!.lon)
      v.set(n.nx, n.ny, frame.groundZ(n.nx, n.ny) + crownZ)
      geoRoot!.localToWorld(v)
      const depth = v.distanceTo(camPos)
      v.project(camera)
      if (v.z < -1 || v.z > 1) return null
      return { x: (v.x + 1) / 2 * rect.width, y: (1 - v.y) / 2 * rect.height, depth }
    }, x, y, 12, maxDepth)
    return i >= 0 ? trees[i] : null
  }

  function pickBuilding(clientX: number, clientY: number): ContextHover | null {
    const f = pickFeatureAt(clientX, clientY)
    // Hover stays quiet for anonymous blocks rather than labelling every one
    // of them "Building". A CLICK is different — see pickContextFeature.
    if (!f?.name && !f?.label) return null
    return { name: f!.name, label: f!.label, x: clientX, y: clientY }
  }

  function intersectGround(clientX: number, clientY: number): THREE.Vector3 | null {
    if (!geoRoot) return null
    const rect = ctx.renderer.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycaster.setFromCamera(ndc, ctx.getActiveCamera() as THREE.PerspectiveCamera | THREE.OrthographicCamera)
    // Mathematical plane at the map's ground Y — immune to tile LOD churn (§4.7).
    groundPlane.set(new THREE.Vector3(0, 1, 0), -geoRoot.position.y)
    return raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3())
  }

  function takeSnapshot(): EnvSnapshot {
    const fog = ctx.scene.fog instanceof THREE.Fog ? ctx.scene.fog : null
    const pose = ctx.getCameraPose?.()
    return {
      perspNear: ctx.perspCamera.near,
      perspFar: ctx.perspCamera.far,
      orthoNear: ctx.orthoCamera.near,
      orthoFar: ctx.orthoCamera.far,
      fogNear: fog?.near ?? 0,
      fogFar: fog?.far ?? 0,
      maxDistance: ctx.controls.maxDistance,
      maxPolarAngle: ctx.controls.maxPolarAngle,
      gridVisible: ctx.getGridVisible(),
      environment: ctx.scene.environment,
      keyLightPos: ctx.keyLight ? ctx.keyLight.position.clone() : null,
      shadowFrustum: ctx.keyLight
        ? (() => {
            const c = ctx.keyLight.shadow.camera
            return { left: c.left, right: c.right, top: c.top, bottom: c.bottom, far: c.far, normalBias: ctx.keyLight.shadow.normalBias, radius: ctx.keyLight.shadow.radius }
          })()
        : null,
      cameraPos: pose?.position ?? ctx.controls.getPosition(new THREE.Vector3()),
      cameraTarget: pose?.target ?? ctx.controls.getTarget(new THREE.Vector3()),
      keyColor: ctx.keyLight ? ctx.keyLight.color.clone() : null,
      keyIntensity: ctx.keyLight?.intensity ?? 0,
      exposure: ctx.renderer.toneMappingExposure,
      fogColor: fog ? fog.color.clone() : null,
      background: ctx.scene.background,
    }
  }

  function restoreSnapshot(): void {
    if (!snapshot) return
    ctx.perspCamera.near = snapshot.perspNear
    ctx.perspCamera.far = snapshot.perspFar
    ctx.perspCamera.updateProjectionMatrix()
    ctx.orthoCamera.near = snapshot.orthoNear
    ctx.orthoCamera.far = snapshot.orthoFar
    ctx.orthoCamera.updateProjectionMatrix()
    const fog = ctx.scene.fog
    if (fog instanceof THREE.Fog) {
      fog.near = snapshot.fogNear
      fog.far = snapshot.fogFar
    }
    ctx.controls.maxDistance = snapshot.maxDistance
    ctx.controls.maxPolarAngle = snapshot.maxPolarAngle
    ctx.setGridVisible(snapshot.gridVisible)
    ctx.scene.environment = snapshot.environment
    if (ctx.keyLight && snapshot.keyLightPos) ctx.keyLight.position.copy(snapshot.keyLightPos)
    if (ctx.keyLight && snapshot.keyColor) {
      ctx.keyLight.color.copy(snapshot.keyColor)
      ctx.keyLight.intensity = snapshot.keyIntensity
    }
    ctx.renderer.toneMappingExposure = snapshot.exposure
    if (fog instanceof THREE.Fog && snapshot.fogColor) fog.color.copy(snapshot.fogColor)
    ctx.scene.background = snapshot.background
    restoreFillLights()
    skyBackdrop?.dispose()
    skyBackdrop = null
    nightSky?.dispose()
    nightSky = null
    sunCascade?.dispose()
    sunCascade = null
    if (ctx.keyLight && snapshot.shadowFrustum) {
      const c = ctx.keyLight.shadow.camera
      const s = snapshot.shadowFrustum
      c.left = s.left; c.right = s.right; c.top = s.top; c.bottom = s.bottom; c.far = s.far
      ctx.keyLight.shadow.normalBias = s.normalBias
      ctx.keyLight.shadow.radius = s.radius
      c.updateProjectionMatrix()
    }
    void ctx.controls.setLookAt(
      snapshot.cameraPos.x, snapshot.cameraPos.y, snapshot.cameraPos.z,
      snapshot.cameraTarget.x, snapshot.cameraTarget.y, snapshot.cameraTarget.z,
      true,
    )
    snapshot = null
  }

  /** Metres from the eye down to the water under it; Infinity where there is none. Asked again only after a step. */
  const lastWater = { x: NaN, z: NaN, opts: null as LayerMeshOptions | null, y: null as number | null }
  function heightOverWater(eye: THREE.Vector3): number {
    const opts = lastLayerOpts
    if (!opts?.waterLevelM || !geoRoot) return Infinity
    if (lastWater.opts !== opts || !(Math.hypot(eye.x - lastWater.x, eye.z - lastWater.z) < 1)) {
      const local = geoRoot.worldToLocal(new THREE.Vector3(eye.x, 0, eye.z))
      const level = opts.waterLevelM(local.x, local.y)
      const y = level === null ? NaN
        : geoRoot.localToWorld(new THREE.Vector3(local.x, local.y, groundFrameFor(opts).zAtElevationM(level))).y
      Object.assign(lastWater, { x: eye.x, z: eye.z, opts, y: Number.isFinite(y) ? y : null })
    }
    return lastWater.y !== null && eye.y > lastWater.y ? eye.y - lastWater.y : Infinity
  }

  /**
   * Re-tune the near plane to what the camera is actually looking at.
   *
   * Map mode locks the viewer's own near/far tuning out (`setSceneTuneLock`)
   * because it owns the far plane — the map runs to the horizon and the viewer
   * would keep pulling it in. But it then set the NEAR plane once and left it
   * there, at 0.5 m, for every distance from a doorway to 30 km up.
   *
   * A near plane that small spends the depth buffer where nothing is: it
   * resolves about a centimetre at 300 m, which is wider than the gap between a
   * curtain wall and the spandrel set into it, so the two share a depth value
   * and flicker. Restoring the adaptation the lock removed — for near only, so
   * the horizon stays where map mode wants it — is the whole fix.
   *
   * Driven from the RAF rather than from a controls event because the camera
   * also moves under inertia and under a flight, neither of which fires one.
   */
  function retuneDepthRange(): void {
    const distance = ctx.controls.getPosition(scratchCam)
      .distanceTo(ctx.controls.getTarget(scratchTarget))
    const eye = ctx.getActiveCamera().position
    const ground = subsurfaceMode === 'surface' ? api.walkHeightAt(eye.x, eye.z) : null
    let above = ground !== null && eye.y > ground ? eye.y - ground : Infinity
    // Over a river the ground is its bed: the surface is what must not be cut away.
    if (above < 60) above = Math.min(above, heightOverWater(eye))
    const next = depthRangeFor(distance, MAP_FAR_M, above)
    if (!depthRangeChanged(depthRange, next)) return
    depthRange = next
    applyCameraPlanes(next.nearM, next.farM)
  }

  function applyCameraPlanes(near: number, far: number): void {
    ctx.perspCamera.near = near
    ctx.perspCamera.far = far
    ctx.perspCamera.updateProjectionMatrix()
    ctx.orthoCamera.near = near
    ctx.orthoCamera.far = far
    ctx.orthoCamera.updateProjectionMatrix()
  }

  /**
   * WHICH MODEL THIS PLACEMENT DESCRIBES.
   *
   * The map lands its lat/lon on one model's bounding-box centre, and until now
   * that model was "whichever is active". Those are the same thing while one
   * file is loaded and diverge the moment a second arrives: the placement still
   * held the Oriental Pearl's coordinates while the anchor scene point had
   * become the Shanghai World Financial Center's centre, so the map believed
   * the SWFC stood at the Pearl's address — and placing the Pearl at its own
   * address then put it inside the SWFC. Both towers on one spot, which is the
   * bug, one level below where it appeared.
   *
   * Resolved by nearest coordinates rather than by a remembered id: the
   * placement can be edited by hand, restored from a saved file, or arrive from
   * a deep link, and in each of those the id would have to be threaded through
   * a path that does not otherwise carry one. Its LOCATION is always available
   * and is what actually defines the anchor.
   */
  function anchorModelFor(p: GeoPlacement): {
    modelId: string
    bounds: { center: { x: number; y: number; z: number }; size: { x: number; y: number; z: number } }
  } | null {
    const models = ctx.getSatelliteModels?.() ?? []
    // A placement nowhere near any loaded model is a manual or deep-linked one.
    // Anchoring on the least-distant model would drag the map to a building it
    // has nothing to do with, so it anchors on the active model instead.
    const { model, modelId } = pickAnchorModel(p, models, ctx.getActiveModelId?.() ?? null, distanceM, ANCHOR_MATCH_M)
    if (!modelId) return null
    const bounds = model?.bounds ?? ctx.getActiveModelBounds()
    return bounds ? { modelId, bounds } : null
  }

  /**
   * The ground under the anchor in metres, or null while it is being fetched
   * (the model then keeps its stated height until the answer lands and the
   * placement is applied again).
   */
  function groundUnder(p: GeoPlacement): number | null {
    const key = placementKey(p)
    if (terrain) {
      groundAtAnchor = { key, m: terrain.anchorElevation }
      return terrain.anchorElevation
    }
    if (groundAtAnchor?.key === key) return groundAtAnchor.m
    // Only a file's stated height needs a ground to be measured against.
    if (p.source !== 'ifc' || !p.heightOffsetM) return null
    if (groundSamplePending !== key) {
      groundSamplePending = key
      void sampleElevation(p.lat, p.lon).then((m) => {
        if (groundSamplePending !== key) return
        groundSamplePending = null
        if (!Number.isFinite(m)) return
        groundAtAnchor = { key, m }
        if (placement && placementKey(placement) === key) applyPlacement(placement)
      }).catch((err: unknown) => {
        if (groundSamplePending === key) groundSamplePending = null
        log.debug('ground sample failed:', err instanceof Error ? err.message : err)
      })
    }
    return null
  }

  function applyPlacement(raw: GeoPlacement): void {
    if (!geoRoot) return
    const root = geoRoot
    const anchor = anchorModelFor(raw)
    const bounds = anchor?.bounds ?? ctx.getActiveModelBounds()
    const anchorScene = bounds ? { x: bounds.center.x, z: bounds.center.z } : { x: 0, z: 0 }
    const modelMinY = bounds ? bounds.center.y - bounds.size.y / 2 : 0
    // The anchor MODEL's own origin (not the active model's: with several
    // files they differ), when the host can say.
    const satellites = ctx.getSatelliteModels?.() ?? null
    const anchorSat = anchor ? satellites?.find((s) => s.modelId === anchor.modelId) : undefined
    const origin = anchorSat?.origin ?? null
    const originY = origin?.y ?? anchorSat?.originY ?? ctx.getModelOriginY?.() ?? null
    const setRoot = (p: GeoPlacement): ReturnType<typeof composeGeoRootTransform> => {
      const t = composeGeoRootTransform({ placement: p, anchorScene, modelMinY, modelOriginY: originY })
      root.position.set(t.position.x, t.position.y, t.position.z)
      root.quaternion
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.yawRad)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), t.tiltRad))
      root.scale.setScalar(t.scale)
      root.updateMatrixWorld(true)
      return t
    }
    // How high the model stands: its stated height over the ground under it,
    // not over sea level (vertical-frame.ts).
    let p = placementOverGround(raw, groundUnder(raw)).placement
    let t = setRoot(p)
    // With relief, measured where the stated height APPLIES — under the
    // model's origin, not the middle of its bounding box (a monument's
    // sunken steps, a metro entrance's stair). The relief's shape does not
    // depend on the lift, so one pass gives the number and a second applies it.
    if (terrain && raw.source === 'ifc' && raw.heightOffsetM && origin) {
      const g = api.groundAtWorld(origin.x, origin.z)
      if (g !== null) {
        const atOrigin = absoluteGroundM(g, t.position.y, terrain.anchorElevation, terrainExaggeration)
        const lift = placementOverGround(raw, atOrigin).placement.heightOffsetM
        // The plane is the ground under the bounding box's middle; the floor
        // belongs `lift` above the ground under the ORIGIN, which is `rel`
        // off the plane (the relief rides on the plane, so `rel` is the same
        // whatever the lift). Measured on the Hotel Vela: 1.9 m between them.
        const rel = g - t.position.y
        const refined = { ...raw, heightOffsetM: lift + rel }
        if (Math.abs(refined.heightOffsetM - p.heightOffsetM) > 0.005) { p = refined; t = setRoot(p) }
      }
    }
    if (import.meta.env.DEV) {
      lastVertical = {
        stated: raw.heightOffsetM, lift: p.heightOffsetM, anchorModel: anchor?.modelId ?? null,
        origin, terrainAnchorM: terrain?.anchorElevation ?? null, sampledM: groundAtAnchor?.m ?? null,
      }
    }
    // floorY is the floor the map plane is measured from (origin or bbox
    // bottom, groundAnchorY), so a pairing reproduces the map plane exactly.
    const moved = !lastAnchor || lastAnchor.placement.heightOffsetM !== p.heightOffsetM
      || lastAnchor.scene.x !== anchorScene.x || lastAnchor.scene.z !== anchorScene.z
    lastAnchor = { placement: p, scene: anchorScene, floorY: groundAnchorY(modelMinY, originY) }
    if (moved) alignmentCallback?.()
    placeSatellites(p, anchorScene, t.position.y, anchor?.modelId ?? null, satellites)
    // The hole planes live in WORLD space — refresh them when the root moves.
    if (terrain && engine) engine.setHole(computeHolePlanes())
    // The cut follows the model it was opened for.
    if (engine) applySubsurface()
    restage()
    scheduleModelGround(true)
  }

  /** Scale the viewer's own fill lights (not the key light, not ours). */
  function scaleFillLights(k: number): void {
    for (const o of ctx.scene.children) {
      const l = o as THREE.Light
      if (!l.isLight || l === ctx.keyLight) continue
      const fill = (l as THREE.HemisphereLight).isHemisphereLight || (l as THREE.AmbientLight).isAmbientLight
        || (l as THREE.DirectionalLight).isDirectionalLight
      if (!fill) continue
      if (!fillLights.has(l)) fillLights.set(l, l.intensity)
      // The viewer's own fill follows the UI theme (nearly double in the light
      // one). A day over the city is the same day whatever the panels wear.
      const hemisphere = (l as THREE.HemisphereLight).isHemisphereLight
      l.intensity = (hemisphere ? LOOK_HEMISPHERE : fillLights.get(l)!) * k
      if (!hemisphere) continue
      // Tarmac in the shade shows little but this light, and its blue is over half
      // as strong again as its red: navy. By day some of that goes; the rest is what makes shade look outdoors.
      if (!fillColours.has(l)) fillColours.set(l, l.color.clone())
      const own = fillColours.get(l)!
      const grey = 0.2126 * own.r + 0.7152 * own.g + 0.0722 * own.b
      l.color.copy(own)
      if (currentLight()?.id !== 'night') l.color.lerp(new THREE.Color(grey, grey, grey), 0.35)
    }
  }

  function restoreFillLights(): void {
    for (const [l, i] of fillLights) l.intensity = i
    for (const [l, c] of fillColours) l.color.copy(c)
    fillLights.clear()
    fillColours.clear()
  }
  /** Fit the contact shadow and floodlight to the model, in the look's light. */
  function restage(): void {
    if (geoRoot) setFacadeGround(geoRoot.position.y)
    if (!staging || !geoRoot) return
    const light = currentLight()
    const finish = mapLook ? BUILDING_FINISHES[mapLook.finish] : null
    // A model under the street touches no ground to darken, and its floodlight would light the road.
    const own = groundOf(ctx.getActiveModelId?.())
    // Nor does a road in its cutting or a tunnel: the dark round its walls was drawn on the hill over it.
    const works = modelGrounds.find((m) => m.ids.includes(ctx.getActiveModelId?.() ?? ''))?.kind
    const buried = !!own && (own.topM < 2 || works === 'tunnel' || works === 'road')
    staging.update(
      ctx.getActiveModelBounds(), geoRoot.position.y,
      buried ? 0 : finish?.ao ?? BUILDING_FINISHES.natural.ao,
      buried ? 0 : light?.floodlight ?? 0, light?.glowColor ?? '#ffc27a',
      own ? own.above.map((ring) => ring.map((p) => ({ x: p.x, z: p.y })))
        : modelPlanPolygons(true).map((ring) => ring.map((p) => geoRoot!.localToWorld(new THREE.Vector3(p.x, p.y, 0)))),
    )
  }


  /**
   * Send every other georeferenced model to its own coordinates on the map.
   *
   * The basemap can only be aligned once, so it is aligned to the anchor — but
   * that constraint was being applied to the MODELS too, and it does not
   * follow. Without this, loading the Oriental Pearl Tower and then the
   * Shanghai World Financial Center leaves both at the scene origin, stacked
   * inside each other and kilometres from either site.
   *
   * Re-run on every placement change, because moving or rotating the map moves
   * where every one of those coordinates lands.
   */
  function placeSatellites(
    anchor: GeoPlacement, anchorScene: { x: number; z: number }, groundY: number,
    anchorModelId: string | null,
    satellites: ReturnType<NonNullable<GeoSystemContext['getSatelliteModels']>> = ctx.getSatelliteModels?.() ?? null,
  ): void {
    if (!satellites || satellites.length === 0 || !ctx.setModelOffset) return

    // Rotations first, then positions from fresh bounds. The anchor and its own
    // project's files stand as drawn (the map is turned for them); every other
    // satellite turns by its rotation against the anchor's, about its own centre
    // — which therefore stays where the translation below expects it.
    if (ctx.setModelYaw) {
      const anchorKey = anchorModelId ? satellites.find((s) => s.modelId === anchorModelId)?.georefKey : null
      let turned = false
      for (const s of satellites) {
        const own = s.modelId === anchorModelId || (!!anchorKey && s.georefKey === anchorKey)
        if (!own && !shouldPlaceSatellite(s.modelId, anchorModelId, s.placement)) continue
        const want = own ? 0 : satelliteYaw(anchor, s.placement)
        if (Math.abs((s.yawRad ?? 0) - want) < 1e-6) continue
        ctx.setModelYaw(s.modelId, want, { x: s.bounds.center.x, z: s.bounds.center.z })
        turned = true
      }
      if (turned) satellites = ctx.getSatelliteModels?.() ?? satellites
    }

    const frame = { placement: anchor, anchorScene, groundY }
    const anchorSat = anchorModelId ? satellites.find((s) => s.modelId === anchorModelId) : undefined
    // Where a satellite's floor lands. With relief: on the terrain under it,
    // plus its own stated height over that ground (the anchor's rule, per
    // model). On the flat map: level with the anchor's floor - a plane has no
    // slope to put a 3 m difference on.
    const t = terrain
    const floorAt = t
      ? (x: number, z: number, sp: GeoPlacement): number => {
        const g = api.groundAtWorld(x, z)
        if (g === null) return groundY + anchor.heightOffsetM
        const groundM = absoluteGroundM(g, groundY, t.anchorElevation, terrainExaggeration)
        return g + (sp.source === 'ifc' ? liftAboveGround(sp.heightOffsetM, groundM, localDatumAt(sp.lat, sp.lon)).liftM : sp.heightOffsetM)
      }
      : (): number => groundY + anchor.heightOffsetM
    // How a model goes into the rule of heldFloors, moved by `o`. A height is only
    // read where the model stands on its own origin, which is what it is stated for.
    type Placed = NonNullable<typeof satellites>[number]
    const seat = (s: Placed, o: ScenePoint, floorY?: number): SeatedModel => {
      const b: BoundsLike = s.bounds, x = b.center.x + o.x, z = b.center.z + o.z, from = s.origin?.y ?? s.originY ?? null, floor = groundAnchorY(b.center.y - b.size.y / 2, from)
      return {
        modelId: s.modelId, minX: x - b.size.x / 2, maxX: x + b.size.x / 2, minZ: z - b.size.z / 2, maxZ: z + b.size.z / 2,
        statedM: from === floor && s.placement.source === 'ifc' && s.placement.heightOffsetM ? s.placement.heightOffsetM : null, floorY: floorY ?? floor + o.y,
      }
    }
    const seated: SeatedModel[] = [], offsets = new Map<string, ScenePoint>()
    if (anchorSat) { const a = seat(anchorSat, { x: 0, y: 0, z: 0 }, groundY + anchor.heightOffsetM); seated.push(anchor.source === 'ifc' ? a : { ...a, statedM: null }) }
    for (const s of satellites) {
      // The anchor is excluded HERE, by identity, rather than by the host
      // guessing which model that is. The host does not know: the map picks its
      // anchor from the placement it holds.
      if (!shouldPlaceSatellite(s.modelId, anchorModelId, s.placement)) continue
      // Files of the anchor's own project move with it, exactly.
      if (anchorSat?.georefKey && s.georefKey === anchorSat.georefKey && anchorSat.pivot && s.pivot) {
        const o = sameOriginOffset(anchorSat.pivot, s.pivot)
        ctx.setModelOffset(s.modelId, o)
        seated.push(seat(s, o))
        continue
      }
      const o = satelliteOffset(frame, s.placement, s.bounds, {
        originY: s.origin?.y ?? s.originY ?? null, origin: s.origin ?? null, floorAt,
      })
      offsets.set(s.modelId, o)
      seated.push(seat(s, o))
    }
    // Parts of one work keep the heights their files give each other. On the flat
    // map they already stand level.
    const held = t ? heldFloors(seated, DEM_AGREEMENT_M) : null
    for (const m of seated) {
      const o = offsets.get(m.modelId), y = held?.get(m.modelId)
      if (o) ctx.setModelOffset(m.modelId, y === undefined ? o : { ...o, y: o.y + y - m.floorY })
    }
  }

  /**
   * Correct the measured ground where the MAP knows better than the raster,
   * before anything is stood on it:
   *
   *   • streets cut their own bench into a hillside (terrain-grading);
   *   • the sand lies below its promenade wall (beach-carve);
   *   • a pond's bed is held under its water (pond-carve).
   *
   * Every one of them is worked out from the MEASURED ground, so a rebuild
   * does not correct twice. The streets go first and the shore last: a
   * promenade's bank must not fill the beach its wall was just cut for.
   */
  function* groundCorrectionSteps(t: TerrainPatch, features: ReadonlyArray<OsmFeature>, anchorLat: number): Steps<SceneRoadContext | null> {
    // A patch without the hook (tests' stand-ins) is left as measured.
    if (typeof t.setGroundOverride !== 'function') return null
    const mToN = metresToNormalized(anchorLat)
    let measured: (nx: number, ny: number) => number
    if (typeof t.sampleMeasuredM === 'function') {
      measured = (nx, ny) => t.sampleMeasuredM(nx, ny)
    } else {
      t.setGroundOverride(null)
      measured = (nx, ny) => t.sampleGroundM(nx, ny)
    }
    // First of all, the elevation's own river: everything below reads what is left.
    const banks = mendBanksOf(t, features, anchorLat)
    // Then the valleys of the sunk roads, filled: their trench is dug in what is left (relief-cut).
    const bareEarth = t.provenance ? t.provenance.surface === 'DTM' : !!placement && demSourceFor(placement.lat, placement.lon).bareEarth
    const sunkRoads = yield* sceneRoadContextSteps(features, mToN, measured, bareEarth)
    // And the banks of a moat, at the level of the streets on them.
    const moat = moatBanks(features, measured, mToN)
    const flowing = riverLevelsFor(t, measured, features, anchorLat)
    // In the mountains, the ground beside a river comes up as a bank and not as a wall (river-bank).
    const sides = isMontane(anchorLat, t.anchorElevation) ? riverBanksFor(flowing, features, mToN) : null
    const raised = (nx: number, ny: number, h: number): number => { const r = sunkRoads?.fill ? h + raisedM(sunkRoads, nx, ny) : h, m = moat ? moat(nx, ny, r) : r; return sides ? sides(nx, ny, m) : m }
    const filled = sunkRoads?.fill || moat || sides ? (nx: number, ny: number): number => raised(nx, ny, measured(nx, ny)) : measured
    const shore = yield* shoreCarveFor(t, filled, features, mToN, flowing)
    const streets = yield* streetGradingFor(
      shore ? (nx, ny) => shore(nx, ny, filled(nx, ny)) : filled,
      features, mToN, t.nearSpacingM ?? t.spacingM ?? DEFAULT_GROUND_STEP_M, sunkRoads,
    )
    // Under a dam the elevation's own smear of it (dam-plan).
    const step = t.nearSpacingM ?? t.spacingM ?? DEFAULT_GROUND_STEP_M
    const held = wallGround(features, filled, anchorLat, placement?.lon ?? 0, step)
    const works = infraGround(features, measured, anchorLat, placement?.lon ?? 0, step)
    // The earth over the first metres of a tunnel into a hill.
    const vaults = tunnelGround(features, filled, anchorLat, placement?.lon ?? 0, step)
    // A railway's cutting, narrower than the elevation's grid.
    const cutting = bareEarth ? railCutGround(features, filled, anchorLat, placement?.lon ?? 0, step) : null
    // And the bed of a stream that is dry most days.
    const gullies = bareEarth ? streamGullyGround(features, filled, anchorLat, placement?.lon ?? 0) : null
    // And over the tube of a model, where the relief has none.
    const hills = modelHills(t.anchorElevation)
    const next = !shore && !streets && !sunkRoads?.fill && !moat && !sides && !works && !held && !vaults && !hills && !cutting && !gullies ? null : (nx: number, ny: number, h: number): number => {
      const bare = raised(nx, ny, h)
      // The streets last: a wall never tilts the asphalt at its foot.
      const propped = held ? held(nx, ny, bare) : bare, vaulted = vaults ? vaults(nx, ny, propped) : propped, whole = hills ? hills(nx, ny, vaulted) : vaulted
      const graded = streets ? streets(nx, ny, whole) : whole
      const shored = shore ? shore(nx, ny, graded) : graded
      const built = works ? works(nx, ny, shored) : shored
      const sunk = gullies ? gullies(nx, ny, built) : built
      return cutting ? cutting(nx, ny, sunk) : sunk
    }
    // Nothing to say, and nothing said before: spare the patch a re-bake.
    if (!next && correctedPatch !== t && !banks) return sunkRoads
    if (typeof t.groundOverrideSteps === 'function') yield* t.groundOverrideSteps(next, streets?.asphalt)
    else t.setGroundOverride(next)
    correctedPatch = next ? t : null
    return sunkRoads
  }

  /** The ground with the earth over the tubes of the models on it (model-ground, overBore). */
  function modelHills(anchorElevationM: number): ((nx: number, ny: number, h: number) => number) | null {
    const mine = suppressContext ? modelGrounds.flatMap(({ ground }) => ground.hillAt ?? []) : []
    if (mine.length === 0 || !geoRoot || !placement) return null
    geoRoot.updateMatrixWorld(true)
    const root = geoRoot, v = new THREE.Vector3(), k = metresToNormalized(placement.lat) * terrainExaggeration, at = (nx: number, ny: number, z: number): THREE.Vector3 => root.localToWorld(v.set(nx, ny, z))
    const y0 = at(0, 0, 0).y, perM = at(0, 0, k).y - y0
    /** More than this is no earth laid on a tube, metres. */
    const mostM = 9.5
    return (nx, ny, h) => {
      const { x, z } = at(nx, ny, 0)
      let up = h
      for (const f of mine) { const y = f(x, z); if (y !== null) up = Math.max(up, Math.min(h + mostM, (y - y0) / perM + anchorElevationM)) }
      return up
    }
  }

  /** Land beside the mapped water that the elevation has under its own (bank-mend). */
  function mendBanksOf(t: TerrainPatch, features: ReadonlyArray<OsmFeature>, anchorLat: number): boolean {
    if (typeof t.mendBanks !== 'function') return false
    // In the mountains a steep shore is a steep shore.
    if (isMontane(anchorLat, t.anchorElevation)) return t.mendBanks(null)
    const survey = { anchorLat, anchorElevationM: t.anchorElevation, sampleGroundM: (nx: number, ny: number) => t.sampleSurveyM(nx, ny) }
    const frame = createGroundFrame({ ...survey, seaLevelM: seaDatumM(features, createGroundFrame(survey)) })
    const water = waterLevelAt(features, frame, (ring, isSea) => waterLevelM(ring, frame, isSea), riverSurfacesFor(features, frame))
    if (!water) return t.mendBanks(null)
    const { ox, oy, mToN } = water.shore
    // Beaches, and the water that has a slope of its own.
    const low = features.filter((f) => f.ring && f.ring.length >= 3 && (f.kind === 'sand' || (f.kind === 'water' && (f.waterCourse || f.waterJoin)))).map((f) => {
      const ring = f.ring!.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - ox) / mToN, y: (n.ny - oy) / mToN } })
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
      return { x0, x1, y0, y1, on: ringTester(ring) }
    })
    return t.mendBanks({
      key: `${water.key}#${low.length}`,
      levelAt: water,
      lowAt: (nx, ny) => {
        const x = (nx - ox) / mToN, y = (ny - oy) / mToN
        return low.some((l) => x >= l.x0 && x <= l.x1 && y >= l.y0 && y <= l.y1 && l.on(x, y))
      },
    })
  }

  /**
   * Roads and railways cut to the part of the patch whose relief is measured
   * (way-clip). The first piece of a way keeps its id, so a profile, a pick
   * and a hidden-feature entry still find it; a way that leaves and returns
   * gets a suffixed id per further piece. Everything else passes through.
   */
  function clipWaysToMeasuredGround(features: ReadonlyArray<OsmFeature>, t: TerrainPatch): OsmFeature[] {
    const b = t.measuredBox
    // A patch without the box (tests' stand-ins) clips nothing.
    if (!b) return features as OsmFeature[]
    const sw = normalizedToLatLon(b.minNx, b.minNy)
    const ne = normalizedToLatLon(b.maxNx, b.maxNy)
    const box = { south: sw.lat, north: ne.lat, west: sw.lon, east: ne.lon }
    const out: OsmFeature[] = []
    for (const f of features) {
      // A way from a block that follows the camera lies off the fine patch by
      // design: it stands on the city relief (WP2), not on measured ground.
      if ((f.kind !== 'road' && f.kind !== 'rail') || !f.ring || f.widthM === undefined || extraIds.has(f.id)) {
        out.push(f)
        continue
      }
      const runs = clipLineToBox(f.ring, box)
      if (runs.length === 1 && runs[0].length === f.ring.length) { out.push(f); continue }
      runs.forEach((ring, i) => out.push({ ...f, id: i === 0 ? f.id : `${f.id}:${i}`, ring }))
    }
    return out
  }

  /**
   * The bench every ground-level way cuts for itself (terrain-grading). Null
   * when the scene has no such way.
   *
   * Only what LIES ON the ground: a bridge, a tunnel, a covered or sunken way
   * and anything given an OSM layer is somewhere else vertically, and the
   * ground is not bent to it. Paved areas and painted crossings are not
   * alignments and have no level of their own.
   */
  function* streetGradingFor(
    groundM: (nx: number, ny: number) => number,
    features: ReadonlyArray<OsmFeature>, mToN: number, spacingM: number, sunkRoads: SceneRoadContext | null = null,
  ): Steps<(((nx: number, ny: number, h: number) => number) & { asphalt: GroundUnder }) | null> {
    const ways = features.filter((f) => (f.kind === 'road' || f.kind === 'rail')
      && f.ring && f.ring.length >= 2 && f.widthM !== undefined && f.widthM > 0
      && !f.style.crossing && !f.style.accessKind
      && (!f.vertical || (f.vertical.structure === 'ground' && f.vertical.layer === 0 && !f.vertical.overWater)))
    if (ways.length === 0) return null
    const o = latLonToNormalized(ways[0].ring![0].lat, ways[0].ring![0].lon)
    const local = (q: { lat: number; lon: number }) => {
      const n = latLonToNormalized(q.lat, q.lon)
      return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN }
    }
    // A road in a cutting owns the ground only where it is up on the street: up to two pieces of it.
    const lines = ways.flatMap((f) => {
      const whole = f.ring!.map(local), pieces = sunkRoads ? onStreet(sunkRoads, f.id, whole) : null
      return (pieces ?? [whole]).map((points) => ({ f, points, halfWidthM: f.widthM! / 2, driven: f.kind === 'road' && f.style.roadClass === 'vehicular' }))
    })
    // Beside a street, a ramp to a tunnel leaves the ground to the street.
    const mouths = features.filter((f) => f.kind === 'road' && f.ring && f.ring.length >= 2 && f.vertical?.structure === 'tunnel')
      .flatMap((f) => [local(f.ring![0]), local(f.ring![f.ring!.length - 1])])
    const ramps = rampApproaches(lines, mouths)
    yield
    const grade = yield* streetGradingSteps(
      lines.map(({ f, points, halfWidthM }, i) => ({
        points: ramps.cut[i] ?? points,
        halfWidthM,
        pavementM: Math.max(f.style.sidewalk?.left ?? 0, f.style.sidewalk?.right ?? 0),
      })),
      {
        groundM: (x, y) => groundM(o.nx + x * mToN, o.ny + y * mToN), spacingM,
        pads: [
          ...ramps.held,
          ...features.filter((f) => f.style.parking && f.ring && f.ring.length >= 3
            && (!f.vertical || (f.vertical.structure === 'ground' && f.vertical.layer === 0))).map((f) => ({ ring: f.ring!.map(local) })),
        ],
      },
    )
    return grade && Object.assign((nx: number, ny: number, h: number) => grade((nx - o.nx) / mToN, (ny - o.ny) / mToN, h), {
      asphalt: (visit: Parameters<GroundUnder>[0]) => grade.asphalt((x, y, m) => visit(o.nx + x * mToN, o.ny + y * mToN, m)),
    })
  }

  /**
   * Lower the sand in front of every promenade wall the DEM smeared into a
   * ramp (beach-carve), and hold every pond's bed under its water. Null when
   * the scene has neither.
   */
  function* shoreCarveFor(
    t: TerrainPatch, measured: (nx: number, ny: number) => number,
    features: ReadonlyArray<OsmFeature>, mToN: number, flowing: ReturnType<typeof riverLevelsFor>,
  ): Steps<((nx: number, ny: number, h: number) => number) | null> {
    const pondsAlone = pondCarveFor(measured, features, mToN, flowing)
    // Beaches on their slope, quays over the water (beach-shore): before the walls are looked for.
    const survey = createGroundFrame({ anchorLat: placement!.lat, anchorElevationM: t.anchorElevation, sampleGroundM: measured })
    const coast = yield* shoreGroundFor(features, mToN, latLonToNormalized(placement!.lat, placement!.lon), seaDatumM(features, survey))
    const ponds = !coast ? pondsAlone : (nx: number, ny: number, h: number): number => {
      const c = coast(nx, ny, h)
      return pondsAlone ? pondsAlone(nx, ny, c) : c
    }
    const sea = seaDistanceFor(features, { mToN } as Parameters<typeof seaDistanceFor>[1])
    const beaches = sea ? seaBeaches(features, sea) : []
    if (!sea || beaches.length === 0) return ponds
    const o = latLonToNormalized(beaches[0].ring![0].lat, beaches[0].ring![0].lon)
    const toLocal = (q: { lat: number; lon: number }) => {
      const n = latLonToNormalized(q.lat, q.lon)
      return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN }
    }
    const rings = beaches.map((f) => f.ring!.map(toLocal))
    const groundM = (x: number, y: number) => measured(o.nx + x * mToN, o.ny + y * mToN)
    const seaM = (x: number, y: number) => sea(o.nx + x * mToN, o.ny + y * mToN)
    const walls = planBeachWalls(rings, groundM, seaM, pavedNearFor(features, toLocal))
    if (walls.length === 0) return ponds
    const carve = carveGround(walls, rings)
    return (nx, ny, h) => {
      const beach = carve((nx - o.nx) / mToN, (ny - o.ny) / mToN, h)
      return ponds ? ponds(nx, ny, beach) : beach
    }
  }

  /** The surface of the rivers mapped as areas, as they are drawn (osm-scene), by feature id. */
  function riverLevelsFor(t: TerrainPatch, measured: (nx: number, ny: number) => number, features: ReadonlyArray<OsmFeature>, anchorLat: number): Map<string, (nx: number, ny: number) => number> {
    return riverSurfacesFor(features, createGroundFrame({
      anchorLat, anchorElevationM: t.anchorElevation, sampleGroundM: measured,
      sampleSurveyM: typeof t.sampleSurveyM === 'function' ? (nx, ny) => t.sampleSurveyM(nx, ny) : null,
    }))
  }

  function riverBanksFor(flowing: ReturnType<typeof riverLevelsFor>, features: ReadonlyArray<OsmFeature>, mToN: number): ((nx: number, ny: number, h: number) => number) | null {
    const rivers = features.filter((f) => f.style.waterRegime === 'flowing' && !!f.ring && flowing.has(f.id))
    if (rivers.length === 0) return null
    const o = latLonToNormalized(rivers[0].ring![0].lat, rivers[0].ring![0].lon)
    const banks = riverBanks(rivers.map((f) => ({
      ring: f.ring!.map((q) => { const n = latLonToNormalized(q.lat, q.lon); return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN } }),
      levelAt: (x, y) => flowing.get(f.id)!(o.nx + x * mToN, o.ny + y * mToN),
    })))
    return banks && ((nx, ny, h) => banks((nx - o.nx) / mToN, (ny - o.ny) / mToN, h))
  }

  /** The bed of every inland pond, held under its water (pond-carve). Null when there is none. */
  function pondCarveFor(
    measured: (nx: number, ny: number) => number,
    features: ReadonlyArray<OsmFeature>, mToN: number, flowing: ReturnType<typeof riverLevelsFor>,
  ): ((nx: number, ny: number, h: number) => number) | null {
    const ponds = features.filter((f) => f.kind === 'water' && f.ring && f.ring.length >= 3
      && !f.isSea && !f.waterCourse && !f.waterJoin)
    if (ponds.length === 0) return null
    const o = latLonToNormalized(ponds[0].ring![0].lat, ponds[0].ring![0].lon)
    const local = (q: { lat: number; lon: number }) => {
      const n = latLonToNormalized(q.lat, q.lon)
      return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN }
    }
    const rings = ponds.map((f) => f.ring!.map(local))
    const islands = ponds.map((f) => (f.holes ?? []).filter((h) => h.length >= 3).map((h) => h.map(local)))
    const groundM = (x: number, y: number) => measured(o.nx + x * mToN, o.ny + y * mToN)
    // A river with a fall has its bed under it all the way: at the level of its lowest reach it was a canyon upstream.
    const carve = carvePonds(rings, rings.map((r, i) => {
      const at = flowing.get(ponds[i].id)
      return at ? (x: number, y: number) => at(o.nx + x * mToN, o.ny + y * mToN) : pondLevelM(r, groundM)
    }), islands)
    return (nx, ny, h) => carve((nx - o.nx) / mToN, (ny - o.ny) / mToN, h)
  }

  /**
   * Pull back once there is a city to see. The camera used to leave with the
   * switch and look, from half a kilometre up, at an empty sheet for as long as
   * the first cells took. Until then it stays on the model. A camera somebody
   * has moved in the meantime (the user, a shared link) is left where it is.
   */
  function takeOffWhenThereIsAMap(): void {
    if (!takeoff) return
    const { at, position, target } = takeoff
    if ((cityLod?.stats().cells ?? 0) === 0 && performance.now() - at < TAKEOFF_CAP_MS) return
    takeoff = null
    const moved = ctx.controls.getPosition(new THREE.Vector3()).distanceTo(position)
      + ctx.controls.getTarget(new THREE.Vector3()).distanceTo(target)
    if (moved < 0.01) flyToAerial()
  }

  function flyToAerial(): void {
    const bounds = ctx.getActiveModelBounds()
    const cx = bounds?.center.x ?? 0
    const cy = bounds?.center.y ?? 0
    const cz = bounds?.center.z ?? 0
    const span = bounds
      ? Math.hypot(bounds.size.x, bounds.size.y, bounds.size.z)
      : 100
    // ~45° aerial with the model + a few hundred metres of map context.
    const d = Math.min(Math.max(span * 1.6 + 250, 300), MAP_MAX_DISTANCE_M * 0.8)
    const h = d * 0.7071
    void ctx.controls.setLookAt(cx + h * 0.8, cy + h, cz + h * 0.8, cx, cy, cz, true)
  }

  if (import.meta.env.DEV) {
    // Console handle for art-direction QA: `__geoSystem.setMapLook('night')`
    // switches a look without the panel (and without refetching the city).
    ;(globalThis as Record<string, unknown>).__geoSystem = api
    ;(globalThis as Record<string, unknown>).__geoVerticalDebug = () => lastVertical
    // The patch itself: `__geoTerrain().sampleMeasuredM(nx, ny)` against
    // `.sampleGroundM(nx, ny)` is what a ground correction did at a point.
    ;(globalThis as Record<string, unknown>).__geoTerrain = () => terrain
    // Where each model opens the ground, and the ground it was measured against.
    ;(globalThis as Record<string, unknown>).__modelGrounds = () => ({ grounds: modelGrounds, drawnGroundY, markers: markerObjs.length, mode: subsurfaceMode, models: ctx.getModelFragments?.() ?? [], light: ctx.keyLight })
    // Bench handle (scripts/geo/map-bench.mjs): read, force and hold the
    // flat map's quality mode — the governor would otherwise move it.
    ;(globalThis as Record<string, unknown>).__basemapQuality = {
      get: () => engine?.getQuality() ?? null,
      hold: (q: 'high' | 'balanced' | 'economy' | null) => {
        basemapQualityHeld = q !== null
        if (q) engine?.setQuality(q)
      },
    }
  }
  return api
}
