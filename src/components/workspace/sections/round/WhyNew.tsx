// More is asked for, or the model is worse: two versions that were checked with
// different rules (lib/workspace/round/causes). One sentence under the numbers,
// and what changed in the rules for whoever wants it.

import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { fmtInt, Quiet } from '../../ui'
import { wsLocale } from '../../i18n'
import { sayer } from '../../../../lib/ids/ids-say'
import type { IdsSpecification } from '../../../../lib/ids/ids-types'
import { checkKey, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { nothingChanged, rulesChanged, type RulesChanged } from '../../../../lib/workspace/round/rules-changed'
import { keptRules } from '../../../../lib/workspace/round/store'
import type { Round } from '../../../../lib/workspace/round/types'
import { compareAgain, useAgain } from './again'
import { many, useR, type Rt } from './strings'

/** What is new, by what brought it. `before`: the label of the version before. */
export function whyNewText(r: Rt, x: NonNullable<Round['rules']>, n: number, before: string, lang: string): string {
  const v = { before }
  if (!x.split) {
    const why = x.why === 'no-file' ? r('its file is not in this browser') : x.why === 'no-findings' ? r('what failed in it is no longer in this browser') : x.why === 'heavy' ? r('it is a big file and it has not been checked again') : x.why === 'no-rules' ? r('those rules are not the ones of the project any more') : r('it could not be checked again')
    return r('The rules are not the ones {{before}} was checked with. What is new because of that is not known: {{why}}.', { ...v, why })
  }
  const model = Math.max(0, n - x.asked)
  return [
    !n ? r('The rules changed since {{before}}, and nothing new fails.', v)
      : !x.asked ? r('The rules changed since {{before}}, but what is new is of the model.', v)
        : !model ? many(r('The new one was already like that in {{before}}: it is now that it is asked for. The model is not worse./The {{n}} new ones were already like that in {{before}}: it is now that they are asked for. The model is not worse.'), x.asked, lang, v)
          : r('Of the new ones, {{a}} because more is asked for now, and {{b}} because the model is worse.', { a: fmtInt(x.asked), b: fmtInt(model) }),
    x.dropped ? many(r('{{n}} from before is not asked for any more. It is not fixed./{{n}} from before are not asked for any more. They are not fixed.'), x.dropped, lang) : '',
  ].filter(Boolean).join(' ')
}

export default function WhyNew({ round, project, d }: { round: Round; project: Project; d: Delivery }) {
  const r = useR(), lang = wsLocale(), x = round.rules, prev = project.deliveries.find((y) => y.id === round.fromId), again = useAgain(d.id), [diff, setDiff] = useState<RulesChanged | null>(null)
  const was = x?.key, now = d.checkKey, check = project.check
  useEffect(() => {
    let live = true; setDiff(null)
    if (!was || !now.startsWith('ids:')) return
    void Promise.all([keptRules(was), check.kind === 'ids' && checkKey(check) === now ? { xml: check.xml } : keptRules(now)]).then(([a, b]) => { const c = a && b && rulesChanged(a.xml, b.xml); if (live && c && !nothingChanged(c)) setDiff(c) }).catch(() => undefined)
    return () => { live = false }
  }, [was, now, check])
  if (!x || !prev || round.model.failure === 'other-model') return null
  return (
    <div data-testid="why-new" className="mb-4 text-[14px] leading-relaxed">
      <p className="max-w-[62ch]">{whyNewText(r, x, round.counts.new, prev.label, lang)}</p>
      {(x.why === 'heavy' || x.why === 'failed') && <Quiet className="mt-2 !h-[44px] sm:!h-[34px]" disabled={again === 'working'} onClick={() => compareAgain(project, d.id, false, true)}>{again === 'working' ? r('Checking…') : r('Check {{before}} with the rules of now', { before: prev.label })}</Quiet>}
      {diff && (
        <details className="group/rules">
          <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] rounded-[6px] text-[13.5px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={14} className="shrink-0 motion-safe:transition-transform group-open/rules:rotate-90" />{r('What changed in the rules')}</summary>
          <Diff c={diff} />
        </details>
      )}
    </div>
  )
}

function Diff({ c }: { c: RulesChanged }) {
  const r = useR(), say = sayer(wsLocale())
  const must = (s: IdsSpecification): string => { const x = say(s); return [x.who, x.must.join(', ') || x.least].filter(Boolean).join(' → ') }
  const Part = ({ title, rows }: { title: string; rows: Array<{ name: string; lines: string[] }> }) => (rows.length ? (
    <section className="mt-2"><h4 className="text-[13px] font-medium">{title}</h4>
      <ul className="mt-1 space-y-2">{rows.map((x, i) => <li key={`${x.name}${i}`} className="[overflow-wrap:anywhere]"><span className="block">{x.name}</span>{x.lines.map((l, k) => <span key={k} className="block text-[13px] text-[var(--text-dim)]">{l}</span>)}</li>)}</ul>
    </section>) : null)
  return (
    <div data-testid="rules-changed" className="pb-2 pl-5 max-w-[62ch]">
      <Part title={r('New rules')} rows={c.came.map((s) => ({ name: s.name, lines: [must(s)] }))} />
      <Part title={r('They ask for something else')} rows={c.changed.map(({ was, now }) => ({ name: now.name, lines: [r('Before: {{n}}', { n: must(was) }), r('Now: {{n}}', { n: must(now) })] }))} />
      <Part title={r('Not asked for any more')} rows={c.went.map((s) => ({ name: s.name, lines: [must(s)] }))} />
      <Part title={r('Only the name changed')} rows={c.renamed.map((x) => ({ name: x.now, lines: [r('Before: {{n}}', { n: x.was })] }))} />
    </div>
  )
}
