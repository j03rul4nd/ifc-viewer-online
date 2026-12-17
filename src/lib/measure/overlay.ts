// ─── overlay ──────────────────────────────────────────────────────────────────
// Drawing primitives for measurement and section gizmos: thick lines, round
// end-point dots, translucent fills and HTML labels.
//
// NEVER CLIPPED. Section planes are global renderer planes, and three applies
// global planes to every built-in material with no opt-out. A dimension drawn
// across a cut, or the handle that moves the cut, must not be sliced by it — so
// every material here is a ShaderMaterial with `clipping: false`, which is the
// one kind three leaves alone.
//
// TWO PASSES PER STROKE. A line drawn with the depth test is hidden by the model
// as soon as it runs behind a column; drawn without it, it floats over walls
// with no hint that it is behind them. So each stroke is drawn twice: solid
// where it is in view and faint where it is occluded, which reads as depth
// without losing the measurement.

import * as THREE from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { getSceneTheme, getSceneThemeName, subscribeSceneTheme, type SceneTheme } from '../../theme/sceneTheme'

export const OVERLAY_COLORS = {
  distance: 0xFFB224,
  path: 0xFFB224,
  area: 0x3DD68C,
  angle: 0xF76B8A,
  point: 0xB49CFF,
  dimension: 0x5EEAD4,
  /** Theme-dependent: read at use time (see sceneTheme). */
  get preview(): number { return hex(getSceneTheme().measurePreview) },
  get highlight(): number { return hex(getSceneTheme().measureHighlight) },
  axisX: 0xFF5A5A,
  axisY: 0x4CD964,
  axisZ: 0x4C8DFF,
  get section(): number { return hex(getSceneTheme().measureHighlight) },
} as const

function hex(css: string): number { return parseInt(css.slice(1), 16) }

// Live theme switch: every overlay colour is tracked, and one that currently
// holds a theme-dependent value is recoloured in place when the theme changes.
// Kind colours (distance, area, axes...) are the same in both themes.
const trackedColors = new Set<THREE.Color>()
function trackColor(c: THREE.Color): THREE.Color { trackedColors.add(c); return c }
function themedHexes(t: SceneTheme): [number, number] { return [hex(t.measurePreview), hex(t.measureHighlight)] }
let lastHexes = themedHexes(getSceneTheme())
subscribeSceneTheme((t) => {
  const prev = lastHexes
  const next = themedHexes(t)
  lastHexes = next
  for (const c of trackedColors) {
    const i = prev.indexOf(c.getHex())
    if (i >= 0) c.setHex(next[i])
  }
})

/** Above the model and its selection box; below nothing that matters. */
const ORDER = { fill: 990, ghost: 995, line: 1000, dots: 1005 }

function lineMaterial(color: number, width: number, opacity: number, depthTest: boolean, dashed: boolean): LineMaterial {
  const m = new LineMaterial({
    color,
    linewidth: width,
    transparent: true,
    opacity,
    depthTest,
    depthWrite: false,
    dashed,
    dashSize: 0.12,
    gapSize: 0.08,
  })
  m.clipping = false
  m.toneMapped = false
  trackColor(m.color)
  return m
}

export interface StrokeOptions {
  color: number
  /** CSS pixels. */
  width?: number
  dashed?: boolean
  /** Draw the faint occluded pass as well (default true). */
  ghost?: boolean
  closed?: boolean
}

/** A polyline drawn in screen-space pixels, solid where visible, faint where hidden. */
export class Stroke {
  readonly object = new THREE.Group()
  private readonly front: Line2
  private readonly back: Line2 | null
  private readonly geometry = new LineGeometry()
  private readonly frontMat: LineMaterial
  private readonly backMat: LineMaterial | null
  private closed: boolean
  private drawn = false
  private resting = false
  private flat: number[] = []
  private dashed: boolean

  constructor(options: StrokeOptions) {
    const width = options.width ?? 2.5
    this.closed = options.closed ?? false
    this.dashed = options.dashed ?? false
    this.frontMat = lineMaterial(options.color, width, 1, true, this.dashed)
    this.front = new Line2(this.geometry, this.frontMat)
    this.front.renderOrder = ORDER.line
    this.front.frustumCulled = false
    this.front.onBeforeRender = (renderer) => { renderer.getSize(this.frontMat.resolution) }
    this.object.add(this.front)
    if (options.ghost !== false) {
      this.backMat = lineMaterial(options.color, Math.max(1, width - 0.5), 0.32, false, this.dashed)
      this.back = new Line2(this.geometry, this.backMat)
      this.back.renderOrder = ORDER.ghost
      this.back.frustumCulled = false
      this.back.onBeforeRender = (renderer) => { renderer.getSize(this.backMat!.resolution) }
      this.object.add(this.back)
    } else {
      this.backMat = null
      this.back = null
    }
    this.object.visible = false
  }

  /** Drawn by the shared batch for now (see RestBatch): keep the shape, skip the draw. */
  setResting(on: boolean): void { this.resting = on; this.object.visible = this.drawn && !on }


  setPoints(points: readonly THREE.Vector3[]): void {
    const pts = this.closed && points.length > 2 ? [...points, points[0]] : points
    if (pts.length < 2) { this.drawn = false; this.object.visible = false; return }
    const flat: number[] = []
    for (const p of pts) flat.push(p.x, p.y, p.z)
    this.flat = flat
    this.geometry.setPositions(flat)
    if (this.dashed) {
      this.front.computeLineDistances()
      this.back?.computeLineDistances()
    }
    this.drawn = true
    this.object.visible = !this.resting
  }

  addTo(batch: RestBatch): void {
    if (!this.drawn) return
    const f = this.flat, out = batch.lines(this.frontMat.linewidth, !!this.backMat)
    for (let i = 3; i < f.length; i += 3) out.add(f, i - 3, i, this.frontMat.color)
  }

  setColor(color: number): void {
    this.frontMat.color.setHex(color)
    this.backMat?.color.setHex(color)
  }

  setWidth(width: number): void {
    this.frontMat.linewidth = width
    if (this.backMat) this.backMat.linewidth = Math.max(1, width - 0.5)
  }

  /** Dash length in world units — call when the scale of the scene changes. */
  setDashScale(worldPerPx: number): void {
    if (!this.dashed) return
    for (const m of [this.frontMat, this.backMat]) {
      if (!m) continue
      m.dashSize = worldPerPx * 8
      m.gapSize = worldPerPx * 6
    }
  }

  dispose(): void {
    this.object.removeFromParent()
    this.geometry.dispose()
    trackedColors.delete(this.frontMat.color)
    if (this.backMat) trackedColors.delete(this.backMat.color)
    this.frontMat.dispose()
    this.backMat?.dispose()
  }
}

/** Many independent segments in one draw (box edges, arrow heads). */
export class Segments {
  readonly object = new THREE.Group()
  private readonly geometry = new LineSegmentsGeometry()
  private readonly frontMat: LineMaterial
  private readonly backMat: LineMaterial | null
  private readonly front: LineSegments2
  private readonly back: LineSegments2 | null
  private drawn = false
  private resting = false
  private flat: number[] = []

  constructor(options: { color: number; width?: number; ghost?: boolean; opacity?: number }) {
    const width = options.width ?? 2
    this.frontMat = lineMaterial(options.color, width, options.opacity ?? 1, true, false)
    this.front = new LineSegments2(this.geometry, this.frontMat)
    this.front.renderOrder = ORDER.line
    this.front.frustumCulled = false
    this.front.onBeforeRender = (renderer) => { renderer.getSize(this.frontMat.resolution) }
    this.object.add(this.front)
    if (options.ghost !== false) {
      this.backMat = lineMaterial(options.color, Math.max(1, width - 0.5), 0.3 * (options.opacity ?? 1), false, false)
      this.back = new LineSegments2(this.geometry, this.backMat)
      this.back.renderOrder = ORDER.ghost
      this.back.frustumCulled = false
      this.back.onBeforeRender = (renderer) => { renderer.getSize(this.backMat!.resolution) }
      this.object.add(this.back)
    } else {
      this.backMat = null
      this.back = null
    }
    this.object.visible = false
  }

  /** Drawn by the shared batch for now (see RestBatch): keep the shape, skip the draw. */
  setResting(on: boolean): void { this.resting = on; this.object.visible = this.drawn && !on }


  /** Pairs of points: [a0, b0, a1, b1, …]. */
  setSegments(points: readonly THREE.Vector3[]): void {
    if (points.length < 2) { this.drawn = false; this.object.visible = false; return }
    const flat: number[] = []
    for (const p of points) flat.push(p.x, p.y, p.z)
    this.flat = flat
    this.geometry.setPositions(flat)
    this.drawn = true
    this.object.visible = !this.resting
  }

  addTo(batch: RestBatch): void {
    if (!this.drawn) return
    const f = this.flat, out = batch.lines(this.frontMat.linewidth, !!this.backMat)
    for (let i = 0; i + 5 < f.length; i += 6) out.add(f, i, i + 3, this.frontMat.color)
  }

  setColor(color: number): void {
    this.frontMat.color.setHex(color)
    this.backMat?.color.setHex(color)
  }

  setWidth(width: number): void {
    this.frontMat.linewidth = width
    if (this.backMat) this.backMat.linewidth = Math.max(1, width - 0.5)
  }

  dispose(): void {
    this.object.removeFromParent()
    this.geometry.dispose()
    trackedColors.delete(this.frontMat.color)
    if (this.backMat) trackedColors.delete(this.backMat.color)
    this.frontMat.dispose()
    this.backMat?.dispose()
  }
}

// ── Dots ──────────────────────────────────────────────────────────────────────

const DOT_VERTEX = /* glsl */`
  uniform float size;
  uniform float pixelRatio;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = size * pixelRatio;
  }
`
const DOT_FRAGMENT = /* glsl */`
  uniform vec3 color;
  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float r = length(c);
    if (r > 0.5) discard;
    // Dark rim so a dot stays legible on a white wall as well as a black sky.
    vec3 col = r > 0.34 ? vec3(0.004, 0.004, 0.006) : color;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

/** Screen-sized round markers at vertices. Always on top: a vertex is a target. */
export class Dots {
  readonly object: THREE.Points
  private readonly geometry = new THREE.BufferGeometry()
  private readonly material: THREE.ShaderMaterial
  private drawn = false
  private resting = false

  constructor(color: number, sizePx = 9) {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: trackColor(new THREE.Color(color)) },
        size: { value: sizePx },
        pixelRatio: { value: 1 },
      },
      vertexShader: DOT_VERTEX,
      fragmentShader: DOT_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    })
    this.object = new THREE.Points(this.geometry, this.material)
    this.object.renderOrder = ORDER.dots
    this.object.frustumCulled = false
    this.object.onBeforeRender = (renderer) => {
      this.material.uniforms.pixelRatio.value = renderer.getPixelRatio()
    }
    this.object.visible = false
  }

  /** Drawn by the shared batch for now (see RestBatch): keep the shape, skip the draw. */
  setResting(on: boolean): void { this.resting = on; this.object.visible = this.drawn && !on }


  setPoints(points: readonly THREE.Vector3[]): void {
    if (points.length === 0) { this.drawn = false; this.object.visible = false; return }
    const flat = new Float32Array(points.length * 3)
    points.forEach((p, i) => { flat[i * 3] = p.x; flat[i * 3 + 1] = p.y; flat[i * 3 + 2] = p.z })
    this.geometry.setAttribute('position', new THREE.BufferAttribute(flat, 3))
    this.geometry.computeBoundingSphere()
    this.drawn = true
    this.object.visible = !this.resting
  }

  addTo(batch: RestBatch): void {
    if (this.drawn) batch.dots(this.geometry.getAttribute('position').array, this.material.uniforms.color.value as THREE.Color, this.material.uniforms.size.value as number)
  }

  setColor(color: number): void { (this.material.uniforms.color.value as THREE.Color).setHex(color) }
  setSize(px: number): void { this.material.uniforms.size.value = px }

  dispose(): void {
    this.object.removeFromParent()
    trackedColors.delete(this.material.uniforms.color.value as THREE.Color)
    this.geometry.dispose()
    this.material.dispose()
  }
}

// ── Everything at rest, in a few draws ────────────────────────────────────────
// A measurement on its own is three draws (line, ghost, dots). Two hundred of
// them were six hundred, on every frame the camera moved. Only the selected and
// the hovered one need to change by themselves, so the rest are merged here: one
// draw per line width and pass, and one for all the dots.

class LineBucket {
  readonly positions: number[] = []
  readonly colors: number[] = []
  constructor(readonly width: number, readonly ghost: boolean) {}
  add(flat: ArrayLike<number>, a: number, b: number, c: THREE.Color): void {
    this.positions.push(flat[a], flat[a + 1], flat[a + 2], flat[b], flat[b + 1], flat[b + 2])
    this.colors.push(c.r, c.g, c.b, c.r, c.g, c.b)
  }
}

const REST_DOT_VERTEX = /* glsl */`
  attribute vec3 dotColor;
  attribute float dotSize;
  uniform float pixelRatio;
  varying vec3 vColor;
  void main() {
    vColor = dotColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = dotSize * pixelRatio;
  }
`
const REST_DOT_FRAGMENT = DOT_FRAGMENT.replace('uniform vec3 color;', 'varying vec3 vColor;').replace(': color;', ': vColor;')

export class RestBatch {
  readonly object = new THREE.Group()
  private buckets = new Map<string, LineBucket>()
  private dotPos: number[] = []
  private dotCol: number[] = []
  private dotSize: number[] = []

  /** Start over; what is on screen stays until `end`. */
  begin(): void { this.buckets = new Map(); this.dotPos = []; this.dotCol = []; this.dotSize = [] }

  lines(width: number, ghost: boolean): LineBucket {
    const key = `${width}|${ghost}`
    let b = this.buckets.get(key)
    if (!b) { b = new LineBucket(width, ghost); this.buckets.set(key, b) }
    return b
  }

  dots(positions: ArrayLike<number>, c: THREE.Color, size: number): void {
    for (let i = 0; i + 2 < positions.length; i += 3) {
      this.dotPos.push(positions[i], positions[i + 1], positions[i + 2])
      this.dotCol.push(c.r, c.g, c.b)
      this.dotSize.push(size)
    }
  }

  end(): void {
    this.empty()
    for (const b of this.buckets.values()) {
      if (!b.positions.length) continue
      const geometry = new LineSegmentsGeometry()
      geometry.setPositions(b.positions)
      geometry.setColors(b.colors)
      for (const pass of b.ghost ? ['ghost', 'line'] as const : ['line'] as const) {
        const front = pass === 'line'
        const m = lineMaterial(0xffffff, front ? b.width : Math.max(1, b.width - 0.5), front ? 1 : 0.32, front, false)
        trackedColors.delete(m.color)
        m.vertexColors = true
        const mesh = new LineSegments2(geometry, m)
        mesh.renderOrder = ORDER[pass]
        mesh.frustumCulled = false
        mesh.onBeforeRender = (renderer) => { renderer.getSize(m.resolution) }
        this.object.add(mesh)
      }
    }
    if (this.dotPos.length) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.dotPos, 3))
      geometry.setAttribute('dotColor', new THREE.Float32BufferAttribute(this.dotCol, 3))
      geometry.setAttribute('dotSize', new THREE.Float32BufferAttribute(this.dotSize, 1))
      const m = new THREE.ShaderMaterial({ uniforms: { pixelRatio: { value: 1 } }, vertexShader: REST_DOT_VERTEX, fragmentShader: REST_DOT_FRAGMENT, depthTest: false, depthWrite: false, transparent: true })
      const points = new THREE.Points(geometry, m)
      points.renderOrder = ORDER.dots
      points.frustumCulled = false
      points.onBeforeRender = (renderer) => { m.uniforms.pixelRatio.value = renderer.getPixelRatio() }
      this.object.add(points)
    }
    this.begin()
  }

  private empty(): void {
    for (const o of [...this.object.children] as THREE.Mesh[]) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose() }
  }

  dispose(): void { this.empty(); this.object.removeFromParent() }
}

// ── Fill ──────────────────────────────────────────────────────────────────────

const FILL_VERTEX = /* glsl */`
  void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const FILL_FRAGMENT = /* glsl */`
  uniform vec3 color;
  uniform float opacity;
  void main() {
    gl_FragColor = vec4(color, opacity);
    #include <colorspace_fragment>
  }
`

/**
 * Triangulate a planar 3D polygon: project it onto its own plane, let three's
 * ear-clipper do the 2D work, and keep the 3D vertices. Handles concave rooms.
 */
export function triangulatePolygon(points: readonly THREE.Vector3[]): number[] {
  if (points.length < 3) return []
  const normal = new THREE.Vector3()
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    normal.x += (a.y - b.y) * (a.z + b.z)
    normal.y += (a.z - b.z) * (a.x + b.x)
    normal.z += (a.x - b.x) * (a.y + b.y)
  }
  if (normal.lengthSq() < 1e-18) return []
  normal.normalize()
  const u = Math.abs(normal.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(normal).normalize() : new THREE.Vector3(1, 0, 0).cross(normal).normalize()
  const v = normal.clone().cross(u)
  const contour = points.map((p) => new THREE.Vector2(p.dot(u), p.dot(v)))
  const tris = THREE.ShapeUtils.triangulateShape(contour, [])
  return tris.flat()
}

/** A translucent polygon fill, visible through geometry. */
export class Fill {
  readonly object: THREE.Mesh
  private readonly geometry = new THREE.BufferGeometry()
  private readonly material: THREE.ShaderMaterial

  constructor(color: number, opacity = 0.18) {
    this.material = new THREE.ShaderMaterial({
      uniforms: { color: { value: trackColor(new THREE.Color(color)) }, opacity: { value: opacity } },
      vertexShader: FILL_VERTEX,
      fragmentShader: FILL_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    this.object = new THREE.Mesh(this.geometry, this.material)
    this.object.renderOrder = ORDER.fill
    this.object.frustumCulled = false
    this.object.visible = false
  }

  setPolygon(points: readonly THREE.Vector3[], indices?: readonly number[]): void {
    const idx = indices ?? triangulatePolygon(points)
    if (points.length < 3 || idx.length < 3) { this.object.visible = false; return }
    const flat = new Float32Array(points.length * 3)
    points.forEach((p, i) => { flat[i * 3] = p.x; flat[i * 3 + 1] = p.y; flat[i * 3 + 2] = p.z })
    this.geometry.setAttribute('position', new THREE.BufferAttribute(flat, 3))
    this.geometry.setIndex([...idx])
    this.geometry.computeBoundingSphere()
    this.object.visible = true
  }

  /** Two triangles for a quad given as four corners in order. */
  setQuad(corners: readonly THREE.Vector3[]): void {
    this.setPolygon(corners, [0, 1, 2, 0, 2, 3])
  }

  setColor(color: number): void { (this.material.uniforms.color.value as THREE.Color).setHex(color) }
  setOpacity(opacity: number): void { this.material.uniforms.opacity.value = opacity }

  dispose(): void {
    this.object.removeFromParent()
    trackedColors.delete(this.material.uniforms.color.value as THREE.Color)
    this.geometry.dispose()
    this.material.dispose()
  }
}

// ── Labels ────────────────────────────────────────────────────────────────────

export interface LabelHandlers {
  onClick?: () => void
  onDelete?: () => void
  onHover?: (hovering: boolean) => void
}

/**
 * An HTML value tag anchored to a world point (rendered by the viewer's
 * CSS2DRenderer, so it is crisp at any zoom and costs nothing on the GPU).
 * Clicking it selects its measurement; its × deletes it.
 */
export class Label {
  readonly object: CSS2DObject
  readonly element: HTMLDivElement
  private readonly valueEl: HTMLSpanElement
  private readonly deleteEl: HTMLButtonElement | null

  constructor(kind: string, handlers: LabelHandlers = {}, options: { sub?: boolean; deleteTitle?: string } = {}) {
    const el = document.createElement('div')
    el.className = options.sub ? 'pv-mlabel pv-mlabel--sub' : 'pv-mlabel'
    el.dataset.kind = kind
    const dot = document.createElement('span')
    dot.className = 'pv-mlabel__dot'
    el.appendChild(dot)
    this.valueEl = document.createElement('span')
    this.valueEl.className = 'pv-mlabel__value'
    el.appendChild(this.valueEl)
    if (handlers.onDelete) {
      const del = document.createElement('button')
      del.type = 'button'
      del.className = 'pv-mlabel__del'
      del.textContent = '×'
      del.title = options.deleteTitle ?? ''
      del.setAttribute('aria-label', options.deleteTitle ?? 'Delete')
      del.addEventListener('pointerdown', (e) => { e.stopPropagation() })
      del.addEventListener('click', (e) => { e.stopPropagation(); handlers.onDelete?.() })
      el.appendChild(del)
      this.deleteEl = del
    } else {
      this.deleteEl = null
    }
    if (handlers.onClick) {
      el.classList.add('pv-mlabel--interactive')
      el.addEventListener('pointerdown', (e) => { e.stopPropagation() })
      el.addEventListener('click', (e) => { e.stopPropagation(); handlers.onClick?.() })
    }
    if (handlers.onHover) {
      el.addEventListener('pointerenter', () => handlers.onHover?.(true))
      el.addEventListener('pointerleave', () => handlers.onHover?.(false))
    }
    this.element = el
    this.object = new CSS2DObject(el)
    this.object.visible = false
  }

  setText(text: string): void {
    if (this.valueEl.textContent !== text) this.valueEl.textContent = text
  }

  private crowded = false

  setPosition(p: THREE.Vector3): void {
    this.object.position.copy(p)
    this.object.visible = !this.crowded
  }

  /** No room for it in this view: it steps aside until there is. */
  setCrowded(on: boolean): void { if (on !== this.crowded) { this.crowded = on; this.object.visible = !on } }
  get isCrowded(): boolean { return this.crowded }

  setState(state: { selected?: boolean; hovered?: boolean; muted?: boolean }): void {
    this.element.classList.toggle('is-selected', !!state.selected)
    this.element.classList.toggle('is-hovered', !!state.hovered)
    this.element.classList.toggle('is-muted', !!state.muted)
  }

  /** Requirement status: a green or red rim and a ✓/✗ — in captures too. */
  setCheck(status: 'pass' | 'fail' | null): void {
    if (status) this.element.dataset.check = status
    else delete this.element.dataset.check
  }

  get check(): 'pass' | 'fail' | null {
    const c = this.element.dataset.check
    return c === 'pass' || c === 'fail' ? c : null
  }

  setDeleteTitle(title: string): void {
    if (!this.deleteEl) return
    this.deleteEl.title = title
    this.deleteEl.setAttribute('aria-label', title)
  }

  get text(): string { return this.valueEl.textContent ?? '' }
  get kind(): string { return this.element.dataset.kind ?? '' }
  get isSub(): boolean { return this.element.classList.contains('pv-mlabel--sub') }
  get isSelected(): boolean { return this.element.classList.contains('is-selected') }

  /** Shown: its own flag and every ancestor's (what CSS2DRenderer draws). */
  isShown(): boolean {
    for (let o: THREE.Object3D | null = this.object; o; o = o.parent) if (!o.visible) return false
    return true
  }

  dispose(): void {
    this.object.removeFromParent()
    this.element.remove()
  }
}

// ── Labels in a picture ───────────────────────────────────────────────────────
// The HTML labels live in the DOM, so a screenshot of the WebGL canvas had the
// lines of every measurement and none of its numbers. These paint the same tag
// into a 2D canvas, from the same text and anchor, so a captured view carries
// its dimensions.

const LABEL_INK: Record<string, string> = {
  distance: '#E9A23B', path: '#E9A23B', area: '#3DD68C', angle: '#F76B8A', point: '#c8a97e',
  'axis-x': '#FF5A5A', 'axis-y': '#4CD964', 'axis-z': '#4C8DFF',
}

/**
 * Paint `label` with its anchor at canvas pixel (x, y). `s` is canvas pixels
 * per CSS pixel, so the tag keeps its on-screen size in a hi-res capture.
 */
const CHECK_INK = { pass: '#3DD68C', fail: '#FF5A5A' } as const

/** Pill colours; light mirrors the light tokens used in measure.css. */
const DARK_CHIP = { bg: 'rgba(10,10,14,0.86)', subBg: 'rgba(10,10,14,0.74)', rim: 'rgba(255,255,255,0.12)', text: '#F2F3F5', subMix: 0 }
const LIGHT_CHIP = { bg: 'rgba(255,255,255,0.9)', subBg: 'rgba(255,255,255,0.82)', rim: 'rgba(28,27,22,0.16)', text: '#1C1B16', subMix: 0.45 }

function mixToward(css: string, target: string, t: number): string {
  if (!t) return css
  return '#' + new THREE.Color(css).lerp(new THREE.Color(target), t).getHexString()
}

export function paintLabel(ctx: CanvasRenderingContext2D, label: Label, x: number, y: number, s: number): void {
  const text = label.text
  if (!text) return
  const sub = label.isSub
  const ink = LABEL_INK[label.kind] ?? '#E9A23B'
  // Same look as measure.css for the current theme.
  const chip = getSceneThemeName() === 'light' ? LIGHT_CHIP : DARK_CHIP
  const size = (sub ? 10.5 : 11.5) * s
  const lines = text.split('\n')
  ctx.save()
  ctx.font = `600 ${size}px Geist, ui-sans-serif, system-ui, sans-serif`
  ctx.textBaseline = 'middle'
  const lineH = size * 1.3
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width))
  const dotW = sub ? 0 : 7 * s + 6 * s
  const padX = (sub ? 6 : 8) * s
  const padY = (sub ? 1 : 3) * s
  const w = padX * 2 + dotW + textW
  const h = padY * 2 + lineH * lines.length
  // Same anchoring as CSS2DObject.center: the default centres the tag.
  const cx = label.object.center.x
  const cy = label.object.center.y
  const left = x - w * cx
  const top = y - h * cy
  const r = (sub ? 6 : 8) * s
  ctx.beginPath()
  ctx.roundRect(left, top, w, h, r)
  ctx.fillStyle = sub ? chip.subBg : chip.bg
  ctx.fill()
  ctx.lineWidth = Math.max(1, s)
  const check = label.check
  ctx.lineWidth = check ? Math.max(1.5, 1.5 * s) : Math.max(1, s)
  ctx.strokeStyle = check ? CHECK_INK[check] : label.isSelected ? ink : chip.rim
  ctx.stroke()
  if (!sub) {
    ctx.beginPath()
    ctx.arc(left + padX + 3.5 * s, lines.length > 1 ? top + padY + lineH / 2 : top + h / 2, 3.5 * s, 0, Math.PI * 2)
    ctx.fillStyle = ink
    ctx.fill()
  }
  ctx.fillStyle = sub ? mixToward(ink, chip.text, chip.subMix) : chip.text
  lines.forEach((line, i) => {
    ctx.fillText(line, left + padX + dotW, top + padY + lineH * (i + 0.5))
  })
  ctx.restore()
}

/** Size of a screen pixel in world units at `point` — for constant-size gizmos. */
export function pixelWorldSize(camera: THREE.Camera, point: THREE.Vector3, viewportHeight: number): number {
  const persp = camera as THREE.PerspectiveCamera
  if (persp.isPerspectiveCamera) {
    const d = camera.position.distanceTo(point)
    return (2 * d * Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2)) / Math.max(1, viewportHeight)
  }
  const ortho = camera as THREE.OrthographicCamera
  return (ortho.top - ortho.bottom) / (ortho.zoom || 1) / Math.max(1, viewportHeight)
}
