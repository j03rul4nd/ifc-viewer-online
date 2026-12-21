// ─── Gaussian-splat layer (Spark adapter) ───────────────────────────────────────
// Loads a .spz / .ply / .splat / .ksplat / .sog splat from a File or URL and
// places it in the scene's geo-anchor frame via an optional georef.json
// (see splat-transform.ts). Spark (@sparkjsdev/spark, MIT) is imported lazily
// so its ~3 MB runtime never enters the main bundle.
//
// One SparkRenderer per three.js scene, shared by every splat in it and
// removed with the last one. Low-memory phones/tablets refuse files over
// MAX_SPLATS_LOW_MEMORY before decoding (header count) and after (real count).

import type * as THREE from 'three'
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

  let reveal: { progress: { value: number } } | null = null
  const installReveal = (): { progress: { value: number } } => {
    const box = mesh.getBoundingBox(true)
    const c = box.getCenter(box.min.clone())
    const radius = Math.max(1e-3, box.getSize(box.max.clone()).length() / 2)
    const progress = dyno.dynoFloat(1)
    const center = dyno.dynoVec3(c)
    const band = radius * 0.15
    mesh.objectModifier = dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
      if (!gsplat) throw new Error('reveal: no gsplat input')
      const { center: p, opacity } = dyno.splitGsplat(gsplat).outputs
      const front = dyno.mul(progress, dyno.dynoConst('float', radius + band))
      const d = dyno.length(dyno.sub(p, center))
      const k = dyno.sub(dyno.dynoConst('float', 1), dyno.smoothstep(dyno.sub(front, dyno.dynoConst('float', band)), front, d))
      return { gsplat: dyno.combineGsplat({ gsplat, opacity: dyno.mul(opacity, k) }) }
    })
    mesh.updateGenerator()
    return { progress }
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
    dispose: release,
  }
}
