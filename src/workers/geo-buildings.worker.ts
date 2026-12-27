// ─── OSM scene features Web Worker ────────────────────────────────────────────
// Fetches the surroundings of a site from OpenStreetMap (Overpass) and parses
// them off the main thread: buildings, water, greenery, trees and bridges in
// ONE query. Parsing a dense neighbourhood is hundreds of thousands of
// coordinates — enough to drop frames if it ran on the UI thread.
//
// One query for every layer is deliberate: it keeps us to a single request per
// site against a shared public service, and makes toggling a layer instant
// rather than a several-second refetch.
//
// Message protocol
// ─────────────────
// IN   { type: 'fetch-buildings', id, lat, lon, halfSizeM }
// OUT  { type: 'done',  id, features, sources: ProvenanceSource[], truncated, … }
//      { type: 'error', id, message }
//
// No three.js here — the mesh is extruded in geo-system.

import { fidelityWorkerPlan } from '../lib/geo/scene-presets'
import { cityGains, firstCity } from '../lib/geo/city-source'
import { bboxAround, DATA_SOURCE_TAG, fetchOverpassWithMirrors } from '../lib/geo/buildings'
import { fetchOmtFallback } from '../lib/geo/omt-fallback'
import { fetchOsmApiElements, osmCacheKey, osmQuerySignature, readOsmCache, writeOsmCache, type OsmCacheHit } from '../lib/geo/osm-api-source'
import {
  newFootprints, districtsTouching, mergeExtracts, clearsModelPlan,
  type OvertureExtract, type OvertureFootprint, fuseOvertureAttributes, overtureFootprintTags,
} from '../lib/geo/overture-footprints'
import { latLonToNormalized } from '../lib/geo/geo-math'
import {
  createProvenanceTable, osmSource, overtureSource, type FeatureProvenance, type OsmBranch, type ProvenanceSource,
} from '../lib/geo/provenance'
import { catastroCovers, catastroSource, catastroTiles, dedupeById, type CatastroBuilding } from '../lib/geo/catastro-buildings'
import { estateTiles, fetchCatastroPlots, fetchCatastroWithOutcome, ringTiles, type CatastroFetchResult, type CatastroPlots, type CatastroStatus } from '../lib/geo/catastro-source'
import { gardenPlots, type PlotElement } from '../lib/geo/garden-plots'
import { applyFusionProvenance, fuseCatastro, type PseudoWay } from '../lib/geo/catastro-fusion'
import { diffBuildingFeatures, LATE_KINDS, PLOT_KINDS, type CatastroUpdate } from '../lib/geo/catastro-late'
import { buildingRings, fetchGsiBuildings, gsiElements, newGsiBuildings, type GsiBuilding } from '../lib/geo/gsi-buildings'
import { BCN_MAX_TREES, bcnCovers, mergeBcnTrees, nearestTrees } from '../lib/geo/bcn-trees'
import { fetchBcnTrees, type BcnTreesResult } from '../lib/geo/bcn-trees-source'
import type { SourceIndex } from '../lib/geo/building-conflation'
import { parseOsmFeatures, buildFeaturesQuery, countByKind, type OsmFeature, type FeatureKind } from '../lib/geo/osm-features'
import { extractHydrology, type Hydrology } from '../lib/geo/osm-hydro'
import { extractSkiContext, isSkiArea, withoutFarSki, type SkiContext } from '../lib/geo/ski-context'
import { layPistes } from '../lib/geo/ski-context-field'
import { isMemoryConstrained } from '../lib/loading/device-profile'

/** Server-side budget. Overpass rejects the query if it cannot finish in time. */
const QUERY_TIMEOUT_S = 25
/**
 * How long the full answer is waited for. The scene does not wait for it
 * (city-source): on a busy evening the queue alone was measured at 40 s.
 */
const FETCH_TIMEOUT_MS = 90_000
/** The whole chain must fit inside BUILDINGS_TIMEOUT_MS, with the tiles still to come. */
const OSM_API_TIMEOUT_MS = 45_000
/**
 * Cap on elements returned; a dense centre must not stream tens of megabytes.
 * Raised from the buildings-only era because ONE query now serves every layer.
 */
const MAX_ELEMENTS = 6000
/**
 * Catastro's own budget. The download starts with Overpass and runs beside it
 * for up to CATASTRO_BUDGET_MS (tiles that finish are cached for next time),
 * but once OSM is ready the scene waits at most CATASTRO_GRACE_MS more: a slow
 * cadastre never delays the first scene, its houses join it as they come.
 */
const CATASTRO_BUDGET_MS = 75_000
/** Houses that arrived go out at most this often: each time the layer is built again. */
const CATASTRO_STEP_MS = 7_000
/** Plots and pools of an estate, asked for once its houses are there. */
const PLOTS_BUDGET_MS = 60_000
const CATASTRO_GRACE_MS = 1_500
/** Past the budget, the download is abandoned outright and reported as a timeout. */
const CATASTRO_HARD_STOP_MS = 1_000

/**
 * Japan's own outlines (gsi-buildings): asked for beside Overpass, waited for
 * this much after it, and sent in the late pass when they come later still.
 */
const GSI_BUDGET_MS = 15_000
const GSI_GRACE_MS = 1_200
/** How far round the site they fill the gaps, and how many at most. */
const GSI_HALF_M = 600
const GSI_MAX = 4_000
/**
 * Barcelona street-tree inventory (F5). The 43 MB CSV streams beside Overpass
 * for up to BCN_TREES_BUDGET_MS; the scene waits at most BCN_TREES_GRACE_MS
 * after OSM. A download that finishes later still caches the area, so the
 * trees appear on the next visit instead of delaying this one.
 */
const BCN_TREES_BUDGET_MS = 60_000
const BCN_TREES_GRACE_MS = 1_500

/** A model's plan as it survives a structured clone into the worker. */
export type PlanPolygon = ReadonlyArray<{ x: number; y: number }>

export interface BuildingsRequest {
  type: 'fetch-buildings'
  id: string
  lat: number
  lon: number
  /** Half the side of the square query area, metres. */
  halfSizeM: number
  /**
   * A model too long for the square: ask along it instead, in the same single
   * query. `polygon` is Overpass' "lat lon lat lon…"; `share` its area in squares.
   */
  strip?: { polygon: string; reachM: number; share: number }
  /** Dev QA only: skip Overpass as if it had failed, to exercise the fallback. */
  forceFallback?: boolean
  /**
   * The model's own plan, in normalized planar coordinates.
   *
   * Only the Overture merge reads it, and only to REFUSE footprints — see
   * `overtureExtras`. OSM context is filtered against the model later and far
   * more carefully, by `createSuppressor`, which knows what kind of facility
   * the model is and what it is therefore entitled to replace.
   */
  modelPlan?: PlanPolygon[]
  /**
   * May the worker download the Barcelona tree inventory (43 MB CSV) when the
   * area is not cached? The host says no on low-memory phones; absent = no.
   */
  allowBcnDownload?: boolean
  /**
   * Fidelity profile 'offline' (T-359a): context data from the IndexedDB
   * caches only (OSM, Catastro, BCN) - no new request of any kind, the
   * shipped Overture extract included. A cache miss is an empty layer.
   */
  offline?: boolean
  /** Catastro query half-size, metres; 0 = no Catastro. Absent = the OSM box. */
  catastroHalfM?: number
  /** Read the BCN inventory at all. Absent = yes (cache, download if allowed). */
  bcnTrees?: boolean
}

export type BuildingsResponse =
  | {
      type: 'done'
      id: string
      /** Every layer, in one payload — toggling a layer never refetches. */
      features: OsmFeature[]
      counts: Record<FeatureKind, number>
      /** Watercourses (live, culverted and gone) and the barriers that stop water — for the flood. */
      hydro: Hydrology
      /** Pistes, lifts, stations and woods of a ski area, or null where there is none. */
      ski?: SkiContext | null
      truncated: boolean
      /** Asked for a strip, but the source that answered only knows the square. */
      stripMissed?: boolean
      /** Footprints added from the shipped Overture extract. Drives attribution. */
      overture: number
      /** Catastro buildings used: added as their own footprint + fused into another. */
      catastro?: { added: number; fused: number }
      /** Barcelona inventory trees added, and OSM trees they replaced as duplicates. */
      bcnTrees?: { added: number; deduped: number }
      /**
       * True when Overpass failed and the city was rebuilt from the basemap's
       * OpenMapTiles vector tiles instead (omt-fallback.ts). Drives the panel
       * note and the attribution.
       */
      fallback?: boolean
      /**
       * The deduplicated provenance table every `feature.prov.s` indexes
       * (provenance.ts, D-353). Says which branch produced the data: cache,
       * Overpass, OSM API, OpenMapTiles or Overture.
       */
      sources: ProvenanceSource[]
      /**
       * Catastro was still on its way when this reply left: a
       * `catastro-update` with the same id follows (possibly empty).
       */
      catastroPending?: boolean
      /** How Catastro ended for this reply (T-361): `pending` when a late pass follows. */
      catastroStatus?: CatastroStatus
      /** The BCN inventory is still downloading: its trees come in the late pass. */
      treesPending?: boolean
      /**
       * Drawn from the source that answered at once; the full answer is on its way
       * and comes as a second `done` with `completes`, or as `city-same`.
       */
      cityPending?: boolean
      completes?: boolean
    }
  | { type: 'error'; id: string; message: string }

/** Everything the worker posts: the reply, then possibly a late Catastro pass. */
export type BuildingsWorkerMessage = BuildingsResponse | CatastroUpdate | { type: 'city-same'; id: string }

self.onmessage = (e: MessageEvent<BuildingsRequest>): void => {
  const msg = e.data
  if (msg?.type === 'fetch-buildings') void handleFetch(msg)
}

/** `given`: the full answer that arrived after the scene was drawn (city-source). */
async function handleFetch(req: BuildingsRequest, given?: { json: unknown }): Promise<void> {
  try {
    const bbox = bboxAround(req.lat, req.lon, req.strip?.reachM ?? req.halfSizeM)
    const fid = fidelityWorkerPlan(req)
    // Only Overpass can be asked along a strip; the others answer for the usual square.
    const square = req.strip ? bboxAround(req.lat, req.lon, req.halfSizeM) : bbox
    const maxElements = Math.round(MAX_ELEMENTS * Math.max(1, req.strip?.share ?? 1))
    const cb = fid.catastroHalfM >= req.halfSizeM ? square : bboxAround(req.lat, req.lon, fid.catastroHalfM)
    const catBox: [number, number, number, number] = [cb.west, cb.south, cb.east, cb.north]
    const catastroWanted = fid.catastroHalfM > 0 && catastroCovers(catBox)
    let soFarCatastro: (() => CatastroBuilding[]) | null = null
    let onCatastro: (() => void) | null = null
    const catastroPromise: Promise<CatastroFetchResult> = catastroWanted
      // A hard stop past the budget: a cache read or a body that never ends
      // must not leave the late pass hanging until the host gives up (T-361).
      ? within(fetchCatastroWithOutcome(catBox, { deadline: Date.now() + CATASTRO_BUDGET_MS, cacheOnly: fid.offline, onProgress: (soFar) => { soFarCatastro = soFar; onCatastro?.() } }),
        CATASTRO_BUDGET_MS + CATASTRO_HARD_STOP_MS)
        .then((r) => r ?? { buildings: [], outcome: 'timeout' as const })
      : Promise.resolve({ buildings: [], outcome: 'empty' as const })
    const bcnPromise: Promise<BcnTreesResult> = fid.bcnTrees && bcnCovers(bbox)
      ? fetchBcnTrees(bbox, { allowDownload: !fid.offline && req.allowBcnDownload === true, deadline: Date.now() + BCN_TREES_BUDGET_MS })
      : Promise.resolve({ trees: [], fromCache: false })
    const small = isMemoryConstrained(), site = { lat: req.lat, lon: req.lon }
    const gsiHalfM = Math.min(req.halfSizeM, small ? GSI_HALF_M / 2 : GSI_HALF_M)
    const gsiStop = new AbortController()
    const gsiPromise: Promise<GsiBuilding[] | null> = within(fetchGsiBuildings(site, gsiHalfM, { signal: gsiStop.signal, cacheOnly: fid.offline }), GSI_BUDGET_MS)
      .then((v) => { if (v === null) gsiStop.abort(); return v })
    const query = buildFeaturesQuery(bbox, QUERY_TIMEOUT_S, maxElements, req.strip?.polygon)

    const cacheKey = osmCacheKey(req.lat, req.lon, req.halfSizeM) + (req.strip ? `~${req.strip.polygon}` : '')
    const asked = osmQuerySignature(query)
    let json: unknown
    let fallback = false
    /** Which branch produced `json` — recorded for the provenance table. */
    let branch: OsmBranch = 'osm-cache'
    /** The full answer still on its way, when the scene did not wait for it (city-source). */
    let lateCity: Promise<unknown | null> | null = null
    if (given) {
      json = given.json
      branch = 'osm-overpass'
    } else if (fid.offline) {
      // Offline: any copy of the place is good, and a miss is an empty
      // neighbourhood, never a request.
      json = (await readOsmCache(cacheKey, asked))?.json ?? { elements: [] }
    } else if (req.forceFallback) {
      json = { elements: await fetchOmtFallback(square) }
      branch = 'omt'
      fallback = true
    } else {
      const kept: OsmCacheHit | null = await readOsmCache(cacheKey, asked)
      if (kept && !kept.stale) json = kept.json
      else {
        let haveFull = false;
        ({ json, branch, fallback, late: lateCity } = await firstCity({
          kept: kept?.json ?? null,
          full: async () => {
            const full = await fetchOverpassWithMirrors(query, FETCH_TIMEOUT_MS)
            haveFull = true
            void writeOsmCache(cacheKey, full, asked)
            return full
          },
          // Kept as a copy to fall back on, not as the answer to the full question.
          api: async () => {
            const reply = { elements: await fetchOsmApiElements(square, OSM_API_TIMEOUT_MS) }
            if (!haveFull) void writeOsmCache(osmCacheKey(req.lat, req.lon, req.halfSizeM), reply, `${asked}:api`)
            return reply
          },
          tiles: async () => ({ elements: await fetchOmtFallback(square) }),
          sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
        }))
      }
    }
    const shown = json

    const ski = extractSkiContext(json)
    // What came only for the ski area lies kilometres out: it is not the district's.
    if (ski) json = withoutFarSki(json, bbox)
    if (isSkiArea(ski)) ski.laid = layPistes(ski, { lat: (bbox.south + bbox.north) / 2, lon: (bbox.west + bbox.east) / 2 }, isMemoryConstrained() ? 1024 : 2048)
    const elements = (json as { elements?: unknown[] })?.elements

    // Buildings OSM has not mapped yet, from the shipped Overture extract.
    //
    // They are injected as pseudo-Overpass ways rather than parsed separately,
    // on purpose: everything downstream — the local height prior, the surface
    // grain, the audit's estimated count — then treats them exactly like a
    // building that arrived from Overpass. A second parallel path would have to
    // re-derive all of it and would drift the first time one side changed.
    const ovt = fid.offline
      ? { ways: [] as PseudoOverpassWay[], release: undefined as string | undefined }
      : await overtureExtras(bbox, elements, req.modelPlan ?? [])

    // Catastro (Spain): fused with OSM and Overture building by building.
    // It gets a short grace after OSM; what arrives later is sent as a second
    // reply with only the buildings it changed (T-355c).
    let catastroSettled = false
    let catastroStatus: CatastroStatus = catastroWanted ? 'pending' : 'off'
    const catastroDone = catastroPromise.then(
      (v) => { catastroSettled = true; if (catastroWanted) catastroStatus = v.outcome; return v.buildings },
      () => { catastroSettled = true; if (catastroWanted) catastroStatus = 'error'; return [] as CatastroBuilding[] },
    )
    const catastro = await within(catastroDone, CATASTRO_GRACE_MS) ?? (soFarCatastro as (() => CatastroBuilding[]) | null)?.() ?? []
    const bcn = await within(bcnPromise, BCN_TREES_GRACE_MS)
    // The BCN inventory missed the grace (a cold 43 MB download): its trees
    // follow in the late pass, like Catastro's buildings (T-359c).
    const treesPending = bcn === null
    const plan = req.modelPlan ?? []
    // Only where OSM has nothing, and never through the model.
    const gsiFill = (list: GsiBuilding[] | null): unknown[] => {
      if (!list?.length || !Array.isArray(elements)) return []
      const taken = [...buildingRings(elements), ...ovt.ways.map((w) => w.geometry)]
      return gsiElements(newGsiBuildings(list, taken, site, gsiHalfM, small ? GSI_MAX / 4 : GSI_MAX)
        .filter((b) => clearsModelPlan({ id: '', ring: b.ring }, plan, toPlanar)))
    }
    const outlines = await within(gsiPromise.then((v) => v ?? []), GSI_GRACE_MS)
    const outlinesPending = outlines === null
    let gsi = gsiFill(outlines)
    const siteTiles = catastroWanted ? catastroTiles(catBox) : []
    const estate = (cat: CatastroBuilding[]): boolean => estateTiles(siteTiles, cat).length > 0
    const pending = !catastroSettled || treesPending || outlinesPending || estate(catastro)
    const pickTrees = (r: BcnTreesResult | null) => (r ? nearestTrees(r.trees, { lat: req.lat, lon: req.lon }, BCN_MAX_TREES) : [])
    let bcnTrees = pickTrees(bcn)
    let bcnDate = bcn?.sourceDate
    const bcnRetrievedAt = new Date().toISOString()
    let bcnStats: { added: number; deduped: number } | undefined
    // ONE table for both passes: indices of the first reply stay valid, the
    // late pass only appends Catastro.
    const table = createProvenanceTable()
    const overtureBase = ovt.ways

    const assemble = (cat: CatastroBuilding[], gardens: PlotElement[] = []): {
      features: OsmFeature[]; extra: PseudoWay[]; stats?: { added: number; fused: number }
    } => {
      let extra: PseudoWay[] = overtureBase
      let fusionProv: Map<string, FeatureProvenance> | null = null
      let stats: { added: number; fused: number } | undefined
      if (cat.length > 0 && Array.isArray(elements)) {
        const now = new Date().toISOString()
        const sources: SourceIndex = {
          osm: table.indexOf(osmSource(branch, now)),
          catastro: table.indexOf(catastroSource(now)),
          overture: table.indexOf(overtureSource(ovt.release, now)),
        }
        const fused = fuseCatastro({
          elements, overture: overtureBase, catastro: cat, sources,
          // The IFC replaces: a Catastro-only footprint touching the model's plan
          // is refused, like an Overture one (createSuppressor still runs later).
          keep: (ring) => clearsModelPlan({ id: '', ring: [...ring] }, plan, toPlanar),
        })
        extra = fused.extra
        fusionProv = fused.prov
        stats = { added: fused.catastroOnly, fused: fused.catastroFused }
      }
      const merged = extra.length + gsi.length + gardens.length > 0 && Array.isArray(elements)
        ? { ...(json as object), elements: [...elements, ...extra, ...gsi, ...gardens] }
        : json
      const features = parseOsmFeatures(merged, { bbox, table, base: branch })
      if (fusionProv) applyFusionProvenance(features, fusionProv)
      if (bcnTrees.length === 0) return { features, extra, stats }
      const merged2 = mergeBcnTrees(features, bcnTrees, table,
        { sourceDate: bcnDate, retrievedAt: bcnRetrievedAt })
      bcnStats = { added: merged2.added, deduped: merged2.deduped }
      return { features: merged2.features, extra, stats }
    }

    const first = assemble(catastro)
    post({
      type: 'done',
      id: req.id,
      features: first.features,
      counts: countByKind(first.features),
      hydro: extractHydrology(json),
      ski,
      overture: first.extra.filter((w) => w.id.startsWith('ovt-')).length,
      catastro: first.stats,
      bcnTrees: bcnStats,
      fallback,
      sources: table.sources,
      // Hitting the element cap means the view is showing a partial picture.
      truncated: !fallback && Array.isArray(elements) && elements.length >= maxElements,
      // Not missed while the full answer, strip and all, may still arrive.
      stripMissed: (!!req.strip && lateCity === null && (branch === 'osm-api' || fallback)) || undefined,
      catastroPending: pending || undefined,
      catastroStatus,
      treesPending: treesPending || undefined,
      cityPending: lateCity !== null || undefined,
      completes: given !== undefined || undefined,
    })
    if (lateCity) void lateCity.then((full) => {
      if (full !== null && cityGains(full, shown)) return handleFetch(req, { json: full })
      post({ type: 'city-same', id: req.id })
    })
    if (!pending) return

    // What the page holds so far; each update carries only what changed since. One with
    // nothing in it still says that more is on the way: the page keeps waiting.
    let sent = first
    const update = (now: typeof first, more: boolean, kinds = LATE_KINDS, extra: Partial<CatastroUpdate> = {}): void => {
      const patch = now === sent ? { upsert: [], removed: [] } : diffBuildingFeatures(sent.features, now.features, kinds)
      sent = now
      post({
        type: 'catastro-update',
        id: req.id,
        upsert: patch.upsert,
        removed: patch.removed,
        sources: table.sources,
        counts: countByKind(now.features),
        overture: now.extra.filter((w) => w.id.startsWith('ovt-')).length,
        catastro: now.stats ?? { added: 0, fused: 0 },
        catastroStatus,
        more: more || undefined,
        ...extra,
      })
    }

    // The houses join as their tiles arrive: a first visit to a slow cadastre
    // is a minute long, and the ones round the site come first.
    if (!catastroSettled) {
      let lastAt = Date.now()
      let timer: ReturnType<typeof setTimeout> | null = null
      const step = (): void => {
        timer = null
        if (catastroSettled || !soFarCatastro) return
        lastAt = Date.now()
        update(assemble(soFarCatastro()), true)
      }
      onCatastro = () => { timer ??= setTimeout(step, sent === first ? 0 : Math.max(0, lastAt + CATASTRO_STEP_MS - Date.now())) }
      if (soFarCatastro) onCatastro()
      await catastroDone
      onCatastro = null
      if (timer) clearTimeout(timer)
    }
    const late = await catastroDone
    let lateTrees = false
    if (treesPending) {
      const r = await bcnPromise.catch(() => null)
      if (r && r.trees.length > 0) {
        bcnTrees = pickTrees(r)
        bcnDate = r.sourceDate
        lateTrees = true
      }
    }
    const lateOutlines = outlinesPending ? gsiFill(await gsiPromise) : []
    if (lateOutlines.length > 0) gsi = lateOutlines
    const houses = late.length > 0 ? late : catastro
    const second = late.length > 0 || lateTrees || lateOutlines.length > 0 ? assemble(houses) : sent
    const plotTiles = estateTiles(siteTiles, houses)
    // Half of it houses in gardens: the estate goes on beyond, and OSM seldom has it.
    const further = plotTiles.length * 2 >= siteTiles.length && plotTiles.length > 0 && !small && !fid.offline ? ringTiles(catBox, req.halfSizeM) : []
    update(second, plotTiles.length > 0, LATE_KINDS, { bcnTrees: lateTrees ? bcnStats : undefined })
    if (plotTiles.length === 0) return

    // An estate: its plots and pools, and what stands round such houses. Then
    // the houses round those, and at last their plots.
    const cadastre = { cacheOnly: fid.offline }
    const plots = await fetchCatastroPlots(plotTiles, { ...cadastre, deadline: Date.now() + PLOTS_BUDGET_MS })
    const laid = (p: CatastroPlots, cat: CatastroBuilding[]): PlotElement[] => gardenPlots({ ...p, elements: elements ?? [], buildings: cat, centre: { lat: req.lat, lon: req.lon } })
    const near = laid(plots, houses)
    update(near.length > 0 ? assemble(houses, near) : second, further.length > 0, PLOT_KINDS)
    if (further.length === 0) return
    const outer = (await fetchCatastroWithOutcome(catBox, { tiles: further, deadline: Date.now() + CATASTRO_BUDGET_MS })).buildings
    const every = dedupeById([houses, outer]), outerTiles = estateTiles(further, outer)
    if (every.length === houses.length) { update(sent, false); return }
    update(assemble(every, near), outerTiles.length > 0, PLOT_KINDS)
    if (outerTiles.length === 0) return
    const rest = await fetchCatastroPlots(outerTiles, { deadline: Date.now() + PLOTS_BUDGET_MS })
    const whole = laid({ parcels: dedupeById([plots.parcels, rest.parcels]), pools: dedupeById([plots.pools, rest.pools]) }, every)
    update(assemble(every, whole), false, PLOT_KINDS)
  } catch (err) {
    post({
      type: 'error',
      id: req.id,
      message: err instanceof Error ? err.message : String(err),
    })
  }
}

/** Where the build step writes its extracts, relative to the app root. */
const OVERTURE_INDEX = '/geo/overture/index.json'

/**
 * How long the enrichment gets before it is abandoned, milliseconds.
 *
 * Far shorter than `FETCH_TIMEOUT_MS`, and the asymmetry is the point. Overpass
 * is the neighbourhood; these two files are a bonus on top of it. Without a
 * budget of their own a stalled static file would hold the worker until the
 * CALLER's timeout fired and the whole build came back as "buildings request
 * timed out" — turning a slow bonus into no map at all. Two seconds is
 * generous for a same-origin file that is 44 KB at its largest.
 */
const OVERTURE_TIMEOUT_MS = 2_000

/** One district in the shipped index. Everything optional: it is a file on disk. */
interface OvertureDistrict {
  slug?: string
  bbox?: [number, number, number, number]
}

interface OvertureIndex {
  districts?: OvertureDistrict[]
}

/** The bit of an Overpass element the Overture de-duplication reads. */
interface OverpassBuildingLike {
  tags?: Record<string, string>
  geometry?: Array<{ lat: number; lon: number } | null>
}

/**
 * An Overture footprint dressed as an Overpass way.
 *
 * Named rather than left anonymous because the SHAPE IS THE CONTRACT: it is
 * what lets these footprints go through `parseOsmFeatures` beside everything
 * Overpass sent, and therefore inherit the local height prior, the surface
 * grain and the audit's estimated count without a second code path. If this
 * ever drifts from what the parser reads, the footprints stop being buildings
 * and start being nothing, silently.
 */
interface PseudoOverpassWay {
  type: 'way'
  id: string
  tags: Record<string, string>
  geometry: Array<{ lat: number; lon: number }>
}

/**
 * Fetch JSON with a budget of its own, or give up quietly.
 *
 * Returns null for every failure — offline, 404, malformed, too slow — because
 * every one of them means the same thing to the caller: draw the city OSM knows
 * about. A viewer that refused to render a neighbourhood because a
 * supplementary file was slow would be worse than one that never had it.
 */
async function fetchJsonWithin<T>(url: string, timeoutMs: number): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return null
    return await res.json() as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Overture footprints for this site, as pseudo-Overpass ways.
 *
 * Two small same-origin fetches: an index to ask whether any district covers
 * this point, then the district itself. Absent, stale or malformed files are
 * NOT an error — the extract is an enrichment, and a viewer that refuses to
 * draw a city because a supplementary file 404'd would be worse than one that
 * draws the city OSM knows about.
 *
 * The geometric de-duplication runs here rather than in the build step because
 * it must be measured against the OSM data we just fetched: 15% of the
 * ML-sourced rows land on an OSM building anyway, and which ones changes every
 * time somebody maps another block.
 */
async function overtureExtras(
  site: { south: number; west: number; north: number; east: number },
  elements: readonly unknown[] | undefined,
  modelPlan: readonly PlanPolygon[],
): Promise<{ ways: PseudoOverpassWay[]; release?: string }> {
  try {
    const idx = await fetchJsonWithin<OvertureIndex>(OVERTURE_INDEX, OVERTURE_TIMEOUT_MS)
    if (!idx) return { ways: [] }
    // EVERY district the site's box reaches, not just the one under the model:
    // from Lujiazui the Bund across the river is in view, and with one
    // district it stood there as the gaps OSM leaves.
    const districts = districtsTouching(idx.districts ?? [], site)
    if (districts.length === 0) return { ways: [] }

    const parts = await Promise.all(districts.map((d) => fetchJsonWithin<OvertureExtract>(
      `/geo/overture/${encodeURIComponent(d.slug!)}.json`, OVERTURE_TIMEOUT_MS,
    )))
    const data = mergeExtracts(parts)
    if (!data) return { ways: [] }

    // FUSION, field by field, by OSM id. Overture records which OSM element a
    // building's geometry came from, so its enrichment lands on that exact
    // element — no geometric matching — and only where OSM said nothing.
    if (data.osm) {
      for (const raw of elements ?? []) {
        const el = raw as { type?: string; id?: number; tags?: Record<string, string> }
        if (!el?.tags || el.id === undefined) continue
        if (!('building' in el.tags) && !('building:part' in el.tags)) continue
        const key = `${el.type === 'relation' ? 'r' : 'w'}${el.id}`
        const enrichment = data.osm[key]
        if (enrichment) fuseOvertureAttributes(el.tags, enrichment, data.release)
      }
    }
    if (data.footprints.length === 0) return { ways: [], release: data.release }

    // Compare against what OSM already gave us for this same bbox.
    const osmRings: Array<{ ring: Array<{ lat: number; lon: number }> }> = []
    for (const raw of elements ?? []) {
      const el = raw as OverpassBuildingLike
      if (!el?.tags || !el.geometry) continue
      if (!('building' in el.tags) && !('building:part' in el.tags)) continue
      const ring = el.geometry.filter(
        (p): p is { lat: number; lon: number } =>
          !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon),
      )
      if (ring.length >= 3) osmRings.push({ ring })
    }

    // A SECOND, STRICTER REFUSAL, and only for these footprints.
    //
    // `createSuppressor` removes context the model replaces, and it asks that a
    // clear majority of a ring's vertices fall inside the model's plan — right
    // for a hand-drawn OSM outline, which roughly coincides with the surveyed
    // building. It is wrong for these: the ML detections over a landmark are
    // small quads that straddle its edge, so two of four vertices land inside,
    // coverage comes out at 0.5 against a 0.6 threshold, and a tower gets a
    // second tower wedged into it. Measured on the SWFC: footprints 20 m and
    // 25 m from the tower's centre, four vertices each, drawn straight through
    // the model the user came to look at.
    //
    // So ANY overlap disqualifies an Overture footprint. The asymmetry is the
    // point: an OSM outline clipping the model may be a real neighbour worth
    // keeping, while an ML quad on a modelled landmark is a duplicate by
    // definition — we already have that building, surveyed.
    //
    // A LIMIT WORTH STATING. This runs at fetch time, and the caller caches the
    // fetch per site — so a model dragged to a new placement keeps the footprints
    // filtered for its old one until the neighbourhood is re-fetched. OSM
    // context does not have this problem because `createSuppressor` re-runs on
    // every rebuild. Closing it properly means carrying the source on the
    // feature so the same rebuild can re-filter, which is a wider change than
    // the regression in front of me warrants.
    const ways = newFootprints(data.footprints, osmRings)
      .filter((f) => clearsModelPlan(f, modelPlan, toPlanar))
      .map((f: OvertureFootprint): PseudoOverpassWay => ({
      type: 'way',
      // Namespaced so nothing can collide with an OSM way id, and so a picked
      // feature says plainly where it came from.
      id: `ovt-${f.id}`,
      // What Overture holds from a non-OSM source, as OSM tags, flagged as
      // Overture's — see overtureFootprintTags.
      tags: { ...overtureFootprintTags(f, data.release), [DATA_SOURCE_TAG]: 'overture' },
      geometry: f.ring,
    }))
    return { ways, release: data.release }
  } catch {
    return { ways: [] }
  }
}

function toPlanar(p: { lat: number; lon: number }): { x: number; y: number } {
  const n = latLonToNormalized(p.lat, p.lon)
  return { x: n.nx, y: n.ny }
}

/** `p`'s value if it settles within `ms`, else null (p keeps running). */
function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }, () => { clearTimeout(t); resolve(null) })
  })
}

function post(msg: BuildingsWorkerMessage): void {
  // The piste field is tens of megabytes: handed over, not copied.
  const field = msg.type === 'done' ? msg.ski?.laid?.field : undefined
  self.postMessage(msg, { transfer: field ? [field.dist.buffer, field.cls.buffer] : [] })
}
