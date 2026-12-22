// ─── LayerInspector ───────────────────────────────────────────────────────────
// The right-hand panel for a scan, a splat or a photo capture: what it is, how
// it looks, where it sits next to the model, how to crop it, how to swap its
// file, and the usual actions. Wires the controls that already exist (the
// point cloud store, the splat registry, the placement history, the loading
// queue); it adds no rendering logic of its own.
//
// Selection → view is `resolveLayerView`; the replace-file carry-over and the
// placement arithmetic are pure in lib/layer-inspector.

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'
import type { ViewerAPI } from '../../lib/viewer'
import type { LayerTarget } from '../../lib/inspector'
import {
  resolveLayerView, cloudCarry, applyCloudCarry, splatCarry, applySplatCarry, newLayerId,
  fitToModel, placeBeside, composeSplat, robustBox, offsetAfterMove, framePose, toDeg, toRad,
  type Box, type CaptureSummary, type LayerView, type UniformMove,
} from '../../lib/layer-inspector/layer-inspector'
import { usePointCloudStore } from '../../stores/pointCloudStore'
import { useSplatStore, IDENTITY_SPLAT_TRANSFORM } from '../../stores/splatStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useCinematicStore } from '../../stores/cinematicStore'
import { useGeoStore } from '../../stores/geoStore'
import { useModelStore } from '../../stores/modelStore'
import { setSplatOpacity, setSplatTransform, setSplatVisible, removeSplatLayer, getSplatLayer } from '../../lib/splat/splat-registry'
import type { SplatCrop } from '../../lib/splat/splat-layer'
import {
  getRealityLayers, onRealityLayersChange, realityLayersVersion, removeRealityLayer, setRealityLayerVisible,
} from '../../lib/reality/import'
import type { RealityLayer } from '../../lib/reality/reality-layer'
import { applyCloudOffset } from '../../lib/pointcloud/pc-gpu-sync'
import type { PointColorMode } from '../../lib/pointcloud/pc-types'
import { useScenePlacement } from '../../hooks/useScenePlacement'
import { useSceneGizmo } from '../../hooks/useSceneGizmo'
import type { GizmoMode } from '../../lib/scene-gizmo'
import { Disclosure, PlacementField, Segmented, SmallButton, Slider, Switch, formatCount } from '../pointcloud/pc-ui'
import { ScanCover, TypeBadge, useExampleCredit } from '../pointcloud/ExamplesGallery'
import { modelLatLon } from '../pointcloud/LidarSuggestion'
import { findLidarOffer } from '../../lib/pointcloud/providers/lidar-providers'
import { CROP_RADII } from '../../lib/pointcloud/providers/lidar-crop'
import { openLayerInspector } from './open-layer'
import { ScanModelSection } from './ScanModelSection'

/** Ask the LiDAR offer card (LidarSuggestion) to open itself. */
export const LIDAR_OFFER_OPEN_EVENT = 'ifc:lidar-offer-open'

/** Files this session opened per layer, so "Reload" can read them again. */
const layerFiles = new Map<string, File>()
/** A capture's placement as first seen, for "Reset placement". */
const captureHome = new WeakMap<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>()
/** Splat crop state per layer: scale of the base radius and the floater cut. */
const splatCropState = new Map<string, { k: number; floaters: boolean; on: boolean }>()
/** What "Isolate" hid, so pressing it again brings it back. */
let isolated: { key: string; restore: () => void } | null = null

const captureId = (l: RealityLayer): string => l.object.uuid
const findCapture = (id: string): RealityLayer | null => getRealityLayers().find((l) => captureId(l) === id) ?? null

function toBox(b: THREE.Box3 | { min: THREE.Vector3; max: THREE.Vector3 } | null | undefined): Box | null {
  if (!b) return null
  const box: Box = { min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] }
  return [...box.min, ...box.max].every(Number.isFinite) && box.max[0] >= box.min[0] ? box : null
}

function modelBox(v: ViewerAPI | null): Box | null {
  const b = v?.getModelBounds()
  if (!b) return null
  const h = { x: b.size.x / 2, y: b.size.y / 2, z: b.size.z / 2 }
  return { min: [b.center.x - h.x, b.center.y - h.y, b.center.z - h.z], max: [b.center.x + h.x, b.center.y + h.y, b.center.z + h.z] }
}

async function layerBox(v: ViewerAPI | null, view: Pick<LayerView, 'kind' | 'id'>): Promise<Box | null> {
  if (view.kind === 'cloud') {
    // The resident sample without its noise; the header box includes birds and multipath.
    const sample = v?.peekPointClouds()?.samplePoints(view.id, 40_000)
    return (sample ? robustBox(sample.positions) : null) ?? toBox(v?.peekPointClouds()?.getBounds(view.id) ?? null)
  }
  if (view.kind === 'splat') {
    const o = getSplatLayer(view.id)?.object
    if (!o) return null
    const { splatWorldBox } = await import('../../lib/reality/splat-align')
    return toBox(splatWorldBox(o))
  }
  const c = findCapture(view.id)
  return c ? toBox(c.bounds(0.25)) : null
}

const requestRender = (v: ViewerAPI | null): void => { v?.splatHost()?.requestRender() }

function useCaptures(): CaptureSummary[] {
  const version = useSyncExternalStore(onRealityLayersChange, realityLayersVersion, realityLayersVersion)
  return useMemo(() => getRealityLayers().map((l) => ({
    id: captureId(l), name: l.capture.name, cameras: l.capture.poses.length, points: 0, visible: l.object.visible,
  })), [version]) // eslint-disable-line react-hooks/exhaustive-deps
}

export default function LayerInspector({ target, viewerApiRef, onClear }: {
  target: LayerTarget
  viewerApiRef?: React.MutableRefObject<ViewerAPI | null>
  onClear: () => void
}) {
  const { t } = useTranslation('sidebar')
  const { t: tp } = useTranslation('pointcloud')
  const fallbackRef = useRef<ViewerAPI | null>(null)
  const vRef = viewerApiRef ?? fallbackRef
  const clouds = usePointCloudStore((s) => s.clouds)
  const sceneDisplay = usePointCloudStore((s) => s.display)
  const splats = useSplatStore((s) => s.layers)
  const captures = useCaptures()
  const view = resolveLayerView(target, { clouds, splats, captures }, sceneDisplay.opacity)

  const cloud = view?.kind === 'cloud' ? clouds.find((c) => c.id === view.id) ?? null : null
  const splat = view?.kind === 'splat' ? splats.find((s) => s.id === view.id) ?? null : null
  const capture = view?.kind === 'capture' ? findCapture(view.id) : null
  if (capture && !captureHome.has(capture.object)) {
    captureHome.set(capture.object, { p: capture.object.position.clone(), q: capture.object.quaternion.clone(), s: capture.object.scale.clone() })
  }

  const placement = useScenePlacement(vRef)
  const [gizmo, setGizmo] = useState<GizmoMode | null>(null)
  useEffect(() => { setGizmo(null) }, [target.id])
  useSceneGizmo(vRef, placement, view?.kind === 'cloud' && gizmo ? [view.id] : [], view?.kind === 'cloud' ? gizmo : null)

  const [busy, setBusy] = useState<null | 'replace' | 'align'>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [, bump] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => { setConfirmRemove(false); setError(null) }, [target.id])

  const credit = useExampleCredit(view?.fileName ?? null)
  const hasModel = useSceneStore((s) => s.models.length > 0)

  // Spain-located project: the official LiDAR offer applies.
  const activeModelId = useModelStore((s) => s.activeModelId)
  const geoPlacement = useGeoStore((s) => s.placement)
  const georef = useGeoStore((s) => (activeModelId ? s.georefByModel[activeModelId] ?? null : null))
  const lidarOffer = useMemo(() => {
    const loc = modelLatLon(geoPlacement, georef)
    return loc ? findLidarOffer(loc.lat, loc.lon, CROP_RADII[0]) : null
  }, [geoPlacement, georef])

  // ── Actions ────────────────────────────────────────────────────────────────

  const applyMove = useCallback((v: LayerView, m: UniformMove): void => {
    const viewer = vRef.current
    if (v.kind === 'cloud') {
      const c = usePointCloudStore.getState().clouds.find((x) => x.id === v.id)
      if (c?.alignment) placement.editCloudOffset([v.id], offsetAfterMove(c.alignment.offset, m))
    } else if (v.kind === 'splat') {
      const s = useSplatStore.getState().layers.find((x) => x.id === v.id)
      if (s) setSplatTransform(v.id, composeSplat(s.transform, m))
    } else {
      const c = findCapture(v.id)
      if (!c) return
      const o = c.object
      const pv = new THREE.Vector3(...m.pivot)
      o.position.sub(pv).multiplyScalar(m.k).add(pv).add(new THREE.Vector3(...m.delta))
      o.scale.multiplyScalar(m.k)
      o.updateMatrixWorld(true)
      requestRender(viewer)
      bump((n) => n + 1)
    }
  }, [vRef, placement])

  const moveAgainstModel = useCallback(async (how: 'fit' | 'beside'): Promise<void> => {
    if (!view) return
    const viewer = vRef.current
    const model = modelBox(viewer)
    if (!viewer || !model) return
    if (how === 'fit' && view.kind === 'cloud') {
      // A scan is a survey: "fit" re-runs the alignment ladder against the model.
      setBusy('align')
      try {
        const { realignCloud } = await import('../../lib/pointcloud/pc-runner')
        const system = await viewer.getPointClouds()
        const mid = useSceneStore.getState().activeModelId
        await realignCloud(view.id, {
          system, modelId: mid,
          modelBounds: mid ? viewer.getModelBounds(mid) : viewer.getModelBounds(),
          modelCoordination: viewer.getModelCoordination(mid ?? undefined),
        })
      } finally { setBusy(null) }
      return
    }
    const box = await layerBox(viewer, view)
    if (!box) return
    // Scans keep their surveyed size; splats and captures have no true scale.
    const rescale = view.kind !== 'cloud'
    applyMove(view, how === 'fit' ? fitToModel(box, model, rescale) : placeBeside(box, model, rescale))
  }, [view, vRef, applyMove])

  const alignWithMap = useCallback(async (): Promise<void> => {
    if (!view) return
    const viewer = vRef.current
    if (!viewer) return
    if (view.kind === 'splat') { setSplatTransform(view.id, { ...IDENTITY_SPLAT_TRANSFORM }); return }
    if (view.kind !== 'cloud') return
    setBusy('align')
    try {
      const { realignCloud } = await import('../../lib/pointcloud/pc-runner')
      placement.resetCloudOffset([view.id])
      const system = await viewer.getPointClouds()
      const mid = useSceneStore.getState().activeModelId
      await realignCloud(view.id, {
        system, modelId: mid,
        modelBounds: mid ? viewer.getModelBounds(mid) : viewer.getModelBounds(),
        modelCoordination: viewer.getModelCoordination(mid ?? undefined),
      })
    } finally { setBusy(null) }
  }, [view, vRef, placement])

  const resetPlacement = useCallback((): void => {
    if (!view) return
    if (view.kind === 'cloud') placement.resetCloudOffset([view.id])
    else if (view.kind === 'splat') setSplatTransform(view.id, { ...IDENTITY_SPLAT_TRANSFORM })
    else {
      const c = findCapture(view.id)
      const home = c ? captureHome.get(c.object) : null
      if (!c || !home) return
      c.object.position.copy(home.p); c.object.quaternion.copy(home.q); c.object.scale.copy(home.s)
      c.object.updateMatrixWorld(true)
      requestRender(vRef.current)
      bump((n) => n + 1)
    }
  }, [view, placement, vRef])

  const setVisible = useCallback((v: LayerView, on: boolean): void => {
    if (v.kind === 'cloud') {
      usePointCloudStore.getState().setVisible(v.id, on)
      vRef.current?.peekPointClouds()?.setVisible(v.id, on)
    } else if (v.kind === 'splat') setSplatVisible(v.id, on)
    else { const c = findCapture(v.id); if (c) { setRealityLayerVisible(c, on); requestRender(vRef.current) } }
  }, [vRef])

  const frame = useCallback(async (): Promise<void> => {
    if (!view) return
    const viewer = vRef.current
    if (!viewer) return
    if (view.kind === 'cloud' && viewer.frameItems([view.id])) return
    const box = await layerBox(viewer, view)
    const pose = box ? framePose(box) : null
    if (!pose) return
    const [px, py, pz] = pose.position, [tx, ty, tz] = pose.target
    viewer.setCameraLookAt({ x: px, y: py, z: pz }, { x: tx, y: ty, z: tz }, true)
  }, [view, vRef])

  /** Every other layer, as (hide, restore) pairs. */
  const others = useCallback((v: LayerView, withModels: boolean): Array<() => void> => {
    const viewer = vRef.current
    const restore: Array<() => void> = []
    for (const c of usePointCloudStore.getState().clouds) {
      if ((v.kind === 'cloud' && c.id === v.id) || !c.visible) continue
      setVisible({ kind: 'cloud', id: c.id } as LayerView, false)
      restore.push(() => setVisible({ kind: 'cloud', id: c.id } as LayerView, true))
    }
    for (const s of useSplatStore.getState().layers) {
      if ((v.kind === 'splat' && s.id === v.id) || !s.visible) continue
      setSplatVisible(s.id, false)
      restore.push(() => setSplatVisible(s.id, true))
    }
    for (const l of getRealityLayers()) {
      if ((v.kind === 'capture' && captureId(l) === v.id) || !l.object.visible) continue
      setRealityLayerVisible(l, false)
      restore.push(() => setRealityLayerVisible(l, true))
    }
    if (withModels && viewer) {
      for (const m of useSceneStore.getState().models) {
        if (m.visible === false) continue
        viewer.setModelVisible(m.id, false)
        useSceneStore.getState().setModelVisible(m.id, false)
        restore.push(() => { viewer.setModelVisible(m.id, true); useSceneStore.getState().setModelVisible(m.id, true) })
      }
    }
    requestRender(viewer)
    return restore
  }, [vRef, setVisible])

  const isolateKey = view ? `${view.kind}:${view.id}` : ''
  const toggleIsolate = useCallback((): void => {
    if (!view) return
    if (isolated) {
      const was = isolated.key
      isolated.restore(); isolated = null
      bump((n) => n + 1)
      if (was === isolateKey) return
    }
    const r = others(view, true)
    setVisible(view, true)
    isolated = { key: isolateKey, restore: () => { for (const f of r) f(); requestRender(vRef.current) } }
    bump((n) => n + 1)
    void frame()
  }, [view, others, isolateKey, setVisible, frame, vRef])

  const remove = useCallback(async (): Promise<void> => {
    if (!view) return
    if (!confirmRemove) { setConfirmRemove(true); return }
    if (view.kind === 'cloud') {
      const { removeSourceResult } = await import('../../lib/loading')
      await removeSourceResult('pointcloud', view.id)
    } else if (view.kind === 'splat') removeSplatLayer(view.id)
    else { const c = findCapture(view.id); if (c) removeRealityLayer(c, { requestRender: () => requestRender(vRef.current) }) }
    layerFiles.delete(view.id)
    onClear()
  }, [view, confirmRemove, vRef, onClear])

  const makeClip = useCallback((): void => {
    if (!view) return
    useCinematicStore.getState().openWithSubject({ kind: view.kind, id: view.id })
  }, [view])

  // ── Crop ───────────────────────────────────────────────────────────────────

  const splatCrop = view?.kind === 'splat' ? (splatCropState.get(view.id) ?? { k: 1, floaters: false, on: false }) : null
  const applySplatCrop = useCallback(async (id: string, next: { k: number; floaters: boolean; on: boolean }): Promise<void> => {
    const handle = getSplatLayer(id)
    if (!handle?.setCrop) return
    splatCropState.set(id, next)
    bump((n) => n + 1)
    if (!next.on && !next.floaters) { handle.setCrop(null); requestRender(vRef.current); return }
    let base = handle.object.userData.realityCrop as SplatCrop | undefined
    if (!base) {
      const { looseSplatFrame, sampleSplatCentres } = await import('../../lib/splat/splat-level')
      const centres = sampleSplatCentres(handle.object)
      const f = centres ? looseSplatFrame(centres) : null
      if (f) { base = f.crop; handle.object.userData.realityCrop = base }
    }
    if (!base) { setError(t('layer.crop.unavailable')); return }
    handle.setCrop({
      center: base.center,
      radius: base.radius * (next.on ? next.k : 4),
      up: next.floaters ? base.up : undefined,
      top: next.floaters ? base.top : undefined,
      maxSize: next.floaters ? base.maxSize : undefined,
    })
    requestRender(vRef.current)
  }, [vRef, t])

  // ── Update ─────────────────────────────────────────────────────────────────

  const replaceWith = useCallback(async (file: File): Promise<void> => {
    if (!view) return
    const viewer = vRef.current
    if (!viewer) return
    setBusy('replace'); setError(null)
    try {
      if (view.kind === 'cloud') {
        const old = usePointCloudStore.getState().clouds.find((c) => c.id === view.id)
        if (!old) return
        const carry = cloudCarry(old)
        const { loadPointCloudsOnce, removeSourceResult } = await import('../../lib/loading')
        const [handle] = await loadPointCloudsOnce([{ source: { type: 'file', file } }], { origin: 'upload', frame: false })
        const outcome = handle ? await handle.settled : null
        if (!outcome || outcome.status !== 'loaded' || !outcome.resultId) { setError(t('layer.update.failed')); return }
        const newId = outcome.resultId
        if (newId === old.id) return
        const system = await viewer.getPointClouds()
        let upAxisChanged = false
        const store = usePointCloudStore.getState()
        applyCloudCarry(newId, carry, {
          setUpAxis: (id, axis) => {
            const now = usePointCloudStore.getState().clouds.find((c) => c.id === id)
            if (now?.frame && now.frame.upAxis !== axis) { store.setUpAxis(id, axis); upAxisChanged = true }
          },
          setOffset: (id, o) => { applyCloudOffset(system, id, o) },
          setStyle: (id, s) => store.setCloudStyle([id], s),
          rename: (id, n) => store.renameCloud(id, n),
          setColor: (id, c) => store.setCloudColor(id, c),
          setVisible: (id, on) => { store.setVisible(id, on); system.setVisible(id, on) },
        })
        if (upAxisChanged && carry.offset) {
          const { realignCloud } = await import('../../lib/pointcloud/pc-runner')
          const mid = useSceneStore.getState().activeModelId
          await realignCloud(newId, { system, modelId: mid, modelBounds: mid ? viewer.getModelBounds(mid) : viewer.getModelBounds(), modelCoordination: viewer.getModelCoordination(mid ?? undefined) })
          applyCloudOffset(system, newId, carry.offset)
        }
        await removeSourceResult('pointcloud', old.id)
        layerFiles.delete(old.id)
        layerFiles.set(newId, file)
        openLayerInspector('cloud', newId)
      } else if (view.kind === 'splat') {
        const old = useSplatStore.getState().layers.find((s) => s.id === view.id)
        if (!old) return
        const carry = splatCarry(old)
        const crop = splatCropState.get(old.id)
        const before = useSplatStore.getState().layers.map((s) => s.id)
        const { openSplatDrop } = await import('../../lib/splat/splat-drop')
        let failed = false
        await openSplatDrop({ splats: [file], plys: [], georefs: [], rest: [] }, () => viewer.splatHost(), () => { failed = true })
        const newId = newLayerId(before, useSplatStore.getState().layers.map((s) => s.id))
        if (!newId || failed) { setError(t('layer.update.failed')); return }
        applySplatCarry(newId, carry, { setTransform: setSplatTransform, setOpacity: setSplatOpacity, setVisible: setSplatVisible })
        if (crop) await applySplatCrop(newId, crop)
        removeSplatLayer(old.id)
        splatCropState.delete(old.id)
        layerFiles.delete(old.id)
        layerFiles.set(newId, file)
        openLayerInspector('splat', newId)
      }
    } catch {
      setError(t('layer.update.failed'))
    } finally {
      setBusy(null)
    }
  }, [view, vRef, t, applySplatCrop])

  const reload = useCallback((): void => {
    if (!view) return
    const f = layerFiles.get(view.id)
    if (f) void replaceWith(f)
    else fileRef.current?.click()
  }, [view, replaceWith])

  if (!view) {
    return (
      <div className="px-6 py-10 text-center text-[12px] text-[var(--text-faint)]" data-testid="layer-inspector-gone">
        {t('layer.gone')}
        <div className="mt-3"><SmallButton onClick={onClear}>{t('inspector.clear')}</SmallButton></div>
      </div>
    )
  }

  const s = view.sections
  const countLabel = t(`layer.count.${view.countUnit}`, { count: view.count, n: formatCount(view.count) })
  const badgeType = view.type === 'scan' ? null : view.type

  // Numeric placement values.
  const off = cloud?.alignment?.offset ?? null
  const st = splat?.transform ?? null
  const co = capture?.object ?? null
  const field = (key: string, label: string, value: number, onChange: (v: number) => void, opts: { min: number; max: number; step: number; unit?: string; digits?: number }) => (
    <PlacementField key={key} label={label} value={value} min={opts.min} max={opts.max} step={opts.step} unit={opts.unit} digits={opts.digits ?? 2}
      onChange={(v) => onChange(v)} testId={`layer-field-${key}`} cloudId={view.id} field={key}
      exactLabel={`${label} (${t('layer.place.exact')})`} hint={t('layer.place.hint')} />
  )
  const captureSet = (fn: (o: THREE.Object3D) => void): void => {
    if (!co) return
    fn(co); co.updateMatrixWorld(true); requestRender(vRef.current); bump((n) => n + 1)
  }

  const colorModes: Array<{ value: PointColorMode; ok: boolean }> = [
    { value: 'rgb', ok: !!cloud?.attributes.color },
    { value: 'elevation', ok: true },
    { value: 'intensity', ok: !!cloud?.attributes.intensity },
    { value: 'classification', ok: !!cloud?.attributes.classification },
  ]
  const cloudMode = cloud?.style?.colorMode ?? sceneDisplay.colorMode
  const cloudSize = cloud?.style?.pointSize ?? sceneDisplay.pointSize

  const section = 'px-4 py-3 border-b border-[var(--border)] flex flex-col gap-2.5'
  const sectionTitle = 'text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-faint)]'
  const row = 'flex gap-1.5 flex-wrap'

  return (
    <div className="pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="layer-inspector" data-layer-kind={view.kind}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="px-4 pt-3.5 pb-3 border-b border-[var(--border)] flex gap-3 items-start">
        {view.kind === 'cloud' && cloud
          ? <ScanCover fileName={cloud.fileName} fileKey={cloud.fileKey} size={48} />
          : view.kind === 'splat'
          ? <ScanCover fileName={view.name} fileKey={`splat:${view.name}`} size={48} />
          : <div aria-hidden className="w-12 h-12 shrink-0 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-faint)] text-[18px]">◫</div>}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            {badgeType ? <TypeBadge type={badgeType} /> : <span className="text-[10.5px] font-semibold uppercase text-[var(--text-faint)]">{t('layer.type.scan')}</span>}
            <button type="button" onClick={onClear} className="ml-auto text-[10px] max-md:text-[12px] max-md:min-h-[44px] max-md:px-2 text-[var(--text-faint)] hover:text-[var(--text)]">{t('inspector.clear')}</button>
          </div>
          <div className="text-[13.5px] font-medium text-[var(--text)] leading-snug break-words" data-testid="layer-inspector-name">{view.name}</div>
          <div className="text-[11px] text-[var(--text-faint)] mt-0.5">{countLabel}</div>
          {credit && <div className="text-[10.5px] text-[var(--text-faint)] mt-0.5 break-words" data-testid="layer-inspector-credit">{t('layer.credit', { source: credit })}</div>}
        </div>
      </div>

      {/* theme-allow-color: fallback of the danger token, kept as it was */}
      {error && <div role="alert" className="mx-4 mt-3 text-[11.5px] text-[var(--danger,#e5484d)]">{error}</div>}

      {/* ── Appearance ─────────────────────────────────────────────────── */}
      <div className={section}>
        <div className={sectionTitle}>{t('layer.appearance')}</div>
        <Switch label={t('layer.visible')} checked={view.visible} onChange={() => setVisible(view, !view.visible)} />
        {s.opacity && view.opacity !== null && (
          <Slider label={tp('display.opacity')} value={view.opacity} min={0.05} max={1} step={0.05} digits={2}
            onChange={(v) => {
              if (view.kind === 'cloud') usePointCloudStore.getState().setCloudStyle([view.id], { opacity: v })
              else if (view.kind === 'splat') setSplatOpacity(view.id, v)
            }} />
        )}
        {s.pointSize && (
          <Slider label={tp('display.pointSize')} value={cloudSize} min={0.5} max={8} step={0.5}
            onChange={(v) => usePointCloudStore.getState().setCloudStyle([view.id], { pointSize: v })} />
        )}
        {s.colorMode && (
          <div className="flex flex-col gap-1">
            <span className="text-[12px] text-[var(--text-dim)]">{tp('display.colorMode')}</span>
            <Segmented label={tp('display.colorMode')} stretch value={cloudMode}
              options={colorModes.map((m) => ({ value: m.value, label: tp(`display.mode.${m.value}`), disabled: !m.ok, testId: `layer-color-${m.value}` }))}
              onChange={(v) => usePointCloudStore.getState().setCloudStyle([view.id], { colorMode: v as PointColorMode })} />
          </div>
        )}
      </div>

      {/* ── Model derived from this scan (only when it has one) ───────── */}
      <ScanModelSection target={{ kind: view.kind, id: view.id }} section={section} sectionTitle={sectionTitle} />

      {/* ── Placement ──────────────────────────────────────────────────── */}
      <div className={section}>
        <div className={sectionTitle}>{t('layer.place.title')}</div>
        <div className={row}>
          <SmallButton testId="layer-fit" disabled={!hasModel || busy !== null} title={hasModel ? t('layer.place.fitHint') : t('layer.place.needModel')}
            onClick={() => { void moveAgainstModel('fit') }}>{t('layer.place.fit')}</SmallButton>
          <SmallButton testId="layer-beside" disabled={!hasModel || busy !== null} title={hasModel ? t('layer.place.besideHint') : t('layer.place.needModel')}
            onClick={() => { void moveAgainstModel('beside') }}>{t('layer.place.beside')}</SmallButton>
        </div>
        {!hasModel && <div className="text-[11px] text-[var(--text-faint)]">{t('layer.place.needModel')}</div>}
        {view.georeferenced && (view.kind === 'cloud' || view.kind === 'splat') && (
          <SmallButton testId="layer-align-map" disabled={busy !== null} onClick={() => { void alignWithMap() }}>{t('layer.place.alignMap')}</SmallButton>
        )}
        {s.gizmo && (
          <div className="flex flex-col gap-1">
            <span className="text-[12px] text-[var(--text-dim)]">{t('layer.place.handle')}</span>
            <Segmented label={t('layer.place.handle')} stretch value={gizmo ?? 'off'}
              options={[
                { value: 'off', label: t('layer.place.handleOff') },
                { value: 'translate', label: t('layer.place.handleMove') },
                { value: 'rotate', label: t('layer.place.handleTurn') },
              ]}
              onChange={(v) => setGizmo(v === 'off' ? null : v as GizmoMode)} />
          </div>
        )}
        {view.kind === 'cloud' && off && <>
          {field('x', tp('transform.x'), off.x, (v) => placement.editCloudOffset([view.id], { x: v }), { min: -100, max: 100, step: 0.05, unit: 'm' })}
          {field('y', tp('transform.y'), off.y, (v) => placement.editCloudOffset([view.id], { y: v }), { min: -50, max: 50, step: 0.05, unit: 'm' })}
          {field('z', tp('transform.z'), off.z, (v) => placement.editCloudOffset([view.id], { z: v }), { min: -100, max: 100, step: 0.05, unit: 'm' })}
          {field('yaw', tp('transform.rotation'), off.yawDeg, (v) => placement.editCloudOffset([view.id], { yawDeg: v }), { min: -180, max: 180, step: 0.5, unit: '°', digits: 1 })}
          {field('scale', tp('transform.scale'), off.scaleMul, (v) => { if (v > 0) placement.editCloudOffset([view.id], { scaleMul: v }) }, { min: 0.5, max: 2, step: 0.01, digits: 3 })}
        </>}
        {view.kind === 'splat' && st && <>
          {(['x', 'y', 'z'] as const).map((a, i) => field(a, tp(`transform.${a}`), st.position[i], (v) => {
            const p = [...st.position] as [number, number, number]; p[i] = v; setSplatTransform(view.id, { position: p })
          }, { min: -100, max: 100, step: 0.05, unit: 'm' }))}
          {field('yaw', tp('transform.rotation'), toDeg(st.rotation[1]), (v) => {
            const r = [...st.rotation] as [number, number, number]; r[1] = toRad(v); setSplatTransform(view.id, { rotation: r })
          }, { min: -180, max: 180, step: 0.5, unit: '°', digits: 1 })}
          {field('scale', tp('transform.scale'), st.scale, (v) => { if (v > 0) setSplatTransform(view.id, { scale: v }) }, { min: 0.1, max: 10, step: 0.01, digits: 3 })}
        </>}
        {view.kind === 'capture' && co && <>
          {(['x', 'y', 'z'] as const).map((a) => field(a, tp(`transform.${a}`), co.position[a], (v) => captureSet((o) => { o.position[a] = v }), { min: -100, max: 100, step: 0.05, unit: 'm' }))}
          {field('scale', tp('transform.scale'), co.scale.x, (v) => { if (v > 0) captureSet((o) => { o.scale.setScalar(v) }) }, { min: 0.01, max: 100, step: 0.01, digits: 3 })}
        </>}
        <SmallButton testId="layer-reset-placement" onClick={resetPlacement}>{t('layer.place.reset')}</SmallButton>
      </div>

      {/* ── Crop ───────────────────────────────────────────────────────── */}
      {s.crop === 'height' && (
        <div className={section}>
          <div className={sectionTitle}>{t('layer.crop.title')}</div>
          <Switch label={t('layer.crop.height')} checked={sceneDisplay.sliceEnabled}
            onChange={() => usePointCloudStore.getState().setDisplayAll({ sliceEnabled: !sceneDisplay.sliceEnabled })} />
          {sceneDisplay.sliceEnabled && <>
            <Slider label={t('layer.crop.bottom')} value={sceneDisplay.sliceMin} min={0} max={1} step={0.01} digits={2}
              onChange={(v) => usePointCloudStore.getState().setDisplayAll({ sliceMin: Math.min(v, sceneDisplay.sliceMax - 0.01) })} />
            <Slider label={t('layer.crop.top')} value={sceneDisplay.sliceMax} min={0} max={1} step={0.01} digits={2}
              onChange={(v) => usePointCloudStore.getState().setDisplayAll({ sliceMax: Math.max(v, sceneDisplay.sliceMin + 0.01) })} />
          </>}
          <div className="text-[11px] text-[var(--text-faint)]">{t('layer.crop.heightHint')}</div>
        </div>
      )}
      {s.crop === 'radius' && splatCrop && (
        <div className={section}>
          <div className={sectionTitle}>{t('layer.crop.title')}</div>
          <Switch label={t('layer.crop.radius')} checked={splatCrop.on}
            onChange={() => { void applySplatCrop(view.id, { ...splatCrop, on: !splatCrop.on }) }} />
          {splatCrop.on && (
            <Slider label={t('layer.crop.radiusSize')} value={splatCrop.k} min={0.2} max={2} step={0.05} digits={2} unit="×"
              onChange={(k) => { void applySplatCrop(view.id, { ...splatCrop, k }) }} />
          )}
          {s.removeFloaters && (
            <Switch label={t('layer.crop.floaters')} checked={splatCrop.floaters}
              onChange={() => { void applySplatCrop(view.id, { ...splatCrop, floaters: !splatCrop.floaters }) }} />
          )}
        </div>
      )}

      {/* ── Update ─────────────────────────────────────────────────────── */}
      {(s.replaceFile || (s.officialLidar && lidarOffer)) && (
        <div className={section}>
          <div className={sectionTitle}>{t('layer.update.title')}</div>
          {s.replaceFile && (
            <div className={row}>
              <SmallButton testId="layer-replace" disabled={busy !== null} title={t('layer.update.replaceHint')}
                onClick={() => fileRef.current?.click()}>{busy === 'replace' ? t('layer.update.working') : t('layer.update.replace')}</SmallButton>
              <SmallButton testId="layer-reload" disabled={busy !== null} title={layerFiles.has(view.id) ? t('layer.update.reloadHint') : t('layer.update.reloadPick')}
                onClick={reload}>{t('layer.update.reload')}</SmallButton>
            </div>
          )}
          {s.officialLidar && lidarOffer && (
            <SmallButton testId="layer-official-lidar" onClick={() => window.dispatchEvent(new Event(LIDAR_OFFER_OPEN_EVENT))}>
              {t('layer.update.officialLidar')}
            </SmallButton>
          )}
          <input ref={fileRef} type="file" hidden data-testid="layer-replace-input"
            accept={view.kind === 'splat' ? '.sog,.spz,.splat,.ksplat,.ply' : '.las,.laz,.copc.laz,.e57,.ply,.pcd,.xyz,.pts,.txt'}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void replaceWith(f) }} />
        </div>
      )}

      {/* ── Actions ────────────────────────────────────────────────────── */}
      <div className={section}>
        <div className={sectionTitle}>{t('layer.actions.title')}</div>
        <div className={row}>
          <SmallButton testId="layer-frame" onClick={() => { void frame() }}>{t('layer.actions.frame')}</SmallButton>
          <SmallButton testId="layer-isolate" active={isolated?.key === isolateKey} onClick={toggleIsolate}>
            {isolated?.key === isolateKey ? t('layer.actions.showAll') : t('layer.actions.isolate')}
          </SmallButton>
        </div>
        <div className={row}>
          <SmallButton testId="layer-hide-others" onClick={() => { others(view, false) }}>{t('layer.actions.hideOthers')}</SmallButton>
          <SmallButton testId="layer-clip" onClick={makeClip}>{t('layer.actions.clip')}</SmallButton>
        </div>
        <SmallButton testId="layer-remove" active={confirmRemove} onClick={() => { void remove() }}>
          {confirmRemove ? t('layer.actions.removeConfirm') : t('layer.actions.remove')}
        </SmallButton>
      </div>

      {/* ── Advanced ───────────────────────────────────────────────────── */}
      <div className="px-4 pt-1">
        <Disclosure title={t('layer.advanced.title')} testId="layer-advanced">
          <div className="flex flex-col gap-2.5">
            {view.kind === 'cloud' && off && <>
              {field('pitch', tp('transform.pitch'), off.pitchDeg, (v) => placement.editCloudOffset([view.id], { pitchDeg: v }), { min: -45, max: 45, step: 0.1, unit: '°', digits: 1 })}
              {field('roll', tp('transform.roll'), off.rollDeg, (v) => placement.editCloudOffset([view.id], { rollDeg: v }), { min: -45, max: 45, step: 0.1, unit: '°', digits: 1 })}
              <SmallButton testId="layer-open-pc-panel" onClick={() => {
                usePointCloudStore.getState().selectClouds([view.id])
                usePointCloudStore.getState().setPanelOpen(true)
              }}>{t('layer.advanced.pcPanel')}</SmallButton>
            </>}
            {view.kind === 'splat' && st && <>
              {field('pitch', tp('transform.pitch'), toDeg(st.rotation[0]), (v) => {
                const r = [...st.rotation] as [number, number, number]; r[0] = toRad(v); setSplatTransform(view.id, { rotation: r })
              }, { min: -180, max: 180, step: 0.5, unit: '°', digits: 1 })}
              {field('roll', tp('transform.roll'), toDeg(st.rotation[2]), (v) => {
                const r = [...st.rotation] as [number, number, number]; r[2] = toRad(v); setSplatTransform(view.id, { rotation: r })
              }, { min: -180, max: 180, step: 0.5, unit: '°', digits: 1 })}
            </>}
            {view.kind === 'capture' && co && (
              field('yaw', tp('transform.rotation'), toDeg(co.rotation.y), (v) => captureSet((o) => { o.rotation.y = toRad(v) }), { min: -180, max: 180, step: 0.5, unit: '°', digits: 1 })
            )}
            <div className="text-[11px] text-[var(--text-faint)]">{t('layer.advanced.hint')}</div>
          </div>
        </Disclosure>
      </div>
    </div>
  )
}
