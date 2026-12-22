// Two scene-wide behaviours of scans, splats and captures, mounted once by App:
//
//  • A plain click on one in 3D opens its controls in the properties panel —
//    unless that same click selected an IFC element (the element wins: it is
//    what the user aimed at when both are under the cursor).
//  • A georeferenced scan that lands below the map's terrain is lifted onto it
//    ("Fitted to terrain (+X m)", with Undo). Measured, never guessed.

import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../../lib/viewer'
import { usePointCloudStore } from '../../stores/pointCloudStore'
import { useSplatStore } from '../../stores/splatStore'
import { useGeoStore } from '../../stores/geoStore'
import { useUIStore } from '../../stores/uiStore'
import { useInspectorStore } from '../../lib/inspector'
import { getSplatLayer } from '../../lib/splat/splat-registry'
import { getRealityLayers } from '../../lib/reality/import'
import { applyCloudOffset } from '../../lib/pointcloud/pc-gpu-sync'
import { measureGroundGap, terrainLift, type GroundGap } from '../../lib/layer-inspector/terrain-fit'
import { toast } from '../../stores/toastStore'
import { openLayerInspector } from './open-layer'

const SAME_CLICK_MS = 250

/** What the terrain check measured, per cloud (read by tests and the QA harness). */
export const terrainFitLog: Array<{ cloudId: string; name: string; before: GroundGap | null; lift: number; after: GroundGap | null }> = []
if (typeof window !== 'undefined') (window as unknown as { __terrainFitLog?: typeof terrainFitLog }).__terrainFitLog = terrainFitLog

function pickLayer(v: ViewerAPI, e: PointerEvent): { kind: 'cloud' | 'splat' | 'capture'; id: string } | null {
  const hit = usePointCloudStore.getState().clouds.length ? v.peekPointClouds()?.pickPoint(e.clientX, e.clientY, 6) : null
  if (hit) return { kind: 'cloud', id: hit.cloudId }
  const host = v.splatHost()
  if (!host) return null
  const rect = host.canvas.getBoundingClientRect()
  const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
  const ray = new THREE.Raycaster()
  ray.setFromCamera(ndc, host.camera())
  let best: { kind: 'splat' | 'capture'; id: string; d: number } | null = null
  const p = new THREE.Vector3()
  for (const s of useSplatStore.getState().layers) {
    const o = getSplatLayer(s.id)?.object
    if (!o || !s.visible) continue
    const box = new THREE.Box3().setFromObject(o)
    if (box.isEmpty() || !ray.ray.intersectBox(box, p)) continue
    const d = p.distanceTo(ray.ray.origin)
    if (!best || d < best.d) best = { kind: 'splat', id: s.id, d }
  }
  for (const l of getRealityLayers()) {
    if (!l.object.visible) continue
    const box = l.bounds(0.25)
    if (box.isEmpty() || !ray.ray.intersectBox(box, p)) continue
    const d = p.distanceTo(ray.ray.origin)
    if (!best || d < best.d) best = { kind: 'capture', id: l.object.uuid, d }
  }
  return best ? { kind: best.kind, id: best.id } : null
}

export function useLayerSceneHooks(
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>,
  selectedKey: string | null,
): void {
  const { t } = useTranslation('sidebar')
  const selRef = useRef(selectedKey)
  selRef.current = selectedKey

  // ── Click in 3D → layer controls ───────────────────────────────────────────
  useEffect(() => {
    let canvas: HTMLCanvasElement | null = null
    let down: { x: number; y: number; t: number } | null = null
    const onDown = (e: PointerEvent): void => { down = { x: e.clientX, y: e.clientY, t: Date.now() } }
    const onUp = (e: PointerEvent): void => {
      const d = down; down = null
      if (!d || Date.now() - d.t > 300 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return
      if (useUIStore.getState().activeMeasurementTool !== 'none') return
      const v = viewerApiRef.current
      if (!v) return
      const hasLayers = usePointCloudStore.getState().clouds.length > 0 || useSplatStore.getState().layers.length > 0 || getRealityLayers().length > 0
      if (!hasLayers) return
      const layer = pickLayer(v, e)
      if (!layer) return
      const before = selRef.current
      const targetBefore = useInspectorStore.getState().target
      setTimeout(() => {
        // The click picked an IFC element, or a scanned point (inspect mode): those win.
        if (selRef.current && selRef.current !== before) return
        if (useInspectorStore.getState().target !== targetBefore) return
        openLayerInspector(layer.kind, layer.id)
      }, SAME_CLICK_MS)
    }
    const attach = (): boolean => {
      canvas = viewerApiRef.current?.getCanvas() ?? null
      if (!canvas) return false
      canvas.addEventListener('pointerdown', onDown)
      canvas.addEventListener('pointerup', onUp)
      return true
    }
    let iv: ReturnType<typeof setInterval> | null = null
    if (!attach()) iv = setInterval(() => { if (attach() && iv) { clearInterval(iv); iv = null } }, 500)
    return () => {
      if (iv) clearInterval(iv)
      canvas?.removeEventListener('pointerdown', onDown)
      canvas?.removeEventListener('pointerup', onUp)
    }
  }, [viewerApiRef])

  // ── Georeferenced scan below the terrain → lift it onto the ground ─────────
  const mapOn = useGeoStore((s) => s.mapMode === 'on')
  const readyKey = usePointCloudStore((s) => s.clouds.filter((c) => c.status === 'ready' && c.alignment).map((c) => c.id).join('|'))
  const checked = useRef(new Set<string>())
  useEffect(() => {
    if (!mapOn) { checked.current.clear(); return }
    if (!readyKey) return
    let cancelled = false
    // Give the relief and the scan's first nodes a moment to be resident.
    const timer = setTimeout(() => { void run() }, 2500)
    async function run(): Promise<void> {
      const v = viewerApiRef.current
      const system = v?.peekPointClouds()
      if (!v || !system) return
      const geo = await v.getGeo()
      if (cancelled || !geo.isActive()) return
      for (const c of usePointCloudStore.getState().clouds) {
        if (checked.current.has(c.id) || c.status !== 'ready' || !c.alignment) continue
        const rung = c.alignment.rung
        const georeferenced = rung === 'map-conversion' || rung === 'shared-crs' || rung === 'geographic'
        const sample = system.samplePoints(c.id, 30_000)
        if (!sample) continue
        checked.current.add(c.id)
        const groundAt = (x: number, z: number): number | null => geo.groundHeightAt(x, z)
        const before = measureGroundGap(sample.positions, groundAt)
        const lift = georeferenced ? terrainLift(before) : 0
        let after = before
        if (lift > 0) {
          const y0 = c.alignment.offset.y
          applyCloudOffset(system, c.id, { y: y0 + lift })
          const s2 = system.samplePoints(c.id, 30_000)
          after = s2 ? measureGroundGap(s2.positions, groundAt) : null
          toast(t('layer.terrain.lifted', { m: lift.toFixed(1) }), 'info', {
            duration: 12_000,
            action: { label: t('layer.terrain.undo'), run: () => { applyCloudOffset(v.peekPointClouds(), c.id, { y: y0 }) } },
          })
        }
        terrainFitLog.push({ cloudId: c.id, name: c.name || c.fileName, before, lift, after })
      }
    }
    return () => { cancelled = true; clearTimeout(timer) }
  }, [mapOn, readyKey, viewerApiRef, t])
}
