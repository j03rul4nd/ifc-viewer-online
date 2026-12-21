// ─── Fadeable adapters for the layers that exist today ────────────────────────
// IFC fragments go through the viewer's own model opacity (it owns the
// Fragments materials); a THREE.Points cloud is driven directly.

import type * as THREE from 'three'
import type { Fadeable } from './tracks'

/** The slice of ViewerAPI an IFC model adapter needs. */
export interface ModelOpacityHost {
  setModelOpacity(opacity: number, modelId?: string): void
  setModelVisible(modelId: string, visible: boolean): void
}

/**
 * One IFC model. Below ~2 % the model is hidden outright (the viewer clamps
 * opacity at 0.02, which would still leave a ghost on black).
 */
export function ifcModelFadeable(host: ModelOpacityHost, modelId: string): Fadeable {
  let last = -1
  let hidden = false
  return {
    setOpacity(v) {
      const q = Math.round(v * 50) / 50 // 2 % steps: no material churn on tiny changes
      if (q === last) return
      last = q
      if (q < 0.02) {
        if (!hidden) { host.setModelVisible(modelId, false); hidden = true }
        return
      }
      if (hidden) { host.setModelVisible(modelId, true); hidden = false }
      host.setModelOpacity(q, modelId)
    },
    restore() {
      if (hidden) host.setModelVisible(modelId, true)
      host.setModelOpacity(1, modelId)
      last = -1
      hidden = false
    },
  }
}

/** A THREE.Points cloud: material opacity + progressive reveal via the draw range. */
export function pointsFadeable(points: THREE.Points): Fadeable {
  const mats = (Array.isArray(points.material) ? points.material : [points.material]) as THREE.Material[]
  const orig = mats.map((m) => ({ opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite }))
  const visible = points.visible
  const geom = points.geometry
  const range = { start: geom.drawRange.start, count: geom.drawRange.count }
  const total = geom.getAttribute('position')?.count ?? 0
  return {
    setOpacity(v) {
      points.visible = visible && v > 0.004
      mats.forEach((m, i) => {
        const want = orig[i].opacity * v
        const transparent = orig[i].transparent || v < 1
        if (m.transparent !== transparent) { m.transparent = transparent; m.needsUpdate = true }
        m.opacity = want
        m.depthWrite = v >= 1 ? orig[i].depthWrite : false
      })
    },
    setRevealProgress(v) {
      geom.setDrawRange(0, Math.floor(total * Math.min(1, Math.max(0, v))))
    },
    restore() {
      points.visible = visible
      mats.forEach((m, i) => {
        m.opacity = orig[i].opacity
        m.depthWrite = orig[i].depthWrite
        if (m.transparent !== orig[i].transparent) { m.transparent = orig[i].transparent; m.needsUpdate = true }
      })
      geom.setDrawRange(range.start, range.count)
    },
  }
}
