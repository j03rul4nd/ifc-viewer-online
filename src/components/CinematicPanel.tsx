// ─── Cinematic presentation panel ─────────────────────────────────────────────
// Pick a template (drone reveal, fly-through, before/after, BIM overlay), an
// aspect, a length and a title card; preview it here, then record it frame by
// frame to MP4/WebM at 1080×1920 or 1920×1080, 30 fps. The maths lives in
// lib/cinematic (pure, tested); this file only wires the viewer to it.
// Lazy-loaded from CaptureToolbar.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import * as Icons from './Icons'
import { useSceneStore } from '../stores/sceneStore'
import { toast } from '../stores/toastStore'
import { cls } from './cover/ui'
import { downloadBlob } from '../lib/diffStore'
import type { ViewerAPI } from '../lib/viewer'
import * as THREE from 'three'
import { getRealityLayers } from '../lib/reality/import'
import { pathExtent } from '../lib/reality/reality-layer'
import { getSplatLayer, listSplatLayers } from '../lib/splat/splat-registry'
import { usePointCloudStore } from '../stores/pointCloudStore'
import type { Fadeable } from '../lib/cinematic'
import {
  TEMPLATE_IDS, buildTemplate, applyPresentationLook, ifcModelFadeable, presentRoles, previewSequence,
  recordSequence, withRegisteredLayers, type Bounds, type CameraPose, type LayerRegistry, type TemplateId,
} from '../lib/cinematic'

type Aspect = 'vertical' | 'horizontal'
const SIZE: Record<Aspect, { w: number; h: number }> = { vertical: { w: 1080, h: 1920 }, horizontal: { w: 1920, h: 1080 } }
const FPS = 30

interface Props {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  onClose: () => void
}

/** Union of every loaded model's box, capture, splat and point cloud. */
function sceneBounds(v: ViewerAPI): Bounds | null {
  const box = new THREE.Box3()
  for (const id of v.getLoadedModelIds()) {
    const b = v.getModelBounds(id)
    if (!b) continue
    const c = new THREE.Vector3(b.center.x, b.center.y, b.center.z)
    box.union(new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(b.size.x, b.size.y, b.size.z)))
  }
  for (const l of getRealityLayers()) if (l.object.visible) box.union(l.bounds(0.25)) // tight: the subject, not the SfM halo
  for (const e of listSplatLayers()) {
    const o = getSplatLayer(e.id)?.object
    if (!o || !e.visible) continue
    const sb = new THREE.Box3().setFromObject(o)
    if (!sb.isEmpty() && Number.isFinite(sb.min.x)) box.union(sb)
  }
  const pcb = usePointCloudStore.getState().clouds.length ? v.peekPointClouds()?.getBounds() : null
  if (pcb) box.union(new THREE.Box3(pcb.min.clone(), pcb.max.clone()))
  if (box.isEmpty()) return null
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3())
  return { center: { x: c.x, y: c.y, z: c.z }, size: { x: sz.x, y: sz.y, z: sz.z } }
}

/** A close, slightly oblique view of the first capture frustum (its photo in frame). */
function captureFocus(): CameraPose | undefined {
  const layer = getRealityLayers().find((l) => l.object.visible && l.capture.poses.length > 0)
  if (!layer) return undefined
  layer.object.updateMatrixWorld(true)
  const pose = layer.capture.poses[0]
  const s = pathExtent(layer.capture.poses.map((p) => p.position)) * 0.035
  const q = new THREE.Quaternion(...pose.quaternion).premultiply(layer.object.getWorldQuaternion(new THREE.Quaternion()))
  const apex = layer.object.localToWorld(new THREE.Vector3(...pose.position))
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q)
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
  const eye = apex.clone().addScaledVector(fwd, -s * 8).addScaledVector(up, s * 2.5).addScaledVector(right, s * 3.5)
  const target = apex.clone().addScaledVector(fwd, s * 0.6)
  return { position: { x: eye.x, y: eye.y, z: eye.z }, target: { x: target.x, y: target.y, z: target.z }, fovDeg: 40 }
}

/** LiDAR clouds: shown / hidden at mid-fade (their shader owns opacity). */
function lidarFadeables(v: ViewerAPI): Fadeable[] {
  const pc = v.peekPointClouds()
  if (!pc) return []
  return usePointCloudStore.getState().clouds.filter((c) => c.visible).map((c) => {
    let shown = true
    return {
      setOpacity(o: number) { const want = o > 0.5; if (want !== shown) { shown = want; pc.setVisible(c.id, want) } },
      restore() { if (!shown) { shown = true; pc.setVisible(c.id, true) } },
    }
  })
}

function layersFor(v: ViewerAPI): LayerRegistry {
  const ids = v.getLoadedModelIds()
  const base: LayerRegistry = { ifc: ids.map((id) => ifcModelFadeable(v, id)) }
  const lidar = lidarFadeables(v)
  if (lidar.length) base.points = lidar
  if (ids.length >= 2) {
    base.epochA = [ifcModelFadeable(v, ids[0])]
    base.epochB = [ifcModelFadeable(v, ids[ids.length - 1])]
  }
  return withRegisteredLayers(base)
}

export default function CinematicPanel({ viewerApiRef, onClose }: Props) {
  const { t } = useTranslation('capture')
  const [template, setTemplate] = useState<TemplateId>('droneReveal')
  const [aspect, setAspect] = useState<Aspect>('vertical')
  const [duration, setDuration] = useState(16)
  const [title, setTitle] = useState('')
  const [keys, setKeys] = useState<CameraPose[]>([])
  const [busy, setBusy] = useState<null | 'preview' | 'record'>(null)
  const [progress, setProgress] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  const previewSize = useMemo(() => (aspect === 'vertical' ? { w: 270, h: 480 } : { w: 480, h: 270 }), [aspect])

  async function run(mode: 'preview' | 'record') {
    const v = viewerApiRef.current
    if (!v || busy) return
    const bounds = sceneBounds(v)
    if (!bounds) { toast(t('cinematic.noModel'), 'info'); return }
    const layers = layersFor(v)
    const size0 = SIZE[aspect]
    const seq = buildTemplate(template, { duration, bounds, roles: presentRoles(layers), title, keyframes: keys, focus: captureFocus(), aspect: size0.w / size0.h })
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setBusy(mode); setProgress(0)
    const restoreLook = applyPresentationLook(v, useSceneStore.getState().background)
    const size = SIZE[aspect]
    const opts = { width: size.w, height: size.h, fps: FPS, bounds, layers, signal: ctrl.signal, onProgress: setProgress }
    try {
      if (mode === 'preview') {
        if (canvasRef.current) await previewSequence(v, seq, opts, canvasRef.current)
      } else {
        const blob = await recordSequence(v, seq, opts)
        const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
        downloadBlob(blob, `cinematic-${template}-${aspect === 'vertical' ? '9x16' : '16x9'}.${ext}`)
        toast(t('cinematic.done', { format: ext.toUpperCase() }), 'success')
      }
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') toast(t('cinematic.failed', { message: (e as Error)?.message ?? String(e) }), 'error')
    } finally {
      restoreLook()
      abortRef.current = null
      setBusy(null)
    }
  }

  const footer = (
    <div className="flex items-center gap-2 w-full">
      {busy ? (
        <>
          <span className="text-[12px] text-[var(--text-dim)] flex-1" data-testid="cinematic-progress">
            {t('cinematic.rendering', { pct: Math.round(progress * 100) })}
          </span>
          <button className={cls.btn} onClick={() => abortRef.current?.abort()}>{t('cinematic.cancel')}</button>
        </>
      ) : (
        <>
          <span className="flex-1" />
          <button className={cls.btn} data-testid="cinematic-preview" onClick={() => void run('preview')}>
            <Icons.Play size={14} /> {t('cinematic.preview')}
          </button>
          <button className={cls.primary} data-testid="cinematic-record" onClick={() => void run('record')}>
            <Icons.Film size={14} /> {t('cinematic.record')}
          </button>
        </>
      )}
    </div>
  )

  return (
    <Modal open onClose={onClose} title={t('cinematic.title')} description={t('cinematic.description')} size="lg" footer={footer} dismissible={!busy}>
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex items-center justify-center bg-black rounded-md shrink-0" style={{ width: 480, maxWidth: '100%', height: 480 }}>
          <canvas
            ref={canvasRef}
            data-testid="cinematic-canvas"
            width={previewSize.w}
            height={previewSize.h}
            style={{ width: previewSize.w, height: previewSize.h, maxWidth: '100%', background: '#000' }}
          />
        </div>
        <div className="flex flex-col gap-3 flex-1 min-w-0 text-[13px]">
          <fieldset disabled={!!busy} className="flex flex-col gap-1.5">
            <legend className="text-[11px] uppercase tracking-wider text-[var(--text-faint)] mb-1">{t('cinematic.template')}</legend>
            {TEMPLATE_IDS.map((id) => (
              <label key={id} className="flex items-start gap-2 cursor-pointer">
                <input type="radio" name="cinematic-template" checked={template === id} onChange={() => setTemplate(id)} data-testid={`cinematic-template-${id}`} />
                <span>
                  <span className="text-[var(--text)]">{t(`cinematic.templates.${id}`)}</span>
                  <span className="block text-[11px] text-[var(--text-faint)]">{t(`cinematic.hints.${id}`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {template === 'keyframes' && (
            <div className="flex items-center gap-2">
              <button type="button" className={cls.btn} disabled={!!busy} data-testid="cinematic-save-view" onClick={() => {
                const vp = viewerApiRef.current?.getCameraViewpoint()
                if (vp) setKeys((k) => [...k, { position: vp.position, target: vp.target, fovDeg: vp.fovDeg }])
              }}>{t('cinematic.saveView')}</button>
              <span className="text-[12px] text-[var(--text-dim)] flex-1">{t('cinematic.views', { n: keys.length })}</span>
              {keys.length > 0 && <button type="button" className={cls.btn} disabled={!!busy} onClick={() => setKeys([])}>{t('cinematic.clearViews')}</button>}
            </div>
          )}
          <fieldset disabled={!!busy} className="flex gap-2">
            <legend className="text-[11px] uppercase tracking-wider text-[var(--text-faint)] mb-1">{t('cinematic.aspect')}</legend>
            {(['vertical', 'horizontal'] as const).map((a) => (
              <button key={a} type="button" aria-pressed={aspect === a} onClick={() => setAspect(a)}
                className={`px-2.5 h-[28px] rounded border text-[12px] ${aspect === a ? 'border-[var(--accent)] text-[var(--text)]' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>
                {t(`cinematic.${a}`)}
              </button>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-faint)]">{t('cinematic.duration')} · {t('cinematic.seconds', { n: duration })}</span>
            <input type="range" min={6} max={40} step={1} value={duration} disabled={!!busy} onChange={(e) => setDuration(Number(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-faint)]">{t('cinematic.titleCard')}</span>
            <input className={cls.input} value={title} maxLength={40} disabled={!!busy} placeholder={t('cinematic.titlePlaceholder')} onChange={(e) => setTitle(e.target.value)} data-testid="cinematic-title" />
          </label>
          <p className="text-[11px] text-[var(--text-faint)]">{t('cinematic.output', { width: SIZE[aspect].w, height: SIZE[aspect].h, fps: FPS })}</p>
        </div>
      </div>
    </Modal>
  )
}
