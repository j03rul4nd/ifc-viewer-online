// ─── MovingTrains ─────────────────────────────────────────────────────────────
// Between the twin's train source and the map: answers go in, and a note on the
// map says what is being looked at. Simulated trains say so for as long as they
// are there; real ones say what is measured (the station) and what is not (the
// place between two). Loaded only while such a source exists.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useTwinDeviceStore } from '../../stores/twinDeviceStore'
import { fetchDeviceSource } from '../../lib/twin/device-runner'
import { parseReadings } from '../../lib/twin/devices'
import { setSimulatedLines, simulateTrainsHere } from '../../lib/trains/train-sim'
import {
  feedStations, trainModeOf, trainRecords, trainSource, TOEI_CREDIT, TOEI_STATIONS_URL, TRAIN_SOURCE_ID,
} from '../../lib/trains/train-feed'
import type { TrainLayer, TrainStatus } from '../../lib/trains/train-layer'
import { useGeoCtl } from './useGeoController'

/** An answer older than this is not live, whatever its source: a rewind, a saved answer, a feed that stopped. */
const OLD_MS = 120_000
const tokyoTime = (ms: number): string => new Date(ms + 9 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ')

export default function MovingTrains() {
  const { t } = useTranslation('geo')
  const { getGeo } = useGeoCtl()
  const mode = useTwinDeviceStore((s) => trainModeOf(s.sources))
  const [status, setStatus] = useState<(TrainStatus & { ready: boolean; old: boolean }) | null>(null)

  useEffect(() => {
    if (mode === 'off') return
    let over = false, layer: TrainLayer | null = null, timer = 0, off = (): void => {}
    const stop = new AbortController()
    void (async () => {
      const geo = await getGeo()
      const made = geo && !over ? await geo.setMovingTrains(true) : null
      if (!made || over) return
      layer = made
      if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__geoTrains = made
      if (mode === 'live') {
        const src = { ...trainSource('live', ''), url: TOEI_STATIONS_URL }
        const r = await fetchDeviceSource(src, stop.signal)
        if (over) return
        made.setStations(r.ok ? feedStations(r.body) : [])
      } else {
        made.setStations(null)
        // The simulator runs on whatever tracks the map has, and answers at once.
        const run = (s: ReturnType<TrainLayer['services']>): void => {
          setSimulatedLines(s)
          const now = Date.now(), src = useTwinDeviceStore.getState().sources.find((x) => x.id === TRAIN_SOURCE_ID)
          if (src && s.length > 0) queueMicrotask(() => useTwinDeviceStore.getState().ingest(src.id, parseReadings(simulateTrainsHere(now), src, now), now))
        }
        made.onServices(run)
        run(made.services())
      }
      // Rewinding the twin shows its trains where they were then.
      let had: unknown = null
      const tell = (): void => {
        const s = useTwinDeviceStore.getState(), from = s.past ?? s.readings
        if (from === had || made.clock() !== null) return
        had = from
        made.report(trainRecords(from.values()), Date.now())
      }
      off = useTwinDeviceStore.subscribe(tell)
      tell()
      timer = window.setInterval(() => {
        const s = made.status()
        setStatus({ ...s, ready: made.services().length > 0, old: s.answerAt > 0 && Date.now() - s.answerAt > OLD_MS })
      }, 1000)
    })()
    return () => {
      over = true
      stop.abort(); off(); window.clearInterval(timer)
      layer?.onServices(null)
      setSimulatedLines([]); setStatus(null)
      void getGeo()?.then((geo) => geo.setMovingTrains(false))
    }
  }, [mode, getGeo])

  if (mode === 'off') return null
  const sim = mode === 'simulated'
  return (
    <div
      data-trains={!sim && status?.old ? 'recorded' : mode}
      data-map-status=""
      role="status"
      className="absolute z-20 left-1/2 -translate-x-1/2 top-[var(--top-status)] w-max max-w-[min(440px,calc(100%-24px))] pointer-events-none px-3 py-1.5 rounded-[9px] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border-strong)] shadow-lg text-center"
    >
      <div className="text-[12.5px] font-semibold text-[var(--text)] leading-snug">{sim ? t('trains.chipSimulated') : status?.old ? t('trains.chipRecorded', { time: tokyoTime(status.answerAt) }) : t('trains.chipLive')}</div>
      <div className="text-[10.5px] text-[var(--text-dim)] leading-snug">
        {!status?.ready ? t('trains.wait') : status.drawn === 0 && status.below > 0 ? t('trains.below', { n: status.below }) : sim ? t('trains.simulatedNote') : status.drawn === 0 ? t('trains.none') : t('trains.estimated')}
      </div>
      {!sim && !!status?.guessed && <div className="text-[10.5px] text-[var(--text-dim)] leading-snug">{t('trains.guessed', { n: status.guessed })}</div>}
      {!sim && <div className="text-[9.5px] text-[var(--text-faint)] leading-snug">{TOEI_CREDIT}</div>}
    </div>
  )
}
