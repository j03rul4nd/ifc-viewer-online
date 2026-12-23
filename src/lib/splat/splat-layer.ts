// ─── Gaussian-splat layer (Spark adapter) ───────────────────────────────────────
// Loads a .spz / .ply / .splat / .ksplat / .sog splat from a File or URL and
// places it in the scene's geo-anchor frame via an optional georef.json
// (see splat-transform.ts). Spark (@sparkjsdev/spark, MIT) is imported lazily
// so its ~3 MB runtime never enters the main bundle.
//
// One SparkRenderer per three.js scene, shared by every splat in it and
// removed with the last one. Low-memory phones/tablets refuse files over
// MAX_SPLATS_LOW_MEMORY × SPLAT_DECIMATE_FACTOR, and thin anything between the
// cap and that to an even subset of MAX_SPLATS_LOW_MEMORY splats.

import * as THREE from 'three'
import { createLogger } from '../logger'
import type { SceneAnchor } from '../geo/scene-anchor'
import {
  splatBudgetPlan, decimatePacked, clamp01, isGzip, parsePlyHeader, spzSplatCount, splatExtensionOf, PLY_SNIFF_BYTES,
} from './splat-format'
import { parseSplatGeoref, splatSceneMatrix, anchorFromSplatGeoref, type SplatGeoref } from './splat-transform'

const log = createLogger('splat-layer')

export interface SplatHost {
  scene: THREE.Scene
  renderer: THREE.WebGLRenderer
  requestRender(): void
  /** Move the camera; `smooth` = an arrival glide (instant under reduced motion). */
  setView?(position: THREE.Vector3, target: THREE.Vector3, smooth?: boolean): void
}

export type SplatSource = { type: 'file'; file: File } | { type: 'url'; url: string; name?: string }

export interface SplatLoadOptions {
  /** Parsed georef.json (validated here). Without it the splat sits at the scene origin. */
  georef?: unknown
  /** Current scene anchor. When null and a georef is given, `claimAnchor` is called with the splat's own. */
  anchor?: SceneAnchor | null
  claimAnchor?: (a: SceneAnchor) => void
  lowMemory?: boolean
}

/** Crop of a splat in its own frame (see SplatLayerHandle.setCrop). */
export interface SplatCrop {
  center: THREE.Vector3
  radius: number
  /** Unit "up" in the splat frame; with `top`, splats higher than `top` above `center` fade. */
  up?: THREE.Vector3
  top?: number
  /** Splats whose scale vector is longer than this fade (sky floaters). */
  maxSize?: number
}

export interface SplatLayerHandle {
  name: string
  count: number
  /** Splats in the file when it was thinned to fit this device, else null. */
  decimatedFrom?: number | null
  /** True when placed by a resolvable georef. */
  anchored: boolean
  georef: SplatGeoref | null
  object: THREE.Object3D
  /** Whole-layer opacity, 0..1. */
  setOpacity(opacity: number): void
  /**
   * Radial reveal from the splat's centre, 0 (nothing) .. 1 (all). Built on a
   * Spark dyno object modifier, installed on first use.
   */
  setRevealProgress(progress: number): void
  /**
   * Crop in the splat's own frame (null clears it); the reveal then grows
   * from the crop centre.
   */
  setCrop?(crop: SplatCrop | null): void
  dispose(): void
}


export class SplatBudgetError extends Error {
  constructor(public readonly count: number, public readonly max: number) {
    super(`Splat has ${count} splats; this device is limited to ${max}`)
    this.name = 'SplatBudgetError'
  }
}

type Spark = typeof import('@sparkjsdev/spark')
let sparkPromise: Promise<Spark> | null = null
function loadSpark(): Promise<Spark> {
  sparkPromise ??= import('@sparkjsdev/spark')
  return sparkPromise
}

interface Shared { spark: THREE.Object3D & { dispose(): void }; refs: number }
const renderers = new WeakMap<THREE.Scene, Shared>()

async function readHead(src: SplatSource, bytes: Uint8Array | null): Promise<Uint8Array | null> {
  if (bytes) return bytes.subarray(0, PLY_SNIFF_BYTES)
  if (src.type === 'file') return new Uint8Array(await src.file.slice(0, PLY_SNIFF_BYTES).arrayBuffer())
  return null
}

async function gunzipHead(file: Blob): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null
  try {
    const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
    const { value } = await reader.read()
    await reader.cancel().catch(() => undefined)
    return value ?? null
  } catch {
    return null
  }
}

/** Splat count from the file header, without decoding. Null when unknown (URL, format without a count). */
export async function headerSplatCount(src: SplatSource): Promise<number | null> {
  if (src.type !== 'file') return null
  const ext = splatExtensionOf(src.file.name)
  const head = await readHead(src, null)
  if (!head) return null
  if (ext === '.ply') return parsePlyHeader(head)?.vertexCount ?? null
  if (ext === '.spz') {
    if (!isGzip(head)) return spzSplatCount(head)
    const inner = await gunzipHead(src.file)
    return inner ? spzSplatCount(inner) : null
  }
  return null
}

/** Is this .ply a 3DGS splat (vs a plain point cloud)? Reads only the header. */
export async function isSplatPlyFile(file: File): Promise<boolean> {
  if (splatExtensionOf(file.name) !== '.ply') return false
  const head = new Uint8Array(await file.slice(0, PLY_SNIFF_BYTES).arrayBuffer())
  return parsePlyHeader(head)?.isSplat ?? false
}

export async function loadSplat(host: SplatHost, src: SplatSource, opts: SplatLoadOptions = {}): Promise<SplatLayerHandle> {
  const name = src.type === 'file' ? src.file.name : (src.name ?? src.url.split('/').pop() ?? 'splat')
  const lowMemory = opts.lowMemory ?? false

  // Over the cap but within reach: decoded, then thinned (below). Far over: refused.
  const pre = splatBudgetPlan(await headerSplatCount(src), lowMemory)
  if (pre.mode === 'refuse') throw new SplatBudgetError(pre.count, pre.max)

  let georef: SplatGeoref | null = null
  if (opts.georef !== undefined) {
    const g = parseSplatGeoref(opts.georef)
    if (!g.ok) throw new Error(g.error)
    georef = g.value
  }

  const { SplatMesh, SparkRenderer, PackedSplats, dyno } = await loadSpark()

  let shared = renderers.get(host.scene)
  if (!shared) {
    const spark = new SparkRenderer({ renderer: host.renderer, onDirty: () => host.requestRender() })
    host.scene.add(spark)
    shared = { spark, refs: 0 }
    renderers.set(host.scene, shared)
  }
  shared.refs++

  let mesh = src.type === 'file'
    ? new SplatMesh({ fileBytes: await src.file.arrayBuffer(), fileName: src.file.name })
    : new SplatMesh({ url: src.url, fileName: name })

  let disposed = false
  const release = (): void => {
    if (disposed) return
    disposed = true
    mesh.removeFromParent()
    mesh.dispose()
    const s = renderers.get(host.scene)
    if (s && --s.refs <= 0) {
      s.spark.removeFromParent()
      s.spark.dispose()
      renderers.delete(host.scene)
    }
    host.requestRender()
  }

  try {
    await mesh.initialized
  } catch (e) {
    release()
    throw e
  }
  let count = mesh.packedSplats?.numSplats ?? mesh.extSplats?.numSplats ?? 0
  const post = splatBudgetPlan(count, lowMemory)
  let decimatedFrom: number | null = null
  if (post.mode !== 'full') {
    const packed = mesh.packedSplats?.packedArray
    if (post.mode === 'refuse' || !packed || !mesh.packedSplats) { release(); throw new SplatBudgetError(post.count, post.max) }
    // Thin to the device cap: an even subset of the decoded splats (no
    // spherical harmonics — view-dependent colour is the first thing a phone
    // can do without). The full mesh never reaches the GPU.
    const thin = new PackedSplats({ packedArray: decimatePacked(packed, count, post.max), numSplats: post.max, splatEncoding: mesh.packedSplats.splatEncoding })
    const full = mesh
    try {
      mesh = new SplatMesh({ packedSplats: thin })
      await mesh.initialized
    } catch (e) {
      full.dispose()
      release()
      throw e
    }
    full.dispose()
    decimatedFrom = count
    count = post.max
    log.info(`${name}: thinned ${decimatedFrom} → ${count} splats for this device`)
  }

  let anchored = false
  if (georef) {
    let anchor = opts.anchor ?? null
    if (!anchor) {
      anchor = anchorFromSplatGeoref(georef, name)
      if (anchor) opts.claimAnchor?.(anchor)
    }
    if (anchor) {
      const placed = splatSceneMatrix(georef, anchor)
      anchored = placed.anchored
      mesh.matrixAutoUpdate = false
      mesh.matrix.copy(placed.matrix)
      mesh.matrixWorldNeedsUpdate = true
    }
  }
  mesh.name = `splat:${name}`
  host.scene.add(mesh)
  host.requestRender()
  log.info(`loaded ${name}: ${count} splats${anchored ? ' (georeferenced)' : ''}`)

  type Uniform<T> = { value: T }
  type Crop = SplatCrop
  let reveal: { progress: Uniform<number>; center: Uniform<THREE.Vector3>; reach: Uniform<number>; cropC: Uniform<THREE.Vector3>; cropR: Uniform<number>; up: Uniform<THREE.Vector3>; top: Uniform<number>; maxSize: Uniform<number> } | null = null
  // Optional crop (layer-local): splats beyond `radius` of `center`, above
  // `top` along `up`, or larger than `maxSize` fade out. Hides the smeared
  // periphery and sky floaters a capture leaves around its subject.
  let crop: Crop | null = null
  const BIG = 1e12
  const revealFrame = (): { c: THREE.Vector3; radius: number } => {
    if (crop) return { c: crop.center.clone(), radius: crop.radius }
    const box = mesh.getBoundingBox(true)
    return { c: box.getCenter(box.min.clone()), radius: Math.max(1e-3, box.getSize(box.max.clone()).length() / 2) }
  }
  const installReveal = (): NonNullable<typeof reveal> => {
    const f = revealFrame()
    const progress = dyno.dynoFloat(1)
    const center = dyno.dynoVec3(f.c)
    const reach = dyno.dynoFloat(f.radius)
    const cropC = dyno.dynoVec3(crop ? crop.center.clone() : new THREE.Vector3())
    const cropR = dyno.dynoFloat(crop ? crop.radius : BIG)
    const up = dyno.dynoVec3(crop?.up?.clone() ?? new THREE.Vector3(0, 1, 0))
    const top = dyno.dynoFloat(crop?.top ?? BIG)
    const maxSize = dyno.dynoFloat(crop?.maxSize ?? BIG)
    const one = dyno.dynoConst('float', 1)
    const fadeAbove = (edge: ReturnType<typeof dyno.dynoFloat>, soft: number, x: ReturnType<typeof dyno.length>) =>
      dyno.sub(one, dyno.smoothstep(dyno.mul(edge, dyno.dynoConst('float', soft)), edge, x))
    mesh.objectModifier = dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
      if (!gsplat) throw new Error('reveal: no gsplat input')
      const { center: p, opacity, scales } = dyno.splitGsplat(gsplat).outputs
      const band = dyno.mul(reach, dyno.dynoConst('float', 0.15))
      const front = dyno.mul(progress, dyno.add(reach, band))
      const d = dyno.length(dyno.sub(p, center))
      const k = dyno.sub(one, dyno.smoothstep(dyno.sub(front, band), front, d))
      const rel = dyno.sub(p, cropC)
      const kc = fadeAbove(cropR, 0.75, dyno.length(rel))
      const h = dyno.dot(rel, up)
      const kt = dyno.sub(one, dyno.smoothstep(dyno.sub(top, dyno.mul(cropR, dyno.dynoConst('float', 0.05))), top, h))
      const ks = fadeAbove(maxSize, 0.6, dyno.length(scales))
      return { gsplat: dyno.combineGsplat({ gsplat, opacity: dyno.mul(opacity, dyno.mul(dyno.mul(k, kc), dyno.mul(kt, ks))) }) }
    })
    mesh.updateGenerator()
    return { progress, center, reach, cropC, cropR, up, top, maxSize } as unknown as NonNullable<typeof reveal>
  }

  return {
    name, count, decimatedFrom, anchored, georef, object: mesh,
    setOpacity: (o) => { mesh.opacity = clamp01(o); host.requestRender() },
    setRevealProgress: (v) => {
      const p = clamp01(v)
      if (!reveal && p >= 1) return
      reveal ??= installReveal()
      reveal.progress.value = p
      mesh.updateVersion()
      host.requestRender()
    },
    setCrop: (c) => {
      crop = c && c.radius > 0 ? { ...c, center: c.center.clone() } : null
      reveal ??= installReveal()
      const f = revealFrame()
      reveal.center.value.copy(f.c)
      reveal.reach.value = f.radius
      reveal.cropC.value.copy(crop ? crop.center : new THREE.Vector3())
      reveal.cropR.value = crop ? crop.radius : BIG
      reveal.up.value.copy(crop?.up ?? new THREE.Vector3(0, 1, 0))
      reveal.top.value = crop?.top ?? BIG
      reveal.maxSize.value = crop?.maxSize ?? BIG
      mesh.updateVersion()
      host.requestRender()
    },
    dispose: release,
  }
}

/**
 * Bounds of the bulk of a splat: the 2nd-98th percentile of a sample of splat
 * centres per axis. Captures carry floaters far from the subject (sky, stray
 * reconstructions), and a min/max box would frame those instead of the subject.
 * Pure: exported for tests.
 */
export function robustBounds(xs: ArrayLike<number>, ys: ArrayLike<number>, zs: ArrayLike<number>, lo = 0.02, hi = 0.98): { min: [number, number, number]; max: [number, number, number] } | null {
  const n = Math.min(xs.length, ys.length, zs.length)
  if (n === 0) return null
  const pick = (a: ArrayLike<number>): [number, number] => {
    const v = Array.from({ length: n }, (_, i) => a[i]).filter(Number.isFinite).sort((p, q) => p - q)
    if (v.length === 0) return [NaN, NaN]
    return [v[Math.floor(lo * (v.length - 1))], v[Math.ceil(hi * (v.length - 1))]]
  }
  const [x0, x1] = pick(xs), [y0, y1] = pick(ys), [z0, z1] = pick(zs)
  if (![x0, x1, y0, y1, z0, z1].every(Number.isFinite)) return null
  return { min: [x0, y0, z0], max: [x1, y1, z1] }
}

/** Splat centres sampled for framing — enough for stable percentiles, cheap on a million splats. */
const FRAME_SAMPLE = 20_000

/**
 * A calm three-quarter view that holds a loaded splat, in world space, or null
 * when it has no extent yet. Used to glide to a splat that has just arrived.
 */
export async function arrivalViewOf(handle: Pick<SplatLayerHandle, 'object' | 'count'>): Promise<{ position: THREE.Vector3; target: THREE.Vector3 } | null> {
  try {
    type Centres = (cb: (i: number, center: THREE.Vector3) => void) => void
    const obj = handle.object as THREE.Object3D & { forEachSplat?: Centres; initialized?: Promise<unknown> }
    // The splats are decoded after the mesh exists: measure once they are in.
    if (obj.initialized) await obj.initialized
    // A levelled photo capture carries its floater crop (splat-level): the
    // subject sits inside it, while the bulk of the splats is the wide ground
    // around an orbit, which framed the subject as a speck.
    const crop = obj.userData?.realityCrop as { center?: THREE.Vector3; radius?: number } | undefined
    if (crop?.center && typeof crop.radius === 'number' && crop.radius > 0) {
      obj.updateMatrixWorld(true)
      const target = crop.center.clone().applyMatrix4(obj.matrixWorld)
      const r = crop.radius * obj.matrixWorld.getMaxScaleOnAxis()
      const T = await import('three')
      const dir = new T.Vector3(1, 0.7, 1.2).normalize()
      return { position: target.clone().addScaledVector(dir, r * 1.85), target }
    }
    if (!obj.forEachSplat) return null
    const stride = Math.max(1, Math.floor((handle.count || 1) / FRAME_SAMPLE))
    const xs: number[] = [], ys: number[] = [], zs: number[] = []
    obj.forEachSplat((i, c) => { if (i % stride === 0) { xs.push(c.x); ys.push(c.y); zs.push(c.z) } })
    const b = robustBounds(xs, ys, zs)
    if (!b) return null
    // Runtime three, loaded on demand like Spark (this module only imports its types).
    const THREE = await import('three')
    obj.updateMatrixWorld(true)
    const box = new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max)).applyMatrix4(obj.matrixWorld)
    const target = box.getCenter(new THREE.Vector3())
    const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1e-3)
    const dir = new THREE.Vector3(1, 0.7, 1.2).normalize()
    return { position: target.clone().addScaledVector(dir, r * 1.25), target }
  } catch {
    return null
  }
}
