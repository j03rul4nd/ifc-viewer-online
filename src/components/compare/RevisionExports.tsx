// PDF / XLSX / BCF of a revision comparison (T4 builders, wired here). Exports
// what the list shows (filters applied) with the review states set by the user.
// PDF and XLSX carry the Pro flag of REVISION_REPORT_PLAN as a label only: no
// gate yet. Captures first, download after (a background tab stops drawing).
import { loadBrandLogo } from '../../lib/brand/brand-logo'
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../../lib/viewer'
import type { RevisionChange, RevisionDiff } from '../../lib/compare/revision-types'
import type { ReviewState } from '../../lib/compare/revision-view'
import { downloadBlob, stamp } from './ui'
import { useRevisionStore } from './revisionStore'
import { hasProjects } from '../../lib/workspace/together-url'
import { useRevisionText } from './useRevisionText'
import { trackRcExport } from '../../lib/analytics'
import { jobsEnabled, sendJob, type JobResult } from '../../lib/honey/jobs-client'
import { JobResultPanel, SendQuota } from '../honey/JobResultPanel'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

type Kind = 'pdf' | 'xlsx' | 'bcf' | 'send'

export default function RevisionExports({ viewerApiRef, rows, reviews, onDone }: {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  rows: RevisionChange[]
  reviews: ReadonlyMap<string, ReviewState>
  /** Called after captures moved the camera / isolation, so the workspace repaints. */
  onDone: () => void
}) {
  const { t, phrase, className } = useRevisionText()
  const { t: tc, i18n } = useTranslation('compare')
  const [busy, setBusy] = useState<Kind | null>(null)
  const [progress, setProgress] = useState('')
  const [sent, setSent] = useState<JobResult | null>(null)
  const [quotaKey, setQuotaKey] = useState(0)
  const { t: tj } = useTranslation('honey-jobs')

  const run = async (kind: Kind): Promise<void> => {
    const s = useRevisionStore.getState()
    if (!s.diff || busy) return
    setBusy(kind)
    if (kind === 'send') setSent(null)
    if (kind !== 'send') trackRcExport({ format: kind })
    try {
      const [rr, cc, bcf] = await Promise.all([
        import('../../lib/compare/report-revision'),
        import('../../lib/compare/capture-change'),
        import('../../lib/compare/bcf-sync'),
      ])
      const changes = rows.map((c) => ({ ...c, review: reviews.get(c.globalId) ?? 'pending' }))
      const diff: RevisionDiff = { ...s.diff, changes }
      const base = rr.revisionReportText(tc as never, i18n.language)
      // One wording everywhere: the report says what the screen says
      // ("Nuevo: Viga", "Movido 120 mm al oeste"), never "IFCBEAM" or "W".
      const text = { ...base, sentence: phrase }
      const shown: RevisionDiff = {
        ...diff,
        changes: diff.changes.map((c) => ({
          ...c,
          ifcClass: className(c.ifcClass),
          delta: c.delta?.direction ? { ...c.delta, direction: (t as unknown as (key: string) => string)(`rc.dir.${c.delta.direction}`) } : c.delta,
        })),
      }
      const name = `${stamp()}_revision`
      if (kind === 'xlsx') {
        downloadBlob(new Blob([await rr.revisionToXlsx(shown, text)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${name}.xlsx`)
        return
      }
      const v = viewerApiRef.current
      let caps: Record<string, import('../../lib/compare/capture-change').ChangeCapture> = {}
      if (v) {
        const resolve = cc.resolverFromDiff(diff, (file, side) => (side === 'base' ? s.a.modelIds[file] : s.b.modelIds[file]) ?? null)
        caps = await cc.createChangeCapturer(v as never, resolve).captureAll(
          rr.orderedChanges(diff).map((c) => c.globalId),
          (done, total) => setProgress(t('rc.export.working', { done, total })),
        )
        onDone()
      }
      const pdfBlob = async () => new Blob([await rr.revisionToPdf(shown, cc.captureImages(caps), text, { brandLogo: loadBrandLogo() })], { type: 'application/pdf' })
      const bcfBlob = () => new Blob([bcf.revisionChangesToBcfZip(diff, { author: 'IFC Viewer Online', sentence: phrase }, caps).bytes], { type: 'application/zip' })
      if (kind === 'pdf') {
        downloadBlob(await pdfBlob(), `${name}.pdf`)
      } else if (kind === 'bcf') {
        downloadBlob(bcfBlob(), `${name}.bcfzip`)
      } else {
        // Same bytes the downloads produce, handed to cf-jobs for delivery.
        const r = await sendJob('honey_compare', [
          { role: 'pdf', name: `${name}.pdf`, type: 'application/pdf', data: await pdfBlob() },
          { role: 'bcf', name: `${name}.bcfzip`, type: 'application/zip', data: bcfBlob() },
          { role: 'diff_json', name: `${name}.json`, type: 'application/json', data: new Blob([JSON.stringify(diff)], { type: 'application/json' }) },
        ], { locale: i18n.language, summary: { changes: diff.changes.length } }, {
          getToken: useCloudAccountStore.getState().getToken, deliverable: 'revision_report',
        })
        setSent(r); setQuotaKey((k) => k + 1)
      }
    } catch (err) {
      const { toast } = await import('../../stores/toastStore')
      toast(t('rc.export.failed', { message: err instanceof Error ? err.message : String(err) }), 'error')
    } finally {
      setBusy(null); setProgress('')
    }
  }

  return (
    <div className="flex flex-col items-end">
    <div className="flex items-center gap-1" data-testid="rc-export-slot" data-tour="rc-exports">
      {(['pdf', 'xlsx', 'bcf'] as const).map((k) => (
        <button
          key={k} type="button" onClick={() => void run(k)} disabled={!!busy || !rows.length} data-testid={`rc-export-${k}`}
          title={busy === k ? progress : t(`rc.export.${k}Hint`)}
          className="h-8 px-2.5 rounded-md border border-[var(--border)] text-[11px] text-[var(--text-dim)] hover:text-[var(--text)] disabled:opacity-50 inline-flex items-center gap-1"
        >
          {busy === k ? '…' : t(`rc.export.${k}`)}
          {k !== 'bcf' && !hasProjects() && <span className="px-1 rounded text-[9px] font-semibold border border-[var(--accent)] text-[var(--accent-text)]">{t('rc.export.pro')}</span>}
        </button>
      ))}
      {jobsEnabled() && (
        <button
          type="button" onClick={() => void run('send')} disabled={!!busy || !rows.length} data-testid="rc-export-send"
          className="h-8 px-2.5 rounded-md border border-[var(--accent)] text-[11px] text-[var(--accent-text)] hover:brightness-110 disabled:opacity-50"
        >
          {busy === 'send' ? tj('sending') : tj('sendReport')}
        </button>
      )}
      {jobsEnabled() && <SendQuota kind="honey_compare" refreshKey={quotaKey} />}
      {busy && <span className="text-[10.5px] text-[var(--text-faint)] tabular-nums whitespace-nowrap">{progress}</span>}
    </div>
    {jobsEnabled() && !sent && rows.length > 0 && <p className="mt-1 max-w-[360px] text-right text-[10.5px] text-[var(--text-faint)]" data-testid="rc-upload-note">{tj('uploadNote')}</p>}
    {sent && (
      <div className="w-full max-w-[360px]">
        <JobResultPanel result={sent} kind="honey_compare" onRetry={() => { setSent(null); void run('send') }} onClose={() => setSent(null)} />
      </div>
    )}
    </div>
  )
}
