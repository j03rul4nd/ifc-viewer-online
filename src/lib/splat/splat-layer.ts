// ─── Gaussian-splat layer (Spark adapter) ───────────────────────────────────────
// Loads a .spz / .ply / .splat / .ksplat / .sog splat from a File or URL and
// places it in the scene's geo-anchor frame via an optional georef.json
// (see splat-transform.ts). Spark (@sparkjsdev/spark, MIT) is imported lazily
// so its ~3 MB runtime never enters the main bundle.
//
// One SparkRenderer per three.js scene, shared by every splat in it and
// removed with the last one. Low-memory phones/tablets refuse files over
// MAX_SPLATS_LOW_MEMORY before decoding (header count) and after (real count).

import * as THREE from 'three'
import { createLogger } from '../logger'
import type { SceneAnchor } from '../geo/scene-anchor'
import {
  checkSplatBudget, clamp01, isGzip, parsePlyHeader, spzSplatCount, splatExtensionOf, PLY_SNIFF_BYTES,
} from './splat-format'
import { parseSplatGeoref, splatSceneMatrix, anchorFromSplatGeoref, type SplatGeoref } from './splat-transform'

const log = createLogger('splat-layer')

export interface SplatHost {
  scene: THREE.Scene
  renderer: THREE.WebGLRenderer
  requestRender(): void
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

  const pre = checkSplatBudget(await headerSplatCount(src), lowMemory)
  if (!pre.ok) throw new SplatBudgetError(pre.count, pre.max)

  let georef: SplatGeoref | null = null
  if (opts.georef !== undefined) {
    const g = parseSplatGeoref(opts.georef)
    if (!g.ok) throw new Error(g.error)
    georef = g.value
  }

  const { SplatMesh, SparkRenderer, dyno } = await loadSpark()

  let shared = renderers.get(host.scene)
  if (!shared) {
    const spark = new SparkRenderer({ renderer: host.renderer, onDirty: () => host.requestRender() })
    host.scene.add(spark)
    shared = { spark, refs: 0 }
    renderers.set(host.scene, shared)
  }
  shared.refs++

  const mesh = src.type === 'file'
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
  const count = mesh.packedSplats?.numSplats ?? mesh.extSplats?.numSplats ?? 0
  const post = checkSplatBudget(count, lowMemory)
  if (!post.ok) { release(); throw new SplatBudgetError(post.count, post.max) }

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
    name, count, anchored, georef, object: mesh,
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
