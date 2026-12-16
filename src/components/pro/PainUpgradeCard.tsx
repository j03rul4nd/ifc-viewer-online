// Inline card at a failing result (Health Score under the bar, or IDS
// failures): what failed, in numbers, and delivery control prefilled with the
// same requirements. Once per session, top-level viewer only (pain-card.ts).

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import NotifyMeForm from '../pricing/NotifyMeForm'
import { trackPainCard } from '../../lib/analytics'
import { claimPainSlot, dismissPainSlot, painCardSurfaceOk, PAIN_SCORE_THRESHOLD, type PainKind } from '../../lib/pain/pain-card'
import { deliveryPrefillUrl } from '../../lib/delivery/prefill'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

export interface PainUpgradeCardProps {
  kind: PainKind
  panel: 'validation' | 'ids'
  /** Health Score (score_low) or IDS score (ids_fail), 0–100. */
  score: number
  /** Failed IDS specifications (ids_fail) or error count (score_low). */
  failed: number
  /** IDS specifications checked (ids_fail). */
  total?: number
  /** The loaded IDS, read only on click so nothing is serialised up front. */
  getIds?: () => { xml: string; name: string } | null
  /** The card is on screen (the host hides its own lighter upsell). */
  onShown?: () => void
}

export default function PainUpgradeCard({ kind, panel, score, failed, total, getIds, onShown }: PainUpgradeCardProps) {
  const { t } = useTranslation('validation')
  const email = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.email : null))
  const [visible, setVisible] = useState(false)
  const shownRef = useRef(false)
  const props = { kind, panel, score: Math.round(score), failed }

  useEffect(() => {
    if (shownRef.current) return
    if (!painCardSurfaceOk() || !claimPainSlot(panel)) return
    shownRef.current = true
    setVisible(true)
    onShown?.()
    trackPainCard('shown', props)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!visible) return null

  const headline = kind === 'ids_fail'
    ? t('painCard.idsFailed', { count: failed, total: total ?? failed })
    : t('painCard.scoreLow', { score: Math.round(score), min: PAIN_SCORE_THRESHOLD })

  function open() {
    trackPainCard('clicked', props)
    const url = deliveryPrefillUrl({ minScore: PAIN_SCORE_THRESHOLD, ids: getIds?.() ?? undefined })
    window.open(url, '_blank', 'noopener')
  }

  function dismiss() {
    trackPainCard('dismissed', props)
    dismissPainSlot()
    setVisible(false)
  }

  return (
    <section
      role="region"
      aria-label={t('painCard.aria')}
      data-testid="pain-card"
      className="mx-3 my-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 shrink-0"
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-semibold text-[var(--text)] tabular-nums">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--danger)] mr-1.5 align-middle" aria-hidden />
            {headline}
          </p>
          <p className="mt-1 text-[11.5px] leading-[1.45] text-[var(--text-dim)]">
            {t('painCard.offer')}{' '}
            <span className="whitespace-nowrap text-[var(--text-faint)]">— {t('painCard.product')}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t('painCard.dismiss')}
          className="shrink-0 -mr-1 w-6 h-6 flex items-center justify-center rounded-[5px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--bg-surface-raised)]"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
        </button>
      </div>
      <button
        type="button"
        onClick={open}
        className="mt-2 h-[30px] px-3 text-[12px] font-medium rounded-[7px] bg-[var(--accent)] text-white hover:brightness-110"
      >
        {t('painCard.cta')}
      </button>
      <div className="mt-2 pt-2 border-t border-[var(--border-subtle,var(--border))]">
        <NotifyMeForm
          compact
          source={`pain:${kind}`}
          label={t('painCard.emailLabel')}
          initialEmail={email}
          lead={{ surface: 'pain_validation', kind, score: Math.round(score) }}
          text={{ submit: t('painCard.submit'), thanks: t('painCard.thanks'), error: t('painCard.error') }}
        />
      </div>
    </section>
  )
}
