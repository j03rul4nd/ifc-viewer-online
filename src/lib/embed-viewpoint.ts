// A BCF viewpoint in and out of the embedded viewer, for a host page that keeps
// the issues. Positions travel in the file's REAL coordinates (scene axes): the
// datum a model with map coordinates is drawn with belongs to this scene only.

import type { ViewerAPI } from './viewer'
import type { BcfViewpoint, Vec3Like, ViewerHandle } from '../types'
import { fitPose, PRESET_VIEW, type FitView } from './camera-framing'
import { clippingPlanesFromCuts, currentSceneDatum, cutsFromClippingPlanes, sceneUpFor, shiftViewpoint } from './bcf-viewpoint'
import { fromIfcAxes } from './measure/measure-math'

type Cam = Pick<ViewerHandle, 'getCameraViewpoint' | 'setCameraViewpoint' | 'getSectionPlanes' | 'applySectionPlanes' | 'takeSnapshot'>
type Finder = Pick<ViewerAPI, 'findElements' | 'clearSelection' | 'setSpotlight' | 'getElementsBox' | 'setCameraLookAt'>

const MAX_SHOWN = 3000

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

/** Flies to a viewpoint, or to its elements when it has no camera, paints them, and says how many of them this model has.
 *  `total` is there when the issue has more elements than it looks for. */
export async function showViewpoint(viewer: Cam, finder: Finder, vp: BcfViewpoint): Promise<{ found: number; of: number; total?: number }> {
  const all = [...new Set(vp.componentGuids ?? [])], guids = all.slice(0, MAX_SHOWN)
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
  await finder.setSpotlight(hits.length ? [...byModel].map(([modelId, ids]) => ({ modelId, ids })) : null)
  return { found: hits.length, of: guids.length, ...(all.length > guids.length ? { total: all.length } : {}) }
}

// ── The same elements in several models of one scene ─────────────────────────
// Two versions of one file share names and GlobalIds, so here every model is
// asked for its own ids. The camera is ONE place: a point p of a model's file is
// the point p + `shift` of the common frame, and each model is drawn off its
// file by its own datum, so both are taken out and put back.

/** What to look for in one model. */
export interface ModelTarget {
  modelId: string
  globalIds: string[]
  /** Metres in IFC axes that take this model to where the others are. */
  shift?: readonly [number, number, number]
  /** Its own colour, when there are two to tell apart. The same model can come twice, with one each. */
  color?: string
}
export interface AcrossModels {
  models: ModelTarget[]
  /** The model that is on screen: the camera is placed for it. */
  look: string
  /** The model the camera is placed for now: it stays where it is instead of going to the elements. */
  from?: string
  /** With `from`: goes to the elements anyway when the ones of `look` are out of the picture. */
  refit?: boolean
  /**
   * Two elements that cross, seen at once: the camera goes to where they meet and
   * not to all of them (a slab is as big as the building). `at`: metres, IFC axes, in the
   * file's own coordinates; `reach`: how much of them to show around it, metres.
   */
  around?: { at: readonly [number, number, number]; reach: number }
}
/** `drawn` is false when none of the elements found has a shape. */
export interface FoundInModel { modelId: string; found: number; of: number; drawn: boolean; /** With `around`: it is drawn, but not there. Its model is out of place in the scene. */ away?: boolean }

type AcrossFinder = Finder & Pick<ViewerAPI, 'getModelBounds' | 'getModelCoordination' | 'getFragmentsModel' | 'waitForModelIdle'>
type Box = { min: Vec3Like; max: Vec3Like }
/** What is needed of the fragments model, which the viewer hands out untyped. */
type Parts = { getItemsChildren(ids: number[]): Promise<number[]>; setVisible(ids: number[], visible: boolean): Promise<void> } | null

const plus = (a: Vec3Like, b: Vec3Like): Vec3Like => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
const minus = (a: Vec3Like, b: Vec3Like): Vec3Like => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const movedBox = (b: Box, d: Vec3Like): Box => ({ min: plus(b.min, d), max: plus(b.max, d) })

/** The elements of one model with something to draw: a stair or a curtain wall has its shape in its parts. */
async function locate(finder: AcrossFinder, m: ModelTarget): Promise<{ found: number; of: number; ids: number[]; box: Box | null }> {
  const guids = [...new Set(m.globalIds)].slice(0, MAX_SHOWN)
  const hits = guids.length ? await finder.findElements({ globalId: guids, modelId: m.modelId, limit: guids.length }) : []
  // Never the box of another model: without `modelId` the viewer answers for the active one.
  let ids = hits.map((h) => h.expressId), box = ids.length ? await finder.getElementsBox(ids, m.modelId) : null
  if (ids.length) {
    try {
      const parts = (await (finder.getFragmentsModel(m.modelId) as Parts)?.getItemsChildren(ids)) ?? []
      if (parts.length) { ids = [...new Set([...ids, ...parts])]; box = await finder.getElementsBox(ids, m.modelId) ?? box }
    } catch { /* an element without parts */ }
  }
  return { found: hits.length, of: guids.length, ids, box }
}

/** Share of the picture for the elements: the rest is what tells where they are. */
const FILL_ACROSS = 0.32
/** Elements all over the building have nothing around them to show: they fill the picture as the building would. */
const FILL_WHOLE = 0.85
const long = (b: Box): number => Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)
export const fillOf = (box: Box, building: Box | null): number => Math.min(FILL_WHOLE, Math.max(FILL_ACROSS, building && long(building) > 0 ? (FILL_WHOLE * long(box)) / long(building) : 0))
/** Closer for a crossing: what matters is where two elements meet. */
const FILL_AROUND = 0.45
const CLOSEST = 0.8
/** Metres: a door handle is framed as if it were this big, or nothing around it would show. */
const LEAST = 2

/** From outside the building, at the corner nearest to the elements: the building is behind them, on both sides. */
export function viewTowards(box: Box, building: Box | null): FitView {
  const side = (k: 'x' | 'z'): number => {
    if (!building) return 1
    const half = (building.max[k] - building.min[k]) / 2, off = (box.min[k] + box.max[k] - building.min[k] - building.max[k]) / 2
    return off < -0.05 * half ? -1 : 1
  }
  return { azimuthDeg: (Math.atan2(side('z'), side('x')) * 180) / Math.PI, elevationDeg: PRESET_VIEW.iso.elevationDeg }
}

function atLeast(b: Box): Box {
  const grow = Math.max(0, LEAST - Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)) / (2 * Math.sqrt(3)), g = { x: grow, y: grow, z: grow }
  return { min: minus(b.min, g), max: plus(b.max, g) }
}

/** True when the centre of the box is inside the picture. */
function inPicture(box: Box, cam: NonNullable<ReturnType<Cam['getCameraViewpoint']>>): boolean {
  const c = { x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2, z: (box.min.z + box.max.z) / 2 }
  const v = minus(c, cam.position), dot = (a: Vec3Like, b: Vec3Like): number => a.x * b.x + a.y * b.y + a.z * b.z
  const up = sceneUpFor(cam.direction), d = cam.direction
  const right = { x: d.y * up.z - d.z * up.y, y: d.z * up.x - d.x * up.z, z: d.x * up.y - d.y * up.x }
  const depth = dot(v, d), half = Math.tan((cam.fovDeg * Math.PI) / 360) * depth
  return depth > 0 && Math.abs(dot(v, up)) < half && Math.abs(dot(v, right)) < half * (cam.aspect ?? 1.6)
}

/** Paints each model's elements with the rest faded, from one camera for all of them. Answers when it is drawn. */
export async function showAcross(viewer: Cam, finder: AcrossFinder, q: AcrossModels): Promise<{ models: FoundInModel[] }> {
  const off = new Map(q.models.map((m) => {
    const [x, y, z] = m.shift ?? [0, 0, 0]
    return [m.modelId, minus(fromIfcAxes({ x, y, z }), finder.getModelCoordination(m.modelId) ?? { x: 0, y: 0, z: 0 })] as const
  }))
  const look = off.get(q.look)
  if (!look) throw new Error(`No model "${q.look}"`)
  const parts = await Promise.all(q.models.map((m) => locate(finder, m)))
  finder.clearSelection()

  const was = q.from !== undefined ? off.get(q.from) : undefined
  let go = !was
  if (was) {
    const d = minus(was, look), cam = viewer.getCameraViewpoint()
    if (cam && Math.hypot(d.x, d.y, d.z) > 1e-6) finder.setCameraLookAt(plus(cam.position, d), plus(cam.target, d), false)
    const box = parts[q.models.findIndex((m) => m.modelId === q.look)].box
    go = !!q.refit && !!cam && !!box && !inPicture(movedBox(box, minus({ x: 0, y: 0, z: 0 }, d)), cam)
  }
  const cam = viewer.getCameraViewpoint()
  let boxes = parts.flatMap((p, i) => (p.box ? [movedBox(p.box, minus(off.get(q.models[i].modelId)!, look))] : []))
  const away = new Set<number>()
  if (q.around && boxes.length) {
    const [x, y, z] = q.around.at, c = minus(fromIfcAxes({ x, y, z }), look),
      // A thin profile in a long wall: as near as the smaller one needs.
      r = Math.min(q.around.reach, Math.max(CLOSEST, Math.min(...boxes.map(long)))), near = { min: minus(c, { x: r, y: r, z: r }), max: plus(c, { x: r, y: r, z: r }) }
    const cut = (b: Box): Box => ({ min: { x: Math.max(b.min.x, near.min.x), y: Math.max(b.min.y, near.min.y), z: Math.max(b.min.z, near.min.z) }, max: { x: Math.min(b.max.x, near.max.x), y: Math.min(b.max.y, near.max.y), z: Math.min(b.max.z, near.max.z) } })
    const some = (b: Box): boolean => b.min.x <= b.max.x && b.min.y <= b.max.y && b.min.z <= b.max.z
    parts.forEach((p, i) => { if (p.box && !some(cut(movedBox(p.box, minus(off.get(q.models[i].modelId)!, look))))) away.add(i) })
    const seen = boxes.map(cut).filter(some)
    // An element that is not near the point at all is not where the crossing was measured: then all of them.
    if (seen.length === boxes.length) boxes = seen
  }
  if (go && cam && boxes.length) {
    const of = (f: (...n: number[]) => number, k: 'min' | 'max'): Vec3Like => ({ x: f(...boxes.map((b) => b[k].x)), y: f(...boxes.map((b) => b[k].y)), z: f(...boxes.map((b) => b[k].z)) })
    viewer.applySectionPlanes([])
    const box = { min: of(Math.min, 'min'), max: of(Math.max, 'max') }
    // Always the building of the first model, or the two versions could be seen from different corners.
    const b = finder.getModelBounds(q.models[0].modelId), half = b && { x: b.size.x / 2, y: b.size.y / 2, z: b.size.z / 2 }
    const building = b && half ? movedBox({ min: minus(b.center, half), max: plus(b.center, half) }, minus(off.get(q.models[0].modelId)!, look)) : null
    const pose = fitPose(atLeast(box), viewTowards(box, building), cam.fovDeg, cam.aspect ?? 1.6, q.around ? FILL_AROUND : fillOf(box, building))
    finder.setCameraLookAt(pose.position, pose.target, false)
  }

  // Rooms start hidden: one that is asked for has to show.
  for (const [i, m] of q.models.entries()) if ((q.around || m.modelId === q.look) && parts[i].ids.length) await (finder.getFragmentsModel(m.modelId) as Parts)?.setVisible(parts[i].ids, true)
  // A fixing inside a wall is not seen through the wall: the smaller of the two is drawn over it.
  const bulk = parts.map((p) => (p.box ? long(p.box) : 0)), small = q.around && bulk.length === 2 && bulk[0] > 0 && bulk[1] > 0 && Math.max(...bulk) > 1.5 * Math.min(...bulk) ? (bulk[0] <= bulk[1] ? 0 : 1) : -1
  // Faded too where the element is missing: the place where it was is the answer.
  await finder.setSpotlight(parts.some((p) => p.ids.length) ? q.models.map((m, i) => ({ modelId: m.modelId, ids: parts[i].ids, ...(m.color ? { color: m.color } : {}), ...(i === small ? { through: true } : {}) })) : null)
  for (const id of q.around ? new Set(q.models.map((m) => m.modelId)) : [q.look]) await finder.waitForModelIdle(id, 8000)
  return { models: parts.map((p, i) => ({ modelId: q.models[i].modelId, found: p.found, of: p.of, drawn: !!p.box, ...(away.has(i) ? { away: true } : {}) })) }
}
