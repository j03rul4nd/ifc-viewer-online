// Two scene-wide behaviours of scans, splats and captures, mounted once by App:
//
//  • A plain click on one in 3D opens its controls in the properties panel —
//    unless that same click selected an IFC element (the element wins: it is
//    what the user aimed at when both are under the cursor).
//  • A scan that lands below the map's terrain (georeferenced, or placed by
//    the IFC/scene anchor and near the ground) is set on it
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
import { measureGroundGap, terrainFitLift, floorReseat, isFittableGround, type GroundGap } from '../../lib/layer-inspector/terrain-fit'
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

  // Dev-only probe for the placement QA harness (scripts/e2e/t387-layer-shots.mjs).
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const onOpen = (e: Event): void => { const d = (e as CustomEvent<{ kind: 'cloud' | 'splat' | 'capture'; id: string }>).detail; openLayerInspector(d.kind, d.id) }
    window.addEventListener('qa:open-layer', onOpen)
    ;(window as unknown as { __layerQA?: unknown }).__layerQA = {
      clouds: () => usePointCloudStore.getState().clouds.map((c) => ({ id: c.id, name: c.fileName, status: c.status, rung: c.alignment?.rung ?? null, offsetY: c.alignment?.offset.y ?? null, epsg: c.frame?.epsgCode ?? null })),
      displays: () => { const sys = viewerApiRef.current?.peekPointClouds(); return usePointCloudStore.getState().clouds.map((c) => sys?.getCloudDisplay(c.id) ?? null) },
      splats: () => useSplatStore.getState().layers.map((l) => ({ id: l.id, name: l.name, opacity: l.opacity, transform: l.transform })),
      async measure() {
        const v = viewerApiRef.current
        const sys = v?.peekPointClouds()
        const geo = useGeoStore.getState().mapMode === 'on' && v ? await v.getGeo() : null
        const mb = v?.getModelBounds()
        return usePointCloudStore.getState().clouds.map((c) => {
          const b = sys?.getBounds(c.id)
          const s = sys?.samplePoints(c.id, 30_000)
          const gap = s && geo ? measureGroundGap(s.positions, (x, z) => geo.groundHeightAt(x, z)) : null
          const ground = s ? measureGroundGap(s.positions, () => 0) : null
          const centre = b ? { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2 } : null
          return {
            id: c.id, name: c.fileName, rung: c.alignment?.rung ?? null,
            minY: b?.min.y ?? null, maxY: b?.max.y ?? null, centre,
            modelFloor: mb ? mb.center.y - mb.size.y / 2 : null, modelCentre: mb ? { x: mb.center.x, z: mb.center.z } : null,
            groundY: ground?.median ?? null, terrainGap: gap?.median ?? null, patches: gap?.patches ?? 0,
          }
        })
      },
    }
    return () => window.removeEventListener('qa:open-layer', onOpen)
  }, [viewerApiRef])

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

  // ── Scan placed from a noisy header floor → seat it on the model's floor ───
  const seated = useRef(new Set<string>())
  const readyAll = usePointCloudStore((s) => s.clouds.filter((c) => c.status === 'ready' && c.alignment).map((c) => c.id).join('|'))
  useEffect(() => {
    if (!readyAll) return
    const timer = setTimeout(() => {
      const v = viewerApiRef.current
      const system = v?.peekPointClouds()
      if (!v || !system) return
      for (const c of usePointCloudStore.getState().clouds) {
        if (seated.current.has(c.id) || c.status !== 'ready' || !c.alignment) continue
        const sample = system.samplePoints(c.id, 30_000)
        if (!sample) continue
        seated.current.add(c.id)
        const mb = v.getModelBounds()
        const floor = mb ? mb.center.y - mb.size.y / 2 : 0
        const ground = measureGroundGap(sample.positions, () => 0)?.median ?? null
        const d = floorReseat(c.alignment.rung, c.alignment.offset.y, ground, floor)
        if (d === 0) continue
        applyCloudOffset(system, c.id, { y: d })
        toast(t('layer.terrain.seated', { m: (d > 0 ? '+' : '') + d.toFixed(1) }), 'info', {
          duration: 12_000,
          action: { label: t('layer.terrain.undo'), run: () => { applyCloudOffset(v.peekPointClouds(), c.id, { y: 0 }) } },
        })
        terrainFitLog.push({ cloudId: c.id, name: c.name || c.fileName, before: ground === null ? null : { median: ground - floor, patches: 0 }, lift: d, after: { median: ground! + d - floor, patches: 0 } })
      }
    }, 2000)
    return () => clearTimeout(timer)
  }, [readyAll, viewerApiRef, t])

  // ── Scan below the terrain → set it on the ground (any rung, see terrainFitLift) ─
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
        const sample = system.samplePoints(c.id, 30_000)
        if (!sample) continue
        checked.current.add(c.id)
        const groundAt = (x: number, z: number): number | null => geo.groundHeightAt(x, z)
        // The relief streams in after the map turns on: measure until two
        // readings agree, so a flat placeholder ground is never what we fit to.
        // A flat plane under a scan while the relief is on is the placeholder
        // the elevation tiles replace: wait for real relief (up to two minutes).
        // A relief that failed leaves the flat map as the ground: fit to that.
        const reliefOn = (): boolean => {
          const g = useGeoStore.getState()
          return (g.terrainEnabled && g.terrainStatus !== 'error') || (geo.getTerrainInfo()?.relief ?? false)
        }
        const reliefReady = (): boolean => {
          const g = useGeoStore.getState()
          return !g.terrainEnabled || g.terrainStatus === 'ready' || g.terrainStatus === 'error'
        }
        let before = measureGroundGap(sample.positions, groundAt)
        let fittable = false
        for (let i = 0; i < 40 && !cancelled; i++) {
          await new Promise((r) => setTimeout(r, 3000))
          const next = measureGroundGap(sample.positions, groundAt)
          const stable = !!before && !!next && Math.abs(next.median - before.median) < 0.3
          before = next
          fittable = reliefReady() && isFittableGround(next, reliefOn())
          if (stable && fittable) break
        }
        if (cancelled) return
        const lift = fittable ? terrainFitLift(rung, before) : 0
        let after = before
        if (lift !== 0) {
          const y0 = c.alignment.offset.y
          applyCloudOffset(system, c.id, { y: y0 + lift })
          const s2 = system.samplePoints(c.id, 30_000)
          after = s2 ? measureGroundGap(s2.positions, groundAt) : null
          toast(lift > 0 ? t('layer.terrain.lifted', { m: lift.toFixed(1) }) : t('layer.terrain.seated', { m: lift.toFixed(1) }), 'info', {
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
