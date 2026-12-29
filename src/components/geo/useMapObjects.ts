// ─── useMapObjects ────────────────────────────────────────────────────────────
// Pressing the surroundings: with the mouse, a finger, or the keyboard.
//
// The canvas is shared, and the order is fixed: a tool that is on, then the
// model, then the map. The viewer says who took each press (`lastPress`), so
// this never guesses which tools exist, and a press on the model never selects
// the street behind it.

import { useEffect, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { useGeoStore } from '../../stores/geoStore'
import { useVectorLayerStore } from '../../stores/vectorLayerStore'
import { useMapObjectStore } from '../../stores/mapObjectStore'
import { emitEmbedEvent, isEmbedded } from '../../lib/url-params'
import { openPanels } from '../../lib/ui/panel-registry'
import { clearsSelection } from '../../lib/ui/selection-escape'
import { TOUCH_SLOP_PX } from '../../lib/measure/touch-gesture'
import { clearInspectorTarget, publishInspectorTarget, useInspectorStore } from '../../lib/inspector'
import { resolveFeatureProvenance } from '../../lib/geo/provenance'
import { wholeId, isEstimate } from '../../lib/geo/map-object-info'
import type { ObjectSelection } from '../../lib/geo/map-object-system'
import type { GeoSystemAPI } from '../../lib/geo/geo-system'
import type { ViewerAPI } from '../../lib/viewer'
import type { GeoController } from './useGeoController'

/** Letter that inspects what is in the middle of the view. */
export const INSPECT_KEY = 'o'
/** Half a fingertip, in CSS pixels. */
const TOUCH_REACH_PX = 12

const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

export function useMapObjects(ctl: GeoController, viewerApiRef: RefObject<ViewerAPI | null>): void {
  const { getGeo } = ctl
  const { t } = useTranslation('geo')
  const mapMode = useGeoStore((s) => s.mapMode)
  const buildingsEnabled = useGeoStore((s) => s.buildingsEnabled)
  const live = mapMode === 'on' && buildingsEnabled

  // Off with the map, or with the surroundings: nothing is left selected.
  useEffect(() => { if (!live) useMapObjectStore.getState().set(null) }, [live])

  useEffect(() => {
    if (!live) return
    const canvas = viewerApiRef.current?.getCanvas()
    if (!canvas) return
    let cancelled = false
    let geo: GeoSystemAPI | null = null
    void getGeo()?.then((g) => { if (!cancelled) geo = g })

    const drop = (): void => {
      if (!useMapObjectStore.getState().selection && !useMapObjectStore.getState().hidden) return
      geo?.objects().clear()
      useMapObjectStore.getState().set(null)
      if (useInspectorStore.getState().target?.kind === 'map-feature') clearInspectorTarget()
    }

    const publish = (s: ObjectSelection, focus: boolean): void => {
      const { info, feature: f } = s
      const height = info.facts.find((x) => x.key === 'height')
      const provenance = resolveFeatureProvenance(f, geo?.getProvenanceSources?.() ?? []) ?? undefined
      const heightM = f.height?.heightM ?? height?.value
      // Inside somebody else's page the host answers the press, as it always has:
      // no card of ours over their figure, unless the scene brings its explorer.
      if (isEmbedded() && !useMapObjectStore.getState().hosted) geo?.objects().clear()
      else useMapObjectStore.getState().set(s, focus)
      // Out to an embedding host too, so a CDE can react to "they pressed the
      // school next door" the way it reacts to an element selection.
      emitEmbedEvent('map-feature-picked', {
        id: info.id, name: info.name, label: f.label, featureKind: info.kind,
        heightM, heightEstimated: f.height?.estimated ?? (height ? isEstimate(height.basis) : true),
        sourceId: provenance?.sourceId, provenanceClass: provenance?.cls,
      })
      publishInspectorTarget({
        kind: 'map-feature', id: info.id, name: info.name, label: f.label, featureKind: info.kind,
        typeLabel: t(`object.type.${info.type}` as 'object.type.building'),
        heightM: height?.value, heightEstimated: height ? isEstimate(height.basis) : undefined, provenance,
      })
    }

    const press = async (x: number, y: number, reachPx: number, before: { vector: unknown; target: unknown }): Promise<void> => {
      const who = await viewerApiRef.current?.lastPress()
      if (cancelled || !geo || who === 'taken' || useGeoStore.getState().editing) return
      const below = geo.underground()
      if (below?.active()) {
        const r = canvas.getBoundingClientRect()
        drop()
        below.select(who === 'model' ? null : below.pickAt(x - r.left, y - r.top, reachPx))
        return
      }
      if (who === 'model') { drop(); return }
      const s = await geo.objects().pick(x, y, reachPx)
      if (cancelled) return
      // The same press landed on a marker of a data layer or on a scanned point: that is what was meant.
      const vector = useVectorLayerStore.getState().selected, target = useInspectorStore.getState().target
      if ((vector && vector !== before.vector) || (target && target !== before.target)) { drop(); return }
      if (!s) { drop(); return }
      if (useGeoStore.getState().hideMode) {
        geo.objects().clear()
        useGeoStore.getState().hideFeature({ id: wholeId(s.info.id), kind: s.info.kind, name: s.info.name })
        return
      }
      publish(s, false)
    }

    // A drag also ends in a click: orbiting must not inspect what it stops on.
    let down: { x: number; y: number; at: number; touch: boolean } | null = null
    const now = (): { vector: unknown; target: unknown } => ({ vector: useVectorLayerStore.getState().selected, target: useInspectorStore.getState().target })
    const onDown = (e: PointerEvent): void => { down = { x: e.clientX, y: e.clientY, at: e.timeStamp, touch: e.pointerType === 'touch' } }
    const onClick = (e: MouseEvent): void => {
      if (down && (Math.hypot(e.clientX - down.x, e.clientY - down.y) > (down.touch ? TOUCH_SLOP_PX : 5)
        || (down.touch && e.timeStamp - down.at > 500))) return
      void press(e.clientX, e.clientY, down?.touch ? TOUCH_REACH_PX : 0, now())
    }
    // A finger held down opens the menu of an element; over the map there is none, and it selects.
    const onHold = (e: MouseEvent): void => {
      if (!down?.touch) return
      const before = now()
      queueMicrotask(() => { void press(e.clientX, e.clientY, TOUCH_REACH_PX, before) })
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || typing(e.target)) return
      if (e.key === 'Escape' && useMapObjectStore.getState().selection) { drop(); canvas.focus?.(); return }
      if (e.key.toLowerCase() !== INSPECT_KEY || !geo || viewerApiRef.current?.getMeasure().isActive()) return
      e.preventDefault()
      const r = canvas.getBoundingClientRect(), objects = geo.objects()
      if (geo.underground()?.active()) { void press(r.left + r.width / 2, r.top + r.height / 2, 60, now()); return }
      const { selection } = useMapObjectStore.getState()
      void (selection ? objects.step(e.shiftKey ? -1 : 1)
        : objects.pick(r.left + r.width / 2, r.top + r.height / 2).then((s) => s ?? objects.step(1))).then((s) => { if (s && !cancelled) publish(s, true) })
    }
    // One Escape for both selections: that of an IFC element takes the key for itself, and this one
    // was left on screen until a second press. Heard first, and the key goes on.
    const onEscape = (e: KeyboardEvent): void => {
      if (!clearsSelection(e, { panels: openPanels(), walking: viewerApiRef.current?.isWalkMode() ?? false })) return
      drop()
    }
    canvas.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onEscape, true)
    canvas.addEventListener('click', onClick, true)
    canvas.addEventListener('contextmenu', onHold)
    window.addEventListener('keydown', onKey)
    // The panel of properties was closed or something else was picked: the outline goes with it.
    const off = useInspectorStore.subscribe((s, was) => {
      if (was.target?.kind === 'map-feature' && s.target?.kind !== 'map-feature' && useMapObjectStore.getState().selection) {
        geo?.objects().clear(); useMapObjectStore.getState().set(null)
      }
    })
    return () => {
      cancelled = true; off()
      canvas.removeEventListener('pointerdown', onDown, true)
      canvas.removeEventListener('click', onClick, true)
      canvas.removeEventListener('contextmenu', onHold)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', onEscape, true)
    }
  }, [live, viewerApiRef, getGeo, t])
}
