// ─── picker ───────────────────────────────────────────────────────────────────
// "What is under the cursor, and what should it lock onto?" — for every tool
// that places points on the model: measurements and face-aligned sections.
//
// TWO THINGS THE OLD TOOLS GOT WRONG, and the reason this is its own module:
//
//   1. THEY PICKED THROUGH SECTIONS. The GPU picker behind @thatopen's
//      measurement tools ignores clipping planes (its override materials never
//      set `clipping`), and fragments' own raycast only honours planes it is
//      handed — which nothing handed it. So with a cut in place, a click on the
//      exposed interior measured the wall that had been cut away in front of it.
//      Here every hit is tested against the renderer's planes, and when planes
//      are active the ray keeps going until it reaches geometry you can see.
//
//   2. THEY SNAPPED IN WORLD UNITS. @thatopen's resolver accepts a vertex within
//      one METRE of the cursor. Zoomed in on a door frame that is the whole
//      frame, so you could not place a point anywhere but a corner; zoomed out
//      on a campus it is less than a pixel, so it never snapped at all. Snapping
//      is a screen gesture — "near my cursor" means pixels — so the resolver's
//      radius is set from the pixel size at the hit, every pick, and every
//      candidate is checked on screen before it wins.
//
// Priority is the conventional CAD one: vertex, then edge midpoint, then edge,
// then the face itself. Each tier has its own pixel radius, largest first, so a
// corner is easy to hit without making edges sticky.

import * as THREE from 'three'
import type * as FRAGS from '@thatopen/fragments'
import * as OBC from '@thatopen/components'
import type { MapRef, SnapKind, SnapSettings } from './measure-types'
import { withTimeout } from './async'
import { edgesNear, hitMatrix } from './mesh-snap'

/** Pixel radii for each snap tier. */
export const SNAP_PX = { vertex: 14, midpoint: 12, edge: 9 } as const

export interface PickResult {
  /** Where the point goes: the snapped position. */
  point: THREE.Vector3
  /** Where the ray actually met the surface. */
  surfacePoint: THREE.Vector3
  /** World-space surface normal, turned to face the camera. */
  normal: THREE.Vector3 | null
  kind: SnapKind
  /** The edge snapped to (for highlighting), when kind is edge/midpoint. */
  edge: [THREE.Vector3, THREE.Vector3] | null
  /** The planar face under the cursor as a world-space outline, when known. */
  face: THREE.Vector3[] | null
  /** App model id of the IFC model hit, when it was one. */
  modelId: string | null
  localId: number | null
  /** Distance from the camera. */
  depth: number
  /** On the map: which OSM building, or the relief. Null on models, meshes and clouds. */
  map: MapRef | null
}

export interface PickOptions {
  /** Which snap tiers to try. null = surface only (faces, clouds, meshes). */
  snaps: SnapSettings | null
  /** Resolve the outline of the face under the cursor (face area, face section). */
  wantFace?: boolean
}

export interface ScenePickerDeps {
  canvas: HTMLCanvasElement
  getCamera(): THREE.Camera
  /** Loaded, VISIBLE IFC models, keyed by app model id. */
  getModels(): Iterable<[string, FRAGS.FragmentsModel]>
  /** Other raycast targets — imported meshes and point cloud roots. */
  getExtraTargets(): THREE.Object3D[]
  /** Planes currently clipping the scene (kept side = positive distance). */
  getClippingPlanes(): readonly THREE.Plane[]
  /** @thatopen's snap resolver, or null when unavailable. */
  getSnapResolver(): OBC.SnapResolver | null
  /** What a hit on an extra target is when it belongs to the map (geo-system.describeMapHit). */
  describeMapHit?(object: THREE.Object3D, faceIndex: number | null | undefined): MapRef | null
  /** One OSM building's triangles in world space. */
  mapFeatureTriangles?(id: string): Float32Array | null
  /** The map's ground under the cursor when nothing else is (flat map). */
  mapGroundAt?(clientX: number, clientY: number): THREE.Vector3 | null
  /** Corners, middles and lines of the map near a point of it: a kerb or the axis of a street, which no mesh edge says. */
  mapSnapsNear?(point: THREE.Vector3, reachM: number): Array<{ point: THREE.Vector3; kind: 'vertex' | 'midpoint' | 'edge'; edge: [THREE.Vector3, THREE.Vector3] | null }>
}

export interface ScenePicker {
  pick(clientX: number, clientY: number, options: PickOptions): Promise<PickResult | null>
  /** World size of one screen pixel at `point`. */
  worldPerPixel(point: THREE.Vector3): number
  /** Client (viewport) pixels of a world point; null when behind the camera. */
  project(point: THREE.Vector3): { x: number; y: number } | null
  /**
   * First visible surface along a world ray (models, meshes, clouds), at least
   * `minDistance` from the origin so the surface the ray starts on is skipped.
   * Used for clear heights: a vertical ray from a floor point to the ceiling.
   */
  castRay(origin: THREE.Vector3, direction: THREE.Vector3, minDistance?: number): Promise<{ point: THREE.Vector3; modelId: string | null; localId: number | null; map: MapRef | null } | null>
  /** The element's triangles in world space (flat xyz, 9 per triangle), or null. */
  elementTriangles(modelId: string, localId: number): Promise<Float32Array | null>
  /** An OSM building's triangles in world space, or null. */
  mapTriangles(featureId: string): Float32Array | null
  /** Several elements of one model in one read: one soup per id (null when it has none). */
  elementsTriangles(modelId: string, localIds: number[]): Promise<Array<Float32Array | null>>
}

interface RawHit {
  point: THREE.Vector3
  normal: THREE.Vector3 | null
  depth: number
  modelId: string | null
  fragModel: FRAGS.FragmentsModel | null
  localId: number | null
  itemId: number | null
  intersection: THREE.Intersection | null
}

const CLIP_EPS = 1e-4

// A pick that has not answered in time is a miss (see async.ts).
export const PICK_TIMEOUT_MS = 1500
export const SNAP_TIMEOUT_MS = 800
export const CAST_TIMEOUT_MS = 3000

export function createScenePicker(deps: ScenePickerDeps): ScenePicker {
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  function rect(): DOMRect { return deps.canvas.getBoundingClientRect() }

  function isVisibleToCut(point: THREE.Vector3, planes: readonly THREE.Plane[]): boolean {
    for (const plane of planes) if (plane.distanceToPoint(point) < -CLIP_EPS) return false
    return true
  }

  function worldPerPixel(point: THREE.Vector3): number {
    const camera = deps.getCamera()
    const h = Math.max(1, rect().height)
    const persp = camera as THREE.PerspectiveCamera
    if (persp.isPerspectiveCamera) {
      const d = camera.position.distanceTo(point)
      return (2 * d * Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2)) / h
    }
    const ortho = camera as THREE.OrthographicCamera
    return (ortho.top - ortho.bottom) / (ortho.zoom || 1) / h
  }

  const projected = new THREE.Vector3()
  function project(point: THREE.Vector3): { x: number; y: number } | null {
    const camera = deps.getCamera()
    projected.copy(point).project(camera)
    if (!Number.isFinite(projected.x) || projected.z > 1 || projected.z < -1) return null
    const r = rect()
    return {
      x: r.left + ((projected.x + 1) / 2) * r.width,
      y: r.top + ((1 - projected.y) / 2) * r.height,
    }
  }

  function screenDistance(point: THREE.Vector3, clientX: number, clientY: number): number {
    const p = project(point)
    return p ? Math.hypot(p.x - clientX, p.y - clientY) : Infinity
  }

  function faceCamera(normal: THREE.Vector3 | null, point: THREE.Vector3): THREE.Vector3 | null {
    if (!normal || normal.lengthSq() < 1e-12) return null
    const n = normal.clone().normalize()
    const camera = deps.getCamera()
    const toCamera = (camera as THREE.OrthographicCamera).isOrthographicCamera
      ? camera.getWorldDirection(new THREE.Vector3()).negate()
      : camera.position.clone().sub(point)
    if (n.dot(toCamera) < 0) n.negate()
    return n
  }

  /** Nearest visible hit on the IFC models. */
  async function hitModels(clientX: number, clientY: number, planes: readonly THREE.Plane[]): Promise<RawHit | null> {
    const camera = deps.getCamera() as THREE.PerspectiveCamera | THREE.OrthographicCamera
    const mouse = new THREE.Vector2(clientX, clientY)
    const models = [...deps.getModels()]
    const hits = await Promise.all(models.map(async ([modelId, model]) => {
      try {
        const data = { camera, mouse, dom: deps.canvas }
        // With a cut in place the FIRST hit may be geometry the cut removed, so
        // ask for all of them and keep the nearest one that is still drawn.
        const list = planes.length > 0
          ? await withTimeout(model.raycastAll(data), PICK_TIMEOUT_MS, null)
          : [await withTimeout(model.raycast(data), PICK_TIMEOUT_MS, null)]
        let best: RawHit | null = null
        for (const r of list ?? []) {
          if (!r?.point) continue
          if (!isVisibleToCut(r.point, planes)) continue
          const depth = camera.position.distanceTo(r.point)
          if (!best || depth < best.depth) {
            best = {
              point: r.point.clone(),
              normal: r.normal ? r.normal.clone() : null,
              depth, modelId, fragModel: model,
              localId: r.localId ?? null,
              itemId: r.itemId ?? null,
              intersection: null,
            }
          }
        }
        return best
      } catch {
        return null // a model that cannot be picked simply does not win
      }
    }))
    let best: RawHit | null = null
    for (const h of hits) if (h && (!best || h.depth < best.depth)) best = h
    return best
  }

  function isShown(object: THREE.Object3D): boolean {
    for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false
    return true
  }

  /** Nearest visible hit on imported meshes and point clouds. */
  function hitExtras(clientX: number, clientY: number, planes: readonly THREE.Plane[]): RawHit | null {
    const targets = deps.getExtraTargets()
    if (targets.length === 0) return null
    const r = rect()
    if (r.width === 0 || r.height === 0) return null
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    const camera = deps.getCamera()
    raycaster.setFromCamera(ndc, camera)
    let hits: THREE.Intersection[] = []
    try { hits = raycaster.intersectObjects(targets, true) } catch { return null }
    for (const hit of hits) {
      if (!isShown(hit.object) || !isVisibleToCut(hit.point, planes)) continue
      let normal: THREE.Vector3 | null = null
      if (hit.face) normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
      return {
        point: hit.point.clone(), normal,
        depth: camera.position.distanceTo(hit.point),
        modelId: null, fragModel: null, localId: null, itemId: null,
        intersection: hit,
      }
    }
    return null
  }

  /** Vertex snap on an imported mesh: the corners of the triangle hit. */
  function snapMeshVertex(hit: RawHit, clientX: number, clientY: number): THREE.Vector3 | null {
    const i = hit.intersection
    const mesh = i?.object as THREE.Mesh | undefined
    const pos = mesh?.geometry?.getAttribute?.('position') as THREE.BufferAttribute | undefined
    if (!i?.face || !mesh || !pos) return null
    const m = hitMatrix(i)
    let best: THREE.Vector3 | null = null
    let bestPx: number = SNAP_PX.vertex
    for (const idx of [i.face.a, i.face.b, i.face.c]) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, idx).applyMatrix4(m)
      const px = screenDistance(v, clientX, clientY)
      if (px <= bestPx) { bestPx = px; best = v }
    }
    return best
  }

  /**
   * Midpoint / edge snap on an imported mesh, against its FEATURE edges only
   * (mesh-snap): the fold of a wall, never the diagonal splitting its quad.
   */
  function snapMeshEdge(hit: RawHit, clientX: number, clientY: number, snaps: SnapSettings):
    { point: THREE.Vector3; kind: 'midpoint' | 'edge'; edge: [THREE.Vector3, THREE.Vector3] } | null {
    const i = hit.intersection
    const mesh = i?.object as THREE.Mesh | undefined
    if (!i?.face || !mesh?.geometry) return null
    const wpp = worldPerPixel(hit.point)
    const near = edgesNear(mesh.geometry, hitMatrix(i), hit.point, wpp * SNAP_PX.midpoint * 3)
    for (const e of near) {
      const mid = e.a.clone().add(e.b).multiplyScalar(0.5)
      if (snaps.midpoint && screenDistance(mid, clientX, clientY) <= SNAP_PX.midpoint) {
        return { point: mid, kind: 'midpoint', edge: [e.a, e.b] }
      }
    }
    for (const e of near) {
      if (snaps.edge && screenDistance(e.nearest, clientX, clientY) <= SNAP_PX.edge) {
        return { point: e.nearest, kind: 'edge', edge: [e.a, e.b] }
      }
    }
    return null
  }

  function ofTheMap(o: THREE.Object3D | null): boolean {
    for (; o; o = o.parent) if (o.name === 'geo-root') return true
    return false
  }

  /** The best of the map's own corners and lines around a hit on it, by what the cursor is near on screen. */
  function snapMap(at: THREE.Vector3, clientX: number, clientY: number, snaps: SnapSettings): Pick<PickResult, 'point' | 'kind' | 'edge'> | null {
    const found = deps.mapSnapsNear?.(at, worldPerPixel(at) * SNAP_PX.vertex * 2) ?? []
    for (const kind of ['vertex', 'midpoint', 'edge'] as const) {
      if (!snaps[kind]) continue
      let best: (typeof found)[number] | null = null, px: number = SNAP_PX[kind]
      for (const c of found) {
        if (c.kind !== kind) continue
        const d = screenDistance(c.point, clientX, clientY)
        if (d <= px) { px = d; best = c }
      }
      if (best) return { point: best.point, kind, edge: best.edge }
    }
    return null
  }

  /**
   * A point feature of a data layer (GeoJSON marker, a dot): its own position,
   * not where the ray grazed the marker's sphere.
   */
  function snapLayerPoint(hit: RawHit): THREE.Vector3 | null {
    const i = hit.intersection
    if (!i) return null
    const inst = i.object as THREE.InstancedMesh
    if (inst.isInstancedMesh && i.instanceId !== undefined && inst.userData?.instanceFeature) {
      return new THREE.Vector3().setFromMatrixPosition(hitMatrix(i))
    }
    const pts = i.object as THREE.Points
    if (pts.isPoints && i.index !== undefined) {
      const pos = pts.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
      if (pos) return new THREE.Vector3().fromBufferAttribute(pos, i.index).applyMatrix4(pts.matrixWorld)
    }
    return null
  }

  async function pick(clientX: number, clientY: number, options: PickOptions): Promise<PickResult | null> {
    const camera = deps.getCamera()
    camera.updateMatrixWorld()
    const planes = deps.getClippingPlanes()

    const [modelHit, extraHit] = await Promise.all([
      hitModels(clientX, clientY, planes),
      Promise.resolve(hitExtras(clientX, clientY, planes)),
    ])
    const hit = modelHit && extraHit
      ? (modelHit.depth <= extraHit.depth ? modelHit : extraHit)
      : (modelHit ?? extraHit)
    if (!hit) {
      // The flat map's ground: nothing drawn to hit, but the street is there.
      const g = deps.mapGroundAt?.(clientX, clientY) ?? null
      if (!g || !isVisibleToCut(g, planes)) return null
      return {
        point: g.clone(), surfacePoint: g.clone(), normal: new THREE.Vector3(0, 1, 0),
        kind: 'surface', edge: null, face: null, modelId: null, localId: null,
        depth: camera.position.distanceTo(g), map: { kind: 'terrain' },
        ...(options.snaps ? snapMap(g, clientX, clientY, options.snaps) : null),
      }
    }

    const result: PickResult = {
      point: hit.point.clone(),
      surfacePoint: hit.point.clone(),
      normal: hit.normal,
      kind: hit.fragModel ? 'face' : (hit.intersection?.face ? 'surface' : 'cloud'),
      edge: null,
      face: null,
      modelId: hit.modelId,
      localId: hit.localId,
      depth: hit.depth,
      map: hit.intersection && deps.describeMapHit
        ? deps.describeMapHit(hit.intersection.object, hit.intersection.faceIndex) : null,
    }

    // ── Imported mesh / point cloud ───────────────────────────────────────────
    if (!hit.fragModel) {
      const marker = snapLayerPoint(hit)
      if (marker && options.snaps?.vertex && screenDistance(marker, clientX, clientY) <= SNAP_PX.vertex * 1.5) {
        result.point = marker
        result.kind = 'vertex'
      } else if (options.snaps && result.kind === 'surface') {
        const v = options.snaps.vertex ? snapMeshVertex(hit, clientX, clientY) : null
        if (v) { result.point = v; result.kind = 'vertex' }
        else {
          const e = snapMeshEdge(hit, clientX, clientY, options.snaps)
          if (e) { result.point = e.point; result.kind = e.kind; result.edge = e.edge }
        }
      }
      // A street is one surface with its neighbours: its kerb and its axis come from the map, not from the mesh.
      // They win over the mesh's own corners, which on the ground are where it was cut into triangles.
      if (options.snaps && result.map?.kind !== 'building' && hit.intersection && ofTheMap(hit.intersection.object)) {
        const m = snapMap(hit.point, clientX, clientY, options.snaps)
        if (m) Object.assign(result, m)
      }
      result.normal = faceCamera(result.normal, result.surfacePoint)
      return result
    }

    // ── IFC model: resolve against the item's exact (non-tessellated) shell ──
    const resolver = deps.getSnapResolver()
    const itemId = hit.itemId
    if (resolver && itemId !== null) {
      const wpp = worldPerPixel(hit.point)
      const fragId = hit.fragModel.modelId
      let faceData: { points: Float32Array; normal: THREE.Vector3 | null } | null = null
      const noteFace = (r: { facePoints?: Float32Array; normal?: THREE.Vector3 } | null): void => {
        if (!faceData && r?.facePoints && r.facePoints.length >= 9) {
          faceData = { points: r.facePoints, normal: r.normal ?? null }
        }
      }
      try {
        const snaps = options.snaps
        if (snaps?.vertex) {
          // The resolver measures in world units; a sphere a little larger than
          // the pixel radius catches every candidate, and the screen test
          // below decides.
          resolver.maxDistance = wpp * SNAP_PX.vertex * 1.5
          const r = await withTimeout(resolver.resolve(hit.point, fragId, itemId, [OBC.SnapClass.POINT]), SNAP_TIMEOUT_MS, null)
          noteFace(r)
          if (r && r.snappingClass === OBC.SnapClass.POINT
            && screenDistance(r.point, clientX, clientY) <= SNAP_PX.vertex) {
            result.point = r.point.clone()
            result.kind = 'vertex'
          }
        }
        if (result.kind === 'face' && (snaps?.edge || snaps?.midpoint)) {
          resolver.maxDistance = wpp * SNAP_PX.midpoint * 1.5
          const r = await withTimeout(resolver.resolve(hit.point, fragId, itemId, [OBC.SnapClass.LINE]), SNAP_TIMEOUT_MS, null)
          noteFace(r)
          if (r && r.snappingClass === OBC.SnapClass.LINE && r.snappedEdgeP1 && r.snappedEdgeP2) {
            const a = r.snappedEdgeP1.clone()
            const b = r.snappedEdgeP2.clone()
            const mid = a.clone().add(b).multiplyScalar(0.5)
            if (snaps.midpoint && screenDistance(mid, clientX, clientY) <= SNAP_PX.midpoint) {
              result.point = mid
              result.kind = 'midpoint'
              result.edge = [a, b]
            } else if (snaps.edge && screenDistance(r.point, clientX, clientY) <= SNAP_PX.edge) {
              result.point = r.point.clone()
              result.kind = 'edge'
              result.edge = [a, b]
            }
          }
        }
        if (!faceData && (options.wantFace || result.kind === 'face')) {
          resolver.maxDistance = Math.max(wpp * 4, 1e-3)
          const r = await withTimeout(resolver.resolve(hit.point, fragId, itemId, [OBC.SnapClass.FACE]), SNAP_TIMEOUT_MS, null)
          noteFace(r)
          // The face plane is exact where the pick depth is not: put a face
          // point ON the face, so a slab thickness measured face to face is the
          // slab, not the slab plus depth-buffer noise.
          if (r && r.snappingClass === OBC.SnapClass.FACE && result.kind === 'face') {
            if (r.point.distanceTo(hit.point) <= wpp * 4) result.point = r.point.clone()
          }
        }
      } catch {
        // No snap data (non-shell geometry, disposed model): the surface point
        // is still a correct pick, just not a locked one.
      }
      const face = faceData as { points: Float32Array; normal: THREE.Vector3 | null } | null
      if (face) {
        const outline: THREE.Vector3[] = []
        for (let i = 0; i + 2 < face.points.length; i += 3) {
          outline.push(new THREE.Vector3(face.points[i], face.points[i + 1], face.points[i + 2]))
        }
        result.face = outline
        if (face.normal) result.normal = face.normal.clone()
      }
    }
    result.normal = faceCamera(result.normal, result.surfacePoint)
    return result
  }

  async function castRay(origin: THREE.Vector3, direction: THREE.Vector3, minDistance = 0.01) {
    const dir = direction.clone().normalize()
    const planes = deps.getClippingPlanes()
    // Fragments only raycast from a camera and a pixel. A throwaway camera at
    // the origin looking along the ray, picked at the canvas centre, IS that ray.
    const r = rect()
    const cam = new THREE.PerspectiveCamera(10, Math.max(1e-3, r.width / Math.max(1, r.height)), 1e-3, 1e5)
    cam.position.copy(origin)
    const up = Math.abs(dir.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
    cam.up.copy(up)
    cam.lookAt(origin.clone().add(dir))
    cam.updateMatrixWorld(true)
    cam.updateProjectionMatrix()
    const mouse = new THREE.Vector2(r.left + r.width / 2, r.top + r.height / 2)
    let best: { point: THREE.Vector3; modelId: string | null; localId: number | null; map: MapRef | null; d: number } | null = null
    const consider = (point: THREE.Vector3, modelId: string | null, localId: number | null, map: MapRef | null = null) => {
      const d = point.clone().sub(origin).dot(dir)
      if (d < minDistance || !isVisibleToCut(point, planes)) return
      if (!best || d < best.d) best = { point: point.clone(), modelId, localId, map, d }
    }
    await Promise.all([...deps.getModels()].map(async ([modelId, model]) => {
      try {
        // One deliberate click, not a hover: worth waiting for a model whose ray data is still warming up.
        const list = await withTimeout(model.raycastAll({ camera: cam, mouse, dom: deps.canvas }), CAST_TIMEOUT_MS, null)
        for (const hit of list ?? []) if (hit?.point) consider(hit.point, modelId, hit.localId ?? null)
      } catch { /* a model that cannot be cast against simply has no hit */ }
    }))
    const targets = deps.getExtraTargets()
    if (targets.length) {
      raycaster.set(origin, dir)
      try {
        for (const hit of raycaster.intersectObjects(targets, true)) if (isShown(hit.object)) consider(hit.point, null, null, deps.describeMapHit?.(hit.object, hit.faceIndex) ?? null)
      } catch { /* ignore */ }
    }
    const b = best as { point: THREE.Vector3; modelId: string | null; localId: number | null; map: MapRef | null } | null
    return b ? { point: b.point, modelId: b.modelId, localId: b.localId, map: b.map } : null
  }

  async function elementsTriangles(modelId: string, localIds: number[]): Promise<Array<Float32Array | null>> {
    const model = [...deps.getModels()].find(([id]) => id === modelId)?.[1]
    if (!model || localIds.length === 0) return localIds.map(() => null)
    let meshes: FRAGS.MeshData[][] = []
    try { meshes = await withTimeout(model.getItemsGeometry(localIds), 20_000, []) ?? [] } catch { return localIds.map(() => null) }
    const world = (model as unknown as { object: THREE.Object3D }).object.matrixWorld
    const m = new THREE.Matrix4()
    const v = new THREE.Vector3()
    return localIds.map((_, k) => {
      const out: number[] = []
      for (const mesh of meshes[k] ?? []) {
        const pos = mesh.positions
        if (!pos) continue
        m.multiplyMatrices(world, mesh.transform)
        const idx = mesh.indices
        const count = idx ? idx.length : pos.length / 3
        for (let i = 0; i + 2 < count; i += 3) {
          for (let c = 0; c < 3; c++) {
            const vi = idx ? idx[i + c] : i + c
            v.set(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]).applyMatrix4(m)
            out.push(v.x, v.y, v.z)
          }
        }
      }
      return out.length ? new Float32Array(out) : null
    })
  }

  async function elementTriangles(modelId: string, localId: number): Promise<Float32Array | null> {
    const model = [...deps.getModels()].find(([id]) => id === modelId)?.[1]
    if (!model) return null
    let meshes: FRAGS.MeshData[][] = []
    try { meshes = await withTimeout(model.getItemsGeometry([localId]), PICK_TIMEOUT_MS * 2, []) ?? [] } catch { return null }
    const world = (model as unknown as { object: THREE.Object3D }).object.matrixWorld
    const m = new THREE.Matrix4()
    const v = new THREE.Vector3()
    const out: number[] = []
    for (const mesh of meshes.flat()) {
      const pos = mesh.positions
      if (!pos) continue
      m.multiplyMatrices(world, mesh.transform)
      const idx = mesh.indices
      const count = idx ? idx.length : pos.length / 3
      for (let i = 0; i + 2 < count; i += 3) {
        for (let k = 0; k < 3; k++) {
          const vi = idx ? idx[i + k] : i + k
          v.set(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]).applyMatrix4(m)
          out.push(v.x, v.y, v.z)
        }
      }
    }
    return out.length ? new Float32Array(out) : null
  }

  function mapTriangles(featureId: string): Float32Array | null {
    try { return deps.mapFeatureTriangles?.(featureId) ?? null } catch { return null }
  }

  return { pick, worldPerPixel, project, castRay, elementTriangles, elementsTriangles, mapTriangles }
}
