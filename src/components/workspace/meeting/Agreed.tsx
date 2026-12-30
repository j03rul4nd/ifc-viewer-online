// The end of the meeting: what was agreed, read from what there is now, and what
// is left for the next one. Private notes are not in it.

import { useMemo, useState } from 'react'
import type { Outcome } from '../../../lib/workspace/meeting/decided'
import type { Result, Seen } from '../../../lib/workspace/meeting/kept'
import { othersCan } from '../../../lib/workspace/links/reach'
import { richList, type Card } from '../../../lib/workspace/links/rich'
import type { Project } from '../../../lib/workspace/projects/model'
import { localDay } from '../../../lib/workspace/work/model'
import { longDay } from '../dates'
import { copyRich } from '../links/copy'
import { linkedEntry } from '../links/entry'
import { useLinker } from '../links/useLink'
import type { All } from '../sections/all-work/data'
import { useA } from '../sections/all-work/strings'
import { useS } from '../sections/round/send/strings'
import { Primary, Quiet } from '../ui'
import { optionParts, OPTION, outcomeText, resultText } from './outcome'
import { useM } from './strings'

export default function Agreed({ project, all, results, besides, onEnd, onLeave }: { project: Project; all: All; results: { done: Result[]; left: Seen[] }; /** Written or changed here, and not a point of the agenda. */ besides: readonly Outcome[]; onEnd: () => void; onLeave: () => void }) {
  const m = useM(), a = useA(), { tr, lang } = useS(), { linkOf } = useLinker(), [hand, setHand] = useState(false), [copied, setCopied] = useState(false)
  const text = useMemo(() => {
    const card = (key: string, title: string, more: string): Card => { const e = all.by.get(key), got = e && linkOf(linkedEntry(a, e).of); return { name: title, facts: [more], url: got && got.url && othersCan(got.reach) ? got.url : '' } }
    // The figures of that day go with it: what was decided is not understood without them. What changed later has other ones.
    const compared = (l: readonly Result[]): Array<{ title: string; cards: Card[] }> => l.flatMap((r) => (r.key.startsWith(OPTION) ? optionParts(project, r.key.slice(OPTION.length), tr, lang) : []))
    const done = results.done.filter((r) => !r.old), before = results.done.filter((r) => r.old), stamped = besides.map((o) => ({ o, here: localDay(new Date(o.at)) === all.today })), say = (r: Result): Card => card(r.key, r.title, resultText(m, r, all.name)), wrote = (o: Outcome): Card => card(o.e.key, o.e.title, outcomeText(m, o, all.name))
    const parts = [{ title: m('Agreed'), cards: [...done.map(say), ...stamped.filter((x) => x.here).map((x) => wrote(x.o))] }, ...compared(done), { title: m('Decided before, in a meeting that nobody closed'), cards: [...before.map(say), ...stamped.filter((x) => !x.here).map((x) => wrote(x.o))] }, { title: m('For the next meeting'), cards: results.left.map((s) => card(s.key, s.title, '')) }].filter((p) => p.cards.length)
    return { ...richList([m('Meeting'), project.name, longDay(all.today)].join(' · '), parts, parts.length ? '' : m('Nothing was agreed.')), parts }
  }, [results, besides, all.by, all.name, all.today, a, m, tr, lang, linkOf, project])
  const copy = async (): Promise<void> => { if (await copyRich(text)) setCopied(true); else setHand(true) }
  return (
    <div data-testid="agreed" className="mt-6">
      {hand ? <><p role="status" className="text-[17px] text-[var(--text-dim)]">{m('This browser does not let us copy. Select it and copy it from here.')}</p><textarea readOnly rows={12} aria-label={m('The summary')} value={text.plain} ref={(el) => el?.select()} className="mt-4 w-full rounded-[10px] border border-[var(--border-control)] bg-[var(--surface)] p-3 text-[15px]" /></>
        : <div className="space-y-7">{!text.parts.length && <p className="text-[20px] text-[var(--text-dim)]">{m('Nothing was agreed.')}</p>}{text.parts.map((p) => <section key={p.title}><h2 className="text-[15px] sm:text-[17px] font-medium text-[var(--text-dim)]">{p.title}</h2><ul className="mt-1">{p.cards.map((c, i) => <li key={i} className="py-1.5 text-[18px] sm:text-[20px] leading-snug [overflow-wrap:anywhere]">{c.name}{c.facts.filter(Boolean).length > 0 && <span className="block text-[16px] text-[var(--text-dim)]">{c.facts.filter(Boolean).join(' · ')}</span>}</li>)}</ul></section>)}</div>}
      <p role="status" className="mt-6 text-[16px] text-[var(--text-dim)] empty:hidden">{copied ? m('Copied. Paste it in the chat of your team.') : ''}</p>
      <div className="mt-4 flex flex-wrap gap-3"><Primary className="!h-[48px] !text-[16px]" onClick={copied || hand ? () => { onEnd(); onLeave() } : () => void copy()}>{copied || hand ? m('End the meeting') : m('Copy the summary')}</Primary>{!copied && !hand && <Quiet className="!h-[48px] !text-[16px]" onClick={() => { onEnd(); onLeave() }}>{m('End without copying')}</Quiet>}</div>
    </div>
  )
}
