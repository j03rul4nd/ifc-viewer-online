// New problems nobody has: one line per rule, with somebody already suggested and
// why. Nothing is made without the button.

import { useId, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Primary, Quiet, fmtInt, inputClass } from '../../../ui'
import { everybody } from '../../all-work/names'
import { newIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import type { Undecided } from '../../../../../lib/workspace/decide/undecided'
import { ruleText } from '../../../../../lib/workspace/round-send/rule-text'
import { assign, toAssign } from '../../../../../lib/workspace/round-send/send'
import Failed from '../Failed'
import { useS } from './strings'

export default function Assign({ project, d, open, issues, out, onOut, onMade, main, fold }: { /** The review is not finished: this waits closed. */ fold: boolean; project: Project; d: Delivery; /** The round without what was accepted or left for later. */ open: Undecided; issues: readonly Issue[]; /** Rules left for another day. */ out: ReadonlySet<string>; onOut: (out: ReadonlySet<string>) => void; onMade: () => void; /** There is no message to copy yet: this comes first. */ main: boolean }) {
  const { s, tr, lang } = useS(), id = useId(), { round } = open, Create = main ? Primary : Quiet
  const lines = useMemo(() => toAssign({ project, round, issues }), [project, round, issues])
  const [who, setWho] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false), [said, setSaid] = useState(''), [wrong, setWrong] = useState('')
  const chosen = lines.filter((x) => !out.has(x.rule)), names = useMemo(() => everybody(issues, loadPerson()), [issues])

  const make = async (): Promise<void> => {
    setBusy(true); setWrong(''); setSaid('')
    const findings = await getFindings(d.id).catch(() => null)
    if (!findings) { setBusy(false); setWrong(s('The list of problems of this version is no longer in this browser, so no issues can be made from it.')); return }
    let made = 0
    const ok = await changeIssues((l, next) => {
      // With the issues of this moment: another tab may have made one of them.
      const left = new Set(toAssign({ project, round, issues: l }).map((x) => x.rule)), more: Issue[] = []
      for (const x of chosen) {
        if (!left.has(x.rule)) continue
        const i = newIssue(assign({ project, delivery: d, findings, round, issues: l, rule: x.rule, who: (who[x.rule] ?? x.suggest?.who ?? '').trim(), title: ruleText(tr, x.rule, lang), settled: open.has }), next(), loadPerson())
        if (i) more.push(i)
      }
      made = more.length
      return { issues: more.length ? [...l, ...more] : l }
    })
    setBusy(false)
    if (!ok) { setWrong(s('It could not be saved. Nothing changed.')); return }
    setSaid(made === 1 ? s('1 issue created.') : s('{{n}} issues created.', { n: fmtInt(made) }))
    onMade()
  }

  // Nothing to hand out is not a question: the messages come first.
  if (!lines.length && !said) return null
  return (
    <section aria-label={s('New problems')} data-testid="send-assign" className="mb-8">
      {/* Open once something was made: what it says is read there. */}
      <details key={String(fold)} open={!fold || undefined} className="group">
      <summary className={fold ? 'list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] text-[13.5px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] [&::-webkit-details-marker]:hidden' : 'hidden'}><ChevronRight aria-hidden className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />{s('Hand out the new problems without reviewing them')}</summary>
      {lines.length > 0 && !fold && <h2 className="mb-1 text-[16px] font-semibold">{s('New problems')}</h2>}
      {lines.length > 0 && (
        <ul className="divide-y divide-[var(--border)]">
          {lines.map((x, k) => {
            const on = !out.has(x.rule), name = ruleText(tr, x.rule, lang), value = who[x.rule] ?? x.suggest?.who ?? '', why = x.suggest && value.trim() === x.suggest.who ? (x.suggest.why === 'same-rule' ? s('{{who}} had this the last time.', { who: x.suggest.who }) : s('{{who}} has the most issues of this model.', { who: x.suggest.who })) : ''
            return (
              <li key={x.rule} data-rule={x.rule} className="py-3 flex flex-col sm:flex-row sm:items-start gap-x-4 gap-y-2">
                <label className="flex-1 min-w-0 flex items-start gap-3 min-h-[44px] sm:min-h-0 py-1.5 cursor-pointer">
                  <input type="checkbox" checked={on} onChange={() => { const n = new Set(out); if (!n.delete(x.rule)) n.add(x.rule); onOut(n) }} className="mt-[2px] w-[18px] h-[18px] shrink-0 accent-[var(--accent)]" />
                  <span className="min-w-0"><span className="block text-[14px] font-medium [overflow-wrap:anywhere]">{name} <span className="font-normal tabular-nums text-[var(--text-dim)]">{fmtInt(x.items.length)}</span></span>
                    {x.also && <span className="block text-[12.5px] text-[var(--text-dim)]">{x.also === 1 ? s('1 more that failed before goes in the same issue.') : s('{{n}} more that failed before go in the same issue.', { n: fmtInt(x.also) })}</span>}</span>
                </label>
                <div className="sm:w-[210px] pl-[30px] sm:pl-0">
                  <input className={`${inputClass} !h-[44px] sm:!h-[34px]`} list={`${id}p`} aria-label={`${s('Who takes it')}: ${name}`} aria-describedby={why ? `${id}w${k}` : undefined} placeholder={s('Who takes it')} disabled={!on} maxLength={120} value={value} onChange={(e) => setWho((w) => ({ ...w, [x.rule]: e.target.value }))} />
                  {why && on && <p id={`${id}w${k}`} className="mt-1 text-[12px] text-[var(--text-dim)]">{why}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <datalist id={`${id}p`}>{names.map((n) => <option key={n} value={n} />)}</datalist>
      {chosen.length > 0 && <Create className="mt-3 !h-[44px] sm:!h-[36px]" disabled={busy} onClick={() => void make()}>{chosen.length === 1 ? s('Create 1 issue') : s('Create {{n}} issues', { n: fmtInt(chosen.length) })}</Create>}
      <p role="status" className="text-[13.5px] text-[var(--text-dim)]">{said}</p>
      {wrong && <Failed className="mt-2 text-[13.5px]">{wrong}</Failed>}
      </details>
    </section>
  )
}
