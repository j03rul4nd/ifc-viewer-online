// Scenes: models, scans, map and data framed to show something. Each one is
// recognised by what it looks like, so the list is its pictures: the opening
// view large, the rest as the strip they are presented in. Dropping a model
// here is enough to have a scene.

import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal, Play, Trash2, Upload, FolderOpen, Copy } from 'lucide-react'
import { showsSamples } from '../sample-data'
import type { SectionProps } from '../registry'
import { Head, Primary, Quiet, Dialog, Field, inputClass, notifyNav, NAV_EVENT } from '../ui'
import { FunctionPicture } from '../../covers/WhatItDoes'
import { useOnlyInThis } from '../together/here-yet'
import { useRoundOn } from './round/on'
import { useW } from '../clean/strings'
import { Pop, MenuItem } from '../Pop'
import { dayText } from '../dates'
import { useTx, type Tx } from '../i18n'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import { addPaths, emptyState, type CdeState } from '../../../lib/workspace/cde/model'
import { newFileScene, sceneRole, type FileScene } from '../../../lib/workspace/cde/file-scenes'
import { isOpen } from '../../../lib/workspace/work/model'
import { resolveSceneSources } from '../../../lib/connections/scenes'
import { SAMPLE_CONNECTIONS } from '../connections-sample'
import { sampleCdeState } from '../../../lib/workspace/cde/sample'
import { Avatars } from '../work/People'
import { reviewText } from '../work/parts'
import { ME, PEOPLE, useWork } from '../work/useWork'
import { AddFromFiles, SceneDefaults } from './FileScenes'
import { useScenes } from '../studio/useScenes'
import { ViewThumb } from '../studio/ViewThumb'
import Studio from '../studio/Studio'

const BASE = `${import.meta.env.BASE_URL ?? '/'}workspace/scenes`
const saved = SAMPLE_CONNECTIONS.map((c) => ({ id: c.id, name: c.name, defaultInNewScenes: c.defaultInNewScenes, schedule: c.schedule }))
const fromUrl = () => {
  if (typeof location === 'undefined') return { id: null as string | null, view: undefined as string | undefined, present: false }
  const p = new URLSearchParams(location.search)
  return { id: location.pathname.split('/workspace/scenes/')[1]?.split('/')[0] || null, view: p.get('view') ?? undefined, present: p.has('present') }
}

/** "2 models, 1 scan, map": what is inside, counted. */
function contentText(tx: Tx, s: FileScene, cde: CdeState | null): string {
  const roles = [...s.fileIds.map((id) => { const n = cde?.nodes[id]; return n?.kind === 'file' ? sceneRole(n)?.role : undefined }), ...(s.links ?? []).map((l) => l.kind)]
  const n = (r: string) => roles.filter((x) => x === r).length
  const models = n('model'), clouds = n('cloud'), layers = roles.filter((r) => r && !['model', 'cloud', 'reference'].includes(r)).length
  return [models && tx('{{count}} models', { count: models }), clouds && tx('{{count}} scans', { count: clouds }), layers && tx('{{count}} map layers', { count: layers }), s.map && tx('map')].filter(Boolean).join(', ') || tx('Empty')
}

export default function Scenes({ actions, data }: SectionProps) {
  const tx = useTx(), round = useRoundOn(), w = useW()
  const sample = showsSamples(data)
  const { scenes, save, remove } = useScenes(sample)
  const work = useWork({ sample })
  const [cde, setCde] = useState<CdeState | null>(null)
  const [url, setUrl] = useState(fromUrl)
  const [creating, setCreating] = useState(false)
  const [over, setOver] = useState(false)
  const [note, setNote] = useState<{ text: string; undo?: () => void } | null>(null)
  const file = useRef<HTMLInputElement>(null)

  const readFiles = () => localCdeStore.load().then((s) => s ?? (sample ? sampleCdeState(ME, PEOPLE.filter((m) => m.id !== ME).map((m) => m.id)) : emptyState()))
  useEffect(() => { let live = true; void readFiles().then((s) => { if (live) setCde(s) }).catch(() => { if (live) setCde(emptyState()) }); return () => { live = false } }, [creating]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const sync = () => setUrl(fromUrl())
    addEventListener('popstate', sync)
    addEventListener(NAV_EVENT, sync)
    return () => { removeEventListener('popstate', sync); removeEventListener(NAV_EVENT, sync) }
  }, [])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), 8000); return () => clearTimeout(t) }, [note])

  const open = (s: FileScene, view?: string, present = false) => {
    const q = new URLSearchParams(location.search)
    q.delete('view'); q.delete('present')
    if (view) q.set('view', view)
    if (present) q.set('present', '1')
    history.pushState(null, '', `${BASE}/${s.id}${q.size ? `?${q}` : ''}`)
    setUrl(fromUrl()); notifyNav()
  }
  const close = () => {
    const q = new URLSearchParams(location.search)
    q.delete('view'); q.delete('present')
    history.pushState(null, '', `${BASE}${q.size ? `?${q}` : ''}`)
    setUrl(fromUrl()); notifyNav()
  }
  const make = (name: string, ids: string[], state: CdeState, more: Partial<FileScene> = {}) => {
    const s = { ...newFileScene(name, ids, state), map: false, terrain: false, updated: new Date().toISOString(), ...more }
    save(s); open(s)
  }

  /** Files dropped here go to Files and open as one scene. */
  const take = async (files: File[]) => {
    const ok = files.filter((f) => /\.(ifc|las|laz|ply|xyz|e57|geojson|kml|gpx)$/i.test(f.name))
    if (!ok.length) { setNote({ text: tx('Use an IFC model, a point cloud (E57, LAS, LAZ, PLY, XYZ) or a map layer (GeoJSON, KML, GPX).') }); return }
    const state = await readFiles()
    const [next, ids] = addPaths(state, null, ok.map((f) => ({ path: f.name, size: f.size })), ME)
    try {
      await Promise.all(ids.map((id, i) => localCdeStore.putBlob(id, ok[i])))
      const saved = await localCdeStore.save(next, state)
      setCde(saved)
      make(ok[0].name.replace(/\.[^.]+$/, ''), ids, saved)
    } catch { setNote({ text: tx('There is no room left on this device for these files.') }) }
  }

  const current = url.id ? scenes.find((s) => s.id === url.id) : undefined
  // A scene does not go with its project: nobody else of the company has it.
  const onlyHere = useOnlyInThis()
  const project = (s: FileScene) => data.projects.find((p) => p.id === s.projectId)?.name
  return (
    <div onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
      onDrop={(e) => { e.preventDefault(); setOver(false); void take([...e.dataTransfer.files]) }} className="relative">
      <Head title={tx('Scenes')} help="scenes" sub={round ? undefined : tx('Models, scans and data, framed to show something. Open one to look around, or present it as it is.')} action={round && scenes.length === 0 ? undefined : <>
        <Quiet onClick={() => setCreating(true)}><FolderOpen aria-hidden size={15} />{tx('From Files')}</Quiet>
        <Primary onClick={() => file.current?.click()}><Upload aria-hidden size={15} />{tx('Open a model or scan')}</Primary></>} />
      <input ref={file} type="file" multiple hidden accept=".ifc,.las,.laz,.ply,.xyz,.e57,.geojson,.kml,.gpx" onChange={(e) => { void take([...(e.target.files ?? [])]); e.target.value = '' }} />
      {note && <div role="status" className="mb-4 flex items-center gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px]"><span className="flex-1 min-w-0">{note.text}</span>{note.undo && <Quiet onClick={() => { note.undo?.(); setNote(null) }}>{tx('Undo')}</Quiet>}</div>}

      {scenes.length === 0 && round ? (
        <div data-tour="scene-list" className="rounded-[12px] border border-dashed border-[var(--border-control)] px-6 py-10 sm:text-center">
          <span className="block sm:mx-auto mb-5 max-w-[320px]"><FunctionPicture id="scenes" small className="rounded-[8px] border border-[var(--border-subtle)]" /></span>
          <p className="text-[15px] font-semibold">{tx('Drop a model or a scan here')}</p>
          <p className="mt-1.5 text-[15px] text-[var(--text-dim)]">{w('Save the views that matter and show them to your client.')}</p>
          <div className="mt-4 flex flex-wrap sm:justify-center gap-2"><Primary className="!h-[44px] sm:!h-[34px]" onClick={() => file.current?.click()}><Upload aria-hidden size={15} />{tx('Open a model or scan')}</Primary><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setCreating(true)}><FolderOpen aria-hidden size={15} />{tx('From Files')}</Quiet></div>
        </div>
      ) : scenes.length === 0 ? (
        <button type="button" onClick={() => file.current?.click()} data-tour="scene-list" className="w-full rounded-[12px] border border-dashed border-[var(--border-control)] px-6 py-16 text-left sm:text-center hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
          <span className="block text-[15px] font-semibold">{tx('Drop a model or a scan here')}</span>
          <span className="block mt-1.5 mx-auto max-w-[52ch] text-[13px] text-[var(--text-dim)]">{tx('It opens in seconds and stays on this device. Save the views that matter and you have something to present.')}</span>
        </button>
      ) : (
        <ul data-tour="scene-list" data-testid="scene-list" className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {scenes.map((s) => {
            const views = s.views ?? [], about = work.items.filter((i) => isOpen(i) && i.links.some((l) => (l.type === 'scene' && l.id === s.id) || (l.type === 'view' && l.parent === s.id)))
            const review = about.find((i) => i.kind === 'review'), tasks = about.filter((i) => i.kind === 'task').length
            const people = [...new Set(about.flatMap((i) => [...i.assignees, ...i.reviewers.map((r) => r.who)]))]
            const on = sample ? resolveSceneSources(saved, s.overrides ?? []).filter((r) => r.enabled) : []
            return (
              <li key={s.id} className="grid grid-cols-1 sm:grid-cols-[minmax(220px,300px)_minmax(0,1fr)] gap-x-5 gap-y-3 py-5">
                <button type="button" onClick={() => open(s)} aria-label={tx('Open {{name}}', { name: s.name })} className="block rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                  {views.length ? <ViewThumb view={views[0]} className="rounded-[8px] ring-1 ring-[var(--border)]" />
                    : <span className="aspect-[16/10] grid place-items-center rounded-[8px] ring-1 ring-[var(--border)] bg-[var(--surface-2)] px-4 text-center text-[13px] text-[var(--text-dim)]">{tx('No saved views yet')}</span>}
                </button>
                <div className="min-w-0 flex flex-col">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <h2 className="text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]"><button type="button" onClick={() => open(s)} className="text-left hover:underline underline-offset-2">{s.name}</button></h2>
                      <p className="mt-1 text-[13px] text-[var(--text-dim)]">{[project(s), contentText(tx, s, cde), dayText(s.updated ?? s.created), !s.sample && onlyHere].filter(Boolean).join(' · ')}</p>
                      {on.length > 0 && s.overrides && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{tx('Live data')}: {on.map((r) => r.name.split(' — ')[0].split(' (')[0]).join(', ')}</p>}
                    </div>
                    {people.length > 0 && <span className="pt-0.5"><Avatars ids={people} /></span>}
                  </div>
                  {views.length > 1 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto pb-1 -mb-1" role="list" aria-label={tx('Views')}>
                      {views.slice(1, 7).map((v) => (
                        <button key={v.id} role="listitem" type="button" onClick={() => open(s, v.id)} title={v.name} aria-label={v.name} className="shrink-0 w-[96px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ViewThumb view={v} className="rounded-[6px] ring-1 ring-[var(--border)] hover:ring-[var(--text-dim)]" /></button>
                      ))}
                    </div>
                  )}
                  <div className="mt-auto pt-3 flex flex-wrap items-center gap-2">
                    <Quiet onClick={() => open(s)}>{tx('Open')}</Quiet>
                    {views.length > 0 && <Quiet onClick={() => open(s, views[0].id, true)}><Play aria-hidden size={13} />{tx('Present')}</Quiet>}
                    <Pop label={s.name} width={210} button={({ toggle, ref, open: o }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={o} aria-label={tx('Options for {{name}}', { name: s.name })} className="w-[38px] h-[38px] sm:w-[34px] sm:h-[34px] grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><MoreHorizontal aria-hidden size={17} /></button>}>
                      {(done) => <div className="py-1">
                        <MenuItem icon={<Copy size={15} />} onClick={() => { done(); save({ ...s, id: `${s.id}-${Date.now().toString(36)}`, name: tx('{{name}} (copy)', { name: s.name }), sample: undefined, created: new Date().toISOString(), updated: new Date().toISOString() }) }}>{tx('Duplicate')}</MenuItem>
                        <MenuItem icon={<Trash2 size={15} />} danger onClick={() => { done(); const undo = remove(s); setNote({ text: tx('“{{name}}” removed. Its files stay in Files.', { name: s.name }), undo }) }}>{tx('Remove')}</MenuItem>
                      </div>}
                    </Pop>
                    <span className="ml-auto text-[13px] text-[var(--text-dim)]">{[review && reviewText(tx, review), tasks > 0 && tx('{{count}} open tasks', { count: tasks })].filter(Boolean).join(' · ')}</span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {over && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[12px] border-2 border-dashed border-[var(--accent)] bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] text-[15px] font-semibold">{tx('Drop to open as a scene')}</div>}
      {creating && <NewScene cde={cde} onClose={() => setCreating(false)} onCreate={(name, ids, more) => { setCreating(false); if (cde) make(name, ids, cde, more) }} />}
      {current && (cde || !current.fileIds.length) && (
        <Studio key={current.id} scene={current} cde={cde} store={localCdeStore} work={work} owner={data.account.org} initialView={url.view} present={url.present}
          onChange={save} onClose={close} onOpenWork={(n) => { close(); actions.go('work'); history.replaceState(null, '', `${BASE.replace(/scenes$/, 'work')}/${n}`); notifyNav() }} onData={() => { close(); actions.go('data') }} />
      )}
    </div>
  )
}

function NewScene({ cde, onClose, onCreate }: { cde: CdeState | null; onClose: () => void; onCreate: (name: string, ids: string[], more: Partial<FileScene>) => void }) {
  const tx = useTx()
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [map, setMap] = useState(false)
  const [terrain, setTerrain] = useState(false)
  const nameOf = (id: string | undefined) => (id && cde?.nodes[id]?.name.replace(/\.[^.]+$/, '')) || ''
  const hasModel = picked.some((id) => { const n = cde?.nodes[id]; return n?.kind === 'file' && sceneRole(n)?.role === 'model' })
  return (
    <Dialog title={tx('New scene')} size="lg" onClose={onClose} footer={<><Quiet onClick={onClose}>{tx('Cancel')}</Quiet><Primary disabled={!picked.length} onClick={() => onCreate(name.trim() || nameOf(picked[0]), picked, { map: map && hasModel, terrain: terrain && map && hasModel })}>{tx('Create and open')}</Primary></>}>
      <AddFromFiles store={localCdeStore} state={cde} picked={picked} setPicked={setPicked} />
      {picked.length > 0 && <>
        <Field label={tx('Name')} className="mt-4"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={nameOf(picked[0])} /></Field>
        <SceneDefaults map={map} terrain={terrain} setMap={setMap} setTerrain={setTerrain} hasModel={hasModel} />
      </>}
    </Dialog>
  )
}
