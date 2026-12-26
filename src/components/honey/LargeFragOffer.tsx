// ─── "Too big for this device? We convert it for you" (T-399) ─────────────────
// Uploads the IFC as a `large_frag` job, polls every 15 s while the tab is
// visible, and links to `/?frag=<shareId>` when the home runner is done.
// Failures reuse JobResultPanel (sign in / Pro waitlist / retry).

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { trackHoney } from '../../lib/honey/events'
import { getQuota, type JobResult } from '../../lib/honey/jobs-client'
import {
  LARGE_FREE_MAX_MB, LARGE_IDLE, LARGE_POLL_MS, fragOpenHref, isTooHeavy, largeOfferDecision, nextLargeState, pollLarge, sendLargeFrag, shouldPoll,
  type LargeOfferSource, type LargeState,
} from '../../lib/honey/large-frag'
import { JobResultPanel, DELIVERABLES_PATH, SendQuota } from './JobResultPanel'
import NotifyMeForm from '../pricing/NotifyMeForm'
import { trackServerProcessingInterest } from '../../lib/analytics'

const btn = 'h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center'

export default function LargeFragOffer({ file, source }: { file: File; source: LargeOfferSource }) {
  const { t, i18n } = useTranslation('honey-jobs')
  const getToken = useCloudAccountStore((s) => s.getToken)
  const signedIn = useCloudAccountStore((s) => s.status === 'signed-in')
  const email = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.email : null))
  const [state, setState] = useState<LargeState>(LARGE_IDLE)
  const [result, setResult] = useState<JobResult | null>(null)
  const sentAt = useRef(0)
  // A paid plan may send bigger files; the server says how big (quota).
  const [maxMb, setMaxMb] = useState(LARGE_FREE_MAX_MB)
  const overFree = file.size > LARGE_FREE_MAX_MB * 1_048_576
  useEffect(() => {
    if (!signedIn || !overFree) { setMaxMb(LARGE_FREE_MAX_MB); return }
    let live = true
    void getQuota({ getToken: getToken ?? null }).then((r) => { if (live && r.ok) setMaxMb(r.value.maxIfcMb) })
    return () => { live = false }
  }, [signedIn, overFree, getToken])
  const decision = largeOfferDecision({ sizeBytes: file.size, source, jobsEnabled: true, maxMb })
  const sizeMb = Math.round(file.size / 1_048_576)

  const shown = useRef(false)
  useEffect(() => {
    if (shown.current) return
    shown.current = true
    trackHoney('large_offer_shown', { source })
  }, [source])

  const send = useCallback(async () => {
    setResult(null)
    setState({ ...LARGE_IDLE, phase: 'sending' })
    const r = await sendLargeFrag(file, { getToken: getToken ?? null }, i18n.language)
    if (!r.ok) { setResult(r); setState(LARGE_IDLE); return }
    sentAt.current = Date.now()
    trackHoney('large_job_sent', { file_size_mb: sizeMb })
    setState(nextLargeState({ ...LARGE_IDLE, phase: 'queued', jobId: r.jobId }, { status: r.status, shareId: r.shareId }))
  }, [file, getToken, i18n.language, sizeMb])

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
      const next = await pollLarge(state, { getToken: getToken ?? null })
      if (!live) return
      if (next.phase === 'done' && state.phase !== 'done') trackHoney('large_job_ready', { ms: Date.now() - sentAt.current })
      if (next !== state) setState(next)
    }
    const h = setInterval(() => { void tick() }, LARGE_POLL_MS)
    return () => { live = false; clearInterval(h) }
  }, [polling, state, getToken])

  if (decision === 'waitlist') {
    return (
      <div data-testid="large-frag-offer" data-state="waitlist" className="flex flex-col gap-2 text-[12px] text-[var(--text-dim)]">
        <p>{t('large.overLimit', { name: file.name, size: sizeMb, max: maxMb })}</p>
        <NotifyMeForm
          source={`large_file:${sizeMb}`}
          label={t('large.waitlistLabel')}
          initialEmail={email}
          text={{ submit: t('large.waitlistSubmit'), thanks: t('large.waitlistThanks'), error: t('large.waitlistError') }}
          onDone={() => trackServerProcessingInterest({ file_size_mb: sizeMb, source, step: 'email_left' })}
        />
      </div>
    )
  }

  return (
    <div data-testid="large-frag-offer" data-state={state.phase} className="flex flex-col gap-2 text-[12px] text-[var(--text-dim)]">
      {state.phase === 'idle' && (
        <>
          <p>{t(signedIn ? 'large.offerSignedIn' : 'large.offer', { name: file.name, size: sizeMb, max: maxMb })}</p>
          <p className="text-[11px] text-[var(--text-faint)]" data-testid="large-upload-note">{t('large.uploadNote')}</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void send()} className={`${btn} border-[var(--accent)] text-[var(--accent)]`}>{t('large.convert')}</button>
            <SendQuota kind="large_frag" />
          </div>
        </>
      )}
      {state.phase === 'sending' && <p role="status">{t('large.uploading')}</p>}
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
      {result && <JobResultPanel result={result} kind="large_frag" onRetry={() => void send()} onClose={() => setResult(null)} />}
    </div>
  )
}
