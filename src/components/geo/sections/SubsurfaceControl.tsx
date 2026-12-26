// ─── Subsurface view ──────────────────────────────────────────────────────────
// Surface / x-ray / cut: how the map treats what is under it. Offered up front
// when the model is mostly under the ground — a tunnel or a metro station is
// invisible on the plain map, and nobody would think to look for this switch.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useGeoStore } from '../../../stores/geoStore'
import type { SubsurfaceMode } from '../../../lib/geo/subsurface'
import { useGeoCtl } from '../useGeoController'
import { Caption, Choices, Hint, Notice, Segmented, SwitchRow } from '../ui'

export function SubsurfaceControl() {
  const { t } = useTranslation('geo')
  const ctl = useGeoCtl()
  const s = useGeoStore(useShallow((st) => ({
    mapMode: st.mapMode,
    mode: st.subsurfaceMode,
    burial: st.burial,
    markers: st.subsurfaceMarkers,
    counts: st.undergroundCounts,
    level: st.subsurfaceLevel,
  })))
  const mapOn = s.mapMode === 'on'
  const { measureBurial } = ctl

  // The model may have arrived after the map did (a federated set loads file
  // by file): measure again whenever the panel comes up on a live map.
  useEffect(() => { if (mapOn) measureBurial() }, [mapOn, measureBurial])

  // The storeys to look down on, once there is a pit to look into.
  const [levels, setLevels] = useState<Array<{ name: string; y: number; nextY: number | null }>>([])
  const cut = mapOn && s.mode === 'cut'
  const placement = useGeoStore((st) => st.placement)
  useEffect(() => {
    if (!cut) return
    let gone = false
    void ctl.viewerApiRef.current?.getStoreyLevels().then((l) => {
      if (gone) return
      const up = [...l].sort((a, b) => a.y - b.y)
      setLevels(up.map((v, i) => ({ name: v.name, y: v.y, nextY: up[i + 1]?.y ?? null })).reverse())
    }).catch(() => setLevels([]))
    return () => { gone = true }
  }, [cut, placement, ctl.viewerApiRef])

  if (!mapOn) return null
  const buried = s.burial?.buried === true

  return (
    <>
      {buried && s.mode === 'surface' && (
        <Notice
          tone="info"
          action={{ label: t('subsurface.show'), onClick: () => ctl.setSubsurfaceMode('under') }}
        >
          {t('subsurface.buriedNotice', { depth: Math.round(s.burial!.depthM) })}
        </Notice>
      )}
      <Caption>{t('subsurface.title')}</Caption>
      <Segmented<SubsurfaceMode>
        label={t('subsurface.title')}
        value={s.mode === 'xray' ? 'under' : s.mode}
        onChange={ctl.setSubsurfaceMode}
        options={[
          { id: 'surface', label: t('subsurface.surface') },
          { id: 'under', label: t('subsurface.under') },
          { id: 'cut', label: t('subsurface.cut') },
        ]}
      />
      {s.mode !== 'surface' && <Hint>{t(s.mode === 'cut' ? 'subsurface.cutHint' : s.mode === 'under' ? 'subsurface.underHint' : 'subsurface.xrayHint')}</Hint>}
      {(s.mode === 'under' || s.mode === 'xray') && (
        <SwitchRow
          label={t('subsurface.keepMap')}
          checked={s.mode === 'xray'}
          onChange={(on) => ctl.setSubsurfaceMode(on ? 'xray' : 'under')}
          note={t('subsurface.keepMapNote')}
          compact
        />
      )}
      {cut && levels.length > 1 && (
        <>
          <Caption>{t('subsurface.level')}</Caption>
          <Choices
            label={t('subsurface.level')}
            options={[
              { id: '', label: t('subsurface.levelAll'), active: s.level === null },
              ...levels.map((l) => ({ id: `${l.y}`, label: l.name, active: s.level?.y === l.y })),
            ]}
            onSelect={(id) => ctl.setSubsurfaceLevel(levels.find((l) => `${l.y}` === id) ?? null)}
          />
          {s.level && <Hint>{t('subsurface.levelHint')}</Hint>}
        </>
      )}
      {s.mode !== 'surface' && s.counts && (s.counts.metro + s.counts.road + s.counts.rail + s.counts.platform) > 0 && (
        // Non-negotiable: estimated depth must say so (OSM maps no depth).
        <Notice tone="warn">
          {t('subsurface.osmEstimated', {
            metro: s.counts.metro, tunnels: s.counts.road + s.counts.rail, platforms: s.counts.platform,
          })}
        </Notice>
      )}
      {s.mode !== 'surface' && (s.counts?.levels?.length ?? 0) > 1 && (
        <>
          <Caption>{t('subsurface.stationLevels')}</Caption>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums text-[var(--text-dim)]">
            {s.counts!.levels!.map((l) => (
              <li key={l.level} className="flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} />
                {l.floor ?? String(l.level).replace('-', '\u2212')}
                <span className="opacity-70">
                  {'\u2248 '}{Math.round(l.fromM)}{Math.round(l.toM) > Math.round(l.fromM) ? `\u2013${Math.round(l.toM)}` : ''}{' m'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <SwitchRow
        label={t('subsurface.markers')}
        checked={s.markers}
        onChange={ctl.setSubsurfaceMarkers}
        note={t('subsurface.markersNote')}
        compact
      />
    </>
  )
}
