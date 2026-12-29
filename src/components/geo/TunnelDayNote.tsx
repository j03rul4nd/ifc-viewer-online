// ─── TunnelDayNote ──────────────────────────────────────────────────────────
// What hour it is in the simulated day of a tunnel, and what is going on. The
// labels on the fans and sensors look like measurements, so this says all the
// time that they are not.

import { useTranslation } from 'react-i18next'
import { FANS, TUNNEL_DAY_URL } from '../../lib/twin/tunnel-day'
import { tunnelNoteOf } from '../../lib/twin/tunnel-note'
import { selectShownReadings, useTwinDeviceStore } from '../../stores/twinDeviceStore'
import { useRootHeight } from '../../hooks/useRootHeight'

export default function TunnelDayNote() {
  const { t } = useTranslation('geo')
  const statusRef = useRootHeight('--map-status-h')
  // The same readings that colour the equipment: the note and the fans never tell two different hours.
  const readings = useTwinDeviceStore(selectShownReadings), source = useTwinDeviceStore((s) => s.sources.find((x) => x.url === TUNNEL_DAY_URL)?.id ?? '')
  const m = tunnelNoteOf(readings.values(), source)
  if (!m) return null
  return (
    <div ref={statusRef} data-map-status="" data-testid="tunnel-day-note"
      className="absolute z-20 left-1/2 -translate-x-1/2 top-[var(--top-status)] w-max max-w-[min(440px,calc(100%-24px))] pointer-events-none px-3 py-1.5 rounded-[9px] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border-strong)] shadow-lg text-center">
      <div className="text-[12.5px] font-semibold text-[var(--text)] leading-snug">{t('tunnelDay.chip')}</div>
      <div className="text-[11px] text-[var(--text-dim)] leading-snug tabular-nums">
        {m.clock} · <span role="status">{t(`tunnelDay.${m.phase}`)}</span> · {t('tunnelDay.fans', { n: m.fans, all: FANS })}
      </div>
    </div>
  )
}
