// A BCF viewpoint in and out of the embedded viewer, for a host page that keeps
// the issues. Positions travel in the file's REAL coordinates (scene axes): the
// datum a model with map coordinates is drawn with belongs to this scene only.

import type { ViewerAPI } from './viewer'
import type { BcfViewpoint, ViewerHandle } from '../types'
import { fitPose, PRESET_VIEW } from './camera-framing'
import { clippingPlanesFromCuts, currentSceneDatum, cutsFromClippingPlanes, shiftViewpoint } from './bcf-viewpoint'

type Cam = Pick<ViewerHandle, 'getCameraViewpoint' | 'setCameraViewpoint' | 'getSectionPlanes' | 'applySectionPlanes' | 'takeSnapshot'>
type Finder = Pick<ViewerAPI, 'findElements' | 'clearSelection' | 'setPresentationLook' | 'getElementsBox' | 'setCameraLookAt'>

const MAX_SHOWN = 500

export function takeViewpoint(viewer: Cam): BcfViewpoint | null {
  const cam = viewer.getCameraViewpoint()
  if (!cam) return null
  const d = currentSceneDatum()
  return shiftViewpoint({
    guid: crypto.randomUUID(), snapshotBase64: viewer.takeSnapshot() || undefined,
    cameraPosition: cam.position, cameraDirection: cam.direction, ...(cam.up ? { cameraUp: cam.up } : {}), fieldOfView: cam.fovDeg, aspectRatio: cam.aspect,
    clippingPlanes: clippingPlanesFromCuts(viewer.getSectionPlanes()),
  }, d ? { x: -d.x, y: -d.y, z: -d.z } : null)
}

/** Around the elements: close enough to see them, far enough to know where they are. */
const FILL = 0.45

/** Flies to a viewpoint, or to its elements when it has no camera, paints them, and says how many of them this model has. */
export async function showViewpoint(viewer: Cam, finder: Finder, vp: BcfViewpoint): Promise<{ found: number; of: number }> {
  const guids = [...new Set(vp.componentGuids ?? [])].slice(0, MAX_SHOWN)
  const hits = guids.length ? await finder.findElements({ globalId: guids, limit: guids.length }) : []
  const byModel = new Map<string, number[]>()
  for (const h of hits) byModel.set(h.modelId, [...(byModel.get(h.modelId) ?? []), h.expressId])
  finder.clearSelection()
  if (vp.cameraPosition && vp.cameraDirection) {
    const v = shiftViewpoint(vp, currentSceneDatum())
    viewer.setCameraViewpoint(v.cameraPosition!, v.cameraDirection!)
    if (v.clippingPlanes) viewer.applySectionPlanes(cutsFromClippingPlanes(v.clippingPlanes))
  } else {
    const boxes = (await Promise.all([...byModel].map(([id, ids]) => finder.getElementsBox(ids, id)))).flatMap((b) => b ?? [])
    const cam = viewer.getCameraViewpoint()
    if (boxes.length && cam) {
      const of = (f: (...n: number[]) => number, k: 'min' | 'max') => ({ x: f(...boxes.map((b) => b[k].x)), y: f(...boxes.map((b) => b[k].y)), z: f(...boxes.map((b) => b[k].z)) })
      viewer.applySectionPlanes([])
      const pose = fitPose({ min: of(Math.min, 'min'), max: of(Math.max, 'max') }, PRESET_VIEW.iso, cam.fovDeg, cam.aspect ?? 1.6, FILL)
      // At once: a view saved right after has to be this one, not half the way to it.
      finder.setCameraLookAt(pose.position, pose.target, false)
    }
  }
  // Painted, with the rest faded: an element behind a wall has to show. Waits
  // until it is drawn, so a picture taken next has it too.
  await finder.setPresentationLook(hits.length
    ? { base: 'ghost', baseColor: '#8f949c', baseOpacity: 0.16, focusTypes: [], focusColor: null, hideGrid: true, overrides: [...byModel].map(([modelId, ids]) => ({ modelId, ids, color: '#d6402b' })) }
    : null)
  return { found: hits.length, of: guids.length }
}
