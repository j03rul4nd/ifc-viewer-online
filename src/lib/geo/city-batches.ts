// ─── city-batches ─────────────────────────────────────────────────────────────
// Puts packed cells (geometry-pack) in the place of a layer's big meshes, just
// before the layer goes to the card. The builders stay as they are; whoever looks
// for a layer by its name still finds it, as an object whose children are cells.
//
// Off with `?pack=0`; `?pack=cells` cuts every layer in cells, to compare. Whatever goes wrong with a mesh leaves that mesh as built.

import * as THREE from 'three'
import type { Steps } from './steps'
import { packElsewhere } from './geometry-pack-runner'
import { type PackAttribute, type PackedCell, type PackRange, type PackSource } from './geometry-pack'
import { createLogger } from '../logger'

const log = createLogger('city-batches')

/** Set on a mesh by its builder (or here) when its shader or its owner needs it untouched. */
export const KEEP_AS_BUILT = 'keepAsBuilt'

/**
 * Meshes that may be packed: their shaders read a vertex only through the model
 * matrix, or through attributes of their own. A name is added after reading its
 * shader; anything new stays as its builder made it until then.
 */
const PACKABLE = new Set([
  'osm-buildings', 'building-contact', 'osm-road', 'osm-rail', 'osm-road-below', 'osm-rail-below', 'osm-inlays',
  'osm-road-structures', 'osm-green', 'osm-sand', 'osm-rock', 'osm-water', 'osm-barriers', 'osm-street-access-solid',
  'osm-raised-station', 'osm-raised-station-glass', 'osm-piers', 'osm-bridges',
])
/** Fewer triangles than this are not worth a pass. */
const LEAST_TRIANGLES = 200

export function packingWanted(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('pack') !== '0'
}

/** Whether every layer is to be cut in cells, not only one that does not fit the budget. */
export function cellsWanted(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('pack') === 'cells'
}

function sourceAttribute(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): PackAttribute | null {
  if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
    const i = a as THREE.InterleavedBufferAttribute
    return { array: i.data.array as PackAttribute['array'], itemSize: i.itemSize, stride: i.data.stride, offset: i.offset, normalized: i.normalized }
  }
  const array = (a as THREE.BufferAttribute).array
  if (!array || array instanceof Float64Array || array instanceof Uint32Array || array instanceof Int32Array) return null
  return { array: array as PackAttribute['array'], itemSize: a.itemSize, normalized: a.normalized }
}

function sourceOf(mesh: THREE.Mesh, ranges: ReadonlyArray<PackRange> | undefined): PackSource | null {
  const g = mesh.geometry
  if (Object.keys(g.morphAttributes).length > 0) return null
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return null
  const attributes: Record<string, PackAttribute> = {}
  for (const [name, a] of Object.entries(g.attributes)) {
    const s = sourceAttribute(a as THREE.BufferAttribute)
    if (!s) return null
    attributes[name] = s
  }
  const index = g.index ? (g.index.array as Uint16Array | Uint32Array) : null
  return {
    attributes, index, ranges,
// With one material three.js draws the whole index and does not look at the groups.
    groups: !Array.isArray(mesh.material) ? [] : g.groups.map((x) => ({ start: x.start, count: x.count, materialIndex: x.materialIndex ?? 0 })),
  }
}

/** A cell's buffers as three.js reads them. */
export function cellGeometry(cell: PackedCell): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  const shared = new Map<PackAttribute['array'], THREE.InterleavedBuffer>()
  for (const [name, a] of Object.entries(cell.attributes)) {
    if (a.stride && a.stride !== a.itemSize) {
      let data = shared.get(a.array)
      if (!data) { data = new THREE.InterleavedBuffer(a.array, a.stride); shared.set(a.array, data) }
      g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, a.itemSize, a.offset ?? 0, a.normalized))
    } else g.setAttribute(name, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized))
  }
  g.setIndex(new THREE.BufferAttribute(cell.index, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...cell.sphere.centre), cell.sphere.radius)
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...cell.box.min), new THREE.Vector3(...cell.box.max))
  return g
}

/** Laid in order without depth: see "Two kinds of mesh" in geometry-pack. */
function laidInOrder(m: THREE.Material | undefined): boolean {
  return !!m && (!m.depthWrite || !m.depthTest)
}

/**
 * How long a metre is in an object's own space, inside a layer that is `metre` to
 * the metre. Null when it is stretched: the lattice is one number for the three axes.
 */
export function unitsPerMetre(object: THREE.Object3D, metre: number): number | null {
  let k = metre
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    const s = o.scale, off = 1e-9 * Math.abs(s.x)
    if (Math.abs(s.x - s.y) > off || Math.abs(s.x - s.z) > off || s.x <= 0) return null
    k /= s.x
  }
  return k
}

/** The cells of one mesh, under an object that takes its place, or null to leave it. */
export function* meshCellsSteps(mesh: THREE.Mesh, metre: number, ranges?: ReadonlyArray<PackRange>, inCells = false): Steps<THREE.Object3D | null> {
  const src = sourceOf(mesh, ranges)
  if (!src) return null
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  const unit = unitsPerMetre(mesh, metre)
  if (unit === null) return null
  const cells = yield* packElsewhere(src, unit, materials.map(laidInOrder), inCells)
  if (!cells || cells.length === 0) return null
  const packedFacade = !!cells[0].attributes.aFacA?.stride || cells[0].attributes.aFacA?.array instanceof Int16Array
  for (const m of materials) if (m.userData.facadeUnits) (m.userData.facadeUnits as { value: number }).value = packedFacade ? 1 : 0
  // NOT a THREE.Group: a group's own render order would go before its children's.
  const holder = new THREE.Object3D()
  holder.name = mesh.name
  holder.position.copy(mesh.position)
  holder.quaternion.copy(mesh.quaternion)
  holder.scale.copy(mesh.scale)
  holder.visible = mesh.visible
  holder.userData = { ...mesh.userData, packed: true }
  for (const cell of cells) {
    const used = [...new Set(cell.groups.map((g) => g.materialIndex))]
    const geometry = cellGeometry(cell)
    const single = used.length === 1
    if (!single) for (const g of cell.groups) geometry.addGroup(g.start, g.count, g.materialIndex)
    const part = new THREE.Mesh(geometry, single ? materials[used[0]] : mesh.material)
    part.name = mesh.name
    part.position.set(...cell.centre)
    part.scale.setScalar(cell.scale)
    part.renderOrder = mesh.renderOrder
    part.castShadow = mesh.castShadow
    part.receiveShadow = mesh.receiveShadow
    part.customDepthMaterial = mesh.customDepthMaterial
    part.customDistanceMaterial = mesh.customDistanceMaterial
    if (mesh.raycast !== THREE.Mesh.prototype.raycast) part.raycast = mesh.raycast
    // The layer pass reads these on every mesh: shadow roles, marks of estimates.
    part.userData = { ...mesh.userData, pickRanges: cell.ranges.length > 0 ? cell.ranges : undefined }
    // It never moves inside its holder: three.js need not compose it on every frame.
    part.updateMatrix(); part.matrixAutoUpdate = false
    holder.add(part)
  }
  return holder
}

export interface PackReport { meshes: number; cells: number; before: number; after: number }

/** Pack every mesh of a built layer that may be, in place. `inCells`: so that part of it can be left out. */
export function* packObjectsSteps(
  objects: THREE.Object3D[], metre: number, inCells = false,
): Steps<PackReport> {
  const report: PackReport = { meshes: 0, cells: 0, before: 0, after: 0 }
  const found: THREE.Mesh[] = []
  for (const root of objects) root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || !PACKABLE.has(o.name) || o.userData[KEEP_AS_BUILT]) return
    if (o.children.length > 0 || Object.prototype.hasOwnProperty.call(o, 'onBeforeRender')) return
    const g = mesh.geometry
    if ((g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3 >= LEAST_TRIANGLES) found.push(mesh)
  })
  for (const mesh of found) {
    let holder: THREE.Object3D | null = null
    try {
      holder = yield* meshCellsSteps(mesh, metre, mesh.userData.pickRanges as PackRange[] | undefined, inCells)
    } catch (err) {
      log.warn(`"${mesh.name}" stays as it was built:`, err instanceof Error ? err.message : String(err))
    }
    if (!holder) continue
    const at = objects.indexOf(mesh)
    if (at >= 0) objects[at] = holder
    if (mesh.parent) {
      const siblings = mesh.parent.children
      siblings[siblings.indexOf(mesh)] = holder
      holder.parent = mesh.parent
      mesh.parent = null
    }
    report.meshes++
    report.cells += holder.children.length
    // Never drawn yet, so there is nothing of it on the card: its arrays just go.
  }
  return report
}

/** Bytes of the buffers under an object, each counted once. */
export function bufferBytes(root: THREE.Object3D, seen: Set<ArrayBufferLike> = new Set()): number {
  let n = 0
  const add = (a: { array?: ArrayLike<number>; data?: { array: ArrayLike<number> } } | null | undefined): void => {
    const array = (a?.data?.array ?? a?.array) as Float32Array | undefined
    if (!array?.buffer || seen.has(array.buffer)) return
    seen.add(array.buffer)
    n += array.byteLength
  }
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry
    if (!g) return
    for (const a of Object.values(g.attributes)) add(a as THREE.BufferAttribute)
    add(g.index)
    add((o as THREE.InstancedMesh).instanceMatrix)
    add((o as THREE.InstancedMesh).instanceColor)
  })
  return n
}
