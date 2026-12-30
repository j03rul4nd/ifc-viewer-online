// ─── Result of a "send to my team" job (T-412) ───────────────────────────────
// Success: share link with copy + open, and a way to "My deliverables".
// Failure: the typed action — sign in (only now, after the click), the Pro
// waitlist (limits / capacity / paused: never a dead end) or retry.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jobResultKey, sendsLeft, getQuota, type JobKind, type JobQuota, type JobResult } from '../../lib/honey/jobs-client'
import { nextMonthUtc } from '../../lib/honey/large-frag'
import { trackHoney } from '../../lib/honey/events'
import { PRO_CONVERT_PER_MONTH } from '../../lib/plans/conversion-limits'
import { openAccountModal, useCloudAccountStore } from '../../stores/cloudAccountStore'
import { ProReserveBlock } from '../account/ProReserve'

export const DELIVERABLES_PATH = '/dashboard#deliverables'

/** Conversion has its own words where the shared ones speak of sending to a team. */
const CONVERT_KEYS = ['signIn', 'paused', 'upgrade', 'failed']
export function resultTextKey(result: JobResult, kind: JobKind, paid = false): string {
  // Conversion: a paying customer is told to come back later, never to join a waitlist.
  if (paid && kind === 'large_frag' && !result.ok && (result.reason === 'capacity' || result.reason === 'paused')) return 'convertResult.laterPaid'
  const key = jobResultKey(result)
  const name = key.replace(/^result\./, '')
  return kind === 'large_frag' && CONVERT_KEYS.includes(name) ? `convertResult.${name}` : key
}

const btn = 'h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center'

/** What the texts may say: a limit and when it starts again, as the user's language writes dates. */
export function resultTextParams(result: JobResult, lang: string): Record<string, string | number> {
  if (result.ok) return {}
  if (result.reason === 'daily_cap' || result.reason === 'uploads_open') {
    // The day ends at midnight UTC: say it in the reader's own time.
    const at = result.resetsAt ?? Math.ceil((Date.now() + 1) / 86_400_000) * 86_400_000
    return { limit: result.limit ?? (result.reason === 'daily_cap' ? 10 : 2), date: new Date(at).toLocaleString(lang, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }
  }
  if (result.reason === 'storage_full') {
    const mb = (b = 0): number => Math.round(b / 1_048_576)
    return { used: mb(result.usedBytes), limit: mb(result.limitBytes) }
  }
  if (result.reason !== 'monthly_cap') return {}
  return {
    limit: result.limit ?? PRO_CONVERT_PER_MONTH,
    date: new Date(result.resetsAt ?? nextMonthUtc()).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }),
  }
}

export function JobResultPanel({ result, kind, paid = false, onRetry, onClose }: {
  result: JobResult
  kind: JobKind
  /** The account has a paid plan: no waitlist and no Pro offer. */
  paid?: boolean
  onRetry: () => void
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('honey-jobs')
  const [copied, setCopied] = useState(false)

  const copy = async (url: string): Promise<void> => {
    try { await navigator.clipboard.writeText(url); setCopied(true); trackHoney('honey_link_copied', { kind }) } catch { /* clipboard blocked: the link stays visible */ }
  }

  return (
    <div data-testid="honey-job-result" data-state={result.ok ? 'success' : result.action}
      role={result.ok ? 'status' : 'alert'}
      className="mt-2 flex flex-col gap-2 p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--text)]">
      <div className="flex items-start gap-2">
        <p className="flex-1 min-w-0">{result.ok ? t('result.sent') : (kind !== 'large_frag' && result.reason === 'capacity' && result.message) || t(resultTextKey(result, kind, paid) as 'result.sent', resultTextParams(result, i18n.language))}</p>
        <button type="button" onClick={onClose} aria-label={t('panel.close')} title={t('panel.close')} className="text-[var(--text-faint)] hover:text-[var(--text)]">✕</button>
      </div>
      {result.ok && result.shareUrl && (
        <>
          <input readOnly value={result.shareUrl} aria-label={t('panel.copy')} onFocus={(e) => e.currentTarget.select()}
            className="h-7 px-2 rounded-md border border-[var(--border)] bg-transparent text-[var(--text-dim)] font-mono text-[10.5px]" />
          {result.expiresAt && <p className="text-[var(--text-faint)]">{t('panel.expires', { date: new Date(result.expiresAt).toLocaleDateString(i18n.language) })}</p>}
        </>
      )}
      <div className="flex flex-wrap gap-1.5">
        {result.ok && result.shareUrl && (
          <>
            <button type="button" onClick={() => void copy(result.shareUrl!)} className={`${btn} border-[var(--accent)] text-[var(--accent-text)]`}>{copied ? t('panel.copied') : t('panel.copy')}</button>
            <a href={result.shareUrl} target="_blank" rel="noopener noreferrer" className={`${btn} border-[var(--border)] text-[var(--text-dim)]`}>{t('panel.open')}</a>
          </>
        )}
        {(result.ok || result.reason === 'storage_full' || result.reason === 'uploads_open') && <a href={DELIVERABLES_PATH} className={`${btn} border-[var(--border)] text-[var(--text-dim)]`}>{t('panel.mine')}</a>}
        {!result.ok && result.action === 'sign_in' && (
          <button type="button" onClick={openAccountModal} className={`${btn} border-[var(--accent)] text-[var(--accent-text)]`}>{t('panel.signIn')}</button>
        )}
        {!result.ok && (result.action === 'retry' || (paid && result.action === 'waitlist')) && (
          <button type="button" onClick={onRetry} className={`${btn} border-[var(--accent)] text-[var(--accent-text)]`}>{t('panel.retry')}</button>
        )}
      </div>
      {!result.ok && result.action === 'waitlist' && !paid && <ProReserveBlock surface="honey" />}
    </div>
  )
}

/** "2 of 3 sends left" next to a send button. Signed-in only; silent on errors. */
export function SendQuota({ kind, refreshKey = 0 }: { kind: JobKind; refreshKey?: number }) {
  const { t } = useTranslation('honey-jobs')
  const status = useCloudAccountStore((s) => s.status)
  const getToken = useCloudAccountStore((s) => s.getToken)
  const [q, setQ] = useState<JobQuota | null>(null)
  useEffect(() => {
    if (status !== 'signed-in' || !getToken) { setQ(null); return }
    let live = true
    void getQuota({ getToken }).then((r) => { if (live) setQ(r.ok ? r.value : null) })
    return () => { live = false }
  }, [status, getToken, refreshKey])
  if (!q) return null
  const killed = q.killed.all || (kind === 'honey_compare' ? q.killed.compare : kind === 'large_frag' ? q.killed.frag : q.killed.fix)
  const s = sendsLeft(q, kind)
  if (!killed && !s) return null
  const text = killed ? t('quota.paused') : s!.left === 0 ? t('quota.none') : t('quota.left', { left: s!.left, limit: s!.limit })
  return <span data-testid="honey-quota" className="text-[10.5px] text-[var(--text-faint)] tabular-nums whitespace-nowrap">{text}</span>
}
