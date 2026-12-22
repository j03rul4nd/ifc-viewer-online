// ─── Splat files in a drop ──────────────────────────────────────────────────────
// The global drop handler asks this module first: .spz/.splat/.ksplat/.sog are
// always splats; a .ply is a splat only when its header carries the 3DGS
// properties (otherwise it stays a point cloud). A `georef.json` or
// `<name>.georef.json` in the same drop places the splat. Spark and the splat
// layer are imported only when a splat is actually opened.

import { isSplatExtension, splatExtensionOf } from './splat-format'
import type { SplatHost, SplatLayerHandle } from './splat-layer'
import { useSceneAnchorStore } from '../../stores/sceneAnchorStore'
import { isLowMemoryDevice } from '../geo/scene-budget'
import { createLogger } from '../logger'
import { isLightMotionDevice, prefersReducedMotion, runRevealTween } from '../pointcloud/pc-reveal'
import { getSplatLayer, listSplatLayers, registerSplatLayer, removeAllSplatLayers } from './splat-registry'

const log = createLogger('splat-drop')

export interface SplatDropSplit {
  splats: File[]
  /** .ply files whose header still has to be read. */
  plys: File[]
  georefs: File[]
  rest: File[]
}

function isGeorefName(name: string): boolean {
  const n = name.trim().toLowerCase()
  return n === 'georef.json' || n.endsWith('.georef.json')
}

/** Synchronous split by name only. */
export function splitSplatDrop(files: readonly File[]): SplatDropSplit {
  const out: SplatDropSplit = { splats: [], plys: [], georefs: [], rest: [] }
  for (const f of files) {
    if (isSplatExtension(f.name)) out.splats.push(f)
    else if (splatExtensionOf(f.name) === '.ply') out.plys.push(f)
    else if (isGeorefName(f.name)) out.georefs.push(f)
    else out.rest.push(f)
  }
  return out
}

/** True when the drop needs the splat path at all (a georef alone does not). */
export function dropMayHoldSplats(s: SplatDropSplit): boolean {
  return s.splats.length > 0 || s.plys.length > 0
}

/** Pick the sidecar for a splat: `<stem>.georef.json`, else a lone `georef.json`. */
export function georefFor(splatName: string, georefs: readonly File[]): File | null {
  const stem = splatName.toLowerCase().replace(/\.[^.]+$/, '')
  return georefs.find((g) => g.name.toLowerCase() === `${stem}.georef.json`)
    ?? (georefs.length === 1 ? georefs[0] : null)
}

/** Every splat layer open in the scene (for disposal on scene reset). */
export function openSplats(): readonly SplatLayerHandle[] {
  return listSplatLayers().map((l) => getSplatLayer(l.id)).filter((h): h is SplatLayerHandle => !!h)
}

export function disposeAllSplats(): void { removeAllSplatLayers() }

/**
 * Why a splat was not opened (or, for 'decimated', opened thinned to fit the
 * device), for a message the visitor can act on.
 */
export type SplatFailure =
  | { file: string; reason: 'tooManySplats'; count: number; max: number }
  | { file: string; reason: 'decimated'; count: number; max: number }
  | { file: string; reason: 'georef'; detail: string }
  | { file: string; reason: 'noViewer' }
  | { file: string; reason: 'failed'; detail: string }

/** Classify an error thrown by loadSplat (pure; the error name is enough). */
export function splatFailureOf(file: string, e: unknown): SplatFailure {
  if (e && typeof e === 'object' && (e as { name?: string }).name === 'SplatBudgetError') {
    const b = e as { count?: number; max?: number }
    return { file, reason: 'tooManySplats', count: Number(b.count ?? 0), max: Number(b.max ?? 0) }
  }
  const detail = e instanceof Error ? e.message : String(e)
  if (detail.startsWith('georef:') || e instanceof SyntaxError) return { file, reason: 'georef', detail }
  return { file, reason: 'failed', detail }
}

/** Splat arrival reveal length for this device (0 = instant). */
export function splatRevealMs(): number {
  if (prefersReducedMotion()) return 0
  return isLightMotionDevice() ? 900 : 1_400
}

/**
 * Open the splats of a drop; returns the files that are NOT splats (plain
 * point-cloud .ply files and unused georef sidecars go back to normal routing).
 * Every splat that is refused or fails is reported through `onError`.
 */
export async function openSplatDrop(split: SplatDropSplit, host: () => SplatHost | null, onError?: (f: SplatFailure) => void): Promise<File[]> {
  const { isSplatPlyFile, loadSplat, arrivalViewOf } = await import('./splat-layer')
  const splats = [...split.splats]
  const back: File[] = []
  for (const ply of split.plys) {
    if (await isSplatPlyFile(ply).catch(() => false)) splats.push(ply)
    else back.push(ply)
  }
  if (splats.length === 0) return [...back, ...split.georefs]
  const h = host()
  if (!h) {
    log.warn('no viewer to place splats in')
    for (const file of splats) onError?.({ file: file.name, reason: 'noViewer' })
    return back
  }
  for (const file of splats) {
    try {
      const sidecar = georefFor(file.name, split.georefs)
      const georef = sidecar ? JSON.parse(await sidecar.text()) as unknown : undefined
      const store = useSceneAnchorStore.getState()
      const handle = await loadSplat(h, { type: 'file', file }, {
        georef,
        anchor: store.anchor,
        claimAnchor: (a) => { store.claim(a) },
        lowMemory: isLowMemoryDevice(),
      })
      if (!handle.anchored) {
        // Trained from a COLMAP project already in the scene: take its frame.
        const { getRealityLayers } = await import('../reality/import')
        const layers = getRealityLayers()
        let aligned = false
        if (layers.length > 0) {
          const { alignSplatToCapture } = await import('../reality/splat-align')
          aligned = alignSplatToCapture(handle, layers) !== null
          if (aligned) h.requestRender()
        }
        // On its own: level a tilted site capture and crop its smeared sky.
        if (!aligned) {
          const { looseSplatFrame, sampleSplatCentres } = await import('./splat-level')
          const centres = sampleSplatCentres(handle.object)
          const f = centres ? looseSplatFrame(centres) : null
          if (f) {
            handle.object.quaternion.premultiply(f.quaternion)
            handle.object.updateMatrixWorld(true)
            handle.object.userData.realityCrop = f.crop
            handle.setCrop?.(f.crop)
            h.requestRender()
          }
        }
      }
      registerSplatLayer(handle, () => h.requestRender())
      // Arrive gently: a soft front grows from the subject outward. Drawn on the
      // handle directly (not the store) so the panel does not re-render per frame.
      // Reduced motion: it is simply there.
      runRevealTween((p) => handle.setRevealProgress(p), splatRevealMs())
      // Glide to it: a splat at the origin, or georeferenced away from the
      // model, would otherwise reveal itself where nobody is looking.
      void arrivalViewOf(handle).then((view) => { if (view && h.setView) h.setView(view.position, view.target, true) })
      if (handle.decimatedFrom) onError?.({ file: file.name, reason: 'decimated', count: handle.decimatedFrom, max: handle.count })
    } catch (e) {
      log.error(`could not open splat ${file.name}`, e)
      onError?.(splatFailureOf(file.name, e))
    }
  }
  return back
}
