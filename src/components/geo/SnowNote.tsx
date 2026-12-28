// ─── SnowNote ─────────────────────────────────────────────────────────────────
// How deep the snow is where somebody measured it, and when. Its own box beside the one
// of the lifts: that one may be a simulated day, and this is not. Depths past their age
// (measured-snow) are not shown: the note gives the date of the last and says so.

import { useTranslation } from 'react-i18next'
import { snowPoints, SNOW_CREDIT, snowDay, snowWhen } from '../../lib/ski/measured-snow'
import { selectShownReadings, useTwinDeviceStore } from '../../stores/twinDeviceStore'

export default function SnowNote({ drawn }: { /** From how many points the white of the ground is drawn; 0 = it is not. */ drawn: number }) {
  const { t, i18n } = useTranslation('geo')
  const readings = useTwinDeviceStore(selectShownReadings), now = useTwinDeviceStore((s) => s.timeAt) ?? Date.now()
  const { fresh, newestAt } = snowPoints(readings.values(), now), lang = i18n.language || 'en'
  if (newestAt === 0) return null
  const cm = fresh.map((p) => p.depthCm), low = Math.min(...cm), high = Math.max(...cm)
  // The oldest of them: none of the depths is newer than the note says by saying less.
  const when = fresh.length > 0 ? snowWhen(Math.min(...fresh.map((p) => p.at)), lang) : ''
  const range = low === high ? String(low) : `${low}–${high}`
  return (
    <div data-map-status="" data-testid="measured-snow-note"
      className="pointer-events-none px-3 py-1.5 rounded-[9px] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border-strong)] shadow-lg text-center">
      <div className="text-[12.5px] font-semibold text-[var(--text)] leading-snug">{t('ski.snow.chip')}</div>
      <div role="status" className="text-[11px] text-[var(--text-dim)] leading-snug tabular-nums">
        {fresh.length === 0 ? t('ski.snow.old', { when: snowDay(newestAt, lang) }) : fresh.length === 1 ? `${range} cm · ${when}` : t('ski.snow.range', { range, n: fresh.length, when })}
      </div>
      {drawn > 1 && <div className="text-[11px] text-[var(--text-dim)] leading-snug">{t('ski.snow.drawn', { n: drawn })}</div>}
      <div className="text-[9.5px] text-[var(--text-faint)] leading-snug">{SNOW_CREDIT}</div>
    </div>
  )
}
