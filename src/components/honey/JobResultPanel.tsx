// ─── Result of a "send to my team" job (T-412) ───────────────────────────────
// Success: share link with copy + open, and a way to "My deliverables".
// Failure: the typed action — sign in (only now, after the click), the Pro
// waitlist (limits / capacity / paused: never a dead end) or retry.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jobResultKey, sendsLeft, getQuota, type JobKind, type JobQuota, type JobResult } from '../../lib/honey/jobs-client'
import { trackHoney } from '../../lib/honey/events'
import { openAccountModal, useCloudAccountStore } from '../../stores/cloudAccountStore'
import { ProReserveBlock } from '../account/ProReserve'

export const DELIVERABLES_PATH = '/dashboard#deliverables'

/** Conversion has its own words where the shared ones speak of sending to a team. */
const CONVERT_KEYS = ['signIn', 'paused', 'upgrade', 'failed']
export function resultTextKey(result: JobResult, kind: JobKind): string {
  const key = jobResultKey(result)
  const name = key.replace(/^result\./, '')
  return kind === 'large_frag' && CONVERT_KEYS.includes(name) ? `convertResult.${name}` : key
}

/** The month is counted in UTC: said in UTC too, or in America it would start a day early. */
const monthDay = (at: number, lang: string): string => new Date(at).toLocaleDateString(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' })

const btn = 'h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center'

export function JobResultPanel({ result, kind, onRetry, onClose }: {
  result: JobResult
  kind: JobKind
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
        <p className="flex-1 min-w-0">{result.ok ? t('result.sent') : (kind !== 'large_frag' && result.reason === 'capacity' && result.message) || t(resultTextKey(result, kind) as 'result.sent', !result.ok && result.company ? { limit: result.company.limit, date: monthDay(result.company.resetsAt, i18n.language) } : undefined)}</p>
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
        {result.ok && <a href={DELIVERABLES_PATH} className={`${btn} border-[var(--border)] text-[var(--text-dim)]`}>{t('panel.mine')}</a>}
        {!result.ok && result.action === 'sign_in' && (
          <button type="button" onClick={openAccountModal} className={`${btn} border-[var(--accent)] text-[var(--accent-text)]`}>{t('panel.signIn')}</button>
        )}
        {!result.ok && result.action === 'retry' && (
          <button type="button" onClick={onRetry} className={`${btn} border-[var(--accent)] text-[var(--accent-text)]`}>{t('panel.retry')}</button>
        )}
      </div>
      {!result.ok && result.action === 'waitlist' && <ProReserveBlock surface="honey" />}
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
  const s = sendsLeft(q, kind), c = kind === 'large_frag' ? q.company : null
  if (!killed && !s && !c) return null
  const text = killed ? t('quota.paused') : c ? t('quota.company', { used: c.used, limit: c.limit }) : s!.left === 0 ? t('quota.none') : t('quota.left', { left: s!.left, limit: s!.limit })
  return <span data-testid="honey-quota" className="text-[10.5px] text-[var(--text-faint)] tabular-nums whitespace-nowrap">{text}</span>
}
