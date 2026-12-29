// ─── CompareModal ─────────────────────────────────────────────────────────────
// Version comparison workspace: what changed between two deliveries of a set
// of IFC files, how the IDS compliance moved, and what that means for the open
// BCF issues. Either side can be the loaded models, IFC files, or a saved
// baseline — so "compare this week against last week" works with only this
// week's files at hand.

import React, { useCallback, useEffect, useState } from 'react'
import { useFederationOpenStore } from '../stores/federationOpenStore'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import type { ViewerAPI } from '../lib/viewer'
import { useCompareStore, type CompareSide } from '../stores/compareStore'
import { useSceneStore } from '../stores/sceneStore'
import { modelRegistry } from '../lib/model-registry'
import { snapshotMany, type SnapshotJob } from '../lib/compare/snapshot-runner'
import { diffSnapshotSets } from '../lib/compare/model-diff'
import { listBaselines, loadBaseline, saveBaseline, type BaselineSummary } from '../lib/compare/baseline-store'
import { toast } from '../stores/toastStore'
import SidePicker, { type SideChoice } from './compare/SidePicker'
import ChangesTab from './compare/ChangesTab'
import IdsTab from './compare/IdsTab'
import BcfTab from './compare/BcfTab'
import HistoryTab from './compare/HistoryTab'
import CompareDock from './compare/CompareDock'
import { Button, Check, Hint, stamp } from './compare/ui'
import RevisionDrop from './compare/RevisionDrop'
import RevisionWorkspace from './compare/RevisionWorkspace'
import { runRevision, takeRevision, useRevisionStore } from './compare/revisionStore'
import { submitIfcFiles } from '../lib/loading'
import { fetchDemoPair, readCompareParams, stripTourParam } from '../lib/compare/demo'
import { trackRcOpened } from '../lib/analytics'
import { getStoredEntrySource } from '../lib/attribution'
import { startRevisionTour } from './compare/RevisionHelp'

/** Load one revision into the scene through the LoadManager: fileName → model id. */
async function loadRevisionIntoScene(files: File[], side: 'a' | 'b'): Promise<Record<string, string>> {
  const handles = submitIfcFiles(files, { origin: 'upload', frame: side === 'b', batchName: `${side.toUpperCase()} · ${files.length === 1 ? files[0].name : files.length}` })
  const out: Record<string, string> = {}
  const done = await Promise.all(handles.map((h) => h.settled))
  done.forEach((o, i) => { if (o.status === 'loaded') out[files[i].name] = o.resultId })
  return out
}

type Tab = 'changes' | 'ids' | 'bcf' | 'history'

/** The link (`?compare…`) is read once per page load, not once per effect run (StrictMode runs it twice). */
let linkRead = false

function weekLabel(d = new Date()): string {
  // ISO week number — how departments name their weekly deliveries.
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = x.getUTCDay() || 7
  x.setUTCDate(x.getUTCDate() + 4 - day)
  const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((x.getTime() - y0.getTime()) / 86400000 + 1) / 7)
  return `${x.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export default function CompareModal({ onClose, viewerApiRef, entry = 'ui', revisionEnabled = true, onRemoveModels }: {
  onClose: () => void
  /** Removes scene models through the app (stores, registry, viewer): offered when revision compare closes. */
  onRemoveModels?: (modelIds: string[]) => Promise<void>
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  /** 'link' = opened by `/?compare…` on page load (the demo link reads its params). */
  entry?: 'ui' | 'link'
  /** PostHog flag `revision-compare`; false hides the new comparator from the general entry only. */
  revisionEnabled?: boolean
}) {
  const { t } = useTranslation('compare')
  const store = useCompareStore()
  const { base, head, diff, busy, progress, error, ids } = store
  const models = useSceneStore((s) => s.models)
  const [tab, setTab] = useState<Tab>('changes')
  // Revision compare (drop A, drop B) is the default; the weekly-delivery tools
  // (baselines, IDS across versions, BCF) stay one click away.
  const [mode, setMode] = useState<'revision' | 'advanced'>(() => (
    entry === 'ui' && (!revisionEnabled || useCompareStore.getState().diff) ? 'advanced' : 'revision'
  ))
  // "Compare elements" from a saved federation: old files are side A — show the revision compare, even if already open.
  useEffect(() => useFederationOpenStore.subscribe((s, prev) => {
    if (s.revisionRequest !== prev.revisionRequest) setMode('revision')
  }), [])
  const rcPhase = useRevisionStore((s) => s.phase)
  const rcDiff = useRevisionStore((s) => s.diff)
  const [geometry, setGeometry] = useState(true)

  // Opening: which door (demo link, other link, the app's own button), and the
  // demo pair + tour when the link asks for them. Once per mount.
  const pendingTour = React.useRef(false)
  useEffect(() => {
    if (entry === 'link' && linkRead) return
    if (entry === 'link') linkRead = true
    const p = readCompareParams(window.location.search)
    const ref = getStoredEntrySource()?.source
    const demo = entry === 'link' && p.demo
    trackRcOpened({ source: demo ? 'demo' : entry === 'link' ? 'link' : 'own', ref })
    if (!demo) { if (takeRevision()) { setMode('revision'); void runRevision(loadRevisionIntoScene) } return }
    pendingTour.current = p.tour
    stripTourParam()
    const rs = useRevisionStore.getState()
    if (rs.source === 'demo' && rs.diff) { if (p.tour) startRevisionTour(); return }
    rs.setSource('demo')
    rs.setPhase('reading')
    fetchDemoPair().then(({ a, b }) => {
      const s = useRevisionStore.getState()
      s.setSide('a', { files: a }); s.setSide('b', { files: b })
      return runRevision(loadRevisionIntoScene)
    }).catch((err) => {
      useRevisionStore.getState().setPhase('error', err instanceof Error ? err.message : String(err))
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (rcPhase === 'ready' && rcDiff && pendingTour.current) { pendingTour.current = false; startRevisionTour() }
  }, [rcPhase, rcDiff])
  const [baselines, setBaselines] = useState<BaselineSummary[]>([])
  // Once there is a result the pickers fold into one summary line, so on a phone
  // the results are what fills the screen, not the setup.
  const [editing, setEditing] = useState(!diff)
  useEffect(() => { if (!diff) setEditing(true) }, [diff])

  const refresh = useCallback(async () => {
    try { setBaselines(await listBaselines()) } catch { setBaselines([]) }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  const loadSide = async (side: CompareSide, choice: SideChoice): Promise<void> => {
    const s = useCompareStore.getState()
    s.setBusy(true)
    try {
      if (choice.kind === 'baseline') {
        const summary = baselines.find((b) => b.id === choice.id)
        const snapshots = await loadBaseline(choice.id)
        s.setSide(side, { label: summary?.label ?? t('source.baseline'), snapshots, modelIds: {}, source: 'baseline' })
        return
      }
      const jobs: SnapshotJob[] = []
      const modelIds: Record<string, string> = {}
      if (choice.kind === 'scene') {
        for (const id of choice.modelIds) {
          const m = models.find((x) => x.id === id)
          const buf = modelRegistry.getBuffer(id)
          if (!m || !buf || buf.byteLength === 0) continue
          jobs.push({ fileName: m.fileName, buffer: buf, geometry })
          modelIds[m.fileName] = id
        }
      } else {
        for (const f of choice.files) jobs.push({ fileName: f.name, buffer: await f.arrayBuffer(), geometry })
      }
      const snapshots = await snapshotMany(jobs, (name, pct) => useCompareStore.getState().setProgress(name, pct))
      const label = choice.kind === 'scene' ? t('source.sceneLabel', { date: stamp() }) : snapshots.length === 1 ? snapshots[0].fileName : t('source.filesLabel', { count: snapshots.length })
      s.setSide(side, { label, snapshots, modelIds, source: choice.kind })
    } catch (err) {
      s.setError(err instanceof Error ? err.message : String(err))
    } finally {
      useCompareStore.getState().setBusy(false)
    }
  }

  const compare = (): void => {
    const s = useCompareStore.getState()
    if (!s.base.snapshots.length || !s.head.snapshots.length) return
    s.setDiff(diffSnapshotSets(s.base.snapshots, s.head.snapshots, { base: s.base.label, head: s.head.label }))
    setTab('changes')
    setEditing(false)
  }

  const compareBaselines = async (baseId: string, headId: string): Promise<void> => {
    await loadSide('base', { kind: 'baseline', id: baseId })
    await loadSide('head', { kind: 'baseline', id: headId })
    compare()
  }

  const saveHead = async (): Promise<void> => {
    const s = useCompareStore.getState()
    if (!s.head.snapshots.length) return
    const label = window.prompt(t('baseline.prompt'), weekLabel())
    if (!label) return
    try {
      await saveBaseline(label, s.head.snapshots, s.ids?.diff.headScore ?? null)
      await refresh()
      toast(t('baseline.saved', { label }), 'success')
    } catch (err) {
      toast(t('baseline.saveError', { message: err instanceof Error ? err.message : String(err) }), 'error')
    }
  }

  const progressList = Object.entries(progress)
  const tabs: Tab[] = ['changes', 'ids', 'bcf', 'history']
  const docked = useCompareStore((x) => x.docked)
  const ready = base.snapshots.length > 0 && head.snapshots.length > 0

  if (mode === 'revision' && rcPhase === 'ready' && rcDiff) {
    return <RevisionWorkspace viewerApiRef={viewerApiRef} onClose={onClose} onRemoveModels={onRemoveModels} onBack={() => useRevisionStore.getState().setPhase('idle')} />
  }
  if (mode === 'revision') {
    return (
      <Modal open onClose={onClose} title={t('rc.title')} description={t('rc.subtitle')} size="full" className="max-sm:!w-screen max-sm:!h-[100dvh] max-sm:!rounded-none">
        <div className="p-3 sm:p-4 pb-[calc(env(safe-area-inset-bottom)+12px)]">
          <RevisionDrop onStart={() => void runRevision(loadRevisionIntoScene)} onAdvanced={() => setMode('advanced')} />
        </div>
      </Modal>
    )
  }

  if (docked) return <CompareDock viewerApiRef={viewerApiRef} onClose={onClose} />

  return (
    <Modal open onClose={onClose} title={t('title')} description={editing ? t('subtitle') : undefined} size="full" className="max-sm:!w-screen max-sm:!h-[100dvh] max-sm:!rounded-none">
      <div className="flex flex-col gap-3 sm:gap-4 p-3 sm:p-4 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        {editing ? (
          <>
            <div className="flex flex-col md:flex-row gap-2 md:gap-3 items-stretch">
              <SidePicker side="base" state={base} baselines={baselines} busy={busy} onLoad={(c) => void loadSide('base', c)} />
              <div className="flex md:flex-col items-center justify-center">
                <Button small onClick={store.swap} disabled={busy} title={t('swap')}>
                  <span className="md:hidden">⇅</span><span className="hidden md:inline">⇄</span>
                </Button>
              </div>
              <SidePicker side="head" state={head} baselines={baselines} busy={busy} onLoad={(c) => void loadSide('head', c)} />
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-3">
              <Button primary disabled={busy || !ready} onClick={compare}>{t('compare')}</Button>
              <Check checked={geometry} onChange={setGeometry}>{t('geometry')}</Check>
              {diff && <Button small onClick={() => setEditing(false)}>{t('setup.done')}</Button>}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 p-2 pl-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
              <span className="truncate max-w-full text-[var(--text-dim)]" title={base.label}>{base.label}</span>
              <span className="text-[var(--text-faint)]">→</span>
              <span className="truncate max-w-full text-[var(--text)] font-medium" title={head.label}>{head.label}</span>
            </div>
            <Button small onClick={store.swap} disabled={busy} title={t('swap')}>⇄</Button>
            <Button small onClick={() => setEditing(true)}>{t('setup.edit')}</Button>
          </div>
        )}

        {busy && (
          <div className="flex flex-col gap-1">
            <div className="h-1 rounded-full bg-[var(--border)] overflow-hidden">
              <div className="h-full bg-[var(--accent)] transition-[width] duration-200"
                style={{ width: `${progressList.length ? Math.round(progressList.reduce((n, [, v]) => n + v, 0) / progressList.length) : 15}%` }} />
            </div>
            <div className="flex flex-wrap gap-x-3 text-[10.5px] text-[var(--text-faint)]">
              {progressList.length ? progressList.map(([name, pct]) => <span key={name} className="truncate max-w-[220px]">{name} · {pct}%</span>) : <span>{t('working')}</span>}
            </div>
          </div>
        )}
        {error && <Hint tone="error">{t('error', { message: error })}</Hint>}

        <div role="tablist" className="sticky top-0 z-10 -mx-3 px-3 sm:-mx-4 sm:px-4 flex gap-1 overflow-x-auto no-scrollbar border-b border-[var(--border)] bg-[rgba(14,14,18,0.98)] [[data-theme=light]_&]:bg-[var(--bg-surface)]">
          {tabs.map((k) => (
            <button
              key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`shrink-0 h-10 sm:h-8 px-3 text-[12.5px] sm:text-[12px] -mb-px border-b-2 whitespace-nowrap transition-colors ${tab === k ? 'border-[var(--accent)] text-[var(--text)]' : 'border-transparent text-[var(--text-faint)] hover:text-[var(--text)]'}`}
            >
              {t(`tabs.${k}`)}
              {k === 'changes' && diff && <span className="ml-1.5 px-1.5 rounded-full bg-[color-mix(in_srgb,var(--text-primary)_10%,transparent)] text-[10.5px] tabular-nums">{diff.elements.length}</span>}
              {k === 'ids' && ids && <span className="ml-1.5 px-1.5 rounded-full bg-[color-mix(in_srgb,var(--text-primary)_10%,transparent)] text-[10.5px] tabular-nums">{ids.diff.headScore}</span>}
              {k === 'history' && baselines.length > 0 && <span className="ml-1.5 px-1.5 rounded-full bg-[color-mix(in_srgb,var(--text-primary)_10%,transparent)] text-[10.5px] tabular-nums">{baselines.length}</span>}
            </button>
          ))}
        </div>

        {tab === 'changes' && <ChangesTab viewerApiRef={viewerApiRef} onSaveBaseline={() => void saveHead()} />}
        {tab === 'ids' && <IdsTab />}
        {tab === 'bcf' && <BcfTab />}
        {tab === 'history' && <HistoryTab baselines={baselines} refresh={refresh} onCompare={(a, b) => void compareBaselines(a, b)} />}
      </div>
    </Modal>
  )
}
