/**
 * Loaded model objects (fragments meshes, three.js) → FootprintMeshSource →
 * projected plan footprint. MAIN THREAD ONLY (imports three).
 *
 * Two things this module exists for:
 *
 * 1. PRECISION. A georeferenced model can sit at UTM-scale world coordinates
 *    (x ≈ 4.47e6). Float32 keeps ~0.5 m there, which is enough to make a
 *    606 m² slab come out at 610 m². Every vertex is transformed in float64,
 *    re-centred on the model's own origin, and only then written to Float32.
 *    The returned `originX/originZ` must be added back when the footprint is
 *    mapped (geo-system wraps its toNormalized with it).
 *
 * 2. NOT BLOCKING THE MAIN THREAD. Both passes are time-sliced (yield every
 *    `sliceMs`); only in-band triangles are copied, one per 0.5 m occupancy
 *    cell, capped at `maxVertices`. collectFootprintTriangles/projectFootprint
 *    then run on that small copy, so a model of hundreds of MB never stalls a
 *    frame for long nor doubles its geometry memory.
 */
import * as THREE from 'three'
import { collectFootprintTriangles, FOOTPRINT_CLASSES, type FootprintMeshSource } from './collect-vertices'
import { projectFootprint, type Footprint } from './project-footprint'

export interface SceneFootprintOptions {
  /** Height of the ground band above the lowest point, m. Default 1.5; Infinity = the whole height. */
  bandM?: number
  /** Use every mesh, not only the structural classes. */
  allClasses?: boolean
  /** Cap on copied triangle vertices (default 600k ≈ 7 MB of Float32). */
  maxVertices?: number
  /** Work slice before yielding to the event loop, ms. */
  sliceMs?: number
  signal?: AbortSignal
  /** Injected for tests; default a macrotask. */
  yieldFn?: () => Promise<void>
  now?: () => number
  /** Every part as it is read, with its world transform: one read for whoever else needs the geometry. */
  onPart?: (ifcClass: string, positions: ArrayLike<number>, indices: ArrayLike<number> | null | undefined, world: THREE.Matrix4, localId: number) => void
  /** The model was too big to read whole: parts are missing, and nothing can be said of the rest. */
  onCut?: () => void
}

export interface SceneFootprint {
  /** In the re-centred frame: add origin back to get world X/Z. */
  footprint: Footprint | null
  originX: number
  originZ: number
  /** Triangle vertices actually copied (after decimation). */
  vertices: number
  /** Wall time of copy + collect + project, ms. */
  ms: number
}

/** Same band and raster cell as collect-vertices / project-footprint. */
const BAND_M = 1.5
const CELL_M = 0.5

const defaultYield = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

function ifcClassOf(o: THREE.Object3D): string | undefined {
  const u = o.userData as Record<string, unknown> | undefined
  for (const k of ['ifcClass', 'ifcType', 'category', 'type']) {
    const v = u?.[k]
    if (typeof v === 'string' && /^ifc/i.test(v)) return v.toUpperCase()
  }
  return undefined
}

interface MeshRef {
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
  index: THREE.BufferAttribute | null
  matrices: THREE.Matrix4[]
  ifcClass?: string
  tris: number
}

function gatherMeshes(roots: ReadonlyArray<THREE.Object3D>): MeshRef[] {
  const out: MeshRef[] = []
  const inst = new THREE.Matrix4()
  for (const root of roots) {
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || !mesh.geometry) return
      const attr = mesh.geometry.getAttribute('position') as MeshRef['attr'] | undefined
      // Fragments release the CPU copy after upload: count stays, array goes.
      const arr = (attr as { array?: ArrayLike<number> } | undefined)?.array
      if (!attr || attr.count < 3 || !arr || arr.length < attr.count * 3) return
      const ia = mesh.geometry.getIndex()
      if (ia && !(ia.array && ia.array.length >= ia.count)) return
      const index = mesh.geometry.getIndex()
      const tris = index ? Math.floor(index.count / 3) : Math.floor(attr.count / 3)
      if (tris === 0) return
      const im = o as THREE.InstancedMesh
      const matrices: THREE.Matrix4[] = []
      if (im.isInstancedMesh) {
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, inst)
          matrices.push(new THREE.Matrix4().multiplyMatrices(mesh.matrixWorld, inst))
        }
      } else {
        matrices.push(mesh.matrixWorld.clone())
      }
      out.push({ attr, index, matrices, ifcClass: ifcClassOf(o) ?? ifcClassOf(o.parent ?? o), tris })
    })
  }
  return out
}

/**
 * Projected footprint of the given model roots (pivots / fragments objects).
 * Resolves null-footprint when there is no geometry; the caller falls back to
 * the AABB through footprintToMap.
 */
export async function footprintFromObjects(
  roots: ReadonlyArray<THREE.Object3D>,
  options: SceneFootprintOptions = {},
): Promise<SceneFootprint> {
  const now = options.now ?? (() => performance.now())
  const yieldFn = options.yieldFn ?? defaultYield
  const sliceMs = options.sliceMs ?? 8
  const maxVertices = options.maxVertices ?? 600_000
  const t0 = now()

  let meshes: MeshRef[]
  try { meshes = gatherMeshes(roots) } catch { meshes = [] }
  // Origin: centre of the world box from geometry bounding boxes (cheap).
  const box = new THREE.Box3()
  const tmp = new THREE.Box3()
  for (const m of meshes) {
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', m.attr)
    geom.computeBoundingBox()
    for (const mat of m.matrices) box.union(tmp.copy(geom.boundingBox!).applyMatrix4(mat))
  }
  const originX = box.isEmpty() ? 0 : (box.min.x + box.max.x) / 2
  const originZ = box.isEmpty() ? 0 : (box.min.z + box.max.z) / 2

  const structural = new Set(FOOTPRINT_CLASSES)
  const isStructural = (m: MeshRef): boolean => !!m.ifcClass && structural.has(m.ifcClass)
  const anyStructural = !options.allClasses && meshes.some(isStructural)
  const accept = (m: MeshRef): boolean => !anyStructural || isStructural(m)
  let sliceStart = now()
  const tick = async (): Promise<void> => {
    if (now() - sliceStart <= sliceMs) return
    if (options.signal?.aborted) throw new DOMException('aborted', 'AbortError')
    await yieldFn()
    sliceStart = now()
  }

  // Pass A (no copy): lowest structural world Y, float64.
  let minY = Infinity
  for (const m of meshes) {
    if (!accept(m)) continue
    for (const mat of m.matrices) {
      const k = mat.elements
      for (let v = 0; v < m.attr.count; v++) {
        const y = k[1] * m.attr.getX(v) + k[5] * m.attr.getY(v) + k[9] * m.attr.getZ(v) + k[13]
        if (y < minY) minY = y
        if ((v & 4095) === 0) await tick()
      }
    }
  }
  const ceiling = Number.isFinite(minY) ? minY + (options.bandM ?? BAND_M) : Infinity

  // Pass B: copy in-band triangles, re-centred, one per occupancy cell. Many
  // small triangles in one 0.5 m cell add nothing to the raster, and uniform
  // striding would punch holes in it; edge-on faces (walls) only feed the
  // hull, so they are deduped on their own set.
  const cells = new Set<number>()
  const edgeCells = new Set<number>()
  const key = (x: number, z: number): number => Math.floor(x / CELL_M) * 33_554_432 + Math.floor(z / CELL_M)
  const sources: FootprintMeshSource[] = []
  let copied = 0
  let full = false
  const v = new Float64Array(9)
  for (const m of meshes) {
    if (full) break
    if (!accept(m)) continue
    const e = m.attr
    const idx = m.index
    for (const mat of m.matrices) {
      if (full) break
      const k = mat.elements
      let buf = new Float32Array(Math.min(m.tris, 4096) * 9)
      let w = 0
      for (let t = 0; t < m.tris; t++) {
        if ((t & 1023) === 0) await tick()
        let low = Infinity
        for (let c = 0; c < 3; c++) {
          const vi = idx ? idx.getX(t * 3 + c) : t * 3 + c
          const x = e.getX(vi), y = e.getY(vi), z = e.getZ(vi)
          // float64 transform, re-centred BEFORE the Float32 store
          v[c * 3] = k[0] * x + k[4] * y + k[8] * z + k[12] - originX
          v[c * 3 + 1] = k[1] * x + k[5] * y + k[9] * z + k[13]
          v[c * 3 + 2] = k[2] * x + k[6] * y + k[10] * z + k[14] - originZ
          if (v[c * 3 + 1] < low) low = v[c * 3 + 1]
        }
        if (low > ceiling) continue
        const area2 = Math.abs((v[3] - v[0]) * (v[8] - v[2]) - (v[6] - v[0]) * (v[5] - v[2]))
        const minX = Math.min(v[0], v[3], v[6]), maxX = Math.max(v[0], v[3], v[6])
        const minZ = Math.min(v[2], v[5], v[8]), maxZ = Math.max(v[2], v[5], v[8])
        if (maxX - minX < CELL_M && maxZ - minZ < CELL_M) {
          const kk = key((v[0] + v[3] + v[6]) / 3, (v[2] + v[5] + v[8]) / 3)
          const set = area2 < 1e-6 ? edgeCells : cells
          if (set.has(kk)) continue
          set.add(kk)
        }
        if (w + 9 > buf.length) {
          const grown = new Float32Array(buf.length * 2)
          grown.set(buf)
          buf = grown
        }
        for (let q = 0; q < 9; q++) buf[w++] = v[q]
        if (copied + w / 3 >= maxVertices) { full = true; break }
      }
      if (w > 0) {
        sources.push({ ifcClass: m.ifcClass, positions: buf.subarray(0, w) })
        copied += w / 3
      }
    }
  }
  if (options.signal?.aborted) throw new DOMException('aborted', 'AbortError')
  await yieldFn()
  const tris = collectFootprintTriangles(() => sources, { maxVertices, bandM: options.bandM ?? BAND_M, ...(options.allClasses ? { classes: [] } : {}) })
  const footprint = projectFootprint(tris)
  return { footprint, originX, originZ, vertices: copied, ms: now() - t0 }
}

/** Wrap a world→normalized conversion so it accepts re-centred coordinates. */
export function withOrigin<T>(
  toNormalized: (worldX: number, worldZ: number) => T,
  originX: number,
  originZ: number,
): (x: number, z: number) => T {
  return (x, z) => toNormalized(x + originX, z + originZ)
}

// ── Fragments geometry API (what the viewer still holds) ─────────────────────

/** The subset of a ThatOpen FragmentsModel this module reads. */
export interface FragmentsGeometrySource {
  getItemsOfCategories(categories: RegExp[]): Promise<Record<string, number[]>>
  getItemsGeometry(localIds: number[]): Promise<Array<Array<{
    transform?: THREE.Matrix4
    positions?: Float32Array | Float64Array
    indices?: Uint8Array | Uint16Array | Uint32Array
  }>>>
}

const FOOTPRINT_CATEGORY = new RegExp(`^(${FOOTPRINT_CLASSES.join('|')})$`, 'i')

/**
 * Projected footprint read through the fragments geometry API (the GPU
 * meshes no longer keep their vertices). Structural classes first, every
 * class when there are none. Builds throw-away meshes in the model's world
 * frame and runs footprintFromObjects on them. Never throws: no data ⇒
 * `footprint: null` (the caller falls back to the AABB) with a reason.
 */
export async function footprintFromFragments(
  model: FragmentsGeometrySource,
  matrixWorld: THREE.Matrix4 | null,
  options: SceneFootprintOptions = {},
): Promise<SceneFootprint & { reason?: string }> {
  const empty = (reason: string): SceneFootprint & { reason: string } => ({ footprint: null, originX: 0, originZ: 0, vertices: 0, ms: 0, reason })
  const group = new THREE.Group()
  const disposables: THREE.BufferGeometry[] = []
  try {
    let byCat: Record<string, number[]> = {}
    try { byCat = await model.getItemsOfCategories([/.*/]) } catch (e) { return empty(`categories: ${e instanceof Error ? e.message : String(e)}`) }
    const all = Object.entries(byCat).filter(([c]) => !/^IFC(SITE|SPACE|OPENINGELEMENT|ANNOTATION|GRID|BUILDING|BUILDINGSTOREY|PROJECT|VIRTUALELEMENT)$/i.test(c))
    const pick = all
    const cap = options.maxVertices ?? 600_000
    let verts = 0
    const tmp = new THREE.Matrix4()
    for (const [cat, ids] of pick) {
      for (let b = 0; b < ids.length; b += 150) {
        if (verts >= cap * 4) { options.onCut?.(); break }
        if (options.signal?.aborted) throw new DOMException('aborted', 'AbortError')
        let geo: Awaited<ReturnType<FragmentsGeometrySource['getItemsGeometry']>> = []
        try { geo = await model.getItemsGeometry(ids.slice(b, b + 150)) } catch { continue }
        for (const [k, parts] of geo.entries()) for (const p of parts ?? []) {
          if (!p?.positions || p.positions.length < 9) continue
          const g = new THREE.BufferGeometry()
          g.setAttribute('position', new THREE.BufferAttribute(p.positions instanceof Float32Array ? p.positions : Float32Array.from(p.positions), 3))
          if (p.indices?.length) g.setIndex(new THREE.BufferAttribute(p.indices instanceof Uint8Array ? Uint16Array.from(p.indices) : p.indices, 1))
          const mesh = new THREE.Mesh(g)
          mesh.matrixAutoUpdate = false
          tmp.copy(p.transform ?? new THREE.Matrix4())
          if (matrixWorld) tmp.premultiply(matrixWorld)
          mesh.matrix.copy(tmp)
          options.onPart?.(cat, p.positions, p.indices, tmp, ids[b + k])
          mesh.userData.ifcClass = cat.toUpperCase()
          group.add(mesh)
          disposables.push(g)
          verts += p.positions.length / 3
        }
        await (options.yieldFn ?? defaultYield)()
      }
    }
    if (!group.children.length) return empty('no geometry from the fragments API')
    // Ground band on the structural classes (slabs, walls, columns, footings).
    const structural = group.clone(false)
    for (const o of [...group.children]) if (FOOTPRINT_CATEGORY.test(String(o.userData.ifcClass))) structural.add(o.clone(false))
    dropBelowGround(structural)
    const band = structural.children.length ? await footprintFromObjects([structural], options) : null
    // The whole building seen from above. Some models carry their floors as
    // roofs or coverings and only stair landings as slabs: the band then
    // holds a few m², and the plan of everything is the honest footprint.
    const whole = await footprintFromObjects([group], { ...options, bandM: Infinity, allClasses: true })
    const bandArea = band?.footprint?.areaM2 ?? 0
    const wholeArea = whole.footprint?.areaM2 ?? 0
    if (band?.footprint && bandArea >= wholeArea * 0.3) return band
    if (whole.footprint) return { ...whole, reason: bandArea ? `ground band only ${bandArea.toFixed(0)} m² of ${wholeArea.toFixed(0)} m²: plan of the whole model used` : undefined }
    return { ...(band ?? whole), reason: 'projection produced no footprint' }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    return empty(e instanceof Error ? e.message : String(e))
  } finally {
    for (const g of disposables) g.dispose()
  }
}

/**
 * A pit, a lift sump or a sunken step is often the LOWEST slab, and the
 * footprint band (lowest Y + 1.5 m) would then hold only it. The ground level
 * is taken where a real share of the plan starts: parts sorted by their lowest
 * point, the first level at which 15 % of the summed plan area is reached.
 * Parts that start more than 0.5 m below it are left out.
 */
export function dropBelowGround(group: THREE.Group): void {
  group.updateMatrixWorld(true)
  const box = new THREE.Box3()
  const parts = group.children.map((o) => {
    const m = o as THREE.Mesh
    m.geometry.computeBoundingBox()
    box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
    return { o, minY: box.min.y, area: Math.max(0, (box.max.x - box.min.x) * (box.max.z - box.min.z)) }
  }).sort((a, b) => a.minY - b.minY)
  const total = parts.reduce((s, p) => s + p.area, 0)
  if (!total) return
  let acc = 0, base = parts[0].minY
  for (const p of parts) { acc += p.area; if (acc >= total * 0.15) { base = p.minY; break } }
  for (const p of parts) if (p.minY < base - 0.5) group.remove(p.o)
}
