// The right side of the studio: what is in the scene, what is being asked about
// it, and the live data it reads.

import { useState } from 'react'
import { AlertTriangle, Box, Eye, EyeOff, FilePlus2, Layers, Loader2, Map as MapIcon, ScanLine, X } from 'lucide-react'
import { useTx, wsLocale } from '../i18n'
import { Dialog, inputClass, Primary, Quiet, Toggle } from '../ui'
import { AddFromFiles, referenceText, SceneDefaults } from '../sections/FileScenes'
import { HEALTH } from '../sections/DataSources'
import { SAMPLE_CONNECTIONS } from '../connections-sample'
import { ownPeople } from '../work/roster'
import { resolveSceneSources, setOverride, type SceneOverride } from '../../../lib/connections/scenes'
import { describeSchedule, INTERVAL_PRESETS } from '../../../lib/connections/schedule'
import { isOpen, setState, type WorkItem } from '../../../lib/workspace/work/model'
import type { CdeState } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import type { FileScene, ScenePlan } from '../../../lib/workspace/cde/file-scenes'
import type { SceneView } from '../../../lib/workspace/scenes/views'
import { Avatars } from '../work/People'
import { Due, QuickAdd, ReviewBox, StateIcon } from '../work/parts'
import type { Work } from '../work/useWork'
import type { Content } from './useSceneLoad'

export type SideTab = 'content' | 'tasks' | 'data'

export function SidePanel({ tab, setTab, onClose, scene, cde, store, contents, plan, hidden, onHidden, onScene, work, related, aboutView, onAboutView, onOpenView, onOpenWork, onData }: {
  tab: SideTab; setTab: (t: SideTab) => void; onClose: () => void
  scene: FileScene; cde: CdeState | null; store: CdeStore; contents: Content[]; plan: ScenePlan
  hidden: string[]; onHidden: (id: string) => void; onScene: (p: Partial<FileScene>) => void
  work: Work; related: WorkItem[]; aboutView: SceneView | null; onAboutView: (v: SceneView | null) => void
  onOpenView: (id: string) => void; onOpenWork: (n: number) => void; onData: () => void
}) {
  const tx = useTx()
  const tabs: Array<{ id: SideTab; label: string; n?: number }> = [
    { id: 'content', label: tx('Contents') }, { id: 'tasks', label: tx('Tasks'), n: related.filter(isOpen).length },
    // The sample's sensors; a real scene has none of its own yet.
    ...(ownPeople() ? [] : [{ id: 'data' as const, label: tx('Data') }]),
  ]
  return (
    <aside className="flex flex-col border-[var(--border)] bg-[var(--bg)] max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-[55] max-sm:h-[72dvh] max-sm:rounded-t-[16px] max-sm:border-t max-sm:shadow-2xl sm:w-[320px] sm:shrink-0 sm:border-l" data-testid="studio-side">
      <div className="flex items-center gap-1 px-2 h-[48px] sm:h-[44px] border-b border-[var(--border)]">
        <div role="tablist" className="flex-1 min-w-0 flex gap-1">
          {tabs.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`min-w-0 truncate h-[36px] sm:h-[30px] px-2.5 rounded-[7px] text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${tab === t.id ? 'bg-[var(--chosen,var(--surface-2))] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}>
              {t.label}{!!t.n && <span className="ml-1.5 tabular-nums text-[var(--text-dim)]">{t.n}</span>}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} aria-label={tx('Close')} className="w-10 h-10 sm:w-8 sm:h-8 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X aria-hidden size={16} /></button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3">
        {tab === 'content' && <Contents {...{ scene, cde, store, contents, plan, hidden, onHidden, onScene }} />}
        {tab === 'tasks' && <Tasks {...{ scene, work, related, aboutView, onAboutView, onOpenView, onOpenWork }} />}
        {tab === 'data' && <Data scene={scene} onScene={onScene} onData={onData} />}
      </div>
    </aside>
  )
}

const ICON = { model: Box, cloud: ScanLine, site: MapIcon, vector: Layers, wfs: Layers, 'geojson-url': Layers } as const

function Contents({ scene, cde, store, contents, plan, hidden, onHidden, onScene }: { scene: FileScene; cde: CdeState | null; store: CdeStore; contents: Content[]; plan: ScenePlan; hidden: string[]; onHidden: (id: string) => void; onScene: (p: Partial<FileScene>) => void }) {
  const tx = useTx()
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const hasModel = contents.some((c) => c.step.op === 'model')
  return (
    <div>
      <ul className="space-y-0.5">
        {contents.map((c) => {
          const I = ICON[c.step.op], off = hidden.includes(c.id), can = c.state === 'ok' && (c.step.op === 'model' || c.step.op === 'cloud')
          const name = c.step.op === 'site' ? (c.step.terrain ? tx('Map and relief') : tx('Map')) : c.step.name
          return (
            <li key={c.id} className="flex items-start gap-2 rounded-[8px] px-1.5 py-1 hover:bg-[var(--surface-2)]">
              <span className="mt-1.5 shrink-0 text-[var(--text-dim)]">{c.state === 'run' || c.state === 'wait' ? <Loader2 aria-label={tx('Loading')} size={16} className={c.state === 'run' ? 'animate-spin motion-reduce:animate-none' : 'opacity-40'} /> : c.state === 'fail' ? <AlertTriangle aria-label={tx('Not loaded')} size={16} className="text-[var(--warn)]" /> : <I aria-hidden size={16} />}</span>
              <span className={`flex-1 min-w-0 py-1 text-[13px] ${off ? 'text-[var(--text-faint)]' : ''}`}>
                <span className="block [overflow-wrap:anywhere]">{name}</span>
                {c.error && <span className="block text-[12px] text-[var(--text-dim)]">{c.error}</span>}
              </span>
              {can && (
                <button type="button" onClick={() => onHidden(c.id)} aria-pressed={!off} aria-label={off ? tx('Show {{name}}', { name }) : tx('Hide {{name}}', { name })} className="shrink-0 w-[36px] h-[36px] sm:w-[28px] sm:h-[28px] grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                  {off ? <EyeOff aria-hidden size={16} /> : <Eye aria-hidden size={16} />}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {plan.reference.length > 0 && (
        <div className="mt-3 px-1.5 text-[12px] text-[var(--text-dim)] space-y-1">
          <p className="font-medium text-[var(--text)]">{tx('Kept with the scene, not drawn')}</p>
          {plan.reference.map(({ file, reason }) => <p key={file.id} className="[overflow-wrap:anywhere]">{file.name}: {referenceText(tx, reason)}</p>)}
        </div>
      )}
      {plan.missing.length > 0 && <p className="mt-3 px-1.5 text-[12px] text-[var(--warn)]">{tx('{{count}} files of this scene are no longer in Files.', { count: plan.missing.length })}</p>}
      <button type="button" onClick={() => { setPicked(scene.fileIds); setAdding(true) }} className="mt-3 w-full min-h-[40px] sm:min-h-[34px] inline-flex items-center justify-center gap-2 rounded-[8px] border border-[var(--border-control)] text-[13px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><FilePlus2 aria-hidden size={16} />{tx('Add from Files')}</button>
      <div className="mt-2 pt-1"><SceneDefaults map={scene.map} terrain={scene.terrain} setMap={(map) => onScene({ map })} setTerrain={(terrain) => onScene({ terrain })} hasModel={hasModel} /></div>
      {adding && (
        <Dialog title={tx('What is in this scene')} size="lg" onClose={() => setAdding(false)} footer={<><Quiet onClick={() => setAdding(false)}>{tx('Cancel')}</Quiet><Primary onClick={() => { onScene({ fileIds: picked }); setAdding(false) }}>{tx('Save')}</Primary></>}>
          <AddFromFiles store={store} state={cde} picked={picked} setPicked={setPicked} />
        </Dialog>
      )}
    </div>
  )
}

function Tasks({ scene, work, related, aboutView, onAboutView, onOpenView, onOpenWork }: { scene: FileScene; work: Work; related: WorkItem[]; aboutView: SceneView | null; onAboutView: (v: SceneView | null) => void; onOpenView: (id: string) => void; onOpenWork: (n: number) => void }) {
  const tx = useTx()
  const links = aboutView ? [{ type: 'view' as const, id: aboutView.id, label: aboutView.name, parent: scene.id }] : [{ type: 'scene' as const, id: scene.id, label: scene.name }]
  const reviews = related.filter((i) => i.kind === 'review' && isOpen(i)), tasks = related.filter((i) => i.kind === 'task' || !isOpen(i))
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 flex items-center gap-2 text-[12px] text-[var(--text-dim)]"><span className="min-w-0 truncate">{aboutView ? tx('About the view “{{name}}”', { name: aboutView.name }) : tx('About this scene')}</span>
          {aboutView && <button type="button" onClick={() => onAboutView(null)} className="shrink-0 underline underline-offset-2 hover:text-[var(--text)]">{tx('About the whole scene')}</button>}</p>
        <QuickAdd key={aboutView?.id ?? 'scene'} work={work} links={links} projectId={scene.projectId} />
      </div>
      {reviews.map((r) => <div key={r.n}><p className="mb-1.5 text-[13px] font-medium [overflow-wrap:anywhere]">{r.title}</p>{r.body && <p className="mb-2 text-[12.5px] text-[var(--text-dim)]">{r.body}</p>}<ReviewBox item={r} work={work} /></div>)}
      <ul className="divide-y divide-[var(--border)]">
        {tasks.map((t) => {
          const v = t.links.find((l) => l.type === 'view')
          return (
            <li key={t.n} className="py-2 flex items-start gap-2">
              <button type="button" onClick={() => work.commit((x) => setState(x, t.n, isOpen(t) ? 'done' : 'open', work.me))} aria-label={isOpen(t) ? tx('Mark as done') : tx('Open again')} className="shrink-0 w-[32px] h-[32px] sm:w-[24px] sm:h-[24px] grid place-items-center rounded-[6px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><StateIcon item={t} /></button>
              <span className="flex-1 min-w-0">
                <button type="button" onClick={() => (v ? onOpenView(v.id) : onOpenWork(t.n))} className={`block text-left text-[13px] hover:underline [overflow-wrap:anywhere] ${isOpen(t) ? '' : 'line-through text-[var(--text-dim)]'}`}>{t.title}</button>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-[var(--text-dim)]"><button type="button" onClick={() => onOpenWork(t.n)} className="tabular-nums hover:underline">#{t.n}</button><Due item={t} today={work.today} />{v && <span className="min-w-0 truncate">{v.label}</span>}</span>
              </span>
              <Avatars ids={t.assignees} size={22} max={2} />
            </li>
          )
        })}
        {!related.length && <li className="py-3 text-[12.5px] text-[var(--text-dim)]">{tx('Nothing pending here. A task you add keeps the view you are looking at.')}</li>}
      </ul>
    </div>
  )
}

const saved = SAMPLE_CONNECTIONS.map((c) => ({ id: c.id, name: c.name, defaultInNewScenes: c.defaultInNewScenes, schedule: c.schedule }))

function Data({ scene, onScene, onData }: { scene: FileScene; onScene: (p: Partial<FileScene>) => void; onData: () => void }) {
  const tx = useTx()
  const overrides = scene.overrides ?? []
  const rows = resolveSceneSources(saved, overrides)
  const own = (id: string) => overrides.find((o) => o.connectionId === id)
  const update = (next: SceneOverride) => onScene({ overrides: setOverride(overrides, next, saved.find((s) => s.id === next.connectionId)!) })
  return (
    <div data-tour="scene-sources">
      <p className="mb-2 text-[12.5px] text-[var(--text-dim)]">{tx('What you change here changes only this scene.')}</p>
      <ul className="divide-y divide-[var(--border)]">
        {rows.map((r) => {
          const c = SAMPLE_CONNECTIONS.find((x) => x.id === r.connectionId)!
          const live = !r.schedule || ['stream', 'push'].includes(c.mode), bad = c.health === 'failing' || c.health === 'warning'
          return (
            <li key={r.connectionId} className="py-3">
              <div className="flex items-start gap-3">
                <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium [overflow-wrap:anywhere]">{r.name}</span><span className="block text-[12px]" style={{ color: bad ? HEALTH[c.health][1] : 'var(--text-dim)' }}>{HEALTH[c.health][0]}</span></span>
                <Toggle label={tx('{{name}} in this scene', { name: r.name })} checked={r.enabled} onChange={(v) => update({ ...own(r.connectionId), connectionId: r.connectionId, enabled: v })} />
              </div>
              {r.enabled && (
                <div className="mt-2 grid grid-cols-2 gap-2 text-[12px] text-[var(--text-dim)]">
                  <label className="min-w-0">{tx('Refresh')}
                    {live ? <span className="block mt-1 h-[34px] leading-[34px] text-[13px] text-[var(--text)]">{tx('Live')}</span> : (
                      <select className={`${inputClass} mt-1`} value={r.schedule!.kind === 'interval' ? r.schedule!.seconds : ''} onChange={(e) => update({ ...own(r.connectionId), connectionId: r.connectionId, schedule: { kind: 'interval', seconds: Number(e.target.value) } })}>
                        {r.schedule!.kind !== 'interval' && <option value="">{describeSchedule(r.schedule!, tx, wsLocale())}</option>}
                        {INTERVAL_PRESETS.map((p) => <option key={p.seconds} value={p.seconds}>{tx(p.label)}</option>)}
                      </select>)}
                  </label>
                  <label className="min-w-0">{tx('Only records where')}<input className={`${inputClass} mt-1 font-mono !text-[12px]`} placeholder={tx('floor = 3')} defaultValue={r.filter} onBlur={(e) => { if (e.target.value !== (r.filter ?? '')) update({ ...own(r.connectionId), connectionId: r.connectionId, filter: e.target.value }) }} /></label>
                </div>
              )}
              {r.origin === 'scene' && <button type="button" onClick={() => onScene({ overrides: overrides.filter((o) => o.connectionId !== r.connectionId) })} className="mt-2 text-[12px] text-[var(--text-dim)] underline underline-offset-2 hover:text-[var(--text)]">{tx('Back to the saved setting')}</button>}
            </li>
          )
        })}
      </ul>
      <Quiet onClick={onData} className="mt-2 w-full">{tx('Manage connections')}</Quiet>
    </div>
  )
}
