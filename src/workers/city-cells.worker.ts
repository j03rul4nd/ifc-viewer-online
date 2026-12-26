// ─── city-cells.worker ────────────────────────────────────────────────────────
// Builds one cell of the far city off the main thread (see lib/geo/city-cells):
// reads the z14 vector tile the basemap already has in the browser cache, takes
// the buildings of one z15 quarter of it, and extrudes them with the SAME mesh
// builder the district uses at Simple — so a cell looks like the district, not
// like a second product.
//
// IN  { type:'build-cell', id, template, x, y, tile, lod, anchorLat, anchorLon,
//       contextTone, exclude, streets, owned }
//     { type:'ground', samples } before the first cell that stands on it
// OUT { type:'cell', id, attributes, index, place, triangles, buildings, quarters,
//       streets }
//     | { type:'error', id, message }

import * as THREE from 'three'
import { buildBuildingsGeometry, type BuildingLike, type ContextTone } from '../lib/geo/building-mesh'
import { clipToTile, tilePointToLatLon } from '../lib/geo/omt-fallback'
import {
  CELL_Z, CELL_DATA_Z, cellDataTile, groupRings, simplifyRing, ringArea2,
  FAR_TOLERANCE_M, FAR_MIN_AREA_M2, type CellLod, type Pt,
} from '../lib/geo/city-cells'
import {
  cellLook, tileHeightPrior, seedTrees, LANDMARK_HEIGHT_M, LANDMARK_FULL_RING_M,
} from '../lib/geo/city-cells-look'
import { quantizePositions } from '../lib/geo/city-cells'
import { seatBuilding } from '../lib/geo/city-cells-look'
import { groundSamplesZ, type GroundSamples } from '../lib/geo/ground-samples'
import { HULL, writeHull } from '../lib/geo/building-hulls'
import { decodeStreets, buildStreetMesh, type StreetMeshData } from '../lib/geo/city-streets-mesh'
import { streetFrame, type StreetFrame } from '../lib/geo/city-streets-frame'
import { builtUp, type StreetDetail, type TileStreets, type VTLayer, type WayKind } from '../lib/geo/city-streets'
import { gatedFetch, setNetOffline } from '../lib/geo/net-gate'

export interface CellRequest {
  type: 'build-cell'
  id: number
  /** OpenMapTiles URL template (from the TileJSON). */
  template: string
  /** Address at CELL_Z — or, with `tile`, of the whole z14 data tile. */
  x: number
  y: number
  /** One mesh for all four cells of the data tile (far level only). */
  tile?: boolean
  lod: CellLod
  /** The scene's anchor: sets the metres → scene scale, as for the district. */
  anchorLat: number
  anchorLon: number
  contextTone: ContextTone
  /**
   * The full-detail district's boxes (the anchor's, plus the blocks that
   * follow the camera), centred-normalized mercator. A building whose outline
   * touches one is the district's to draw, never the cell's.
   */
  exclude: ExcludeBox | ExcludeBox[] | null
  /** How much of its streets to draw; absent = none. */
  streets?: StreetDetail
  /** The district's ways that run past its boxes: theirs to draw, and where they stop, the level to meet. */
  owned?: OwnedStreet[] | null
  /** The ground paints this land's woods itself (forest-shader): no canopies on top. */
  noTrees?: boolean
}

/** A district way, for the cells to go round and go on from. */
export interface OwnedStreet {
  kind: WayKind
  /** x, y pairs, centred-normalized mercator. */
  pts: number[]
  halfM: number
  /** Height of its first and last points over the ground, metres. */
  aboveM: [number, number]
}

export interface ExcludeBox { minNx: number; maxNx: number; minNy: number; maxNy: number }

/** The ground the cells asked for from now on stand on; null = the flat map. */
export interface CellGround { type: 'ground'; samples: GroundSamples | null }

export interface CellAttribute { name: string; array: Float32Array | Uint8Array | Int8Array | Uint16Array | Int16Array; itemSize: number; normalized: boolean }

export type CellResponse =
  | {
    type: 'cell'; id: number
    attributes: CellAttribute[]
    index: Uint32Array | Uint16Array | null
    /** Where the mesh goes, everything seated on the ground; null when empty. */
    place: CellPlace | null
    triangles: number
    buildings: number
    /** Its streets, a mesh of their own; null when there are none. */
    streets?: CellStreets | null
    /** With `tile`: triangles of each of its four cells, in tileCells order. */
    quarters: number[] | null
  }
  | { type: 'error'; id: number; message: string }

export interface CellStreets {
  attributes: CellAttribute[]
  index: Uint32Array | Uint16Array
  /** Indices of what lies on the ground; up to `over`, what stands on it; then what covers the district's pavement. */
  flat: number
  over: number
  /** Normalized position and scale, as CellPlace. */
  at: [number, number, number]
  scale: number
  sphere: [number, number, number, number]
  triangles: number
}

export interface CellPlace {
  /** Normalized units: the hulls are local to it. */
  origin: { x: number; y: number }
  /** Mesh position from `origin`, and its scale: positions are packed to 16 bits. */
  centre: [number, number, number]
  scale: number
  /** Bounding sphere in the packed space: x, y, z, radius. */
  sphere: [number, number, number, number]
  /** One hull per building (building-hulls). */
  hulls: Float32Array
}

interface TileBuilding {
  outer: Pt[]
  holes: Pt[][]
  heightM: number
  minHeightM: number
  /** Bounding box, tile units. */
  x0: number; y0: number; x1: number; y1: number
}

interface GreenPoly { outer: Pt[]; holes: Pt[][] }

interface DecodedTile {
  extent: number
  buildings: TileBuilding[]
  /** Parks and woods of the same tile: where the mid level seeds canopies. */
  green: GreenPoly[]
  /** Its streets, decoded when first asked for. */
  streets: () => TileStreets | null
  /** Median measured height of the tile, for its unmeasured buildings. */
  prior: number | null
}

/** `landcover` classes that read as trees from above. */
const TREE_COVER = new Set(['wood', 'forest', 'park', 'grass', 'scrub'])
/** Canopies per mid cell, at most: ~25 mid cells keep the city under 8 000. */
export const TREES_PER_CELL = 300
/** Canopy grid spacing, m. */
const TREE_SPACING_M = 14
const TREE_GREENS = ['#4f6b3a', '#5a7440', '#45603a', '#62783f']

/** Decoded data tiles: four cells share one, and neighbours are asked for next. */
const TILE_CACHE = 6
const tiles = new Map<string, Promise<DecodedTile | null>>()

function dataTile(template: string, z: number, x: number, y: number): Promise<DecodedTile | null> {
  const key = `${template}|${z}/${x}/${y}`
  const hit = tiles.get(key)
  if (hit) { tiles.delete(key); tiles.set(key, hit); return hit }
  const p = (async (): Promise<DecodedTile | null> => {
    const res = await gatedFetch(template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)))
    // No tile is not an error: the sea has none.
    if (res.status === 204 || res.status === 404) return { extent: 4096, buildings: [], green: [], streets: () => null, prior: null }
    if (!res.ok) throw new Error(`data tile HTTP ${res.status}`)
    const buf = await res.arrayBuffer()
    if (buf.byteLength === 0) return { extent: 4096, buildings: [], green: [], streets: () => null, prior: null }
    const [{ VectorTile }, { default: Pbf }] = await Promise.all([import('@mapbox/vector-tile'), import('pbf')])
    const vt = new VectorTile(new Pbf(buf))
    const layer = vt.layers.building
    const green: GreenPoly[] = []
    for (const name of ['park', 'landcover'] as const) {
      const gl = vt.layers[name]
      if (!gl) continue
      for (let i = 0; i < gl.length; i++) {
        const f = gl.feature(i)
        if (f.type !== 3) continue
        if (name === 'landcover' && !TREE_COVER.has(String(f.properties.class))) continue
        for (const poly of groupRings(f.loadGeometry() as unknown as Pt[][])) green.push(poly)
      }
    }
    const buildings: TileBuilding[] = []
    let decoded: TileStreets | null = null
    const streets = (): TileStreets => {
      const roads = vt.layers.transportation as unknown as VTLayer | undefined
      const extent = roads?.extent ?? 4096
      const c = tilePointToLatLon(extent / 2, extent / 2, extent, z, x, y)
      const metres = (40_075_017 * Math.cos((c.lat * Math.PI) / 180)) / 2 ** z / extent
      return decoded ??= decodeStreets(roads, `${x}/${y}`, builtUp(buildings, 25 / metres))
    }
    if (!layer) return { extent: 4096, buildings, green, streets, prior: null }
    const extent = layer.extent
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i)
      if (f.type !== 3) continue
      const h = Number(f.properties.render_height)
      const min = Number(f.properties.render_min_height)
      for (const poly of groupRings(f.loadGeometry() as unknown as Pt[][])) {
        // A tile carries a margin of its neighbours: cut to the tile's own
        // square, so the two halves of a building on the seam abut.
        const outer = clipToTile(poly.outer, extent)
        if (outer.length < 3) continue
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (const p of outer) {
          if (p.x < x0) x0 = p.x
          if (p.x > x1) x1 = p.x
          if (p.y < y0) y0 = p.y
          if (p.y > y1) y1 = p.y
        }
        buildings.push({
          outer,
          holes: poly.holes.map((hole) => clipToTile(hole, extent)).filter((hole) => hole.length >= 3),
          heightM: Number.isFinite(h) && h > 0 ? h : 5,
          minHeightM: Number.isFinite(min) && min > 0 ? min : 0,
          x0, y0, x1, y1,
        })
      }
    }
    return { extent, buildings, green, streets, prior: tileHeightPrior(buildings.map((b) => b.heightM)) }
  })()
  p.catch(() => { tiles.delete(key) })
  tiles.set(key, p)
  while (tiles.size > TILE_CACHE) tiles.delete(tiles.keys().next().value as string)
  return p
}

let ground: GroundSamples | null = null

self.onmessage = (e: MessageEvent<CellRequest | CellGround>): void => {
  if (e.data?.type === 'ground') { ground = e.data.samples; return }
  setNetOffline((e.data as { offline?: boolean } | undefined)?.offline === true)
  if (e.data?.type === 'build-cell') void build(e.data, ground)
}

async function build(req: CellRequest, under: GroundSamples | null): Promise<void> {
  try {
    const t = req.tile ? { z: CELL_DATA_Z, x: req.x, y: req.y } : cellDataTile(req)
    const tile = await dataTile(req.template, t.z, t.x, t.y)
    if (!tile) throw new Error('no data tile')
    const k = 2 ** (CELL_Z - CELL_DATA_Z)
    const E = tile.extent
    // The cell's quarter of the tile (or the whole tile), tile units.
    const qx0 = req.tile ? 0 : ((req.x % k) * E) / k, qx1 = req.tile ? E : qx0 + E / k
    const qy0 = req.tile ? 0 : ((req.y % k) * E) / k, qy1 = req.tile ? E : qy0 + E / k
    const quarterOf = (cx: number, cy: number): number =>
      Math.min(k - 1, Math.floor((cy / E) * k)) * k + Math.min(k - 1, Math.floor((cx / E) * k))
    const n = 2 ** CELL_DATA_Z
    // The district's boxes in THIS tile's units (y down).
    const exs = (req.exclude ? (Array.isArray(req.exclude) ? req.exclude : [req.exclude]) : []).map((x) => ({
      x0: ((x.minNx + 0.5) * n - t.x) * E, x1: ((x.maxNx + 0.5) * n - t.x) * E,
      y0: ((0.5 - x.maxNy) * n - t.y) * E, y1: ((0.5 - x.minNy) * n - t.y) * E,
    }))
    const metresPerUnit = (40_075_016.686 * Math.cos((req.anchorLat * Math.PI) / 180)) / n / E
    const toLatLon = (p: Pt): { lat: number; lon: number } => tilePointToLatLon(p.x, p.y, E, t.z, t.x, t.y)

    const neutral = req.contextTone === 'neutral'
    const footprints: BuildingLike[] = []
    /** Footprint id → the quarter of the tile it is centred in. */
    const quarterById = new Map<string, number>()
    let i = 0
    for (const b of tile.buildings) {
      i++
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2
      // A building belongs to the cell its box is centred in — exactly one.
      if (cx < qx0 || cx >= qx1 || cy < qy0 || cy >= qy1) continue
      if (exs.some((ex) => b.x0 < ex.x1 && b.x1 > ex.x0 && b.y0 < ex.y1 && b.y1 > ex.y0)) continue
      let outer = b.outer
      let holes = b.holes
      // A landmark is what the far city is recognised by: never dropped for
      // its area, and a tower keeps its whole outline (city-cells-look).
      if (req.lod === 'far' && b.heightM < LANDMARK_FULL_RING_M) {
        if (b.heightM < LANDMARK_HEIGHT_M
          && (Math.abs(ringArea2(outer)) / 2) * metresPerUnit * metresPerUnit < FAR_MIN_AREA_M2) continue
        const simple = simplifyRing(outer, FAR_TOLERANCE_M / metresPerUnit)
        if (!simple) continue
        outer = simple
        holes = []
      }
      const id = `omt/${t.x}/${t.y}/${i}`
      if (req.tile) quarterById.set(id, quarterOf(cx, cy))
      const ring = outer.map(toLatLon)
      const c = toLatLon({ x: cx, y: cy })
      const look = cellLook(id, c.lat, c.lon, b.heightM, tile.prior)
      footprints.push({
        id,
        ring,
        holes: holes.length > 0 ? holes.map((h) => h.map(toLatLon)) : undefined,
        height: {
          heightM: Math.max(3, look.heightM), minHeightM: b.minHeightM,
          // At or below 5 m OpenMapTiles is giving its own default, not data.
          estimated: b.heightM <= 5, basis: b.heightM <= 5 ? 'guess' : 'height',
        },
        // A discreet context keeps the masses and drops the colour.
        style: neutral ? undefined : { roofShape: 'flat', roofHeightM: 0, wallColor: look.wallColor, roofColor: look.roofColor },
      })
    }
    // Mid level: canopies in the tile's parks and woods, merged into the same
    // mesh (no draw call of their own). A small raised crown with a pyramid top.
    let trees = 0
    if (req.lod === 'mid' && !neutral && !req.noTrees && tile.green.length > 0) {
      const seeds = seedTrees(tile.green, TREE_SPACING_M / metresPerUnit, { x0: qx0, y0: qy0, x1: qx1, y1: qy1 }, TREES_PER_CELL)
      const r = 3 / metresPerUnit
      for (const [j, p] of seeds.entries()) {
        if (exs.some((box) => p.x > box.x0 - r && p.x < box.x1 + r && p.y > box.y0 - r && p.y < box.y1 + r)) continue
        const ring = Array.from({ length: 6 }, (_, k) => toLatLon({
          x: p.x + r * Math.cos((k * Math.PI) / 3), y: p.y - r * Math.sin((k * Math.PI) / 3),
        }))
        const colour = TREE_GREENS[j % TREE_GREENS.length]
        footprints.push({
          id: `tree/${t.x}/${t.y}/${req.x}/${req.y}/${j}`,
          ring,
          height: { heightM: 10, minHeightM: 3, estimated: true, basis: 'guess' },
          style: {
            roofShape: 'pyramidal', roofHeightM: 4, roofTagged: true, roofHeightTagged: true,
            wallColor: colour, roofColor: colour,
          },
        })
        trees++
      }
    }

    const street = packStreets(req, tile, t, { x0: qx0, y0: qy0, x1: qx1, y1: qy1 }, exs, under)
    const streetBuffers: Transferable[] = street ? [street.index.buffer, ...street.attributes.map((a) => a.array.buffer)] : []

    const built = footprints.length > 0
      ? buildBuildingsGeometry(footprints, {
        anchorLat: req.anchorLat, anchorLon: req.anchorLon,
        detail: 'simple', lit: false, localOrigin: true, contextTone: req.contextTone,
      })
      : null
    if (!built) {
      post({
        type: 'cell', id: req.id, attributes: [], index: null, place: null,
        triangles: street?.triangles ?? 0, buildings: 0, streets: street,
        quarters: req.tile ? new Array<number>(k * k).fill(Math.round((street?.triangles ?? 0) / (k * k))) : null,
      }, streetBuffers)
      return
    }
    const g = built.geometry
    // A canopy is not a wall: point its normals up, so the night pass never
    // lays lit windows on a tree.
    if (trees > 0) {
      const n = g.attributes.normal.array as Float32Array
      for (const r of built.ranges) {
        if (!r.id.startsWith('tree/')) continue
        for (let v = r.start; v < r.end; v++) { n[v * 3] = 0; n[v * 3 + 1] = 0; n[v * 3 + 2] = 1 }
      }
    }
    const origin = { x: built.origin?.x ?? 0, y: built.origin?.y ?? 0 }
    const place = seat(g, built.ranges, origin, under)
    const attributes: CellAttribute[] = []
    const transfer: Transferable[] = [place.hulls.buffer, ...streetBuffers]
    for (const [name, attr] of Object.entries(g.attributes)) {
      const a = attr as THREE.BufferAttribute
      const packed = name === 'position'
        ? { array: a.array as Int16Array, normalized: true }
        : pack(name, a.array as Float32Array)
      attributes.push({ name, array: packed.array, itemSize: a.itemSize, normalized: packed.normalized })
      transfer.push(packed.array.buffer)
    }
    const index = g.index ? (g.index.array as Uint32Array | Uint16Array) : null
    if (index) transfer.push(index.buffer)
    const vertices = g.attributes.position.count
    const own = Math.round((index ? index.length : vertices) / 3)
    const triangles = own + (street?.triangles ?? 0)
    let quarters: number[] | null = null
    if (req.tile) {
      quarters = new Array<number>(k * k).fill(0)
      if (index) quarters.fill(Math.round(own / (k * k)))
      else for (const r of built.ranges) quarters[quarterById.get(r.id) ?? 0] += (r.end - r.start) / 3
      // Streets are not split by quarter: an even share is near enough to plan with.
      for (let q = 0; q < quarters.length; q++) quarters[q] += Math.round((street?.triangles ?? 0) / (k * k))
    }
    post({
      type: 'cell', id: req.id, attributes, index, place, triangles, buildings: built.count - trees, quarters, streets: street,
    }, transfer)
  } catch (err) {
    post({ type: 'error', id: req.id, message: err instanceof Error ? err.message : String(err) }, [])
  }
}

/** The cell's streets, seated on the same ground and packed like its buildings. */
function packStreets(
  req: CellRequest, tile: DecodedTile, t: { z: number; x: number; y: number },
  quarter: { x0: number; y0: number; x1: number; y1: number },
  boxes: Array<{ x0: number; y0: number; x1: number; y1: number }>, under: GroundSamples | null,
): CellStreets | null {
  const detail = req.streets ?? 'none'
  const streets = detail === 'none' ? null : tile.streets()
  if (!streets || (streets.lines.length === 0 && streets.areas.length === 0)) return null
  const f = streetFrame(t, tile.extent, { x: (quarter.x0 + quarter.x1) / 2, y: (quarter.y0 + quarter.y1) / 2 }, req.anchorLat, under)
  const data = buildStreetMesh(streets, f, {
    detail, quarter, far: req.lod === 'far',
    boxes: boxes.map((b) => {
      const a = f.toM({ x: b.x0, y: b.y1 }), c = f.toM({ x: b.x1, y: b.y0 })
      return { x0: a.x, y0: a.y, x1: c.x, y1: c.y }
    }),
    owned: (req.owned ?? []).map((o) => ({
      kind: o.kind, halfM: o.halfM, aboveM: o.aboveM,
      pts: Array.from({ length: o.pts.length / 2 }, (_, i) => ({ x: (o.pts[i * 2] - f.origin.x) / f.mToN, y: (o.pts[i * 2 + 1] - f.origin.y) / f.mToN })),
    })),
  })
  return data && packStreetMesh(data, f)
}

function packStreetMesh(data: StreetMeshData, f: StreetFrame): CellStreets {
  const { array, centre, scale } = quantizePositions(data.position)
  let r2 = 0
  for (let i = 0; i < array.length; i += 3) r2 = Math.max(r2, array[i] ** 2 + array[i + 1] ** 2 + array[i + 2] ** 2)
  const vertices = array.length / 3
  const rough = new Uint8Array(vertices)
  for (let i = 0; i < vertices; i++) rough[i] = Math.round(data.rough[i] * 255)
  return {
    attributes: [
      { name: 'position', array, itemSize: 3, normalized: true },
      { name: 'color', array: pack('color', data.color).array, itemSize: 3, normalized: true },
      { name: 'normal', array: pack('normal', data.normal).array, itemSize: 3, normalized: true },
      { name: 'aRough', array: rough, itemSize: 1, normalized: true },
    ],
    index: vertices < 65_536 ? Uint16Array.from(data.index) : data.index,
    flat: data.flat, over: data.over,
    at: [f.origin.x + centre[0] * f.mToN, f.origin.y + centre[1] * f.mToN, centre[2] * f.mToN],
    scale: scale * f.mToN,
    sphere: [0, 0, 0, Math.sqrt(r2) / 32767],
    triangles: data.triangles,
  }
}

/**
 * Seat each building on the ground under its footprint (body on the highest
 * ground, skirt down to the lowest: city-cells-look seatBuilding), then pack the
 * positions. The page used to do it, up to 300 ms a cell, while the camera that
 * had asked for the cell was moving.
 */
function seat(
  g: THREE.BufferGeometry, ranges: ReadonlyArray<{ start: number; end: number }>,
  origin: { x: number; y: number }, under: GroundSamples | null,
): CellPlace {
  const pos = g.attributes.position.array as Float32Array
  const hulls = new Float32Array(ranges.length * HULL)
  const z = under && ((nx: number, ny: number): number => groundSamplesZ(under, nx, ny))
  ranges.forEach((r, i) => {
    if (z) seatBuilding(pos, r.start, r.end, origin, z)
    writeHull(pos, r.start, r.end, hulls, i * HULL)
  })
  const { array, centre, scale } = quantizePositions(pos)
  g.setAttribute('position', new THREE.BufferAttribute(array, 3, true))
  g.computeBoundingSphere()
  const { center: c, radius } = g.boundingSphere!
  return { origin, centre, scale, sphere: [c.x, c.y, c.z, radius], hulls }
}

/**
 * A whole city of cells is held at once, so every byte per vertex counts —
 * measured: 277 cells were 266 MB as the builder emits them (40 bytes a
 * vertex). Colours and normals do not need 32-bit floats: a byte each is more
 * than a facade seen from a kilometre can show, and a building's top height
 * in whole metres is all the night wash reads. Positions are packed to 16 bits
 * once seated (`seat`). 14 bytes a vertex on the GPU.
 */
function pack(name: string, src: Float32Array): { array: CellAttribute['array']; normalized: boolean } {
  if (name === 'color') {
    const out = new Uint8Array(src.length)
    for (let i = 0; i < src.length; i++) out[i] = Math.round(Math.min(1, Math.max(0, src[i])) * 255)
    return { array: out, normalized: true }
  }
  if (name === 'normal') {
    const out = new Int8Array(src.length)
    for (let i = 0; i < src.length; i++) out[i] = Math.round(Math.min(1, Math.max(-1, src[i])) * 127)
    return { array: out, normalized: true }
  }
  if (name === 'aTopH') {
    const out = new Uint16Array(src.length)
    for (let i = 0; i < src.length; i++) out[i] = Math.round(Math.min(65_535, Math.max(0, src[i])))
    return { array: out, normalized: false }
  }
  return { array: src, normalized: false }
}

function post(msg: CellResponse, transfer: Transferable[]): void {
  ;(self as unknown as Worker).postMessage(msg, transfer)
}
