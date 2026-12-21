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

/** Union of every loaded model's box. */
function sceneBounds(v: ViewerAPI): Bounds | null {
  let min: number[] | null = null, max: number[] | null = null
  for (const id of v.getLoadedModelIds()) {
    const b = v.getModelBounds(id)
    if (!b) continue
    const lo = [b.center.x - b.size.x / 2, b.center.y - b.size.y / 2, b.center.z - b.size.z / 2]
    const hi = [b.center.x + b.size.x / 2, b.center.y + b.size.y / 2, b.center.z + b.size.z / 2]
    min = min ? min.map((m, i) => Math.min(m, lo[i])) : lo
    max = max ? max.map((m, i) => Math.max(m, hi[i])) : hi
  }
  if (!min || !max) return null
  return {
    center: { x: (min[0] + max[0]) / 2, y: (min[1] + max[1]) / 2, z: (min[2] + max[2]) / 2 },
    size: { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] },
  }
}

function layersFor(v: ViewerAPI): LayerRegistry {
  const ids = v.getLoadedModelIds()
  const base: LayerRegistry = { ifc: ids.map((id) => ifcModelFadeable(v, id)) }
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
    const seq = buildTemplate(template, { duration, bounds, roles: presentRoles(layers), title, keyframes: keys })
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
