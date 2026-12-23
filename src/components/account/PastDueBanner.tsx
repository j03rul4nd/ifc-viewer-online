// ─── PastDueBanner ────────────────────────────────────────────────────────────
// plan_status = past_due: the last renewal failed and Pro runs on its grace
// period. Says until when, and offers the one fix (the billing portal, where
// the card is changed). Clerk-free; words in the bundled `pro` namespace.

import { useTranslation } from 'react-i18next'

export function graceDate(iso: string | null, lang: string): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  try { return d.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }) } catch { return iso.slice(0, 10) }
}

export default function PastDueBanner({ graceUntil, busy, onUpdateCard, compact = false }: {
  graceUntil: string | null
  busy?: boolean
  onUpdateCard: () => void
  /** Smaller type for the account modal. */
  compact?: boolean
}) {
  const { t, i18n } = useTranslation('pro')
  const date = graceDate(graceUntil, i18n.language || 'en')
  return (
    <div role="alert" data-past-due-banner
      className={`${compact ? 'mb-3 px-3 py-2.5' : 'mb-5 px-5 py-4'} rounded-lg border flex flex-wrap items-center justify-between gap-3`}
      style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, var(--border))', background: 'color-mix(in srgb, var(--danger) 7%, var(--surface))' }}>
      <div className="min-w-0 flex-1">
        <p className={`${compact ? 'text-[12px]' : 'text-[13.5px]'} font-semibold`}>{t('plan.pastDueTitle')}</p>
        <p className={`${compact ? 'text-[11px]' : 'text-[13px]'} mt-0.5 text-[var(--text-dim)]`}>
          {date ? t('plan.pastDueUntil', { date }) : t('plan.pastDueNoDate')}
        </p>
      </div>
      <button type="button" onClick={onUpdateCard} disabled={busy}
        className={`${compact ? 'h-7 px-2.5 text-[11px]' : 'h-9 px-3.5 text-[13px]'} rounded-lg font-medium bg-[var(--accent)] text-[var(--accent-contrast)] hover:brightness-90 disabled:opacity-50`}>
        {busy ? t('plan.redirecting') : t('plan.pastDueCta')}
      </button>
    </div>
  )
}
