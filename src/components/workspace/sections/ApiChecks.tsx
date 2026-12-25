// The last files checked on the server, however they arrived.
import { paidApi, type ApiValidation } from '../../../lib/cloud/paid-client'
import { useTellSource } from '../Connected'
import { usePaidQuery, useRefreshWhile } from '../../../hooks/usePaidQuery'
import { DataList, Dot, Empty, Quiet, SectionLabel, Skeleton, scoreColor } from '../ui'
import { useTx, wsLocale, type Tx } from '../i18n'

export function checkState(v: Pick<ApiValidation, 'status' | 'passed'>, tx: Tx): { label: string; color: string } {
  if (v.status === 'done') return v.passed ? { label: tx('Passes'), color: 'var(--ok)' } : { label: tx('Does not pass'), color: 'var(--danger)' }
  if (v.status === 'invalid_file') return { label: tx('Could not be read'), color: 'var(--danger)' }
  if (v.status === 'failed') return { label: tx('Not checked, not charged'), color: 'var(--warn)' }
  if (v.status === 'waiting_for_file') return { label: tx('Waiting for the file'), color: 'var(--text-faint)' }
  return { label: tx('Being checked'), color: 'var(--text-faint)' }
}

export default function ApiChecks() {
  const tx = useTx()
  const q = usePaidQuery(() => paidApi.validations(), { validations: [] as ApiValidation[] })
  // Only when the whole part is off: an error of another kind is said beside the list.
  useTellSource(q.error?.code === 'service_disabled' ? 'error' : 'live', q.error)
  useRefreshWhile(q.source === 'live' && q.data.validations.some((v) => v.status === 'queued' || v.status === 'running'), q.reload)
  const when = (iso: string) => new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
  return (
    <section className="mb-8">
      <div className="flex items-center justify-between gap-3 mb-3 [&_h2]:mb-0">
        <SectionLabel>{tx('Last files checked')}</SectionLabel>
        <Quiet onClick={q.reload}>{tx('Refresh the list')}</Quiet>
      </div>
      {q.error && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{q.error.code === 'plan_required' ? tx('Your workspace plan does not include this yet.') : q.error.message ?? q.error.code}</p>}
      {q.source === 'loading' && <Skeleton />}
      {q.source === 'live' && (q.data.validations.length === 0
        ? <Empty title={tx('Nothing checked yet')} body={tx('Connect a folder or a pipeline and the results show up here.')} />
        : <DataList rows={q.data.validations} rowKey={(v) => v.id} primaryHeader={tx('File')}
            primary={(v) => <><p className="font-medium [overflow-wrap:anywhere]">{v.file_name}</p><p className="text-[12px] text-[var(--text-faint)]">{v.name} · {tx('revision {{n}}', { n: v.revision })} · {when(v.created_at)}</p></>}
            columns={[
              { key: 'state', header: tx('Result'), cell: (v) => { const s = checkState(v, tx); return <span className="inline-flex items-center gap-1.5 text-[12.5px]"><Dot color={s.color} />{s.label}</span> } },
              { key: 'score', header: tx('Score'), cell: (v) => v.score === null ? <span className="text-[12px] text-[var(--text-faint)]">—</span> : <span className="text-[12.5px] tabular-nums font-medium" style={{ color: scoreColor(v.score) }}>{v.score}</span> },
              { key: 'why', header: tx('Why'), wide: true, cell: (v) => <span className="text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{v.reason ?? v.failed_rules.slice(0, 3).map((r) => `${r.rule_id} (${r.count})`).join(', ')}</span> },
            ]} />)}
    </section>
  )
}
