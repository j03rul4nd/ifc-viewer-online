// ─── A photo standing in the 3D ──────────────────────────────────────────────
// What the photos of one place ask of the viewer inside their page
// (`ifcviewer:photos`, docs/PHOTOS_SAME_PLACE.md). One at a time, before the eye
// that took it and as wide as its lens, with the colours that the file has: no
// light of the scene is on it. Where the others of the day looked is a small mark.

import * as THREE from 'three'
import type { ViewerAPI } from '../viewer'
import { beginsAt, pictureOf, roseOf, stepBack, type Shot, type V3 } from './shape'

export interface Ask {
  /** Null: none. Absent: the one that is there stays. */
  shot?: Shot | null; picture?: Blob
  /** The others of its day. */
  marks?: readonly Shot[]
  /** From 0, only the model, to 1, only the photo. */
  opacity?: number
  /** Before the eye, or a step behind it. */
  at?: 'eye' | 'back'; /** Without going there little by little. */ still?: boolean
  ink?: 'light' | 'dark'
}
export interface Shown { id: string | null; /** What the screen card holds of it. */ px: [number, number] | null }

const NAME = 'photo-stand', GO_MS = 900
// theme-allow-color: 3D materials, not the page
const INK = { light: '#00827d', dark: '#1fc7bd' }
interface Live { group: THREE.Group; photo: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null; lines: THREE.LineSegments | null; marks: THREE.Group; others: readonly Shot[]; shot: Shot | null; opacity: number; at: 'eye' | 'back'; ink: string; off: () => void; /** Gives the camera back where it begins to see. */ whole: () => void }
/** It never moves by itself: it says each change. Without it the picture at rest was the average of two photos. */
const STILL = (): number => Infinity
let live: Live | null = null, turn = 0, stop: () => void = () => undefined

const vec = (a: V3): { x: number; y: number; z: number } => ({ x: a[0], y: a[1], z: a[2] })
const drop = (o: THREE.Object3D | null): void => { o?.removeFromParent(); o?.traverse((c) => { const m = c as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.MeshBasicMaterial | undefined; mat?.map?.dispose(); mat?.dispose() }) }

export function gone(v: ViewerAPI): void { turn++; stop(); if (!live) return; live.off(); live.whole(); drop(live.group); live = null; v.drawingHost().requestRender() }

function begin(v: ViewerAPI, say: (id: string) => void): Live {
  const group = new THREE.Group(), marks = new THREE.Group(); group.name = NAME; group.userData.redrawEveryMs = STILL; group.add(marks); v.drawingHost().scene.add(group)
  // The net of the floor goes over the photo, and says nothing next to it.
  v.setGridVisible(false)
  return { group, marks, others: [], photo: null, lines: null, shot: null, opacity: 1, at: 'eye', ink: INK.light, off: pressed(v, say), whole: through(v) }
}

/** While one is behind, what is between the camera and who took the photo is not seen (`beginsAt`). It follows whoever turns or comes near. */
function through(v: ViewerAPI): () => void {
  let h = 0, held: { cam: THREE.PerspectiveCamera; was: number } | null = null
  const put = (near: number): void => { const { cam } = held!; if (Math.abs(cam.near - near) > 1e-3) { cam.near = near; cam.updateProjectionMatrix() } }
  const back = (): void => { if (held) { put(held.was); held = null } }
  const look = (): void => {
    h = requestAnimationFrame(look); const l = live, cam = v.splatHost()?.camera() as THREE.PerspectiveCamera | undefined
    if (!l?.shot || l.at !== 'back' || !cam?.isPerspectiveCamera) { back(); return }
    if (held?.cam !== cam) { back(); held = { cam, was: cam.near } }
    put(beginsAt(cam.position.toArray(), pictureOf(l.shot).eye, held.was))
  }
  h = requestAnimationFrame(look); return () => { cancelAnimationFrame(h); back() }
}

/** A press that is not a drag, near one of the marks. */
function pressed(v: ViewerAPI, say: (id: string) => void): () => void {
  const host = v.splatHost(); if (!host) return () => undefined
  const { canvas, camera } = host, p = new THREE.Vector3(); let from: [number, number] | null = null
  const down = (e: PointerEvent): void => { stop(); from = e.button === 0 && e.isPrimary ? [e.clientX, e.clientY] : null }
  const up = (e: PointerEvent): void => {
    const f = from; from = null; if (!f || !live || live.at === 'eye' || Math.hypot(e.clientX - f[0], e.clientY - f[1]) > 5) return
    const r = canvas.getBoundingClientRect(); let best: { id: string; d: number } | null = null
    for (const m of live.marks.children) { if (!m.userData.id) continue; p.copy(m.userData.tip as THREE.Vector3).project(camera()); if (p.z > 1) continue; const d = Math.hypot(r.left + ((p.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - p.y) / 2) * r.height - e.clientY); if (d < (e.pointerType === 'touch' ? 26 : 16) && (!best || d < best.d)) best = { id: m.userData.id as string, d } }
    if (best) say(best.id)
  }
  const wheel = (): void => stop()
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointerup', up); canvas.addEventListener('wheel', wheel, { passive: true })
  return () => { canvas.removeEventListener('pointerdown', down, true); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('wheel', wheel) }
}

/** Under the photo, a ring as the one of the page: what it sees, and an arrow for each of the others. In the air by the eye they covered the photo. */
function drawRing(l: Live): void {
  for (const c of [...l.marks.children]) drop(c)
  if (!l.shot) return
  const { ring, seen, arrows } = roseOf(l.shot, l.others), flat = (tris: readonly V3[], opacity: number): THREE.Mesh => { const g = new THREE.BufferGeometry().setFromPoints(tris.map((p) => new THREE.Vector3(...p))), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: l.ink, toneMapped: false, fog: false, side: THREE.DoubleSide, transparent: true, opacity, depthTest: false })); m.renderOrder = 60; return m }
  const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring.map((p) => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: l.ink, toneMapped: false, depthTest: false, transparent: true, opacity: 0.6 })); line.renderOrder = 60
  l.marks.add(line, flat(seen, 0.3))
  for (const a of arrows) { const o = flat(a.points, 1), mid = new THREE.Vector3(); for (const p of a.points) mid.add(new THREE.Vector3(...p)); o.userData = { id: a.id, tip: mid.multiplyScalar(1 / 3) }; l.marks.add(o) }
}

/** What is over the model, by where one is: before the eye nothing hides the photo; from behind, what is in front of it does. */
function dress(l: Live): void {
  const eye = l.at === 'eye'; l.marks.visible = !eye; if (l.lines) l.lines.visible = !eye
  if (l.photo) { const m = l.photo.material; m.depthTest = !eye; m.depthWrite = !eye && l.opacity >= 1; m.opacity = l.opacity; m.transparent = eye || l.opacity < 1; m.needsUpdate = true; l.photo.visible = l.opacity > 0 }
}

async function put(v: ViewerAPI, l: Live, shot: Shot, picture: Blob | undefined, mine: number): Promise<[number, number] | null> {
  // Its first row is the one below, as the screen card reads it.
  const bmp = picture ? await createImageBitmap(picture, { imageOrientation: 'flipY' }).catch(() => null) : null
  if (mine !== turn || live !== l) { bmp?.close(); throw new Error('Another one was asked for') }
  drop(l.photo); drop(l.lines); l.photo = l.lines = null; l.shot = shot; if (!bmp) return null
  const map = new THREE.Texture(bmp as unknown as HTMLImageElement); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.generateMipmaps = true; map.anisotropy = v.splatHost()?.renderer.capabilities.getMaxAnisotropy() ?? 1; map.needsUpdate = true
  const px: [number, number] = [bmp.width, bmp.height]; map.onUpdate = () => { bmp.close(); map.onUpdate = null }
  const { corners, right, up, ahead, middle, w, h } = pictureOf(shot), geo = new THREE.PlaneGeometry(w, h), look = new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false }), mesh = new THREE.Mesh(geo, look)
  // Between two sizes of it the card takes the blurred one: a little towards the sharp one, as it is seen in the page.
  look.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D( map, vMapUv, -0.8 );') }
  mesh.matrixAutoUpdate = false; mesh.matrix.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...ahead).negate()).setPosition(...middle); mesh.renderOrder = 50; mesh.name = 'photo'
  const [a, b, c, d] = corners.map((x) => new THREE.Vector3(...x)), g = new THREE.BufferGeometry().setFromPoints([a, b, b, c, c, d, d, a])
  l.photo = mesh; l.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: l.ink, toneMapped: false })); l.lines.renderOrder = 51
  l.group.add(mesh, l.lines); l.group.updateMatrixWorld(true); return px
}

/** At rest the viewer shows the mean of many drawings and lets the old one go slowly: the ring of the photo before stayed on the floor as a ghost. A move of a tenth of a millimetre starts it again. */
let side = 1
function afresh(v: ViewerAPI): void {
  const c = v.getCameraViewpoint(); if (c) { side = -side; v.setCameraLookAt({ x: c.position.x + side * 1e-4, y: c.position.y, z: c.position.z }, { x: c.target.x + side * 1e-4, y: c.target.y, z: c.target.z }, false) }
  v.drawingHost().requestRender()
}

/** Little by little, and whoever takes the mouse stops it. */
function goTo(v: ViewerAPI, to: { position: V3; target: V3 }, still: boolean): Promise<void> {
  stop(); const c = v.getCameraViewpoint(); if (still || !c) { v.setCameraLookAt(vec(to.position), vec(to.target), false); return Promise.resolve() }
  const p0: V3 = [c.position.x, c.position.y, c.position.z], t0: V3 = [c.target.x, c.target.y, c.target.z], began = performance.now()
  return new Promise((done) => {
    let h = 0; const step = (): void => { const f = Math.min(1, (performance.now() - began) / GO_MS), k = f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2, mix = (a: V3, b: V3): V3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as V3; v.setCameraLookAt(vec(mix(p0, to.position)), vec(mix(t0, to.target)), false); if (f < 1) h = requestAnimationFrame(step); else done() }
    stop = () => { cancelAnimationFrame(h); stop = () => undefined; done() }; step()
  })
}

export async function photos(v: ViewerAPI, a: Ask, say: (id: string) => void): Promise<Shown> {
  const l = live ??= begin(v, say); let px: Shown['px'] = null
  if (a.ink) l.ink = INK[a.ink]
  if (a.shot === null) { turn++; drop(l.photo); drop(l.lines); l.photo = l.lines = null; l.shot = null } else if (a.shot) px = await put(v, l, a.shot, a.picture, ++turn)
  if (a.opacity !== undefined) l.opacity = Math.max(0, Math.min(1, a.opacity))
  if (a.marks) l.others = a.marks
  if (a.marks || a.shot !== undefined || a.ink) drawRing(l)
  if (a.at && l.shot) {
    const back = stepBack(l.shot)
    // Going back in, what was in front of it hides it until the end.
    if (a.at === 'back') { l.at = 'back'; dress(l); await goTo(v, back.back, !!a.still) } else { await goTo(v, back.eye, !!a.still); if (live === l) l.at = 'eye' }
  }
  if (live !== l) return { id: null, px: null }
  dress(l); l.group.updateMatrixWorld(true); afresh(v); return { id: l.shot?.id ?? null, px }
}
