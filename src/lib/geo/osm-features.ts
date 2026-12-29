// ─── osm-features ─────────────────────────────────────────────────────────────
// Classifying OpenStreetMap elements into the scene layers we render around a
// site: buildings, water, greenery, sand, rock, trees and bridges. PURE — tag reasoning and
// geometry preparation only; meshes are built in `osm-scene.ts` / `building-mesh.ts`.
//
// Why one module and ONE Overpass query for all of it: each extra query is
// another round trip against a shared public service we are trying to be a good
// citizen of. Fetching every layer in a single call and filtering client-side
// costs one request regardless of how many layers the user turns on, and makes
// toggling a layer instant (no refetch) instead of a several-second wait.
//
// HONESTY, same rule as everywhere else in this codebase: OSM is
// volunteer-mapped and wildly uneven. A missing park is not an empty field, and
// a missing tree is not a bare street. The UI reports what was found and never
// implies the absence of data means absence of the thing.

import { DRY_BED_TONE, bedOutline, isDryCourse } from './stream-bed'
import { playGearOf, type PlayGear } from './play-gear'
import { toLinear } from './city-palette'
import {
  resolveBuildingHeight, parseLengthM, parseLevels, approximateAreaM2,
  DEFAULT_STOREY_HEIGHT_M, heightIsFlaggedEstimated, ROOF_LEVEL_M,
} from './buildings'
import { buildHeightPrior, type HeightSample } from './height-prior'
import type { BuildingHeight } from './buildings'
import { DATA_SOURCE_TAG } from './buildings'
import {
  createProvenanceTable, osmSource, gsiSource, overtureSource, viewerSource,
  type FeatureProvenance, type OsmBranch, type ProvenanceClass, type ProvenanceTable,
} from './provenance'
import { HEIGHT_SOURCE_TAG, OVERTURE_RELEASE_TAG } from './overture-footprints'
import { catastroSource } from './catastro-buildings'
import {
  buildingRegion, treeShape, greenTone, greenRoughness, bareTone, bareRoughness, type TreeShape,
} from './feature-variation'

/**
 * Scene layers the user can show or hide independently.
 *
 * `sand` and `rock` are separate kinds rather than shades of `green` because
 * they are not vegetation and do not behave like it: a beach, a dune field and
 * a scree slope each need their own surface treatment, and a site by the sea or
 * under a mountain is exactly the case where the ground around the model is the
 * thing a client is looking at.
 */
import {
  readVerticalTags, type VerticalTags, type FunctionalType,
} from './vertical'
import { buildSea, type CoastlineBbox } from './coastline'
import { pointInPolygon } from './context-suppression'
import { monumentShape, type MonumentShape } from './monument-shapes'
import { SKI_REACH_M, skiQueryParts } from './ski-context'
import { assembleMultipolygon, closableOuter } from './multipolygon'
import { passageOpenings } from './building-passages'
import { rampartQueryParts, readRamparts, type Rampart } from './city-wall-tags'
import { isMoat, moatBridges } from './moat-level'
import { roundRings } from './ring-round'
import { markBuildingKinds } from './building-kinds'
import { markStores, type StoreStyle } from './mall-kinds'
import { markRetailPark } from './retail-park'
import type { StreetStyle } from './street-forms'
import { inJapan, markSacred } from './japanese-precincts'
import { markTown } from './japanese-town'
import { markGraves, type GraveStyle } from './graves'
import { markCastle } from './japanese-castle'
import { markGardens, type GardenStyle } from './japan-gardens'
import { gatewayGrove, markJapanLanes, type LaneRoof } from './japan-lanes'
import type { MachiyaStyle } from './machiya'
import type { SacredStyle } from './japanese-halls'
import { markChinese } from './chinese-kinds'
import type { ChineseForm } from './chinese-forms'
import { markChineseFabric } from './chinese-fabric'
import type { MasonryForm } from './masonry-front'
import type { LaneForm } from './lane-houses'
import { stoneStyle, type StoneStyle } from './stone-front'
import { housingPieces, markHousing, type HousingStyle } from './housing-estates'
import { communityGardens } from './community-garden'
import { markVillas, VILLA_TAG, type VillaStyle } from './villas'
import { markGates, type GateGap, type GateStyle } from './gates'
import { markYards, type YardStyle } from './housing-yards'
import { readNames, readOperators, type NameBook, type Operators } from './underworld/names'
import { outlineRemainder, partitionBuildingPartsByOverlap } from './building-parts'
import { clearTracksUnderRoofs } from './station-roofs'
import { markRaisedStations } from './station-form'
import { namePlatforms, platformFacts, type PlatformFacts } from './platforms/platform-facts'
import { markStrips } from './platforms/platform-strip'
import { markPlatformStairs, type PlatformStair } from './platforms/platform-stairs'
import { raiseOverTracks } from './platforms/over-tracks'
import { markStationFronts, type StationFront } from './platforms/station-front'
import { carryRaisedLines, isSheltered, railVertical, settlePlatformHeights, storeyOf } from './station-platforms'

import { shanghaiBridgeWidth } from './shanghai-bridges'
import { riverfrontPromenades, waterfrontEdge } from './riverfront-promenade'
import { sidewalkSides, type SidewalkSides } from './sidewalks'
import { bridgeEvidence, isBridgeSupport, type BridgeEvidence } from './bridge-form'
import { pickLaneTags } from './lane-tags'
import { hydrologyQueryParts } from './osm-hydro'
import {
  buildHydroNetwork, joinPatches, structureOf, waterRegimeOf,
  type HydroStructure, type JoinPatch, type WaterRegime,
} from './hydro-network'

import { describeMouths, isStationMouth } from './entrance-evidence'
import { resolveStreetAccess, type StreetAccess } from './metro-entrance'
import { withPassages } from './station-passages'
import { readStationParts, type StationPart } from './station-levels'
import { seatRamps, standSigns } from './parking-seat'
import { loadingDocks } from './loading-docks'
import { shopFronts, type ShopTrade } from './shop-fronts'
import { parkingAccessFeatures, straightenMouths, resolveParkingAccess } from './parking-access'
import { handrailSides, stairRampM } from './stair-flight'
import { readBusStops, type BusIslandInfo, type BusStopInfo } from './bus-stops'
import type { Infra } from './infra-tags'
import type { HostCut } from './host-building'
import { isDryBasin, waterBodyOf, type WaterBody } from './water-kind'
import { clearOfDams, endCoursesAtDams } from './dam-course'
import { rideHouses, rideParts } from './ride-tags'
import { infraFeature, infraNodeParts, poolParts, infraWayParts } from './infra-features'
import { tollParts, tollPlazas } from './toll-plaza'

export type FeatureKind =
  | 'building' | 'water' | 'green' | 'sand' | 'rock' | 'tree' | 'bridge' | 'road' | 'rail'
  | 'signal' | 'pier' | 'furniture' | 'barrier'

export const FEATURE_KINDS: readonly FeatureKind[] =
  ['building', 'water', 'green', 'sand', 'rock', 'tree', 'bridge', 'road', 'rail', 'signal',
   'pier', 'furniture', 'barrier']

/**
 * Street furniture that is MAPPED — a surveyed bench, lamp or bin at a
 * surveyed position. Distinct from the invented scenery in props-scene, which
 * is placed where furniture would plausibly stand. Barcelona maps it densely:
 * 80 benches, 40 lamps, 25 drinking fountains and 15 bins in the Ciutadella box.
 */
export type FurnitureKind =
  | 'bench' | 'waste_basket' | 'drinking_water' | 'street_lamp' | 'bollard'
  // What a beach is furnished with, as surveyed: showers at the foot of the
  // access ramps, lifeguard towers on the sand, the posts of a volleyball net.
  | 'shower' | 'lifeguard' | 'beach_volleyball'
  // Park furniture: a statue or bust on its pedestal, a piece of play
  // equipment, a pergola. Ciutadella alone maps 25 artworks and 14 memorials.
  | 'artwork' | 'playground' | 'shelter'
  // Where the street opens downwards: a metro entrance, the stairs of an
  // underpass, a street lift. Furniture because that is what it is on the map —
  // a thing standing on the pavement — and a kind of its own would be a new
  // switch, token and translation for a handful of objects.
  | 'street_access'
  // The door of a car park in a facade: see parking-access.
  | 'garage_door'
  // The front of a mapped shop: see shop-fronts.
  | 'shop_front'
  // A bus stop, and the long platform of a bus terminal: see bus-stops.
  | 'bus_stop' | 'bus_island'

/** What an artwork node is, as far as its silhouette goes. */
export type ArtworkKind = 'statue' | 'bust' | 'sculpture' | 'rock'
/** The play equipment worth modelling; the rest of `playground=*` is skipped. */
export type PlayKind = 'slide' | 'springy' | 'swing' | PlayGear

/** A linear barrier: what fences a park, walls a garden, lines a motorway. */
export type BarrierKind =
  | 'fence' | 'wall' | 'hedge' | 'retaining_wall' | 'guard_rail' | 'city_wall' | 'handrail'

export interface LatLonPoint { lat: number; lon: number }

export interface OsmFeature {
  id: string
  kind: FeatureKind
  /** `name` as mapped, when there is one. Never invented. */
  name?: string
  /** What the thing IS, in one readable phrase — 'Train station', 'School'. */
  label?: string
  /** Closed ring for area features (buildings, water, green, bridge decks). */
  ring?: LatLonPoint[]
  /**
   * INNER rings of a multipolygon that fall inside `ring` — the courtyard of a
   * block, the pond cut out of a lawn. Absent for a plain way. A consumer that
   * ignores this draws the area filled, which is how every Eixample block with
   * a mapped patio used to come out as one solid slab.
   */
  holes?: LatLonPoint[][]
  /** Single position for point features (trees). */
  point?: LatLonPoint
  /** Extrusion heights — meaningful for buildings and bridges. */
  height: BuildingHeight
  /** Deck width in metres for bridges derived from a linear way. */
  widthM?: number
  /** Rendering hints read from tags (roof shape/colour, tree size). */
  style: FeatureStyle
  /**
   * Where this feature came from: an index into the reply's `sources` table
   * plus a class (provenance.ts, D-353). Optional so nothing existing breaks;
   * `parseOsmFeatures` always fills it.
   */
  prov?: FeatureProvenance
  /** A piece of a building opened for the flat a model is of (host-building). */
  host?: HostCut
  /**
   * WHERE THIS SITS VERTICALLY, read from the tags.
   *
   * Present on linear infrastructure — the only things that climb, dive or
   * cross. It is deliberately SEPARATE from `kind`: a road on a bridge is still
   * a road, and this says how it is carried. See `vertical.ts` for why that
   * separation had to exist before any of this could be drawn correctly.
   */
  vertical?: VerticalTags
  /** What the way is FOR, which decides its clearances and its maximum grade. */
  functional?: FunctionalType
  /**
   * True for a `building:part` — a VOLUME of a building rather than a building.
   *
   * Kept because the two must be told apart after classification: a part
   * supersedes the outline it sits in, and an outline that has parts must not
   * also be extruded. See `building-parts`.
   */
  isBuildingPart?: boolean
  /**
   * THE SEA, as opposed to any other water.
   *
   * The distinction is a DATUM, not a label. Inland water sits at its own local
   * level and the only thing that knows that level is the terrain under it, so
   * a lake is levelled against the DEM. The sea does not work that way: it sits
   * at the sea datum by definition, everywhere, and the DEM is the worst
   * possible witness to where that is — over a harbour the raster is measuring
   * moored ships and terminal roofs, and reads metres above open water a few
   * metres away.
   *
   * Levelling the sea against the DEM is what dropped the sea surface below the
   * datum the quays are built on, which is what left every quay's underside
   * hanging in the air. See `waterLevelM` in osm-scene.
   */
  isSea?: boolean
  /**
   * The CENTRELINE of a watercourse drawn from a line, in flow direction, and
   * the width it was buffered to. The scene reads it to slope the surface
   * along the course instead of laying the whole ribbon level (hydro-network).
   */
  waterCourse?: { line: LatLonPoint[]; widthM: number }
  /**
   * A polygon that stitches the network: a junction pad, a river's mouth into
   * its lake or the sea, or the white water at a weir/waterfall/dam. `nodeKey`
   * names the network node whose water level it takes.
   */
  waterJoin?: { nodeKey: string; role: JoinPatch['role']; structure?: HydroStructure }
}

export interface FeatureStyle {
  /** Mapped street furniture — see FurnitureKind. */
  furniture?: FurnitureKind
  /** A power line, a turbine, a dam, a mast…: see infra-tags. Of the `furniture` kind. */
  infra?: Infra
  /** A town wall, one of its towers or gates: see city-wall-tags. `ring` is its footprint, not its line. */
  rampart?: Rampart
  /** Water dug round a walled place: it lies between walls, under its streets (moat-level). */
  moat?: boolean
  /**
   * The compass bearing an object FACES, degrees clockwise from north, from
   * OSM `direction` (numeric or a cardinal like `NE`). For a bench it is the
   * way a seated person looks; for a signal, the way its lenses point.
   */
  directionDeg?: number
  /** For furniture 'street_access': which way down, from where — see metro-entrance. */
  access?: StreetAccess
  /** Everything a station is made of under the street, in one feature that has
   *  no place of its own: the solver needs it whole — see station-levels. */
  stationParts?: StationPart[]
  /** On the same feature: names in other languages, by the local one. */
  names?: NameBook
  operators?: Operators
  /** For furniture 'garage_door': which way it looks, its size, open to the public. */
  garageDoor?: { outDeg: number; widthM: number; heightM: number; open: boolean
    /** Not a car park but a way through the building, this long, metres: see building-passages. */
    passageM?: number
    /** Free-standing: a roofed way in with no pit before it, this deep, or only its sign: see parking-seat. */
    form?: 'hood' | 'sign' | 'dock'; deepM?: number
    /** Of a 'dock': how many doors for lorries stand side by side (loading-docks). */
    bays?: number }
  /** For furniture 'shop_front': the way into a mapped shop, in the wall nearest to it (shop-fronts). */
  shopFront?: { outDeg: number; widthM: number; heightM: number; trade: ShopTrade; shut?: boolean }
  /** For furniture 'bus_stop': all its elements say, as one stop. */
  busStop?: BusStopInfo
  /** For furniture 'bus_island'. */
  busIsland?: BusIslandInfo
  /** A house of a mountain village, dressed as one (alpine-houses). An estimate. */
  alpine?: boolean | 'church' | 'hall' | 'snow'
  /** `lamp_mount`: `pole`, `wall`, `suspended`… a wall lamp has no column. */
  lampMount?: string
  /** For furniture 'artwork'. */
  artwork?: ArtworkKind
  /** For furniture 'playground'. */
  play?: PlayKind
  /** A linear barrier — see BarrierKind. */
  barrier?: BarrierKind
  /** Tagged barrier height, metres. */
  barrierHeightM?: number
  /** `wall` and `material` of a barrier, as mapped: see wall-plan. */
  wallType?: string
  /** `fence_type` — railings read nothing like chain link. */
  fenceType?: string
  /**
   * Which travel direction along its way a signal controls, from
   * `traffic_signals:direction` (or `direction`). Absent means unstated.
   */
  signalDirection?: 'forward' | 'backward' | 'both'
  /** A surface car park — paved, vehicular, and an area. */
  parking?: boolean
  /** What is said of its bays: how many, for whom, which way they lie (parking-bays). */
  lot?: { capacity?: number; disabled?: number; orientation?: 'perpendicular' | 'diagonal' | 'parallel'; coaches?: boolean; /** Kept clear of snow all winter: no planted islands. */ cleared?: boolean }
  /** A hard court or a playground floor — paved, and an area. */
  court?: boolean
  /** The first `sport` of a pitch: what its lines are (court-lines). */
  sport?: string
  /** A signal for pedestrians ONLY — a signalised crossing node. */
  pedestrianSignal?: boolean
  /** A vehicle signal that also carries the crossing's pedestrian heads. */
  crossingSignal?: boolean
  /**
   * A crossing mapped as a NODE on the road (`highway=crossing`), and how it is
   * painted. Its line is not mapped: it goes straight across the road there.
   */
  crossingNode?: CrossingMarkings
  /** A stop or give-way line mapped as a node on the road. */
  hold?: 'stop' | 'yield'
  /** Preserve vertical pedestrian access semantics through parsing. */
  accessKind?: 'stairs' | 'escalator' | 'elevator'
  stepCount?: number
  /** Stairs: which edges carry a handrail; undefined when nobody said. */
  handrail?: { left: boolean; right: boolean; centre: boolean }
  /** Stairs: width of the ramp strip beside the steps, metres. */
  stairRampM?: number
  /** Preserve basin semantics; a lake must never acquire invented fountain jets. */
  waterKind?: 'fountain' | 'pond' | 'lake' | 'river' | 'other'
  /** What water it is, finer than `waterKind` (water-kind). */
  waterBody?: WaterBody
  /** Flowing (river, canal), still (lake, pond, reservoir) or tidal (lagoon). */
  waterRegime?: WaterRegime
  /** '#rrggbb' from `building:colour` / `roof:colour`, when parseable. */
  wallColor?: string
  /**
   * `building:material` / `roof:material`, lowercased and unresolved.
   *
   * Kept raw rather than resolved to a tone here, because this file answers
   * WHAT A THING IS and `feature-variation` answers what it looks like.
   */
  wallMaterial?: string
  roofMaterial?: string
  roofColor?: string
  /**
   * What the building is for. Drives palette, proportion and roof — the levers
   * that stop a whole neighbourhood reading as one extruded material. Resolved
   * from tags here so the tags themselves never cross the worker boundary.
   */
  use?: BuildingUse
  /** A multi-storey car park, drawn as open decks: see parking-decks. */
  decks?: { levels?: number }
  /** A hall, a gate, a pagoda… of a Chinese temple or garden: see chinese-kinds. An estimate. */
  chinese?: ChineseForm
  /** A stone office of the treaty-port years, and a brick row of a lane quarter: see chinese-fabric. Estimates. */
  masonry?: MasonryForm
  lane?: LaneForm
  /** A church or a palace of stone, and every part of one: see stone-front. */
  stone?: StoneStyle
  /** A block of flats or a terrace of a known way of building: see housing-estates. */
  housing?: HousingStyle
  /** For kind 'furniture': bicycle stands, bins, a washing line: see housing-yards. */
  yard?: YardStyle
  /** For kind 'furniture': a gate, a lifting barrier, a height limit; for a fence, where it has one. See gates. */
  gate?: GateStyle
  gates?: GateGap[]
  /** A shopping centre or a department store, or a building of one: see mall-form. */
  mall?: boolean
  /** What an ordinary building of an East Asian city is, and which of its walls look at a street: see street-forms. An estimate. */
  street?: StreetStyle
  /** A tall store in a street, or a narrow building of shops with its signs: see mall-kinds. */
  store?: StoreStyle
  /** A building of a shrine or a temple in Japan, or a gateway or lantern of one: see japanese-halls. */
  sacred?: SacredStyle
  /** A wooden town house of an old Japanese city (japanese-town, machiya). */
  machiya?: MachiyaStyle
  /** What stands over a lane (japan-lanes): an arcade, a canopy, rows of gateways. */
  laneRoof?: LaneRoof
  /** A wall under a little tiled roof, as round the temples and old houses of Japan: of plaster, of dark boards, or of earth with a rank's white lines. */
  roofedWall?: 'plaster' | 'lined' | 'boards'
  /** A bridge with the wooden balustrade of an old Japanese one. */
  timberRail?: true
  /** A garden of an old Japanese city: raked gravel or clipped shrubs (japan-gardens). */
  garden?: GardenStyle
  /** A house on its own plot, or one volume of it (villas). */
  villa?: VillaStyle
  /** What kind of graves a cemetery has (graves). */
  graves?: GraveStyle
  /** A wood of bamboo: stems, not crowns. */
  bamboo?: true
  /** `building:levels:underground`, counted. Their depth is not. */
  undergroundLevels?: number
  /** Outlines of the car parks on its roof. */
  roofLots?: LatLonPoint[][]
  /** `roof:shape`, normalised to the shapes we can actually build. */
  roofShape: RoofShape
  /** Explicit open-sided roof/canopy; supports are approximate. */
  /** A station building big enough to be a hall: tall bays of glass, not windows. */
  stationHall?: boolean
  openCanopy?: boolean
  /** Drawn as part of a raised station (station-form), not as a block or a slab: its group. */
  raisedStation?: string
  /**
   * A monument whose form is stated by its tag and cannot be extruded from the
   * outline — see `monumentShape`. Overrides walls and roof entirely.
   */
  monument?: MonumentShape
  /**
   * True when `roof:shape` was actually present. Without this, "the mapper says
   * flat" and "nobody said anything" are the same value, and the renderer has
   * no way to know whether it is allowed to infer a pitch from what the building
   * IS — which is the only way most of the world gets a roof, since barely a few
   * per cent of buildings carry the tag.
   */
  roofTagged?: boolean
  /** Roof height in metres for non-flat roofs. */
  roofHeightM: number
  /** Canopy radius (trees), metres. */
  crownRadiusM?: number
  /** Canopy silhouette (trees), resolved from `leaf_type`. */
  treeShape?: TreeShape
  /** Rail features: a corridor of track, or a station platform slab. */
  railKind?: 'track' | 'platform'
  railGaugeM?: number
  railSystem?: string
  /** The line's own colour, as mapped (`colour`). */
  railColour?: string
  /** A siding, a yard track or a crossover: no line of its own. */
  railService?: boolean
  /** Which way trains run on it, along its points: `railway:preferred_direction`, `oneway`. */
  railRuns?: 1 | -1
  overheadWire?: boolean
  /** A high-speed line, by its tag. */
  railFast?: boolean
  platformHeightM?: number
  /** Its height is mapped, not worked out from its trains (station-platforms). */
  platformTagged?: boolean
  /** A platform with a roof by its tags, whether or not anybody drew the roof. */
  sheltered?: boolean
  /** The tracks a platform serves: it is as high as they are. */
  platformTracks?: string[]
  /** Its numbers, its floor and what stands on it, as mapped, and the name of its station. */
  platformFacts?: PlatformFacts
  /** In detail it is drawn as a strip along its track (platforms/), and not as a slab. */
  platformStrip?: boolean
  /** The stairs and escalators mapped on it. */
  platformStairs?: PlatformStair[]
  /** A lift mapped on a platform, going up from it: that platform. */
  platformLift?: string
  /** Mapped over the tracks that run through its outline: it starts above their wires (platforms/over-tracks). */
  overTracks?: boolean
  /** A station on a list of monuments: nothing is made up on its roof. */
  listed?: boolean
  /** The ways into a station building, on its wall, and the name over them. */
  stationFront?: StationFront
  /** The platform as drawn, its edge kept clear of the trains; the mapped one is `ring`. */
  clearRing?: LatLonPoint[]
  /** The storey over the street a track runs on, as mapped. */
  storey?: number
  /**
   * A walkable DECK, or a rubble MOLE.
   *
   * A pier and a quay are surfaces people stand on; a breakwater and a groyne
   * are armour, higher out of the water and never walked. One height and one
   * tone for both would make a marina look like a sea wall.
   */
  pierKind?: PierKind
  /** `floating=*`, when it says. Absent: judged from the place (port-waterfront). */
  floating?: boolean
  /** What stands on it, when it is a crane. */
  crane?: 'gantry' | 'portal' | 'tower' | 'jib'
  /**
   * What the way is PAVED IN, when the survey says so.
   *
   * Kept alongside `tone` rather than folded into it: a colour is one decision
   * this answers, and grain, reflectance and the detail tile are others that
   * will want the same fact rather than a second guess at it.
   */
  surface?: SurfaceMaterial
  /**
   * A marked pedestrian crossing. Rendered as paint on the carriageway rather
   * than as a footpath of its own — which is what it is, and drawing it as a
   * tan strip across the asphalt was plainly wrong.
   */
  crossing?: boolean
  /**
   * How the crossing is painted, from `crossing:markings`.
   *
   * `zebra` is broad stripes ACROSS the pedestrian path. `lines`, `dashes` and
   * `dots` are not stripes at all — they mark the two long EDGES of the
   * crossing, which is a different drawing entirely. Barcelona states a
   * non-zebra kind on 56 crossing ways, `dots` alone on 37, and every one of
   * them was being painted as a zebra.
   *
   * Absent, `yes`, or a value we do not know falls back to zebra — the same
   * documented default `isCrossing` already applies to an untagged crossing.
   */
  crossingMarkings?: CrossingMarkings
  /**
   * Mapped lane count on a carriageway. Width already accounts for it, but the
   * MARKINGS cannot be inferred from width alone — a 12 m one-way slip road and
   * a 12 m four-lane avenue are the same ribbon and want different paint.
   */
  lanes?: number
  /** Traffic runs one way only — so there is no centre line to divide it. */
  oneway?: boolean
  /**
   * Raw `turn:lanes`, unparsed.
   *
   * Kept raw because validating it needs the LANE COUNT, and the two travel to
   * the renderer together anyway. Mapped on 52 ways in the Barcelona patch and
   * on ZERO in Lujiazui — this feature is data-gated, not city-gated.
   */
  turnLanes?: string
  /** `roof:orientation=across`: the ridge runs on the SHORT axis, not the long. */
  roofAcross?: boolean
  /**
   * `roof:angle`, degrees from horizontal. With the footprint's span it IS
   * the roof's height, so it answers when `roof:height` does not.
   */
  roofAngleDeg?: number
  /** `roof:levels` is stated, so a height made of storeys has the roof in it already. */
  roofCounted?: boolean
  /** True when `roofHeightM` was stated (`roof:height` / `roof:levels`), not the placeholder. */
  roofHeightTagged?: boolean
  /**
   * `roof:direction`: the compass bearing a roof's slope FACES (downhill).
   * Decides which side of a mono-pitch is low.
   */
  roofDirectionDeg?: number
  /**
   * `oneway=-1`: one-way AGAINST the way's own direction.
   *
   * Nothing in the measured district uses it, so it earns its place here only
   * because of what it costs to ignore: direction arrows are the one marking
   * whose whole job is to be read, and drawing a street's arrows backwards is a
   * worse answer than drawing none.
   */
  onewayReverse?: boolean
  /**
   * `junction=roundabout|circular`. Distinct from `oneway`, which a roundabout
   * also implies: this one says the way is a RING, and a ring has a centre that
   * has to be surfaced or the basemap shows through it.
   */
  roundabout?: boolean
  /** The pavement either side of a street — see `sidewalks`. */
  sidewalk?: SidewalkSides
  /** The way IS a pavement (`footway=sidewalk`) or the refuge in the middle of a street. */
  sidewalkWay?: boolean
  /** The road class, without `_link`: what decides edge lines, gores and kerbs. */
  highway?: string
  /** A slip road (`*_link`). */
  link?: boolean
  /** On a bridge, or its outline: what the tags say about how it is built. */
  bridge?: BridgeEvidence
  /** Said by a tag, for whoever is shown a number (map-object-info): the width, the gauge, storeys, the signed headroom. */
  widthFrom?: 'width'
  gaugeTagged?: boolean
  levels?: number
  maxHeightM?: number
  /** `lit=yes`, and `destination`: somebody saw lamps, and signs over the road. */
  lit?: boolean
  signed?: boolean
  /** Raw `turn:lanes:backward`: the turns of traffic going against the way. */
  turnLanesBackward?: string
  /** Bus and cycle lane tags, read by `lane-tags` once the driving side is known. */
  laneTags?: Record<string, string>
  /**
   * A figure laid into a paved floor. `compass` is a wind rose — the commonest
   * floor mosaic there is, and the heart of Plaça de Catalunya.
   */
  inlay?: 'compass'
  /**
   * Carriageway, footpath or track. Decides which NETWORK the way is solved in
   * as well as how it is surfaced — see RoadClass.
   */
  roadClass?: RoadClass
  /**
   * What is growing on a patch of greenery — see GreenCover. Absent on
   * everything that is not `kind === 'green'`.
   */
  cover?: GreenCover
  /** Its trees are planted by somebody else (alpine-woods): the district seeds none here. */
  plantedApart?: boolean
  /** `natural=wetland`: grass to the palette, reeds to its banks (lake-banks). */
  wetland?: boolean
  /** Which species that cover grows, for the seeded canopy. */
  coverShape?: TreeShape
  /**
   * How coarse the surface is, 0-1 — a mown pitch vs heath, fine beach sand vs
   * shingle, an ice field vs loose scree. Drives grain size, ripple wavelength
   * and bump strength in the procedural materials. One number instead of a
   * material enum because it has to travel as a per-vertex attribute on a
   * merged geometry, where a whole layer shares ONE material.
   */
  roughness?: number
  /** Overhead line present — drives the catenary masts along a track. */
  electrified?: boolean
  /**
   * Base RGB for a surface, by what it actually is — greenery (forest vs lawn),
   * road (motorway vs footpath), rail (ballast vs platform).
   * Resolved HERE rather than shipping raw tags to the renderer: a
   * neighbourhood is thousands of features, and cloning every tag map across
   * the worker boundary would cost far more than the few numbers we need.
   */
  tone?: [number, number, number]
}

/**
 * Roof shapes we model. OSM has dozens; these three cover the overwhelming
 * majority of tagged buildings, and anything else degrades to `flat` rather
 * than being approximated by a shape that would look wrong.
 */
/** The shapes `crossing:markings` distinguishes that we can actually draw. */
export type CrossingMarkings = 'zebra' | 'edges' | 'dashes' | 'dots'

/**
 * Which of those a `crossing:markings` value asks for.
 *
 * A multi-valued tag (`zebra;dots` is real in Barcelona) takes its FIRST value:
 * the combinations are a zebra with edge lines added, and the zebra is the part
 * that reads at map scale.
 */
export function parseCrossingMarkings(raw: string | undefined): CrossingMarkings {
  switch ((raw ?? '').split(';')[0].trim().toLowerCase()) {
    case 'lines':
    case 'solid':
      return 'edges'
    case 'dashes':
      return 'dashes'
    case 'dots':
      return 'dots'
    // `zebra`, `ladder`, `yes`, anything unknown, and an absent tag: the
    // documented default for a crossing nobody has described.
    default:
      return 'zebra'
  }
}

export type RoofShape = 'flat' | 'gabled' | 'hipped' | 'gambrel' | 'pyramidal' | 'skillion' | 'dome' | 'mansard'
  | 'half-hipped' | 'saltbox' | 'truncated' | 'barrel'

/**
 * What a building is FOR, in the few categories that change how it looks.
 *
 * Not a taxonomy of OSM's `building` key — that has hundreds of values and
 * almost none of them change a facade. These are the ones that do: a house is
 * small, low and pitched wherever you are; a temple has a deep dark roof and a
 * palette nothing else shares; a shed is corrugated metal; a tower block is
 * glazed. Everything unrecognised is `generic`, which is honest — `building=yes`
 * is the most common value in the database and it tells us nothing.
 *
 * The point of resolving this HERE is that the tags never cross the worker
 * boundary. One short enum travels instead of a map of strings per building, on
 * a payload that is routinely two and a half thousand buildings.
 */
export type BuildingUse =
  | 'house' | 'apartments' | 'tower' | 'temple' | 'shrine'
  | 'industrial' | 'retail' | 'civic' | 'shed' | 'generic'

const USE_BY_BUILDING: Record<string, BuildingUse> = {
  house: 'house', detached: 'house', semidetached_house: 'house',
  terrace: 'house', bungalow: 'house', hut: 'shed', cabin: 'house',
  farm: 'house', static_caravan: 'house', houseboat: 'shed',

  apartments: 'apartments', residential: 'apartments', dormitory: 'apartments',

  temple: 'temple', shrine: 'shrine', pagoda: 'temple',
  church: 'temple', chapel: 'temple', cathedral: 'temple',
  mosque: 'temple', synagogue: 'temple', monastery: 'temple',

  industrial: 'industrial', warehouse: 'industrial', factory: 'industrial',
  manufacture: 'industrial', hangar: 'industrial', silo: 'industrial',
  storage_tank: 'industrial',

  retail: 'retail', commercial: 'retail', shop: 'retail',
  supermarket: 'retail', kiosk: 'retail', office: 'tower',

  civic: 'civic', public: 'civic', government: 'civic', hospital: 'civic', palace: 'civic',
  school: 'civic', university: 'civic', college: 'civic', museum: 'civic',
  train_station: 'civic', stadium: 'civic', sports_hall: 'civic',

  shed: 'shed', garage: 'shed', garages: 'shed', carport: 'shed',
  greenhouse: 'shed', roof: 'shed', service: 'shed',
}

/** `amenity` and `historic` answer for a building the `building` key does not. */
const USE_BY_AMENITY: Record<string, BuildingUse> = {
  place_of_worship: 'temple', townhall: 'civic', school: 'civic',
  hospital: 'civic', university: 'civic', college: 'civic', library: 'civic',
  marketplace: 'retail',
}

/**
 * What a building is for, from its tags.
 *
 * Order encodes precedence: an explicit `building` value is the mapper's own
 * answer and wins; `amenity` fills in for the very common
 * `building=yes` + `amenity=place_of_worship`; and a Shinto shrine is
 * distinguished from a Buddhist temple through `religion`, because the two look
 * nothing alike and OSM does carry the difference.
 */
export function buildingUse(tags: Record<string, string> | undefined): BuildingUse {
  const t = tags ?? {}
  const raw = (t['building'] ?? '').toLowerCase()
  let use = USE_BY_BUILDING[raw] ?? USE_BY_AMENITY[(t['amenity'] ?? '').toLowerCase()]

  if (!use && (t['historic'] ?? '').toLowerCase() === 'temple') use = 'temple'
  // A building that is also a bridge is a passage between two others: nobody lives in it.
  if (!use && (t['man_made'] === 'bridge' || raw === 'bridge' || t['indoor'] === 'corridor')) use = 'civic'
  if (!use) use = 'generic'

  if (use === 'temple' || use === 'shrine') {
    const religion = (t['religion'] ?? '').toLowerCase()
    if (religion === 'shinto') return 'shrine'
    if (religion === 'buddhist' || religion === 'taoist') return 'temple'
  }
  return use
}

// ── Tag → kind classification ──────────────────────────────────────────────────

const GREEN_LEISURE = new Set(['park', 'garden', 'pitch', 'golf_course', 'common', 'nature_reserve'])
const GREEN_LANDUSE = new Set([
  'grass', 'forest', 'meadow', 'village_green', 'recreation_ground',
  'allotments', 'orchard', 'vineyard', 'cemetery',
])
const GREEN_NATURAL = new Set(['wood', 'scrub', 'grassland', 'heath', 'wetland'])

/**
 * What is GROWING on a patch of greenery, as distinct from what colour it is.
 *
 * The tone helpers already say a forest is darker than a lawn. This says the
 * forest has trees ON it — which is the difference between a wooded hillside and
 * a dark green carpet, and it was the single biggest thing missing from the map.
 * Until this existed the only trees in the scene were `natural=tree` nodes, so a
 * `landuse=forest` polygon rendered as flat baize: measured on a Kyoto site, 205
 * greenery polygons against 555 mapped tree nodes, and the wooded slopes east of
 * the city were moquette.
 *
 * Five classes, because they need five genuinely different treatments:
 *   forest  — closed canopy, trees touching, ground barely visible.
 *   shrub   — scrub and heath: low, dense, no trunk worth drawing.
 *   orchard — planted in ROWS. A grid reads as agriculture instantly, and
 *             scattering an orchard is the tell that nobody looked at the tag.
 *   park    — specimen trees over mown grass, well spaced.
 *   bare    — a pitch, a lawn, a meadow. Grass, and that is all.
 */
export type GreenCover = 'forest' | 'shrub' | 'orchard' | 'park' | 'bare'

/** Nominal spacing between stems per cover class, metres. */
export const COVER_SPACING_M: Record<GreenCover, number> = {
  // Not real forestry density — a managed wood is hundreds of stems a hectare
  // and no browser will draw that. This is the spacing at which crowns of the
  // size OSM implies MEET, which is what the eye reads as "closed canopy".
  forest: 9,
  shrub: 5,
  orchard: 7,
  park: 18,
  bare: 0,
}

/** Canopy radius and height per class, metres, before per-tree variation. */
export const COVER_TREE_SIZE: Record<GreenCover, { radiusM: number; heightM: number }> = {
  forest: { radiusM: 4.5, heightM: 14 },
  shrub: { radiusM: 1.6, heightM: 2.2 },
  orchard: { radiusM: 2.6, heightM: 5 },
  park: { radiusM: 5.0, heightM: 12 },
  bare: { radiusM: 0, heightM: 0 },
}

/**
 * What grows here, from the tags.
 *
 * `bare` is the default rather than `park`: inventing trees over a sports pitch
 * or a cemetery lawn is a worse error than leaving a genuine park thin, because
 * one is a plausible omission and the other is a statement about the site that
 * is simply false.
 */
/** A mapped tree's species, else its genus, as tagged. Never guessed (T-354k). */
export function treeTaxon(tags: Record<string, string> | undefined): string | undefined {
  const t = tags ?? {}
  const v = (t['species'] ?? t['genus'] ?? t['taxon'] ?? '').trim()
  return v || undefined
}

export function greenCover(tags: Record<string, string> | undefined): GreenCover {
  const t = tags ?? {}
  const landuse = (t['landuse'] ?? '').toLowerCase()
  const natural = (t['natural'] ?? '').toLowerCase()
  const leisure = (t['leisure'] ?? '').toLowerCase()

  if (natural === 'wood' || landuse === 'forest') return 'forest'
  if (natural === 'scrub' || natural === 'heath') return 'shrub'
  if (landuse === 'orchard' || landuse === 'vineyard') return 'orchard'
  if (leisure === 'park' || leisure === 'garden' || leisure === 'nature_reserve') return 'park'
  if (leisure === 'common' || landuse === 'village_green') return 'park'
  // grass, meadow, pitch, golf_course, cemetery, allotments, grassland, wetland.
  return 'bare'
}

/**
 * Which species a patch of greenery grows, WHEN THE TAGS SAY SO — and
 * `undefined` when they do not.
 *
 * The absence is the point. This used to answer 'broadleaf' for everything
 * untagged, and almost nothing is tagged: measured over a 1.4 km box on Kyoto,
 * 8 289 of 8 292 seeded trees came out broadleaf, on hillsides that are sugi
 * and hinoki plantation. That is the same mistake the facade palette made —
 * one European default applied to the whole planet — and it costs more here,
 * because a whole wood of one silhouette is precisely the uniformity the
 * seeding exists to break.
 *
 * So the guess moves to where the site's coordinates are known, and this
 * function is left saying only what the data says. See `coverSpeciesMix`.
 */
export function coverTreeShape(
  cover: GreenCover, tags: Record<string, string> | undefined,
): TreeShape | undefined {
  const t = tags ?? {}
  const leaf = (t['leaf_type'] ?? '').toLowerCase()
  if (leaf === 'needleleaved') return 'needleleaf'
  if (leaf === 'broadleaved') return 'broadleaf'
  // A vineyard is columnar rows. This one IS from the tags — `landuse=vineyard`
  // says what is planted, so it belongs here and not in the regional guess.
  if (cover === 'orchard' && (t['landuse'] ?? '') === 'vineyard') return 'columnar'
  return undefined
}

/** Loose mineral ground: beaches, dunes, river bars, golf bunkers. */
const SAND_NATURAL = new Set(['beach', 'sand', 'dune', 'shingle', 'mud'])

/** Solid or broken mineral ground, plus permanent ice. */
const ROCK_NATURAL = new Set(['bare_rock', 'rock', 'scree', 'stone', 'glacier'])

/**
 * Road classes worth drawing. Excludes what is not a carriageway (crossings and
 * bus stops are nodes) and what does not exist yet — a proposed motorway drawn
 * as asphalt is a lie about the site.
 */
const ROAD_VALUES = new Set([
  'motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link',
  'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified',
  'residential', 'living_street', 'service', 'pedestrian', 'footway', 'path',
  'cycleway', 'track', 'steps',
  // A road only buses use: a terminal is made of them.
  'busway',
])

/** Rail we draw. Abandoned, disused and proposed alignments are deliberately out. */
const RAIL_VALUES = new Set([
  'rail', 'light_rail', 'subway', 'tram', 'narrow_gauge', 'monorail',
  'funicular', 'preserved', 'platform',
])

/** Per-class carriageway width when the way carries neither width nor lanes. */
/** Width of a marked crossing band, metres. */
export const CROSSING_BAND_M = 4

const ROAD_DEFAULT_WIDTH: Record<string, number> = {
  motorway: 14, motorway_link: 7, trunk: 12, trunk_link: 7,
  primary: 10, primary_link: 6, secondary: 9, secondary_link: 6,
  tertiary: 8, tertiary_link: 5.5, unclassified: 6.5, residential: 6.5,
  living_street: 5.5, service: 4, pedestrian: 5, footway: 2,
  path: 1.6, cycleway: 2.2, track: 3, steps: 2, busway: 7,
}

/**
 * Carriageway width in metres: an explicit `width` wins, else lanes x 3.2 m plus
 * a shoulder on the fast classes, else the per-class default.
 */
export function roadWidth(tags: Record<string, string> | undefined): number {
  const t = tags ?? {}
  const explicit = parseLengthM(t['width'])
  if (explicit && explicit > 0) return Math.min(40, explicit)
  const cls = t['highway'] ?? ''
  const lanes = parseFloat(t['lanes'] ?? '')
  if (Number.isFinite(lanes) && lanes > 0) {
    const shoulder = cls.startsWith('motorway') || cls.startsWith('trunk') ? 2.5 : 0.6
    return Math.min(40, lanes * 3.2 + shoulder)
  }
  // A stair with a street's name IS the street: it fills the gap between two
  // rows of houses. The default is the flight at the end of a garden path.
  if (cls === 'steps') {
    if (t['conveying'] && t['conveying'] !== 'no') return ESCALATOR_WIDTH_M
    if (t['name']) return NAMED_STEPS_WIDTH_M
  }
  const base = ROAD_DEFAULT_WIDTH[cls] ?? 6
  // A FOOTWAY ON A BRIDGE IS NOT A GARDEN PATH.
  //
  // The 2 m default is a park path: the width of somewhere one person walks
  // and another squeezes past. A footway carrying `bridge=yes` is a built
  // structure with an abutment at each end and something underneath it, and
  // nobody builds one of those 2 m wide.
  //
  // It matters here because the survey does not say. Over Lujiazui — 137
  // layered ways around the Oriental Pearl, 31 of them elevated footways
  // linking the malls — NOT ONE carries a `width`. Every deck in that district
  // was drawn at the park-path default, which is why a public walkway three
  // storeys up read as a service catwalk.
  //
  // Still a fallback, and a wider one is still a guess. But an explicit `width`
  // continues to win outright above, so this only ever fills a silence, and it
  // fills it with the kind of thing that actually gets built.
  if (ELEVATED_DECK_MIN_WIDTH_M[cls] !== undefined && isElevated(t)) {
    return Math.max(base, ELEVATED_DECK_MIN_WIDTH_M[cls])
  }
  return base
}

/** Estimated width of a stair that is a street of its own, metres. */
const NAMED_STEPS_WIDTH_M = 3.2
/** Between the balustrades of one escalator: two people abreast. */
const ESCALATOR_WIDTH_M = 1.1

/** True where the tags put a way clear of the ground on a structure. */
function isElevated(t: Record<string, string>): boolean {
  const bridge = t['bridge']
  if (bridge && bridge !== 'no') return true
  const layer = Number.parseInt(t['layer'] ?? '', 10)
  return Number.isFinite(layer) && layer > 0
}

/**
 * Least width a class is built to once it is carried on a structure, metres.
 *
 * Only the classes whose ground default is a personal-scale path: a road keeps
 * its carriageway width on a viaduct, because that is what it is for.
 */
const ELEVATED_DECK_MIN_WIDTH_M: Record<string, number> = {
  footway: 5, path: 4, cycleway: 4, steps: 2.4, pedestrian: 6,
}

/** The way trains run on a track, when somebody mapped it. */
function railRuns(t: Record<string, string>): { railRuns?: 1 | -1 } {
  const way = t['railway:preferred_direction'], one = t['oneway']
  if (way === 'forward' || one === 'yes') return { railRuns: 1 }
  return way === 'backward' || one === '-1' ? { railRuns: -1 } : {}
}

/**
 * Rail corridor width: the ballast shoulder, not the 1.435 m gauge — a track
 * occupies about 4.5 m of ground, and `tracks` multiplies it.
 */
export function railWidth(tags: Record<string, string> | undefined): number {
  const t = tags ?? {}
  const explicit = parseLengthM(t['width'])
  if (explicit && explicit > 0) return Math.min(60, explicit)
  const tracks = parseFloat(t['tracks'] ?? '')
  const n = Number.isFinite(tracks) && tracks > 0 ? tracks : 1
  const light = t['railway'] === 'tram' || t['railway'] === 'subway'
  return Math.min(60, n * (light ? 3.2 : 4.5))
}

/**
 * What a way is PAVED IN, from `surface=*`.
 *
 * SEMANTIC EVIDENCE: `surface` states the material directly, which `highway`
 * only ever proxied. Measured on the benchmark harbour, 93 of 311 elements —
 * 30 % — carry it, and 36 of those are `paving_stones` against 40 `asphalt`:
 * close to half the paved ground in the box is stone, and every metre of it was
 * being drawn as tarmac. That is the difference between a seafront promenade
 * and a service road, and it was thrown away at parse time.
 *
 * Closed set on purpose. OSM's surface vocabulary has a long tail of values
 * nobody can render distinctly, and an unrecognised one returns undefined so
 * the class default stands rather than a guess.
 */
export type SurfaceMaterial =
  | 'asphalt' | 'concrete' | 'paving_stones' | 'sett' | 'cobblestone'
  | 'gravel' | 'compacted' | 'ground' | 'sand' | 'grass' | 'wood' | 'metal'

const SURFACE_ALIASES: Record<string, SurfaceMaterial> = {
  asphalt: 'asphalt', chipseal: 'asphalt', bitumen: 'asphalt',
  concrete: 'concrete', 'concrete:plates': 'concrete', 'concrete:lanes': 'concrete',
  paving_stones: 'paving_stones', paved: 'concrete', bricks: 'paving_stones',
  brick: 'paving_stones', paving_stones_lanes: 'paving_stones',
  sett: 'sett', cobblestone: 'cobblestone', unhewn_cobblestone: 'cobblestone',
  gravel: 'gravel', fine_gravel: 'gravel', pebblestone: 'gravel',
  compacted: 'compacted', ground: 'ground', dirt: 'ground', earth: 'ground',
  mud: 'ground', unpaved: 'compacted',
  sand: 'sand', grass: 'grass', wood: 'wood', metal: 'metal',
}

/** Normalise `surface=*` to something the renderer can actually draw. */
export function normalizeSurface(raw: string | undefined): SurfaceMaterial | undefined {
  if (!raw) return undefined
  return SURFACE_ALIASES[raw.trim().toLowerCase()]
}

/**
 * Colour per material.
 *
 * ASPHALT IS DELIBERATELY ABSENT. `ROAD_TONES` below is already an asphalt
 * ramp — it darkens with importance, because a trunk road really is blacker
 * than a lane — so a way that says `surface=asphalt` is confirming the default,
 * not overriding it. Every other value genuinely leaves that ramp.
 */
const SURFACE_TONES: Partial<Record<SurfaceMaterial, [number, number, number]>> = {
  concrete:       [0.3, 0.295, 0.28],
  paving_stones:  [0.31, 0.285, 0.245],
  sett:           [0.205, 0.19, 0.172],
  cobblestone:    [0.215, 0.195, 0.17],
  gravel:         [0.3, 0.265, 0.21],
  compacted:      [0.33, 0.27, 0.185],
  ground:         [0.225, 0.165, 0.11],
  sand:           [0.5, 0.41, 0.27],
  grass:          [0.15, 0.2, 0.07],
  wood:           [0.215, 0.135, 0.075],
  metal:          [0.21, 0.22, 0.24],
}

/**
 * Grain per material, on the same scale as ROAD_CLASS_ROUGHNESS.
 *
 * The class table guesses this from what a way is FOR; the surface tag says
 * what it is MADE OF, which is the thing roughness is actually about.
 */
export const SURFACE_ROUGHNESS: Record<SurfaceMaterial, number> = {
  asphalt: 0.22, metal: 0.15, concrete: 0.30, wood: 0.40,
  paving_stones: 0.55, grass: 0.60, sand: 0.65, compacted: 0.70,
  sett: 0.72, ground: 0.75, cobblestone: 0.80, gravel: 0.85,
}

/** Asphalt darkens with importance; unpaved ways go warm. As displayed: decoded where it is read. */
const ROAD_TONES: Record<string, [number, number, number]> = {
  motorway: [0.30, 0.30, 0.33], trunk: [0.32, 0.32, 0.35],
  primary: [0.35, 0.35, 0.38], secondary: [0.37, 0.37, 0.40],
  tertiary: [0.39, 0.39, 0.41], unclassified: [0.41, 0.41, 0.43],
  residential: [0.41, 0.41, 0.43], living_street: [0.43, 0.43, 0.45],
  service: [0.44, 0.44, 0.46], pedestrian: [0.50, 0.47, 0.44],
  footway: [0.52, 0.46, 0.39], path: [0.50, 0.44, 0.36],
  cycleway: [0.44, 0.33, 0.30], track: [0.47, 0.43, 0.34],
  steps: [0.50, 0.46, 0.42],
}

/**
 * What KIND of way this is, beyond how wide it is.
 *
 * OSM files a footpath and a motorway under the same `highway` key, and until
 * this existed the renderer took it literally: a 1.6 m path was buffered,
 * kerbed, surfaced and — worst of all — solved for junctions as though it were
 * a carriageway. Two things came out of that. A footway looked like a road in
 * miniature, and, far more damaging, a footway ENDING on an avenue split that
 * avenue in two and created a three-armed junction whose outer arms are nearly
 * antiparallel — the exact configuration whose border intersection lands
 * hundreds of metres away and drags tens of metres of asphalt with it.
 *
 * The class is what lets the mesh stage keep the two networks apart, and what
 * gives each its own surface instead of one tin of asphalt for everything.
 */
export type RoadClass = 'vehicular' | 'pedestrian' | 'track'

/** Ways people walk or cycle on. Not carriageways, whatever the tag says. */
const PEDESTRIAN_HIGHWAYS = new Set([
  'footway', 'path', 'steps', 'pedestrian', 'cycleway', 'corridor', 'bridleway',
])

/**
 * What class a way belongs to. `track` is its own answer rather than being
 * lumped in with either: it carries vehicles, so calling it a footpath is
 * wrong, but it is unpaved and three metres wide, so putting it in the road
 * network alongside a trunk reintroduces the very junction it should not make.
 */
/**
 * What a linear feature is FOR — the axis the vertical model reasons on.
 *
 * Kept next to `roadClass` because it is the same distinction seen from the
 * vertical side: a footway and an avenue want different clearances under them
 * and can be built to wildly different gradients, and a railway is stricter
 * than either.
 */
export function functionalType(
  kind: FeatureKind, cls: RoadClass | undefined,
): FunctionalType {
  if (kind === 'rail') return 'railway'
  if (kind === 'water') return 'water'
  return cls === 'pedestrian' ? 'pedestrian' : 'road'
}

export function roadClass(tags: Record<string, string> | undefined): RoadClass {
  const cls = (tags?.['highway'] ?? tags?.['area:highway'] ?? '').toLowerCase()
  if (cls === 'track') return 'track'
  // Courts and playgrounds are walked on, not driven on.
  const leisure = tags?.['leisure']
  if (!cls && (leisure === 'pitch' || leisure === 'playground')) return 'pedestrian'
  if (cls === 'sidewalk' || cls === 'crossing') return 'pedestrian'
  return PEDESTRIAN_HIGHWAYS.has(cls) ? 'pedestrian' : 'vehicular'
}

/**
 * How coarse each class of way reads, 0-1 — feeds the same `aRough` attribute
 * the ground layers use. Asphalt is fine and near-uniform; paving slabs and
 * gravel are not, and drawing a farm track with motorway grain is the tell
 * that one material is doing all the work.
 */
export const ROAD_CLASS_ROUGHNESS: Record<RoadClass, number> =
  { vehicular: 0.22, pedestrian: 0.5, track: 0.78 }

/**
 * Kerb drop at the edge of a way, metres.
 *
 * A carriageway sits in a kerbed channel; a footpath is flush with what it
 * crosses, and dropping it 16 cm like a road carved a trench through every
 * park. Steps and paths get the smallest lip that still separates them from
 * the ground they lie on.
 */
export const ROAD_CLASS_KERB_M: Record<RoadClass, number> =
  { vehicular: 0.16, pedestrian: 0.05, track: 0.03 }

/** Road-marking white, worn — the same paint as the centre line. */
const CROSSING_TONE: [number, number, number] = [0.82, 0.80, 0.72]

/**
 * A marked pedestrian crossing. `crossing=no` and unmarked crossings are
 * excluded: painting stripes where there is no paint would be inventing a
 * traffic control that is not there.
 */
/**
 * Is this CLOSED way a paved area rather than a ribbon?
 *
 * `area=yes` is the explicit answer and is always believed. The rest is the
 * case OSM leaves ambiguous and mappers routinely leave untagged: a
 * `highway=pedestrian` drawn as a closed loop.
 *
 * SEMANTIC EVIDENCE, and the reason the rule stops at `pedestrian`. A closed
 * `highway=footway` is usually a real loop — a path that goes round a pond and
 * comes back — and paving its interior would tarmac the pond. A closed
 * `highway=pedestrian` is a pedestrianised STREET or a square, and a square is
 * the only thing a closed one is ever drawn for. Measured on the benchmark
 * harbour: six closed pedestrian ways, five carrying `area=yes` and one not —
 * the Passeig del Mare Nostrum, 2 277 m2, 114 m from the model, drawn as a 5 m
 * loop with a hole through the middle where the promenade is.
 *
 * `area=no` is a statement and is honoured: somebody looked and said ribbon.
 */
/** Relation types that describe an area. One without a type is read as the old multipolygon. */
const AREA_RELATION_TYPES = new Set(['multipolygon', 'boundary', 'building'])
export function isAreaRelation(tags: Record<string, string> | undefined): boolean {
  const type = tags?.['type']
  return type === undefined || AREA_RELATION_TYPES.has(type)
}

export function isPavedArea(tags: Record<string, string> | undefined): boolean {
  const t = tags ?? {}
  if (isPavedArtwork(t)) return true
  if (t['area:highway'] && t['area:highway'] !== 'no') return true
  if (t['area'] === 'yes') return true
  if (t['area'] === 'no') return false
  // A hard court and a playground are paved ground too — see isHardPitch.
  if (isHardPitch(t) || t['leisure'] === 'playground') return true
  // A surface car park is paved ground — the bus apron by the cruise
  // terminals, the lots along the Moll de Barcelona — and it is only ever an area.
  if (isSurfaceParking(t)) return true
  if (t['place'] === 'square') return true
  return t['highway'] === 'pedestrian'
}

const HARD_SURFACES = new Set(['asphalt', 'concrete', 'paving_stones', 'tartan', 'acrylic', 'clay', 'paved', 'rubber', 'artificial_turf_no'])
const HARD_SPORTS = new Set(['basketball', 'table_tennis', 'multi', 'skateboard', 'tennis', 'handball', 'volleyball', 'padel', 'futsal', 'petanque', 'boules', 'fitness'])

/**
 * A pitch that is a COURT, not a lawn. Drawn with the grass material it was a
 * basketball court of green tufts — nine of the twelve pitches in the
 * Ciutadella box are courts (basketball, table tennis, multi-sport, skate).
 */
export function isHardPitch(t: Record<string, string>): boolean {
  if (t['leisure'] !== 'pitch') return false
  const surface = (t['surface'] ?? '').toLowerCase()
  if (surface === 'grass' || surface === 'artificial_turf' || surface === 'sand') return false
  if (HARD_SURFACES.has(surface)) return true
  return HARD_SPORTS.has((t['sport'] ?? '').split(';')[0].toLowerCase())
}

/** The paint of a court or the floor of a playground. */
/**
 * Artwork that IS the floor: a mosaic, a tiled compass rose, a pavement
 * design. Mapped as an area with `tourism=artwork`, and the only honest way to
 * draw one is as paving in its own tone — it is not an object to stand on a
 * plinth. The Rosa dels Vents in the middle of Plaça de Catalunya is one.
 */
export function isPavedArtwork(t: Record<string, string>): boolean {
  return t['tourism'] === 'artwork' && !t['building']
    && /^(tilework|mosaic|pavement)$/.test((t['artwork_type'] ?? '').toLowerCase())
}

/** Pale stone: the ground a floor mosaic is laid in. */
const PAVED_ARTWORK_TONE: [number, number, number] = [0.80, 0.77, 0.71]

/** A floor mosaic that is a wind rose, by its name in the languages mapped. */
export function compassInlay(t: Record<string, string>): 'compass' | undefined {
  if (!isPavedArtwork(t)) return undefined
  const names = Object.entries(t).filter(([k]) => k === 'name' || k.startsWith('name:') || k === 'description')
    .map(([, v]) => v).join(' ')
  return /\b(rosa dels vents|rosa de los vientos|rosa dos ventos|rosa dei venti|wind ?rose|compass ?rose|rose des vents|windrose|compass)\b/i.test(names)
    ? 'compass' : undefined
}

export function courtTone(t: Record<string, string>): [number, number, number] | undefined {
  if (isPavedArtwork(t)) return PAVED_ARTWORK_TONE
  if (t['leisure'] === 'playground') {
    const s = (t['surface'] ?? '').toLowerCase()
    if (s === 'rubber' || s === 'tartan') return [0.285, 0.085, 0.054]
    if (s === 'grass') return undefined
    // Sauló or sand: what Barcelona's playgrounds are floored with.
    return [0.531, 0.392, 0.205]
  }
  if (!isHardPitch(t)) return undefined
  const sport = (t['sport'] ?? '').split(';')[0].toLowerCase()
  const surface = (t['surface'] ?? '').toLowerCase()
  if (surface === 'clay') return [0.50, 0.27, 0.17]
  if (sport === 'table_tennis' || sport === 'skateboard' || sport === 'petanque' || sport === 'boules') return [0.342, 0.319, 0.274]
  // What somebody surveyed as bare is bare.
  if (surface === 'concrete' || surface === 'paving_stones' || surface === 'paved') return [0.27, 0.262, 0.245]
  if (surface === 'asphalt') return [0.17, 0.172, 0.178]
  // Estimated, and never a blue or a teal: under a sky that is water.
  if (sport === 'tennis' || sport === 'padel') return [0.17, 0.30, 0.19]
  // Basketball, multi-sport, handball: the brick red of a city court.
  return [0.40, 0.225, 0.165]
}

/**
 * A car park ON THE GROUND. The others are not ground: an underground one is
 * a hole nobody sees, a multi-storey one is a building (and mapped as one),
 * a rooftop one sits on somebody else's roof.
 */
export function isSurfaceParking(t: Record<string, string>): boolean {
  if (t['amenity'] !== 'parking' || t['building']) return false
  const kind = (t['parking'] ?? 'surface').toLowerCase()
  return kind === 'surface' || kind === 'lane' || kind === 'street_side'
}

function lotTags(t: Record<string, string>): FeatureStyle['lot'] {
  const count = (v: string | undefined): number | undefined => (/^\d+$/.test(v ?? '') ? Number(v) : undefined)
  const o = t['orientation'] ?? t['parking:orientation'] ?? ''
  return {
    capacity: count(t['capacity']), disabled: count(t['capacity:disabled']),
    orientation: o === 'perpendicular' || o === 'diagonal' || o === 'parallel' ? o : undefined,
    coaches: (t['bus'] === 'designated' || t['bus'] === 'yes' || t['capacity:bus'] !== undefined) && !t['capacity'] && !t['motorcar'] || undefined,
  }
}

export function isCrossing(tags: Record<string, string> | undefined): boolean {
  const t = tags ?? {}
  const marked = new Set(['marked', 'zebra', 'traffic_signals', 'uncontrolled'])
  if (t['footway'] === 'crossing' || t['cycleway'] === 'crossing' || t['highway'] === 'crossing') {
    const kind = t['crossing'] ?? t['crossing:markings'] ?? ''
    // An untagged footway=crossing is marked far more often than not; an
    // explicit "unmarked" or "no" is a statement and is honoured.
    if (kind === 'unmarked' || kind === 'no') return false
    return kind === '' || marked.has(kind) || t['crossing:markings'] === 'yes'
  }
  return false
}

/** `isCrossing`, minus the ones whose paint is stated to be missing. */
function isMarkedCrossing(t: Record<string, string>): boolean {
  return t['crossing:markings'] !== 'no' && t['crossing'] !== 'unmarked' && t['crossing'] !== 'no'
}

function crossingNodeOf(t: Record<string, string>): CrossingMarkings | undefined {
  const crosses = t['highway'] === 'crossing' || (t['highway'] === 'traffic_signals' && t['crossing'] === 'traffic_signals')
  return crosses && isMarkedCrossing(t) ? parseCrossingMarkings(t['crossing:markings']) : undefined
}

/**
 * What a road is paved in, when somebody says. `paved` only says that it is: on
 * a carriageway that is tarmac, not the pale concrete it means on a square.
 */
function roadSurface(tags: Record<string, string> | undefined): SurfaceMaterial | undefined {
  const raw = tags?.['surface']
  return raw === 'paved' && tags?.['highway'] && roadClass(tags) === 'vehicular' ? undefined : normalizeSurface(raw)
}

export function roadTone(tags: Record<string, string> | undefined): [number, number, number] {
  // The material beats the guess. `highway` only ever stood in for what a way
  // is paved in; when the survey says so outright, it wins.
  const surface = roadSurface(tags)
  const fromSurface = surface ? SURFACE_TONES[surface] : undefined
  if (fromSurface) return fromSurface
  const cls = (tags?.['highway'] ?? tags?.['area:highway'] ?? '').replace(/_link$/, '').replace(/^sidewalk$/, 'footway')
  return toLinear(ROAD_TONES[cls] ?? [0.41, 0.41, 0.43])
}

const WATER_LANDUSE = new Set(['reservoir', 'basin'])

/**
 * Watercourses mapped as a CENTRELINE rather than as an area.
 *
 * This is how most rivers are mapped, and until now they drew as nothing at
 * all: a site on a riverbank came back with dry ground where the river is.
 * `riverbank` (the area form) was handled; the line form is far more common.
 */
const WATERWAY_LINEAR = new Set(['river', 'stream', 'canal', 'ditch', 'drain'])

/**
 * In Japan every named brook is a `river` (川): the Takase of Kyoto, six metres wide, was drawn
 * twenty-two. One that is wide has its banks mapped as an area. The rest are as wide as a lane.
 */
const JAPAN_BROOK_M = 5
function narrowJapaneseRivers(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<{ type?: string; id?: number; tags?: Record<string, string> }>): void {
  const lines = features.filter((f) => f.kind === 'water' && f.waterCourse && f.waterCourse.widthM === WATERWAY_DEFAULT_WIDTH['river'])
  const first = lines[0]?.waterCourse!.line[0]
  if (!first || !inJapan(first.lat, first.lon)) return
  const plain = new Set(elements.filter((e) => e?.type === 'way' && e.tags?.['waterway'] === 'river' && !e.tags['width']).map((e) => `w${e.id}`))
  const areas = features.filter((f) => f.kind === 'water' && !f.waterCourse && f.ring && f.ring.length > 3)
  const within = (p: LatLonPoint, r: ReadonlyArray<LatLonPoint>): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].lat > p.lat) !== (r[j].lat > p.lat) && p.lon < ((r[j].lon - r[i].lon) * (p.lat - r[i].lat)) / (r[j].lat - r[i].lat) + r[i].lon) c = !c; return c }
  for (const f of lines) {
    const line = f.waterCourse!.line
    if (!plain.has(f.id) || [line[0], line[line.length >> 1], line[line.length - 1]].some((p) => areas.some((w) => within(p, w.ring!)))) continue
    const ring = bufferWaterway(line, JAPAN_BROOK_M)
    if (ring) { f.ring = ring; f.waterCourse = { line, widthM: JAPAN_BROOK_M } }
  }
}

/**
 * Surface width of a watercourse, metres. An explicit `width` wins; otherwise a
 * per-class default that is honest about scale — a stream is not a river, and
 * drawing both 20 m wide would put a canal through somebody's garden.
 */
const WATERWAY_DEFAULT_WIDTH: Record<string, number> = {
  river: 22, canal: 12, stream: 3, ditch: 1.6, drain: 1.6,
}

export function waterwayWidth(tags: Record<string, string> | undefined): number {
  const t = tags ?? {}
  const explicit = parseLengthM(t['width'])
  if (explicit && explicit > 0) return Math.min(400, explicit)
  return WATERWAY_DEFAULT_WIDTH[t['waterway'] ?? ''] ?? 6
}

/**
 * Is this thing somewhere other than on the ground we are drawing?
 *
 * OSM maps the whole solid: metro tunnels, culverted streams, service roads
 * inside a car park, the corridors of a shopping centre. All of it classifies
 * perfectly well as road, rail or water, and drawing it lays a network of
 * phantom streets and blue ribbons across parks and squares that in reality
 * have nothing on them at all. Measured on the Ciutadella box: 100 roads and
 * 50 railways in tunnel, 61 more indoors, and three culverted streams — a
 * spaghetti of asphalt through the park, and a river through the zoo.
 *
 * `layer` is deliberately NOT consulted, and that is the whole subtlety. A
 * negative layer means "below the thing it crosses", which is exactly what a
 * perfectly ordinary street does where a bridge passes over it. Using it here
 * would delete real streets in every city with a flyover. Only tags that say
 * "this is not on the surface" count, and they say it explicitly.
 *
 * `covered=yes` is likewise left alone: an arcade, a market hall or a gallery
 * IS the ground floor of the street, and people walk it.
 */
export function isBelowSurface(tags: Record<string, string> | undefined): boolean {
  const t = tags ?? {}
  const tunnel = t['tunnel']
  if (tunnel && tunnel !== 'no') return true
  if (t['location'] === 'underground' || t['location'] === 'underwater') return true
  if (t['indoor'] === 'yes') return true
  return false
}

/**
 * Should this feature be DISCARDED for being off the surface, given what it is?
 *
 * The blunt rule above deleted everything below grade, and for water, greenery
 * and buildings that is still exactly right: a culverted stream must not be
 * drawn as a blue ribbon through a park, and the corridors of a shopping centre
 * are not streets.
 *
 * For ROADS AND RAILWAYS it was wrong, and expensively so. A tunnel is not
 * scenery to be deleted, it is infrastructure to be drawn BELOW the surface —
 * and deleting it at parse time, before the session cache, meant no layer
 * toggle could ever bring it back. Worse, the rule caught `building_passage`:
 * 114 of the 226 tunnel-tagged ways in the benchmark district are arcades and
 * gateways that are the ground floor of the street, and every one of them
 * vanished. They are now kept, with `vertical.structure` recording how they sit.
 *
 * `indoor=yes` stays deleted for everything. An indoor corridor genuinely is
 * not a street, and drawing it lays a spaghetti of service ways through the
 * inside of every mall in the district.
 */
export function shouldDiscardBelowSurface(
  kind: FeatureKind, tags: Record<string, string> | undefined,
): boolean {
  const t = tags ?? {}
  if (t['indoor'] === 'yes') return true
  if (kind === 'road' || kind === 'rail') return false
  return isBelowSurface(t)
}

const BARRIER_VALUES = new Set<string>([
  'fence', 'wall', 'hedge', 'retaining_wall', 'guard_rail', 'city_wall', 'handrail',
])

/**
 * The silhouette an artwork has: a figure on a pedestal, a bust on a stele,
 * or anything else sculptural. Paintings, murals and installations are not
 * objects to stand in a park and are left out.
 */
export function artworkKindOf(t: Record<string, string>): ArtworkKind | undefined {
  if (t['building']) return undefined
  const type = (t['artwork_type'] ?? '').toLowerCase()
  const memorial = (t['memorial'] ?? '').toLowerCase()
  if (type === 'bust' || memorial === 'bust') return 'bust'
  if (type === 'statue' || memorial === 'statue') return 'statue'
  // A stone with no artist is a stone: the gardens of Kyoto have theirs mapped one by one.
  if (type === 'stone' && !t['artist_name'] && !isModernSculpture(t)) return 'rock'
  if (t['tourism'] === 'artwork' && /^(sculpture|stone|relief)$/.test(type)) {
    return isModernSculpture(t) || !t['name'] ? 'sculpture' : 'statue'
  }
  return undefined
}

/**
 * Is a mapped sculpture a modern piece rather than a figure? `artwork_type`
 * says "sculpture" for both the four bronze griffins of the Cascada and a
 * Corten slab; drawn as the abstract stand-in, the griffins were black fins
 * in the fountain basin. The tags that settle it are the subject, the
 * material and the date; a NAMED piece that states none of them is, in a
 * nineteenth-century park, far more often a figure.
 */
function isModernSculpture(t: Record<string, string>): boolean {
  const subject = (t['artwork_subject'] ?? '').toLowerCase()
  if (subject === 'abstract') return true
  if (subject === 'figurative' || subject === 'portrait') return false
  if (/steel|iron|metal|corten|aluminium|aluminum|glass|plastic/.test((t['material'] ?? '').toLowerCase())) return true
  const year = Number.parseInt(t['start_date'] ?? '', 10)
  return Number.isFinite(year) && year >= 1950
}

export function playKindOf(t: Record<string, string>): PlayKind | undefined {
  const p = (t['playground'] ?? '').toLowerCase()
  return p === 'slide' || p === 'springy' || p === 'swing' ? p : playGearOf(p)
}

/**
 * Where a court's net stands and which way it runs: across the middle of the
 * ring, along its SHORT axis (a volleyball court is 16 × 8 m; the net divides
 * it into two squares). Bearing in degrees from north.
 */
export function courtNet(ring: ReadonlyArray<LatLonPoint>): { at: LatLonPoint; bearingDeg: number } | null {
  if (ring.length < 3) return null
  let lat = 0, lon = 0
  for (const p of ring) { lat += p.lat; lon += p.lon }
  lat /= ring.length; lon /= ring.length
  const k = Math.cos((lat * Math.PI) / 180)
  // The longest edge gives the court's long axis.
  let best = 0, bx = 1, by = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]
    const x = (b.lon - a.lon) * 111_320 * k, y = (b.lat - a.lat) * 111_132
    const l = Math.hypot(x, y)
    if (l > best) { best = l; bx = x / l; by = y / l }
  }
  if (best < 4) return null
  // The net runs perpendicular to the long axis.
  const nx = -by, ny = bx
  return { at: { lat, lon }, bearingDeg: ((Math.atan2(nx, ny) * 180) / Math.PI + 360) % 360 }
}

/** The furniture a node IS, or undefined. */
export function furnitureKindOf(t: Record<string, string>): FurnitureKind | undefined {
  const a = t['amenity']
  if (a === 'bench' || a === 'waste_basket' || a === 'drinking_water') return a
  if (a === 'shower') return 'shower'
  // A lifeguard BASE is usually a hut or a room under the promenade (mapped
  // with level=-1 at Barceloneta); the tower is the chair on the sand.
  if (t['emergency'] === 'lifeguard' && t['lifeguard'] !== 'base' && !t['building']) return 'lifeguard'
  if (artworkKindOf(t)) return 'artwork'
  if (playKindOf(t)) return 'playground'
  if (a === 'shelter' && /^(pergola|sun_shelter)$/.test(t['shelter_type'] ?? '') && !t['building']) return 'shelter'
  if (t['leisure'] === 'picnic_table') return 'bench'
  if (t['highway'] === 'street_lamp') return 'street_lamp'
  if (t['barrier'] === 'bollard') return 'bollard'
  if (isStationMouth(t)) return 'street_access'
  return undefined
}

const CARDINAL: Record<string, number> = {
  N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
  S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
}

/** OSM `direction` as a bearing: `270`, `NE`, `90;270` (first wins). */
export function parseDirectionDeg(raw: string | undefined): number | undefined {
  const v = (raw ?? '').split(';')[0].trim().toUpperCase()
  if (v === '') return undefined
  if (/^-?\d+(\.\d+)?$/.test(v)) return ((Number(v) % 360) + 360) % 360
  return CARDINAL[v]
}

/**
 * Classify an element from its tags. Order matters and encodes precedence:
 * a bridge carrying a road over a river is a bridge, and a building on a
 * bridge is still a building.
 */
export function classifyFeature(tags: Record<string, string> | undefined): FeatureKind | null {
  const t = tags ?? {}

  // Buildings win over everything — a boathouse in a park is a building.
  const building = t['building']
  if (building && building !== 'no') return isBridgeSupport(t) ? 'bridge' : 'building'
  // A `building:part` is a VOLUME of a building — a podium, a shaft, a crown —
  // under the Simple 3D Buildings schema. It carries its own `height` and
  // `min_height`, which is why it is worth fetching at all: over Lujiazui, 74 %
  // of parts state a height against 14 % of outlines. Classified as a building
  // because from here down it behaves as one; which outlines it replaces is
  // decided by `building-parts`, not here.
  const part = t['building:part']
  if (part && part !== 'no') return 'building'

  // A free-standing arch is masonry with a footprint and a height, so it is
  // built by the building path even when nobody tagged `building=*` on it.
  if (t['man_made'] === 'arch') return 'building'
  // So are the columns, obelisks, chimneys and towers a survey left untagged as
  // buildings; monument-shapes gives each its form.
  if (monumentShape(t) && (t['amenity'] !== 'fountain')) return 'building'

  // PORT STRUCTURES, before water: a quay is the edge of the harbour and a pier
  // stands IN it, so a `man_made=pier` that also carries `water=*` context must
  // not be swallowed by the water rule below. These are decks over water, not
  // ground cover — which is why they get a kind of their own rather than being
  // folded into `road` (they are not carriageways) or `building` (no walls).
  if (PORT_STRUCTURES.has(t['man_made'] ?? '') || portPlace(t)) return 'pier'

  // SEMANTIC EVIDENCE: `waterway=dock` is "an enclosed area of WATER", not a
  // structure. It used to return 'pier' here, one line after the port
  // structures, and the consequence was measured on the real harbour: both
  // Port Vell basins — 2 106 m2 and 8 177 m2 — were paved with an opaque
  // 0.9 m concrete slab hanging 2 m over the water they are made of. Worse
  // quietly: a dock that is not `kind === 'water'` is invisible to
  // `buildWaterMask`, so the elevation raster went on reading the moored ships
  // in those basins as ground.
  //
  // A DRY dock is the exception the tag itself marks, with `dock=drydock`. It
  // is a hole in the ground with a gate, so it is not water — and it is not a
  // deck either; leaving it to the classifier below is the honest answer until
  // something knows how to cut one.
  if (t['waterway'] === 'dock' && t['dock'] !== 'drydock') return 'water'

  if (t['natural'] === 'tree') return 'tree'

  // A surveyed junction control. Only the signals themselves — a crossing node
  // that merely REFERS to signals is part of that crossing, not a mast.
  if (t['highway'] === 'traffic_signals') return 'signal'
  // A signalised crossing NODE: the lights pedestrians wait at, one per kerb.
  if (t['crossing'] === 'traffic_signals' && t['highway'] === 'crossing') return 'signal'
  if (t['highway'] === 'elevator') return 'road'
  // Paint on the road at a node: a crossing, a stop line, a give-way line.
  if (t['highway'] === 'stop' || t['highway'] === 'give_way') return 'road'
  if (t['highway'] === 'crossing' && isMarkedCrossing(t)) return 'road'
  if (furnitureKindOf(t)) return 'furniture'
  if (BARRIER_VALUES.has(t['barrier'] ?? '')) return 'barrier'
  // A row of street trees mapped as ONE line — 32 of them in the Eixample box.
  // Expanded into individual trees by the parser.
  if (t['natural'] === 'tree_row') return 'tree'

  // A bridge OUTLINE — `man_made=bridge` — is a real area feature: the deck's
  // own footprint, mapped as a polygon.
  //
  // A `bridge=yes` WAY is not. It is a road, or a railway, that happens to be
  // carried on a structure, and promoting it to its own kind here is what used
  // to remove it from the road graph: it lost its junctions, its width solving
  // and its markings, and came back as an unrelated slab with no ramps. How a
  // way is carried is answered by `readVerticalTags`, not by this function, and
  // the two answers now travel together on the feature. Note this also ends the
  // DOUBLE DECK: the standard tagging pair — an outline plus the way it carries
  // — used to produce two overlapping decks at two independently-guessed
  // heights. Now the outline is the area and the way is the road on it.
  if (t['man_made'] === 'bridge') return 'bridge'

  if (
    t['amenity'] === 'fountain' || t['natural'] === 'water' ||
    t['waterway'] === 'riverbank' ||
    WATERWAY_LINEAR.has(t['waterway'] ?? '') ||
    t['water'] !== undefined ||
    WATER_LANDUSE.has(t['landuse'] ?? '')
  ) {
    // Dry most of the year: what lies there is ground, and blue there was a lie.
    if (!isDryBasin(t)) return 'water'
  }

  // Bare ground before greenery: a dune tagged as part of a nature reserve is
  // still sand, and a golf bunker sits inside a green golf course.
  // A bathing place on a lake is often a lawn, and says so.
  if (t['natural'] === 'beach' && t['surface'] === 'grass') return 'green'
  if (SAND_NATURAL.has(t['natural'] ?? '') || t['landuse'] === 'sand' || t['golf'] === 'bunker') {
    return 'sand'
  }
  if (ROCK_NATURAL.has(t['natural'] ?? '') || t['landuse'] === 'quarry') return 'rock'

  // A court is paved before it is green; see isHardPitch.
  if (isHardPitch(t)) return 'road'
  // A SAND court is sand, not lawn: a beach-volleyball pitch drawn with the
  // grass material put a green rectangle on the beach at Salou.
  if (t['leisure'] === 'pitch' && ((t['surface'] ?? '') === 'sand' || /^beach_?volleyball|beach_soccer|beach_tennis/.test(t['sport'] ?? ''))) return 'sand'
  if (
    // A protected area is a line of the law: it takes in whole valleys with their lakes, and as a
    // lawn it covered them. What grows inside is mapped on its own.
    (GREEN_LEISURE.has(t['leisure'] ?? '') && !(t['leisure'] === 'nature_reserve' && (t['boundary'] || t['type'] === 'boundary'))) ||
    GREEN_LANDUSE.has(t['landuse'] ?? '') ||
    // The graves round a church or a temple: a cemetery with another name.
    t['amenity'] === 'grave_yard' ||
    GREEN_NATURAL.has(t['natural'] ?? '')
  ) return 'green'

  // Rail before road: a tramway down a street is rail infrastructure, and a
  // station platform is not a footpath.
  if (RAIL_VALUES.has(t['railway'] ?? '')) return 'rail'
  if (t['public_transport'] === 'platform' && t['railway'] !== undefined) return 'rail'

  if (ROAD_VALUES.has(t['highway'] ?? '') || (t['area:highway'] && t['area:highway'] !== 'no')) return 'road'
  // A square mapped only as a place is still a paved floor (isPavedArea).
  if (t['place'] === 'square') return 'road'
  if (isPavedArtwork(t)) return 'road'
  if (isSurfaceParking(t)) return 'road'
  if (t['leisure'] === 'playground' || isHardPitch(t)) return 'road'

  return null
}

// ── Style from tags ────────────────────────────────────────────────────────────

/** The slabs of a temple court: granite, paler than a street. */
const TEMPLE_FLOOR_TONE: [number, number, number] = [0.40, 0.39, 0.37]

/** Named colours OSM uses often enough to be worth resolving. */
const NAMED_COLORS: Record<string, string> = {
  white: '#f2f2f0', black: '#2a2a2a', grey: '#8a8a8a', gray: '#8a8a8a',
  red: '#a5433a', brown: '#7a5a44', green: '#4a6b46', blue: '#4a6080',
  yellow: '#d8c27a', orange: '#c88a4a', beige: '#ddd0b6', cream: '#e8dfc8',
  silver: '#b8bcc0', copper: '#7a5c3e', slate: '#5a6068', terracotta: '#a8623f',
}

/** Parse an OSM colour value: '#rrggbb', '#rgb' or a common colour name. */
export function parseOsmColor(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const v = raw.trim().toLowerCase()
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v)
  if (hex) {
    const h = hex[1]
    return `#${h.length === 3 ? h.split('').map((c) => c + c).join('') : h}`
  }
  return NAMED_COLORS[v]
}

/** Normalise `roof:shape` to a shape we can actually build. */
export function parseRoofShape(raw: string | undefined): RoofShape {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'mansard':
      return 'mansard'
    case 'gabled':
    case 'cross_gabled':
    case 'cross-gabled':
    case 'double_saltbox':
      return 'gabled'
    // One ridge nearer to one side, both eaves level.
    case 'saltbox':
      return 'saltbox'
    // Four slopes cut off by a flat top (half the shaped roofs of Zurich's centre).
    case 'quadruple_saltbox':
      return 'truncated'
    case 'round':
      return 'barrel'
    // Four slopes and a short ridge — the commonest pitched roof in southern
    // Europe. Drawn as gabled it grew a gable wall on every end, the single
    // most visible wrong thing on a Mediterranean roofscape.
    case 'hipped':
    case 'side_hipped':
      return 'hipped'
    case 'half-hipped':
    case 'half_hipped':
      return 'half-hipped'
    // Two pitches a side: the barn and the Dutch canal house.
    case 'gambrel':
      return 'gambrel'
    case 'pyramidal':
    case 'conical':
      return 'pyramidal'
    // A dome used to be flattened into a pyramid and `round` into a flat cap.
    // Between them they are 8 roofs in the Lujiazui patch and 15 in Barcelona,
    // and they are the shapes whose silhouette a cone gets most obviously
    // wrong — a market hall, a basilica, an observation deck.
    case 'dome':
    case 'onion':
      return 'dome'
    // A mono-pitch: one plane, high on one side. The SECOND most common roof
    // tag on `building:part` in the Lujiazui patch — 12 of them — and it was
    // falling through to `flat`, which is the one shape it is not.
    case 'skillion':
    case 'lean_to':
    case 'shed':
      return 'skillion'
    default:
      return 'flat'
  }
}

/**
 * Resolve rendering style from tags. Roof height comes from `roof:height` when
 * tagged, otherwise a modest default that reads as a roof without inventing a
 * storey — and it is always subtracted from the wall height, never added, so a
 * surveyed total height stays the total height.
 */
/**
 * Which of the three port structures this is, because they are not one thing.
 *
 * QUAY — the built edge of the land. Water on one side, solid ground on the
 * other, all the way down. It is the only one of the three that is not
 * standing IN the water, and drawing it as though it were is what made the
 * Moll de Barcelona — 1 073 m of Barcelona's principal commercial quay — a 4 m
 * plank floating at +2 m with open sea rendered on both sides of it.
 *
 * PIER — a deck that walks out into the water on legs. Narrow, thin, water
 * underneath and all around: the finger pontoons of a marina.
 *
 * MOLE — a breakwater or groyne. Armour, not a deck: higher out of the water,
 * never walked, and rough.
 *
 * They share a builder because they share a datum — the sea, never the terrain.
 * They differ in width, in height, and in what is under them.
 */
export type PierKind = 'deck' | 'mole' | 'quay' | 'slipway' | 'marina' | 'yard' | 'crane'

/** Places and machines of a port that are not decks: read by port-waterfront and port-cargo, drawn by nobody as a slab. */
function portPlace(t: Record<string, string>): 'slipway' | 'marina' | 'yard' | 'crane' | undefined {
  if (t['man_made'] === 'crane') return 'crane'
  if (t['leisure'] === 'slipway') return 'slipway'
  // Its outline often IS the basin's: then it is water first.
  if (t['leisure'] === 'marina' && !t['natural'] && !t['water'] && !t['waterway']) return 'marina'
  // Boxes are stacked where the survey says boxes are handled, and nowhere else.
  if (t['man_made'] === 'container_terminal' || t['landuse'] === 'container_terminal' || (t['industrial'] === 'port' && t['cargo'] === 'container')) return 'yard'
  return undefined
}

/** `crane:type`, in the four forms that are drawn. Untagged: on a quay most are slewing portal cranes. */
function craneOf(t: Record<string, string>): 'gantry' | 'portal' | 'tower' | 'jib' {
  const c = t['crane:type'] ?? ''
  if (/gantry|ship_to_shore|container/.test(c)) return 'gantry'
  if (/tower/.test(c)) return 'tower'
  return /jib|davit|slewing/.test(c) ? 'jib' : 'portal'
}

function pierKindOf(tags: Record<string, string> | undefined): PierKind {
  const mm = (tags ?? {})['man_made']
  const place = portPlace(tags ?? {})
  if (place) return place
  if (mm === 'breakwater' || mm === 'groyne') return 'mole'
  if (mm === 'quay') return 'quay'
  return 'deck'
}

export function resolveFeatureStyle(
  kind: FeatureKind, tags: Record<string, string> | undefined,
): FeatureStyle {
  const t = tags ?? {}
  if (kind === 'furniture') {
    return {
      roofShape: 'flat', roofHeightM: 0,
      furniture: furnitureKindOf(t),
      directionDeg: parseDirectionDeg(t['direction']),
      lampMount: t['lamp_mount'],
      artwork: artworkKindOf(t),
      play: playKindOf(t),
    }
  }
  if (kind === 'barrier') {
    const h = parseLengthM(t['height'])
    return {
      roofShape: 'flat', roofHeightM: 0,
      barrier: t['barrier'] as BarrierKind,
      barrierHeightM: h && h > 0 ? Math.min(12, h) : undefined,
      fenceType: t['fence_type'],
      wallType: [t['wall'], t['material']].filter(Boolean).join(' ') || undefined,
    }
  }
  if (kind === 'signal') {
    const d = (t['traffic_signals:direction'] ?? t['direction'] ?? '').toLowerCase()
    return {
      roofShape: 'flat', roofHeightM: 0,
      signalDirection: d === 'forward' || d === 'backward' || d === 'both' ? d : undefined,
      pedestrianSignal: t['highway'] !== 'traffic_signals',
      crossingSignal: t['highway'] === 'traffic_signals' && t['crossing'] === 'traffic_signals',
      crossingNode: crossingNodeOf(t),
    }
  }
  if (kind === 'water') {
    const water = t['water']
    return { roofShape: 'flat', roofHeightM: 0, waterKind: t['amenity'] === 'fountain'
      ? 'fountain' : water === 'pond' || water === 'lake' || water === 'river' ? water : 'other',
      waterRegime: WATERWAY_LINEAR.has(t['waterway'] ?? '') ? 'flowing' : waterRegimeOf(t) }
  }
  if (kind === 'pier') {
    return {
      roofShape: 'flat', roofHeightM: 0, pierKind: pierKindOf(t),
      floating: t['floating'] === undefined ? undefined : t['floating'] !== 'no',
      crane: t['man_made'] === 'crane' ? craneOf(t) : undefined,
      surface: normalizeSurface(t['surface']),
      // A PORT STRUCTURE CAN ALSO BE A STREET, and the Rambla de Mar is both:
      // `man_made=pier` + `highway=pedestrian` + `area=yes` + `surface=wood`,
      // the most-walked structure in the harbour. The port branch above claims
      // it first — correctly, it IS a pier standing in the water — but claiming
      // it must not erase the rest of what it is. Carrying the class here is
      // what lets anything downstream know a deck is walked on rather than
      // worked from, and it costs one call.
      roadClass: t['highway'] !== undefined ? roadClass(t) : undefined,
    }
  }
  if (kind === 'tree') {
    const crown = parseLengthM(t['diameter_crown'])
    return {
      roofShape: 'flat',
      roofHeightM: 0,
      // Half the crown diameter; a sane default when untagged.
      crownRadiusM: crown && crown > 0 ? crown / 2 : 3,
      treeShape: treeShape(t),
    }
  }

  if (kind === 'green') {
    const cover = greenCover(t)
    return {
      roofShape: 'flat', roofHeightM: 0,
      tone: greenTone(t), roughness: greenRoughness(t),
      cover,
      wetland: t['natural'] === 'wetland' ? true : undefined,
      sport: t['leisure'] === 'pitch' ? t['sport']?.split(';')[0].toLowerCase() : undefined,
      lit: t['leisure'] !== 'pitch' || !t['lit'] ? undefined : t['lit'] !== 'no',
      coverShape: coverTreeShape(cover, t),
    }
  }

  if (kind === 'sand' || kind === 'rock') {
    return {
      roofShape: 'flat', roofHeightM: 0,
      tone: bareTone(kind, t), roughness: bareRoughness(kind, t),
    }
  }

  if (kind === 'road') {
    if (t['highway'] === 'stop' || t['highway'] === 'give_way') {
      const d = (t['direction'] ?? '').toLowerCase()
      return {
        roofShape: 'flat', roofHeightM: 0, hold: t['highway'] === 'stop' ? 'stop' : 'yield',
        signalDirection: d === 'forward' || d === 'backward' || d === 'both' ? d : undefined,
      }
    }
    if (t['highway'] === 'crossing') {
      return { roofShape: 'flat', roofHeightM: 0, crossingNode: crossingNodeOf(t), tone: CROSSING_TONE }
    }
    if (isCrossing(t)) {
      return {
        roofShape: 'flat', roofHeightM: 0, crossing: true, tone: CROSSING_TONE,
        // A crossing is paint, and it is ALSO a footway. Omitting the class
        // here made `functionalType` call every zebra in the city a road,
        // which is the wrong answer to a question nothing currently asks —
        // crossings are excluded from the vertical solve, so no consumer sees
        // it today. Left correct rather than left latent: the day a zebra on a
        // deck is solved, this is the line that would have been wrong.
        roadClass: roadClass(t),
        crossingMarkings: parseCrossingMarkings(t['crossing:markings']),
      }
    }
    const lanes = parseFloat(t['lanes'] ?? '')
    const oneway = (t['oneway'] ?? '').toLowerCase()
    return {
      roofShape: 'flat', roofHeightM: 0, tone: courtTone(t) ?? roadTone(t),
      inlay: compassInlay(t),
      accessKind: t['highway'] === 'elevator' ? 'elevator' : t['highway'] === 'steps'
        ? (t['conveying'] && t['conveying'] !== 'no' ? 'escalator' : 'stairs') : undefined,
      stepCount: /^\d+$/.test(t['step_count'] ?? '') ? Math.min(1000, Number(t['step_count'])) : undefined,
      handrail: t['highway'] === 'steps' ? handrailSides(t) : undefined,
      stairRampM: t['highway'] === 'steps' ? stairRampM(t) || undefined : undefined,
      // A floor mosaic is laid stone even when nobody tagged its surface.
      surface: roadSurface(t) ?? (isPavedArtwork(t) ? 'paving_stones' : undefined),
      roadClass: roadClass(t),
      parking: isSurfaceParking(t) || undefined,
      lot: isSurfaceParking(t) ? lotTags(t) : undefined,
      sport: t['leisure'] === 'pitch' ? t['sport']?.split(';')[0].toLowerCase() : undefined,
      court: isHardPitch(t) || t['leisure'] === 'playground' || undefined,
      lanes: Number.isFinite(lanes) && lanes > 0 ? Math.min(12, Math.round(lanes)) : undefined,
      // A roundabout is one-way by definition even when nobody tagged it, and
      // painting a centre line down a ring road is the giveaway of a renderer
      // that never looked at the topology.
      oneway: (oneway !== '' && oneway !== 'no')
        || t['junction'] === 'roundabout' || t['junction'] === 'circular',
      onewayReverse: oneway === '-1' || oneway === 'reverse',
      // `:forward` is the one-way case restated; we only draw on one-way ways.
      turnLanes: t['turn:lanes'] ?? t['turn:lanes:forward'] ?? undefined,
      roundabout: t['junction'] === 'roundabout' || t['junction'] === 'circular',
      bridge: bridgeEvidence(t),
      sidewalk: sidewalkSides(t) ?? undefined,
      sidewalkWay: t['footway'] === 'sidewalk' || t['footway'] === 'traffic_island' || undefined,
      highway: t['highway']?.replace(/_link$/, ''),
      link: t['highway']?.endsWith('_link') || undefined,
      lit: t['lit'] === 'yes' || t['lit'] === '24/7' || (t['lit'] === 'no' && t['leisure'] === 'pitch' ? false : undefined),
      signed: t['destination'] !== undefined || t['destination:lanes'] !== undefined || t['destination:ref'] !== undefined || undefined,
      turnLanesBackward: t['turn:lanes:backward'],
      laneTags: pickLaneTags(t),
      widthFrom: parseLengthM(t['width']) ? 'width' : undefined,
      maxHeightM: parseLengthM(t['maxheight']) ?? undefined,
    }
  }

  if (kind === 'rail') {
    const platform = t['railway'] === 'platform' || t['public_transport'] === 'platform'
    const power = (t['electrified'] ?? '').toLowerCase()
    return {
      roofShape: 'flat', roofHeightM: 0,
      railKind: platform ? 'platform' : 'track',
      railSystem: t['railway'],
      ...(!platform && /^#[0-9a-f]{6}$/i.test(t['colour'] ?? '') ? { railColour: t['colour'].toLowerCase() } : {}),
      ...(!platform && t['service'] ? { railService: true } : {}),
      ...(!platform ? railRuns(t) : {}),
      railGaugeM: /^(\d+)(;|$)/.test(t['gauge'] ?? '') ? Math.max(.5, Math.min(2, parseFloat(t['gauge']) / 1000)) : 1.435,
      gaugeTagged: /^(\d+)(;|$)/.test(t['gauge'] ?? '') || undefined,
      overheadWire: power === 'contact_line',
      ...(!platform && t['highspeed'] === 'yes' ? { railFast: true } : {}),
      platformHeightM: platform ? (parseLengthM(t['height']) ?? .55) : undefined,
      ...(platform && parseLengthM(t['height']) ? { platformTagged: true } : {}),
      ...(platform && isSheltered(t) ? { sheltered: true } : {}),
      ...(platform ? { platformFacts: platformFacts(t) } : {}),
      ...(!platform && storeyOf(t) ? { storey: storeyOf(t) } : {}),

      // `electrified=no` is a real, common answer and must not read as yes.
      electrified: !platform && power !== '' && power !== 'no',
      // Ballast is warm grey; a platform is paler concrete.
      tone: platform ? [0.30, 0.293, 0.28] : [0.185, 0.16, 0.13],
    }
  }

  const stone = stoneStyle(t)
  const roofShape = parseRoofShape(t['roof:shape'])
  const roofLevels = parseFloat(t['roof:levels'] ?? '')
  // A counted attic gives the roof its height when nobody measured it.
  const tagged = parseLengthM(t['roof:height'])
    ?? (Number.isFinite(roofLevels) && roofLevels > 0 ? roofLevels * ROOF_LEVEL_M : null)
  return {
    // `roof:orientation=across` puts the ridge on the SHORT axis — the opposite
    // of the longest-axis rule we otherwise assume. 8 of the 10 tagged in
    // Lujiazui say `across`, and all 10 in Barcelona: every one of them was
    // being drawn with its ridge ninety degrees out, with the answer in the
    // data. `along` is the default and needs no flag.
    openCanopy: t['building'] === 'roof' || t['building:part'] === 'roof',
    roofAcross: (t['roof:orientation'] ?? '').trim().toLowerCase() === 'across',
    roofAngleDeg: (() => {
      const a = parseFloat(t['roof:angle'] ?? '')
      return Number.isFinite(a) && a > 0 && a < 85 ? a : undefined
    })(),
    roofDirectionDeg: parseDirectionDeg(t['roof:direction']),
    wallColor: parseOsmColor(t['building:colour'] ?? t['colour']),
    roofColor: parseOsmColor(t['roof:colour']),
    wallMaterial: (t['building:material'] ?? '').toLowerCase() || undefined,
    roofMaterial: (t['roof:material'] ?? '').toLowerCase() || undefined,
    roofShape,
    roofTagged: (t['roof:shape'] ?? '') !== '',
    use: buildingUse(t),
    ...(stone ? { stone } : {}),
    levels: parseLevels(t['building:levels']) ?? undefined,
    monument: monumentShape(t),
    roofHeightM: roofShape === 'flat' ? 0 : (tagged && tagged > 0 ? tagged : 3),
    roofHeightTagged: tagged !== null && tagged > 0,
    ...(roofLevels > 0 ? { roofCounted: true } : {}),
  }
}

// Which tags state a form (arch, column, chimney, monument…): monument-shapes.
export { monumentShape }

// ── Overpass parsing ───────────────────────────────────────────────────────────

interface OverpassGeom { lat: number; lon: number }

interface OverpassEl {
  type: string
  id: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
  geometry?: OverpassGeom[]
  members?: Array<{ type: string; role: string; geometry?: OverpassGeom[] }>
}

/**
 * `man_made` values that are a deck or a mole at the water's edge.
 *
 * A groyne and a breakwater are not walkable and a quay is, but all four are
 * the same problem for the generator: a hard surface at a known height above
 * the SEA rather than at whatever the terrain raster believes.
 */
const PORT_STRUCTURES = new Set(['pier', 'quay', 'breakwater', 'groyne'])

/** Smallest area worth drawing, m² — below this it is mapping noise. */
export const MIN_AREA_M2: Record<Exclude<FeatureKind, 'tree' | 'signal' | 'furniture' | 'barrier'>, number> = {
  building: 8,
  water: 40,
  green: 60,
  sand: 40,
  // Mountain polygons are enormous; anything smaller than this is a boulder
  // somebody mapped, not ground worth drawing.
  rock: 120,
  bridge: 10,
  // A finger pier is long and narrow; a small pontoon is genuinely small.
  pier: 8,
  // Linear ways carry a width instead of an area; only platforms are polygons.
  road: 0,
  rail: 4,
}

/**
 * Parse a mixed Overpass response into typed features.
 *
 * Linear ways tagged as bridges are kept as their raw centreline plus a width;
 * the buffering into a deck polygon happens at mesh time where the metric frame
 * is available.
 */
/**
 * Where in the pipeline an element stopped being a thing we draw.
 *
 * `classify` — nothing in the tag vocabulary claimed it.
 * `accept`   — it was understood, then rejected by a rule (below surface, too small).
 * `geometry` — it was accepted, then produced no ring worth keeping.
 */
export type LossStage = 'classify' | 'accept' | 'geometry'

/**
 * One element that entered the parser and did not come out.
 *
 * The point of recording this is that the alternative is finding these by eye,
 * one at a time, in a rendered scene — which is how the quay that is also the
 * shoreline stayed missing: it was requested, it arrived, and it silently
 * became part of the sea instead of a quay. `reason` is a short stable code so
 * a report can group by it and a grep can find the line that emitted it.
 */
export interface FeatureLoss {
  /** Prefixed as the feature would have been: `w123`, `r45`, `n7`. */
  id: string
  tags: Record<string, string>
  stage: LossStage
  reason: string
}

export interface ParseOptions {
  bbox?: CoastlineBbox
  /**
   * Called for every element that is discarded, with the reason.
   *
   * OFF by default and never wired up in production: this exists for the
   * offline benchmark, which asks "of everything real in this box, what reaches
   * the scene?". Undefined costs one optional call per drop.
   */
  onDrop?: (loss: FeatureLoss) => void
  /** Source table to register into; one is created when absent. */
  table?: ProvenanceTable
  /** Which branch produced the OSM elements. Default 'osm-overpass'. */
  base?: OsmBranch
  /** ISO time the data was obtained. Default: now. */
  retrievedAt?: string
}

/**
 * The provenance record of a parsed element, from the tags that carry it
 * through the pipeline (`_src`, `_src:height`, `_src:release`).
 */
export function provenanceOfTags(
  t: Record<string, string> | undefined, table: ProvenanceTable, base: OsmBranch, retrievedAt: string,
): FeatureProvenance {
  const tags = t ?? {}
  const feed = tags[DATA_SOURCE_TAG]
  // Nobody recorded it: a garden wall the viewer stood between two real plots (garden-plots).
  if (feed === 'viewer') return { s: table.indexOf(viewerSource(retrievedAt)), cls: 'visual-only' }
  const s = feed === 'overture'
    ? table.indexOf(overtureSource(tags[OVERTURE_RELEASE_TAG], retrievedAt))
    : feed === 'catastro'
      ? table.indexOf(catastroSource(retrievedAt))
      : feed === 'gsi'
      ? table.indexOf(gsiSource(retrievedAt))
      : table.indexOf(osmSource(feed === 'openmaptiles' ? 'omt' : base, retrievedAt))
  const prov: FeatureProvenance = { s, cls: 'observed' }
  if (tags[HEIGHT_SOURCE_TAG] === 'overture' && feed !== 'overture') {
    prov.attrs = { height: table.indexOf(overtureSource(tags[OVERTURE_RELEASE_TAG], retrievedAt)) }
  } else if (tags[HEIGHT_SOURCE_TAG] === 'catastro') {
    prov.attrs = { height: table.indexOf(catastroSource(retrievedAt)) }
    prov.cls = 'attribute-derived'
  }
  return prov
}

/**
 * Footprint area, or null when the ring cannot support one.
 *
 * Overpass returns `null` entries inside the geometry of an incompletely
 * downloaded way, and `approximateAreaM2` reads `ring[0].lat` without checking —
 * so handing it a raw geometry throws, and a throw here would take the WHOLE
 * feature extraction with it: one broken way and the map builds nothing at all.
 * The main loop has always filtered these; anything new that touches geometry
 * has to filter them too.
 */
function safeAreaM2(
  geometry: ReadonlyArray<{ lat: number; lon: number } | null> | undefined,
): number | null {
  if (!geometry) return null
  const pts = geometry.filter(
    (p): p is { lat: number; lon: number } =>
      !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon),
  )
  if (pts.length < 3) return null
  const a = approximateAreaM2(pts)
  return Number.isFinite(a) && a > 0 ? a : null
}

/**
 * The buildings in a patch whose height is actually KNOWN.
 *
 * `height` is read straight; `building:levels` counts as known because a level
 * count is surveyed data even though the metres per storey are ours. Everything
 * else is excluded on purpose — feeding the prior a building that already fell
 * back to a constant would teach it that constant.
 */
function collectHeightSamples(elements: ReadonlyArray<unknown>): HeightSample[] {
  const out: HeightSample[] = [], counted = new Set<string>()
  for (const raw of elements) {
    const el = raw as OverpassEl
    if (!el || typeof el !== 'object' || !el.tags || !el.geometry) continue
    const t = el.tags
    // A house in volumes is one building, as tall as the house: its garage and its stair
    // counted too, and what nobody measured in an estate came out one storey high.
    const [of, role] = t[VILLA_TAG]?.split('|') ?? []
    if (of !== undefined) { if (role !== 'main' || counted.has(of)) continue; counted.add(of) }
    const type = t['building'] ?? t['building:part']
    if (!type) continue

    const rawLevels = parseFloat(t['building:levels'] ?? '')
    const levels = Number.isFinite(rawLevels) && rawLevels > 0 ? rawLevels : null

    // A surveyed height is the only thing that can measure the local metres per
    // storey, so `levels` travels only alongside one. Deriving the height FROM
    // the levels and then dividing it back out would just recover the constant.
    // A height the mapper — or a converter — flagged as a guess teaches the
    // prior nothing but the guess. That is every OpenMapTiles fallback height
    // and 42 % of the heights in the Lujiazui patch.
    const tagged = parseLengthM(t['height'])
    const surveyed = tagged !== null && tagged > 0 && !heightIsFlaggedEstimated(t) ? tagged : null

    const areaM2 = safeAreaM2(el.geometry)
    if (areaM2 === null) continue
    if (surveyed !== null) {
      const roofLevels = parseLevels(t['roof:levels']) ?? 0
      out.push({ type, areaM2, heightM: surveyed, levels, ...(roofLevels > 0 ? { roofM: roofLevels * ROOF_LEVEL_M } : {}) })
    } else if (levels !== null) {
      // Converted by the prior with the storey height it learns here.
      out.push({ type, areaM2, heightM: levels * DEFAULT_STOREY_HEIGHT_M, levels, fromLevels: true })
    }
  }
  return out
}

/** Stamp features from `from` on that have no provenance yet. */
function stampDerived(out: OsmFeature[], from: number, s: () => number, cls: ProvenanceClass): void {
  if (from >= out.length) return // never register a source nothing uses
  const i0 = s()
  for (let i = from; i < out.length; i++) if (!out[i]!.prov) out[i]!.prov = { s: i0, cls }
}

/** Put up for a season and taken down since: a terrace's stairs, a fair, a detour. */
export const hasEnded = (t: Record<string, string> | undefined, today: string): boolean =>
  t?.['temporary'] === 'yes' && /^\d{4}-\d\d-\d\d$/.test(t['end_date'] ?? '') && t['end_date']! < today

export function parseOsmFeatures(
  json: unknown,
  opts?: ParseOptions,
): OsmFeature[] {
  const all = (json as { elements?: unknown })?.elements
  if (!Array.isArray(all)) return []
  const today = new Date().toISOString().slice(0, 10)
  const elements = all.filter((el) => !hasEnded((el as OverpassEl)?.tags, today))

  const out: OsmFeature[] = []
  const seenElements = new Set<string>()
  /** Shoreline ways, held back to be turned into the sea once all are known. */
  const coastline: LatLonPoint[][] = []
  /** Waterfalls, weirs, dams and lock gates: drops on the course (hydro-network). */
  const structures: HydroStructure[] = []

  const drop = (
    el: OverpassEl, stage: LossStage, reason: string,
  ): void => {
    opts?.onDrop?.({
      id: `${el.type === 'relation' ? 'r' : el.type === 'node' ? 'n' : 'w'}${el.id}`,
      tags: el.tags ?? {},
      stage,
      reason,
    })
  }

  /**
   * What this patch's own surveyed buildings look like.
   *
   * A PRE-PASS, and it has to be: the prior is a property of the whole patch,
   * so it cannot be assembled while the same loop is already consuming it. Only
   * buildings whose height is genuinely known contribute — a footprint that
   * fell back to a constant would teach the prior its own guess and the whole
   * district would converge on 8 m, which is the bug this replaces.
   */
  const heightPrior = buildHeightPrior(collectHeightSamples(elements))
  // Read off the raw reply: the corridors that say which stairs go under the
  // street are indoor ways, and the loop below discards those.
  const streetAccess = resolveStreetAccess(elements)
  describeMouths(elements, streetAccess)
  // The same goes for the ways of a car park and the doors it has in facades.
  const parking = resolveParkingAccess(elements)
  // A walled town: its walls are footprints of masonry, whichever way they were mapped, and
  // the ones tagged as buildings too are not houses with windows.
  const ramparts = readRamparts(elements), walls = new Map(ramparts.features.map((f) => [f.id, f]))
  const levelBridges = new Set([...ramparts.moatBridges, ...moatBridges(elements)])
  const isRampart = (el: { type?: string; id?: number }): boolean => ramparts.taken.has(`${el.type}:${el.id}`)
  const unwalled = ramparts.taken.size ? elements.filter((el) => !isRampart(el as OverpassEl)) : elements
  out.push(...parkingAccessFeatures(parking), ...passageOpenings(unwalled), ...shopFronts(unwalled))
  const pushAccess = (id: string, point: LatLonPoint, access: StreetAccess, tags?: Record<string, string>): void => {
    out.push({
      id, kind: 'furniture', point, height: { heightM: 1, minHeightM: 0, estimated: true },
      style: { roofShape: 'flat', roofHeightM: 0, furniture: 'street_access', access },
      name: tags?.['name'], label: access.kind === 'metro' ? 'Metro entrance' : access.kind === 'train' ? 'Station entrance' : undefined,
    })
  }

  // The station a coaster runs through and the tower slides start from are mapped as buildings.
  const rides = rideHouses(elements)

  // One bus stop is up to four elements, and this is the one that is drawn.
  const buses = readBusStops(elements)

  // PROVENANCE. Every feature pushed while an element is being processed
  // belongs to that element; they are stamped at the start of the next
  // iteration (so every `continue` path is covered) and once after the loop.
  const table = opts?.table ?? createProvenanceTable()
  const base: OsmBranch = opts?.base ?? 'osm-overpass'
  const retrievedAt = opts?.retrievedAt ?? new Date().toISOString()
  let stampFrom = 0
  let stampTags: Record<string, string> | undefined
  const stamp = (): void => {
    if (stampFrom >= out.length) return
    const prov = provenanceOfTags(stampTags, table, base, retrievedAt)
    for (let i = stampFrom; i < out.length; i++) {
      const f = out[i]!
      if (!f.prov) f.prov = prov.attrs ? { ...prov, attrs: { ...prov.attrs } } : { ...prov }
    }
    stampFrom = out.length
  }

  for (const raw of elements) {
    stamp()
    const el = raw as OverpassEl
    stampTags = el && typeof el === 'object' ? el.tags : undefined
    if (!el || typeof el !== 'object') continue

    const elementKey = `${el.type}:${el.id}`
    if (seenElements.has(elementKey)) continue
    seenElements.add(elementKey)

    // A coastline is not a feature. It is the EDGE of one, and on its own it
    // draws nothing — the water it implies is assembled below, once the whole
    // shoreline is in hand. See `coastline.ts` for why the sea has to be built
    // rather than read.
    //
    // It does NOT `continue`, and that is the fix for a harbour. In a built
    // port the land/water boundary IS a structure: Moll de Barcelona carries
    // `man_made=quay` and `natural=coastline` on one way, as does the mole
    // guarding the Nova Bocana, and so does the seaward edge of a beach. Taking
    // the shoreline and stopping meant the quay contributed its shape to the
    // sea and then drew nothing — the single most visible built edge of the
    // harbour, missing, while `classifyFeature` carried a comment explaining
    // that port structures are ranked before water precisely so this could not
    // happen. It never got the chance to run. A PLAIN coastline way still
    // classifies to null a few lines below and is dropped exactly as before,
    // so this costs nothing where the shoreline is only a shoreline.
    let consumedAsShore = false
    // A DROP ON THE COURSE. Mapped as a node on the river (waterfall, weir,
    // lock gate) or as a way across it sharing a node with it (weir, dam).
    // Not drawn as a thing of its own: it is where the water level falls, and
    // the network turns it into a step and a band of white water.
    if (el.tags && /^(waterfall|weir|dam|lock_gate|rapids)$/.test(el.tags['waterway'] ?? '')) {
      const tag = el.type === 'node' ? 'n' : 'w'
      if (el.type === 'node' && Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
        const s = structureOf(`${tag}${el.id}`, el.tags, { lat: el.lat!, lon: el.lon! })
        if (s) structures.push(s)
      } else if (Array.isArray(el.geometry)) {
        const across = el.geometry.filter((q): q is LatLonPoint => !!q && Number.isFinite(q.lat) && Number.isFinite(q.lon)).map((q) => ({ lat: q.lat, lon: q.lon }))
        el.geometry.forEach((q, i) => {
          if (!q || !Number.isFinite(q.lat)) return
          const s = structureOf(`${tag}${el.id}-${i}`, el.tags!, { lat: q.lat, lon: q.lon })
          if (s) structures.push({ ...s, across })
        })
      }
      if (el.tags['waterway'] !== 'dam' || el.type === 'node') {
        drop(el, 'classify', 'hydro-structure-consumed-into-network')
        continue
      }
    }
    if (el.tags?.['natural'] === 'coastline'
      && el.type === 'way' && Array.isArray(el.geometry)) {
      const pts = el.geometry.filter((q) => q && Number.isFinite(q.lat) && Number.isFinite(q.lon))
      if (pts.length >= 2) {
        coastline.push(pts.map((q) => ({ lat: q.lat, lon: q.lon })))
        consumedAsShore = true
      }
    }

    const bus = buses.byElement.get(elementKey)
    if (bus !== undefined) {
      if (bus) out.push(bus)
      else drop(el, 'accept', 'part-of-a-bus-stop')
      continue
    }

    if (isRampart(el)) {
      const wall = walls.get(`${el.type === 'way' ? 'w' : 'r'}${el.id}`)
      // With the towers it has at its corners, which are nobody's element.
      if (wall) out.push(wall, ...ramparts.features.filter((f) => f.id.startsWith(`${wall.id}:`)))
      else drop(el, 'accept', 'part-of-a-city-wall')
      continue
    }
    const built = infraFeature(el, rides)
    if (built) { out.push(built.feature); if (built.alone) continue }
    const kind = classifyFeature(el.tags)
    if (!kind) {
      if (built) continue
      // A plain shoreline way IS used — it is the edge the sea was built from —
      // and calling that a loss would put nine correct elements in the same
      // column as the ones nothing claims. The distinction is the whole value
      // of the report: "we understood this and consumed it" and "nothing in the
      // vocabulary recognises this" are different problems.
      drop(el, 'classify', consumedAsShore
        ? 'coastline-consumed-into-sea' : 'no-classifier-claims-it')
      continue
    }
    if (el.type === 'node' && streetAccess.nodes.has(el.id)) {
      const access = streetAccess.nodes.get(el.id)!
      // A lift keeps its shaft feature below as well: the same node may serve a footbridge.
      pushAccess(access.lift ? `n${el.id}#down` : `n${el.id}`, { lat: el.lat!, lon: el.lon! }, access, el.tags)
      if (el.tags?.['highway'] !== 'elevator') continue
    }
    if (el.type === 'way' && streetAccess.buried.has(el.id)) {
      // Under the street. Laid on the pavement — which is what happened — the
      // stairs of a station lay about the square above it like dropped ladders.
      const access = streetAccess.passages.get(el.id)
      if (access) pushAccess(`w${el.id}`, access.head!, access, el.tags)
      else drop(el, 'accept', 'stairs-under-the-street')
      continue
    }
    if (el.type === 'way' && streetAccess.huts.has(el.id)) {
      drop(el, 'accept', 'drawn-as-stair-house')
      continue
    }
    if (el.type === 'way' && streetAccess.parapets.has(el.id)) {
      drop(el, 'accept', 'drawn-as-stairwell-parapet')
      continue
    }
    // Off-surface features are dropped here rather than in `classifyFeature`,
    // which answers what a thing IS: a culverted stream is still a stream. What
    // counts as "drop" depends on the kind — a road in a tunnel is kept and
    // drawn underground. See `shouldDiscardBelowSurface`.
    if (shouldDiscardBelowSurface(kind, el.tags)) {
      drop(el, 'accept', 'below-surface')
      continue
    }

    const style = resolveFeatureStyle(kind, el.tags)
    if (kind === 'water') style.waterBody = waterBodyOf(el.tags ?? {}, el.type === 'way' ? safeAreaM2(el.geometry) : null)
    if (kind === 'bridge' || kind === 'rail') { const built = bridgeEvidence(el.tags); if (built) style.bridge = built }
    const height = resolveBuildingHeight(
      el.tags, heightPrior, safeAreaM2(el.geometry) ?? undefined,
    )

    if (kind === 'water' && isMoat(el.tags)) style.moat = true
    if (style.accessKind === 'elevator' && el.type === 'node') {
      if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
        out.push({id:`n${el.id}`,kind:'road',point:{lat:el.lat!,lon:el.lon!},height,style})
      }
      continue
    }
    // A shaft mapped by its outline is still a shaft: as a way it was ribboned,
    // a 6 m wide loop of asphalt round a 2 m lift.
    if (style.accessKind === 'elevator' && el.type === 'way') {
      const pts = (el.geometry ?? []).filter((q) => q && Number.isFinite(q.lat) && Number.isFinite(q.lon))
      if (pts.length < 2) { drop(el, 'geometry', 'fewer-than-two-points'); continue }
      const lift = streetAccess.liftWays.get(el.id)
      if (lift) pushAccess(`w${el.id}#down`, lift.at, lift.access, el.tags)
      out.push({ id: `w${el.id}`, kind: 'road', point: isClosed(pts) && pts.length > 3 ? ringCentre(pts) : pts[0], height, style })
      continue
    }

    if (kind === 'road' && el.type === 'node' && (style.crossingNode || style.hold)) {
      if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
        out.push({ id: `n${el.id}`, kind, point: { lat: el.lat!, lon: el.lon! }, height, style })
      }
      continue
    }

    if (kind === 'water' && style.waterKind === 'fountain' && el.type === 'node') {
      if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
        out.push({ id: `n${el.id}`, kind, point: { lat: el.lat!, lon: el.lon! },
          height, style, name: el.tags?.['name'] })
      }
      continue
    }
    // Mapped furniture: a node with a position and a facing.
    if (kind === 'furniture') {
      // A ROW of bollards is mapped as a line — three of them close off the
      // promenades in the Port Vell box. One post every 1.5 m, like the real row.
      if (el.type === 'way' && Array.isArray(el.geometry)) {
        const pts = el.geometry.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
        // A statue mapped by its plinth's OUTLINE — all twelve figures round
        // Plaça de Catalunya are — stands in the middle of that outline. The
        // midpoint of the way is a corner of the plinth.
        const closedArea = style.furniture !== 'bollard' && pts.length >= 4
          && pts[0].lat === pts[pts.length - 1].lat && pts[0].lon === pts[pts.length - 1].lon
        const along = style.furniture === 'bollard' ? spaceAlong(pts, 1.5)
          : closedArea ? [ringCentre(pts)] : spaceAlong(pts, Infinity)
        if (along.length === 0 && pts.length > 0) along.push(pts[Math.floor(pts.length / 2)])
        if (along.length === 0) { drop(el, 'geometry', 'fewer-than-two-points'); continue }
        along.forEach((point, k) => out.push({
          id: `w${el.id}#${k}`, kind, point,
          height: { heightM: 1, minHeightM: 0, estimated: true }, style,
        }))
        continue
      }
      if (el.type !== 'node' || !Number.isFinite(el.lat) || !Number.isFinite(el.lon)) {
        drop(el, 'geometry', 'point-kind-without-a-position')
        continue
      }
      out.push({
        id: `n${el.id}`, kind, point: { lat: el.lat!, lon: el.lon! },
        height: { heightM: 1, minHeightM: 0, estimated: true }, style,
      })
      continue
    }

    // A fence, wall or hedge is a LINE, closed or not — a hedge round a lawn is
    // still a hedge, never a green polygon of its own.
    if (kind === 'barrier') {
      const pts = el.type === 'way' && Array.isArray(el.geometry)
        ? el.geometry.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
        : []
      if (pts.length < 2) { drop(el, 'geometry', 'fewer-than-two-points'); continue }
      out.push({ id: `w${el.id}`, kind, ring: pts, height, style, widthM: barrierThicknessM(style.barrier) })
      continue
    }

    // Trees and signals are nodes.
    if (kind === 'signal') {
      if (el.type !== 'node' || !Number.isFinite(el.lat) || !Number.isFinite(el.lon)) {
        drop(el, 'geometry', 'point-kind-without-a-position')
        continue
      }
      out.push({
        id: `n${el.id}`, kind, point: { lat: el.lat!, lon: el.lon! },
        height: { heightM: 3.4, minHeightM: 0, estimated: true }, style,
      })
      continue
    }

    // A tree ROW: one line, many trees. Spaced like a street's planting and
    // emitted as ordinary trees, so everything downstream treats them alike.
    if (kind === 'tree' && el.type === 'way' && el.tags?.['natural'] === 'tree_row'
      && Array.isArray(el.geometry)) {
      const pts = el.geometry.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
      const along = spaceAlong(pts, TREE_ROW_SPACING_M)
      if (along.length === 0) { drop(el, 'geometry', 'fewer-than-two-points'); continue }
      along.forEach((point, k) => out.push({
        id: `w${el.id}#${k}`, kind, point, height: treeHeight(el.tags), style,
        label: treeTaxon(el.tags),
      }))
      continue
    }

    if (kind === 'pier' && el.type === 'node') {
      if (style.pierKind !== 'crane' || !Number.isFinite(el.lat) || !Number.isFinite(el.lon)) { drop(el, 'geometry', 'port-place-without-an-outline'); continue }
      out.push({ id: `n${el.id}`, kind, point: { lat: el.lat!, lon: el.lon! }, height: { heightM: 34, minHeightM: 0, estimated: true }, style })
      continue
    }

    if (kind === 'tree') {
      if (el.type !== 'node' || !Number.isFinite(el.lat) || !Number.isFinite(el.lon)) {
        drop(el, 'geometry', 'point-kind-without-a-position')
        continue
      }
      out.push({
        id: `n${el.id}`, kind, point: { lat: el.lat!, lon: el.lon! },
        // The species of a tree the viewer planted is nobody's.
        height: treeHeight(el.tags), style, label: el.tags?.[DATA_SOURCE_TAG] === 'viewer' ? undefined : treeTaxon(el.tags),
      })
      continue
    }

    if (el.type === 'way' && Array.isArray(el.geometry)) {
      const pts = el.geometry.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
      if (pts.length < 2) { drop(el, 'geometry', 'fewer-than-two-points'); continue }
      const closed = isClosed(pts)

      // Not decks: a marina's outline and a yard's say where, not what.
      if (kind === 'pier' && !closed && (style.pierKind === 'marina' || style.pierKind === 'yard')) { drop(el, 'geometry', 'port-place-without-an-outline'); continue }
      // A finger pier, a jetty, a groyne: mapped as a LINE, because it is long
      // and narrow. Closing it into a ring gives a zero-area sliver that the
      // minimum-area filter then throws away, which is why every pier in a
      // marina used to vanish even once they were being requested. Kept as a
      // centreline with a width, exactly like a bridge deck.
      if (kind === 'pier' && !closed) {
        out.push({
          id: `w${el.id}`, kind, ring: pts, height,
          widthM: pierWidth(el.tags), style,
          name: el.tags?.['name'], label: featureLabel(el.tags),
        })
        continue
      }

      // A bridge tagged on an open way is a centreline: keep it as-is with a
      // width, and let the mesh stage buffer it into a deck.
      if (kind === 'bridge' && !closed) {
        out.push({
          id: `w${el.id}`, kind, ring: pts, height,
          widthM: bridgeWidth(el.tags), style,
        })
        continue
      }

      // A watercourse mapped as a line becomes its own bank-to-bank polygon
      // here, so everything downstream — triangulation, terrain draping, the
      // water material — treats it exactly like a lake and needs no new path.
      if (kind === 'water' && !closed && WATERWAY_LINEAR.has(el.tags?.['waterway'] ?? '')) {
        const widthM = waterwayWidth(el.tags)
        // One that runs only after rain is a bed of stones, not a line of blue (stream-bed).
        if (isDryCourse(el.tags)) {
          const line = pts.map((q) => ({ lat: q.lat, lon: q.lon })), bed = bedOutline(line, widthM, `w${el.id}`)
          if (bed) {
            out.push({
              id: `w${el.id}`, kind: 'rock', ring: bed, height, name: el.tags?.['name'],
              style: { ...style, tone: DRY_BED_TONE, roughness: 0.9 }, waterCourse: { line, widthM },
            })
          } else drop(el, 'geometry', 'waterway-buffer-collapsed')
          continue
        }
        const ring = bufferWaterway(pts, widthM)
        if (ring) {
          out.push({
            id: `w${el.id}`, kind, ring, height, style, name: el.tags?.['name'],
            waterCourse: { line: pts.map((q) => ({ lat: q.lat, lon: q.lon })), widthM },
          })
        }
        else drop(el, 'geometry', 'waterway-buffer-collapsed')
        continue
      }

      // A square, an esplanade, a pedestrianised street: mapped as an AREA, and
      // the only honest way to draw it is to pave the polygon. Ribboning its
      // outline instead drew a 3 m footpath around the edge of the Passeig de
      // Lluís Companys and left the middle showing the raster basemap, which is
      // the opposite of what is there — 83 such areas in the Ciutadella box.
      if (kind === 'road' && closed && isPavedArea(el.tags)) {
        const ring = closeRing(pts, kind)
        if (ring) {
          out.push({
            id: `w${el.id}`, kind, ring, height, style,
            vertical: readVerticalTags(el.tags),
            name: el.tags?.['name'], label: featureLabel(el.tags),
          })
        } else drop(el, 'geometry', ringRejection(pts, kind))
        continue
      }

      // Roads and track are centrelines with a width. Closed ones exist (a
      // roundabout, a loop of track) and are still ribbons, not areas — only a
      // platform is a real polygon.
      if ((kind === 'road' || kind === 'rail') && style.railKind !== 'platform') {
        out.push({
          id: `w${el.id}`, kind, ring: pts, height,
          widthM: style.crossing
            // The painted band, not the 2 m footway the way is tagged as.
            ? CROSSING_BAND_M
            : kind === 'road' ? (shanghaiBridgeWidth(el.id, el.tags, pts) ?? roadWidth(el.tags)) : railWidth(el.tags),
          style,
          // How it is CARRIED, and what it is FOR — the two halves of the
          // vertical model. Carried alongside `kind` rather than replacing it,
          // so a way on a bridge is still a road everywhere downstream.
          vertical: { ...railVertical(el.tags, readVerticalTags(el.tags)), ...(parking.ways.has(el.id) ? { carPark: parking.ways.get(el.id) } : {}), ...(levelBridges.has(el.id) ? { atGate: true } : {}) },
          functional: functionalType(kind, style.roadClass),
          // Named so a crossing reads "Nanpu Bridge" (water-crossings); a
          // metro tunnel is often named only by its line's ref.
          name: el.tags?.['name'] ?? el.tags?.['ref'],
        })
        continue
      }

      // A column or a chimney is two metres across and is not a sliver.
      const ring = closeRing(pts, kind, style.monument ? MONUMENT_MIN_AREA_M2 : undefined)
      if (ring) {
        out.push({
          id: `w${el.id}`, kind, ring, height, style,
          name: el.tags?.['name'], label: featureLabel(el.tags),
          isBuildingPart: isBuildingPartTag(el.tags),
          vertical: kind==='rail' || kind==='road' ? readVerticalTags(el.tags) : undefined,
          // The tiles fallback's sea (omt-fallback): an area, not a coastline.
          ...(kind === 'water' && el.tags?.['water'] === 'sea' ? { isSea: true } : {}),
        })
        // A beach-volleyball court: its net, across the middle, along the
        // court's short side — the court itself is drawn as the sand it is.
        if (el.tags?.['sport'] === 'beachvolleyball' || el.tags?.['sport'] === 'volleyball' && el.tags?.['surface'] === 'sand') {
          const net = courtNet(ring)
          if (net) {
            out.push({
              id: `w${el.id}-net`, kind: 'furniture', point: net.at,
              height: { heightM: 0, minHeightM: 0, estimated: true },
              style: { roofShape: 'flat', roofHeightM: 0, furniture: 'beach_volleyball', directionDeg: net.bearingDeg },
            })
          }
        }
      } else drop(el, 'geometry', ringRejection(pts, kind))
      continue
    }

    // Only relations that ARE areas become areas. A `type=waterway` relation
    // groups a river's centreline ways; closed into a ring it made the Huangpu
    // a polygon over the Bund, with its buildings and streets standing in it.
    if (el.type === 'relation' && !isAreaRelation(el.tags)) {
      drop(el, 'geometry', 'relation-not-an-area')
      continue
    }
    if (el.type === 'relation' && Array.isArray(el.members)) {
      // ASSEMBLE FIRST, then close. A relation does not store rings, it stores
      // member ways; the ring is what they make joined end to end, in whatever
      // order and whatever direction the mappers happened to draw them. Closing
      // each member on its own is not a coarser answer, it is a different
      // shape — see multipolygon.ts for the measurement that says so.
      let part = 0
      const { outer, inner } = assembleMultipolygon(el.members)
      const innerRings = inner
        .map((chain) => (isClosed(chain) ? chain.slice(0, -1) : chain))
        .filter((r) => r.length >= 3)
      let open = 0
      for (const chain of outer) {
        // A chain that stops far from where it started is missing members:
        // closing it with a straight line paints across whatever lies between.
        if (!closableOuter(chain)) { open++; continue }
        const ring = closeRing(chain, kind)
        if (ring) {
          // Each inner ring belongs to the outer that contains it. Tested on a
          // vertex, not the centroid: a U-shaped courtyard's centroid can sit
          // in the building, but every one of its vertices sits in the outer.
          const holes = innerRings.filter((h) => pointInLatLonRing(h[0], ring))
          out.push({
            id: `r${el.id}-${part++}`, kind, ring, height, style,
            ...(holes.length > 0 ? { holes } : {}),
            isBuildingPart: isBuildingPartTag(el.tags),
            vertical: kind==='rail' || kind==='road' ? readVerticalTags(el.tags) : undefined,
            name: el.tags?.['name'], label: featureLabel(el.tags),
          })
        }
      }
      // A relation that assembled into nothing usable is exactly the failure
      // the ring assembler exists to end, so it must never be silent again.
      if (part === 0) {
        drop(el, 'geometry', outer.length === 0
          ? 'relation-has-no-outer-members'
          : open === outer.length ? 'relation-rings-open' : 'relation-rings-all-rejected')
      }
    }
  }

  stamp()

  clearTracksUnderRoofs(out)
  markRaisedStations(out)
  carryRaisedLines(out)
  settlePlatformHeights(out)
  namePlatforms(out, elements)
  markStrips(out)
  markPlatformStairs(out, elements)

  // A row of exits along a street has a passage under it, mapped or not; a river ends it.
  const stationParts = withPassages(readStationParts(elements), elements.filter((e) => /^(river|canal)$/.test(e?.tags?.waterway ?? '') && e.geometry).map((e) => e.geometry!))
  // Lines alone need no solving; the x-ray view has them as features already.
  if (stationParts.some((p) => p.under && p.kind !== 'track')) {
    out.push({
      id: `stations-${stationParts[0].id}`, kind: 'furniture', height: { heightM: 0, minHeightM: 0, estimated: true },
      style: { roofShape: 'flat', roofHeightM: 0, stationParts, names: readNames(elements), operators: readOperators(elements) },
    })
  }

  // ── The sea ─────────────────────────────────────────────────────────────────
  // Emitted as an ordinary WATER feature, deliberately. Everything downstream —
  // the water layer, its material and animation, the layer toggle, and the mask
  // that stops the DEM reading moored ships as ground — then works on it with
  // no new path and no new contract. The only thing special about the sea is
  // that nobody mapped it as a polygon, and that is this function's problem.
  if (opts?.bbox && coastline.length > 0) {
    const sea = buildSea(coastline, opts.bbox)
    // The box is in the id: every fetched box builds its own sea, and a block
    // numbering its pieces from 0 lost them to the anchor's (district-blocks
    // keeps the first of two equal ids).
    const box = `${opts.bbox.south.toFixed(4)},${opts.bbox.west.toFixed(4)}`
    sea.rings.forEach((ring, i) => {
      out.push({
        id: `sea-${box}-${i}`,
        kind: 'water',
        ring,
        ...(sea.holes[i].length > 0 ? { holes: sea.holes[i] } : {}),
        height: { heightM: 0, minHeightM: 0, estimated: true },
        style: resolveFeatureStyle('water', { natural: 'water' }),
        label: 'Sea',
        // The one thing that IS special about it downstream: its datum.
        isSea: true,
      })
    })
  }

  const circling = out.filter((f) => f.kind === 'road' && f.style.roundabout && f.ring && f.widthM)
  for (const [i, line] of roundRings(circling.map((f) => f.ring!))) circling[i].ring = line
  endCoursesAtDams(out, bufferWaterway)
  narrowJapaneseRivers(out, elements)
  out.push(...stitchWaterNetwork(out, structures))
  // The sea and the stitched network are assembled from mapped geometry.
  stampDerived(out, stampFrom, () => table.indexOf(osmSource(base, retrievedAt)), 'observed')
  stampFrom = out.length
  // Before the promenades: a path between graves is none.
  markGraves(out, elements)
  // The floor of a waterfront promenade, from its footways (riverfront-promenade).
  const offDams = clearOfDams(out)
  out.push(...riverfrontPromenades(out, bufferWaterway).filter((f) => !f.ring || offDams(f.ring)))
  out.push(...waterfrontEdge(out, {
    railing: resolveFeatureStyle('barrier', { barrier: 'handrail', height: '1.1' }),
    lamp: resolveFeatureStyle('furniture', { highway: 'street_lamp' }),
  }))
  // Generated by the viewer for legibility, never data.
  stampDerived(out, stampFrom, () => table.indexOf(viewerSource(retrievedAt)), 'visual-only')

  placeStoneDoors(out, elements)
  markHousing(out, elements)
  const standing = supersedeOutlinesWithParts(out)
  markBuildingKinds(standing, elements)
  markRetailPark(standing, elements)
  raiseOverTracks(standing, elements)
  markStationFronts(standing, elements)
  const sacred = markSacred(standing, elements, { gravel: resolveFeatureStyle('road', { highway: 'pedestrian', area: 'yes', surface: 'gravel' }), tree: resolveFeatureStyle('tree', { natural: 'tree', leaf_type: 'broadleaved' }) })
  stampDerived(sacred.typical, 0, () => table.indexOf(viewerSource(retrievedAt)), 'visual-only')
  stampDerived(sacred.mapped, 0, () => table.indexOf(osmSource(base, retrievedAt)), 'observed')
  standing.push(...sacred.mapped, ...sacred.typical)
  const temples = markChinese(standing, elements, {
    wall: resolveFeatureStyle('building', { building: 'yes' }),
    floor: { ...resolveFeatureStyle('road', { highway: 'pedestrian', area: 'yes', surface: 'paving_stones' }), tone: TEMPLE_FLOOR_TONE },
  })
  markChineseFabric(standing, elements)
  markCastle(standing, elements)
  markTown(standing, elements)
  markJapanLanes(standing, elements)
  const grove = gatewayGrove(standing, resolveFeatureStyle('tree', { natural: 'tree', leaf_type: 'broadleaved' }))
  stampDerived(grove, 0, () => table.indexOf(viewerSource(retrievedAt)), 'visual-only')
  standing.push(...grove)
  markGardens(standing, elements)
  stampDerived(temples, 0, () => table.indexOf(viewerSource(retrievedAt)), 'visual-only')
  standing.push(...temples)
  // After the two above: a temple hall, a stone office or a lane row is no store.
  markStores(standing, elements)
  seatRamps(standing)
  standSigns(standing)
  standing.push(...loadingDocks(standing, elements))
  const tolls = tollPlazas(standing, elements, resolveFeatureStyle('road', { highway: 'service', area: 'yes', surface: 'asphalt' }))
  stampDerived(tolls, 0, () => table.indexOf(osmSource(base, retrievedAt)), 'procedural')
  standing.push(...tolls)
  const yards = markYards(standing, elements, {
    path: resolveFeatureStyle('road', { highway: 'footway', surface: 'paving_stones', width: '1.6' }), hedge: resolveFeatureStyle('barrier', { barrier: 'hedge' }),
    tree: resolveFeatureStyle('tree', { natural: 'tree', leaf_type: 'broadleaved' }), play: (kind) => resolveFeatureStyle('furniture', { playground: kind }),
  })
  stampDerived(yards.typical, 0, () => table.indexOf(viewerSource(retrievedAt)), 'visual-only')
  stampDerived(yards.mapped, 0, () => table.indexOf(osmSource(base, retrievedAt)), 'observed')
  standing.push(...yards.mapped, ...yards.typical)
  const gates = markGates(standing, elements)
  // The gate of a garden the viewer laid is as much the viewer's as its wall.
  stampDerived(gates.filter((f) => f.id.includes('#est')), 0, () => table.indexOf(viewerSource(retrievedAt)), 'visual-only')
  stampDerived(gates, 0, () => table.indexOf(osmSource(base, retrievedAt)), 'observed')
  standing.push(...gates)
  const gardens = communityGardens(standing, {
    lawn: resolveFeatureStyle('green', { landuse: 'grass' }), path: resolveFeatureStyle('road', { highway: 'footway', surface: 'paving_stones', width: '1.6' }), hedge: resolveFeatureStyle('barrier', { barrier: 'hedge' }),
    fence: resolveFeatureStyle('barrier', { barrier: 'fence' }), tree: resolveFeatureStyle('tree', { natural: 'tree', leaf_type: 'broadleaved' }), shower: resolveFeatureStyle('furniture', { amenity: 'shower' }),
  })
  stampDerived(gardens, 0, () => table.indexOf(viewerSource(retrievedAt)), 'visual-only')
  standing.push(...gardens)
  // Last: what the others made of a house comes first.
  markVillas(standing, elements, buildingRegion)
  straightenMouths(standing)
  return standing
}

/**
 * The polygons that join the watercourses to each other and to the water they
 * end in — see `hydro-network`. Emitted as ordinary water features carrying
 * `waterJoin`, so the layer, material and toggle need nothing new.
 */
export function stitchWaterNetwork(
  features: ReadonlyArray<OsmFeature>, structures: ReadonlyArray<HydroStructure>,
): OsmFeature[] {
  const lines = features.filter((f) => f.kind === 'water' && f.waterCourse)
    .map((f) => ({ id: f.id, line: f.waterCourse!.line, widthM: f.waterCourse!.widthM }))
  if (lines.length === 0) return []
  const bodies = features.filter((f) => f.kind === 'water' && !f.waterCourse && f.ring && f.ring.length >= 3
    && (f.isSea || f.style.waterRegime !== 'flowing'))
    .map((f) => ({ id: f.id, ring: f.ring!, isSea: f.isSea === true }))
  const net = buildHydroNetwork(lines, structures, bodies)
  const flowing = resolveFeatureStyle('water', { natural: 'water', water: 'river' })
  return joinPatches(net).map((p) => ({
    id: p.id,
    kind: 'water' as const,
    ring: p.ring,
    height: { heightM: 0, minHeightM: 0, estimated: true },
    style: p.role === 'whitewater'
      ? { ...flowing, tone: [0.86, 0.91, 0.93] as [number, number, number], roughness: 0 }
      : p.role === 'sill' ? { ...flowing, tone: [0.33, 0.32, 0.30] as [number, number, number], roughness: 0 } : flowing,
    label: p.structure ? STRUCTURE_LABEL[p.structure.kind] : undefined,
    name: p.structure?.name,
    waterJoin: { nodeKey: p.nodeKey, role: p.role, structure: p.structure },
  }))
}

const STRUCTURE_LABEL: Record<HydroStructure['kind'], string> = {
  waterfall: 'Waterfall', weir: 'Weir', dam: 'Dam', lock_gate: 'Lock gate', rapids: 'Rapids',
}

/**
 * Stand down every building outline that its own `building:part`s describe.
 *
 * A part is not an extra building, it REPLACES the volume of the outline it
 * sits in. Drawing both leaves the outline's prism standing around its own
 * parts like shrink-wrap — visible wherever the outline is taller than the
 * podium, which is most of the time.
 *
 * Applied here, at the end of parsing, rather than inside the loop: it is a
 * decision about the whole feature SET, and one part can supersede an outline
 * that has not been read yet.
 */
/** True where the tags describe a VOLUME of a building rather than a building. */
function isBuildingPartTag(tags: Record<string, string> | undefined): boolean {
  const t = tags ?? {}
  const part = t['building:part']
  // `building` wins: a way carrying both is a building that also states its own
  // part, and treating it as a part would delete the outline it IS.
  if (t['building'] && t['building'] !== 'no') return false
  return part !== undefined && part !== 'no'
}

/** Main entrances mapped on the outline of a church or a palace. */
function placeStoneDoors(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<OverpassEl>): void {
  const stones = features.filter((f) => f.kind === 'building' && f.style.stone && f.ring)
  if (stones.length === 0) return
  const doors = elements.filter((e) => e.type === 'node' && e.tags?.['entrance'] === 'main' && e.lat !== undefined && e.lon !== undefined)
  for (const f of stones) {
    const on = doors.filter((d) => [f.ring!, ...(f.holes ?? [])].some((r) => r.some((p) => Math.abs(p.lat - d.lat!) < 2e-6 && Math.abs(p.lon - d.lon!) < 2e-6)))
    if (on.length) f.style = { ...f.style, stone: { ...f.style.stone!, doors: on.map((d) => ({ lat: d.lat!, lon: d.lon! })) } }
  }
}

function supersedeOutlinesWithParts(features: OsmFeature[]): OsmFeature[] {
  const parts = features.filter((f) => f.kind === 'building' && f.isBuildingPart && f.ring)
  if (parts.length === 0) return features

  // Planar metres about the parts' own latitude: an area test in raw degrees
  // would weigh east-west a third heavier than north-south at Barcelona.
  const k = Math.cos((parts[0].ring![0].lat * Math.PI) / 180)
  const plan = (r: ReadonlyArray<LatLonPoint>) => r.map((p) => ({ x: p.lon * k, y: p.lat }))
  const outlines = features
    .filter((f) => f.kind === 'building' && !f.isBuildingPart && f.ring)
    .map((f) => ({
      id: f.id, ring: plan(f.ring!),
      statedM: f.height.basis === 'levels' || f.height.basis === 'height' ? f.height.heightM : undefined,
    }))

  const { supersededOutlines, cappedOutlines, restOutlines, partsOf } = partitionBuildingPartsByOverlap(
    outlines,
    parts.map((f) => ({ id: f.id, ring: plan(f.ring!), heightM: f.height.heightM })),
  )
  // A tower of a cathedral is a cathedral: the part does not say so, its outline does.
  const byId = new Map(features.map((f) => [f.id, f]))
  for (const [id, list] of partsOf) {
    const { stone, housing } = byId.get(id)?.style ?? {}
    if (housing) {
      const own = list.flatMap((p) => { const f = byId.get(p.id); return f && !f.style.openCanopy ? [f] : [] })
      housingPieces(housing, own.map((f) => ({ ring: f.ring!, heightM: f.height.heightM }))).forEach((h, i) => { own[i].style = { ...own[i].style, housing: h } })
    }
    if (stone) for (const p of list) { const f = byId.get(p.id); if (f && !f.style.stone && !f.style.openCanopy) f.style = { ...f.style, stone } }
  }
  if (supersededOutlines.size + cappedOutlines.size + restOutlines.size === 0) return features
  const D = 111_320, metres = (r: ReadonlyArray<LatLonPoint>) => r.map((p) => ({ x: p.lon * k * D, y: p.lat * D }))
  const degrees = (r: ReadonlyArray<{ x: number; y: number }>) => r.map((q) => ({ lat: q.y / D, lon: q.x / k / D }))
  return features.filter((f) => !supersededOutlines.has(f.id)).flatMap((f) => {
    const cap = cappedOutlines.get(f.id), described = restOutlines.get(f.id) ?? (cap === undefined ? undefined : partsOf.get(f.id))
    if (!described) return f
    // What no part covers, cut out of the outline: whole, its walls and balconies ran inside
    // the parts' own. As high as it says it is, or capped where only its parts say anything.
    const height = cap === undefined ? f.height : { ...f.height, heightM: Math.max(2, Math.min(f.height.heightM, cap)), minHeightM: 0, source: 'rule' as const }
    const rest = outlineRemainder(metres(f.ring!), (f.holes ?? []).map(metres), described.map((p) => p.ring.map((q) => ({ x: q.x * D, y: q.y * D }))))
    return rest.sort((a, b) => b.ring.length - a.ring.length)
      .map((r, i) => ({ ...f, height, style: { ...f.style }, id: i ? `${f.id}~${i}` : f.id, ring: degrees(r.ring), holes: r.holes.length ? r.holes.map(degrees) : undefined }))
  })
}

/**
 * Turn a watercourse centreline into a bank-to-bank ring.
 *
 * Offsetting happens in METRES and is converted back to degrees per point,
 * because a degree of longitude is not a degree of latitude anywhere but the
 * equator — buffering in raw degrees would make every river north of the Alps
 * visibly wider than it is, in one axis only.
 *
 * Sharp meanders can fold the ring over itself. That is left alone rather than
 * mitred: a self-intersecting ring fails triangulation and is dropped by the
 * mesh stage, which is the honest outcome — better a missing bend than a
 * confident triangle across a river.
 */
export function bufferWaterway(
  pts: ReadonlyArray<{ lat: number; lon: number }>, widthM: number,
): LatLonPoint[] | null {
  if (pts.length < 2 || !(widthM > 0)) return null
  const half = widthM / 2
  const midLat = pts[Math.floor(pts.length / 2)].lat
  const mPerDegLat = 111_132
  const mPerDegLon = 111_320 * Math.max(0.01, Math.cos((midLat * Math.PI) / 180))

  const left: LatLonPoint[] = []
  const right: LatLonPoint[] = []

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)]
    const next = pts[Math.min(pts.length - 1, i + 1)]
    // Direction in metres, so the normal is perpendicular on the ground rather
    // than perpendicular in a stretched coordinate space.
    const dx = (next.lon - prev.lon) * mPerDegLon
    const dy = (next.lat - prev.lat) * mPerDegLat
    const len = Math.hypot(dx, dy)
    if (len === 0) continue
    const offLon = ((-dy / len) * half) / mPerDegLon
    const offLat = ((dx / len) * half) / mPerDegLat
    left.push({ lat: pts[i].lat + offLat, lon: pts[i].lon + offLon })
    right.push({ lat: pts[i].lat - offLat, lon: pts[i].lon - offLon })
  }

  if (left.length < 2) return null
  return [...left, ...right.reverse()]
}

function isClosed(pts: OverpassGeom[]): boolean {
  if (pts.length < 4) return false
  const a = pts[0]
  const b = pts[pts.length - 1]
  return Math.abs(a.lat - b.lat) < 1e-12 && Math.abs(a.lon - b.lon) < 1e-12
}

/** Strip the duplicate closing vertex and reject areas too small to matter. */
/**
 * WHY `closeRing` said no — the two gates, told apart.
 *
 * "too small" and "not a polygon at all" are different problems with different
 * fixes, and a report that merges them tells you nothing. Deliberately mirrors
 * closeRing rather than being folded into it: the hot path returns a ring or
 * null and must not pay for a string.
 */
function ringRejection(pts: OverpassGeom[], kind: FeatureKind): string {
  const ring = pts.length >= 3 && isClosed(pts) ? pts.slice(0, -1) : pts
  if (ring.length < 3) return 'ring-has-fewer-than-three-points'
  const min = kind === 'tree' || kind === 'signal' || kind === 'furniture' || kind === 'barrier'
    ? 0 : MIN_AREA_M2[kind]
  const area = approximateAreaM2(ring)
  return area < min ? `ring-under-min-area-${kind}` : 'ring-rejected'
}

/** How thick a barrier is drawn — a centreline with a width, like every linear kind. */
export function barrierThicknessM(kind: BarrierKind | undefined): number {
  switch (kind) {
    case 'hedge': return 0.9
    case 'wall': case 'city_wall': case 'retaining_wall': return 0.35
    case 'guard_rail': return 0.3
    default: return 0.08
  }
}

/** Street trees in a row stand about this far apart (Barcelona plants at 5-8 m). */
const TREE_ROW_SPACING_M = 7

/** Points every `stepM` along a polyline, starting half a step in. */
/** Mean of a closed ring's distinct vertices — the plinth centre of a statue. */
function ringCentre(pts: ReadonlyArray<LatLonPoint>): LatLonPoint {
  const ring = pts.slice(0, -1)
  let lat = 0
  let lon = 0
  for (const p of ring) { lat += p.lat; lon += p.lon }
  return { lat: lat / ring.length, lon: lon / ring.length }
}

function spaceAlong(pts: ReadonlyArray<LatLonPoint>, stepM: number): LatLonPoint[] {
  if (pts.length < 2) return []
  const out: LatLonPoint[] = []
  const kLat = 111_320
  let carry = stepM / 2
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const kLon = kLat * Math.cos((a.lat * Math.PI) / 180)
    const len = Math.hypot((b.lat - a.lat) * kLat, (b.lon - a.lon) * kLon)
    let t = carry
    while (t <= len && out.length < 400) {
      out.push({ lat: a.lat + ((b.lat - a.lat) * t) / len, lon: a.lon + ((b.lon - a.lon) * t) / len })
      t += stepM
    }
    carry = t - len
  }
  return out
}

/** Even-odd point-in-polygon on raw lat/lon — enough to pair an inner ring with its outer. */
export function pointInLatLonRing(p: LatLonPoint, ring: ReadonlyArray<LatLonPoint>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.lat > p.lat) !== (b.lat > p.lat)
      && p.lon < ((b.lon - a.lon) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lon) hit = !hit
  }
  return hit
}

const MONUMENT_MIN_AREA_M2 = 0.8

function closeRing(pts: OverpassGeom[], kind: FeatureKind, minAreaM2?: number): LatLonPoint[] | null {
  if (pts.length < 3) return null
  const ring = isClosed(pts) ? pts.slice(0, -1) : pts
  if (ring.length < 3) return null
  const min = minAreaM2 !== undefined ? minAreaM2 : kind === 'tree' || kind === 'signal' || kind === 'furniture' || kind === 'barrier'
    ? 0 : MIN_AREA_M2[kind]
  if (approximateAreaM2(ring) < min) return null
  return ring
}

/**
 * Deck width for a bridge from its way tags: an explicit `width`, else lanes ×
 * 3.5 m plus a margin, else a default that reads correctly for a minor road.
 */
export function bridgeWidth(tags: Record<string, string> | undefined): number {
  const t = tags ?? {}
  const explicit = parseLengthM(t['width'])
  if (explicit && explicit > 0) return Math.min(60, explicit)
  const lanes = parseFloat(t['lanes'] ?? '')
  if (Number.isFinite(lanes) && lanes > 0) return Math.min(60, lanes * 3.5 + 1.5)
  if (t['railway']) return 8
  return 7
}

/**
 * Deck width for a pier mapped as a line.
 *
 * A finger pier in a marina is a walkway two people can pass on; a commercial
 * quay mapped as a line is far wider, and says so with a `width` tag. The
 * default is deliberately narrow: an over-wide pier paves over the water it is
 * supposed to stand in, which reads far worse than a slightly thin one.
 */
export function pierWidth(tags: Record<string, string> | undefined): number {
  const t = tags ?? {}
  const explicit = parseLengthM(t['width']) ?? parseLengthM(t['est_width'])
  if (explicit && explicit > 0) return Math.min(80, explicit)
  const mm = t['man_made']
  if (mm === 'breakwater' || mm === 'groyne') return 6
  // A commercial quay mapped as a line is the edge of a working apron, not a
  // walkway. Measured on the benchmark harbour: Moll de Barcelona and Moll de
  // Sant Bertran are both over a kilometre long and neither carries `width`,
  // so the finger-pier default was the only number they ever got.
  if (mm === 'quay') return 14
  return 4
}

/** Tree height: tagged, else a plausible mature street tree. */
function treeHeight(tags: Record<string, string> | undefined): BuildingHeight {
  const h = parseLengthM((tags ?? {})['height'])
  return {
    heightM: h && h > 0 ? Math.min(80, h) : 8,
    minHeightM: 0,
    estimated: !(h && h > 0),
  }
}

// ── Query ──────────────────────────────────────────────────────────────────────

/** Buildings this near the middle of the box are asked for first, metres. */
const NEAR_BUILDINGS_M = 400

/**
 * One Overpass query covering every layer.
 *
 * Trees are nodes; everything else is ways and relations. `nwr` would be
 * shorter but pulls node duplicates of every area, so the classes are listed
 * explicitly. Keeping this to a single query is what makes layer toggles
 * instant and keeps us to one request per site.
 */
export function buildFeaturesQuery(
  bbox: { south: number; west: number; north: number; east: number },
  timeoutS = 30,
  maxElements = 6000,
  /** A strip along a long model instead of the box: "lat lon lat lon…" (map-with-model-area). */
  polygon?: string,
): string {
  const wholeBox = `${bbox.south.toFixed(6)},${bbox.west.toFixed(6)},${bbox.north.toFixed(6)},${bbox.east.toFixed(6)}`
  const b = polygon ? `poly:"${polygon}"` : wholeBox
  const area = (sel: string): string => `way${sel}(${b});relation${sel}(${b});`

  const middle = `around:${NEAR_BUILDINGS_M},${((bbox.south + bbox.north) / 2).toFixed(6)},${((bbox.west + bbox.east) / 2).toFixed(6)}`

  // Each GROUP gets its own result set and its own `out`, so each one gets its
  // own share of the budget.
  //
  // This used to be a single union with one `out geom N`, and that is a trap:
  // Overpass truncates the combined set, and the order it emits in is nothing to
  // do with the order the query asks in. Measured on a 1.4 km box over Poblenou,
  // the first 6000 elements were 5581 land-cover polygons and only 347 of the
  // 3113 highways — so the app drew 11 % of the streets and looked like the road
  // renderer was broken. Land cover is a handful of enormous polygons; roads are
  // thousands of small ways. Letting them compete for one number means the big
  // cheap ones always win.
  //
  // Shares are weighted by what a SITE VIEW is actually for: the street network
  // is the skeleton everything else hangs off, so it is funded first.
  const groups: Array<[string, number]> = [
    // The street network, and the bridges that carry it.
    [`way["highway"](${b});`, Math.round(maxElements * 0.51)],
    // The railway has its own share. Lists are cut by id, so beside a large
    // station the streets pushed out the tracks somebody had redrawn lately:
    // King's Cross lost six of its eight. The largest one measured kept 347 ways
    // in a list that was itself cut short.
    [`way["railway"](${b});`, Math.round(maxElements * 0.1)],
    // Explicit paved footprints and pedestrian multipolygons need their own
    // allocation; highway centrelines cannot recover their actual borders.
    [area('["area:highway"]') + `relation["highway"="pedestrian"](${b});`, Math.round(maxElements * 0.04)],
    // Bridge OUTLINES only. The linear case needs no funding here: a
    // `bridge=yes` highway is a highway and already arrives in the group above,
    // which is why this share could be cut to pay for the waterfront.
    [area('["man_made"="bridge"]'), Math.round(maxElements * 0.02)],
    // What stands round the middle, before the rest of the box and whole: a list is cut by id,
    // so in a dense centre it left empty plots in the very street one looks at. 2,350 of them
    // within these metres in the middle of Kyoto, whose box holds 9,200.
    ...(polygon ? [] : [[`way["building"](${middle});`, Math.round(maxElements * 0.42)] as [string, number]]),
    [
      (polygon ? area('["building"]') : `(way["building"](${b}); - way["building"](${middle}););relation["building"](${b});`)
      + area('["man_made"~"^(arch|column|obelisk|chimney|campanile|lighthouse|water_tower|tower|storage_tank|silo|gasometer)$"]')
      + area('["historic"="monument"]'),
      // As dense a town is still drawn whole as with one list of 0.45 for all of it.
      Math.round(maxElements * (polygon ? 0.45 : 0.33)),
    ],
    // Ground cover: few polygons, huge area. A tight cap costs nothing visible.
    [
      area('["natural"="water"]')
      + `nwr["amenity"="fountain"](${b});`
      + area('["waterway"="riverbank"]')
      + `way["waterway"~"^(river|stream|canal|ditch|drain)$"](${b});`
      + `node["waterway"~"^(waterfall|weir|dam|lock_gate|rapids)$"](${b});`
      + `way["waterway"~"^(weir|dam)$"](${b});`
      + area('["landuse"~"^(reservoir|basin)$"]')
      // 44 in the densest holiday town measured, beside 700 of the rest.
      + poolParts(b)
      + area('["leisure"~"^(park|garden|pitch|golf_course|nature_reserve|playground)$"]')
      + area('["landuse"~"^(grass|forest|meadow|village_green|recreation_ground|allotments|orchard|vineyard|cemetery)$"]')
      + area('["natural"~"^(wood|scrub|grassland|heath|wetland)$"]')
      + area('["natural"~"^(beach|sand|dune|shingle|mud)$"]')
      + area('["natural"~"^(bare_rock|rock|scree|stone|glacier)$"]')
      + area('["landuse"~"^(sand|quarry)$"]')
      + area('["golf"="bunker"]')
      + area('["amenity"="parking"]')
      // The plot of a Chinese temple, and the market beside it: what says that the
      // buildings inside, mapped as plain ones, are its halls (chinese-kinds).
      + area('["religion"~"buddhist|taoist|confucian|chinese_folk"][!"building"]')
      + area('["landuse"~"^(retail|commercial)$"]["tourism"="attraction"]'),
      // Trimmed from 0.30 to pay for the barriers below, and to 0.23 for the
      // flood's hydrology group: the densest park box measured (Ciutadella)
      // holds ~240 ground-cover polygons in 0.7 km², far inside this share of a
      // 1.4 km box at any realistic element cap. A hundredth went to stations, two to
      // power lines and dams: 766 of the 1200 is the most in the 63 boxes measured.
      Math.round(maxElements * 0.2),
    ],
    [area('["railway"="platform"]'), Math.round(maxElements * 0.02)],
    // THE WATERFRONT. None of this was ever requested, and at a harbour that is
    // the difference between a site and a hole: the benchmark district holds 36
    // piers, 4 quays, 2 breakwaters and 10 coastline ways, and the open basin
    // and the sea beyond it are not polygons at all — they are the implicit
    // seaward side of `natural=coastline`, which nothing else can supply.
    [
      // The sea is closed against the box, so its shore is asked for in all of it.
      `way["natural"="coastline"](${wholeBox});`
      + area('["man_made"~"^(pier|quay|breakwater|groyne|container_terminal)$"]')
      + area('["waterway"="dock"]')
      // Where boats lie, where they are launched, what loads the ships and where
      // the boxes stand: two to five of them in each harbour measured.
      + area('["leisure"~"^(marina|slipway)$"]')
      + area('["industrial"="port"]["cargo"="container"]')
      + `node["man_made"="crane"](${b});way["man_made"="crane"](${b});`
      + area('["landuse"~"^(harbour|port)$"]'),
      // Sized from the data, not from a guess: the benchmark district's entire
      // waterfront — every pier, quay, breakwater, dock, harbour and coastline
      // way — is about 55 elements. This is a threefold margin on that.
      Math.round(maxElements * 0.03),
    ],
    // Nodes are cheap — one coordinate each — so they are not taken from the
    // geometry budget that the ways are competing over.
    [`node["natural"="tree"](${b});`, Math.round(maxElements * 0.35)],
    // What is painted or stands ON the road at a node: signals, crossings, stop
    // and give-way lines. Most crossings in a city are only mapped this way.
    [`node["highway"~"^(traffic_signals|crossing|stop|give_way)$"](${b});node["crossing"="traffic_signals"](${b});`,
      Math.round(maxElements * 0.14)],
    // MAPPED street furniture and the barriers that fence parks and gardens.
    // Nodes, and short ways: cheap next to the building budget, and in a city
    // that surveys them — Barcelona does — they are what a street is made of.
    [
      `node["amenity"~"^(bench|waste_basket|drinking_water|shower)$"](${b});`
      + `node["emergency"="lifeguard"](${b});`
      + `node["highway"="street_lamp"](${b});node["barrier"="bollard"](${b});`
      + `node["playground"](${b});node["amenity"="shelter"](${b});`,
      Math.round(maxElements * 0.12),
    ],
    // What a place is known by: statues, the ones mapped by their plinth, and floors that are
    // artwork. On their own, for ways come last and anything common beside them pushes them out:
    // 720 benches and bins left Plaça de Catalunya without its wind rose.
    [`node["tourism"="artwork"](${b});node["historic"="memorial"](${b});way["tourism"="artwork"](${b});`,
      Math.round(maxElements * 0.05)],
    // Bicycle stands and the containers of the street: 485 of them in the middle of Barcelona.
    [`node["amenity"~"^(bicycle_parking|recycling|waste_disposal)$"](${b});way["amenity"="bicycle_parking"](${b});`,
      Math.round(maxElements * 0.1)],
    // The gates in the fences below, and the barriers of private streets: 76 in the middle of Barcelona.
    [`node["barrier"~"^(gate|sliding_gate|wicket_gate|lift_gate|swing_gate|height_restrictor)$"](${b});`, Math.round(maxElements * 0.03)],
    [
      `way["barrier"~"^(fence|wall|hedge|retaining_wall|guard_rail)$"](${b});`
      + `way["natural"="tree_row"](${b});`,
      Math.round(maxElements * 0.04),
    ],
    // Access must survive a dense street result cap. Duplicate ways are removed
    // by the parser; elevators were previously never requested at all.
    [`way["highway"="steps"](${b});way["highway"="corridor"](${b});`, Math.round(maxElements * 0.03)],
    // The ways down from the street, with nothing else in the group: 188 round the
    // largest terminus measured, which pushed the stairs out and lost its last doors.
    [`node["highway"="elevator"](${b});node["railway"~"^(subway_entrance|station|train_station_entrance)$"](${b});`,
      Math.round(maxElements * 0.05)],
    // A station's halls under the street that are not footways: 58 at the largest
    // interchange measured. The hundreds that are would fill this and leave them out.
    [`way["indoor"~"^(area|room|corridor|level|yes)$"]["level"~"-[1-9]"][!"highway"](${b});`, Math.round(maxElements * 0.01)],
    // Where a car park under the ground, or in a building, lets the cars in: 31
    // nodes in the densest box measured.
    [`node["amenity"="parking_entrance"](${b});`, Math.round(maxElements * 0.02)],
    // Shops and places to eat, for the fronts of the ground floors (shop-fronts), and
    // where big ones are loaded. More than these in a box is a centre that has them
    // everywhere: the ones left out keep the painted fronts.
    [`node["shop"](${b});node["amenity"~"^(restaurant|cafe|bar|pub|fast_food|ice_cream|pharmacy|bank|post_office|loading_dock)$"](${b});node["door"="loadingdock"](${b});`,
      Math.round(maxElements * 0.08)],
    // Bus stops, whichever way they were mapped, and the platforms of terminals:
    // 137 elements in the densest box measured, between a hub and its avenues.
    [`node["highway"="bus_stop"](${b});way["highway"="bus_stop"](${b});`
      + `node["public_transport"~"^(platform|stop_position)$"]["bus"="yes"](${b});way["public_transport"="platform"][!"railway"](${b});`
      + `way["amenity"="shelter"]["shelter_type"="public_transport"](${b});`,
      Math.round(maxElements * 0.04)],
    // For the flood simulation (osm-hydro): watercourses that are gone — a
    // river culverted or filled in still shapes where water goes — and the
    // dykes and flood walls that hold it back. A handful of ways per site; the
    // map draws none of them, so this costs nothing it shows.
    [hydrologyQueryParts(b), Math.round(maxElements * 0.02)],
    // Shrines and temples: their grounds, gateways, lanterns and basins, and the
    // malls drawn as an area. 119 at the most in the seven boxes of Japan measured.
    [
      `nwr["religion"~"^(shinto|buddhist)$"][!"building"](${b});nwr["man_made"~"^(torii|ceremonial_gate)$"](${b});`
      + `nwr["historic"~"^(toro|wayside_shrine)$"](${b});node["man_made"="water_tap"](${b});`
      + area('["shop"~"^(mall|department_store)$"][!"building"]'),
      Math.round(maxElements * 0.03),
    ],
    // The walls of a town and its gates, clear of the fences: a dozen where there are any.
    [rampartQueryParts(b), Math.round(maxElements * 0.01)],
    // Power lines and their supports, substations, turbines, masts, pipes (infra-tags).
    // 75 ways and 117 nodes are the most in one box measured.
    [infraWayParts(b), Math.round(maxElements * 0.02)],
    // Tracks, slides and wheels of a park (ride-tags): 128 in the largest measured.
    [rideParts(b), Math.round(maxElements * 0.03)],
    [infraNodeParts(b), Math.round(maxElements * 0.08)],
    // Booths and gantries of tolls: 12 nodes in the most crowded box measured (toll-plaza).
    [tollParts(b), Math.round(maxElements * 0.01)],
  ]

  // Pistes and lifts of a ski area, from a whole valley side (ski-context). In a
  // city its first two sets are empty and everything after them costs nothing.
  const grow = Math.max(0, SKI_REACH_M - ((bbox.north - bbox.south) / 2) * 111_320) / 111_320
  const growLon = grow / Math.max(0.2, Math.cos((((bbox.north + bbox.south) / 2) * Math.PI) / 180))
  const far = [bbox.south - grow, bbox.west - growLon, bbox.north + grow, bbox.east + growLon].map((v) => v.toFixed(6)).join(',')

  return [
    `[out:json][timeout:${timeoutS}];`,
    ...groups.map(([body, cap]) => `(${body});out geom ${Math.max(1, cap)};`),
    skiQueryParts(far, Math.round(maxElements * 0.25)),
  ].join('')
}

/**
 * What a feature IS, in words a person reads rather than a tag.
 *
 * Order matters: the most specific answer wins, because "Station" is a more
 * useful thing to be told than "Building". Anything unmapped returns undefined
 * rather than a guess — a building we know nothing about must say nothing, not
 * "Building" over and over.
 */
export function featureLabel(tags: Record<string, string> | undefined): string | undefined {
  const t = tags ?? {}

  // Transport first: on a site next to a station, that is the one landmark
  // everyone in the room is orienting by.
  if (t['railway'] === 'station' || t['building'] === 'train_station') return 'Train station'
  if (t['railway'] === 'halt') return 'Railway halt'
  if (t['railway'] === 'platform' || t['public_transport'] === 'platform') return 'Platform'
  if (t['railway'] === 'subway_entrance') return 'Metro entrance'
  if (t['railway'] === 'train_station_entrance') return 'Station entrance'
  if (t['aeroway'] === 'terminal') return 'Airport terminal'

  const amenity = t['amenity'] ?? ''
  const AMENITY: Record<string, string> = {
    school: 'School', university: 'University', college: 'College',
    kindergarten: 'Kindergarten', hospital: 'Hospital', clinic: 'Clinic',
    doctors: 'Medical centre', pharmacy: 'Pharmacy', police: 'Police station',
    fire_station: 'Fire station', townhall: 'Town hall', courthouse: 'Courthouse',
    library: 'Library', theatre: 'Theatre', cinema: 'Cinema', museum: 'Museum',
    place_of_worship: 'Place of worship', restaurant: 'Restaurant', cafe: 'Café',
    bank: 'Bank', post_office: 'Post office', parking: 'Car park',
    community_centre: 'Community centre', bus_station: 'Bus station',
  }
  if (AMENITY[amenity]) return AMENITY[amenity]

  if (t['shop']) return 'Shop'
  if (t['office']) return 'Office'
  if (t['tourism'] === 'hotel') return 'Hotel'
  if (t['tourism'] === 'museum') return 'Museum'
  if (t['leisure'] === 'sports_centre') return 'Sports centre'
  if (t['leisure'] === 'stadium') return 'Stadium'

  const BUILDING: Record<string, string> = {
    apartments: 'Apartments', residential: 'Residential', house: 'House',
    detached: 'House', terrace: 'Terraced housing', dormitory: 'Halls of residence',
    hotel: 'Hotel', commercial: 'Commercial', retail: 'Retail', office: 'Office',
    industrial: 'Industrial', warehouse: 'Warehouse', civic: 'Civic building',
    government: 'Government building', school: 'School', university: 'University',
    hospital: 'Hospital', church: 'Church', cathedral: 'Cathedral',
    mosque: 'Mosque', synagogue: 'Synagogue', temple: 'Temple',
    chapel: 'Chapel', stadium: 'Stadium', garage: 'Garage', garages: 'Garages',
    parking: 'Car park', train_station: 'Train station', transportation: 'Transport building',
    construction: 'Under construction', roof: 'Canopy', greenhouse: 'Greenhouse',
  }
  const building = t['building'] ?? ''
  if (BUILDING[building]) return BUILDING[building]

  return undefined
}

/** Count features per layer — for the "what did we find?" panel readout. */
export function countByKind(features: ReadonlyArray<OsmFeature>): Record<FeatureKind, number> {
  const counts = {
    building: 0, water: 0, green: 0, sand: 0, rock: 0,
    tree: 0, bridge: 0, road: 0, rail: 0, signal: 0, pier: 0, furniture: 0, barrier: 0 }
  for (const f of features) counts[f.kind]++
  return counts
}
