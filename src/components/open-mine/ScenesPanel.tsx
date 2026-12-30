// The scenes of the model that is open. One main thing: keep this way of seeing
// it, which asks for nothing but a name.

import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, MoreHorizontal, Pencil, Pin, RefreshCw, Trash2, X } from 'lucide-react'
import { chainName } from '../workspace/sections/projects/chain-name'
import { useJ } from '../workspace/sections/projects/strings'
import { MenuItem } from '../workspace/Pop'
import { modelRegistry } from '../../lib/model-registry'
import { takeScene } from '../../lib/open-mine/capture'
import { mineOf, type Mine } from '../../lib/open-mine/mine'
import { knownAs, openMine } from '../../lib/open-mine/open'
import { keepYes, serversOf } from '../../lib/open-mine/servers'
import { cleanName, copyScene, deleteScene, markAlways, orderScenes, renameScene, saveScene, scenesOf, undoScene, updateScene, type Scene } from '../../lib/open-mine/scenes'
import { handsNow, useMine, type Own } from '../../lib/open-mine/state'
import { loadPerson } from '../../lib/workspace/projects/gate'
import { isOption, officialStreams } from '../../lib/workspace/projects/lines'
import { createProject, type Project } from '../../lib/workspace/projects/model'
import { readFacts } from '../../lib/workspace/round/facts'
import { suggestName } from '../../lib/workspace/round/intake'
import { changeProjects, keepFile, loadProjects, useProjects } from '../../lib/workspace/projects/store'
import { SIMULATED_FEED_URL } from '../../lib/layers/live-feed'
import { useSceneStore } from '../../stores/sceneStore'
import { toast } from '../../stores/toastStore'
import { useTwinDeviceStore } from '../../stores/twinDeviceStore'
import { useVectorLayerStore } from '../../stores/vectorLayerStore'
import ScenePicture, { nameOf } from './ScenePicture'
import SeePanel from './SeePanel'
import { ago, useA } from './strings'
import { useScenes } from './useScenes'
import { field, quiet, ring, strong } from './words'

/** "a, b and c", as each language writes it. */
const and = (parts: string[], lang: string): string => { try { return new (Intl as unknown as { ListFormat: new (l: string, o: object) => { format(x: string[]): string } }).ListFormat(lang, { type: 'conjunction' }).format(parts) } catch { return parts.join(', ') } }

type View = { at: 'list' } | { at: 'name' } | { at: 'where'; name: string } | { at: 'see' } | { at: 'menu' | 'rename' | 'copy'; s: Scene }

export default function ScenesPanel({ hidden, onClose }: { hidden: ReadonlySet<string>; onClose: () => void }) {
  const a = useA(), j = useJ(), projects = useProjects(), mine = useMemo(() => mineOf(projects), [projects]), models = useSceneStore((s) => s.models), active = useSceneStore((s) => s.activeModelId), of = useMine((s) => s.of), now = useMine((s) => s.now), [view, setView] = useState<View>({ at: 'list' }), [busy, setBusy] = useState<number | null>(null)
  // The scenes are of the model that the one that is on is of; if none is, of the active one.
  const main = useMemo(() => {
    const known = models.flatMap((m): Array<{ id: string; own: Own }> => { const own = of[m.id] ?? knownAs(m.id, projects); return own ? [{ id: m.id, own }] : [] })
    return known.find((k) => now && k.own.projectId === now.projectId && k.own.stream === now.stream) ?? known.find((k) => k.id === active) ?? known.find((k) => models.find((m) => m.id === k.id)?.visible) ?? { id: active ?? models[0]?.id, own: null }
  }, [models, of, now, active, projects])
  const project = main.own ? projects.find((p) => p.id === main.own!.projectId) ?? null : null, all = useScenes(project ? [project.id] : []), list = project && main.own ? scenesOf(all ?? [], main.own.stream) : [], by = loadPerson()
  const back = (): void => setView({ at: 'list' }), nameOfMine = (m: Mine): string => { const t = chainName(j, m.project, m.stream); return isOption(m.stream) || officialStreams(m.project).length > 1 ? `${m.project.name} · ${t}` : m.project.name }
  const noRoom = (): void => { toast(a('There is no room to save it in this browser.'), 'error') }
  /** With the way back in the same line. */
  const done = (undo: string | null, projectId: string, said: string): boolean => { if (undo === null) { noRoom(); return false } if (undo) toast(said, 'info', { duration: 8000, action: { label: a('Undo'), run: () => void undoScene(projectId, undo) } }); return true }

  const take = async (own: Own | null, home: Project, title: string) => {
    const h = handsNow(), t = h && main.id ? await takeScene(h, main.id, own, title) : null
    if (!t) return null
    // A model beside it that is in no project stays in Files, and the scene knows where.
    for (const l of t.loose) { const b = modelRegistry.getBuffer(l.modelId), id = b ? await keepFile(home, new File([b as BlobPart], l.name), 'me') : undefined, m = t.doc.show.models.find((x) => x.m === l.m); if (id && m) m.file = id }
    return t
  }
  const after = (t: { doc: Scene['doc']; loose: Array<{ name: string }> }): void => {
    const word: Record<string, string> = { isolated: a('the isolated selection'), scans: a('point clouds'), meshes: a('imported 3D models'), videos: a('videos') }, left = t.doc.show.left?.map((x) => word[x] ?? x) ?? []
    const more = [...(left.length ? [a('The scene does not keep: {{list}}.', { list: and(left, a.lang) })] : []), ...t.loose.map((l) => a('{{name}} stays in your Files. On another computer you will have to add it.', { name: l.name })), ...(t.doc.show.keys?.length ? [a('The keys are not saved with the scene.')] : [])]
    toast([a('Saved'), ...more].join('. ').replace('..', '.'), more.length ? 'info' : 'success', { duration: more.length ? 9000 : 2500 })
  }
  const save = async (raw: string, own = main.own, home = project): Promise<void> => {
    const name = cleanName(raw); if (!name) return
    if (!own || !home) { setView({ at: 'where', name }); return }
    setBusy(-1)
    try {
      const t = await take(own, home, name), id = t && await saveScene(home.id, by, { name, stream: own.stream, order: Math.max(0, ...list.map((s) => s.order)) + 1, doc: t.doc, picture: t.picture }); if (t && id) void serversOf(t.doc).then((h) => keepYes(id, h))
      if (!t || !id) { noRoom(); return }
      useMine.getState().set({ now: { key: id, id, projectId: home.id, stream: own.stream, name, doc: t.doc, picture: t.picture, view: '', by, at: new Date().toISOString(), order: 0, always: '', twin: false } })
      after(t); back()
    } finally { setBusy(null) }
  }
  const update = async (s: Scene): Promise<void> => {
    if (!project) return
    setBusy(-1)
    try { const t = await take(main.own, project, s.name); if (!t) return; void serversOf(t.doc).then((h) => keepYes(s.id, h)); if (done(await updateScene(s, by, t), s.projectId, a('“{{name}}” updated', { name: s.name }))) back() } finally { setBusy(null) }
  }
  /** Its file goes into a project first: a scene is always of a model of one. */
  const settle = async (to: Mine | null, name: string): Promise<void> => {
    const e = main.id ? modelRegistry.get(main.id) : null; if (!e?.ifcBuffer.byteLength) return
    setBusy(0)
    try {
      let id = to?.project.id
      if (!id) { let made: Project | null = null; const name = suggestName(readFacts({ name: e.fileName, bytes: new Uint8Array(e.ifcBuffer), sha256: '' })), ok = changeProjects((l) => { const [next, p] = createProject(l, { name, check: { kind: 'profile', id: 'quality' } }); made = p; return next }); id = ok ? (made as Project | null)?.id : undefined }
      if (!id) { noRoom(); return }
      const { deliver } = await import('../../lib/workspace/projects/deliver'), r = await deliver(id, new File([e.ifcBuffer], e.fileName), 'me', { onPhase: (_p, pct) => setBusy(Math.round(pct)) }), home = loadProjects().find((p) => p.id === id)
      if (!r.ok || !home) { noRoom(); return }
      const own: Own = { projectId: id, stream: r.delivery.stream ?? '', deliveryId: r.delivery.id }
      useMine.getState().set({ of: { ...useMine.getState().of, [main.id!]: own } })
      await save(name, own, home)
    } catch { toast(a('{{name}} could not be opened.', { name: e.fileName }), 'error') } finally { setBusy(null) }
  }
  const put = (s: Scene): void => {
    const d = project?.deliveries.find((x) => x.id === main.own?.deliveryId); if (!project || !d) return
    void openMine({ project, delivery: d, scene: s }).then((why) => { if (why && why !== 'stopped') toast(a('{{name}} could not be opened.', { name: s.name }), 'error') })
  }
  const move = (s: Scene, by1: -1 | 1): void => { const l = [...list], i = l.findIndex((x) => x.key === s.key), k = i + by1; if (i < 0 || k < 0 || k >= l.length) return; [l[i], l[k]] = [l[k], l[i]]; void orderScenes(l, by).then((r) => { if (r === null) noRoom() }) }
  const title = view.at === 'see' ? a('What is seen') : view.at === 'copy' ? a('Copy to another project') : view.at === 'rename' ? a('Rename') : view.at === 'menu' ? nameOf(view.s) : view.at === 'where' || view.at === 'name' ? a('Save this way of seeing it') : a('Scenes')
  const always = list.filter((s) => s.always).sort((x, y) => y.always.localeCompare(x.always))[0]

  return (
    <div className="flex flex-col min-h-0 text-[var(--text)]" onKeyDown={(e) => { if (e.key === 'Escape' && view.at !== 'list') { e.preventDefault(); back() } }}>
      <header className="flex items-center gap-1 pl-3 pr-2 py-2 border-b border-[var(--border)]">
        {view.at !== 'list' && <Round label={a('Back')} onClick={back}><ArrowLeft size={16} aria-hidden /></Round>}
        <h2 className="flex-1 min-w-0 truncate text-[14px] font-semibold pl-1">{title}</h2>
        <Round label={a('Close')} onClick={onClose}><X size={16} aria-hidden /></Round>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3">
        {view.at === 'list' && (
          <>
            <button type="button" data-testid="scene-save" disabled={busy !== null || !main.id} onClick={() => setView({ at: 'name' })} className={`${strong} w-full`}>{a('Save this way of seeing it')}</button>
            {list.length > 0 && (
              <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2.5">
                {list.map((s) => {
                  const on = now?.id === s.id
                  return (
                    <li key={s.key} data-testid="scene-tile" className="relative min-w-0">
                      <button type="button" onClick={() => put(s)} aria-current={on || undefined} aria-label={a('Open {{name}}', { name: nameOf(s) })} className={`block w-full text-left rounded-[9px] ${ring}`}>
                        <span className={`relative block rounded-[9px] ${on ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]' : ''}`}><ScenePicture s={s} className="w-full aspect-[16/10]" />{s.key === always?.key && <span className="absolute top-1 left-1 w-5 h-5 grid place-items-center rounded-full bg-[var(--surface)] text-[var(--accent)]"><Pin size={11} aria-hidden /></span>}</span>
                        <span className="block mt-1.5 pr-8 text-[12.5px] truncate" title={nameOf(s)}>{nameOf(s)}</span>
                      </button>
                      <button type="button" data-testid="scene-more" onClick={() => setView({ at: 'menu', s })} aria-label={a('More about {{name}}', { name: nameOf(s) })} className={`absolute -bottom-1 right-0 w-8 h-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 [@media(pointer:coarse)]:-bottom-3 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><MoreHorizontal size={15} aria-hidden /></button>
                    </li>
                  )
                })}
              </ul>
            )}
            <Live />
            <button type="button" data-testid="scene-see" onClick={() => setView({ at: 'see' })} className={`${quiet} w-full mt-3`}>{a('What is seen')}</button>
          </>
        )}
        {view.at === 'name' && <NameForm first="" busy={busy !== null} onSave={(n) => void save(n)} />}
        {view.at === 'rename' && <NameForm first={view.s.name} busy={false} onSave={(n) => void renameScene(view.s, by, n).then((r) => { if (r === null) noRoom(); else back() })} />}
        {view.at === 'see' && <SeePanel hidden={hidden} mainId={main.id} />}
        {view.at === 'where' && (busy !== null
          ? <p role="status" className="text-[13px]">{a('Reading the file…')}{busy > 0 ? ` ${busy} %` : ''}</p>
          : <><p className="text-[13px] mb-2">{a('This model is in no project yet. Where does it go?')}</p>
            <div className="-mx-1">
              <MenuItem onClick={() => void settle(null, view.name)}><b className="font-medium">{a('New project')}</b></MenuItem>
              {mine.filter((m) => m.stream === '' && !m.project.example).map((m) => <MenuItem key={m.key} onClick={() => void settle(m, view.name)}>{a('The next version of {{name}}', { name: nameOfMine(m) })}</MenuItem>)}
            </div></>)}
        {view.at === 'menu' && (
          <div className="-mx-1">
            <MenuItem icon={<RefreshCw size={14} />} disabled={busy !== null} onClick={() => void update(view.s)}>{a('Update with what is seen now')}</MenuItem>
            <MenuItem icon={<Pin size={14} />} checked={always?.key === view.s.key} disabled={view.s.twin} onClick={() => void markAlways(view.s, by, always?.key !== view.s.key).then((r) => { if (r === null) noRoom(); else back() })}>{a('Always open like this')}{always?.key === view.s.key ? ' ✓' : ''}</MenuItem>
            <MenuItem icon={<Pencil size={14} />} onClick={() => setView({ at: 'rename', s: view.s })}>{a('Rename')}</MenuItem>
            {mine.length > 1 && <MenuItem icon={<Copy size={14} />} onClick={() => setView({ at: 'copy', s: view.s })}>{a('Copy to another project')}</MenuItem>}
            {list[0]?.key !== view.s.key && <MenuItem icon={<ArrowUp size={14} />} onClick={() => move(view.s, -1)}>{a('Move earlier')}</MenuItem>}
            {list[list.length - 1]?.key !== view.s.key && <MenuItem icon={<ArrowDown size={14} />} onClick={() => move(view.s, 1)}>{a('Move later')}</MenuItem>}
            <MenuItem icon={<Trash2 size={14} />} danger onClick={() => { const s = view.s; void deleteScene(s, by).then((r) => { if (done(r, s.projectId, a('“{{name}}” deleted', { name: s.name }))) { if (now?.id === s.id) useMine.getState().set({ now: null }); back() } }) }}>{a('Delete')}</MenuItem>
          </div>
        )}
        {view.at === 'copy' && <div className="-mx-1">{mine.filter((m) => m.project.id !== view.s.projectId || m.stream !== view.s.stream).map((m) => <MenuItem key={m.key} onClick={() => void copyScene(view.s, by, { projectId: m.project.id, stream: m.stream, order: 1e6 }).then((r) => { if (!r) { noRoom(); return } toast(a('Copied to {{name}}', { name: nameOfMine(m) }), 'success'); back() })}>{nameOfMine(m)}</MenuItem>)}</div>}
      </div>
    </div>
  )
}
function Round({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-label={label} className={`shrink-0 w-8 h-8 [@media(pointer:coarse)]:w-11 [@media(pointer:coarse)]:h-11 grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}>{children}</button>
}
function NameForm({ first, busy, onSave }: { first: string; busy: boolean; onSave: (name: string) => void }) {
  const a = useA(), [v, set] = useState(first)
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (cleanName(v)) onSave(v) }} className="grid gap-2.5">
      <label className="grid gap-1.5 text-[13px]">{a('Name')}<input autoFocus data-testid="scene-name" value={v} maxLength={80} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation() }} className={field} /></label>
      <button type="submit" data-testid="scene-ok" disabled={busy || !cleanName(v)} className={strong}>{a('Save')}</button>
    </form>
  )
}
/** What moves in the scene, with the time of its last data. Made up is said to be. */
function Live() {
  const a = useA(), layers = useVectorLayerStore((s) => s.layers), status = useVectorLayerStore((s) => s.liveStatus), sources = useTwinDeviceStore((s) => s.sources), twin = useTwinDeviceStore((s) => s.status), [, tick] = useState(0)
  // What the scene has and could not be loaded: it stays in the list, so nobody takes it for seen.
  const doc = useMine((s) => s.now?.doc), step = useMine((s) => s.step), away = step ? [] : ((doc?.layers ?? []) as Array<{ name?: string; visible?: boolean; live?: { enabled?: boolean } }>).filter((w) => w.live?.enabled && w.visible !== false && w.name && !layers.some((l) => l.name === w.name))
  const rows = [
    ...layers.filter((l) => l.live?.enabled && l.visible).map((l) => { const s = status[l.id]; return { id: l.id, name: l.name, sample: l.source.type === 'url' && l.source.url === SIMULATED_FEED_URL, at: s?.dataAt ?? s?.lastAt ?? null, bad: !!s?.error } }),
    ...away.map((w, i) => ({ id: `away${i}`, name: w.name!, sample: false, at: null, bad: true })),
    ...sources.map((s) => ({ id: s.id, name: s.name, sample: s.url.startsWith('sim:'), at: twin[s.id]?.lastAt ?? null, bad: twin[s.id]?.state === 'error' })),
  ]
  useEffect(() => { if (!rows.length) return; const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t) }, [rows.length])
  if (!rows.length) return null
  return (
    <ul data-testid="scene-live" className="mt-3 grid gap-1">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-2 text-[12.5px] min-w-0">
          <span aria-hidden className={`shrink-0 w-2 h-2 rounded-full ${r.bad || r.at === null ? 'bg-[var(--warning)]' : r.sample ? 'bg-[var(--text-faint)]' : 'bg-[var(--success)]'}`} />
          <span className="flex-1 min-w-0 truncate" title={r.name}>{r.name}</span>
          <span className="shrink-0 max-w-[60%] text-right text-[var(--text-dim)]">{r.sample ? a('sample data') : r.at === null ? r.bad ? a('Not loaded') : a('No answer yet') : r.bad ? a('No answer. Last data {{when}}', { when: ago(r.at, a.lang) }) : `${a('Live')} · ${ago(r.at, a.lang)}`}</span>
        </li>
      ))}
    </ul>
  )
}
