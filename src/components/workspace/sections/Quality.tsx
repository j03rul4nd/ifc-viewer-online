import { useEffect, useMemo, useState } from 'react'
import type { SectionProps } from '../registry'
import { paidApi, type ApiVersion } from '../../../lib/cloud/paid-client'
import { usePaidQuery } from '../../../hooks/usePaidQuery'
import { Head, SettingGroup, SettingRow, Toggle, inputClass, DataList, Primary, Quiet, Dot, scoreColor } from '../ui'
import { SoonBanner } from '../Soon'
import { SAMPLE_API_AUDIT, SAMPLE_STANDARD, SAMPLE_VERSIONS } from '../api-samples'
import { useTx } from '../i18n'
import { auditCsv } from './audit-csv'
import RealGate from './quality/RealGate'
import { showsSamples } from '../sample-data'
import Nothing from './round/Nothing'
import { useRoundOn } from './round/on'
import { useR } from './round/strings'
import { useOwnProjects } from '../../../lib/workspace/projects/store'

const STATES: Record<ApiVersion['state'], [string, string]> = {
  wip: ['Work in progress', 'var(--text-faint)'], shared: ['Shared', 'var(--info)'],
  published: ['Published', 'var(--ok)'], archived: ['Archived', 'var(--text-faint)'],
}
const REASONS: Record<string, string> = {
  not_validated: 'Not validated on the server yet',
  below_min_score: 'Score below the house minimum',
  failed_specs: 'IDS specifications fail',
  needs_review: 'Needs a reviewer approval',
  rejected_by_reviewer: 'A reviewer rejected it',
}

/** T1 quality gate · T2 house standard · T5 ISO 19650 states · T8 audit log. */
export default function Quality({ data }: SectionProps) {
  const tx = useTx(), round = useRoundOn(), r2 = useR()
  const versions = usePaidQuery(() => paidApi.versions(), SAMPLE_VERSIONS)
  const standard = usePaidQuery(() => paidApi.standard(), SAMPLE_STANDARD)
  const audit = usePaidQuery(() => paidApi.audit(), SAMPLE_API_AUDIT)
  const live = versions.source === 'live'
  const own = useOwnProjects()
  const [std, setStd] = useState(standard.data.standard)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null)
  useEffect(() => setStd(standard.data.standard), [standard.data])
  const [auditType, setAuditType] = useState('')
  const auditTypes = useMemo(() => [...new Set(audit.data.events.map((a) => a.type))].sort(), [audit.data])
  const auditRows = useMemo(() => auditType ? audit.data.events.filter((a) => a.type === auditType) : audit.data.events, [audit.data, auditType])
  function exportAudit() {
    const url = URL.createObjectURL(new Blob([auditCsv(auditRows)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `audit-log${auditType ? `-${auditType}` : ''}.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const refresh = () => { versions.reload(); audit.reload() }
  async function saveStandard() {
    const r = await paidApi.saveStandard(std)
    setMsg(r.ok ? { tone: 'ok', text: tx('House standard saved.') } : { tone: 'danger', text: r.error.message ?? r.error.code })
    if (r.ok) { standard.reload(); audit.reload() }
  }
  async function act(v: ApiVersion, kind: 'approve' | 'publish' | 'share') {
    const r = kind === 'approve' ? await paidApi.review(v.id, 'approve') : await paidApi.moveVersion(v.id, kind === 'publish' ? 'published' : 'shared')
    if (r.ok) setMsg({ tone: 'ok', text: kind === 'approve' ? tx('Approved.') : kind === 'publish' ? tx('Published.') : tx('Shared.') })
    else if (r.error.code === 'gate_blocked') setMsg({ tone: 'danger', text: `${tx('Blocked by the quality gate')}: ${(r.error.reasons ?? []).map((x) => tx(REASONS[x] ?? x)).join(' · ')}` })
    else setMsg({ tone: 'danger', text: r.error.message ?? r.error.code })
    refresh()
  }

  // Not connected, but with deliveries of their own: judge those, never the sample.
  const mine = own.some((p) => !p.archived && p.deliveries.length > 0)
  if (!live && versions.source !== 'loading' && mine) return <RealGate projects={own} />
  // Nothing of theirs to judge yet: with the round on, an empty page and not invented versions.
  if (round && !live && !showsSamples(data)) return <><Head title={tx('Quality gate')} help="quality" /><Nothing title={r2('Nothing to check yet')} shows="quality" /></>

  const online = <>
      <SoonBanner section="quality" source={versions.source} error={versions.error} />
      {msg && <p role="status" className="text-[12.5px] mb-3" style={{ color: msg.tone === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</p>}

      <h2 className="text-[13px] font-semibold mb-2">{tx('Model versions')}</h2>
      <DataList rows={versions.data.versions} rowKey={(v) => v.id} primaryHeader={tx('Version')}
        primary={(v) => <><p className="font-medium">{v.container} · R{v.revision}</p><p className="text-[12px] text-[var(--text-faint)]">{v.file_name} · {v.uploaded_by ?? '—'}</p></>}
        columns={[
          { key: 'state', header: tx('State'), cell: (v) => <span className="inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap"><Dot color={STATES[v.state][1]} />{tx(STATES[v.state][0])} · {v.suitability}</span> },
          { key: 'score', header: tx('Score'), align: 'right', cell: (v) => v.score === null ? <span className="text-[12px] text-[var(--text-faint)]">—</span> : <span className="tabular-nums font-medium" style={{ color: scoreColor(v.score) }}>{v.score}</span> },
        ]}
        actions={(v) => !live ? null : v.state === 'shared'
          ? <span className="flex gap-1.5"><Quiet onClick={() => void act(v, 'approve')}>{tx('Approve')}</Quiet><Primary onClick={() => void act(v, 'publish')}>{tx('Publish')}</Primary></span>
          : v.state === 'wip' ? <Quiet onClick={() => void act(v, 'share')}>{tx('Share')}</Quiet> : null}
      />

      <div className="mt-6">
        <SettingGroup title={tx('Publishing rules')}>
          <SettingRow title={tx('Minimum Health Score to publish')} detail={tx('Uploads below it stay in Shared until they improve.')}>
            <input type="number" min={0} max={100} value={std.min_score} onChange={(e) => setStd({ ...std, min_score: Number(e.target.value) })} className={`${inputClass} w-[80px] tabular-nums`} aria-label={tx('Minimum Health Score to publish')} />
          </SettingRow>
          <SettingRow title={tx('A reviewer must approve')} detail={tx('Reviewers are free seats.')}>
            <Toggle checked={std.require_review} onChange={(v) => setStd({ ...std, require_review: v })} label={tx('A reviewer must approve')} />
          </SettingRow>
          <SettingRow title={tx('Open an issue for each failed rule')} detail={tx('Assigned to whoever uploaded the file.')}>
            <Toggle checked={std.auto_issues} onChange={(v) => setStd({ ...std, auto_issues: v })} label={tx('Open an issue for each failed rule')} />
          </SettingRow>
          {live && <SettingRow title={tx('Save the house standard')}><Primary onClick={() => void saveStandard()}>{tx('Save')}</Primary></SettingRow>}
        </SettingGroup>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h2 className="text-[13px] font-semibold">{tx('Audit log')}</h2>
        <span className="flex items-center gap-2">
          <select value={auditType} onChange={(e) => setAuditType(e.target.value)} aria-label={tx('Filter by event')} className={`${inputClass} w-auto`}>
            <option value="">{tx('All events')}</option>
            {auditTypes.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </select>
          <Quiet onClick={exportAudit}>{tx('Export CSV')}</Quiet>
        </span>
      </div>
      <DataList rows={auditRows} rowKey={(a) => a.at + a.type + (a.actor_id ?? '')} primaryHeader={tx('Event')}
        primary={(a) => <p>{typeof a.details.text === 'string' ? tx(a.details.text) : `${a.type.replace(/_/g, ' ')}${a.to ? ` → ${a.to}` : ''}`}</p>}
        columns={[
          { key: 'who', header: tx('Who'), cell: (a) => <span className="text-[12.5px]">{a.actor_id ?? tx('System')}</span> },
          { key: 'at', header: tx('When'), cell: (a) => <span className="text-[12px] tabular-nums text-[var(--text-dim)]">{a.at.slice(0, 16).replace('T', ' ')}</span> },
        ]} />
  </>
  // A company sees first its projects, as everybody; what the server keeps of what arrives by link is under them.
  if (round && live && mine) return <RealGate projects={own} online={online} />
  return <>
      <Head title={tx('Quality gate')} help="quality" sub={tx('Every upload is validated with your house standard. Nothing is published below the minimum score without a reviewer.')} />
    {online}
  </>
}
