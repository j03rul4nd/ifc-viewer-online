// ─── Cinematic presentation panel ─────────────────────────────────────────────
// Pick a template (drone reveal, fly-through, before/after, BIM overlay), an
// aspect, a length and a title card; preview it here, then record it frame by
// frame to MP4/WebM at 1080×1920 or 1920×1080, 24 or 30 fps. The maths lives in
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
import { scanModelsBox } from '../lib/reality/scan-model'
import { splatWorldBox } from '../lib/reality/splat-align'
import { boxToBounds, boxesOverlap, captureFocusPose, realitySubjectBox } from '../lib/reality/cinematic'
import { getSplatLayer, listSplatLayers } from '../lib/splat/splat-registry'
import { usePointCloudStore } from '../stores/pointCloudStore'
import { clipCloudDisplay, clipCloudStyle, styleOf } from '../lib/cinematic/cloud-look'
import type { CloudStyle } from '../lib/pointcloud/pc-types'
import { useCinematicStore, type CinematicSubject } from '../stores/cinematicStore'
import type { Fadeable } from '../lib/cinematic'
import {
  TEMPLATE_IDS, buildTemplate, applyCinematicLook, CINEMATIC_IFC_LOOK, closingBounds, ifcEndBounds, ifcLookFadeable, ifcModelFadeable, presentRoles, previewSequence,
  recordSequence, withRegisteredLayers, type Bounds, type CameraPose, type LayerRegistry, type TemplateId,
} from '../lib/cinematic'

type Aspect = 'vertical' | 'horizontal'
const SIZE: Record<Aspect, { w: number; h: number }> = { vertical: { w: 1080, h: 1920 }, horizontal: { w: 1920, h: 1080 } }
const FPS_OPTIONS = [24, 30] as const
type Fps = (typeof FPS_OPTIONS)[number]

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
    const sb = splatWorldBox(o)
    if (!sb.isEmpty() && Number.isFinite(sb.min.x)) box.union(sb)
  }
  const pcb = usePointCloudStore.getState().clouds.length ? v.peekPointClouds()?.getBounds() : null
  if (pcb) box.union(new THREE.Box3(pcb.min.clone(), pcb.max.clone()))
  if (box.isEmpty()) return null
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3())
  return { center: { x: c.x, y: c.y, z: c.z }, size: { x: sz.x, y: sz.y, z: sz.z } }
}

/** Union of the loaded IFC models' boxes, or null. */
function ifcBox(v: ViewerAPI): THREE.Box3 | null {
  const box = new THREE.Box3()
  for (const id of v.getLoadedModelIds()) {
    const b = v.getModelBounds(id)
    if (!b) continue
    box.union(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(b.center.x, b.center.y, b.center.z), new THREE.Vector3(b.size.x, b.size.y, b.size.z)))
  }
  return box.isEmpty() ? null : box
}

/** What a scan clip frames: the capture's subject, else the splats, else the LiDAR. */
function scanBox(v: ViewerAPI): THREE.Box3 | null {
  const subject = realitySubjectBox()
  if (subject) return subject
  const box = new THREE.Box3()
  for (const sb of splatBoxes()) box.union(sb)
  const pc = v.peekPointClouds()
  for (const c of usePointCloudStore.getState().clouds) {
    if (!c.visible || !pc) continue
    const s = pc.samplePoints(c.id, 20_000)
    const qb = s ? quantileBox(s.positions) : null
    const hb = qb ?? pc.getBounds(c.id)
    if (hb) box.union(new THREE.Box3(hb.min.clone(), hb.max.clone()))
  }
  return box.isEmpty() ? null : box
}

/**
 * 2–98 % box of a point sample: a LiDAR file's header box often covers the
 * whole source tile (or a few far outliers), which framed the crop as a dot.
 */
function quantileBox(p: Float32Array, q = 0.02): { min: THREE.Vector3; max: THREE.Vector3 } | null {
  const n = Math.floor(p.length / 3)
  if (n < 50) return null
  const lo: number[] = [], hi: number[] = []
  for (let c = 0; c < 3; c++) {
    const a = new Float32Array(n)
    for (let i = 0; i < n; i++) a[i] = p[i * 3 + c]
    a.sort()
    lo.push(a[Math.floor(n * q)]); hi.push(a[Math.min(n - 1, Math.floor(n * (1 - q)))])
  }
  return { min: new THREE.Vector3(lo[0], lo[1], lo[2]), max: new THREE.Vector3(hi[0], hi[1], hi[2]) }
}

/** World box of the layer a clip was opened for ("Make a clip" in the layer panel). */
function layerSubjectBox(v: ViewerAPI, s: CinematicSubject): THREE.Box3 | null {
  let box: THREE.Box3 | null = null
  if (s.kind === 'cloud') {
    const b = v.peekPointClouds()?.getBounds(s.id)
    box = b ? new THREE.Box3(b.min.clone(), b.max.clone()) : null
  } else if (s.kind === 'splat') {
    const o = getSplatLayer(s.id)?.object
    box = o ? splatWorldBox(o) : null
  } else {
    box = getRealityLayers().find((l) => l.object.uuid === s.id)?.bounds(0.25) ?? null
  }
  return box && !box.isEmpty() && Number.isFinite(box.min.x) ? box : null
}

/** Visible splats' world boxes. */
function splatBoxes(): THREE.Box3[] {
  const out: THREE.Box3[] = []
  for (const e of listSplatLayers()) {
    const o = getSplatLayer(e.id)?.object
    if (!o || !e.visible) continue
    const sb = splatWorldBox(o)
    if (!sb.isEmpty() && Number.isFinite(sb.min.x)) out.push(sb)
  }
  return out
}

/**
 * LiDAR clouds: shown / hidden at mid-fade (their shader owns opacity). For
 * the clip the scene display goes "presentation": bigger round sprites and
 * the eye-dome depth cue, so a 1080p frame is not a faint grey dust.
 */
function lidarFadeables(v: ViewerAPI): Fadeable[] {
  const pc = v.peekPointClouds()
  if (!pc) return []
  const clouds = usePointCloudStore.getState().clouds.filter((c) => c.visible)
  let saved: ReturnType<typeof pc.getCloudDisplay> = null
  const savedStyles = new Map<string, CloudStyle>()
  let dressed = false
  const dress = () => {
    if (dressed || !clouds.length) return
    dressed = true
    saved = pc.getCloudDisplay(clouds[0].id)
    if (saved) pc.setDisplay(clipCloudDisplay(saved))
    // Per-scan styles win over the scene display: restyle each scan too, so
    // one with RGB records in true colour (not its topic / identity grey).
    for (const c of clouds) {
      const eff = pc.getCloudDisplay(c.id)
      if (!eff) continue
      savedStyles.set(c.id, styleOf(eff))
      pc.setCloudStyle(c.id, clipCloudStyle(eff, c.attributes))
    }
  }
  const undress = () => {
    for (const [id, st] of savedStyles) pc.setCloudStyle(id, st)
    savedStyles.clear()
  }
  return clouds.map((c, i) => {
    let shown = true
    return {
      setOpacity(o: number) { dress(); const want = o > 0.5; if (want !== shown) { shown = want; pc.setVisible(c.id, want) } },
      restore() {
        if (!shown) { shown = true; pc.setVisible(c.id, true) }
        if (i === 0 && dressed) { dressed = false; if (saved) pc.setDisplay(saved); saved = null; undress() }
      },
    }
  })
}

function layersFor(v: ViewerAPI, dressed: boolean): LayerRegistry {
  const ids = v.getLoadedModelIds()
  // Dressed in clay: fade through the look, so the colours never come back mid-clip.
  const base: LayerRegistry = { ifc: dressed && ids.length ? [ifcLookFadeable(v, CINEMATIC_IFC_LOOK)] : ids.map((id) => ifcModelFadeable(v, id)) }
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
  const [fps, setFps] = useState<Fps>(30)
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
    // A layer picked in the layer panel ("Make a clip") wins; otherwise scan clips
    // frame the scan (capture subject / splat / LiDAR), not the union with the IFC;
    // the IFC gets its own closing beat (endBounds).
    const picked = useCinematicStore.getState().subject
    const layerBox = picked ? layerSubjectBox(v, picked) : null
    const subject = layerBox ?? (template === 'droneReveal' ? realitySubjectBox() : null)
    const scan = layerBox ?? (template === 'droneReveal' || template === 'bimOverlay' ? scanBox(v) : null)
    const ifc = ifcBox(v)
    const bounds = scan ? boxToBounds(scan) : sceneBounds(v)
    if (!bounds) { toast(t('cinematic.noModel'), 'info'); return }
    // No IFC but a model derived from the scan: the closing beat frames that model.
    const derived = scan && !ifc ? scanModelsBox() : null
    const endBounds = scan && ifc ? closingBounds(boxToBounds(scan), boxToBounds(ifc)) : derived ? ifcEndBounds(boxToBounds(derived), 0.2) : undefined
    const layers = layersFor(v, !!ifc)
    const size0 = SIZE[aspect]
    const splatOverlaps = !subject || splatBoxes().some((b) => boxesOverlap(subject, b))
    const seq = buildTemplate(template, { duration, bounds, roles: presentRoles(layers), title, keyframes: keys, focus: captureFocusPose(), splatOverlaps, aspect: size0.w / size0.h, endBounds })
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setBusy(mode); setProgress(0)
    const size = SIZE[aspect]
    const opts = { width: size.w, height: size.h, fps, bounds, layers, signal: ctrl.signal, onProgress: setProgress }
    let restoreLook: () => void = () => {}
    try {
      restoreLook = await applyCinematicLook(v, useSceneStore.getState().background, { ifc: !!ifc, model: !!derived })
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
        {/* theme-allow-color: video letterbox, the recorded frame is black-backed */}
        <div className="flex items-center justify-center bg-black rounded-md shrink-0" style={{ width: 480, maxWidth: '100%', height: 480 }}>
          <canvas
            ref={canvasRef}
            data-testid="cinematic-canvas"
            width={previewSize.w}
            height={previewSize.h}
            // theme-allow-color: same black as the encoded video background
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
          <fieldset disabled={!!busy} className="flex gap-2">
            {FPS_OPTIONS.map((f) => (
              <button key={f} type="button" aria-pressed={fps === f} onClick={() => setFps(f)} data-testid={`cinematic-fps-${f}`}
                className={`px-2.5 h-[28px] rounded border text-[12px] ${fps === f ? 'border-[var(--accent)] text-[var(--text)]' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>
                {f} fps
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
          <p className="text-[11px] text-[var(--text-faint)]">{t('cinematic.output', { width: SIZE[aspect].w, height: SIZE[aspect].h, fps })}</p>
        </div>
      </div>
    </Modal>
  )
}
