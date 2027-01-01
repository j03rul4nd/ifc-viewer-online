// Two deliveries side by side: score, which rules moved, and the elements
// behind it. Elements are matched by GlobalId, never by STEP number.

import { useTranslation } from 'react-i18next'
import { issueMessage } from '../../../../lib/issue-message'
import { useEffect, useState } from 'react'
import { Banner, DataList, Dialog, Field, Panel, Quiet, inputClass, fmtInt, scoreColor } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { ABSENT, diffIssues, ruleChanges, groupOf, isRequirement, ownName, type IssueDiff, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import { getIssues } from '../../../../lib/workspace/projects/store'
import { useJ } from './strings'
import { useRoundOn } from '../round/on'
import { useRuleTitle } from '../round/plain-rule'
import { own } from '../../../../lib/workspace/theirs/words'

const SHOWN = 100
export const signed = (n: number): string => (n > 0 ? `+${fmtInt(n)}` : n < 0 ? `−${fmtInt(-n)}` : '±0')

/** "Element has no Name" says no more than its rule; a property set's name does. */
const specific = (i: StoredIssue): boolean => isRequirement(i.r) || /["\d]/.test(i.m)

export function IssueRows({ rows, max = SHOWN, oneRule = false }: { rows: StoredIssue[]; max?: number; /** Under its own rule: no need to name it on every line. */ oneRule?: boolean }) {
  const j = useJ(), round = useRoundOn(), ruleTitle = useRuleTitle(), { t, i18n } = useTranslation('validation', { useSuspense: false })
  // What is wrong with each one. The same for all of them: said once, above.
  const said = rows.slice(0, max).map((i) => (i.m === ABSENT ? j('At least one is required, and the model has none.') : issueMessage(i.m, t, (k, s) => own(i18n.language ?? 'en', k, s)))), all = oneRule && rows.length > 1 && rows.every((i) => i.m === rows[0].m)
  return (
    <>
    {all && said[0] && <p className="py-1 text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{said[0]}</p>}
    <ul className={`m-0 p-0 list-none text-[12.5px] ${round ? '' : 'max-h-[320px] overflow-y-auto'}`}>
      {rows.slice(0, max).map((i, k) => (
        <li key={k} className="py-1.5 border-b border-[var(--border)] last:border-b-0 min-w-0 [overflow-wrap:anywhere]">
          <span className="font-medium">{i.g ? (groupOf(i) ? j('Elements ({{n}})', { n: fmtInt(groupOf(i)) }) : ownName(i) || i.c) : j('Whole file')}</span>
          {!oneRule && <span className="text-[var(--text-dim)]"> · {ruleTitle(i.r)}</span>}
          {!all && said[k] && (oneRule || specific(i)) && <span className="block text-[var(--text-dim)]">{said[k]}</span>}
          {i.g && <span className="block font-mono text-[12px] text-[var(--text-faint)]">{groupOf(i) || ownName(i) ? `${i.c} · ${i.g}` : i.g}</span>}
        </li>
      ))}
      {rows.length > max && <li className="py-1.5 text-[12px] text-[var(--text-faint)]">{j('and {{n}} more', { n: fmtInt(rows.length - max) })}</li>}
    </ul>
    </>
  )
}

export default function Comparison({ project, from, to, onClose }: { project: Project; from: string; to: string; onClose: () => void }) {
  const j = useJ(), tx = useTx(), round = useRoundOn(), ruleTitle = useRuleTitle(), { t } = useTranslation('validation', { useSuspense: false })
  const [ids, setIds] = useState({ from, to })
  const a = project.deliveries.find((d) => d.id === ids.from)!, b = project.deliveries.find((d) => d.id === ids.to)!
  const [diff, setDiff] = useState<IssueDiff | null | 'loading'>('loading')
  useEffect(() => {
    let live = true
    setDiff('loading')
    void Promise.all([getIssues(ids.from), getIssues(ids.to)]).then(([x, y]) => { if (live) setDiff(x && y ? diffIssues(x, y, a, b) : null) })
    return () => { live = false }
  }, [ids]) // eslint-disable-line react-hooks/exhaustive-deps
  const rules = ruleChanges(a, b)
  const delta = b.score - a.score
  const pick = (k: 'from' | 'to') => (
    <Field label={j(k === 'from' ? 'From' : 'To')}>
      <select className={inputClass} value={ids[k]} onChange={(e) => setIds({ ...ids, [k]: e.target.value })}>
        {project.deliveries.map((d) => <option key={d.id} value={d.id} disabled={d.id === ids[k === 'from' ? 'to' : 'from']}>{d.label} · {new Date(d.at).toLocaleDateString(wsLocale())}</option>)}
      </select>
    </Field>
  )
  return (
    <Dialog size="lg" title={j('What changed: {{from}} → {{to}}', { from: a.label, to: b.label })} onClose={onClose} footer={<Quiet onClick={onClose}>{tx('Close')}</Quiet>}>
      {project.deliveries.length > 2 && <div className="grid grid-cols-2 gap-3 mb-4">{pick('from')}{pick('to')}</div>}
      {a.checkKey !== b.checkKey && <Banner tone="warn" title={j('These two were checked with different requirements, so their scores do not compare directly.')} />}
      <div className={`grid grid-cols-3 mb-5 ${round ? 'gap-2 [&>*]:!px-2 sm:gap-3 sm:[&>*]:!px-3' : 'gap-3'}`}>
        <Panel className="p-3"><p className="text-[12px] text-[var(--text-dim)]">{tx('Score')}</p>
          <p className="text-[20px] font-semibold tabular-nums"><span style={{ color: scoreColor(b.score) }}>{b.score}</span> <span className="text-[13px] font-normal" style={{ color: delta < 0 ? 'var(--danger)' : 'var(--text-dim)' }}>{signed(delta)}</span></p></Panel>
        <Panel className="p-3"><p className="text-[12px] text-[var(--text-dim)]">{j('New ones')}</p><p className="text-[20px] font-semibold tabular-nums">{diff && diff !== 'loading' ? fmtInt(diff.added.length) : fmtInt(rules.reduce((n, r) => n + Math.max(0, r.after - r.before), 0))}</p></Panel>
        <Panel className="p-3"><p className="text-[12px] text-[var(--text-dim)]">{j('Fixed ones')}</p><p className="text-[20px] font-semibold tabular-nums">{diff && diff !== 'loading' ? fmtInt(diff.fixed.length) : fmtInt(rules.reduce((n, r) => n + Math.max(0, r.before - r.after), 0))}</p></Panel>
      </div>
      {rules.length > 0 && (
        <div className="mb-5">
          <DataList rows={rules} rowKey={(r) => r.rule} primaryHeader={j('Rule')} primary={(r) => <span className="font-medium">{ruleTitle(r.rule)}</span>}
            columns={[
              { key: 'a', header: a.label, cell: (r) => <span className="tabular-nums text-[var(--text-dim)]">{fmtInt(r.before)}</span> },
              { key: 'b', header: b.label, cell: (r) => <span className="tabular-nums">{fmtInt(r.after)}</span> },
              { key: 'd', header: j('Difference'), cell: (r) => <span className="tabular-nums" style={{ color: r.after > r.before ? 'var(--danger)' : 'var(--text-dim)' }}>{signed(r.after - r.before)}</span> },
            ]} />
        </div>
      )}
      {diff && diff !== 'loading' && diff.partial && <p data-testid="comparison-partial" className="mb-3 text-[12.5px] text-[var(--text-dim)] first-letter:uppercase">{t('runDiff.partial', { prev: fmtInt(diff.partial.before), curr: fmtInt(diff.partial.after) })}.</p>}
      {diff === null && <p className="text-[12.5px] text-[var(--text-dim)]">{j('The elements of one of these deliveries are no longer on this device. The counts are still right.')}</p>}
      {diff && diff !== 'loading' && (diff.added.length + diff.fixed.length === 0
        ? !diff.partial && <p className="text-[13px] text-[var(--text-dim)]">{j('Nothing changed in the issues.')}</p>
        : <div className="grid gap-5 sm:grid-cols-2">
            {diff.added.length > 0 && <section className="min-w-0"><h3 className="text-[13px] font-medium mb-1">{j('New issues ({{n}})', { n: fmtInt(diff.added.length) })}</h3><IssueRows rows={diff.added} /></section>}
            {diff.fixed.length > 0 && <section className="min-w-0"><h3 className="text-[13px] font-medium mb-1">{j('Fixed issues ({{n}})', { n: fmtInt(diff.fixed.length) })}</h3><IssueRows rows={diff.fixed} /></section>}
          </div>)}
    </Dialog>
  )
}
