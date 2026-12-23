import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../lib/viewer'
import { loadViewerEngine, viewerEngine } from '../lib/viewer-engine'
import { useSceneStore } from '../stores/sceneStore'
import type { SelectedInfo, ViewerHandle, ViewerStyle } from '../types'

interface ViewerProps {
  /** Optional ref that will be populated with the ViewerAPI once the scene is ready.
   *  Used by useIfcLoader to call loadFragments() without coupling to ViewerHandle. */
  viewerApiRef?: React.MutableRefObject<ViewerAPI | null>
  onSelect: (info: SelectedInfo | null) => void
  /** Fired on right-click over an element (payload) or empty space (null). */
  onContextMenu?: (payload: { x: number; y: number; info: SelectedInfo } | null) => void
  hiddenCategories: Set<string>
  isolatedCategory: string | null
  hiddenElementIds?: Set<string>
  /** When set (a localId), only this element is shown within its owning model. */
  isolatedElementId?: number | null
  /** Which model the isolated element belongs to. Other models render normally. */
  isolatedElementModelId?: string | null
  selectedId: string | null
  viewerStyle: ViewerStyle
}

const Viewer = forwardRef<ViewerHandle, ViewerProps>(function Viewer(props, ref) {
  const { t } = useTranslation('viewer')
  const mountRef = useRef<HTMLDivElement>(null)
  const apiRef   = useRef<ViewerAPI | null>(null)
  const background = useSceneStore((s) => s.background)

  // The WebGL canvas is silent to VoiceOver: name it and say which gestures it
  // takes (selections are announced by App's live region). On the canvas
  // itself, not the mount — the mount also holds measurement labels with
  // their own buttons, which role="img" would hide.
  const canvasLabel = t('elementCard.canvas')
  useEffect(() => {
    const label = (): void => {
      const canvas = mountRef.current?.querySelector('canvas')
      if (!canvas) return
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', canvasLabel)
    }
    label()
    const id = window.setTimeout(label, 1500) // the renderer mounts its canvas asynchronously
    return () => window.clearTimeout(id)
  }, [canvasLabel])

  // Keep latest props accessible inside stable callbacks without re-running effects
  const propsRef = useRef(props)
  useEffect(() => { propsRef.current = props })

  // ── Scene setup (runs once) ──────────────────────────────────────────────
  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    // App opens this view once the engine is here, so this is synchronous. The other
    // branch is a safety net for a way in that did not wait.
    let api: ViewerAPI | null = null
    let gone = false
    const start = (createViewer: (el: HTMLDivElement) => ViewerAPI): void => {
      const made = createViewer(mount)
      api = made
      apiRef.current = made
      if (props.viewerApiRef) props.viewerApiRef.current = made
      // DEV: the live viewer for QA from the console (bounds, transforms, camera).
      if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__ifcViewer = made

      made.setSelectCallback((info) => propsRef.current.onSelect(info))
      made.setContextMenuCallback((payload) => propsRef.current.onContextMenu?.(payload))
    }
    const engine = viewerEngine()
    if (engine) start(engine.createViewer)
    else void loadViewerEngine().then((m) => {
      if (gone) return
      start(m.createViewer)
      const p = propsRef.current
      apiRef.current?.applyFilters(p.hiddenCategories, p.isolatedCategory, p.hiddenElementIds, p.isolatedElementId, p.isolatedElementModelId)
      apiRef.current?.applyStyle(p.viewerStyle)
      apiRef.current?.setBackground(useSceneStore.getState().background)
    }, (e: unknown) => console.error('[Viewer] the 3D engine did not load', e))

    return () => {
      gone = true
      api?.dispose()
      apiRef.current = null
      if (props.viewerApiRef && props.viewerApiRef.current === api) {
        props.viewerApiRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Reactive filter / style effects ─────────────────────────────────────
  useEffect(() => {
    apiRef.current?.applyFilters(props.hiddenCategories, props.isolatedCategory, props.hiddenElementIds, props.isolatedElementId, props.isolatedElementModelId)
  }, [props.hiddenCategories, props.isolatedCategory, props.hiddenElementIds, props.isolatedElementId, props.isolatedElementModelId])

  useEffect(() => {
    apiRef.current?.applyStyle(props.viewerStyle)
  }, [props.viewerStyle])

  // Scene backdrop — runs on mount too, so a persisted preference is applied
  // before the first model rather than flashing the default studio black.
  useEffect(() => {
    apiRef.current?.setBackground(background)
  }, [background])

  // ── Imperative handle for parent controls ────────────────────────────────
  useImperativeHandle(ref, () => ({
    resetCamera:          () => apiRef.current?.resetCamera(),
    frameCategory:        (id) => apiRef.current?.frameCategory(id),
    setCameraViewpoint:   (position, direction) => apiRef.current?.setCameraViewpoint(position, direction),
    getCameraViewpoint:   () => apiRef.current?.getCameraViewpoint() ?? null,
    takeSnapshot:         () => apiRef.current?.takeSnapshot() ?? '',
    getSectionPlanes:     () => apiRef.current?.getSections().getActivePlanes() ?? [],
    applySectionPlanes:   (planes) => apiRef.current?.getSections().applyPlanes(planes),
    getMeasurements:      () => {
      const snap = apiRef.current?.getMeasure().getSnapshot()
      return snap ? { items: snap.items, settings: snap.settings } : null
    },
    restoreMeasurements:  (saved) => apiRef.current?.getMeasure().restore(saved, { replace: true }) ?? 0,
  }), [])

  // The outer div owns the absolute-fill layout. PostproductionRenderer
  // (via RendererWith2D) sets style.position = 'relative' on the mount
  // container, which would collapse absolute inset-0. Keeping layout and
  // OBC's container separate avoids that conflict.
  return (
    <div className="absolute inset-0">
      <div
        ref={mountRef}
        className="w-full h-full"
        style={{ touchAction: 'none', position: 'relative' }}
      />
    </div>
  )
})

export default Viewer