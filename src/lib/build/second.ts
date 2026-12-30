// ─── The same pieces, seen a second time ──────────────────────────────────────
// Beside the 3D: the plan (the same model from above, cut at a height), or the 3D
// with the days of another plan and the same camera. It is drawn by the same GPU
// with the same buffers just before the picture of the screen, and copied to a
// canvas of the page: twice the model would be twice the memory.

import * as THREE from 'three'
import type { ViewerAPI } from '../viewer'
import { currentSceneDatum } from '../bcf-viewpoint'
import { cutLines, cutLook, daysTexture, linesLook, lookOf, paintTexture, pickLook, type Uniforms } from './look'
import { inSight, liveNow, middleOf, pointsNow, type Live } from './scene'

/** In metres of the scene. `cut`: what is over it is taken off; null, nothing is. `scale`: dots of the page for a metre. */
export interface PlanView { kind: 'plan'; cut: number | null; low: number | null; x: number; z: number; scale: number }
export interface TwinView { kind: 'twin'; days: Float32Array; paint: Uint8Array | null }
export type Second = PlanView | TwinView

interface Pane { of: Live; n: number; kind: Second['kind']; scene: THREE.Scene; pick: THREE.Scene; u: Uniforms; cam: THREE.OrthographicCamera }
let pane: Pane | null = null, asked: Second | null = null, paper = 0xffffff, hook: { scene: THREE.Scene; was: THREE.Scene['onBeforeRender'] } | null = null, quiet = false, size = { w: 0, h: 0 }
/** The page leaves its canvas here: the viewer is of the same place as the page. */
const canvasOf = (): HTMLCanvasElement | null => (window as unknown as { __buildSecond?: HTMLCanvasElement | null }).__buildSecond ?? null

function free(): void {
  if (!pane) return
  for (const s of [pane.scene, pane.pick]) for (const c of s.children as THREE.Mesh[]) (c.material as THREE.Material).dispose()
  if (pane.kind === 'twin') { pane.u.uDays.value.dispose(); pane.u.uPaint.value.dispose() }
  pane = null
}
function build(l: Live, s: Second): Pane {
  free()
  const twin = s.kind === 'twin', u: Uniforms = twin ? { ...l.u, uDays: { value: daysTexture(s.days) }, uPaint: { value: paintTexture((s.paint?.length ?? 4) / 4, s.paint ?? undefined) } } : { ...l.u, uCut: { value: 1e9 }, uLow: { value: -1e9 } }
  const scene = new THREE.Scene(), pick = new THREE.Scene(), solid = twin ? lookOf(u, 'solid') : cutLook(u, false), shade = twin ? lookOf(u, 'shade') : cutLook(u, true), depth = twin ? lookOf(u, 'depth') : null, ink = twin ? linesLook(u) : cutLines(u), id = twin ? null : pickLook(u, true)
  const put = (to: THREE.Scene, o: THREE.Object3D, like: THREE.Object3D, order: number): void => { o.matrixAutoUpdate = false; o.matrix.copy(like.matrix); o.renderOrder = order; to.add(o) }
  // The drawing of the days has each geometry several times: once is enough here.
  for (const c of l.group.children as THREE.Mesh[]) {
    if (c.renderOrder === 0) { put(scene, new THREE.Mesh(c.geometry, solid), c, 0); if (depth) put(scene, new THREE.Mesh(c.geometry, depth), c, 4); put(scene, new THREE.Mesh(c.geometry, shade), c, 5); if (id) put(pick, new THREE.Mesh(c.geometry, id), c, 0) }
    if (c.renderOrder === 3) put(scene, new THREE.LineSegments(c.geometry, ink), c, 3)
  }
  scene.updateMatrixWorld(true); pick.updateMatrixWorld(true)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1); cam.up.set(0, 0, -1)
  return { of: l, n: l.models.length, kind: s.kind, scene, pick, u, cam }
}
function aim(p: Pane, s: PlanView, w: number, h: number): void {
  const b = heights(p.of), top = b[1] + 10
  p.cam.left = -w / 2 / s.scale; p.cam.right = w / 2 / s.scale; p.cam.top = h / 2 / s.scale; p.cam.bottom = -h / 2 / s.scale; p.cam.near = 0.1; p.cam.far = top - b[0] + 20
  p.cam.position.set(s.x, top, s.z); p.cam.lookAt(s.x, top - 1, s.z); p.cam.updateProjectionMatrix(); p.cam.updateMatrixWorld(true)
  p.u.uCut = p.u.uCut ?? { value: 0 }; p.u.uCut.value = s.cut ?? 1e9; p.u.uLow.value = s.low ?? -1e9
}
const heights = (l: Live): [number, number] => { let a = Infinity, b = -Infinity; for (let i = 1; i < l.points.length; i += 3) { a = Math.min(a, l.points[i]); b = Math.max(b, l.points[i]) } return a < b ? [a, b] : [0, 1] }

/** Before the picture of the screen, never as one of its own: it would be seen for a moment. */
function draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
  const l = liveNow(), to = canvasOf(); if (quiet || !asked || !l || !to || !to.width || !to.height) return
  if (!pane || pane.of !== l || pane.n !== l.models.length || pane.kind !== asked.kind) pane = build(l, asked)
  quiet = true
  const gl = renderer.domElement, dpr = to.width / Math.max(1, to.clientWidth), k = Math.min(1, gl.width / to.width, gl.height / to.height), w = Math.floor(to.width * k), h = Math.floor(to.height * k), ratio = renderer.getPixelRatio()
  let cam: THREE.Camera = pane.cam
  if (asked.kind === 'plan') aim(pane, asked, to.width / dpr, to.height / dpr)
  else { const c = (camera as THREE.PerspectiveCamera).clone(); if (c.isPerspectiveCamera) { c.aspect = w / h; c.updateProjectionMatrix() } c.matrixAutoUpdate = false; c.matrixWorld.copy(camera.matrixWorld); c.matrixWorldInverse.copy(camera.matrixWorldInverse); c.matrixWorldAutoUpdate = false; cam = c }
  const target = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear, view = renderer.getViewport(new THREE.Vector4()), scissor = renderer.getScissorTest(), clips = renderer.clippingPlanes
  renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.clippingPlanes = []; renderer.setViewport(0, 0, w / ratio, h / ratio); renderer.setClearColor(paper, 1); renderer.autoClear = true
  renderer.render(pane.scene, cam)
  const c = to.getContext('2d'); if (c) { c.imageSmoothingEnabled = k < 1; c.drawImage(gl, 0, gl.height - h, w, h, 0, 0, to.width, to.height) }
  renderer.setViewport(view); renderer.setScissorTest(scissor); renderer.setClearColor(color, alpha); renderer.autoClear = auto; renderer.clippingPlanes = clips; renderer.setRenderTarget(target)
  size = { w: to.width / dpr, h: to.height / dpr }
  quiet = false
}
/** Null: the page has only its 3D. `alone`: the 3D is behind it, and is not drawn. */
export function second(v: ViewerAPI, s: Second | null, o: { alone?: boolean; paper?: string } = {}): void {
  const l = liveNow(), host = v.splatHost(); if (!l || !host) return
  if (o.paper) paper = new THREE.Color(o.paper).getHex()
  asked = s; l.group.visible = !o.alone; l.pins?.hide(!!o.alone)
  if (!s) { free(); if (hook) { hook.scene.onBeforeRender = hook.was; hook = null } }
  else {
    if (pane?.kind === 'twin' && s.kind === 'twin' && pane.of === l) { pane.u.uDays.value.dispose(); pane.u.uPaint.value.dispose(); pane.u.uDays.value = daysTexture(s.days); pane.u.uPaint.value = paintTexture((s.paint?.length ?? 4) / 4, s.paint ?? undefined) }
    if (!hook) { const scene = host.scene, was = scene.onBeforeRender; hook = { scene, was }; scene.onBeforeRender = function (this: THREE.Scene, ...a: Parameters<THREE.Scene['onBeforeRender']>) { was.apply(this, a); if (a[2] === host.camera()) draw(a[0] as THREE.WebGLRenderer, a[2] as THREE.Camera) } }
  }
  host.requestRender()
}
/** While a film is made at another size, nothing else is drawn with it. */
export const holdSecond = (on: boolean): void => { quiet = on }

// ── What the page asks of the plan ────────────────────────────────────────────

export interface PlanFacts { /** Of what is on the screen, in metres of the scene. */ x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; levels: Array<{ name: string; y: number }>; /** From the metres of the file to the ones of the scene: x + x, z + y, z − y. */ datum: { x: number; y: number; z: number } }
/** The floors of all the models: one that two of them have at the same height is one. */
export async function planFacts(v: ViewerAPI, modelIds: readonly string[]): Promise<PlanFacts | null> {
  const l = liveNow(); if (!l) return null
  const p = pointsNow(l), b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], p[i + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], p[i + k]) }
  const levels: PlanFacts['levels'] = []; for (const id of modelIds) for (const x of await v.getStoreyLevels(id)) if (Number.isFinite(x.y) && !levels.some((o) => Math.abs(o.y - x.y) < 0.4)) levels.push({ name: x.name, y: x.y })
  return { x0: b[0], x1: b[1], y0: b[2], y1: b[3], z0: b[4], z1: b[5], levels: levels.sort((a, c) => a.y - c.y), datum: currentSceneDatum() ?? { x: 0, y: 0, z: 0 } }
}
/** Where the middle of some pieces is: for the pins of the plan. */
export function middlesOf(pieces: readonly number[]): Array<[number, number, number] | null> { const l = liveNow(); return pieces.map((n) => { const m = l && inSight(l, n) ? middleOf(l, n) : null; return m ? [m.x, m.y, m.z] : null }) }
/** The piece that is seen in a point of the plan. */
export function pickPlan(v: ViewerAPI, x: number, z: number): number | null {
  const host = v.splatHost(); if (!pane || pane.kind !== 'plan' || !asked || asked.kind !== 'plan' || !host) return null
  aim(pane, { ...asked, x, z, scale: asked.scale }, 1, 1)
  const { renderer } = host, rt = new THREE.WebGLRenderTarget(1, 1), px = new Uint8Array(4), was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha()
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(pane.pick, pane.cam); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px); renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); rt.dispose()
  aim(pane, asked, size.w, size.h)
  const n = px[0] + px[1] * 256 + px[2] * 65536; return n ? n - 1 : null
}
