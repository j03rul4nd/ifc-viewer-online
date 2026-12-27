// ─── TunnelDayNote ──────────────────────────────────────────────────────────
// What hour it is in the simulated day of a tunnel, and what is going on. The
// labels on the fans and sensors look like measurements, so this says all the
// time that they are not.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FANS, tunnelMoment, tunnelSecond } from '../../lib/twin/tunnel-day'
import { useRootHeight } from '../../hooks/useRootHeight'

export default function TunnelDayNote() {
  const { t } = useTranslation('geo')
  const statusRef = useRootHeight('--map-status-h')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  const m = tunnelMoment(tunnelSecond(now)), two = (n: number): string => String(Math.floor(n)).padStart(2, '0')
  return (
    <div ref={statusRef} data-map-status="" data-testid="tunnel-day-note"
      className="absolute z-20 left-1/2 -translate-x-1/2 top-[var(--top-status)] w-max max-w-[min(440px,calc(100%-24px))] pointer-events-none px-3 py-1.5 rounded-[9px] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border-strong)] shadow-lg text-center">
      <div className="text-[12.5px] font-semibold text-[var(--text)] leading-snug">{t('tunnelDay.chip')}</div>
      <div className="text-[11px] text-[var(--text-dim)] leading-snug tabular-nums">
        {two(m.s / 3600)}:{two((m.s % 3600) / 60)} · <span role="status">{t(`tunnelDay.${m.phase}`)}</span> · {t('tunnelDay.fans', { n: m.fans, all: FANS })}
      </div>
    </div>
  )
}
