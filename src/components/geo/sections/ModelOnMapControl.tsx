// ─── Model on the map ─────────────────────────────────────────────────────────
// Three questions about a file standing in a city, each answered by the app and
// each open to the user's correction: what it is, whether it stands at its
// height, and what of the map it took away and why.

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useGeoStore } from '../../../stores/geoStore'
import { useSceneStore } from '../../../stores/sceneStore'
import { useValidationStore } from '../../../stores/validationStore'
import type { FacilityKind } from '../../../lib/geo/context-suppression'
import type { HiddenByModel } from '../../../lib/geo/model-context'
import { CHOOSABLE_KINDS, modelKind } from '../../../lib/geo/model-kind'
import { proposeHeight, type HeightProposal } from '../../../lib/geo/model-fit'
import type { GeoPlacement } from '../../../lib/geo/geo-types'
import { storeyFloorM, UNDER_FLOOR_M } from '../../../lib/geo/host-building'
import { useGeoCtl } from '../useGeoController'
import { Caption, Expander, Hint, Notice, Segmented } from '../ui'

const SHOWN_AT_ONCE = 40

export function ModelOnMapControl() {
  const { t } = useTranslation('geo')
  const ctl = useGeoCtl()
  const { models, activeModelId } = useSceneStore(useShallow((s) => ({ models: s.models, activeModelId: s.activeModelId })))
  const spatialTrees = useValidationStore((s) => s.spatialTrees)
  const s = useGeoStore(useShallow((st) => ({
    mapMode: st.mapMode, placement: st.placement, editing: st.editing, suppress: st.suppressContext,
    kinds: st.modelKinds, depths: st.modelDepths, hidden: st.hiddenByModels, hosts: st.flatHosts, hostView: st.hostView, setHostView: st.setHostView, colours: st.modelColours, setColours: st.setModelColours,
    setModelKind: st.setModelKind, keepFeature: st.keepFeature,
  })))
  const [open, setOpen] = useState(false)
  const [height, setHeight] = useState<HeightProposal | null>(null)
  const [before, setBefore] = useState<GeoPlacement | null>(null)
  const mapOn = s.mapMode === 'on'
  const active = models.find((m) => m.id === activeModelId) ?? models[0]
  const read = useMemo(
    () => (active ? modelKind(spatialTrees[active.id], s.depths[active.id], active.fileName) : null),
    [active, spatialTrees, s.depths],
  )
  const chosen = active ? s.kinds[active.id] : undefined
  const kind = chosen ?? read?.kind ?? 'unknown'
  const depth = active ? s.depths[active.id] : undefined

  // Measured again whenever the model has moved against the ground.
  useEffect(() => {
    if (!mapOn || s.editing || !depth) { setHeight(null); return }
    let gone = false
    void (async () => {
      const geo = await ctl.getGeo(), api = ctl.viewerApiRef.current, now = geo?.measureFit()
      const levels = await api?.getStoreyLevels(active?.id).catch(() => []) ?? []
      if (!gone) setHeight(now ? proposeHeight({ ...now, levels, kind }) : null)
    })()
    return () => { gone = true }
  }, [mapOn, s.editing, depth, kind, s.placement, active?.id, ctl])

  // One row for one thing: a track or a tunnel is mapped in many pieces.
  const rows = useMemo(() => {
    const by = new Map<string, { first: HiddenByModel; ids: string[] }>()
    for (const h of s.hidden) {
      const key = `${h.kind}|${h.why}|${h.name ?? h.label ?? ''}|${h.kept ? 1 : 0}`, row = by.get(key)
      if (row) row.ids.push(h.id); else by.set(key, { first: h, ids: [h.id] })
    }
    return [...by.values()]
  }, [s.hidden])

  // In a narrow street the houses across hide a flat from everywhere but above it.
  const lookInside = (): void => {
    const api = ctl.viewerApiRef.current, b = api?.getModelBounds(active?.id), now = api?.getCameraViewpoint()
    if (!api || !b || !now) return
    const { center: c, size } = b, dx = now.position.x - c.x, dz = now.position.z - c.z, l = Math.hypot(dx, dz) || 1
    const up = Math.max(size.x, size.z) * 1.35, back = up * 0.4
    api.setCameraLookAt({ x: c.x + (dx / l) * back, y: c.y + up, z: c.z + (dz / l) * back }, { x: c.x, y: c.y, z: c.z }, true)
  }

  if (!mapOn || !active) return null
  const reason = read?.reasons[0]
  const host = s.hosts.find((h) => h.modelId === active.id), floorM = host ? host.footM + UNDER_FLOOR_M : 0
  const storeys = Array.from({ length: host ? Math.max(6, Math.round(host.heightM / 3) + 1) : 0 }, (_, i) => i)
  const storey = storeys.reduce((a, n) => (Math.abs(storeyFloorM(n, host ?? null) - floorM) < Math.abs(storeyFloorM(a, host ?? null) - floorM) ? n : a), 0)
  const gone = s.hidden.filter((h) => !h.kept).length

  return (
    <>
      {/* With several files open, which of them this speaks of. */}
      <Caption trailing={models.length > 1
        ? <span className="truncate max-w-[150px] text-[9.5px] max-md:text-[11px] text-[var(--text-dim)]" title={active.fileName}>{active.fileName}</span>
        : undefined}
      >
        {t('modelOnMap.title')}
      </Caption>
      <div className="flex items-center gap-1.5">
        <select
          value={kind}
          onChange={(e) => s.setModelKind(active.id, e.target.value as FacilityKind)}
          className="flex-1 min-w-0 bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-[6px] px-1.5 h-[24px] text-[10.5px] max-md:h-[40px] max-md:px-2.5 max-md:text-[16px] outline-none focus:border-[var(--accent)]"
          aria-label={t('modelOnMap.kind')}
        >
          {kind === 'unknown' && <option value="unknown">{t('modelOnMap.kinds.unknown')}</option>}
          {CHOOSABLE_KINDS.map((k) => <option key={k} value={k}>{t(`modelOnMap.kinds.${k}`)}</option>)}
        </select>
        {chosen && (
          <button
            onClick={() => s.setModelKind(active.id, null)}
            className="shrink-0 px-1.5 py-0.5 rounded-[6px] text-[10px] max-md:px-2.5 max-md:py-2 max-md:text-[12.5px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--border)] transition-colors"
          >
            {t('modelOnMap.kindAuto')}
          </button>
        )}
      </div>
      <Hint>
        {chosen ? t('modelOnMap.kindByUser')
          : kind === 'unknown' ? t('modelOnMap.kindUnknown')
          : reason && 'what' in reason && reason.code !== 'class' ? t('modelOnMap.kindByName', { word: reason.what })
          : reason?.code === 'depth' ? t('modelOnMap.kindByDepth')
          : t('modelOnMap.kindByClass')}
      </Hint>

      {kind === 'flat' && (host ? (
        <>
          <div className="flex items-center gap-1.5">
            <select
              value={storey}
              onChange={(e) => { setBefore(s.placement); void ctl.raiseModel(storeyFloorM(Number(e.target.value), host) - floorM) }}
              className="flex-1 min-w-0 bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-[6px] px-1.5 h-[24px] text-[10.5px] max-md:h-[40px] max-md:px-2.5 max-md:text-[16px] outline-none focus:border-[var(--accent)]"
              aria-label={t('modelOnMap.storey')}
            >
              {storeys.map((n) => <option key={n} value={n}>{n === 0 ? t('modelOnMap.storeyStreet') : t('modelOnMap.storeyN', { n, m: storeyFloorM(n, host).toFixed(1) })}</option>)}
            </select>
          </div>
          <div className="flex">
            <Segmented
              label={t('modelOnMap.hostView')} value={s.hostView} onChange={(v) => { s.setHostView(v); if (v === 'inside') lookInside() }}
              options={[{ id: 'inside', label: t('modelOnMap.hostInside') }, { id: 'open', label: t('modelOnMap.hostOpen') }, { id: 'whole', label: t('modelOnMap.hostWhole') }]}
            />
          </div>
          <Hint>{t('modelOnMap.hostFound', { m: floorM.toFixed(1) })} {t('modelOnMap.storeyHint')}</Hint>
        </>
      ) : <Hint>{t('modelOnMap.hostMissing')}</Hint>)}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] max-md:text-[13px] text-[var(--text-dim)]">{t('modelOnMap.colours')}</span>
        <Segmented
          label={t('modelOnMap.colours')} value={s.colours} onChange={s.setColours}
          options={[{ id: 'type', label: t('modelOnMap.coloursType') }, { id: 'file', label: t('modelOnMap.coloursFile') }]}
        />
      </div>

      {height && (
        <Notice
          tone="warn"
          action={{
            label: t(height.deltaM > 0 ? 'modelOnMap.raise' : 'modelOnMap.lower', { m: Math.abs(height.deltaM).toFixed(1) }),
            onClick: () => { setBefore(s.placement); void ctl.raiseModel(height.deltaM) },
          }}
        >
          {height.storey
            ? t('modelOnMap.heightStorey', { storey: height.storey, m: Math.abs(height.deltaM).toFixed(1), side: t(height.deltaM > 0 ? 'modelOnMap.under' : 'modelOnMap.over') })
            : t(height.why === 'floating' ? 'modelOnMap.heightFloating' : 'modelOnMap.heightBuried')}
          {height.stated && ` ${t('modelOnMap.heightStated')}`}
        </Notice>
      )}
      {before && !height && (
        <button
          onClick={() => { const p = before; setBefore(null); void ctl.restorePlacement(p) }}
          className="self-start text-[10px] max-md:py-2 max-md:text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)] underline underline-offset-2"
        >
          {t('modelOnMap.heightUndo')}
        </button>
      )}

      {s.suppress && s.hidden.length > 0 && (
        <Expander open={open} onToggle={() => setOpen((v) => !v)} label={t('modelOnMap.hidden', { count: gone })}>
          <Hint>{t('modelOnMap.hiddenHint')}</Hint>
          <div className="flex flex-col gap-1 max-h-[180px] overflow-y-auto">
            {rows.slice(0, SHOWN_AT_ONCE).map(({ first: h, ids }) => (
              <div key={h.id} className="flex items-center gap-1.5 px-1.5 py-1 rounded-[7px] border border-[var(--border)] bg-[var(--surface-2)]">
                <div className="min-w-0 flex-1 flex flex-col">
                  <span className={`truncate text-[10.5px] max-md:text-[13px] ${h.kept ? 'text-[var(--text-faint)]' : 'text-[var(--text-dim)]'}`}>
                    {h.name ?? h.label ?? t(`layers.osm.${h.kind}`)}{ids.length > 1 && ` × ${ids.length}`}
                  </span>
                  <span className="text-[9px] max-md:text-[11px] leading-snug text-[var(--text-faint)]">{t(`modelOnMap.why.${h.why}`)}</span>
                </div>
                <button
                  onClick={() => { for (const id of ids) s.keepFeature(id, !h.kept) }}
                  className="shrink-0 px-1.5 py-0.5 rounded-[6px] text-[10px] max-md:px-2.5 max-md:py-2 max-md:text-[12.5px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--border)] transition-colors"
                >
                  {h.kept ? t('modelOnMap.hideAgain') : t('layers.hiddenRestore')}
                </button>
              </div>
            ))}
          </div>
          {rows.length > SHOWN_AT_ONCE && <Hint>{t('modelOnMap.more', { count: rows.length - SHOWN_AT_ONCE })}</Hint>}
        </Expander>
      )}
    </>
  )
}
