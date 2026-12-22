// What in Files can join a scene, and the map around it: the pieces the New
// scene dialog and the studio share. The mapping lives in
// lib/workspace/cde/file-scenes.

import { useTx, type Tx } from '../i18n'
import { Toggle } from '../ui'
import type { CdeFile, CdeState } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import { sceneCandidates, sceneRole, type ReferenceReason } from '../../../lib/workspace/cde/file-scenes'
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
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 w-4 h-4 shrink-0 accent-[var(--accent)]" />
      <I size={15} className="mt-0.5 shrink-0 text-[var(--text-dim)]" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{f.name}</span>
        <span className={`block text-[12px] ${ref ? 'text-[var(--warn)]' : 'text-[var(--text-faint)]'}`}>{roleText(tx, f)}</span>
        {cover?.kind === 'geo' && <span className="block text-[12px] text-[var(--text-faint)] truncate">{geoSummary(tx, cover)}</span>}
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
      {!hasModel && <p className="text-[12px] text-[var(--text-faint)]">{tx('The map is placed from a georeferenced IFC model. Add one to get the map and relief; clouds and layers still open on their own.')}</p>}
    </div>
  )
}
