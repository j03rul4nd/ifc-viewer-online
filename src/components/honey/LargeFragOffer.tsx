// ─── "Too big for this device? We convert it for you" (T-399, T-503) ──────────
// What it offers depends on the size, the plan and whether Pro is on sale
// (conversionOffer). Converting uploads the IFC as a `large_frag` job, polls
// every 15 s while the tab is visible, and links to `/?frag=<shareId>` when the
// home runner is done. Failures reuse JobResultPanel (sign in / waitlist / retry).

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { openAccountModal, useCloudAccountStore } from '../../stores/cloudAccountStore'
import { proGoUrl } from '../../lib/billing/billing-paths'
import { trackHoney } from '../../lib/honey/events'
import { closeNotice, takeNoticeTurn } from '../../lib/honey/offer-gate'
import type { JobResult } from '../../lib/honey/jobs-client'
import {
  LARGE_IDLE, LARGE_POLL_MS, conversionOffer, fragOpenHref, isTooHeavy, monthUsedUp, nextLargeState, pollLarge, sendLargeFrag, shouldPoll, sizeBand,
  type LargeOfferSource, type LargeState,
} from '../../lib/honey/large-frag'
import { FREE_CONVERT_MAX_MB, PRO_CONVERT_MAX_MB, PRO_CONVERT_PER_MONTH, proConversionLive } from '../../lib/plans/conversion-limits'
import { PRICES, formatEur } from '../../lib/pricing/plans'
import { JobResultPanel, DELIVERABLES_PATH, SendQuota, resultTextParams } from './JobResultPanel'
import { useConversionAccess } from './useConversionAccess'
import NotifyMeForm from '../pricing/NotifyMeForm'
import { trackPaidNotice, trackServerProcessingInterest } from '../../lib/analytics'

const btn = 'min-h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center'
const main = `${btn} border-[var(--accent)] text-[var(--accent)]`
const quiet = `${btn} border-[var(--border)] text-[var(--text-dim)]`
const small = 'text-[11px] text-[var(--text-faint)]'
/** The session as it is when a request goes out, not as it was when the upload began. */
const getToken = async (): Promise<string | null> => (await useCloudAccountStore.getState().getToken?.()) ?? null

export default function LargeFragOffer({ file, source }: { file: File; source: LargeOfferSource }) {
  const { t, i18n } = useTranslation('honey-jobs')
  const signedIn = useCloudAccountStore((s) => s.status === 'signed-in')
  const userId = useCloudAccountStore((s) => s.userId)
  const email = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.email : null))
  const [state, setState] = useState<LargeState>(LARGE_IDLE)
  const [result, setResult] = useState<JobResult | null>(null)
  // The last no of the server about what is left, and whose it was. It outlives the notice.
  const [refusal, setRefusal] = useState<{ user: string | null; result: JobResult } | null>(null)
  const [percent, setPercent] = useState(0)
  const [retrying, setRetrying] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [buying, setBuying] = useState(false)
  const [askedPaid, setAskedPaid] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const sentAt = useRef(0)
  const billing = proConversionLive()
  const band = sizeBand(file.size)
  const access = useConversionAccess(buying)
  const { check } = access
  const refused = refusal && refusal.user === userId ? refusal.result : null
  const noneLeft = !!refused && !refused.ok && refused.reason === 'upgrade' && refused.maxBytes === undefined
  const offer = conversionOffer({ sizeBytes: file.size, billing, paid: access.paid, quota: access.quota, refused: noneLeft })
  const month = monthUsedUp(access.quota, refused)
  // The plan's own limit, when the server says it takes more than the free one.
  const overFree = band === '150-600' || (access.quota?.maxBytes?.frag ?? 0) > FREE_CONVERT_MAX_MB * 1_048_576
  const sizeMb = Math.round(file.size / 1_048_576)
  const values = {
    name: file.name, size: sizeMb, free: FREE_CONVERT_MAX_MB, max: PRO_CONVERT_MAX_MB, perMonth: PRO_CONVERT_PER_MONTH,
    price: formatEur(PRICES.pro.monthly, i18n.language || 'en'),
  }

  const shown = useRef(false)
  useEffect(() => {
    if (shown.current) return
    shown.current = true
    trackHoney('large_offer_shown', { source })
    // An answer to a file that does not open: always there, and nothing else is offered this session.
    takeNoticeTurn('large_file')
  }, [source])
  const plan = access.paid ? 'pro' as const : signedIn ? 'free' as const : 'anonymous' as const
  const counted = useRef(false)
  useEffect(() => {
    if (counted.current || !access.known) return
    counted.current = true
    trackHoney('large_file_offer_shown', { band, plan, billing })
  }, [access.known, band, plan, billing])

  const notice = (action: 'shown' | 'clicked') => {
    if (plan !== 'pro') trackPaidNotice(action, { moment: 'large_file', billing, plan })
  }
  // Converting for free is not a paid notice; offering Pro is.
  const sells = state.phase === 'idle' && access.known && (offer === 'buy' || offer === 'soon')
  const offered = useRef(false)
  useEffect(() => {
    if (!sells || offered.current) return
    offered.current = true
    notice('shown')
  }, [sells]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(async () => {
    setResult(null); setPercent(0); setRetrying(false); setCanceling(false)
    setState({ ...LARGE_IDLE, phase: 'sending' })
    const ctl = new AbortController()
    abort.current = ctl
    const r = await sendLargeFrag(file, { getToken }, i18n.language, {
      signal: ctl.signal,
      onPercent: (p) => { setPercent(p); if (p > 0) setRetrying(false) },
      onRetry: () => setRetrying(true),
    })
    if (!r.ok) {
      setState(LARGE_IDLE)
      // The used-up month has its own notice, in place of the offer.
      setResult(r.reason === 'canceled' || r.reason === 'monthly_cap' ? null : r)
      if (r.reason === 'monthly_cap' || r.reason === 'upgrade') setRefusal({ user: useCloudAccountStore.getState().userId, result: r })
      // Over this account's limit after all: ask again, and offer what applies now.
      if (r.reason === 'upgrade' && r.maxBytes !== undefined) void check()
      return
    }
    sentAt.current = Date.now()
    trackHoney('large_job_sent', { file_size_mb: sizeMb })
    setState(nextLargeState({ ...LARGE_IDLE, phase: 'queued', jobId: r.jobId }, { status: r.status, shareId: r.shareId }))
  }, [file, i18n.language, sizeMb, check])

  // Poll while waiting and visible; re-check at once when the tab comes back.
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden')
  useEffect(() => {
    const on = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  const polling = shouldPoll(state, visible)
  useEffect(() => {
    if (!polling) return
    let live = true
    const tick = async () => {
      const next = await pollLarge(state, { getToken })
      if (!live) return
      if (next.phase === 'done' && state.phase !== 'done') trackHoney('large_job_ready', { ms: Date.now() - sentAt.current })
      if (next !== state) setState(next)
    }
    const h = setInterval(() => { void tick() }, LARGE_POLL_MS)
    return () => { live = false; clearInterval(h) }
  }, [polling, state])

  const emailForm = (label: string) => (
    <NotifyMeForm
      source={`large_file:${sizeMb}`}
      label={label}
      initialEmail={email}
      text={{ submit: t('large.waitlistSubmit'), thanks: t('large.waitlistThanks'), error: t('large.waitlistError') }}
      onDone={() => { closeNotice(); trackServerProcessingInterest({ file_size_mb: sizeMb, source, step: 'email_left' }) }}
    />
  )
  const box = 'flex flex-col gap-2 text-[12px] text-[var(--text-dim)]'

  if (state.phase === 'idle' && band === '150-600' && !access.known) {
    return <div data-testid="large-frag-offer" data-state="checking" className={box}><p role="status">{t('large.checking')}</p></div>
  }

  if (state.phase === 'idle' && offer === 'buy') {
    return (
      <div data-testid="large-frag-offer" data-state="buy" className={box}>
        <p role={noneLeft ? 'status' : undefined}>{t(band === '<=150' ? 'large.buyMore' : 'large.buy', values)}</p>
        <div className="flex flex-wrap items-center gap-2">
          {/* A new tab: this one keeps the notice and the chosen file. */}
          <a href={proGoUrl('month', i18n.language || 'en', 'large_file')} target="_blank" rel="noopener nofollow" data-testid="large-buy" className={main}
            onClick={() => { setBuying(true); setResult(null); notice('clicked') }}>{t('large.buyCta')}</a>
          {buying && signedIn && (
            <button type="button" disabled={access.checking} className={quiet}
              onClick={() => { void check().then(() => setAskedPaid(true)) }}>{t('large.buyCheck')}</button>
          )}
          {buying && !signedIn && <button type="button" className={quiet} onClick={openAccountModal}>{t('panel.signIn')}</button>}
        </div>
        <p className={small}>{t(buying && !signedIn ? 'large.buySignIn' : 'large.buyNote')}</p>
        {askedPaid && !access.checking && <p role="status">{t('large.buyPending')}</p>}
      </div>
    )
  }

  if (state.phase === 'idle' && offer !== 'convert') {
    return (
      <div data-testid="large-frag-offer" data-state={offer} className={box}>
        <p>{t(offer === 'soon' ? 'large.soon' : offer === 'too_big' ? (source === 'precheck' ? 'large.tooBigPrecheck' : 'large.tooBig') : 'large.overLimit', values)}</p>
        {emailForm(t(offer === 'too_big' ? 'large.tooBigEmail' : 'large.waitlistLabel'))}
      </div>
    )
  }

  if (state.phase === 'idle' && month) {
    return (
      <div data-testid="large-frag-offer" data-state="month_used" className={box}>
        <p role="status">{t(month.company ? 'convertResult.monthlyCapCompany' : 'convertResult.monthlyCap', resultTextParams({ ok: false, reason: 'monthly_cap', action: 'none', ...month }, i18n.language))}</p>
      </div>
    )
  }

  // The jobs server still has the free limit for someone who has just paid.
  const syncing = result && !result.ok && result.reason === 'upgrade' && access.paid
  return (
    <div data-testid="large-frag-offer" data-state={state.phase} className={box}>
      {state.phase === 'idle' && (
        <>
          <p>{t(buying ? 'large.unlocked' : overFree ? 'large.offerPro' : signedIn ? 'large.offerSignedIn' : 'large.offer', values)}</p>
          <p className={small} data-testid="large-upload-note">{t('large.uploadNote')}</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void send()} className={main}>{t('large.convert')}</button>
            <SendQuota kind="large_frag" />
          </div>
        </>
      )}
      {state.phase === 'sending' && (
        <>
          <p role="status">{t(retrying ? 'large.retrying' : 'large.uploading')}</p>
          <div className="flex items-center gap-2">
            <div role="progressbar" aria-label={t('large.uploading')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
              className="flex-1 h-1.5 rounded-full overflow-hidden bg-[var(--border)]">
              <div className="h-full bg-[var(--accent)]" style={{ width: `${percent}%` }} />
            </div>
            <span className="tabular-nums whitespace-nowrap" data-testid="large-percent">{percent} %</span>
            <button type="button" disabled={canceling} className={quiet}
              onClick={() => { setCanceling(true); abort.current?.abort() }}>{t('large.cancel')}</button>
          </div>
          <p className={small}>{t('large.keepOpen')}</p>
        </>
      )}
      {(state.phase === 'queued' || state.phase === 'running') && (
        <p role="status">{t(state.phase === 'queued' ? 'large.queued' : 'large.running')} <span className="text-[var(--text-faint)]">{t('large.emailHint')}</span></p>
      )}
      {state.phase === 'done' && state.shareId && (
        <div role="status" className="flex items-center gap-2">
          <span>{t('large.ready')}</span>
          <a href={fragOpenHref(state.shareId)} className={`${btn} border-[var(--accent)] text-[var(--accent)]`}>{t('large.open')}</a>
        </div>
      )}
      {state.phase === 'failed' && <p role="alert">{isTooHeavy(state.errorKind) ? <>{t('large.tooHeavy')}{state.counted && <> {t('large.counted')}</>}</> : t('large.failed')}</p>}
      {state.phase !== 'idle' && state.phase !== 'sending' && (
        <a href={DELIVERABLES_PATH} className="text-[11px] text-[var(--text-faint)] hover:text-[var(--text)] underline-offset-2 hover:underline">{t('panel.mine')}</a>
      )}
      {syncing ? (
        <div role="alert" data-testid="large-syncing" className="flex flex-col items-start gap-2">
          <p>{t('convertResult.syncing')}</p>
          <button type="button" onClick={() => void send()} className={main}>{t('panel.retry')}</button>
        </div>
      ) : result && <JobResultPanel result={result} kind="large_frag" paid={access.paid} onRetry={() => void send()} onClose={() => setResult(null)} />}
    </div>
  )
}
