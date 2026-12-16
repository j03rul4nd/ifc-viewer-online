// After a report is made, one line about the version with your own logo. It
// never stands between a person and the file: the report is already saved, the
// line goes away with one tap, and it does not come back in the same visit.

import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlan } from '../../hooks/usePlan'
import { brandAllowed } from '../../lib/brand/company-brand'
import { canShowOffer, noteOfferDismissed } from '../../lib/honey/offer-gate'
import { trackHoney, trackPaidIntent } from '../../lib/honey/events'
import { versionOfferSurface } from '../../lib/honey/version-match'
import { pricingPath } from '../../lib/pricing/pricing-paths'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { CloseIcon } from './icons'

const FEATURE = 'measure_export' as const

export function useReportOffer(): { open: boolean; show(): boolean; close(): void } {
  const [open, setOpen] = useState(false)
  const branded = brandAllowed(usePlan())
  const signedIn = useCloudAccountStore((s) => s.status === 'signed-in')
  /** True when it is on screen: it then says the report is ready too. */
  const show = useCallback(() => {
    const surface = versionOfferSurface()
    if (branded || !surface || !canShowOffer(surface, FEATURE)) return false
    trackHoney('honey_offer_shown', { deliverable: FEATURE, signed_in: signedIn })
    setOpen(true)
    return true
  }, [branded, signedIn])
  const close = useCallback(() => {
    noteOfferDismissed(FEATURE)
    trackHoney('honey_offer_dismissed', { deliverable: FEATURE })
    setOpen(false)
  }, [])
  return { open: open && !branded, show, close }
}

export function ReportOffer({ onClose, touch }: { onClose(): void; touch?: boolean }) {
  const { t, i18n } = useTranslation('measurement')
  const href = `${import.meta.env.BASE_URL}${pricingPath((i18n.language || 'en').slice(0, 2)).slice(1)}?role=team#plan-project`
  return (
    <div data-testid="measure-report-offer" className={['flex items-center gap-2', touch ? 'pb-2 pl-1 text-[12.5px]' : 'pb-1.5 pl-1.5 text-[11px]'].join(' ')}>
      <span className="flex-1 min-w-0 leading-snug text-[var(--text-dim)]">
        <span role="status" className="font-semibold text-[var(--ok)]">{t('export.reportReady')}.</span>{' '}
        {t('offer.logo')}{' '}
        <a href={href} target="_blank" rel="noopener" onClick={() => trackPaidIntent(FEATURE)} className="font-semibold text-[var(--accent-2)] underline-offset-2 hover:underline whitespace-nowrap">
          {t('offer.cta')}
        </a>
      </span>
      <button type="button" onClick={onClose} aria-label={t('offer.dismiss')} title={t('offer.dismiss')}
        className={['shrink-0 flex items-center justify-center rounded-[8px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]', touch ? 'w-10 h-10' : 'w-6 h-6'].join(' ')}>
        <CloseIcon size={touch ? 13 : 11} />
      </button>
    </div>
  )
}
