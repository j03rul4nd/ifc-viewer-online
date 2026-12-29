// ─── Studio ───────────────────────────────────────────────────────────────────
// One place to look at a model or a scan, frame what matters and show it. It
// opens a saved scene or a single file from Files, with the same tools, and the
// model keeps the whole screen: views on the left, tools under it, and what the
// scene holds or is being asked about it on the right when wanted.

import { openWorkspace } from '../sections/MyChecklist'
import { singleKeys } from '../../../lib/workspace/single-keys'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, GitPullRequestArrow, PanelRight, Globe, Play } from 'lucide-react'
import { useTx, wsLocale } from '../i18n'
import { Primary, Quiet } from '../ui'
import { Pop } from '../Pop'
import { page } from '../page'
import { useRoundOn } from '../sections/round/on'
import type { CdeFile, CdeState } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import { sceneRole, type FileScene } from '../../../lib/workspace/cde/file-scenes'
import { backgroundSpec, distinctLevels, MAX_VIEWS, newViewId, planCut, viewThumbKey, type CloudLook, type CutAxis, type Level, type SceneCut, type SceneView, type V3 } from '../../../lib/workspace/scenes/views'
import { isOpen } from '../../../lib/workspace/work/model'
import { AskReview, reviewText } from '../work/parts'
import type { Work } from '../work/useWork'
import { coverFromOpen } from '../../../lib/covers/opened'
import { useViewer, viewerSrc, shrink } from './useViewer'
import { useSceneLoad } from './useSceneLoad'
import { THUMB_EVENT } from './ViewThumb'
import { Views } from './Views'
import { Dock, type Side } from './Dock'
import { Presenter } from './Presenter'
import { OldFiles } from '../together/Newer'
import CopyLink from '../links/CopyLink'
import { SidePanel, type SideTab } from './SidePanel'

const CompareSceneButton = page(() => import('../sections/round/ask/CompareWith').then((m) => ({ default: m.CompareSceneButton })), true)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const xyz = (v: V3) => ({ x: v[0], y: v[1], z: v[2] })
const arr = (v: { x: number; y: number; z: number }): V3 => [v.x, v.y, v.z].map((n) => Math.round(n * 1000) / 1000) as V3
const LOOK: CloudLook = { colour: 'rgb', size: 2 }

export interface StudioProps {
  scene: FileScene
  cde: CdeState | null
  store: CdeStore
  work: Work
  /** Company name for the title block. */
  owner?: string
  onChange: (s: FileScene) => void
  onClose: () => void
  onOpenWork: (n: number) => void
  onData: () => void
  /** Another file, opened here instead of this one: only of a file, and not of a saved scene. */
  onFile?: (id: string) => void
  /** A file opened from Files: not a scene until something worth keeping is saved. */
  draft?: boolean
  /** View to open on, and whether to start presenting. */
  initialView?: string
  present?: boolean
}

export default function Studio({ scene, cde, store, work, owner, onChange, onClose, onOpenWork, onData, onFile, draft = false, initialView, present = false }: StudioProps) {
  const tx = useTx(), round = useRoundOn()
  const { frame, ready, send } = useViewer()
  const views = useMemo(() => scene.views ?? [], [scene.views])
  const [active, setActive] = useState<string | null>(null)
  const [presenting, setPresenting] = useState(present && views.length > 0)
  const [side, setSide] = useState<SideTab | null>(null)
  const [aboutView, setAboutView] = useState<SceneView | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ text: string; run: () => void } | null>(null)
  const [cut, setCutState] = useState<SceneCut | null>(null)
  const [range, setRange] = useState<{ min: number; max: number } | null>(null)
  const [levels, setLevels] = useState<Level[]>([])
  const [hidden, setHidden] = useState<string[]>([])
  const [look, setLook] = useState<CloudLook>(LOOK)
  // White points vanish on paper, so a scan opens on the dark background.
  const base = scene.links?.some((l) => l.kind === 'cloud') || scene.fileIds.some((id) => { const n = cde?.nodes[id]; return n?.kind === 'file' && sceneRole(n)?.role === 'cloud' }) ? 'studio' : 'paper'
  const [background, setBg] = useState(base)
  const [measuring, setMeasuring] = useState(false)
  const [walking, setWalking] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef(scene)
  latest.current = scene
  const change = useCallback((p: Partial<FileScene>) => { const next = { ...latest.current, ...p, updated: new Date().toISOString() }; latest.current = next; onChange(next) }, [onChange])

  // ── The viewer follows this state ──────────────────────────────────────────
  const cutId = useRef<string | null>(null)
  const cutAxis = useRef<CutAxis | null>(null)
  const cutBusy = useRef<Promise<void>>(Promise.resolve())
  const wanted = useRef<SceneCut | null>(null)
  const applyCut = useCallback((c: SceneCut | null) => {
    wanted.current = c
    setCutState(c)
    cutBusy.current = cutBusy.current.then(async () => {
      if (wanted.current !== c) return // a later position is already waiting
      if (!c) { if (cutId.current) await send('remove-section'); cutId.current = null; cutAxis.current = null; return }
      if (cutId.current && cutAxis.current === c.axis) { await send('update-section', { id: cutId.current, offset: c.offset, flipped: baseFlip.current !== !!c.flipped }); return }
      if (cutId.current) await send('remove-section')
      const r = await send('add-section', { axis: c.axis, offset: c.offset })
      const d = r.data as { id: string; planes: Array<{ id: string; flipped: boolean; range: { min: number; max: number } }> } | undefined
      const plane = d?.planes.find((p) => p.id === d.id)
      if (!plane) { cutId.current = null; setCutState(null); return }
      cutId.current = plane.id; cutAxis.current = c.axis; baseFlip.current = plane.flipped; setRange(plane.range)
      if (c.flipped) await send('update-section', { id: plane.id, flipped: !plane.flipped })
    })
    return cutBusy.current
  }, [send])
  const baseFlip = useRef(false)

  const startCut = useCallback(async (axis: CutAxis) => {
    if (axis === 'z' && levels.length > 1) { await applyCut({ axis, offset: planCut(levels, 0) }); return }
    // Without a storey to go by, start in the middle: ask for the range first.
    if (cutId.current) { await send('remove-section'); cutId.current = null }
    const r = await send('add-section', { axis })
    const d = r.data as { id: string; planes: Array<{ id: string; offset: number; flipped: boolean; range: { min: number; max: number } }> } | undefined
    const plane = d?.planes.find((p) => p.id === d.id)
    if (!plane) return
    cutId.current = plane.id; cutAxis.current = axis; baseFlip.current = plane.flipped
    setRange(plane.range)
    await applyCut({ axis, offset: Math.round(((plane.range.min + plane.range.max) / 2) * 100) / 100 })
  }, [applyCut, levels, send])

  const applyHidden = (ids: string[]) => {
    for (const c of contents) {
      const vid = viewerId(c.id)
      if (!vid || (c.step.op !== 'model' && c.step.op !== 'cloud')) continue
      const was = hiddenRef.current.includes(c.id), now = ids.includes(c.id)
      if (was === now) continue
      if (c.step.op === 'model') void send('model-visible', { modelId: vid, visible: !now })
      else void send('pointcloud-visible', { cloudId: vid, visible: !now })
    }
    hiddenRef.current = ids
    setHidden(ids)
  }
  const hiddenRef = useRef<string[]>([])
  const applyLook = (c: CloudLook) => { setLook(c); void send('pointcloud-display', { display: { colorMode: c.colour, pointSize: c.size } }) }
  const applyBg = (b: string) => { setBg(b); void send('set-background', { background: backgroundSpec(b) }) }
  const stopTools = () => {
    // What was measured stays: each one has its own × and its bin.
    if (measuring) { void send('set-measure-tool', { tool: 'none' }); setMeasuring(false) }
    if (walking) { void send('set-walk', { enabled: false }); setWalking(false) }
  }

  const goTo = async (v: SceneView, animate = true) => {
    setActive(v.id)
    stopTools()
    applyHidden(v.hidden ?? [])
    if (v.cloud && (v.cloud.colour !== look.colour || v.cloud.size !== look.size)) applyLook(v.cloud)
    if ((v.background ?? base) !== background) applyBg(v.background ?? base)
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    void send('look-at', { position: xyz(v.camera.position), target: xyz(v.camera.target), animate: animate && !still })
    await applyCut(v.cut ?? null)
  }
  const goRef = useRef(goTo)
  goRef.current = goTo

  const { contents, plan, viewerId } = useSceneLoad({
    scene, cde, store, ready, send, tx,
    onFirst: () => { void send('set-background', { background: backgroundSpec(background) }); void send('view', { preset: 'iso', scope: 'all', fill: 0.8 }) },
    onDone: () => { void (async () => {
      const s = await send('get-sections')
      setLevels(distinctLevels((s.data as { levels?: Level[] } | undefined)?.levels ?? []))
      if (latest.current.views?.some((v) => v.cloud) || latest.current.fileIds.length || latest.current.links?.some((l) => l.kind === 'cloud')) applyLook(look)
      const first = latest.current.views?.find((v) => v.id === initialView) ?? latest.current.views?.[0]
      if (first) void goRef.current(first, false)
      else {
        await send('view', { preset: 'iso', scope: 'all', fill: 0.8 })
        // The camera gets there little by little. Alone on the stage, it is the picture of that file.
        const only = latest.current.fileIds.length === 1 ? cde?.nodes[latest.current.fileIds[0]] : undefined
        if (round && only?.kind === 'file') setTimeout(() => coverFromOpen(frame.current?.contentWindow, only), 1800)
      }
    })() },
  })
  const loaded = contents.length > 0 && contents.every((c) => c.state === 'ok' || c.state === 'fail')
  const first = contents.some((c) => c.state === 'ok')
  const failed = contents.filter((c) => c.state === 'fail').length
  const hasModel = contents.some((c) => c.step.op === 'model' && c.state === 'ok'), hasCloud = contents.some((c) => c.step.op === 'cloud' && c.state === 'ok')
  useEffect(() => { if (failed) setSide((s) => s ?? 'content') }, [failed])

  // ── Saving what is on screen ───────────────────────────────────────────────
  const capture = async (id: string) => {
    const shot = await send('screenshot')
    const blob = typeof shot.data === 'string' && shot.data ? await shrink(shot.data) : null
    if (!blob) return
    await store.putBlob(viewThumbKey(id), blob)
    dispatchEvent(new CustomEvent(THUMB_EVENT, { detail: id }))
  }
  const readView = async (): Promise<Omit<SceneView, 'id' | 'name'> | null> => {
    const r = await send('get-camera')
    const c = r.data as { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } } | undefined
    if (!c) return null
    return { camera: { position: arr(c.position), target: arr(c.target) }, ...(wanted.current ? { cut: wanted.current } : {}), ...(hiddenRef.current.length ? { hidden: hiddenRef.current } : {}), ...(hasCloud ? { cloud: look } : {}), ...(background !== base ? { background } : {}) }
  }
  const nameOf = (c: SceneCut | null, n: number) => {
    if (c?.axis === 'z') { const i = levels.findIndex((_, k) => Math.abs(planCut(levels, k) - c.offset) < 0.4); if (i >= 0) return tx('Floor plan: {{name}}', { name: levels[i].name }) }
    return c ? tx('Section {{n}}', { n }) : tx('View {{n}}', { n })
  }
  const save = async () => {
    const v = await readView()
    if (!v) return
    const id = newViewId(), list = latest.current.views ?? []
    change({ views: [...list, { id, name: nameOf(v.cut ?? null, list.length + 1), ...v }] })
    setActive(id)
    await capture(id)
  }
  const retake = async (old: SceneView) => {
    const v = await readView()
    if (!v) return
    change({ views: (latest.current.views ?? []).map((x) => (x.id === old.id ? { id: x.id, name: x.name, ...(x.note ? { note: x.note } : {}), ...v } : x)) })
    setActive(old.id)
    await capture(old.id)
  }
  const removeView = (v: SceneView) => {
    const before = latest.current.views ?? []
    change({ views: before.filter((x) => x.id !== v.id) })
    setUndo({ text: tx('View removed'), run: () => change({ views: before }) })
  }
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 7000); return () => clearTimeout(t) }, [undo])

  /** The set most people would make by hand: the whole, from above, and each storey's plan. */
  const suggest = async () => {
    stopTools()
    const shots: Array<{ name: string; preset: Side; cut: SceneCut | null; elevation?: number }> = [
      { name: tx('Whole building'), preset: 'iso', cut: null, elevation: 24 }, { name: tx('Street side'), preset: 'front', cut: null, elevation: 6 },
      ...levels.map((l, i) => ({ l, i })).filter(({ l }) => l.y > -0.5 || levels.length === 1).slice(0, 4).map(({ l, i }) => ({ name: tx('Floor plan: {{name}}', { name: l.name }), preset: 'top' as const, cut: { axis: 'z' as const, offset: planCut(levels, i) } })),
      ...(levels.length ? [] : [{ name: tx('From above'), preset: 'top' as const, cut: null }]),
    ]
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]
      setBusy(tx('Saving {{n}} of {{total}}…', { n: i + 1, total: shots.length }))
      await applyCut(s.cut)
      await send('view', { preset: s.preset, scope: 'all', fill: 1, ...(s.elevation !== undefined ? { elevation: s.elevation } : {}) })
      await wait(950)
      const v = await readView()
      if (!v) break
      const id = newViewId()
      change({ views: [...(latest.current.views ?? []), { id, name: s.name, ...v }].slice(0, MAX_VIEWS) })
      await capture(id)
    }
    setBusy(null)
    const one = latest.current.views?.[0]
    if (one) void goRef.current(one)
  }

  // ── Presenting ─────────────────────────────────────────────────────────────
  const index = Math.max(0, views.findIndex((v) => v.id === active))
  const step = useCallback((i: number) => { const v = latest.current.views?.[i]; if (v) void goRef.current(v) }, [])
  const start = () => { setSide(null); setPresenting(true); if (views.length) step(index) ; void root.current?.requestFullscreen?.().catch(() => { /* not allowed here: presenting works in the page */ }) }
  const stop = useCallback(() => { setPresenting(false); if (document.fullscreenElement) void document.exitFullscreen().catch(() => { /* already out */ }) }, [])
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    const t = e.target as HTMLElement | null
    if (t?.closest?.('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return
    if (presenting) {
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); step(index + 1) }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); step(index - 1) }
      else if (e.key === 'Escape') stop()
    } else if (e.key === 'Escape' && !document.querySelector('[role=dialog] [role=dialog]')) { if (measuring || walking) stopTools(); else if (side) setSide(null); else onClose() }
    else if (e.key.toLowerCase() === 'v' && singleKeys() && loaded && !busy && !walking) void save()
  }
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e)
    // The canvas is an iframe of this same site, so its keys count too.
    const inner = frame.current?.contentWindow
    addEventListener('keydown', on)
    try { inner?.addEventListener('keydown', on, true) } catch { /* not reachable: the buttons still work */ }
    const full = () => { if (!document.fullscreenElement) setPresenting(false) }
    document.addEventListener('fullscreenchange', full)
    return () => { removeEventListener('keydown', on); try { inner?.removeEventListener('keydown', on, true) } catch { /* gone */ } document.removeEventListener('fullscreenchange', full) }
  }, [ready, frame])
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    root.current?.focus()
    return () => { document.body.style.overflow = prev }
  }, [])

  // ── Work about this scene ──────────────────────────────────────────────────
  const related = useMemo(() => work.items.filter((i) => i.links.some((l) => (l.type === 'scene' && l.id === scene.id) || (l.type === 'view' && l.parent === scene.id) || (l.type === 'file' && scene.fileIds.includes(l.id)))), [work.items, scene.id, scene.fileIds])
  const review = related.find((i) => i.kind === 'review' && isOpen(i))
  const links = draft && scene.fileIds.length === 1 ? [{ type: 'file' as const, id: scene.fileIds[0], label: scene.name }] : [{ type: 'scene' as const, id: scene.id, label: scene.name }]
  const loadingName = contents.find((c) => c.state === 'run')?.step
  const doneN = contents.filter((c) => c.state === 'ok' || c.state === 'fail').length
  const topBtn = 'h-[40px] sm:h-[34px] px-2.5 inline-flex items-center gap-2 rounded-[8px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={scene.name} tabIndex={-1} className="fixed inset-0 !m-0 z-40 flex flex-col bg-[var(--bg)] text-[var(--text)] outline-none" data-testid="studio">
      {!presenting && (
        <header className="flex items-center gap-1 sm:gap-2 h-[52px] px-2 sm:px-3 border-b border-[var(--border)]">
          <button type="button" onClick={onClose} aria-label={tx('Back')} className={`${topBtn} !px-0 w-[40px] sm:w-[34px] justify-center`}><ArrowLeft aria-hidden size={18} /></button>
          <input key={scene.id} defaultValue={scene.name} aria-label={tx('Name of the scene')} readOnly={draft} maxLength={120}
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== scene.name) change({ name }); else e.target.value = scene.name }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            className="flex-1 min-w-0 h-[36px] px-2 -ml-1 rounded-[7px] bg-transparent text-[14px] font-medium truncate hover:bg-[var(--surface-2)] focus:bg-[var(--surface-2)] focus:outline focus:outline-2 focus:outline-[var(--accent)] read-only:hover:bg-transparent" />
          {round && <Suspense fallback={null}><CompareSceneButton files={scene.fileIds.map((id) => cde?.nodes[id]).filter((n): n is CdeFile => n?.kind === 'file')} className={topBtn} /></Suspense>}
          {review ? (
            <button type="button" onClick={() => setSide('tasks')} className={topBtn} title={reviewText(tx, review)}><GitPullRequestArrow aria-hidden size={16} /><span className="hidden md:inline">{reviewText(tx, review)}</span></button>
          ) : (
            <Pop label={tx('Ask for review')} width={320} align="end" button={({ toggle, ref, open }) => (
              <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-label={tx('Ask for review')} className={topBtn}><GitPullRequestArrow aria-hidden size={16} /><span className="hidden md:inline">{tx('Ask for review')}</span></button>)}>
              {(close) => <AskReview work={work} title={scene.name} links={links} projectId={scene.projectId} onDone={(i) => { close(); if (i) setSide('tasks') }} />}
            </Pop>
          )}
          {!draft && <CopyLink of={{ kind: 'scene', project: '', id: scene.id }} name={scene.name} />}
          <button type="button" onClick={() => setSide(side ? null : 'content')} aria-pressed={!!side} aria-label={tx('Contents and tasks')} className={topBtn}><PanelRight aria-hidden size={17} />{related.filter(isOpen).length > 0 && <span className="tabular-nums">{related.filter(isOpen).length}</span>}</button>
          {!draft && views.length > 0 && <button type="button" onClick={() => openWorkspace(`pages/new/${scene.projectId ?? ''}`)} className={`${topBtn} hidden md:inline-flex`}><Globe aria-hidden size={16} /><span className="hidden lg:inline">{tx('Show the client')}</span><span className="sr-only lg:hidden">{tx('Show the client')}</span></button>}
          {draft ? <Primary onClick={() => change({})}>{tx('Save as scene')}</Primary>
            : <Primary onClick={start} disabled={!views.length || !first}><Play aria-hidden size={14} /><span className="max-sm:sr-only">{tx('Present')}</span></Primary>}
        </header>
      )}
      {!presenting && round && <div className="empty:hidden space-y-2 px-3 py-2 border-b border-[var(--border)]"><OldFiles ids={scene.fileIds} has={(id) => !!onFile && draft && cde?.nodes[id]?.kind === 'file'} onFile={onFile} /></div>}
      <div className="relative flex-1 min-h-0 flex max-sm:flex-col">
        {!presenting && <Views views={views} active={active} canSave={loaded && first} busy={busy} onGo={(v) => void goTo(v)} onSave={() => void save()} onSuggest={() => void suggest()}
          onChange={(next) => change({ views: next })} onRemove={removeView} onRetake={(v) => void retake(v)} onTask={(v) => { void goTo(v); setAboutView(v); setSide('tasks') }} />}
        <div className="relative flex-1 min-w-0 min-h-0 max-sm:order-1 max-sm:flex max-sm:flex-col">
          <div className="relative flex-1 min-h-0 sm:absolute sm:inset-0">
            <iframe ref={frame} title={scene.name} src={viewerSrc(wsLocale().split('-')[0])} className="absolute inset-0 w-full h-full border-0 bg-[var(--surface-2)]" allow="fullscreen" />
            {!first && (
              <div className="absolute inset-0 grid place-items-center bg-[var(--surface-2)]" role="status">
                <div className="w-[min(280px,80%)] text-center text-[13px]">
                  <p className="font-medium [overflow-wrap:anywhere]">{loaded && contents.length ? tx('Nothing could be opened') : !contents.length ? tx('This scene is empty') : loadingName && loadingName.op !== 'site' ? loadingName.name : tx('Starting the viewer…')}</p>
                  {!loaded && contents.length > 0 && <div className="mt-3 h-1 rounded-full bg-[var(--border)] overflow-hidden"><div className="h-full w-full origin-left bg-[var(--accent)] transition-transform duration-300" style={{ transform: `scaleX(${ready ? Math.max(0.12, (doneN + 0.5) / contents.length) : 0.05})` }} /></div>}
                  {!contents.length && <Quiet className="mt-3" onClick={() => setSide('content')}>{tx('Add from Files')}</Quiet>}
                </div>
              </div>
            )}
            {first && !loaded && <p role="status" className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[80%] truncate rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12.5px] text-[var(--text-dim)]">{tx('Opening {{n}} of {{total}}', { n: Math.min(doneN + 1, contents.length), total: contents.length })}</p>}
            {walking && !presenting && <p className="absolute top-3 left-1/2 -translate-x-1/2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12.5px] whitespace-nowrap">{tx('W A S D to walk, drag to look around')}</p>}
            {undo && <div role="status" className="absolute top-3 right-3 flex items-center gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pl-3 pr-1 py-1 text-[12.5px] shadow-lg">{undo.text}<button type="button" onClick={() => { undo.run(); setUndo(null) }} className="h-[32px] px-2 rounded-[6px] font-medium hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{tx('Undo')}</button></div>}
            {presenting && <Presenter views={views} index={index} title={scene.name} owner={owner} date={scene.updated ?? scene.created} onStep={step} onExit={stop} />}
          </div>
          {!presenting && (
            <Dock ready={first && !busy} hasModel={hasModel} hasCloud={hasCloud} cut={cut} range={range} levels={levels} background={background} cloud={look} measuring={measuring} walking={walking}
              onFit={() => void send('view', { preset: 'iso', scope: 'all', fill: 0.8 })} onSide={(preset) => void send('view', { preset, scope: 'all', fill: 0.8 })} onCut={(c) => void applyCut(c)} onCutAxis={(a) => void startCut(a)}
              onMeasure={(on) => { stopTools(); if (on) { setMeasuring(true); void send('set-measure-tool', { tool: 'distance' }) } }}
              onWalk={(on) => { stopTools(); if (on) void send('set-walk', { enabled: true }).then((r) => { if (r.ok) { setWalking(true); frame.current?.focus() } }) }}
              onBackground={applyBg} onCloud={applyLook} />
          )}
        </div>
        {side && !presenting && (
          <>
            <div aria-hidden className="sm:hidden fixed inset-0 z-[54] bg-[var(--overlay)]" onClick={() => setSide(null)} />
            <SidePanel tab={side} setTab={setSide} onClose={() => { setSide(null); setAboutView(null) }} scene={scene} cde={cde} store={store} contents={contents} plan={plan} hidden={hidden}
              onHidden={(id) => applyHidden(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id])} onScene={change} work={work} related={related} aboutView={aboutView ?? views.find((v) => v.id === active) ?? null}
              onAboutView={(v) => { setAboutView(v); if (!v) setActive(null) }} onOpenView={(id) => { const v = views.find((x) => x.id === id); if (v) void goTo(v) }} onOpenWork={onOpenWork} onData={onData} />
          </>
        )}
      </div>
    </div>
  )
}
