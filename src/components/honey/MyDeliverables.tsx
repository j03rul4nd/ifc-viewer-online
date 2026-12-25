// ─── My deliverables (T-412) ─────────────────────────────────────────────────
// What the user sent through cf-jobs: GET /v1/jobs, copy link, revoke with a
// confirm (DELETE /v1/jobs/:id). Hidden when VITE_JOBS_URL is unset.

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cancelUpload, jobsEnabled, listJobs, revokeJob, type JobSummary } from '../../lib/honey/jobs-client'
import { isTooHeavy } from '../../lib/honey/large-frag'
import { trackHoney } from '../../lib/honey/events'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

type Load = { phase: 'loading' } | { phase: 'ready'; jobs: JobSummary[] } | { phase: 'error' } | { phase: 'signin' }
const KIND: Record<string, 'kind.compare' | 'kind.fix' | 'kind.frag'> = { honey_compare: 'kind.compare', honey_fix_report: 'kind.fix', large_frag: 'kind.frag' }
const btn = 'h-7 px-2.5 rounded-md border text-[11.5px] font-medium inline-flex items-center border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'

export default function MyDeliverables({ now = Date.now }: { now?: () => number } = {}) {
  const { t, i18n } = useTranslation('honey-jobs')
  const status = useCloudAccountStore((s) => s.status)
  const getToken = useCloudAccountStore((s) => s.getToken)
  const [load, setLoad] = useState<Load>({ phase: 'loading' })
  const [copied, setCopied] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (status !== 'signed-in' || !getToken) { setLoad({ phase: 'signin' }); return }
    const r = await listJobs({ getToken })
    setLoad(r.ok ? { phase: 'ready', jobs: r.value } : r.reason === 'sign_in' ? { phase: 'signin' } : { phase: 'error' })
  }, [status, getToken])
  useEffect(() => { void refresh() }, [refresh])
  // Arrived from the success panel's link: bring the list into view once it is there.
  useEffect(() => {
    if (load.phase !== 'loading' && typeof location !== 'undefined' && location.hash === '#deliverables') document.getElementById('deliverables')?.scrollIntoView?.({ block: 'start' })
  }, [load.phase])

  if (!jobsEnabled()) return null
  const date = (ms: number) => new Date(ms).toLocaleDateString(i18n.language)

  const copy = async (j: JobSummary) => {
    try { await navigator.clipboard.writeText(j.shareUrl!); setCopied(j.id); trackHoney('honey_link_copied', { kind: j.kind }) } catch { /* ignore */ }
  }
  const revoke = async (j: JobSummary) => {
    if (!window.confirm(t('list.revokeConfirm'))) return
    setBusy(j.id)
    const r = await (j.status === 'uploading' ? cancelUpload : revokeJob)(j.id, { getToken })
    setBusy(null)
    if (r.ok) {
      trackHoney('honey_revoked', { kind: j.kind })
      const { toast } = await import('../../stores/toastStore')
      toast(t('list.revoked'), 'success')
      void refresh()
    } else setLoad({ phase: 'error' })
  }
  const size = (j: JobSummary): string => {
    const mb = j.files.reduce((s, f) => s + f.bytes, 0) / 1_048_576
    return `${mb.toLocaleString(i18n.language, { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`
  }
  const statusLabel = (j: JobSummary): string | null => {
    if (j.status === 'revoked') return t('status.revoked')
    if (j.status === 'failed') return t('status.failed')
    if (j.status === 'uploading') return t('status.uploading')
    if (j.status !== 'done') return t('status.pending')
    if (j.expiresAt && j.expiresAt < now()) return t('status.expired')
    return null
  }

  return (
    <section id="deliverables" data-testid="my-deliverables" className="rounded-lg border p-5 scroll-mt-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }} aria-labelledby="dash-deliv-h">
      <h2 id="dash-deliv-h" className="text-[15px] font-semibold">{t('list.title')}</h2>
      <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-dim)' }}>{t('list.body')}</p>
      <div className="mt-3 text-[13px]">
        {load.phase === 'loading' && <p style={{ color: 'var(--text-faint)' }} aria-live="polite">{t('list.loading')}</p>}
        {load.phase === 'signin' && <p style={{ color: 'var(--text-dim)' }}>{t('list.signIn')}</p>}
        {load.phase === 'error' && <p role="alert" style={{ color: 'var(--warn)' }}>{t('list.error')}</p>}
        {load.phase === 'ready' && load.jobs.length === 0 && <p style={{ color: 'var(--text-dim)' }}>{t('list.empty')}</p>}
        {load.phase === 'ready' && load.jobs.length > 0 && (
          <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {load.jobs.map((j) => {
              const label = statusLabel(j)
              const live = !label && !!j.shareUrl
              return (
                <li key={j.id} data-testid="deliverable-row" className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex-1 min-w-[180px]">
                    <p className="font-medium">{t(KIND[j.kind] ?? 'kind.other')}{label && <span className="ml-2 text-[11px] font-normal" style={{ color: 'var(--text-faint)' }}>{label}</span>}</p>
                    <p className="text-[11.5px] tabular-nums" style={{ color: 'var(--text-faint)' }}>
                      {t('list.sent', { date: date(j.createdAt) })}
                      {live && <> · {size(j)}</>}
                      {j.expiresAt && live && <> · {t('list.expires', { date: date(j.expiresAt) })}</>}
                      {j.opens != null && <> · {t('list.opens', { count: j.opens })}</>}
                    </p>
                    {j.status === 'failed' && isTooHeavy(j.errorKind) && (
                      <p className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>{t('large.tooHeavy')}{j.counted && <> {t('large.counted')}</>}</p>
                    )}
                  </div>
                  {j.status === 'uploading' && (
                    <button type="button" onClick={() => void revoke(j)} disabled={busy === j.id} className={`${btn} disabled:opacity-50`}>{t('list.revoke')}</button>
                  )}
                  {live && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void copy(j)} className={btn}>{copied === j.id ? t('panel.copied') : t('panel.copy')}</button>
                      <a href={j.shareUrl!} target="_blank" rel="noopener noreferrer" className={btn}>{t('panel.open')}</a>
                      <button type="button" onClick={() => void revoke(j)} disabled={busy === j.id} className={`${btn} disabled:opacity-50`}>{t('list.revoke')}</button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
