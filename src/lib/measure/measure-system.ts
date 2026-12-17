// ─── measure-system ───────────────────────────────────────────────────────────
// The measurement engine: tool state, the measurement being drawn, the finished
// measurements and everything they draw in the scene.
//
// WHAT THE OLD TOOLS LACKED, and what this is organised around:
//
//   SEE WHAT YOU WILL GET. Every pointer move re-picks with snapping and draws
//   the measurement as it would be if you clicked now — the rubber band, its
//   live value, the edge or face it locked onto. A click then commits exactly
//   that; it does not pick again unless the view changed in between.
//
//   ONE STEP AT A TIME. The engine publishes which step it is waiting for
//   ("second point", "the vertex of the angle", "a face") and the panel turns
//   it into an instruction. Nobody should have to guess that an area is closed
//   with Enter.
//
//   MEASUREMENTS ARE THINGS. Each has a stable id, a name, a visibility and a
//   selection state; it can be focused, renamed, copied or deleted on its own —
//   from the list or from the label in the scene. The old list identified them
//   by their position in a Set, so deleting one renumbered the rest.
//
// The engine knows nothing about React or i18n: the panel reads snapshots
// (useSyncExternalStore) and hover state on a second, faster channel.

import * as THREE from 'three'
import './measure.css'
import type { ScenePicker, PickResult, PickOptions } from './picker'
import { Stroke, Segments, Dots, Fill, Label, RestBatch, OVERLAY_COLORS, paintLabel } from './overlay'
import { declutter, tagSize } from './declutter'
import { autoFinishes, layoutDimension, minPoints, type DimensionLayout, type DimensionTag } from './dimension-math'
import { checkItem, volumeOf } from './checks'
import { minDistance } from './clearance-math'
import type { SavedMeasurement } from './measure-file'
import * as M from './measure-math'
import { createTaskQueue } from './async'
import { createHistory } from './history'
import { gripAt, GRIP_PX, GRIP_TOUCH_PX, movePoint } from './grips'
import { HOLD_MS, TOUCH_SLOP_PX } from './touch-gesture'
import {
  DEFAULT_MEASURE_SETTINGS,
  type AreaMode, type DistanceMode, type IfcAxis, type MeasureHover, type MeasureItem,
  type MeasureKind, type MeasureSettings, type MeasureSnapshot, type MeasureStep, type MeasureTool,
  type Vec3, type SnapKind, type DistanceItem, type DimensionItem, type DimensionMode, type MeasureNotice, type Anchor, type GeoPoint, type RouteMode, type RoutePlan, type PathItem,
} from './measure-types'

export interface MeasureSystemDeps {
  scene: THREE.Scene
  canvas: HTMLCanvasElement
  getCamera(): THREE.Camera
  picker: ScenePicker
  /** A scene point in the IFC coordinates of the model it lies on. */
  toModelCoordinates(point: THREE.Vector3, modelId: string | null): { coords: Vec3; frame: 'model' | 'scene' }
  /** Fly the camera to a box. */
  frameBox(box: THREE.Box3): void
  /** File name of a model, for the anchors of a measurement. */
  modelName?(modelId: string): string
  /** Latitude, longitude and elevation of a scene point when a map is placed. */
  geoOf?(p: THREE.Vector3, onTerrain: boolean): GeoPoint | null
  /** Find a route (lib/route/route-service); a string says why there is none. */
  planRoute?(req: { from: Vec3; to: Vec3; fromAnchor: Anchor | null; toAnchor: Anchor | null; mode: RouteMode }): Promise<RoutePlan | string>
  /** Client coordinates the pointer is aiming at (canvas centre under pointer lock). */
  aim(e: { clientX: number; clientY: number }): { x: number; y: number }
  /** Where presses are caught before the camera controls (grips). Without it, no grips. */
  container?: HTMLElement
  /** Called right after each render, while the canvas still holds the frame (the touch loupe). */
  onFrame?(listener: () => void): () => void
  /** Turn the camera controls off while a grip is dragged. */
  setControlsEnabled?(enabled: boolean): void
  /** A finger's press on a grip became a drag: it is no longer a tap or an aim. */
  onGripStart?(): void
}

export interface MeasureSystem {
  getSnapshot(): MeasureSnapshot
  subscribe(listener: () => void): () => void
  getHover(): MeasureHover | null
  subscribeHover(listener: () => void): () => void

  setTool(tool: MeasureTool): void
  isActive(): boolean
  setDistanceMode(mode: DistanceMode): void
  setAreaMode(mode: AreaMode): void
  setDimensionMode(mode: DimensionMode): void
  setSettings(patch: Partial<MeasureSettings>): void
  setStrings(strings: { deleteTitle: string }): void

  pointerMove(e: PointerEvent): void
  pointerLeave(): void
  /** A finger is held on the canvas, aiming (null: it lifted). Previews like a hover. */
  aimTouch(e: { clientX: number; clientY: number } | null): void
  /** Where that finger is, in client pixels. Published on the hover channel. */
  getTouchAim(): { x: number; y: number } | null
  /** Run after each render, while the canvas can be copied. Returns the unsubscribe. */
  onFrame(listener: () => void): () => void
  click(e: MouseEvent): void
  /** True when the double-click was consumed by the active tool. */
  doubleClick(e: MouseEvent): boolean
  /** True when the key was consumed. */
  keyDown(e: KeyboardEvent): boolean
  keyUp(e: KeyboardEvent): void
  /** The camera moved: re-project what the HUD shows. */
  cameraChanged(): void

  finishDraft(): void
  undoLastPoint(): void
  cancelDraft(): void

  select(id: string | null): void
  setHighlighted(id: string | null): void
  remove(id: string): void
  removeLast(): void
  clear(): void
  setVisible(id: string, visible: boolean): void
  setAllVisible(visible: boolean): void
  rename(id: string, name: string | null): void
  /** Attach a requirement, an extrusion height or a note to an item (null clears). */
  annotate(id: string, patch: Partial<Pick<MeasureItem, 'requirement' | 'extrusion' | 'note'>>): void
  /** Travel mode for routes; with an id, recompute that route in the mode. */
  setRouteMode(mode: RouteMode, id?: string): void
  /**
   * Add saved measurements back (from a file or the last session). Values are
   * recomputed from the points. `replace` clears the list first. Returns how
   * many were added.
   */
  restore(saved: readonly SavedMeasurement[], options?: { replace?: boolean }): number
  focus(id: string): void
  /**
   * Paint every visible measurement label into a 2D canvas that holds the
   * rendered frame (width × height px, `s` px per CSS px). False when there
   * was nothing to paint, so a caller can keep the plain frame.
   */
  paintLabels(ctx: CanvasRenderingContext2D, width: number, height: number, s: number): boolean
  /** Hide the whole overlay for one render (a clean presentation image). Returns the undo. */
  hideForCapture(): () => void
  /** Undo / redo the last change to the list: an added, moved, edited or deleted measurement, or a cleared list. */
  undo(): boolean
  redo(): boolean
  /** A grip of the selected measurement is being dragged. */
  isDraggingGrip(): boolean
  dispose(): void
}

// ── Visuals of one finished measurement ──────────────────────────────────────

interface ItemVisuals {
  group: THREE.Group
  strokes: Stroke[]
  dots: Dots
  fill: Fill | null
  label: Label
  /** Axis legs of a distance, or segment tags of a path — drawn when selected. */
  extras: { strokes: Stroke[]; labels: Label[] } | null
  /** Dimensions: every stroke of the annotation, and the value tags besides the headline. */
  segs: Segments | null
  tags: Label[]
}

interface Entry {
  item: MeasureItem
  visuals: ItemVisuals
}

const KIND_COLOR: Record<MeasureKind, number> = {
  distance: OVERLAY_COLORS.distance,
  path: OVERLAY_COLORS.path,
  area: OVERLAY_COLORS.area,
  angle: OVERLAY_COLORS.angle,
  point: OVERLAY_COLORS.point,
  dimension: OVERLAY_COLORS.dimension,
}
const AXIS_COLOR: Record<IfcAxis, number> = { x: OVERLAY_COLORS.axisX, y: OVERLAY_COLORS.axisY, z: OVERLAY_COLORS.axisZ }

const v3 = (p: Vec3): THREE.Vector3 => new THREE.Vector3(p.x, p.y, p.z)
const plain = (p: THREE.Vector3): Vec3 => ({ x: p.x, y: p.y, z: p.z })

/** Pixels within which a click on the first vertex closes an area. */
const CLOSE_PX = 12
/** How near the cursor must be to the foot of a perpendicular for PER to take it. */
const PERP_PX = 12
/** A second click this close to the previous point is the second half of a double-click. */
const DUPLICATE_PX = 4

let idCounter = 0
const nextId = (): string => `m${Date.now().toString(36)}${(idCounter++).toString(36)}`

export function createMeasureSystem(deps: MeasureSystemDeps): MeasureSystem {
  const root = new THREE.Group()
  root.name = 'measure-overlay'
  deps.scene.add(root)

  let tool: MeasureTool = 'none'
  let distanceMode: DistanceMode = 'point'
  let areaMode: AreaMode = 'polygon'
  let dimensionMode: DimensionMode = 'aligned'
  let settings: MeasureSettings = { ...DEFAULT_MEASURE_SETTINGS }
  let deleteTitle = 'Delete'
  const entries = new Map<string, Entry>()
  const seq: Record<MeasureKind, number> = { distance: 0, path: 0, area: 0, angle: 0, point: 0, dimension: 0 }
  let selectedId: string | null = null
  let highlightedId: string | null = null
  /** The list before each change. Items are never mutated in place, so a step is just the array. */
  const history = createHistory<readonly MeasureItem[]>(60)
  const listNow = (): MeasureItem[] => [...entries.values()].map((e) => e.item)
  /** Call before changing the list. `key` joins repeats of one edit (typing a note) into one step. */
  const remember = (key?: string): void => { if (!batching) history.push(listNow(), key) }
  /** Many items at once (a file, the last session): draw and publish once at the end, not per item. */
  let batching = false

  // ── Draft ────────────────────────────────────────────────────────────────────
  const draft = {
    points: [] as THREE.Vector3[],
    /** Perpendicular mode: the reference face's plane. */
    plane: null as { point: THREE.Vector3; normal: THREE.Vector3; face: THREE.Vector3[] | null } | null,
    /** Between-elements mode: the first element clicked. */
    element: null as { modelId: string | null; localId: number | null; mapId: string | null; anchor: Anchor | null; point: THREE.Vector3 } | null,
    /** Anchors of the points placed so far (parallel to `points`). */
    anchors: [] as (Anchor | null)[],
  }
  let notice: MeasureNotice | null = null
  let busy = false
  let routeMode: RouteMode = 'foot'

  interface HoverState {
    pick: PickResult
    /** The point a click would place (after axis lock / closing). */
    point: THREE.Vector3
    axis: IfcAxis | null
    closing: boolean
    /** What the point locked onto when it is not what the picker found (perpendicular). */
    snap: SnapKind | null
    /** Polar tracking angle, when the point was pulled onto one. */
    polarDeg: number | null
    cursor: { x: number; y: number }
    camera: string
  }
  let hover: HoverState | null = null
  let lastPick: { pick: PickResult; cursor: { x: number; y: number }; camera: string } | null = null
  let hudHover: MeasureHover | null = null
  let shiftDown = false
  let touchAim: { x: number; y: number } | null = null

  // Draft visuals: placed polyline, rubber band, dots, area fill, angle arc,
  // axis guide, snapped edge and hovered face.
  const draftStroke = new Stroke({ color: OVERLAY_COLORS.distance, width: 2.5 })
  const rubber = new Stroke({ color: OVERLAY_COLORS.preview, width: 2, dashed: true })
  const draftDots = new Dots(OVERLAY_COLORS.distance, 9)
  const draftDims = new Segments({ color: OVERLAY_COLORS.dimension, width: 1.6, ghost: false })
  const draftFill = new Fill(OVERLAY_COLORS.area, 0.16)
  const draftArc = new Stroke({ color: OVERLAY_COLORS.angle, width: 2, ghost: false })
  const edgeHighlight = new Stroke({ color: OVERLAY_COLORS.highlight, width: 3.5, ghost: false })
  const faceFill = new Fill(OVERLAY_COLORS.highlight, 0.14)
  const faceOutline = new Stroke({ color: OVERLAY_COLORS.highlight, width: 2, ghost: false, closed: true })
  const planeFill = new Fill(OVERLAY_COLORS.highlight, 0.1)
  const planeOutline = new Stroke({ color: OVERLAY_COLORS.highlight, width: 1.5, ghost: false, closed: true, dashed: true })
  const draftGroup = new THREE.Group()
  draftGroup.name = 'measure-draft'
  for (const o of [draftFill, faceFill, planeFill, draftStroke, rubber, draftArc, edgeHighlight, faceOutline, planeOutline, draftDims, draftDots]) {
    draftGroup.add(o.object)
  }
  root.add(draftGroup)

  // ── Subscriptions ────────────────────────────────────────────────────────────
  const listeners = new Set<() => void>()
  const hoverListeners = new Set<() => void>()
  let snapshot: MeasureSnapshot = buildSnapshot()

  function buildSnapshot(): MeasureSnapshot {
    return {
      tool,
      distanceMode,
      areaMode,
      dimensionMode,
      step: currentStep(),
      draftPoints: draft.points.length,
      canFinish: canFinish(),
      items: [...entries.values()].map((e) => e.item),
      selectedId,
      settings,
      notice,
      busy,
      routeMode,
    }
  }

  function emit(): void {
    snapshot = buildSnapshot()
    for (const l of listeners) { try { l() } catch { /* a broken listener must not stop the rest */ } }
  }

  function emitHover(): void {
    for (const l of hoverListeners) { try { l() } catch { /* ok */ } }
  }

  function currentStep(): MeasureStep {
    const n = draft.points.length
    switch (tool) {
      case 'none': return 'idle'
      case 'point': return 'first-point'
      case 'distance':
        if (distanceMode === 'perpendicular') return draft.plane ? 'perpendicular-target' : 'pick-plane-face'
        if (distanceMode === 'elements') return draft.element ? 'element-b' : 'element-a'
        if (distanceMode === 'headroom') return 'headroom-point'
        if (distanceMode === 'route') return n === 0 ? 'route-start' : 'route-end'
        return n === 0 ? 'first-point' : 'second-point'
      case 'path': return n === 0 ? 'first-point' : 'next-point'
      case 'area':
        if (areaMode === 'face') return 'pick-face'
        return n === 0 ? 'first-point' : 'next-point'
      case 'angle': return n === 0 ? 'first-point' : n === 1 ? 'angle-vertex' : 'angle-end'
      case 'dimension':
        if (n === 0) return 'first-point'
        return dimensionMode === 'aligned' ? 'second-point' : 'next-point'
    }
  }

  function canFinish(): boolean {
    if (tool === 'path') return draft.points.length >= 2
    if (tool === 'area' && areaMode === 'polygon') return draft.points.length >= 3
    if (tool === 'dimension') return !autoFinishes(dimensionMode, 99) && draft.points.length >= minPoints(dimensionMode)
    return false
  }

  // ── Camera signature: a hover taken before the view changed is stale ────────
  function cameraSignature(): string {
    const c = deps.getCamera()
    c.updateMatrixWorld()
    const e = c.matrixWorld.elements
    const proj = c.projectionMatrix.elements
    return `${e[12].toFixed(4)},${e[13].toFixed(4)},${e[14].toFixed(4)},${e[8].toFixed(4)},${e[9].toFixed(4)},${e[10].toFixed(4)},${proj[0].toFixed(5)},${proj[5].toFixed(5)}`
  }

  // ── Picking ──────────────────────────────────────────────────────────────────

  function pickOptions(): PickOptions {
    if (tool === 'area' && areaMode === 'face') return { snaps: null, wantFace: true }
    if (tool === 'distance' && distanceMode === 'perpendicular' && !draft.plane) return { snaps: null, wantFace: true }
    // Gap and headroom start from a surface, not from a snapped vertex.
    if (tool === 'distance' && (distanceMode === 'elements' || distanceMode === 'headroom' || distanceMode === 'route')) return { snaps: null }
    return { snaps: settings.snaps }
  }

  let picking = false
  let pickQueued = false
  let pointer: { x: number; y: number } | null = null

  function schedulePick(): void {
    if (picking) { pickQueued = true; return }
    const at = pointer
    if (!at) return
    picking = true
    const toolAtStart = tool
    void deps.picker.pick(at.x, at.y, pickOptions()).then((result) => {
      picking = false
      if (tool !== toolAtStart || tool === 'none') return
      // Only the latest cursor position matters; an older answer is dropped
      // unless it is all we have.
      if (!pickQueued || !pointer || (pointer.x === at.x && pointer.y === at.y)) {
        lastPick = result ? { pick: result, cursor: at, camera: cameraSignature() } : null
        applyHover()
      }
      if (pickQueued) { pickQueued = false; schedulePick() }
    }, () => { picking = false })
  }

  /** Derive what a click would place from the last pick and the modifiers. */
  function applyHover(): void {
    if (!lastPick || tool === 'none') {
      hover = null
      renderDraft()
      publishHud()
      return
    }
    const { pick, cursor } = lastPick
    let point = pick.point.clone()
    let axis: IfcAxis | null = null
    let closing = false
    const anchor = draft.points[draft.points.length - 1]
    const lockable = tool === 'distance' ? distanceMode === 'point' : tool === 'path' || tool === 'area' && areaMode === 'polygon' || tool === 'angle' || tool === 'dimension'
    let snap: SnapKind | null = null
    let polarDeg: number | null = null
    if (anchor && shiftDown && lockable) {
      const locked = M.lockToAxis(anchor, point)
      point = v3(locked.point)
      axis = locked.axis
    } else if (anchor && lockable) {
      // Perpendicular (PER): over an edge, the foot of the perpendicular from
      // the last point, when the cursor is near it — the shortest distance to a
      // wall line, square to it.
      const foot = pick.edge && settings.snaps.edge ? M.perpendicularOnSegment(plain(anchor), plain(pick.edge[0]), plain(pick.edge[1])) : null
      const footPx = foot ? deps.picker.project(v3(foot)) : null
      if (foot && footPx && Math.hypot(footPx.x - cursor.x, footPx.y - cursor.y) <= PERP_PX) {
        point = v3(foot)
        snap = 'perpendicular'
      } else if (settings.polar && pick.kind !== 'vertex' && pick.kind !== 'midpoint') {
        // Polar tracking attracts toward 15° rays in plan; a real snap wins.
        const tracked = M.polarTrack(plain(anchor), plain(point))
        if (tracked) { point = v3(tracked.point); polarDeg = tracked.angleDeg }
      }
    }
    if (tool === 'area' && areaMode === 'polygon' && draft.points.length >= 3) {
      const first = deps.picker.project(draft.points[0])
      if (first && Math.hypot(first.x - cursor.x, first.y - cursor.y) <= CLOSE_PX) {
        closing = true
        point = draft.points[0].clone()
        axis = null
        snap = null
        polarDeg = null
      }
    }
    hover = { pick, point, axis, closing, snap, polarDeg, cursor, camera: lastPick.camera }
    renderDraft()
    publishHud()
  }

  function liveValue(): MeasureHover['live'] {
    if (!hover) return null
    const p = hover.point
    const n = draft.points.length
    switch (tool) {
      case 'distance':
        if (distanceMode === 'perpendicular') {
          if (!draft.plane) return null
          return { kind: 'length', value: Math.abs(p.clone().sub(draft.plane.point).dot(draft.plane.normal)) }
        }
        return n === 1 ? { kind: 'length', value: draft.points[0].distanceTo(p) } : null
      case 'path':
        if (n === 0) return null
        return { kind: 'length', value: M.pathLength([...draft.points, p]).total }
      case 'area':
        if (areaMode === 'face') {
          const face = hover.pick.face
          return face && face.length >= 3 ? { kind: 'area', value: M.polygonArea(face) } : null
        }
        if (n < 2) return n === 1 ? { kind: 'length', value: draft.points[0].distanceTo(p) } : null
        return { kind: 'area', value: M.polygonArea(hover.closing ? draft.points : [...draft.points, p]) }
      case 'angle':
        return n === 2 ? { kind: 'angle', value: M.angleAt(draft.points[0], draft.points[1], p) } : null
      case 'dimension': {
        const d = layoutDimension(dimensionMode, [...draft.points, p].map(plain), { toward: facingFrom(draft.points[0] ?? p), terminator: settings.dimTerminator })
        return d ? { kind: 'length', value: Math.abs(d.value) } : null
      }
      default:
        return null
    }
  }

  function publishHud(): void {
    if (!hover || tool === 'none') {
      if (hudHover !== null) { hudHover = null; emitHover() }
      return
    }
    const screen = deps.picker.project(hover.point)
    if (!screen) {
      if (hudHover !== null) { hudHover = null; emitHover() }
      return
    }
    hudHover = {
      clientX: screen.x,
      clientY: screen.y,
      kind: hover.closing ? 'vertex' : hover.snap ?? hover.pick.kind,
      polarDeg: hover.polarDeg,
      axis: hover.axis,
      live: liveValue(),
      closing: hover.closing,
    }
    emitHover()
  }

  // ── Draft rendering ──────────────────────────────────────────────────────────

  function toolColor(): number {
    if (tool === 'none') return OVERLAY_COLORS.distance
    return KIND_COLOR[tool]
  }

  function hideDraft(): void {
    for (const o of [draftStroke, rubber, draftDots, draftFill, draftArc, edgeHighlight, faceFill, faceOutline, planeFill, planeOutline, draftDims]) {
      o.object.visible = false
    }
  }

  function renderDraft(): void {
    hideDraft()
    if (tool === 'none') return
    const color = toolColor()
    const pts = draft.points
    const h = hover

    draftStroke.setColor(color)
    draftDots.setColor(color)

    // Snap feedback: the edge or face the cursor has locked onto.
    if (h?.pick.edge && (h.pick.kind === 'edge' || h.pick.kind === 'midpoint')) {
      edgeHighlight.setPoints(h.pick.edge)
    }
    const wantsFace = (tool === 'area' && areaMode === 'face') || (tool === 'distance' && distanceMode === 'perpendicular' && !draft.plane)
    if (wantsFace && h?.pick.face && h.pick.face.length >= 3) {
      faceFill.setPolygon(h.pick.face)
      faceOutline.setPoints(h.pick.face)
    }

    // Perpendicular: keep the reference plane on screen while aiming at the target.
    if (tool === 'distance' && distanceMode === 'perpendicular' && draft.plane) {
      const outline = draft.plane.face && draft.plane.face.length >= 3 ? draft.plane.face : null
      if (outline) { planeFill.setPolygon(outline); planeOutline.setPoints(outline) }
      if (h) {
        const foot = v3(M.perpendicularFoot(h.point, draft.plane.point, draft.plane.normal))
        rubber.setColor(color)
        rubber.setDashScale(deps.picker.worldPerPixel(foot))
        rubber.setPoints([foot, h.point])
        draftDots.setPoints([foot, h.point])
      } else {
        draftDots.setPoints([draft.plane.point])
      }
      return
    }

    if (pts.length > 0) {
      draftStroke.setPoints(pts)
      draftDots.setPoints(pts)
    }
    if (h && pts.length > 0) {
      const last = pts[pts.length - 1]
      rubber.setColor(h.axis ? AXIS_COLOR[h.axis] : h.polarDeg !== null ? OVERLAY_COLORS.highlight : OVERLAY_COLORS.preview)
      rubber.setDashScale(deps.picker.worldPerPixel(h.point))
      rubber.setPoints([last, h.point])
      if (tool === 'area' && areaMode === 'polygon' && pts.length >= 2) {
        const poly = h.closing ? pts : [...pts, h.point]
        draftFill.setColor(color)
        draftFill.setPolygon(poly)
      }
      if (tool === 'angle' && pts.length === 2) {
        draftArc.setPoints(arcPoints(pts[0], pts[1], h.point))
      }
      // The dimension as it will be drawn, so its side and offset are chosen
      // before the click, not discovered after it.
      if (tool === 'dimension') {
        const poly = [...pts, h.point]
        const d = layoutDimension(dimensionMode, poly.map(plain), { toward: facingFrom(pts[0]), markSize: markSizeAt(pts[0]), labelSize: labelSizeAt(pts[0]), terminator: settings.dimTerminator })
        if (d) { draftDims.setSegments(d.segments.map(v3)); rubber.object.visible = dimensionMode === 'radius' }
      }
    }
  }

  /** From a point toward the camera: the side a dimension line is drawn on. */
  function facingFrom(p: THREE.Vector3): Vec3 {
    const c = deps.getCamera().position
    return { x: c.x - p.x, y: c.y - p.y, z: c.z - p.z }
  }

  /** A value tag's height on screen (about 22 px), in metres where it is drawn. */
  function labelSizeAt(p: THREE.Vector3): number {
    return deps.picker.worldPerPixel(p) * 22
  }

  /** A level mark a readable size on screen (about 14 px) where it is drawn. */
  function markSizeAt(p: THREE.Vector3): number {
    return Math.max(0.05, deps.picker.worldPerPixel(p) * 14)
  }

  function dimensionLayoutOf(item: DimensionItem): DimensionLayout | null {
    const p0 = v3(item.points[0])
    return layoutDimension(item.mode, item.points, { toward: item.facing ?? facingFrom(p0), markSize: markSizeAt(p0), labelSize: labelSizeAt(p0), terminator: settings.dimTerminator })
  }

  /** Which tag carries the headline (and the select / delete handle). */
  function headlineTag(item: DimensionItem, tags: readonly DimensionTag[]): number {
    if (item.mode === 'chain' || item.mode === 'baseline' || item.mode === 'level' || item.mode === 'ordinate') return tags.length - 1
    return 0
  }

  function tagText(t: DimensionTag): string {
    switch (t.kind) {
      case 'level': return M.formatLevel(t.value, settings)
      case 'radius': return `R ${M.formatLength(t.value, settings)}`
      case 'diameter': return `Ø ${M.formatLength(t.value, settings)}`
      case 'arc': return `⌒ ${M.formatLength(t.value, settings)}`
      case 'note': return '✎'
      case 'angle': return M.formatAngle(t.value, settings)
      case 'ordinate': return `X ${M.formatLevel(t.value, settings)} · Y ${M.formatLevel(t.value2 ?? 0, settings)}`
      default: return M.formatLength(t.value, settings)
    }
  }

  // ── Items ────────────────────────────────────────────────────────────────────

  function arcPoints(a: THREE.Vector3, vertex: THREE.Vector3, c: THREE.Vector3): THREE.Vector3[] {
    const u = a.clone().sub(vertex)
    const w = c.clone().sub(vertex)
    const lu = u.length()
    const lw = w.length()
    if (lu < 1e-9 || lw < 1e-9) return []
    const r = Math.min(lu, lw) * 0.32
    u.normalize(); w.normalize()
    const theta = Math.acos(Math.min(1, Math.max(-1, u.dot(w))))
    let axis = new THREE.Vector3().crossVectors(u, w)
    if (axis.lengthSq() < 1e-12) {
      // Straight angle: any perpendicular will do as the arc's plane.
      axis = Math.abs(u.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(u) : new THREE.Vector3(1, 0, 0).cross(u)
    }
    axis.normalize()
    const out: THREE.Vector3[] = []
    const steps = Math.max(8, Math.ceil(theta / (Math.PI / 48)))
    for (let i = 0; i <= steps; i++) {
      const q = new THREE.Quaternion().setFromAxisAngle(axis, (theta * i) / steps)
      out.push(vertex.clone().add(u.clone().applyQuaternion(q).multiplyScalar(r)))
    }
    return out
  }

  function labelAnchor(item: MeasureItem): THREE.Vector3 {
    const p = item.points.map(v3)
    switch (item.kind) {
      case 'distance':
        return p[0].clone().add(p[1]).multiplyScalar(0.5)
      case 'path': {
        // The middle of the longest leg: the most room for a tag.
        let best = 1
        for (let i = 1; i < p.length; i++) if (p[i].distanceTo(p[i - 1]) > p[best].distanceTo(p[best - 1])) best = i
        return p[best].clone().add(p[best - 1]).multiplyScalar(0.5)
      }
      case 'area': {
        const c = new THREE.Vector3()
        for (const q of p) c.add(q)
        return c.multiplyScalar(1 / p.length)
      }
      case 'angle': {
        const arc = arcPoints(p[0], p[1], p[2])
        return arc.length ? arc[Math.floor(arc.length / 2)].clone().sub(p[1]).multiplyScalar(1.35).add(p[1]) : p[1]
      }
      case 'point':
        return p[0]
      case 'dimension': {
        const d = dimensionLayoutOf(item)
        return d && d.tags.length ? v3(d.tags[headlineTag(item, d.tags)].at) : p[0]
      }
    }
  }

  function labelText(item: MeasureItem): string {
    let text = baseLabelText(item)
    // Text override, as CAD writes it: a note with <> replaces the label, the
    // measured value standing where the <> is ("<> libre" → "1,20 m libre").
    const override = item.note && item.note.includes('<>')
    if (override) text = item.note!.split('<>').join(text)
    // A glyph as well as the colour: red/green alone fails one reader in twelve.
    const check = checkStatus(item)
    if (check) text = text.replace(/^[^\n]*/, (first) => `${first} ${check === 'pass' ? '✓' : '✗'}`)
    if (item.kind === 'area' && item.extrusion) text += `\n${M.formatVolume(volumeOf(item.value, item.extrusion), settings)}`
    // A leader's note IS its label; every other item adds it under the value.
    if (item.note && !override && !(item.kind === 'dimension' && item.mode === 'leader')) text += `\n${item.note.length > 28 ? item.note.slice(0, 27) + '…' : item.note}`
    return text
  }

  function checkStatus(item: MeasureItem): 'pass' | 'fail' | null {
    if (!item.requirement) return null
    const r = checkItem(item, item.requirement, item.kind === 'area' ? item.extrusion ?? null : null)
    return r.status === 'na' ? null : r.status
  }

  function baseLabelText(item: MeasureItem): string {
    switch (item.kind) {
      case 'distance': {
        const mark = item.source === 'headroom' ? '↕ ' : item.source === 'elements' ? (item.clash ? '⚠ ' : '↔ ') : item.perpendicular ? '⊥ ' : ''
        return `${mark}${item.approximate ? '≤ ' : ''}${M.formatLength(item.value, settings)}`
      }
      case 'path':
        if (item.route) {
          const icon = item.route.mode === 'car' ? '🚗' : item.route.mode === 'bike' ? '🚲' : '🚶'
          const km = item.route.metres >= 1000 ? `${M.formatNumber(item.route.metres / 1000, 1, settings.locale)} km` : M.formatLength(item.route.metres, { ...settings, units: settings.units === 'ft' ? 'ft' : 'm', precision: 0 })
          return `${icon} ${M.formatDuration(item.route.seconds)} · ${km}`
        }
        return `Σ ${M.formatLength(item.value, settings)}`
      case 'dimension': {
        const d = dimensionLayoutOf(item)
        if (!d || !d.tags.length) return M.formatItemValue(item, settings)
        if (item.mode === 'leader') return item.note ? item.note : '✎'
        const head = tagText(d.tags[headlineTag(item, d.tags)])
        return item.mode === 'chain' && item.points.length > 2 ? `Σ ${head}` : item.mode === 'baseline' ? `⊢ ${head}` : head
      }
      case 'point':
        return [
          `X ${M.formatCoordinate(item.coords.x, settings)}`,
          `Y ${M.formatCoordinate(item.coords.y, settings)}`,
          `Z ${M.formatCoordinate(item.coords.z, settings)}`,
        ].join('\n')
      default:
        return M.formatItemValue(item, settings)
    }
  }

  function buildVisuals(item: MeasureItem): ItemVisuals {
    const group = new THREE.Group()
    group.name = `measure-${item.id}`
    const color = KIND_COLOR[item.kind]
    const p = item.points.map(v3)
    const strokes: Stroke[] = []
    let fill: Fill | null = null

    if (item.kind === 'distance' || item.kind === 'path') {
      const s = new Stroke({ color, width: 2.5 })
      s.setPoints(p)
      strokes.push(s)
    } else if (item.kind === 'area') {
      fill = new Fill(color, 0.2)
      fill.setPolygon(p)
      group.add(fill.object)
      const s = new Stroke({ color, width: 2.5, closed: true })
      s.setPoints(p)
      strokes.push(s)
    } else if (item.kind === 'angle') {
      const legs = new Stroke({ color, width: 2.5 })
      legs.setPoints([p[0], p[1], p[2]])
      strokes.push(legs)
      const arc = new Stroke({ color, width: 2, ghost: false })
      arc.setPoints(arcPoints(p[0], p[1], p[2]))
      strokes.push(arc)
    }
    let segs: Segments | null = null
    const tags: Label[] = []
    if (item.kind === 'dimension') {
      const d = dimensionLayoutOf(item)
      if (d) {
        segs = new Segments({ color, width: 1.6, ghost: true })
        segs.setSegments(d.segments.map(v3))
        group.add(segs.object)
        const head = headlineTag(item, d.tags)
        d.tags.forEach((t, i) => {
          if (i === head) return
          const l = new Label('dimension', { onClick: () => select(item.id === selectedId ? null : item.id) }, { sub: true })
          l.setText(tagText(t))
          l.setPosition(v3(t.at))
          group.add(l.object)
          tags.push(l)
        })
      }
    }
    for (const s of strokes) group.add(s.object)

    const dots = new Dots(color, item.kind === 'point' ? 11 : 8)
    dots.setPoints(p)
    group.add(dots.object)

    const label = new Label(item.kind, {
      onClick: () => select(item.id === selectedId ? null : item.id),
      onDelete: () => remove(item.id),
      onHover: (on) => setHighlighted(on ? item.id : null),
    }, { deleteTitle })
    if (item.kind === 'point') label.object.center.set(0.5, 1.2)
    label.setText(labelText(item))
    label.setPosition(labelAnchor(item))
    group.add(label.object)

    root.add(group)
    return { group, strokes, dots, fill, label, extras: null, segs, tags }
  }

  /** Axis legs of a distance / segment tags of a path, shown when selected. */
  function buildExtras(item: MeasureItem): ItemVisuals['extras'] {
    const strokes: Stroke[] = []
    const labels: Label[] = []
    if (item.kind === 'distance' && !item.perpendicular) {
      const a = v3(item.points[0])
      const b = v3(item.points[1])
      // X leg (scene x), then IFC Y leg (scene z), then the vertical (scene y).
      const p1 = new THREE.Vector3(b.x, a.y, a.z)
      const p2 = new THREE.Vector3(b.x, a.y, b.z)
      const legs: Array<[IfcAxis, THREE.Vector3, THREE.Vector3, number]> = [
        ['x', a, p1, item.components.dx],
        ['y', p1, p2, item.components.dy],
        ['z', p2, b, item.components.dz],
      ]
      for (const [axis, from, to, value] of legs) {
        // A leg that is nearly the whole distance says the same number twice, one tag over the other.
        if (value < Math.max(1e-4, item.value * 0.005) || value / Math.max(item.value, 1e-9) > 0.95) continue
        const s = new Stroke({ color: AXIS_COLOR[axis], width: 1.5, dashed: true, ghost: false })
        s.setDashScale(deps.picker.worldPerPixel(from.clone().add(to).multiplyScalar(0.5)))
        s.setPoints([from, to])
        strokes.push(s)
        const l = new Label(`axis-${axis}`, {}, { sub: true })
        l.setText(`${axis.toUpperCase()} ${M.formatLength(value, settings)}`)
        l.setPosition(from.clone().add(to).multiplyScalar(0.5))
        labels.push(l)
      }
    } else if (item.kind === 'path' && !item.route && item.points.length > 2) {
      for (let i = 1; i < item.points.length; i++) {
        const l = new Label('path', {}, { sub: true })
        l.setText(M.formatLength(item.segments[i - 1], settings))
        l.setPosition(v3(item.points[i - 1]).add(v3(item.points[i])).multiplyScalar(0.5))
        labels.push(l)
      }
    } else if (item.kind === 'area') {
      const l = new Label('area', {}, { sub: true })
      l.setText(`P ${M.formatLength(item.perimeter, settings)}`)
      const c = labelAnchor(item)
      l.object.center.set(0.5, -0.6)
      l.setPosition(c)
      labels.push(l)
    }
    return strokes.length || labels.length ? { strokes, labels } : null
  }

  function disposeExtras(v: ItemVisuals): void {
    if (!v.extras) return
    for (const s of v.extras.strokes) s.dispose()
    for (const l of v.extras.labels) l.dispose()
    v.extras = null
  }

  // ── At rest ──
  // Everything but the selected and the hovered one is drawn in one go, and tags
  // that would lie on top of each other step aside. Both wait for the end of the
  // current change, so a list of a thousand is worked out once, not a thousand times.
  const rest = new RestBatch()
  root.add(rest.object)
  let restQueued = false
  let disposed = false
  function queueRest(): void {
    if (restQueued) return
    restQueued = true
    queueMicrotask(() => {
      restQueued = false
      if (disposed) return
      rest.begin()
      for (const { item, visuals: v } of entries.values()) {
        const own = item.id === selectedId || item.id === highlightedId || item.id === grip?.id
        for (const o of [...v.strokes, v.dots, ...(v.segs ? [v.segs] : [])]) {
          if (!own && item.visible) o.addTo(rest)
          o.setResting(!own)
        }
      }
      rest.end()
      makeRoom()
    })
  }

  /** Up to this many tags nobody loses one: you can still tell whose is whose. */
  const CROWD = 3
  let roomAt = 0
  let roomTimer: ReturnType<typeof setTimeout> | null = null
  const ndc = new THREE.Vector3()
  function makeRoom(): void {
    roomAt = performance.now()
    const labels: Label[] = []
    const ranks: number[] = []
    for (const { item, visuals: v } of entries.values()) {
      if (!item.visible) continue
      const rank = item.id === selectedId ? 4 : item.id === highlightedId ? 3 : checkStatus(item) === 'fail' ? 2 : 1
      labels.push(v.label); ranks.push(rank)
      for (const l of v.tags) { labels.push(l); ranks.push(rank - 0.5) }
    }
    if (selectedId) asideTags(entries.get(selectedId))
    if (labels.length <= CROWD) { for (const l of labels) l.setCrowded(false); return }
    const camera = deps.getCamera()
    camera.updateMatrixWorld()
    const w = deps.canvas.clientWidth || 1280, h = deps.canvas.clientHeight || 800
    const keep = declutter(labels.map((l, i) => {
      ndc.copy(l.object.position).project(camera)
      const on = Number.isFinite(ndc.x) && Math.abs(ndc.z) <= 1 && Math.abs(ndc.x) < 1.1 && Math.abs(ndc.y) < 1.1
      return { at: on ? { x: ((ndc.x + 1) / 2) * w, y: ((1 - ndc.y) / 2) * h } : null, ...tagSize(l.text), rank: ranks[i], shown: !l.isCrowded }
    }))
    labels.forEach((l, i) => l.setCrowded(!keep[i]))
  }
  /** The tags of the selected one (X, Y, Z, perimeter) keep clear of its headline and of each other. */
  const ASIDE: readonly (readonly [number, number])[] = [[0.5, 0.5], [0.5, -0.4], [0.5, 1.4], [1.15, 0.5], [-0.15, 0.5], [0.5, -1.5], [0.5, 2.5]]
  function asideTags(entry: Entry | undefined): void {
    const tags = entry?.visuals.extras?.labels
    if (!entry || !tags?.length) return
    const boxOf = (l: Label, cx: number, cy: number, size: { w: number; h: number }) => {
      const p = deps.picker.project(l.object.position)
      return p && { x0: p.x - size.w * cx, x1: p.x + size.w * (1 - cx), y0: p.y - size.h * cy, y1: p.y + size.h * (1 - cy) }
    }
    const head = entry.visuals.label
    // The selected tag also carries its × button.
    const size = tagSize(head.text)
    const taken = [boxOf(head, head.object.center.x, head.object.center.y, { w: size.w + 24, h: size.h + 4 })]
    for (const l of tags) {
      const own = tagSize(l.text), sub = { w: own.w - 14, h: own.h - 3 }
      const fits = ASIDE.find(([cx, cy]) => {
        const b = boxOf(l, cx, cy, sub)
        return !b || !taken.some((o) => o && b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)
      }) ?? ASIDE[1]
      l.object.center.set(fits[0], fits[1])
      taken.push(boxOf(l, fits[0], fits[1], sub))
    }
  }

  /** While the view moves: now and then, and once more when it has stopped. */
  function roomSoon(): void {
    if (entries.size === 0 || roomTimer) return
    roomTimer = setTimeout(() => { roomTimer = null; if (!disposed) makeRoom() }, Math.max(0, 140 - (performance.now() - roomAt)))
  }

  // Asked of every drawn frame, not of the mouse: a fit, a tour or a saved view moves the camera too.
  const seen = new THREE.Matrix4()
  const offFrame = deps.onFrame?.(() => {
    if (entries.size === 0) return
    const m = deps.getCamera().matrixWorld
    if (m.equals(seen)) return
    seen.copy(m)
    roomSoon()
  })

  function refreshVisual(entry: Entry): void {
    queueRest()
    const { item, visuals } = entry
    const selected = item.id === selectedId
    const highlighted = item.id === highlightedId
    visuals.group.visible = item.visible
    const width = selected ? 3.5 : highlighted ? 3 : 2.5
    for (const s of visuals.strokes) s.setWidth(width)
    visuals.segs?.setWidth(selected ? 2.4 : highlighted ? 2 : 1.6)
    visuals.dots.setSize(selected ? 10 : item.kind === 'point' ? 11 : 8)
    visuals.fill?.setOpacity(selected ? 0.3 : highlighted ? 0.26 : 0.2)
    visuals.label.setState({ selected, hovered: highlighted })
    visuals.label.setText(labelText(item))
    visuals.label.setCheck(checkStatus(item))
    visuals.label.setDeleteTitle(deleteTitle)

    const wantExtras = item.visible && (selected || (settings.showComponents && item.kind === 'distance'))
    disposeExtras(visuals)
    if (wantExtras) {
      visuals.extras = buildExtras(item)
      for (const s of visuals.extras?.strokes ?? []) visuals.group.add(s.object)
      for (const l of visuals.extras?.labels ?? []) visuals.group.add(l.object)
    }
  }

  function refreshAll(): void {
    for (const e of entries.values()) refreshVisual(e)
  }

  function addItem(item: MeasureItem): void {
    remember()
    const entry: Entry = { item, visuals: buildVisuals(item) }
    entries.set(item.id, entry)
    selectedId = item.id
    if (batching) return
    refreshAll()
    emit()
  }

  function newBase<K extends MeasureKind>(kind: K, points: THREE.Vector3[]) {
    seq[kind] += 1
    return { id: nextId(), seq: seq[kind], name: null, visible: true, points: points.map(plain) }
  }

  function createDistance(a: THREE.Vector3, b: THREE.Vector3, perpendicular: boolean,
    extra: Partial<Pick<DistanceItem, 'source' | 'clash' | 'approximate'>> = {},
    anchors: (Anchor | null)[] | null = null): void {
    const base = newBase('distance', [a, b])
    addItem({
      ...base, kind: 'distance',
      ...(anchors && anchors.some(Boolean) ? { anchors } : {}),
      value: a.distanceTo(b),
      components: M.distanceComponents(plain(a), plain(b)),
      perpendicular,
      ...extra,
    })
  }

  /** Clear height: from the clicked surface to the next one straight above (or below, from a ceiling). */
  async function placeHeadroom(h: HoverState): Promise<void> {
    const n = h.pick.normal
    // Start a centimetre off the face, so a ray along a wall does not graze it.
    const start = h.pick.surfacePoint.clone().addScaledVector(n ?? new THREE.Vector3(0, 1, 0), 0.01)
    const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0)
    busy = true; emit()
    try {
      let lo: THREE.Vector3, hi: THREE.Vector3
      let ends: (Anchor | null)[] = []
      if (n && Math.abs(n.y) < 0.5) {
        // A wall or a column: the clear height at this spot, floor to ceiling.
        const [floor, ceiling] = await Promise.all([deps.picker.castRay(start, DOWN, 0), deps.picker.castRay(start, UP, 0)])
        if (!floor || !ceiling) { notice = 'no-surface'; return }
        lo = floor.point; hi = ceiling.point
        ends = [rayAnchor(floor), rayAnchor(ceiling)]
      } else {
        // A floor measures up; a face looking down is a ceiling seen from below: down to the floor.
        const dir = n && n.y < -0.5 ? DOWN : UP
        const hit = await deps.picker.castRay(start, dir, 0.01)
        if (!hit) { notice = 'no-surface'; return }
        const from = h.pick.surfacePoint
        ;[lo, hi] = dir === UP ? [from, hit.point] : [hit.point, from]
        ends = dir === UP ? [anchorOf(h.pick), rayAnchor(hit)] : [rayAnchor(hit), anchorOf(h.pick)]
      }
      // Exactly vertical: the ray is, the hit point may drift by float noise.
      createDistance(lo, new THREE.Vector3(lo.x, hi.y, lo.z), false, { source: 'headroom' }, ends)
    } finally { busy = false }
  }

  /** Clear gap between two elements: the closest points of their geometry. */
  async function placeElement(h: HoverState): Promise<void> {
    const { modelId, localId } = h.pick
    // An IFC element, or a whole OSM building on the map (the neighbour, the plot next door).
    const mapId = h.pick.map?.kind === 'building' ? h.pick.map.id : null
    const isModel = !!modelId && localId !== null
    if (!isModel && !mapId) { notice = 'no-element'; return }
    const here = { modelId: isModel ? modelId : null, localId: isModel ? localId : null, mapId, anchor: anchorOf(h.pick), point: h.pick.surfacePoint.clone() }
    if (!draft.element) {
      draft.element = here
      draft.points = [here.point]
      return
    }
    const a = draft.element
    const same = a.mapId ? a.mapId === here.mapId : a.modelId === here.modelId && a.localId === here.localId
    if (same) { notice = 'same-element'; return }
    busy = true; emit()
    try {
      const tris = (e: typeof here) => e.mapId ? Promise.resolve(deps.picker.mapTriangles(e.mapId)) : deps.picker.elementTriangles(e.modelId!, e.localId!)
      const [ta, tb] = await Promise.all([tris(a), tris(here)])
      const r = ta && tb ? minDistance(ta, tb) : null
      if (!r) { notice = 'no-geometry'; return }
      createDistance(v3(r.a), v3(r.b), false, { source: 'elements', clash: r.intersecting, approximate: r.truncated }, [a.anchor, here.anchor])
      resetDraft()
    } finally { busy = false }
  }

  function rayAnchor(hit: { modelId: string | null; map?: Anchor['map'] | null }): Anchor | null {
    if (hit.modelId) return { model: deps.modelName ? deps.modelName(hit.modelId) : hit.modelId }
    return hit.map ? { map: hit.map } : null
  }

  /** What the picked point stands on: the model's file, or the map's building / relief. */
  function anchorOf(pick: PickResult): Anchor | null {
    if (pick.modelId) return { model: deps.modelName ? deps.modelName(pick.modelId) : pick.modelId }
    if (pick.map) return { map: pick.map }
    return null
  }

  function createPath(points: THREE.Vector3[], route?: PathItem['route'], anchors?: (Anchor | null)[]): void {
    const base = newBase('path', points)
    const r = M.pathLength(base.points)
    addItem({
      ...base, kind: 'path', value: r.total, segments: r.segments,
      ...(route ? { route } : {}),
      ...(anchors && anchors.some(Boolean) ? { anchors } : {}),
    })
  }

  const ROUTE_NOTICE: Record<string, MeasureNotice> = {
    'no-map': 'route-no-map', 'no-network': 'route-no-network', 'no-path': 'route-no-path',
    'no-indoor': 'route-no-indoor', 'too-far': 'route-too-far',
  }

  async function findRoute(req: NonNullable<PathItem['route']>['request'], mode: RouteMode): Promise<PathItem['route'] & { points: Vec3[] } | null> {
    if (!deps.planRoute) { notice = 'route-unavailable'; return null }
    busy = true; emit()
    try {
      const r = await deps.planRoute({ ...req, mode })
      if (typeof r === 'string') { notice = ROUTE_NOTICE[r] ?? 'route-no-path'; return null }
      if (r.points.length < 2) { notice = 'route-no-path'; return null }
      return { mode, seconds: r.seconds, metres: r.metres, legs: r.legs, request: req, points: r.points }
    } catch {
      notice = 'route-no-path'
      return null
    } finally { busy = false }
  }

  /** Route: start, end, then the fastest way between them in the chosen mode. */
  async function placeRoute(h: HoverState): Promise<void> {
    const p = h.pick.surfacePoint.clone()
    if (draft.points.length === 0) {
      draft.points = [p]
      draft.anchors = [anchorOf(h.pick)]
      return
    }
    const req = { from: plain(draft.points[0]), to: plain(p), fromAnchor: draft.anchors[0] ?? null, toAnchor: anchorOf(h.pick) }
    const found = await findRoute(req, routeMode)
    if (!found) return
    const { points, ...route } = found
    createPath(points.map(v3), route, [req.fromAnchor, req.toAnchor])
    resetDraft()
  }

  function createArea(points: THREE.Vector3[], source: AreaMode): void {
    const base = newBase('area', points)
    addItem({
      ...base, kind: 'area',
      value: M.polygonArea(base.points),
      perimeter: M.polygonPerimeter(base.points),
      source,
      planar: M.isPlanar(base.points),
    })
  }

  function createAngle(a: THREE.Vector3, vertex: THREE.Vector3, c: THREE.Vector3): void {
    const base = newBase('angle', [a, vertex, c])
    addItem({ ...base, kind: 'angle', value: M.angleAt(plain(a), plain(vertex), plain(c)) })
  }

  function createPoint(p: THREE.Vector3, pick: PickResult): void {
    const base = newBase('point', [p])
    const { coords, frame } = deps.toModelCoordinates(p, pick.modelId)
    const geo = deps.geoOf ? deps.geoOf(p, pick.map?.kind === 'terrain') : null
    const anchor = anchorOf(pick)
    addItem({ ...base, kind: 'point', coords, frame, ...(geo ? { geo } : {}), ...(anchor ? { anchors: [anchor] } : {}) })
  }

  function createDimension(points: THREE.Vector3[], mode: DimensionMode, facing: Vec3 | null = null): boolean {
    const pts = points.map(plain)
    const toward = facing ?? facingFrom(points[0])
    const d = layoutDimension(mode, pts, { toward })
    if (!d) return false
    const base = newBase('dimension', points)
    addItem({
      ...base, kind: 'dimension', mode, value: d.value, parts: d.parts,
      center: d.center ?? null, facing: toward,
      ...(draft.anchors.length === points.length ? { anchors: [...draft.anchors] } : {}),
    })
    return true
  }

  // ── Placing points ───────────────────────────────────────────────────────────

  function resetDraft(): void {
    draft.points = []
    draft.plane = null
    draft.element = null
    draft.anchors = []
  }

  function isDuplicate(p: THREE.Vector3): boolean {
    const last = draft.points[draft.points.length - 1]
    if (!last) return false
    if (last.distanceTo(p) < 1e-6) return true
    const a = deps.picker.project(last)
    const b = deps.picker.project(p)
    return !!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) < DUPLICATE_PX
  }

  async function place(h: HoverState): Promise<void> {
    const p = h.point.clone()
    notice = null
    switch (tool) {
      case 'point':
        createPoint(p, h.pick)
        break
      case 'distance':
        if (distanceMode === 'headroom' || distanceMode === 'elements') {
          await (distanceMode === 'headroom' ? placeHeadroom(h) : placeElement(h))
          break
        }
        if (distanceMode === 'route') {
          await placeRoute(h)
          break
        }
        if (distanceMode === 'perpendicular') {
          if (!draft.plane) {
            if (!h.pick.normal) return
            draft.anchors = [anchorOf(h.pick)]
            draft.plane = {
              point: h.pick.surfacePoint.clone(),
              normal: h.pick.normal.clone().normalize(),
              face: h.pick.face ? h.pick.face.map((q) => q.clone()) : null,
            }
          } else {
            const foot = v3(M.perpendicularFoot(p, draft.plane.point, draft.plane.normal))
            createDistance(foot, p, true, {}, [draft.anchors[0] ?? null, anchorOf(h.pick)])
            resetDraft()
          }
          break
        }
        if (isDuplicate(p)) return
        draft.points.push(p)
        draft.anchors.push(anchorOf(h.pick))
        if (draft.points.length === 2) {
          createDistance(draft.points[0], draft.points[1], false, {}, draft.anchors)
          resetDraft()
        }
        break
      case 'path':
        if (isDuplicate(p)) return
        draft.points.push(p)
        break
      case 'area':
        if (areaMode === 'face') {
          const face = h.pick.face
          if (face && face.length >= 3) createArea(face, 'face')
          break
        }
        if (h.closing) { finishDraft(); return }
        if (isDuplicate(p)) return
        draft.points.push(p)
        break
      case 'angle':
        if (isDuplicate(p)) return
        draft.points.push(p)
        if (draft.points.length === 3) {
          createAngle(draft.points[0], draft.points[1], draft.points[2])
          resetDraft()
        }
        break
      case 'dimension':
        if (isDuplicate(p)) return
        draft.points.push(p)
        draft.anchors.push(anchorOf(h.pick))
        if (autoFinishes(dimensionMode, draft.points.length)) {
          // Three points in a row have no circle: say so rather than draw nothing.
          if (!createDimension(draft.points, dimensionMode)) notice = 'no-geometry'
          resetDraft()
        }
        break
      case 'none':
        return
    }
    // The next preview starts from the point just placed.
    applyHover()
    emit()
  }

  // Clicks are processed in order, and a double-click's "finish" waits for the
  // clicks before it: a fresh pick is asynchronous, and finishing a polygon
  // before its last vertex has landed would drop that vertex.
  // A ceiling per task: a pick that never answers delays the next click by
  // seconds, not forever (it used to freeze the tool for the session).
  const enqueue = createTaskQueue(4000, (err) => { console.debug('[measure] input task failed:', err) })

  function click(e: MouseEvent): void {
    if (tool === 'none') return
    const at = deps.aim(e)
    shiftDown = e.shiftKey
    enqueue(async () => {
      if (tool === 'none') return
      const fresh = hover
        && Math.hypot(hover.cursor.x - at.x, hover.cursor.y - at.y) <= 3
        && hover.camera === cameraSignature()
      if (!fresh) {
        const result = await deps.picker.pick(at.x, at.y, pickOptions())
        lastPick = result ? { pick: result, cursor: at, camera: cameraSignature() } : null
        applyHover()
      }
      if (hover) await place(hover)
      else if (tool === 'distance' && (distanceMode === 'headroom' || distanceMode === 'elements')) { notice = 'no-element'; emit() }
    })
  }

  // ── Grips: drag a point of the selected measurement ──────────────────────────
  //
  // A press within GRIP_PX of a point of the SELECTED item grabs it (caught in
  // the capture phase, before camera-controls, as the section handles are).
  // While it moves the point snaps exactly as a new one would; on release the
  // item is recomputed (grips.ts says what a moved point keeps and drops).
  // Escape puts it back.
  //
  // With a finger: a wider catch (a fingertip is 24 px, not 10), the loupe over
  // the point while it moves, and a press that neither moves nor holds is still
  // the tap it looks like: the next measurement often starts on this very corner.
  // A second finger means the person wants to zoom: the point goes back. So a
  // finger's events are never swallowed (the camera has to count its fingers):
  // the controls are off while the point moves, and `onGripStart` tells the
  // viewer that this touch is no longer a tap or an aim.
  interface GripDrag {
    id: string; index: number; original: MeasureItem; anchor: Anchor | null; pending: boolean; queued: { x: number; y: number } | null
    pointerId: number; touch: boolean; downX: number; downY: number
    /** Past the slop, or held still long enough: until then a press on a grip is still a tap. */
    live: boolean; hold: ReturnType<typeof setTimeout> | null; moved: boolean
    /** Dropped while a pick was still out: finish when it lands, or a quick drag would lose its last stretch. */
    settle: (() => void) | null; dead: boolean
  }
  let grip: GripDrag | null = null

  function replaceItem(entry: Entry, next: MeasureItem): void {
    entry.item = next
    disposeVisuals(entry.visuals)
    entry.visuals = buildVisuals(next)
    refreshVisual(entry)
  }

  function gripMoveTo(x: number, y: number, g: GripDrag | null = grip): void {
    if (!g) return
    if (g.pending) { g.queued = { x, y }; return }
    g.pending = true
    void deps.picker.pick(x, y, { snaps: settings.snaps }).then((pick) => {
      g.pending = false
      if (g.dead) return
      const entry = entries.get(g.id)
      if (pick && entry) {
        let p = pick.point.clone()
        // Polar tracking from the neighbouring point, as when it was drawn.
        const pts = entry.item.points
        const neighbour = pts[g.index - 1] ?? pts[g.index + 1]
        if (settings.polar && neighbour && pick.kind !== 'vertex' && pick.kind !== 'midpoint') {
          const tr = M.polarTrack(neighbour, plain(p))
          if (tr) p = v3(tr.point)
        }
        let next: MeasureItem | null
        if (entry.item.kind === 'point') {
          const { coords, frame } = deps.toModelCoordinates(p, pick.modelId)
          const geo = deps.geoOf ? deps.geoOf(p, pick.map?.kind === 'terrain') : null
          next = { ...entry.item, points: [plain(p)], coords, frame, geo: geo ?? null }
        } else {
          next = movePoint(entry.item, g.index, plain(p))
        }
        if (next) {
          g.anchor = anchorOf(pick)
          g.moved = true
          replaceItem(entry, next)
          if (!g.settle) {
            const at = deps.picker.project(p)
            hudHover = at ? { clientX: at.x, clientY: at.y, kind: pick.kind, polarDeg: null, axis: null, closing: false, live: gripLive(next) } : null
            emitHover()
          }
          // The panel's value follows the drag, not just the drop.
          emit()
        }
      }
      if (g.queued) { const q = g.queued; g.queued = null; gripMoveTo(q.x, q.y, g) } else g.settle?.()
    }, () => { g.pending = false; if (!g.dead) g.settle?.() })
  }

  function gripLive(item: MeasureItem): MeasureHover['live'] {
    if (item.kind === 'point') return null
    if (item.kind === 'area') return { kind: 'area', value: item.value }
    if (item.kind === 'angle' || (item.kind === 'dimension' && item.mode === 'angular')) return { kind: 'angle', value: item.value }
    return { kind: 'length', value: item.value }
  }

  /** The press became a drag: from here the point follows, under the loupe on a phone. */
  function startGrip(x: number, y: number): void {
    const g = grip
    if (!g || g.live) return
    g.live = true
    if (g.hold) { clearTimeout(g.hold); g.hold = null }
    if (g.touch) {
      touchAim = { x, y }
      deps.setControlsEnabled?.(false)
      deps.onGripStart?.()
    }
    gripMoveTo(x, y)
  }

  const onGripMove = (e: PointerEvent): void => {
    const g = grip
    if (!g || e.pointerId !== g.pointerId) return
    if (!g.touch) { e.preventDefault(); e.stopPropagation() }
    const at = deps.aim(e)
    if (!g.live) {
      if (Math.hypot(at.x - g.downX, at.y - g.downY) < (g.touch ? TOUCH_SLOP_PX : 2)) return
      startGrip(at.x, at.y)
      return
    }
    if (g.touch) { touchAim = at; emitHover() }
    gripMoveTo(at.x, at.y)
  }

  const onGripExtraFinger = (e: PointerEvent): void => {
    if (grip && e.pointerId !== grip.pointerId) endGrip(true)
  }

  function endGrip(cancel: boolean): void {
    const g = grip
    if (!g) return
    grip = null
    if (g.hold) clearTimeout(g.hold)
    touchAim = null
    hudHover = null
    emitHover()
    window.removeEventListener('pointermove', onGripMove, true)
    window.removeEventListener('pointerup', onGripUp, true)
    window.removeEventListener('pointercancel', onGripCancel, true)
    window.removeEventListener('pointerdown', onGripExtraFinger, true)
    window.removeEventListener('keydown', onGripKey, true)
    if (!g.touch || g.live) deps.setControlsEnabled?.(true)
    deps.canvas.style.cursor = tool === 'none' ? '' : 'crosshair'
    if (cancel) {
      g.dead = true
      const entry = entries.get(g.id)
      if (entry && g.moved) { replaceItem(entry, g.original); refreshVisual(entry); emit() }
      return
    }
    if (g.pending) g.settle = () => commitGrip(g)
    else commitGrip(g)
  }

  function commitGrip(g: GripDrag): void {
    g.settle = null
    g.dead = true
    const entry = entries.get(g.id)
    if (!entry || !g.moved) return
    // One step back for the whole drag, not one per pixel.
    history.push(listNow().map((i) => (i.id === g.id ? g.original : i)))
    if (entry.item.anchors || g.anchor) {
      const anchors = entry.item.points.map((_, i) => (i === g.index ? g.anchor : entry.item.anchors?.[i] ?? null))
      entry.item = { ...entry.item, anchors: anchors.some(Boolean) ? anchors : undefined } as MeasureItem
    }
    emit()
  }

  const onGripCancel = (e: PointerEvent): void => { if (grip && e.pointerId === grip.pointerId) endGrip(true) }

  const onGripUp = (e: PointerEvent): void => {
    const g = grip
    if (!g) return
    if (e.pointerId !== g.pointerId) return
    if (g.touch) { endGrip(false); return }
    // Swallowed: a release here must not also reach the viewer as a click
    // (which would select an element, or place a point of the active tool).
    e.preventDefault()
    e.stopPropagation()
    endGrip(false)
  }

  const onGripKey = (e: KeyboardEvent): void => {
    if (!grip || e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    endGrip(true)
  }

  const onGripDown = (e: PointerEvent): void => {
    if (e.button !== 0 || e.target !== deps.canvas || grip || !selectedId) return
    // Not while a new measurement is half drawn: that click belongs to it.
    if (hasDraft()) return
    const entry = entries.get(selectedId)
    if (!entry || !entry.item.visible) return
    const at = deps.aim(e)
    const touch = e.pointerType === 'touch'
    const index = gripAt(entry.item.points.map((q) => deps.picker.project(v3(q))), at.x, at.y, touch ? GRIP_TOUCH_PX : GRIP_PX)
    if (index === null) return
    if (!touch) { e.preventDefault(); e.stopPropagation() }
    grip = {
      id: entry.item.id, index, original: entry.item, anchor: entry.item.anchors?.[index] ?? null, pending: false, queued: null,
      pointerId: e.pointerId, touch, downX: at.x, downY: at.y, live: false, moved: false, settle: null, dead: false,
      hold: touch ? setTimeout(() => startGrip(at.x, at.y), HOLD_MS) : null,
    }
    if (!touch) deps.setControlsEnabled?.(false)
    deps.canvas.style.cursor = 'grabbing'
    window.addEventListener('pointermove', onGripMove, true)
    window.addEventListener('pointerup', onGripUp, true)
    window.addEventListener('pointercancel', onGripCancel, true)
    window.addEventListener('pointerdown', onGripExtraFinger, true)
    window.addEventListener('keydown', onGripKey, true)
  }
  deps.container?.addEventListener('pointerdown', onGripDown, true)

  // ── Public API ───────────────────────────────────────────────────────────────

  function setTool(next: MeasureTool): void {
    if (next === tool) return
    tool = next
    resetDraft()
    hover = null
    lastPick = null
    deps.canvas.style.cursor = tool === 'none' ? '' : 'crosshair'
    renderDraft()
    publishHud()
    emit()
  }

  function finishDraft(): void {
    if (tool === 'path' && draft.points.length >= 2) {
      createPath(draft.points)
      resetDraft()
    } else if (tool === 'area' && areaMode === 'polygon' && draft.points.length >= 3) {
      createArea(draft.points, 'polygon')
      resetDraft()
    } else if (tool === 'dimension' && canFinish()) {
      if (!createDimension(draft.points, dimensionMode)) notice = 'no-geometry'
      resetDraft()
    } else {
      return
    }
    applyHover()
    emit()
  }

  function undoLastPoint(): void {
    if (draft.plane && draft.points.length === 0) {
      draft.plane = null
    } else if (draft.points.length > 0) {
      draft.points.pop()
    } else {
      return
    }
    applyHover()
    emit()
  }

  function cancelDraft(): void {
    if (draft.points.length === 0 && !draft.plane) return
    resetDraft()
    applyHover()
    emit()
  }

  function select(id: string | null): void {
    if (id !== null && !entries.has(id)) id = null
    if (id === selectedId) return
    selectedId = id
    refreshAll()
    emit()
  }

  function setHighlighted(id: string | null): void {
    if (id === highlightedId) return
    highlightedId = id
    refreshAll()
  }

  function disposeVisuals(v: ItemVisuals): void {
    disposeExtras(v)
    for (const s of v.strokes) s.dispose()
    v.dots.dispose()
    v.fill?.dispose()
    v.segs?.dispose()
    for (const t of v.tags) t.dispose()
    v.label.dispose()
    v.group.removeFromParent()
  }

  function dropEntry(id: string): void {
    const entry = entries.get(id)
    if (!entry) return
    disposeVisuals(entry.visuals)
    entries.delete(id)
    queueRest()
    if (selectedId === id) selectedId = null
    if (highlightedId === id) highlightedId = null
  }

  function remove(id: string): void {
    if (!entries.has(id)) return
    remember()
    dropEntry(id)
    emit()
  }

  /** Make the list exactly `items`: what is gone goes, what changed is redrawn, the order is theirs. */
  function applyList(items: readonly MeasureItem[]): void {
    const keep = new Map(entries)
    const wanted = new Set(items.map((i) => i.id))
    for (const id of keep.keys()) if (!wanted.has(id)) dropEntry(id)
    entries.clear()
    queueRest()
    for (const item of items) {
      const old = keep.get(item.id)
      if (!old) { entries.set(item.id, { item, visuals: buildVisuals(item) }); continue }
      if (old.item !== item) replaceItem(old, item)
      entries.set(item.id, old)
    }
    if (selectedId && !entries.has(selectedId)) selectedId = null
    refreshAll()
    emit()
  }

  function stepHistory(dir: 'undo' | 'redo'): boolean {
    if (grip) return false
    const list = history[dir](listNow())
    if (!list) return false
    applyList(list)
    return true
  }

  function clear(): void {
    if (entries.size > 0) remember()
    for (const id of [...entries.keys()]) dropEntry(id)
    for (const k of Object.keys(seq) as MeasureKind[]) seq[k] = 0
    resetDraft()
    applyHover()
    emit()
  }

  function hasDraft(): boolean {
    return draft.points.length > 0 || draft.plane !== null
  }

  function keyDown(e: KeyboardEvent): boolean {
    if (e.key === 'Shift') {
      if (!shiftDown) { shiftDown = true; applyHover() }
      return false
    }
    const mod = e.ctrlKey || e.metaKey
    if (e.key === 'Escape') {
      if (hasDraft()) { cancelDraft(); return true }
      if (tool !== 'none') { setTool('none'); return true }
      if (selectedId) { select(null); return true }
      return false
    }
    if (e.key === 'Enter' && canFinish()) { finishDraft(); return true }
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (hasDraft()) { undoLastPoint(); return true }
      return stepHistory('undo')
    }
    if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      return !hasDraft() && stepHistory('redo')
    }
    if (e.key === 'Backspace') {
      if (hasDraft()) { undoLastPoint(); return true }
      if (selectedId) { remove(selectedId); return true }
      return false
    }
    if (e.key === 'Delete' && selectedId) { remove(selectedId); return true }
    return false
  }

  function removeLast(): void {
    const ids = [...entries.keys()]
    const last = ids[ids.length - 1]
    if (last) remove(last)
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    getHover: () => hudHover,
    subscribeHover(listener) { hoverListeners.add(listener); return () => { hoverListeners.delete(listener) } },

    setTool,
    isActive: () => tool !== 'none',
    setDistanceMode(mode) {
      if (mode === distanceMode) return
      distanceMode = mode
      resetDraft()
      lastPick = null
      applyHover()
      emit()
      if (pointer) schedulePick()
    },
    setDimensionMode(mode) {
      if (mode === dimensionMode) return
      dimensionMode = mode
      resetDraft()
      lastPick = null
      applyHover()
      emit()
      if (pointer) schedulePick()
    },
    setAreaMode(mode) {
      if (mode === areaMode) return
      areaMode = mode
      resetDraft()
      lastPick = null
      applyHover()
      emit()
      if (pointer) schedulePick()
    },
    setSettings(patch) {
      settings = { ...settings, ...patch, snaps: { ...settings.snaps, ...(patch.snaps ?? {}) } }
      // A dimension's strokes and tags are built from the settings (units,
      // precision, terminators): rebuild them, or they keep the old ones.
      for (const e of entries.values()) {
        if (e.item.kind !== 'dimension') continue
        disposeVisuals(e.visuals)
        e.visuals = buildVisuals(e.item)
      }
      refreshAll()
      publishHud()
      emit()
    },
    setStrings(strings) {
      deleteTitle = strings.deleteTitle
      for (const e of entries.values()) e.visuals.label.setDeleteTitle(deleteTitle)
    },

    pointerMove(e) {
      if (tool === 'none') return
      // A held button is a camera drag: what was under the cursor is moving.
      if (e.buttons !== 0) {
        if (lastPick) { lastPick = null; applyHover() }
        return
      }
      if (e.shiftKey !== shiftDown) shiftDown = e.shiftKey
      pointer = deps.aim(e)
      schedulePick()
    },
    pointerLeave() {
      pointer = null
      if (lastPick) { lastPick = null; applyHover() }
    },
    aimTouch(e) {
      if (!e || tool === 'none') {
        if (!touchAim) return
        touchAim = null
        pointer = null
        emitHover()
        return
      }
      touchAim = deps.aim(e as MouseEvent)
      pointer = touchAim
      emitHover()
      schedulePick()
    },
    getTouchAim: () => touchAim,
    onFrame: (listener) => deps.onFrame?.(listener) ?? (() => undefined),
    click,
    doubleClick() {
      if (tool === 'none') return false
      enqueue(() => finishDraft())
      return true
    },
    keyDown,
    keyUp(e) {
      if (e.key === 'Shift' && shiftDown) { shiftDown = false; applyHover() }
    },
    cameraChanged() {
      if (hudHover) publishHud()
    },

    finishDraft,
    undoLastPoint,
    cancelDraft,

    select,
    setHighlighted,
    remove,
    removeLast,
    clear,
    setVisible(id, visible) {
      const entry = entries.get(id)
      if (!entry || entry.item.visible === visible) return
      entry.item = { ...entry.item, visible }
      refreshVisual(entry)
      emit()
    },
    setAllVisible(visible) {
      for (const entry of entries.values()) {
        if (entry.item.visible === visible) continue
        entry.item = { ...entry.item, visible }
        refreshVisual(entry)
      }
      emit()
    },
    rename(id, name) {
      const entry = entries.get(id)
      if (!entry) return
      const clean = name?.trim() || null
      if (clean === entry.item.name) return
      remember()
      entry.item = { ...entry.item, name: clean }
      emit()
    },
    restore(saved, options) {
      remember()
      const selectedBefore = selectedId
      batching = true
      if (options?.replace) clear()
      let added = 0
      try { for (const s of saved) {
        const pts = s.points.map(v3)
        const before = selectedId
        switch (s.kind) {
          case 'distance':
            createDistance(pts[0], pts[1], !!s.perpendicular, { source: s.source, clash: s.clash, approximate: s.approximate })
            break
          case 'path': createPath(pts, s.route); break
          case 'area': createArea(pts, s.areaSource ?? 'polygon'); break
          case 'angle': createAngle(pts[0], pts[1], pts[2]); break
          case 'dimension': createDimension(pts, s.dimensionMode ?? 'aligned', s.facing ?? null); break
          case 'point': {
            const base = newBase('point', pts)
            // The coordinates as they were read on the model; recomputing them
            // would need the model under the point, which may not be loaded.
            const fallback = deps.toModelCoordinates(pts[0], null)
            addItem({ ...base, kind: 'point', coords: s.coords ?? fallback.coords, frame: s.coords ? s.frame ?? 'scene' : fallback.frame, ...(s.geo ? { geo: s.geo } : {}) })
            break
          }
        }
        if (selectedId === before || !selectedId) continue
        const entry = entries.get(selectedId)
        if (!entry) continue
        entry.item = {
          ...entry.item, name: s.name, visible: s.visible,
          requirement: s.requirement ?? null, note: s.note ?? null,
          ...(s.anchors ? { anchors: s.anchors } : {}),
          ...(entry.item.kind === 'area' ? { extrusion: s.extrusion ?? null } : {}),
        } as MeasureItem
        added++
      } } finally { batching = false }
      selectedId = selectedBefore && entries.has(selectedBefore) ? selectedBefore : null
      refreshAll()
      emit()
      return added
    },
    setRouteMode(mode, id) {
      routeMode = mode
      emit()
      if (!id) return
      const entry = entries.get(id)
      if (!entry || entry.item.kind !== 'path' || !entry.item.route || entry.item.route.mode === mode) return
      const req = entry.item.route.request
      enqueue(async () => {
        const found = await findRoute(req, mode)
        const cur = entries.get(id)
        if (!found || !cur || cur.item.kind !== 'path') { emit(); return }
        const { points, ...route } = found
        const r = M.pathLength(points)
        remember()
        cur.item = { ...cur.item, points, value: r.total, segments: r.segments, route } as MeasureItem
        disposeVisuals(cur.visuals)
        cur.visuals = buildVisuals(cur.item)
        refreshAll()
        emit()
      })
    },
    annotate(id, patch) {
      const entry = entries.get(id)
      if (!entry) return
      if ((Object.keys(patch) as (keyof typeof patch)[]).every((k) => (patch[k] ?? null) === ((entry.item as typeof patch)[k] ?? null))) return
      remember(`annotate:${id}:${Object.keys(patch).join()}`)
      entry.item = { ...entry.item, ...patch } as MeasureItem
      refreshVisual(entry)
      emit()
    },
    focus(id) {
      const entry = entries.get(id)
      if (!entry) return
      const box = new THREE.Box3()
      for (const p of entry.item.points) box.expandByPoint(v3(p))
      const size = box.getSize(new THREE.Vector3()).length()
      box.expandByScalar(Math.max(size * 0.35, 0.75))
      if (!entry.item.visible) {
        entry.item = { ...entry.item, visible: true }
        refreshVisual(entry)
      }
      select(id)
      deps.frameBox(box)
    },
    paintLabels(ctx, width, height, s) {
      if (!root.visible) return false
      const camera = deps.getCamera()
      camera.updateMatrixWorld()
      const p = new THREE.Vector3()
      let painted = false
      for (const { visuals } of entries.values()) {
        for (const label of [visuals.label, ...visuals.tags, ...(visuals.extras?.labels ?? [])]) {
          if (!label.isShown()) continue
          label.object.getWorldPosition(p).project(camera)
          if (!Number.isFinite(p.x) || p.z < -1 || p.z > 1) continue
          paintLabel(ctx, label, ((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height, s)
          painted = true
        }
      }
      return painted
    },
    undo: () => stepHistory('undo'),
    redo: () => stepHistory('redo'),
    isDraggingGrip() {
      return grip !== null
    },
    hideForCapture() {
      const was = root.visible
      root.visible = false
      return () => { root.visible = was }
    },
    dispose() {
      disposed = true
      if (roomTimer) clearTimeout(roomTimer)
      offFrame?.()
      endGrip(true)
      deps.container?.removeEventListener('pointerdown', onGripDown, true)
      clear()
      for (const o of [draftStroke, rubber, draftDots, draftFill, draftArc, edgeHighlight, faceFill, faceOutline, planeFill, planeOutline, draftDims]) o.dispose()
      rest.dispose()
      root.removeFromParent()
      listeners.clear()
      hoverListeners.clear()
    },
  }
}
