// ─── SceneGroupTree ───────────────────────────────────────────────────────────
// The scene organised into the structures it contains: groups of IFC files
// (inferred or made by hand) with their point clouds inside, a tray for clouds
// that belong nowhere yet, and every way to fix a wrong guess — drag a file or
// cloud onto a group, the "move to" menu on each row, new / rename / reorder /
// delete group.
//
// Touching an INFERRED group (renaming it, dropping something in it, reordering
// it) first turns it into a user group with the same members. From then on it
// is the user's: it no longer regroups itself when a spatial tree arrives, which
// is exactly what someone who just arranged it by hand expects.
//
// The composition is `lib/scene-tree`; the overrides are `sceneGroupStore`.

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../lib/viewer'
import type { SceneModel } from '../types'
import type { SceneTreeGroup } from '../lib/scene-tree'
import { LOOSE } from '../lib/scene-tree'
import type { GroupBasis } from '../lib/model-grouping'
import { useSceneGroupStore } from '../stores/sceneGroupStore'
import { useShallow } from 'zustand/react/shallow'
import { usePointCloudStore, cloudLabel } from '../stores/pointCloudStore'
import { openLayerInspector } from './layer-inspector/open-layer'
import { useSplatStore } from '../stores/splatStore'
import { setSplatVisible, removeSplatLayer } from '../lib/splat/splat-registry'
import { getRealityLayers, onRealityLayersChange, realityLayersVersion, removeRealityLayer, setRealityLayerVisible } from '../lib/reality/import'
import { useTopicStore } from '../stores/topicStore'
import { itemKey, topicsOf } from '../lib/topics'
import { modeFromEvent } from '../lib/selection'
import { Sliders } from './Icons'
import { modelFileKey } from '../hooks/useModelGroups'
import type { PointCloudEntry } from '../lib/pointcloud/pc-types'

type DragItem = { kind: 'model' | 'cloud'; id: string }
const DND_MIME = 'application/x-ifcv-scene-item'
/** Hold this long on a row before it lifts for a touch drag. */
const LONG_PRESS_MS = 400

interface SceneGroupTreeProps {
  groups: SceneTreeGroup[]
  looseCloudIds: string[]
  modelsById: Map<string, SceneModel>
  activeModelId: string | null
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  /** Group id per model/cloud id, for scoped framing. */
  groupIdOf: Record<string, string>
  renderModelRow: (model: SceneModel, moveControl: React.ReactNode) => React.ReactNode
  onSetVisible: (id: string, visible: boolean) => void
  /** "Move together" — edit the whole group's transform. */
  onMoveTogether: (group: SceneTreeGroup) => void
  moveTogetherActive: (group: SceneTreeGroup) => boolean
}

// ── Small icons ──────────────────────────────────────────────────────────────

const EyeIcon = ({ on }: { on: boolean }): React.ReactElement => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
    {on
      ? <><path d="M1 6s1.8-3.5 5-3.5S11 6 11 6 9.2 9.5 6 9.5 1 6 1 6z"/><circle cx="6" cy="6" r="1.5"/></>
      : <><path d="M1 6s1.8-3.5 5-3.5S11 6 11 6 9.2 9.5 6 9.5 1 6 1 6z" opacity="0.4"/><path d="M1.5 1.5l9 9"/></>}
  </svg>
)
const FrameIcon = (): React.ReactElement => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <path d="M1 4V1.5A.5.5 0 0 1 1.5 1H4M8 1h2.5a.5.5 0 0 1 .5.5V4M11 8v2.5a.5.5 0 0 1-.5.5H8M4 11H1.5a.5.5 0 0 1-.5-.5V8"/>
  </svg>
)
const MoveIcon = (): React.ReactElement => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.5 3.5h4l1 1h4v5.5h-9z"/><path d="M6 6.5h3M8 5.5l1 1-1 1"/>
  </svg>
)

const iconBtn = 'flex-none w-6 h-6 max-md:w-9 max-md:h-9 max-md:rounded-[9px] flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text)] transition-colors'

// ── Reality captures (COLMAP / pose files) ───────────────────────────────────
// Camera frustums + trajectory + sparse points of one capture: show/hide, remove.

export function RealityLayerRows(): React.ReactElement | null {
  const { t } = useTranslation('viewer')
  useSyncExternalStore(onRealityLayersChange, realityLayersVersion, realityLayersVersion)
  const layers = getRealityLayers()
  if (layers.length === 0) return null
  return (
    <div className="rounded-[8px] border border-[var(--border)]" data-testid="scene-reality-section">
      <p className="px-2.5 pt-1.5 text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">{t('scene.tree.realityCaptures')}</p>
      <div className="px-1 pb-1 space-y-1">
        {layers.map((l, i) => {
          const on = l.object.visible
          return (
            <div key={`${l.capture.name}-${i}`} data-testid="scene-reality-row" className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-2)]">
              <button
                onClick={() => setRealityLayerVisible(l, !on)}
                title={on ? t('scene.tree.hide') : t('scene.tree.show')}
                data-testid="scene-reality-toggle"
                className={`${iconBtn} ${on ? 'text-[var(--accent-text)]' : ''}`}
              >
                <EyeIcon on={on} />
              </button>
              <span className="flex-none text-[8.5px] font-semibold px-1 py-px rounded bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-[var(--info)]">SfM</span>
              <button type="button" className="flex-1 min-w-0 text-left max-md:min-h-[44px]" data-testid="scene-reality-open"
                onClick={() => openLayerInspector('capture', l.object.uuid)} title={t('scene.tree.openLayer')}>
                <span className="block truncate text-[11.5px] text-[var(--text)]">{l.capture.name}</span>
                <span className="block text-[10px] text-[var(--text-muted)] tabular-nums">
                  {t('scene.tree.realityCount', { count: l.frustums.count, formatted: l.frustums.count.toLocaleString() })}
                </span>
              </button>
              <button
                onClick={() => removeRealityLayer(l)}
                title={t('scene.tree.removeReality')}
                aria-label={t('scene.tree.removeReality')}
                data-testid="scene-reality-remove"
                className={iconBtn}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M3 3l6 6M9 3l-6 6"/></svg>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Gaussian-splat layers ────────────────────────────────────────────────────
// Photoreal captures dropped next to the IFC: show/hide and remove (frees GPU).

function SplatLayerRows(): React.ReactElement | null {
  const { t } = useTranslation('viewer')
  const layers = useSplatStore((s) => s.layers)
  if (layers.length === 0) return null
  return (
    <div className="rounded-[8px] border border-[var(--border)]" data-testid="scene-splat-section">
      <p className="px-2.5 pt-1.5 text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">{t('scene.tree.splats')}</p>
      <div className="px-1 pb-1 space-y-1">
        {layers.map((l) => (
          <div key={l.id} data-testid="scene-splat-row" className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-2)]">
            <button
              onClick={() => setSplatVisible(l.id, !l.visible)}
              title={l.visible ? t('scene.tree.hide') : t('scene.tree.show')}
              className={`${iconBtn} ${l.visible ? 'text-[var(--accent-text)]' : ''}`}
            >
              <EyeIcon on={l.visible} />
            </button>
            <span className="flex-none text-[8.5px] font-semibold px-1 py-px rounded bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-[var(--warning)]">GS</span>
            <button type="button" className="flex-1 min-w-0 text-left max-md:min-h-[44px]" data-testid="scene-splat-open"
              onClick={() => openLayerInspector('splat', l.id)} title={t('scene.tree.openLayer')}>
              <span className="block truncate text-[11.5px] text-[var(--text)]">{l.name}</span>
              <span className="block text-[10px] text-[var(--text-muted)] tabular-nums">
                {t('scene.tree.splatCount', { count: l.count, formatted: l.count.toLocaleString() })}
              </span>
            </button>
            <button
              onClick={() => removeSplatLayer(l.id)}
              title={t('scene.tree.removeSplat')}
              aria-label={t('scene.tree.removeSplat')}
              data-testid="scene-splat-remove"
              className={iconBtn}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M3 3l6 6M9 3l-6 6"/></svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Move-to control ──────────────────────────────────────────────────────────
// A native <select> laid over an icon: one tap on a phone, keyboard and screen
// reader for free, and no custom popover to position inside a scrolling panel.

const NEW = '__new__'
const AUTO = '__auto__'

function MoveToControl({
  groups, currentGroupId, isUserAssigned, allowAuto, onPick, label,
}: {
  groups: SceneTreeGroup[]
  currentGroupId: string | null
  isUserAssigned: boolean
  allowAuto: boolean
  onPick: (value: string) => void
  label: string
}): React.ReactElement {
  const { t } = useTranslation('viewer')
  const userGroups = groups.filter((g) => g.user)
  const autoGroups = groups.filter((g) => !g.user && g.memberIds.length > 1)
  return (
    <label className={`${iconBtn} relative cursor-pointer`} title={label} onClick={(e) => e.stopPropagation()}>
      <MoveIcon />
      <select
        aria-label={label}
        value=""
        onChange={(e) => { if (e.target.value) onPick(e.target.value) }}
        className="absolute inset-0 opacity-0 cursor-pointer"
      >
        <option value="" disabled>{label}</option>
        {userGroups.length > 0 && (
          <optgroup label={t('scene.tree.myGroups')}>
            {userGroups.map((g) => (
              <option key={g.id} value={g.id} disabled={g.id === currentGroupId}>{g.label}</option>
            ))}
          </optgroup>
        )}
        {autoGroups.length > 0 && (
          <optgroup label={t('scene.tree.detectedGroups')}>
            {autoGroups.map((g) => (
              <option key={g.id} value={g.id} disabled={g.id === currentGroupId}>{g.label}</option>
            ))}
          </optgroup>
        )}
        <option value={NEW}>{t('scene.tree.newGroupEllipsis')}</option>
        {allowAuto && isUserAssigned && <option value={AUTO}>{t('scene.tree.backToAuto')}</option>}
        <option value={LOOSE}>{t('scene.tree.noGroup')}</option>
      </select>
    </label>
  )
}

// ── Main ─────────────────────────────────────────────────────────────────────

export default function SceneGroupTree({
  groups, looseCloudIds, modelsById, activeModelId, viewerApiRef, groupIdOf,
  renderModelRow, onSetVisible, onMoveTogether, moveTogetherActive,
}: SceneGroupTreeProps): React.ReactElement {
  const { t } = useTranslation('viewer')
  const store = useSceneGroupStore()
  const clouds = usePointCloudStore((s) => s.clouds)
  const cloudsById = useMemo(() => new Map(clouds.map((c) => [c.id, c])), [clouds])
  // Cloud rows share the point cloud panel's selection, ranged in THIS tree's order.
  const selectedClouds = usePointCloudStore(useShallow((s) => s.selectedCloudIds))
  const topicState = useTopicStore(useShallow((s) => ({ topics: s.topics, members: s.members })))
  const treeCloudOrder = useMemo(
    () => [...groups.flatMap((g) => g.cloudIds), ...looseCloudIds], [groups, looseCloudIds])

  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const dragRef = useRef<DragItem | null>(null)

  const cloudKeysOf = useCallback((g: SceneTreeGroup) =>
    g.cloudIds.map((id) => cloudsById.get(id)?.fileKey).filter((k): k is string => !!k), [cloudsById])
  const modelKeysOf = useCallback((g: SceneTreeGroup) =>
    g.memberIds.map((id) => modelsById.get(id)).filter((m): m is SceneModel => !!m).map(modelFileKey), [modelsById])

  /** The user group this group is, or becomes. */
  const materialize = useCallback((g: SceneTreeGroup): string =>
    g.user ? g.id : store.createGroup(g.label, modelKeysOf(g), cloudKeysOf(g)),
  [store, modelKeysOf, cloudKeysOf])

  const newGroupName = useCallback(() =>
    t('scene.tree.defaultName', { n: groups.filter((g) => g.user).length + 1 }), [t, groups])

  /** Resolve a move-to pick into an assignment, creating/materialising as needed. */
  const resolveTarget = useCallback((value: string): string | null => {
    if (value === AUTO) return null
    if (value === LOOSE) return LOOSE
    if (value === NEW) {
      const id = store.createGroup(newGroupName())
      setRenaming(id)
      return id
    }
    const g = groups.find((x) => x.id === value)
    return g ? materialize(g) : null
  }, [store, newGroupName, groups, materialize])

  const moveModel = useCallback((model: SceneModel, value: string) => {
    store.assignModel(modelFileKey(model), resolveTarget(value))
  }, [store, resolveTarget])

  const moveCloud = useCallback((cloud: PointCloudEntry, value: string) => {
    store.assignCloud(cloud.fileKey, resolveTarget(value))
  }, [store, resolveTarget])

  // ── Visibility / framing per group ─────────────────────────────────────────

  const setCloudVisible = useCallback((cloud: PointCloudEntry, v: boolean) => {
    usePointCloudStore.getState().setVisible(cloud.id, v)
    // Directly too: the panel's GPU sync is not running in every skin.
    viewerApiRef.current?.peekPointClouds()?.setVisible(cloud.id, v)
  }, [viewerApiRef])

  const groupVisible = (g: SceneTreeGroup): boolean =>
    g.memberIds.some((id) => modelsById.get(id)?.visible) || g.cloudIds.some((id) => cloudsById.get(id)?.visible)

  const toggleGroup = (g: SceneTreeGroup): void => {
    const v = !groupVisible(g)
    for (const id of g.memberIds) onSetVisible(id, v)
    for (const id of g.cloudIds) { const c = cloudsById.get(id); if (c) setCloudVisible(c, v) }
  }

  const frame = (ids: string[]): void => { viewerApiRef.current?.frameItems(ids, { groupIdOf }) }

  // ── Drag and drop ──────────────────────────────────────────────────────────

  // Touch has no HTML5 drag and drop, so a long press starts one by hand.
  // Drop targets register here under their id and carry `data-scene-drop`, so
  // the finger's position can be resolved to the same handler a mouse drop uses.
  const dropHandlers = useRef(new Map<string, (item: DragItem) => void>())
  const touchDrag = useRef<{ item: DragItem; timer: number | null; x: number; y: number; active: boolean; target: string | null } | null>(null)
  const [touchDraggingId, setTouchDraggingId] = useState<string | null>(null)

  const targetAt = (x: number, y: number): string | null =>
    (document.elementFromPoint(x, y)?.closest('[data-scene-drop]') as HTMLElement | null)?.dataset.sceneDrop ?? null

  const endTouch = (commit: boolean): void => {
    const t = touchDrag.current
    touchDrag.current = null
    if (!t) return
    if (t.timer !== null) window.clearTimeout(t.timer)
    setTouchDraggingId(null)
    setDropTarget(null)
    if (commit && t.active && t.target) dropHandlers.current.get(t.target)?.(t.item)
  }

  const touchProps = (item: DragItem) => ({
    onTouchStart: (e: React.TouchEvent) => {
      if (e.touches.length !== 1) return
      const p = e.touches[0]
      const timer = window.setTimeout(() => {
        const t = touchDrag.current
        if (!t) return
        t.active = true
        t.timer = null
        setTouchDraggingId(item.id)
        try { navigator.vibrate?.(12) } catch { /* not supported */ }
      }, LONG_PRESS_MS)
      touchDrag.current = { item, timer, x: p.clientX, y: p.clientY, active: false, target: null }
    },
    onTouchMove: (e: React.TouchEvent) => {
      const t = touchDrag.current
      if (!t) return
      const p = e.touches[0]
      // Moving before the press matured is a scroll, and stays one.
      if (!t.active) {
        if (Math.hypot(p.clientX - t.x, p.clientY - t.y) > 10) endTouch(false)
        return
      }
      const id = targetAt(p.clientX, p.clientY)
      t.target = id
      setDropTarget(id)
    },
    onTouchEnd: () => endTouch(true),
    onTouchCancel: () => endTouch(false),
  })

  // While a touch drag is live the panel must not scroll under the finger.
  // React's touch listeners are passive, so this one is attached by hand.
  useEffect(() => {
    if (!touchDraggingId) return
    const stop = (e: TouchEvent): void => { e.preventDefault() }
    window.addEventListener('touchmove', stop, { passive: false })
    return () => window.removeEventListener('touchmove', stop)
  }, [touchDraggingId])

  const dragProps = (item: DragItem) => ({
    ...touchProps(item),
    'data-dragging': touchDraggingId === item.id ? 'true' : undefined,
    className: touchDraggingId === item.id ? 'opacity-60 ring-1 ring-[var(--accent)] rounded-lg' : undefined,
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      dragRef.current = item
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData(DND_MIME, JSON.stringify(item))
    },
    onDragEnd: () => { dragRef.current = null; setDropTarget(null) },
  })

  const dropProps = (targetId: string, onDrop: (item: DragItem) => void) => {
    dropHandlers.current.set(targetId, onDrop)
    return {
    'data-scene-drop': targetId,
    onDragOver: (e: React.DragEvent) => {
      if (!dragRef.current) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      if (dropTarget !== targetId) setDropTarget(targetId)
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropTarget(null)
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      const item = dragRef.current
      dragRef.current = null
      setDropTarget(null)
      if (item) onDrop(item)
    },
  }
  }

  const dropOnto = (value: string) => (item: DragItem): void => {
    if (item.kind === 'model') {
      const m = modelsById.get(item.id)
      if (m && groupIdOf[m.id] !== value) moveModel(m, value)
    } else {
      const c = cloudsById.get(item.id)
      if (c && groupIdOf[c.id] !== value) moveCloud(c, value)
    }
  }

  // ── Rows ───────────────────────────────────────────────────────────────────

  const modelMove = (m: SceneModel): React.ReactNode => (
    <MoveToControl
      groups={groups}
      currentGroupId={groupIdOf[m.id] ?? null}
      isUserAssigned={modelFileKey(m) in store.modelAssign}
      allowAuto
      onPick={(v) => moveModel(m, v)}
      label={t('scene.tree.moveTo')}
    />
  )

  const cloudRow = (c: PointCloudEntry): React.ReactNode => {
    const selected = selectedClouds.includes(c.id)
    const topics = topicsOf(topicState, itemKey('cloud', c.fileKey))
    return (
    <div
      key={c.id}
      {...dragProps({ kind: 'cloud', id: c.id })}
      aria-selected={selected}
      data-testid="scene-cloud-row"
      onClick={(e) => {
        if ((e.target as Element).closest('button,select,input')) return
        usePointCloudStore.getState().clickCloud(c.id, modeFromEvent(e), treeCloudOrder)
        // A plain click opens the scan's controls in the properties panel.
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey) openLayerInspector('cloud', c.id)
      }}
      className={`flex items-center gap-1 px-2 py-1.5 rounded-lg border hover:bg-[rgba(255,255,255,0.04)] ${
        touchDraggingId === c.id ? 'opacity-60 border-[var(--accent)]'
          : selected ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-transparent'
      }`}
    >
      <button
        onClick={() => setCloudVisible(c, !c.visible)}
        title={c.visible ? t('scene.tree.hide') : t('scene.tree.show')}
        className={`${iconBtn} ${c.visible ? 'text-[var(--accent-text)]' : ''}`}
      >
        <EyeIcon on={c.visible} />
      </button>
      <span className="flex-none w-2 h-2 rounded-[2px]" style={{ background: `#${(c.color ?? 0x888888).toString(16).padStart(6, '0')}` }} aria-hidden />
      <span className="flex-none text-[8.5px] font-semibold px-1 py-px rounded bg-[rgba(64,196,160,0.14)] text-[rgb(90,210,170)]">PC</span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1 min-w-0">
          <span className="block truncate text-[11.5px] text-[var(--text)] cursor-default" title={`${c.fileName} · ${t('scene.frameOnDoubleClick')}`} onDoubleClick={() => frame([c.id])}>{cloudLabel(c)}</span>
          {topics.length > 0 && (
            <span className="flex-none flex gap-0.5" title={t('scene.tree.topics', { names: topics.map((x) => x.name).join(', ') })}>
              {topics.slice(0, 3).map((x) => (
                <span key={x.id} className="w-1.5 h-1.5 rounded-full" style={{ background: `#${x.color.toString(16).padStart(6, '0')}` }} />
              ))}
            </span>
          )}
        </span>
        <span className="block text-[10px] text-[var(--text-muted)] tabular-nums">
          {t('scene.tree.points', { count: c.pointCount, formatted: c.pointCount.toLocaleString() })}
        </span>
      </span>
      <button
        onClick={() => {
          usePointCloudStore.getState().selectClouds([c.id])
          openLayerInspector('cloud', c.id)
        }}
        title={t('scene.tree.editScan')}
        aria-label={t('scene.tree.editScan')}
        data-testid="scene-cloud-edit"
        className={iconBtn}
      >
        <Sliders size={12} />
      </button>
      <button onClick={() => frame([c.id])} title={t('scene.frameCamera')} className={iconBtn}><FrameIcon /></button>
      <MoveToControl
        groups={groups}
        currentGroupId={groupIdOf[c.id] ?? null}
        isUserAssigned={c.fileKey in store.cloudAssign}
        allowAuto
        onPick={(v) => moveCloud(c, v)}
        label={t('scene.tree.moveTo')}
      />
    </div>
    )
  }

  const basisLabel = (b: GroupBasis): string => t(`scene.tree.basis.${b}`)

  // ── Render ─────────────────────────────────────────────────────────────────

  const looseClouds = looseCloudIds.map((id) => cloudsById.get(id)).filter((c): c is PointCloudEntry => !!c)
  const userCount = groups.filter((g) => g.user).length

  return (
    <div className="space-y-1">
      {groups.map((g) => {
        const members = g.memberIds.map((id) => modelsById.get(id)).filter((m): m is SceneModel => !!m)
        const gClouds = g.cloudIds.map((id) => cloudsById.get(id)).filter((c): c is PointCloudEntry => !!c)
        // A group of one file and nothing else is just a file. Showing a header
        // over every single model would be noise pretending to be structure.
        const isFamily = g.user || members.length + gClouds.length > 1
        if (!isFamily) {
          const m = members[0]
          if (!m) return null
          return (
            <div key={g.id} {...dragProps({ kind: 'model', id: m.id })}>
              {renderModelRow(m, modelMove(m))}
            </div>
          )
        }
        const isCollapsed = collapsed.has(g.id)
        const vis = groupVisible(g)
        const userIdx = g.user ? groups.filter((x) => x.user).findIndex((x) => x.id === g.id) : -1
        const hasActive = members.some((m) => m.id === activeModelId)
        return (
          <div
            key={g.id}
            {...dropProps(g.id, dropOnto(g.id))}
            className={`rounded-[8px] border transition-colors ${
              dropTarget === g.id ? 'border-[var(--accent)] bg-[rgba(10,132,129,0.08)]'
                : hasActive ? 'border-[var(--border-strong)]' : 'border-[var(--border)]'
            }`}
          >
            <div className="flex items-center gap-1 px-1.5 py-1.5">
              <button
                onClick={() => setCollapsed((prev) => {
                  const next = new Set(prev)
                  if (next.has(g.id)) next.delete(g.id); else next.add(g.id)
                  return next
                })}
                className="w-4 h-5 max-md:w-8 max-md:h-9 flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text)]"
                aria-label={isCollapsed ? t('scene.group.expand') : t('scene.group.collapse')}
                aria-expanded={!isCollapsed}
              >
                <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
                  className={`transition-transform ${isCollapsed ? '-rotate-90' : ''}`}>
                  <path d="M1 3l4 4 4-4"/>
                </svg>
              </button>
              <button onClick={() => toggleGroup(g)} title={vis ? t('scene.tree.hideGroup') : t('scene.tree.showGroup')}
                className={`${iconBtn} ${vis ? 'text-[var(--accent-text)]' : ''}`}>
                <EyeIcon on={vis} />
              </button>

              {renaming === g.id ? (
                <input
                  autoFocus
                  defaultValue={g.label}
                  aria-label={t('scene.tree.rename')}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={(e) => { store.renameGroup(materialize(g), e.currentTarget.value); setRenaming(null) }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
                    if (e.key === 'Escape') setRenaming(null)
                  }}
                  className="flex-1 min-w-0 bg-[rgba(255,255,255,0.05)] border border-[var(--accent)] rounded px-1.5 py-0.5 text-[11px] text-[var(--text)] focus:outline-none"
                />
              ) : (
                <span
                  className="flex-1 min-w-0 flex flex-col cursor-text"
                  onDoubleClick={() => setRenaming(g.id)}
                  title={t('scene.tree.renameHint')}
                >
                  <span className="truncate text-[11px] font-medium text-[var(--text)]">{g.label}</span>
                  <span className="truncate text-[9.5px] text-[var(--text-muted)]">
                    {basisLabel(g.basis)}
                    {' · '}{t('scene.tree.counts', { models: members.length, clouds: gClouds.length })}
                  </span>
                </span>
              )}

              <button onClick={() => frame([...g.memberIds, ...g.cloudIds])} title={t('scene.tree.frameGroup')} className={iconBtn}>
                <FrameIcon />
              </button>
              <GroupMenu
                canMoveUp={g.user && userIdx > 0}
                canMoveDown={g.user && userIdx >= 0 && userIdx < userCount - 1}
                isUser={g.user}
                onRename={() => setRenaming(g.id)}
                onPin={() => { materialize(g) }}
                onUp={() => store.moveGroup(g.id, -1)}
                onDown={() => store.moveGroup(g.id, 1)}
                onDelete={() => store.deleteGroup(g.id)}
              />
            </div>

            {members.length > 1 && (
              <div className="px-2 pb-1.5 -mt-0.5">
                <button
                  onClick={() => onMoveTogether(g)}
                  className={[
                    'h-[20px] px-1.5 rounded-[5px] text-[10px] border transition-all',
                    moveTogetherActive(g)
                      ? 'bg-[var(--surface-2)] text-[var(--text)] border-[var(--border-strong)]'
                      : 'text-[var(--text-dim)] border-[var(--border)] hover:text-[var(--text)]',
                  ].join(' ')}
                  title={t('scene.group.moveTogetherHint')}
                >
                  {t('scene.group.moveTogether')}
                </button>
              </div>
            )}

            {!isCollapsed && (
              <div className="px-1 pb-1 space-y-1">
                {members.map((m) => (
                  <div key={m.id} {...dragProps({ kind: 'model', id: m.id })}>
                    {renderModelRow(m, modelMove(m))}
                  </div>
                ))}
                {gClouds.map(cloudRow)}
                {members.length + gClouds.length === 0 && (
                  <p className="text-[10.5px] text-[var(--text-muted)] text-center py-2 px-2 border border-dashed border-[var(--border)] rounded-md">
                    {t('scene.tree.emptyGroup')}
                  </p>
                )}
              </div>
            )}
          </div>
        )
      })}

      {looseClouds.length > 0 && (
        <div
          {...dropProps(LOOSE, dropOnto(LOOSE))}
          className={`rounded-[8px] border border-dashed transition-colors ${
            dropTarget === LOOSE ? 'border-[var(--accent)]' : 'border-[var(--border)]'
          }`}
        >
          <p className="px-2.5 pt-1.5 text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">{t('scene.tree.looseClouds')}</p>
          <div className="px-1 pb-1 space-y-1">{looseClouds.map(cloudRow)}</div>
        </div>
      )}

      <RealityLayerRows />
      <SplatLayerRows />

      <button
        onClick={() => setRenaming(store.createGroup(newGroupName()))}
        className="w-full h-7 rounded-md border border-dashed border-[var(--border)] text-[11px] text-[var(--text-dim)] hover:text-[var(--text)] hover:border-[var(--accent)] transition-colors"
        {...dropProps(NEW, (item) => {
          const id = store.createGroup(newGroupName())
          setRenaming(id)
          if (item.kind === 'model') { const m = modelsById.get(item.id); if (m) store.assignModel(modelFileKey(m), id) }
          else { const c = cloudsById.get(item.id); if (c) store.assignCloud(c.fileKey, id) }
        })}
      >
        {dropTarget === NEW ? t('scene.tree.dropToCreate') : `+ ${t('scene.tree.newGroup')}`}
      </button>
    </div>
  )
}

// ── Group menu ───────────────────────────────────────────────────────────────

function GroupMenu({
  canMoveUp, canMoveDown, isUser, onRename, onPin, onUp, onDown, onDelete,
}: {
  canMoveUp: boolean; canMoveDown: boolean; isUser: boolean
  onRename: () => void; onPin: () => void; onUp: () => void; onDown: () => void; onDelete: () => void
}): React.ReactElement {
  const { t } = useTranslation('viewer')
  return (
    <label className={`${iconBtn} relative cursor-pointer`} title={t('scene.tree.groupMenu')}>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><circle cx="2.5" cy="6" r="1"/><circle cx="6" cy="6" r="1"/><circle cx="9.5" cy="6" r="1"/></svg>
      <select
        aria-label={t('scene.tree.groupMenu')}
        value=""
        onChange={(e) => {
          const v = e.target.value
          if (v === 'rename') onRename()
          else if (v === 'pin') onPin()
          else if (v === 'up') onUp()
          else if (v === 'down') onDown()
          else if (v === 'delete') onDelete()
        }}
        className="absolute inset-0 opacity-0 cursor-pointer"
      >
        <option value="" disabled>{t('scene.tree.groupMenu')}</option>
        <option value="rename">{t('scene.tree.rename')}</option>
        {!isUser && <option value="pin">{t('scene.tree.pin')}</option>}
        {canMoveUp && <option value="up">{t('scene.tree.moveUp')}</option>}
        {canMoveDown && <option value="down">{t('scene.tree.moveDown')}</option>}
        {isUser && <option value="delete">{t('scene.tree.delete')}</option>}
      </select>
    </label>
  )
}
