// ─── city-levels ──────────────────────────────────────────────────────────────
// What a district draws of its trees, lamps, benches and signals: only the squares
// in view, and in each square no more shape than its pixels can show.
//
// One InstancedMesh over 1.4 km has one bounding sphere, so every tree of the
// district was drawn whenever one of them was in view, 180 triangles each, and
// again in both shadow maps. Here its copies are shared out in squares (each a
// mesh with its own slice of the matrices), and a square takes a lighter shape
// when the difference is less than a pixel, by projected size and not by metres:
// the same on a phone, on a 4K screen and through a long lens.
//
// Nothing is swapped where it could be told: see ERROR_PX.
//
// Off with `?levels=0`.

import * as THREE from 'three'
import { lightCanopies } from './tree-geometry'
import type { TreeShape } from './feature-variation'
import { unitsPerMetre } from './city-batches'

export function levelsWanted(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('levels') !== '0'
}

/** Copies and triangles a square should hold: less is not worth a draw of its own. */
const PER_SQUARE = 330
const PER_SQUARE_TRIANGLES = 20_000
const MIN_SQUARE_M = 180
/** A lighter shape may be off by this much of a pixel. */
const ERROR_PX = 0.8
/** Something smaller than this on screen is not drawn, pixels. */
const GONE_PX = 1.1
/** Back to the richer shape only past this much more, so a square on the line does not flip. */
const HYSTERESIS = 1.15

/** Meshes that may be shared out: nothing outside them counts on their instance numbers. */
const SHAREABLE = /^(osm-(trees|trunks|furniture|signals|roof)-|tree-contact$|osm-(benches|litter-bins|street-lamps|cars|vans|vehicles|platform-canopies)|osm-(road|rail)-masts$)/

/** One shape of a square, and how far it is from the full one, in metres. */
interface Level { geometry: THREE.BufferGeometry; errorM: number }

interface Square {
  mesh: THREE.InstancedMesh
  levels: Level[]
  /** Size of one copy, metres: under GONE_PX nothing is drawn. */
  sizeM: number
  level: number
}

export interface LevelStats { squares: number; hidden: number; lighter: number }

export interface CityLevels {
  /** Look after what a layer brings. Call once it is in the scene. */
  add(root: THREE.Object3D): void
  /** Before each frame. `heightPx`: of the canvas. True when a square changed. */
  update(camera: THREE.Camera, heightPx: number): boolean
  stats(): LevelStats
  clear(): void
}

const MARK = 'citySquare'

/** The shapes a square may take, richest first: shortening the list caps it (city-lod-budget). */
export function squareShapes(mesh: THREE.Object3D): Level[] | null {
  return (mesh.userData[MARK] as { levels: Level[] } | undefined)?.levels ?? null
}

/**
 * Pixels one metre takes at a distance. An orthographic camera has none: what it
 * shows is its span.
 */
export function pixelsPerMetre(camera: THREE.Camera, heightPx: number): (distance: number) => number {
  const o = camera as THREE.OrthographicCamera
  if (o.isOrthographicCamera) {
    const k = (heightPx * o.zoom) / Math.max(1e-6, o.top - o.bottom)
    return () => k
  }
  // projectionMatrix[5] is 1 / tan(half the field of view), whatever set it.
  const k = (heightPx / 2) * camera.projectionMatrix.elements[5]
  return (d) => k / Math.max(0.1, d)
}

/** The level a square asks for: the lightest whose error does not show, or -1 for nothing. */
export function levelFor(levels: ReadonlyArray<{ errorM: number }>, sizeM: number, pxPerM: number, now: number): number {
  if (sizeM * pxPerM < GONE_PX * (now < 0 ? HYSTERESIS : 1)) return -1
  for (let i = levels.length - 1; i > 0; i--) {
    // What is on screen gets the benefit of the doubt.
    if (levels[i].errorM * pxPerM < ERROR_PX * (now >= i ? HYSTERESIS : 1)) return i
  }
  return 0
}

export function createCityLevels(): CityLevels {
  let squares: Square[] = []
  const eye = new THREE.Vector3(), at = new THREE.Vector3()
  let lastKey = ''

  const attached = (o: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if ((p as THREE.Scene).isScene) return true
    return false
  }

  return {
    add(root) {
      root.traverse((o) => {
        const mark = o.userData[MARK] as Omit<Square, 'mesh' | 'level'> | undefined
        if (!mark) return
        const mesh = o as THREE.InstancedMesh
        // Whatever it was last drawn as: `level` below has to be true of it.
        mesh.geometry = mark.levels[0].geometry
        mesh.visible = true
        squares.push({ mesh, levels: mark.levels, sizeM: mark.sizeM, level: 0 })
      })
      lastKey = ''
    },
    update(camera, heightPx) {
      if (squares.length === 0) return false
      eye.setFromMatrixPosition(camera.matrixWorld)
      const px = pixelsPerMetre(camera, heightPx)
      const key = `${eye.x.toFixed(2)},${eye.y.toFixed(2)},${eye.z.toFixed(2)},${px(1).toFixed(1)}`
      if (key === lastKey) return false
      lastKey = key
      let changed = false, gone = false
      for (const s of squares) {
        if (!attached(s.mesh)) { gone = true; continue }
        const ball = s.mesh.boundingSphere
        if (!ball) continue
        at.copy(ball.center).applyMatrix4(s.mesh.matrixWorld)
        const d = Math.max(0, at.distanceTo(eye) - ball.radius * s.mesh.matrixWorld.getMaxScaleOnAxis())
        const level = levelFor(s.levels, s.sizeM, px(d), s.level)
        if (level === s.level) continue
        s.level = level
        s.mesh.visible = level >= 0
        if (level >= 0) s.mesh.geometry = s.levels[level].geometry
        changed = true
      }
      if (gone) squares = squares.filter((s) => {
        if (attached(s.mesh)) return true
        // Its layer let go of the shape on screen only.
        for (const l of s.levels) l.geometry.dispose()
        return false
      })
      return changed
    },
    stats() {
      let hidden = 0, lighter = 0
      for (const s of squares) if (s.level < 0) hidden++; else if (s.level > 0) lighter++
      return { squares: squares.length, hidden, lighter }
    },
    clear() { squares = []; lastKey = '' },
  }
}

/** The lighter shapes of a crown, shared by every square of its species. */
function levelsOf(mesh: THREE.InstancedMesh): Array<{ geometry: THREE.BufferGeometry; error: number }> {
  const full = { geometry: mesh.geometry, error: 0 }
  const shape = /^osm-trees-(broadleaf|needleleaf|columnar|palm|pine)$/.exec(mesh.name)?.[1] as TreeShape | undefined
  // The unlit crown carries its shade in the vertices: it has one shape.
  if (!shape || mesh.geometry.getAttribute('color')) return [full]
  return [full, ...lightCanopies(shape)]
}

/** Share a mesh's copies out in squares, in its place. Null leaves it as it is. */
export function squaresOf(mesh: THREE.InstancedMesh, metre: number): THREE.Object3D | null {
  const n = mesh.count
  const unit = unitsPerMetre(mesh, metre)
  if (unit === null || n < 2) return null
  const src = mesh.instanceMatrix.array as Float32Array
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < n; i++) {
    const x = src[i * 16 + 12] / unit, y = src[i * 16 + 13] / unit
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
  }
  const across = Math.max(x1 - x0, y1 - y0)
  if (!Number.isFinite(across)) return null
  const triangles = n * (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3
  const squares = Math.min(n / PER_SQUARE, triangles / PER_SQUARE_TRIANGLES)
  const side = squares < 2 ? Infinity : Math.max(MIN_SQUARE_M, across / Math.round(Math.sqrt(squares)))
  const lists = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    const key = side === Infinity ? 0
      : Math.floor((src[i * 16 + 13] / unit - y0) / side) * 4096 + Math.floor((src[i * 16 + 12] / unit - x0) / side)
    const list = lists.get(key)
    if (list) list.push(i); else lists.set(key, [i])
  }
  const g = mesh.geometry
  if (!g.boundingSphere) g.computeBoundingSphere()
  const levels = levelsOf(mesh)
  const perCopy = Object.entries(g.attributes).filter(([, a]) => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)

  const holder = new THREE.Object3D()
  holder.name = mesh.name
  holder.position.copy(mesh.position); holder.quaternion.copy(mesh.quaternion); holder.scale.copy(mesh.scale)
  holder.userData = { ...mesh.userData, squares: true }
  const take = (from: ArrayLike<number>, list: number[], size: number): Float32Array => {
    const out = new Float32Array(list.length * size)
    list.forEach((i, k) => { for (let c = 0; c < size; c++) out[k * size + c] = from[i * size + c] })
    return out
  }
  const hook = Object.prototype.hasOwnProperty.call(mesh, 'onBeforeRender') ? mesh.onBeforeRender : null
  let hookedAt = -1
  for (const list of lists.values()) {
    let geometry = g
    if (perCopy.length > 0) {
      geometry = new THREE.BufferGeometry()
      for (const [name, a] of Object.entries(g.attributes)) {
        geometry.setAttribute(name, (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute
          ? new THREE.InstancedBufferAttribute(take(a.array, list, a.itemSize), a.itemSize) : a)
      }
      geometry.setIndex(g.index)
      geometry.boundingSphere = g.boundingSphere
    }
    // The largest copy of the square speaks for it.
    let wide = 0, long = 0
    for (const i of list) {
      const o = i * 16
      wide = Math.max(wide, Math.hypot(src[o], src[o + 1], src[o + 2]) / unit)
      long = Math.max(long, Math.hypot(src[o + 8], src[o + 9], src[o + 10]) / unit)
    }
    const part = new THREE.InstancedMesh(geometry, mesh.material, list.length)
    part.name = mesh.name
    part.instanceMatrix = new THREE.InstancedBufferAttribute(take(src, list, 16), 16)
    if (mesh.instanceColor) part.instanceColor = new THREE.InstancedBufferAttribute(take(mesh.instanceColor.array, list, 3), 3)
    part.renderOrder = mesh.renderOrder
    part.castShadow = mesh.castShadow
    part.receiveShadow = mesh.receiveShadow
    part.frustumCulled = mesh.frustumCulled
    part.customDepthMaterial = mesh.customDepthMaterial
    part.userData = { ...mesh.userData, [MARK]: {
      levels: perCopy.length > 0 ? [{ geometry, errorM: 0 }] : levels.map((l) => ({ geometry: l.geometry, errorM: l.error * wide })),
      sizeM: 2 * (g.boundingSphere?.radius ?? 0) * Math.max(wide, long),
    } }
    if (mesh.raycast !== THREE.InstancedMesh.prototype.raycast) part.raycast = mesh.raycast
    part.computeBoundingSphere()
    // It never moves inside its holder: three.js need not compose it on every frame.
    part.updateMatrix(); part.matrixAutoUpdate = false
    if (hook) part.onBeforeRender = function (this: THREE.Object3D, renderer, ...more) {
      // The near trees are chosen from the whole mesh, once a frame, by whichever square is seen.
      const frame = renderer.info.render.frame
      if (frame === hookedAt) return
      hookedAt = frame
      hook.call(mesh, renderer, ...more)
    }
    holder.add(part)
  }
  if (hook) {
    // It asks the mesh where the camera is: the mesh stands where the squares do, undrawn.
    mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1)
  }
  return holder
}

/** Share out every mesh of copies of a built layer that may be, in place. */
export function shareOutInstances(objects: THREE.Object3D[], metre: number): number {
  const found: THREE.InstancedMesh[] = []
  for (const root of objects) root.traverse((o) => {
    if ((o as THREE.InstancedMesh).isInstancedMesh && SHAREABLE.test(o.name) && o.children.length === 0 && !o.userData[MARK]) found.push(o as THREE.InstancedMesh)
  })
  for (const mesh of found) {
    const holder = squaresOf(mesh, metre)
    if (!holder) continue
    const at = objects.indexOf(mesh)
    if (at >= 0) objects[at] = holder
    if (mesh.parent) {
      const siblings = mesh.parent.children
      siblings[siblings.indexOf(mesh)] = holder
      holder.parent = mesh.parent
    }
    // One way only: the holder does not know it, so nothing draws or walks it.
    mesh.parent = holder
  }
  return found.length
}

