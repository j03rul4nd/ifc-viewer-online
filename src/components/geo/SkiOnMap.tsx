// ─── SkiOnMap ─────────────────────────────────────────────────────────────────
// Loaded only where the map has a ski area. Two jobs:
//
//   • a loaded IFC with a drive wheel (IfcTransportElement HAULINGGEAR, or one named so)
//     tells the map where the rope of the lift that ends there turns, so the mapped line
//     runs onto the model's own wheel
//   • while the twin has a source of lift and piste states, its answers go to the map, and
//     a note says what is being looked at. A simulated day says so for as long as it runs

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../../lib/viewer'
import { selectShownReadings, useTwinDeviceStore } from '../../stores/twinDeviceStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useGeoStore } from '../../stores/geoStore'
import { useSkiStateStore } from '../../stores/skiStateStore'
import { parseReadings } from '../../lib/twin/devices'
import { STALE_MS, countStates, dayMinute, sameStates, setSimulatedSkiArea, simulateSkiDayHere, statesOf, type SkiStates } from '../../lib/ski/ski-states'
import { SIM_SKI_DAY, SKI_LIFTS_SOURCE, SKI_RUNS_SOURCE, answerOf, skiModeOf } from '../../lib/ski/ski-source'
import SnowNote from './SnowNote'
import { SNOW_SOURCE_ID, snowByHeight, snowPoints } from '../../lib/ski/measured-snow'
import { useGeoCtl } from './useGeoController'
import { useRootHeight } from '../../hooks/useRootHeight'

const clockOf = (minute: number): string => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(Math.floor(minute % 60)).padStart(2, '0')}`

export default function SkiOnMap({ viewerApiRef }: { viewerApiRef: React.RefObject<ViewerAPI | null> }) {
  const statusRef = useRootHeight('--map-status-h')
  const { t, i18n } = useTranslation('geo')
  const { getGeo } = useGeoCtl()
  const models = useSceneStore((s) => s.models)
  const mode = useTwinDeviceStore((s) => skiModeOf(s.sources))
  const snow = useTwinDeviceStore((s) => s.sources.some((x) => x.id === SNOW_SOURCE_ID && x.enabled))
  const name = useTwinDeviceStore((s) => s.sources.find((x) => x.id === SKI_LIFTS_SOURCE)?.name ?? '')
  const [note, setNote] = useState<{ time: string; open: number; all: number; wind: number } | null>(null)
  const lang = useRef(i18n.language)
  lang.current = i18n.language

  // The wheels, and where they are now: the map moves under the model while it settles.
  const area = useGeoStore((s) => !!s.sceneReport?.ski)
  useEffect(() => {
    if (!area) return
    let over = false, timer = 0, busy = false
    void (async () => {
      const viewer = viewerApiRef.current, geo = await getGeo()
      if (!viewer || !geo || over) return
      const found = (await viewer.findElements({ ifcClass: 'IFCTRANSPORTELEMENT' })).filter((e) => /drive wheel|bull ?wheel|return wheel/i.test(e.name ?? ''))
      if (over) return
      if (found.length === 0) { geo.setLiftWheels([]); return }
      const look = async (): Promise<void> => {
        if (busy) return
        busy = true
        try {
          const boxes = await Promise.all(found.map((e) => viewer.getElementsBox([e.expressId], e.modelId)))
          if (!over) geo.setLiftWheels(boxes.flatMap((b) => (b ? [{ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 }] : [])))
        } finally { busy = false }
      }
      timer = window.setInterval(() => { void look() }, 1000)
      void look()
    })()
    return () => { over = true; window.clearInterval(timer) }
  }, [area, models, getGeo, viewerApiRef])

  useEffect(() => {
    if (mode === 'off') return
    let over = false, timer = 0
    void (async () => {
      const geo = await getGeo()
      if (!geo || over) return
      let shown: SkiStates | null = null, fed: SkiStates | null = null, fedAt = 0
      const tick = (): void => {
        const now = Date.now(), twin = useTwinDeviceStore.getState(), { lifts, pistes } = geo.getSkiThings()
        if (lifts.length === 0) return
        if (mode === 'simulated') {
          setSimulatedSkiArea(lifts, pistes)
          // A day in seconds is asked more often than a feed; what did not change is not told again.
          const body = simulateSkiDayHere(now), next = statesOf(body, lifts, pistes, now)
          if (!sameStates(next, fed) || now - fedAt > 5000 || now < fedAt) {
            fed = next; fedAt = now
            for (const id of [SKI_LIFTS_SOURCE, SKI_RUNS_SOURCE]) {
              const src = twin.sources.find((x) => x.id === id)
              if (src?.url === SIM_SKI_DAY) twin.ingest(id, parseReadings(body, src, now), now)
            }
          }
        }
        const after = useTwinDeviceStore.getState(), answer = answerOf((after.past ?? after.readings).values())
        // Going back in the twin's time: what was known then, not what has gone stale since.
        const states = statesOf(answer, lifts, pistes, after.past ? answer?.at ?? now : now)
        const time = mode === 'simulated' ? clockOf(dayMinute(after.past ? answer?.at ?? now : now)) : answer && now - answer.at < STALE_MS ? new Intl.DateTimeFormat(lang.current, { hour: '2-digit', minute: '2-digit' }).format(answer.at) : ''
        if (!sameStates(states, shown)) { shown = states; geo.setSkiStates(states) }
        useSkiStateStore.getState().set({ states, simulated: mode === 'simulated', time })
        const n = countStates(states.lifts)
        setNote({ time, open: n.open, all: states.lifts.size, wind: [...states.lifts.values()].filter((s) => s === 'hold').length })
      }
      tick()
      timer = window.setInterval(tick, mode === 'simulated' ? 250 : 1000)
    })()
    return () => {
      over = true
      window.clearInterval(timer)
      setNote(null); setSimulatedSkiArea([], [])
      useSkiStateStore.getState().set({ states: null, simulated: false, time: '' })
      void getGeo()?.then((geo) => geo.setSkiStates(null))
    }
  }, [mode, getGeo])

  // The white of the ground follows the depths measured, for as long as they are those of now.
  const readings = useTwinDeviceStore(selectShownReadings), at = useTwinDeviceStore((s) => s.timeAt)
  const [hour, setHour] = useState(0)
  useEffect(() => { if (!snow) return; const t = window.setInterval(() => setHour((h) => h + 1), 600_000); return () => window.clearInterval(t) }, [snow])
  const depths = useMemo(() => (snow ? snowPoints(readings.values(), at ?? Date.now()).fresh.filter((p) => p.altM !== null) : []), [snow, readings, at, hour])
  const knotsKey = JSON.stringify(snowByHeight(depths))
  useEffect(() => {
    let over = false
    void getGeo()?.then((geo) => { if (!over) geo.setMeasuredSnow(JSON.parse(knotsKey) as ReturnType<typeof snowByHeight>) })
    return () => { over = true }
  }, [knotsKey, getGeo])
  useEffect(() => () => { void getGeo()?.then((geo) => geo.setMeasuredSnow(null)) }, [getGeo])

  // Before the map has the lifts there is nothing to say of their day.
  const day = mode !== 'off' && area
  if (!day && !snow) return null
  return (
    // What is simulated and what is measured never share a box.
    <div ref={statusRef} className="absolute z-20 left-1/2 -translate-x-1/2 top-[var(--top-status)] w-max max-w-[min(620px,calc(100%-24px))] flex flex-wrap items-stretch justify-center gap-1.5 pointer-events-none">
    {day && <div
      data-ski-states={mode}
      data-map-status=""
      className="px-3 py-1.5 rounded-[9px] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border-strong)] shadow-lg text-center"
    >
      <div role="status" className="text-[12.5px] font-semibold text-[var(--text)] leading-snug">{mode === 'simulated' ? t('ski.states.chip') : t('ski.states.chipLive', { name })}</div>
      {note && (
        <div className="text-[11px] text-[var(--text-dim)] leading-snug tabular-nums">
          {note.time ? t('ski.states.clock', note) : t('ski.states.none')}{note.wind > 0 && ` · ${t('ski.states.wind', { n: note.wind })}`}
        </div>
      )}
    </div>}
    <SnowNote drawn={knotsKey === 'null' ? 0 : depths.length} />
    </div>
  )
}

/** One line in the card of a lift or a piste. */
export function SkiStateRow({ id, type }: { id: string; type: string }) {
  const { t } = useTranslation('geo')
  const { states, simulated, time } = useSkiStateStore()
  if (!states) return null
  const kind = type === 'skiLift' ? 'lift' as const : 'run' as const
  const state = (kind === 'lift' ? states.lifts : states.runs).get(id) ?? 'unknown'
  return (
    <div className="flex items-baseline gap-x-3 py-[3px] text-[12px] max-md:text-[13px] leading-snug" data-testid="ski-state">
      <span className="text-[var(--text-dim)]">{t('ski.states.state')}</span>
      <span className="ml-auto text-right">
        <strong className="font-semibold">{t(`ski.states.${kind}.${state}`)}</strong>
        <span className="block text-[10px] max-md:text-[11.5px] text-[var(--text-faint)]">{simulated ? `${t('ski.states.basisSim')} · ${time}` : time ? t('ski.states.basisFeed', { time }) : t('ski.states.none')}</span>
      </span>
    </div>
  )
}
