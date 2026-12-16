// Scenes made from what is already in Files: the "Add from your files" step
// of New scene, and the full-screen viewer that opens such a scene. The viewer
// runs embedded and gets each file through the SDK's own postMessage commands
// (load-bytes, add-pointcloud, set-site, add-layer): the same loaders as the
// free viewer, nothing uploaded. The mapping lives in lib/workspace/cde/file-scenes.

import { useEffect, useRef, useState } from 'react'
import { X, Check, AlertTriangle, Loader2 } from 'lucide-react'
import { useTx, wsLocale, type Tx } from '../i18n'
import { Toggle } from '../ui'
import type { CdeFile, CdeState } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import { planScene, sceneCandidates, sceneRole, type FileScene, type ReferenceReason, type SceneStep } from '../../../lib/workspace/cde/file-scenes'
import { vectorToGeoJsonText } from '../../../lib/workspace/cde/geo-files'
import { TYPE_ICON, useCover, geoSummary } from './FilePreview'

export function referenceText(tx: Tx, r: ReferenceReason): string {
  switch (r) {
    case 'e57': return tx('E57 scans are kept with the scene; convert to LAS or LAZ to see the points.')
    case 'dem': return tx('Kept with the scene. Relief comes from public elevation data for now.')
    case 'tiles3d': return tx('3D Tiles are kept with the scene; they are not drawn yet.')
    case 'raster-service': return tx('Kept with the scene; map overlays from WMS, WMTS and tile services are not drawn yet.')
  }
}

function roleText(tx: Tx, f: CdeFile): string {
  const r = sceneRole(f)
  switch (r?.role) {
    case 'model': return tx('Model · places the scene on the map')
    case 'cloud': return tx('Point cloud')
    case 'vector': return tx('Map layer')
    case 'wfs': return tx('Map layer from a WFS service')
    case 'geojson-url': return tx('Map layer from a link')
    case 'reference': return referenceText(tx, r.reason!)
    default: return ''
  }
}

function CandidateRow({ store, f, checked, onChange }: { store: CdeStore; f: CdeFile; checked: boolean; onChange: (v: boolean) => void }) {
  const tx = useTx()
  const cover = useCover(store, f)
  const I = TYPE_ICON[f.type]
  const ref = sceneRole(f)?.role === 'reference'
  return (
    <label className="flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] hover:bg-[var(--surface-2)] cursor-pointer" data-testid="scene-candidate">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 accent-[var(--accent)]" />
      <I size={15} className="mt-0.5 shrink-0 text-[var(--text-dim)]" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{f.name}</span>
        <span className={`block text-[11.5px] ${ref ? 'text-[var(--warn)]' : 'text-[var(--text-faint)]'}`}>{roleText(tx, f)}</span>
        {cover?.kind === 'geo' && <span className="block text-[11.5px] text-[var(--text-faint)] truncate">{geoSummary(tx, cover)}</span>}
      </span>
    </label>
  )
}

/** "Add from your files": what in Files can join a scene, ticked to add it. */
export function AddFromFiles({ store, state, picked, setPicked }: { store: CdeStore; state: CdeState | null; picked: string[]; setPicked: (ids: string[]) => void }) {
  const tx = useTx()
  if (!state) return <p className="text-[12.5px] text-[var(--text-faint)] animate-pulse">{tx('Reading your files…')}</p>
  const rows = sceneCandidates(state)
  if (!rows.length) return <p className="text-[12.5px] text-[var(--text-dim)]">{tx('Nothing in Files can go into a scene yet. Upload an IFC model, a point cloud (LAS, LAZ, PLY, XYZ), a GeoJSON, KML or GPX file, or add a WFS service link.')}</p>
  return (
    <div className="max-h-[42dvh] overflow-auto -mx-1 border border-[var(--border-subtle)] rounded-[10px] p-1" data-testid="scene-from-files">
      {rows.map((f) => <CandidateRow key={f.id} store={store} f={f} checked={picked.includes(f.id)} onChange={(v) => setPicked(v ? [...picked, f.id] : picked.filter((x) => x !== f.id))} />)}
    </div>
  )
}

/** Map and terrain switches with what they need, shown under the picker. */
export function SceneDefaults({ map, terrain, setMap, setTerrain, hasModel }: { map: boolean; terrain: boolean; setMap: (v: boolean) => void; setTerrain: (v: boolean) => void; hasModel: boolean }) {
  const tx = useTx()
  return (
    <div className="mt-3 space-y-2 text-[12.5px]">
      <div className="flex items-center justify-between gap-3"><span>{tx('Map around the models')}</span><Toggle label={tx('Map around the models')} checked={map && hasModel} disabled={!hasModel} onChange={setMap} /></div>
      <div className="flex items-center justify-between gap-3"><span>{tx('Relief from public elevation data')}</span><Toggle label={tx('Relief from public elevation data')} checked={terrain && map && hasModel} disabled={!hasModel || !map} onChange={setTerrain} /></div>
      {!hasModel && <p className="text-[11.5px] text-[var(--text-faint)]">{tx('The map is placed from a georeferenced IFC model. Add one to get the map and relief; clouds and layers still open on their own.')}</p>}
    </div>
  )
}

type StepState = 'wait' | 'run' | 'ok' | 'fail'

function stepLabel(tx: Tx, s: SceneStep): string {
  switch (s.op) {
    case 'model': return tx('Model: {{name}}', { name: s.name })
    case 'cloud': return tx('Point cloud: {{name}}', { name: s.name })
    case 'site': return s.terrain ? tx('Map and relief') : tx('Map')
    default: return tx('Layer: {{name}}', { name: s.name })
  }
}

/** Opens a file scene in the embedded viewer and feeds it step by step. */
export function SceneViewer({ store, state, scene, onClose }: { store: CdeStore; state: CdeState; scene: FileScene; onClose: () => void }) {
  const tx = useTx()
  const frame = useRef<HTMLIFrameElement>(null)
  const plan = useRef(planScene(scene, state)).current
  const [status, setStatus] = useState<Array<{ s: StepState; error?: string }>>(() => plan.steps.map(() => ({ s: 'wait' })))
  const [panel, setPanel] = useState(true)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    let started = false, live = true
    const waiting = new Map<string, (r: { ok: boolean; error?: string }) => void>()
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { source?: string; type?: string; requestId?: string; ok?: boolean; error?: string; message?: string } | null
      if (e.source !== frame.current?.contentWindow || e.origin !== location.origin || d?.source !== 'ifc-validator') return
      if (d.type === 'ready' && !started) { started = true; void run() }
      if (!d.requestId || !waiting.has(d.requestId)) return
      if (d.type === 'result') waiting.get(d.requestId)!({ ok: !!d.ok, error: d.error })
      else if (d.type === 'model-loaded') waiting.get(d.requestId)!({ ok: true })
      else if (d.type === 'model-error') waiting.get(d.requestId)!({ ok: false, error: d.message })
      else return
      waiting.delete(d.requestId)
    }
    const send = (msg: Record<string, unknown>, transfer: Transferable[] = []) => new Promise<{ ok: boolean; error?: string }>((res) => {
      const requestId = `scene-${Math.random().toString(36).slice(2)}`
      waiting.set(requestId, res)
      frame.current?.contentWindow?.postMessage({ ...msg, requestId }, location.origin, transfer)
    })
    const set = (i: number, v: { s: StepState; error?: string }) => { if (live) setStatus((p) => p.map((x, j) => (j === i ? v : x))) }
    const bytesOf = async (id: string) => { const b = await store.getBlob(id); if (!b) throw new Error(tx('This file has no contents on this device.')); return b }

    async function run() {
      for (let i = 0; i < plan.steps.length && live; i++) {
        const st = plan.steps[i]
        set(i, { s: 'run' })
        try {
          let r: { ok: boolean; error?: string }
          switch (st.op) {
            case 'model': { const buf = await (await bytesOf(st.fileId)).arrayBuffer(); r = await send({ type: 'ifcviewer:load-bytes', name: st.name, bytes: buf }, [buf]); break }
            case 'cloud': { const buf = await (await bytesOf(st.fileId)).arrayBuffer(); r = await send({ type: 'ifcviewer:add-pointcloud', name: st.name, bytes: buf }, [buf]); break }
            case 'site': r = await send({ type: 'ifcviewer:set-site', site: { enabled: true, terrain: st.terrain, buildings: true } }); break
            case 'vector': {
              const f = state.nodes[st.fileId] as CdeFile
              const text = vectorToGeoJsonText(f.name, await (await bytesOf(st.fileId)).text())
              r = text ? await send({ type: 'ifcviewer:add-layer', layer: { geojson: text, name: st.name } }) : { ok: false, error: tx('The file could not be read as a map layer.') }
              break
            }
            case 'wfs': r = await send({ type: 'ifcviewer:add-layer', layer: { wfs: st.url, name: st.name, ...(st.typeName ? { typeName: st.typeName } : {}) } }); break
            case 'geojson-url': r = await send({ type: 'ifcviewer:add-layer', layer: { url: st.url, name: st.name } }); break
          }
          set(i, r.ok ? { s: 'ok' } : { s: 'fail', error: r.error === 'map-consent-declined' ? tx('Map tiles were declined, so there is no map. Map layers are placed around the map: turn it on with the viewer’s Map button.') : r.error })
        } catch (err) { set(i, { s: 'fail', error: err instanceof Error ? err.message : String(err) }) }
      }
      // Frame everything once it is in.
      if (live && plan.steps.length) void send({ type: 'ifcviewer:view', preset: 'iso', scope: 'all' })
    }
    addEventListener('message', onMsg)
    return () => { live = false; removeEventListener('message', onMsg) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const base = import.meta.env.BASE_URL ?? '/'
  const doneCount = status.filter((x) => x.s === 'ok' || x.s === 'fail').length
  return (
    <div role="dialog" aria-modal="true" aria-label={scene.name} className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] text-[var(--text)]" data-testid="file-scene-viewer">
      <div className="flex items-center gap-3 h-[48px] px-4 border-b border-[var(--border)]">
        <span className="flex-1 truncate font-medium text-[14px]">{scene.name}</span>
        <button onClick={() => setPanel(!panel)} className="text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)] tabular-nums">{tx('Layers {{done}}/{{total}}', { done: doneCount, total: plan.steps.length })}</button>
        <button onClick={onClose} aria-label={tx('Close')} className="w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] hover:bg-[var(--surface-2)]"><X size={16} aria-hidden /></button>
      </div>
      <div className="flex-1 min-h-0 relative">
        <iframe ref={frame} title={scene.name} src={`${base}?embed=1&lang=${encodeURIComponent(wsLocale().split('-')[0])}`} className="w-full h-full border-0" />
        {panel && (
          <div className="absolute top-3 left-3 w-[min(320px,calc(100%-24px))] max-h-[calc(100%-24px)] overflow-auto rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3 text-[12.5px] shadow-lg" data-testid="file-scene-steps">
            <ul className="space-y-1.5">
              {plan.steps.map((st, i) => (
                <li key={i} className="flex items-start gap-2">
                  {status[i].s === 'ok' ? <Check size={14} className="mt-0.5 text-[var(--ok)] shrink-0" aria-label={tx('Loaded')} />
                    : status[i].s === 'fail' ? <AlertTriangle size={14} className="mt-0.5 text-[var(--warn)] shrink-0" aria-label={tx('Not loaded')} />
                    : <Loader2 size={14} className={`mt-0.5 shrink-0 text-[var(--text-faint)] ${status[i].s === 'run' ? 'animate-spin' : ''}`} aria-hidden />}
                  <span className="min-w-0"><span className="block truncate">{stepLabel(tx, st)}</span>{status[i].error && <span className="block text-[11.5px] text-[var(--text-faint)]">{status[i].error}</span>}</span>
                </li>
              ))}
            </ul>
            {plan.mapNeedsModel && <p className="mt-2 text-[11.5px] text-[var(--text-faint)]">{tx('No model in this scene, so no map: the map is placed from a georeferenced IFC model.')}</p>}
            {plan.reference.length > 0 && (
              <div className="mt-2 pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-[11.5px] font-medium">{tx('Kept with the scene, not drawn')}</p>
                {plan.reference.map(({ file, reason }) => <p key={file.id} className="text-[11.5px] text-[var(--text-faint)]"><span className="text-[var(--text-dim)]">{file.name}</span> — {referenceText(tx, reason)}</p>)}
              </div>
            )}
            {plan.missing.length > 0 && <p className="mt-2 text-[11.5px] text-[var(--warn)]">{tx('{{count}} files of this scene are no longer in Files.', { count: plan.missing.length })}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
