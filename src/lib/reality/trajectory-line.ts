// ─── TrajectoryLine: thick screen-space polyline through camera centres ──────

import * as THREE from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import type { Vec3 } from './types'

export const CAPTURE_COLORS = { a: 0xff8a1f, b: 0x22d3ee } as const

export interface TrajectoryLineOptions {
  color?: THREE.ColorRepresentation
  /** Pixels. */
  width?: number
  opacity?: number
}

export class TrajectoryLine {
  readonly object: Line2
  private readonly geom: LineGeometry
  private readonly mat: LineMaterial
  readonly segments: number

  constructor(points: readonly Vec3[], opts: TrajectoryLineOptions = {}) {
    this.geom = new LineGeometry()
    const pts = points.length === 1 ? [points[0], points[0]] : points
    this.geom.setPositions(pts.flat())
    this.segments = Math.max(0, pts.length - 1)
    this.mat = new LineMaterial({
      color: new THREE.Color(opts.color ?? CAPTURE_COLORS.a).getHex(),
      linewidth: opts.width ?? 4,
      transparent: (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
      worldUnits: false,
    })
    if (typeof window !== 'undefined') this.mat.resolution.set(window.innerWidth, window.innerHeight)
    this.object = new Line2(this.geom, this.mat)
    this.object.name = 'reality-trajectory'
    // Pixel width follows the viewport being drawn (canvas or a 1080×1920 clip target).
    const vp = new THREE.Vector4()
    this.object.onBeforeRender = (renderer) => {
      const r = renderer as THREE.WebGLRenderer
      if (typeof r.getCurrentViewport !== 'function') return
      r.getCurrentViewport(vp)
      if (vp.z > 0 && vp.w > 0) this.mat.resolution.set(vp.z, vp.w)
    }
    this.object.computeLineDistances()
  }

  setResolution(width: number, height: number): void { this.mat.resolution.set(width, height) }
  setColor(color: THREE.ColorRepresentation): void { this.mat.color.set(color) }
  setWidth(px: number): void { this.mat.linewidth = px }
  setOpacity(v: number): void {
    const k = Math.max(0, Math.min(1, v))
    if (this.mat.transparent !== k < 1) { this.mat.transparent = k < 1; this.mat.needsUpdate = true }
    this.mat.opacity = k
    this.object.visible = k > 0.004
  }

  /** Draw only the first `n` segments. */
  setRevealSegments(n: number): void {
    this.geom.instanceCount = Math.max(0, Math.min(this.segments, Math.round(n)))
  }

  dispose(): void {
    this.geom.dispose(); this.mat.dispose(); this.object.removeFromParent()
  }
}
