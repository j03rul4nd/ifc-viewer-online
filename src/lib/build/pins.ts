// ─── What people put on the model, over the 3D ────────────────────────────────
// A pin is a button of the page over its piece: it can be pressed with a finger,
// reached with the keyboard and read aloud, which a drawing in the 3D cannot.
// They follow the camera from inside the drawing of each frame. Pure but `Pins`.

import * as THREE from 'three'

export type PinTone = 'plain' | 'open' | 'closed' | 'mine'
/** `piece`: by its place; `at`: scene metres. */
export interface PinSpot { id: string; piece?: number; at?: [number, number, number]; tone: PinTone; label: string }
export interface Seen { x: number; y: number; ids: string[] }

/** The ones that would fall one over another are one, with its number. `l`: on the screen, in dots. */
export function near(l: ReadonlyArray<{ id: string; x: number; y: number }>, reach: number): Seen[] {
  const out: Seen[] = []
  for (const p of l) { const o = out.find((q) => Math.abs(q.x - p.x) < reach && Math.abs(q.y - p.y) < reach); if (o) o.ids.push(p.id); else out.push({ x: p.x, y: p.y, ids: [p.id] }) }
  return out
}

// theme-allow-color: over the 3D, which is not the page and does not have its variables
const INK = { light: { ink: '#1c1b18', paper: '#ffffff', open: '#c2331d', mine: '#0a7f79' }, dark: { ink: '#f4f3f0', paper: '#26251f', open: '#ff8a70', mine: '#35c9bf' } }
const LOOK = (t: PinTone, c: (typeof INK)['light'], n: number): string => (n > 1 ? `min-width:22px;height:22px;padding:0 5px;background:${c.paper};color:${c.ink};border:1.5px solid ${c.ink}` : t === 'open' ? `width:16px;height:16px;background:${c.paper};border:4px solid ${c.open}` : t === 'mine' ? `width:16px;height:16px;background:${c.mine};border:2px solid ${c.paper}` : t === 'closed' ? `width:18px;height:18px;background:${c.ink};color:${c.paper};border:1.5px solid ${c.paper}` : `width:14px;height:14px;background:${c.ink};border:2px solid ${c.paper}`)

export class Pins {
  private box = document.createElement('div'); private marker: THREE.Mesh; private list: PinSpot[] = []; private made = new Map<string, HTMLButtonElement>(); private theme: 'light' | 'dark' = 'light'; private was = ''
  constructor(private canvas: HTMLCanvasElement, private scene: THREE.Object3D, private centre: (piece: number) => THREE.Vector3 | null, private on: (ids: string[]) => void) {
    this.box.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3'
    ;(canvas.parentElement ?? document.body).appendChild(this.box)
    // One triangle that draws nothing: with it, the camera of each frame is told.
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3))
    this.marker = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }))
    this.marker.frustumCulled = false; this.marker.name = 'build-pins'; this.marker.onBeforeRender = (_r, _s, cam) => this.place(cam); scene.add(this.marker)
  }
  /** The camera of the screen: another picture of the same scene (a plan, a film) does not move them. */
  camera: (() => THREE.Camera) | null = null
  set(l: PinSpot[], theme?: 'light' | 'dark'): void { this.list = l; if (theme) this.theme = theme; this.was = ''; this.marker.visible = l.length > 0; if (!l.length) this.draw([]) }
  look(theme: 'light' | 'dark'): void { if (theme !== this.theme) { this.theme = theme; this.was = '' } }
  hide(on: boolean): void { this.box.style.visibility = on ? 'hidden' : '' }
  private place(cam: THREE.Camera): void {
    if (this.camera && this.camera() !== cam) return
    const e = cam.matrixWorld.elements, p = (cam as THREE.PerspectiveCamera).projectionMatrix.elements, w = this.canvas.clientWidth, h = this.canvas.clientHeight, key = `${e.map((x) => x.toFixed(3)).join()}|${p[0]}|${p[5]}|${p[8]}|${w}|${h}`
    if (key === this.was) return
    this.was = key
    const v = new THREE.Vector3(), l = this.list.flatMap((q) => { const c = q.at ? v.set(...q.at) : q.piece === undefined ? null : this.centre(q.piece); if (!c) return []; v.copy(c).project(cam); return v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02 ? [] : [{ id: q.id, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h }] })
    this.draw(near(l, 20))
  }
  private draw(l: Seen[]): void {
    const by = new Map(this.list.map((q) => [q.id, q])), left = new Set(this.made.keys()), c = INK[this.theme]
    for (const s of l) {
      const q = by.get(s.ids[0]); if (!q) continue
      const k = s.ids[0]; let b = this.made.get(k); left.delete(k)
      if (!b) { b = document.createElement('button'); b.type = 'button'; this.made.set(k, b); this.box.appendChild(b); b.addEventListener('pointerdown', (e) => e.stopPropagation()) }
      const n = s.ids.length, tag = `${n}|${q.tone}|${this.theme}|${q.label}`
      if (b.dataset.tag !== tag) {
        b.dataset.tag = tag; b.textContent = n > 1 ? String(n) : q.tone === 'closed' ? '✓' : ''; b.title = n > 1 ? s.ids.slice(0, 6).map((x) => by.get(x)?.label ?? '').join('\n') : q.label; b.setAttribute('aria-label', b.title)
        // theme-allow-color: its shadow over the 3D
        b.style.cssText = `position:absolute;left:0;top:0;box-sizing:border-box;border-radius:999px;display:grid;place-items:center;pointer-events:auto;cursor:pointer;font:600 12px/1 system-ui,sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.35);${LOOK(q.tone, c, n)}`
      }
      b.onclick = () => this.on(s.ids); b.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%)`
    }
    for (const k of left) { this.made.get(k)!.remove(); this.made.delete(k) }
  }
  dispose(): void { this.marker.removeFromParent(); this.marker.geometry.dispose(); (this.marker.material as THREE.Material).dispose(); this.box.remove(); this.made.clear() }
}
