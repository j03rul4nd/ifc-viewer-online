// ─── Fadeable adapters for the layers that exist today ────────────────────────
// IFC fragments go through the viewer's own model opacity (it owns the
// Fragments materials); a THREE.Points cloud is driven directly.

import type * as THREE from 'three'
import type { Fadeable } from './tracks'
import type { PresentationLook } from '../viewer'

/** The slice of ViewerAPI an IFC model adapter needs. */
export interface ModelOpacityHost {
  setModelOpacity(opacity: number, modelId?: string): void
  setModelVisible(modelId: string, visible: boolean): void
}

/**
 * One IFC model through the viewer's model opacity (clamped at 0.02 there: a
 * faint ghost on black). Visibility is never toggled mid-sequence — hiding a
 * Fragments model drops its streamed tiles and the next frames come out empty.
 */
export function ifcModelFadeable(host: ModelOpacityHost, modelId: string): Fadeable {
  let last = -1
  return {
    setOpacity(v) {
      const q = Math.max(0.02, Math.round(v * 20) / 20) // 5 % steps: little material churn
      if (q === last) return
      last = q
      host.setModelOpacity(q, modelId)
    },
    restore() {
      host.setModelOpacity(1, modelId)
      last = -1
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

/** The slice of ViewerAPI the dressed (clay) IFC fade needs. */
export interface LookOpacityHost {
  setPresentationLook(look: PresentationLook | null): Promise<void>
}

/**
 * Every IFC model in the clip's presentation look, faded through the look's
 * own material opacity (Fragments' model opacity would drop the clay and
 * bring the category colours back). 10 % steps; while fading the glazing
 * fades with the rest, at 1 the full look (glazing tint) is back.
 */
export function ifcLookFadeable(host: LookOpacityHost, look: PresentationLook): Fadeable {
  let last = -1
  return {
    setOpacity(v) {
      // 0 = fully gone (a transparent 0-opacity clay draws nothing; no ghost on black).
      const q = Math.round(Math.max(0, v) * 10) / 10
      if (q === last) return
      last = q
      void host.setPresentationLook(q >= 1 ? look : { ...look, baseOpacity: q, focusTypes: [], focusColor: null }).catch(() => {})
    },
    restore() {
      if (last !== 1 && last !== -1) void host.setPresentationLook(look).catch(() => {})
      last = -1
    },
  }
}
