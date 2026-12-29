// ─── How it gets built, in the 3D ─────────────────────────────────────────────
// What the page of the days asks of the viewer inside it (`ifcviewer:build`).

import * as THREE from 'three'
import type { ViewerAPI } from '../viewer'
import { currentSceneDatum } from '../bcf-viewpoint'
import { fit, sideOf, type V3 } from './frame'
import { daysTexture, linesLook, lookOf, paintTexture, pickLook, type Uniforms } from './look'
import { Pins, type PinSpot, type PinTone } from './pins'
import { shapeOf, type Source } from './shape'

const NAME = 'build-days'
// theme-allow-color: 3D materials, not the page
const LOOK = { light: { going: '#00a19b', taking: '#d9541e', shade: '#8a929c', pale: '#eceae5' }, dark: { going: '#1fc7bd', taking: '#f0783c', shade: '#9aa2ad', pale: '#3b3a35' } }
const TRIANGLES = { desk: 14_000_000, touch: 2_500_000 }

export interface Stand {
  modelId: string; /** The number in the file of each piece. */ ids: Int32Array; /** Four for each one (lib/workspace/build/state, packed), of all the models. */ days: Float32Array
  /** It stands beside the ones that are there, and this is the number of its first piece. Without it, it takes their place. */
  from?: number
}
export interface Stood { /** The ones that have nothing to see, by their place. */ missing: number[]; boxes: number; triangles: number; ms: number }
export interface Live { group: THREE.Group; picks: THREE.Scene; u: Uniforms; days: Float32Array; points: Float32Array; of: Uint32Array; triangles: number; models: Hidden[]; put: (g: THREE.BufferGeometry, m: 'solid' | 'depth' | 'shade' | 'ink' | 'pick', at: THREE.Matrix4, order: number) => void; pins: Pins | null; off: () => void }
interface Hidden { setVisible(ids: number[] | undefined, on: boolean): Promise<void>; object: THREE.Object3D }
let live: Live | null = null
let turn = 0
export const liveNow = (): Live | null => live

export const inkOf = (hex: string): THREE.Vector3 => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))
const STILL_MS = (): number => Infinity
const free = (l: Live): void => {
  l.off(); l.pins?.dispose(); l.group.removeFromParent()
  for (const c of l.group.children as THREE.Mesh[]) { c.geometry.dispose(); (c.material as THREE.Material).dispose() }
  for (const c of l.picks.children as THREE.Mesh[]) (c.material as THREE.Material).dispose()
  l.u.uDays.value.dispose(); l.u.uPaint.value.dispose()
}
type Say = (type: 'build-progress' | 'build-picked' | 'build-pin', body: Record<string, unknown>) => void

function begin(v: ViewerAPI, days: Float32Array, say: Say): Live {
  const { light } = LOOK, u: Uniforms = { uDays: { value: daysTexture(days) }, uPaint: { value: paintTexture(1) }, uDay: { value: ALL_OF_IT }, uGhost: { value: 0 }, uBare: { value: 1 }, uGoing: { value: inkOf(light.going) }, uTaking: { value: inkOf(light.taking) }, uShade: { value: inkOf(light.shade) }, uPale: { value: inkOf(light.pale) } }
  const group = new THREE.Group(), picks = new THREE.Scene(), looks = { solid: lookOf(u, 'solid'), depth: lookOf(u, 'depth'), shade: lookOf(u, 'shade'), ink: linesLook(u), pick: pickLook(u) }
  group.name = NAME; group.userData.redrawEveryMs = STILL_MS
  const put: Live['put'] = (g, m, at, order) => {
    const o = m === 'ink' ? new THREE.LineSegments(g, looks.ink) : new THREE.Mesh(g, looks[m]); o.renderOrder = order; o.matrixAutoUpdate = false; o.matrix.copy(at); o.matrixWorldNeedsUpdate = true; (m === 'pick' ? picks : group).add(o)
  }
  // Without the net of the floor: next to a mesh or a dashed line it says something that it is not.
  v.setGridVisible(false); v.drawingHost().scene.add(group)
  const l: Live = { group, picks, u, days, points: new Float32Array(0), of: new Uint32Array(0), triangles: 0, models: [], put, pins: null, off: pressed(v, (n) => say('build-picked', { piece: n })) }
  l.pins = pinsOf(v, l, (ids) => say('build-pin', { ids }))
  return l
}

/** A model of the page in pieces, with the days of each one: in the place of what there was, or beside it. */
export async function stand(v: ViewerAPI, s: Stand, say: Say): Promise<Stood> {
  const more = s.from !== undefined && s.from > 0 && !!live, mine = more ? turn : ++turn, t0 = performance.now(), model = v.getFragmentsModel(s.modelId) as (Source & Hidden) | null, from = s.from ?? 0
  if (!model) throw new Error('No model')
  const touch = matchMedia('(pointer: coarse)').matches, most = (touch ? TRIANGLES.touch : TRIANGLES.desk) - (more ? live!.triangles : 0)
  // While its pieces are made nobody sees it twice: the library would draw it whole beside the ones that go with the days.
  if (more) model.object.visible = false
  const shape = await shapeOf(model, Array.from(s.ids), most, (share) => { if (mine === turn) say('build-progress', { share }) }, from)
  if (mine !== turn) { for (const g of [...shape.chunks, ...shape.lines]) g.dispose(); throw new Error('Another one was asked for') }
  if (!more && live) { free(live); live = null }
  const l = (live ??= begin(v, s.days, say)); if (more) setDays(l, s.days)
  model.object.updateWorldMatrix(true, false); const at = model.object.matrixWorld
  for (const g of shape.chunks) { l.put(g, 'solid', at, 0); l.put(g, 'depth', at, 4); l.put(g, 'shade', at, 5); l.put(g, 'pick', at, 0) }
  for (const g of shape.lines) l.put(g, 'ink', at, 3)
  l.picks.updateMatrixWorld(true); l.group.updateMatrixWorld(true)
  // Its own drawing takes the place of the one of the library, which must not be pressed either.
  model.object.visible = false; void model.setVisible(undefined, false)
  l.models.push(model); l.triangles += shape.triangles; some(l); l.pins?.set(pinned); v.drawingHost().requestRender()
  const missing: number[] = []; shape.drawn.forEach((x, i) => { if (!x) missing.push(from + i) })
  return { missing, boxes: shape.boxes, triangles: shape.triangles, ms: Math.round(performance.now() - t0) }
}
function setDays(l: Live, days: Float32Array): void { l.days = days; l.u.uDays.value.dispose(); l.u.uDays.value = daysTexture(days) }
/** It is on the screen: its model was not hidden. */
export const inSight = (l: Live, piece: number): boolean => { const d = l.days[piece * 4]; return !(d > 9e8 && d < 1.4e9) }
function pinsOf(v: ViewerAPI, l: Live, on: (ids: string[]) => void): Pins | null {
  const host = v.splatHost(); if (!host) return null
  const pins = new Pins(host.canvas, host.scene, (piece) => (inSight(l, piece) ? middleOf(l, piece) : null), on); pins.camera = host.camera
  return pins
}
let mids: { n: number; of: Live; at: Map<number, THREE.Vector3> } | null = null
/** Looked for again when another model has come. */
export function middleOf(l: Live, piece: number): THREE.Vector3 | null { if (mids?.of !== l || mids.n !== l.models.length) mids = { of: l, n: l.models.length, at: middles(l.group) }; return mids.at.get(piece) ?? null }
/** The middle of each piece, in the scene. Only looked for when something is put on one. */
function middles(group: THREE.Group): Map<number, THREE.Vector3> {
  const boxes = new Map<number, THREE.Box3>(), p = new THREE.Vector3()
  for (const c of group.children as THREE.Mesh[]) {
    if (c.renderOrder) continue
    const of = c.geometry.getAttribute('piece').array, at = c.geometry.getAttribute('position')
    for (let i = 0; i < of.length; i++) { let b = boxes.get(of[i]); if (!b) boxes.set(of[i], b = new THREE.Box3()); b.expandByPoint(p.fromBufferAttribute(at, i).applyMatrix4(c.matrix)) }
  }
  return new Map([...boxes].map(([k, b]) => [k, b.getCenter(new THREE.Vector3())]))
}
/** Until the page says a day: the whole of it, built. */
const ALL_OF_IT = 1e8

/** A press that is not a drag: which piece is there. Of the ones that stand that day. */
function pressed(v: ViewerAPI, on: (piece: number | null) => void): () => void {
  const host = v.splatHost(); if (!host) return () => undefined
  const { renderer, camera, canvas } = host, rt = new THREE.WebGLRenderTarget(1, 1), px = new Uint8Array(4), M = new THREE.Matrix4()
  let from: [number, number] | null = null
  const down = (e: PointerEvent): void => { from = e.button === 0 && e.isPrimary ? [e.clientX, e.clientY] : null }
  const up = (e: PointerEvent): void => {
    const f = from; from = null
    if (!f || !live || Math.hypot(e.clientX - f[0], e.clientY - f[1]) > 5) return
    const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2, c = camera().clone()
    // Only what is under the finger fills the picture of one dot.
    c.projectionMatrix.copy(camera().projectionMatrix).premultiply(M.set(r.width, 0, 0, -x * r.width, 0, r.height, 0, -y * r.height, 0, 0, 1, 0, 0, 0, 0, 1))
    c.matrixWorldInverse.copy(camera().matrixWorldInverse); c.matrixWorldAutoUpdate = false
    const was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha()
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(live.picks, c)
    renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px); renderer.setRenderTarget(was); renderer.setClearColor(color, alpha)
    const n = px[0] + px[1] * 256 + px[2] * 65536
    on(n ? n - 1 : null)
  }
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up)
  return () => { canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); rt.dispose() }
}

/** Some corners of it, enough to know how big it is, and of which piece each one is. */
function some(l: Live): void {
  const out: number[] = [], who: number[] = [], p = new THREE.Vector3(), all = (l.group.children as THREE.Mesh[]).filter((c) => c.renderOrder === 0), n = all.reduce((k, c) => k + c.geometry.getAttribute('position').count, 0), step = Math.max(1, Math.floor(n / 40_000))
  for (const c of all) { const at = c.geometry.getAttribute('position'), of = c.geometry.getAttribute('piece').array; for (let i = 0; i < at.count; i += step) { p.fromBufferAttribute(at, i).applyMatrix4(c.matrix); out.push(p.x, p.y, p.z); who.push(of[i]) } }
  l.points = new Float32Array(out); l.of = new Uint32Array(who)
}
/** Of what is on the screen: a model that is hidden does not make the rest small. */
export function pointsNow(l: Live): Float32Array {
  const out: number[] = []; for (let i = 0; i < l.of.length; i++) if (inSight(l, l.of[i])) out.push(l.points[i * 3], l.points[i * 3 + 1], l.points[i * 3 + 2])
  return out.length ? new Float32Array(out) : l.points
}
/** The whole of it, as big as the screen lets. `turn`: degrees around it from the best side. */
export function frame(v: ViewerAPI, animate = false, turn = 0): void {
  if (!live?.points.length) return
  const points = pointsNow(live), cam = v.getCameraViewpoint(), vec = (x: V3): { x: number; y: number; z: number } => ({ x: x[0], y: x[1], z: x[2] }), p = fit(points, sideOf(points) + turn, 20, cam?.fovDeg ?? 45, cam?.aspect ?? 1.6)
  v.setCameraLookAt(vec(p.position), vec(p.target), animate)
  framed = p.position
}
/** Where the camera was left by us: until the person moves it, the whole stays whole. */
let framed: V3 | null = null
function untouched(v: ViewerAPI): boolean {
  const c = v.getCameraViewpoint(); if (!c || !framed) return false
  const far = Math.hypot(c.position.x - c.target.x, c.position.y - c.target.y, c.position.z - c.target.z)
  return Math.hypot(c.position.x - framed[0], c.position.y - framed[1], c.position.z - framed[2]) < far * 0.01
}

type Cam = NonNullable<ReturnType<ViewerAPI['getCameraViewpoint']>>
/** The view of the screen in a picture of another shape: from further away when it is narrower, so nothing is left out. */
export function posed(c: Cam, aspect: number): { position: Cam['position']; target: Cam['target']; fovDeg: number } {
  const k = Math.max(1, c.aspect / aspect), go = (a: 'x' | 'y' | 'z'): number => c.target[a] + (c.position[a] - c.target[a]) * k
  return { position: { x: go('x'), y: go('y'), z: go('z') }, target: c.target, fovDeg: c.fovDeg }
}

/** Goes to some pieces, from the side one is looking from. */
function lookAt(v: ViewerAPI, pieces: readonly number[], hidden: boolean): void {
  const cam = v.getCameraViewpoint(); if (!live || !cam || !pieces.length) return
  const set = new Set(pieces), out: number[] = [], p = new THREE.Vector3(), camera = v.splatHost()?.camera()
  for (const c of live.group.children as THREE.Mesh[]) {
    if (c.renderOrder) continue
    const of = c.geometry.getAttribute('piece').array, at = c.geometry.getAttribute('position')
    for (let i = 0; i < of.length; i++) if (set.has(of[i])) { p.fromBufferAttribute(at, i).applyMatrix4(c.matrix); out.push(p.x, p.y, p.z) }
  }
  if (!out.length) return
  if (hidden && camera) {
    const b = new THREE.Box3().setFromArray(out), c = b.getCenter(p).project(camera)
    if (Math.abs(c.x) < 0.9 && Math.abs(c.y) < 0.85 && c.z < 1) return
  }
  const d = new THREE.Vector3(cam.position.x - cam.target.x, cam.position.y - cam.target.y, cam.position.z - cam.target.z), f = fit(out, (Math.atan2(d.z, d.x) * 180) / Math.PI, (Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI, cam.fovDeg, cam.aspect, pieces.length > 1 ? 0.6 : 0.3)
  v.setCameraLookAt({ x: f.position[0], y: f.position[1], z: f.position[2] }, { x: f.target[0], y: f.target[1], z: f.target[2] }, true)
}

export interface Change { /** The camera goes to these pieces; `hidden`: only when they are out of the picture. */ look?: { pieces: readonly number[]; hidden?: boolean }; /** Show the whole of it: true, at once; 'glide', going there; 'kept', only when the person has not moved the camera. */ frame?: boolean | 'glide' | 'kept'; day?: number; days?: Float32Array; /** Colour and strength of each piece; null takes it away. */ paint?: Uint8Array | null; ghost?: boolean; bare?: boolean; theme?: 'light' | 'dark'; /** What people put on it; all of them each time. */ pins?: PinIn[] }
/** On a piece, by its place; or in metres of the file (z is up). */
export interface PinIn { id: string; piece?: number; ifc?: readonly [number, number, number]; tone: PinTone; label: string }
/** The pins as they were said last: a model that comes later has pieces that had none. */
let pinned: PinSpot[] = []
export function change(v: ViewerAPI, c: Change): void {
  if (!live) return
  const { u } = live
  if (typeof c.day === 'number') u.uDay.value = c.day
  if (c.days) setDays(live, c.days)
  if (c.paint !== undefined) { u.uPaint.value.dispose(); u.uPaint.value = paintTexture((c.paint?.length ?? 4) / 4, c.paint ?? undefined) }
  if (c.ghost !== undefined) u.uGhost.value = c.ghost ? 1 : 0
  if (c.bare !== undefined) u.uBare.value = c.bare ? 1 : 0
  if (c.theme) { const l = LOOK[c.theme]; u.uGoing.value = inkOf(l.going); u.uTaking.value = inkOf(l.taking); u.uShade.value = inkOf(l.shade); u.uPale.value = inkOf(l.pale); live.pins?.look(c.theme) }
  if (c.pins) { const d = currentSceneDatum() ?? { x: 0, y: 0, z: 0 }; pinned = c.pins.map((p) => ({ id: p.id, piece: p.piece, ...(p.ifc ? { at: [p.ifc[0] + d.x, p.ifc[2] + d.y, -p.ifc[1] + d.z] as [number, number, number] } : {}), tone: p.tone, label: p.label })); live.pins?.set(pinned) }
  if (c.look) lookAt(v, c.look.pieces, !!c.look.hidden)
  if (c.frame && (c.frame !== 'kept' || untouched(v))) frame(v, c.frame !== true)
  v.drawingHost().requestRender()
}
