// A BCF viewpoint in and out of the embedded viewer, for a host page that keeps
// the issues. Positions travel in the file's REAL coordinates (scene axes): the
// datum a model with map coordinates is drawn with belongs to this scene only.

import type { ViewerAPI } from './viewer'
import type { BcfViewpoint, Vec3Like, ViewerHandle } from '../types'
import { fitPose, PRESET_VIEW, type FitView } from './camera-framing'
import { clippingPlanesFromCuts, currentSceneDatum, cutsFromClippingPlanes, sceneUpFor, shiftViewpoint } from './bcf-viewpoint'
import { fromIfcAxes } from './measure/measure-math'
import { modelRegistry } from './model-registry'

export type Cam = Pick<ViewerHandle, 'getCameraViewpoint' | 'setCameraViewpoint' | 'getSectionPlanes' | 'applySectionPlanes' | 'takeSnapshot'>
type Finder = Pick<ViewerAPI, 'findElements' | 'clearSelection' | 'setSpotlight' | 'getElementsBox' | 'setCameraLookAt'> & Partial<Pick<ViewerAPI, 'getFragmentsModel' | 'getModelBounds'>>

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

/** What the view of before had hidden and was seen until then: rooms and openings are hidden by themselves and stay so. */
const hid = new Map<string, number[]>()

/** Hides what the view hides (or all but what it shows), in every model, and gives back what the one of before had taken away. */
async function hideAs(finder: Finder, seen: BcfViewpoint['seen']): Promise<void> {
  const model = (id: string): Parts => (finder.getFragmentsModel?.(id) ?? null) as Parts
  for (const [id, ids] of hid) await model(id)?.setVisible(ids, true).catch(() => undefined)
  hid.clear()
  // «Nothing is seen» and no list: a file that left the field empty, and not a view of nothing.
  if (!seen?.except.length) return
  const hits = await finder.findElements({ globalId: seen.except, limit: seen.except.length })
  // It shows only elements that are in none of these models: hiding everything would say nothing.
  if (!hits.length) return
  for (const id of modelRegistry.ids()) {
    const m = model(id), mine = hits.filter((h) => h.modelId === id).map((h) => h.expressId)
    if (!m?.getItemsByVisibility || (seen.all && !mine.length)) continue
    // A stair or a curtain wall has its shape in its parts.
    const named = new Set([...mine, ...(mine.length ? await m.getItemsChildren(mine).catch(() => []) : [])])
    const go = (await m.getItemsByVisibility(true)).filter((x) => named.has(x) === seen.all)
    if (go.length) { await m.setVisible(go, false); hid.set(id, go) }
  }
}

/** Past here the viewer draws nothing (its far plane): the camera of another place, or of other coordinates than the ones of this file. */
function outOfSight(finder: Finder, at: Vec3Like): boolean {
  const l = modelRegistry.ids().flatMap((id) => finder.getModelBounds?.(id) ?? [])
  return l.length > 0 && l.every((b) => { const size = Math.hypot(b.size.x, b.size.y, b.size.z); return Math.hypot(b.center.x - at.x, b.center.y - at.y, b.center.z - at.z) - size / 2 > Math.max(1000, size * 50) })
}

/** Flies to a viewpoint, or to its elements when it has no camera, paints them, and says how many of them this model has.
 *  `total` is there when the issue has more elements than it looks for; `away` when its camera is so far that nothing would be seen. */
export async function showViewpoint(viewer: Cam, finder: Finder, vp: BcfViewpoint): Promise<{ found: number; of: number; total?: number; away?: true }> {
  const all = [...new Set(vp.componentGuids ?? [])], guids = all.slice(0, MAX_SHOWN)
  const hits = guids.length ? await finder.findElements({ globalId: guids, limit: guids.length }) : []
  const byModel = new Map<string, number[]>()
  for (const h of hits) byModel.set(h.modelId, [...(byModel.get(h.modelId) ?? []), h.expressId])
  finder.clearSelection()
  await hideAs(finder, vp.seen)
  const v = vp.cameraPosition && vp.cameraDirection ? shiftViewpoint(vp, currentSceneDatum()) : null, away = !!v && outOfSight(finder, v.cameraPosition!)
  if (v && !away) {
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
  return { found: hits.length, of: guids.length, ...(all.length > guids.length ? { total: all.length } : {}), ...(away ? { away: true as const } : {}) }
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
  /** With `around`: the other ones of the same decision, in the same colour and fainter. */
  more?: string[]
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
   * Two elements that cross, seen at once: the camera goes to where they meet, on the
   * side from which both are seen (./crossing). `at`: metres, IFC axes, in the file's
   * own coordinates; `reach`: further from it than this, metres, it is not where it was measured.
   */
  around?: { at: readonly [number, number, number]; reach: number }
  /**
   * With `around`: the same two as they are in another version, open and not on show. `stand`: the place to
   * look from is chosen with them, where they do cross, so that both versions are seen from the same one.
   */
  other?: { models: ModelTarget[]; stand?: boolean }
  /** With `around`: only makes it ready, nothing moves. */
  prepare?: boolean
  /** The rest of the building for a light page or for a dark one. Without it, as always. */
  theme?: 'light' | 'dark'
  /** Nothing painted and nothing else: the next one is not ready, and this one is not it. */
  wipe?: boolean
}
/** `drawn` is false when none of the elements found has a shape. */
export interface FoundInModel { modelId: string; found: number; of: number; drawn: boolean; /** With `around`: it is drawn, but not there. Its model is out of place in the scene. */ away?: boolean }

export type AcrossFinder = Finder & Pick<ViewerAPI, 'getModelBounds' | 'getModelCoordination' | 'getFragmentsModel' | 'waitForModelIdle' | 'drawingHost'>
type Box = { min: Vec3Like; max: Vec3Like }
/** What is needed of the fragments model, which the viewer hands out untyped. */
type Parts = { getItemsByVisibility?(visible: boolean): Promise<number[]>; getItemsChildren(ids: number[]): Promise<number[]>; setVisible(ids: number[], visible: boolean): Promise<void>; setLodMode?(mode: number): Promise<void> } | null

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

/** LodMode.ALL_GEOMETRY of the library, which this file does not load. */
const WHOLE_SHAPES = 2
/** Share of the picture for the elements: the rest is what tells where they are. */
const FILL_ACROSS = 0.32
/** Elements all over the building have nothing around them to show: they fill the picture as the building would. */
const FILL_WHOLE = 0.85
export const longSide = (b: Box): number => Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)
/** Metres: what is this long is seen whole. A mark at the origin, 75 m from the building, makes the building look much bigger than it is. */
const WHOLE = 60
export const fillOf = (box: Box, building: Box | null): number => Math.min(FILL_WHOLE, Math.max(FILL_ACROSS, (FILL_WHOLE * longSide(box)) / WHOLE, building && longSide(building) > 0 ? (FILL_WHOLE * longSide(box)) / longSide(building) : 0))
/** In a small building, a piece that shows well with all of it in sight is seen like that: going nearer only cuts the building. */
export function framed(box: Box, building: Box | null): { box: Box; fill: number } {
  if (!building || longSide(building) > WHOLE || FILL_WHOLE * longSide(box) < FILL_ACROSS * longSide(building)) return { box, fill: fillOf(box, building) }
  const of = (f: (a: number, b: number) => number, k: 'min' | 'max'): Vec3Like => ({ x: f(box[k].x, building[k].x), y: f(box[k].y, building[k].y), z: f(box[k].z, building[k].z) })
  return { box: { min: of(Math.min, 'min'), max: of(Math.max, 'max') }, fill: FILL_WHOLE }
}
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

export function atLeast(b: Box): Box {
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
  const crossing = q.around || q.theme || q.wipe ? await import('./crossing/show') : null
  if (crossing && q.around) return crossing.showCrossing(viewer, finder, q)
  crossing?.hideCrossing(finder)
  if (q.wipe) { await finder.setSpotlight([]); return { models: [] } }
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
  const boxes = parts.flatMap((p, i) => (p.box ? [movedBox(p.box, minus(off.get(q.models[i].modelId)!, look))] : []))
  if (go && cam && boxes.length) {
    const of = (f: (...n: number[]) => number, k: 'min' | 'max'): Vec3Like => ({ x: f(...boxes.map((b) => b[k].x)), y: f(...boxes.map((b) => b[k].y)), z: f(...boxes.map((b) => b[k].z)) })
    viewer.applySectionPlanes([])
    const box = { min: of(Math.min, 'min'), max: of(Math.max, 'max') }
    // Always the building of the first model, or the two versions could be seen from different corners.
    const b = finder.getModelBounds(q.models[0].modelId), half = b && { x: b.size.x / 2, y: b.size.y / 2, z: b.size.z / 2 }
    const building = b && half ? movedBox({ min: minus(b.center, half), max: plus(b.center, half) }, minus(off.get(q.models[0].modelId)!, look)) : null
    const seen = framed(box, building), pose = fitPose(atLeast(seen.box), viewTowards(box, building), cam.fovDeg, cam.aspect ?? 1.6, seen.fill)
    finder.setCameraLookAt(pose.position, pose.target, false)
  }

  // Rooms start hidden: one that is asked for has to show.
  for (const [i, m] of q.models.entries()) if (m.modelId === q.look && parts[i].ids.length) await (finder.getFragmentsModel(m.modelId) as Parts)?.setVisible(parts[i].ids, true)
  // Faded too where the element is missing: the place where it was is the answer.
  await finder.setSpotlight(parts.some((p) => p.ids.length) ? q.models.map((m, i) => ({ modelId: m.modelId, ids: parts[i].ids, ...(m.color ? { color: m.color } : {}) })) : null)
  if (q.theme) {
    // From afar the library draws a small piece as a line, and a line does not take the colour: 228 beams marked, and none seen.
    for (const [i, m] of q.models.entries()) if (parts[i].ids.length) await (finder.getFragmentsModel(m.modelId) as Parts)?.setLodMode?.(WHOLE_SHAPES).catch(() => undefined)
    ;(await import('./crossing/layer')).dress(finder, q.theme)
  }
  await finder.waitForModelIdle(q.look, 8000)
  return { models: parts.map((p, i) => ({ modelId: q.models[i].modelId, found: p.found, of: p.of, drawn: !!p.box })) }
}

/** A picture on paper, light also when the page is dark, once what is in sight has arrived. */
export async function takeOnPaper(v: ViewerAPI, paper: string, models: readonly string[]): Promise<string> {
  const { scene } = v.drawingHost(), { dressed, dress } = await import('./crossing/layer'), was = dressed(v)
  for (const m of models) await v.waitForModelIdle(m, 8000)
  if (was !== 'dark') return v.takeSnapshot()
  const { Color } = await import('three'), back = scene.background
  scene.background = new Color(paper); dress(v, 'light')
  // In one go: what the person looks at does not blink.
  try { return v.takeSnapshot() } finally { scene.background = back; dress(v, 'dark') }
}
