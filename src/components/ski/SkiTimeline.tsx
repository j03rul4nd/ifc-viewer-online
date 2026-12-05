// ─── SkiTimeline ──────────────────────────────────────────────────────────────
// Scrubber for the twin's shared clock (lib/ski/ski-time.ts): past 48 h →
// forecast 72 h, day ticks, a "now" marker, play / pause and "Live". Every
// time-aware layer follows the store, not this component.

import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { dayTicks, HOUR_MS, useSkiTime } from '../../lib/ski/ski-time'

type SkiT = (key: string, defaultOrVars?: string | Record<string, unknown>, vars?: Record<string, unknown>) => string

/** Times are shown in the resort's own time zone. */
const TZ = 'Europe/Andorra'

export interface SkiTimelineProps {
  /** Phone layout: full width above the bottom bar. */
  compact?: boolean
  /** Inside the Ski panel (no floating position). */
  inline?: boolean
}

export default function SkiTimeline({ compact = false, inline = false }: SkiTimelineProps) {
  const { t: tRaw, i18n } = useTranslation('ski' as never)
  const t = tRaw as unknown as SkiT
  const { startMs, endMs, currentMs, live, playing } = useSkiTime()
  const { setTime, goLive, togglePlay, tick } = useSkiTime.getState()

  useEffect(() => {
    const id = window.setInterval(() => tick(), 200)
    return () => window.clearInterval(id)
  }, [tick])

  const span = endMs - startMs
  const pct = (ms: number) => `${((ms - startMs) / span) * 100}%`
  const now = Date.now()
  const lang = i18n.language || 'en'
  const dayFmt = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', timeZone: TZ })
  const curFmt = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ })
  const ahead = Math.round((currentMs - now) / HOUR_MS)

  return (
    <div
      data-testid={inline ? 'ski-timeline-inline' : 'ski-timeline'}
      className={inline
        ? 'flex items-center gap-2 text-xs text-[var(--text)]'
        : `z-20 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs text-[var(--text)] shadow-lg backdrop-blur ${compact
          ? 'fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+4.25rem)]'
          : 'absolute bottom-14 left-[324px] right-3 max-w-[720px]'}`}
    >
      <button
        type="button" onClick={togglePlay} aria-pressed={playing} aria-label={playing ? t('timeline.pause') : t('timeline.play')}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border)]"
      >
        <span aria-hidden>{playing ? '❚❚' : '▶'}</span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-semibold tabular-nums" data-testid="ski-timeline-time">{curFmt.format(currentMs)}</span>
          <span className="shrink-0 opacity-70">
            {live ? t('timeline.now') : ahead === 0 ? t('timeline.now') : ahead > 0 ? t('timeline.ahead', { h: ahead }) : t('timeline.ago', { h: -ahead })}
          </span>
        </div>
        <div className="relative h-6">
          {/* Day ticks + labels, the forecast half shaded, the now marker. */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[11px] h-1 rounded bg-[var(--border)]" />
          <div aria-hidden className="pointer-events-none absolute top-[11px] h-1 rounded-r bg-[var(--accent)] opacity-40" style={{ left: pct(Math.min(endMs, Math.max(startMs, now))), right: 0 }} />
          {dayTicks(startMs, endMs).map((d) => (
            <div key={d} aria-hidden className="pointer-events-none absolute top-0 h-6" style={{ left: pct(d) }}>
              <div className="h-2.5 w-px bg-[var(--text)] opacity-40" />
              {!(compact || inline) || (d - startMs) / span < 0.9 ? <div className="mt-[7px] -translate-x-1/2 whitespace-nowrap text-[10px] leading-none opacity-60">{dayFmt.format(d)}</div> : null}
            </div>
          ))}
          <div aria-hidden className="pointer-events-none absolute top-[5px] h-4 w-0.5 -translate-x-1/2 bg-[var(--accent)]" style={{ left: pct(Math.min(endMs, Math.max(startMs, now))) }} title={t('timeline.now')} />
          <input
            type="range" min={startMs} max={endMs} step={HOUR_MS} value={currentMs}
            onChange={(e) => setTime(Number(e.target.value))}
            aria-label={t('timeline.label')} aria-valuetext={curFmt.format(currentMs)}
            className="absolute inset-x-0 top-0 h-6 w-full cursor-pointer appearance-none bg-transparent accent-[var(--accent)]"
          />
        </div>
      </div>
      <button
        type="button" onClick={goLive} aria-pressed={live}
        className={`shrink-0 rounded px-2 py-1 font-semibold ${live ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'border border-[var(--border)]'}`}
      >
        {t('timeline.live')}
      </button>
    </div>
  )
}
