// The end: the summary, as it will be pasted, and one press. That press is what
// says that there was a meeting (docs/LINKS.md, M6 and M8).

import { useMemo, useState } from 'react'
import { joined, outcomesOf, type Decided, type Outcome } from '../../../lib/workspace/meeting/decided'
import { waitOf, type Said, type Since } from '../../../lib/workspace/meeting/meeting'
import { endWhole, keptOf, type Result } from '../../../lib/workspace/meeting/kept'
import { endMeeting, keepGoing } from '../../../lib/workspace/meeting/past'
import { othersCan } from '../../../lib/workspace/links/reach'
import { richList, type Card, type Rich } from '../../../lib/workspace/links/rich'
import { localDay } from '../../../lib/workspace/work/model'
import { isOpen, type Entry } from '../../../lib/workspace/work/work-all'
import { fullDay } from '../dates'
import { copyRich } from '../links/copy'
import { linkedEntry } from '../links/entry'
import { useLinker } from '../links/useLink'
import type { All } from '../sections/all-work/data'
import { useA } from '../sections/all-work/strings'
import { useS } from '../sections/round/send/strings'
import { useR } from '../sections/round/strings'
import { Primary, Quiet } from '../ui'
import { optionParts, OPTION, outcomeText, resultText } from './outcome'
import { useM } from './strings'
import { optionText, waitText } from './Turn'

export default function Ending({ scope, project, all, said, decided, since, onEnd, onLeave }: { scope: string; project: string; all: All; said: Said; decided: readonly Decided[]; since: Since; /** Closed: from here on it is another one. */ onEnd: () => void; onLeave: () => void }) {
  const m = useM(), a = useA(), r = useR(), { tr, lang } = useS(), { linkOf } = useLinker(), [done, setDone] = useState<'copied' | 'by-hand' | 'ended' | 'unsaved' | null>(null)
  // What was agreed on the page of what has to be decided is of this meeting too. Read once: ending it takes it out of there.
  const [agenda] = useState(() => (scope ? keptOf(scope).going : null)), points = useMemo((): Result[] => (agenda?.seen ?? []).flatMap((s) => (s.did?.trim() ? [{ key: s.key, title: s.title, did: s.did.trim(), ...(s.old ? { old: true as const } : {}), ...(s.later ? { later: s.later } : {}) }] : [])), [agenda])
  const text = useMemo((): Rich & { parts: ReadonlyArray<{ title: string; cards: Card[] }>; without: number } => {
    const alone = new Set<string>()
    const linked = (e: Entry): string => { const { url, reach } = linkOf(linkedEntry(a, e).of), ok = !!url && othersCan(reach); if (!ok) alone.add(e.key); return ok ? url : '' }
    const card = (e: Entry, more?: string): Card => ({ name: e.title, facts: [e.who.map(all.name).join(', '), scope ? '' : e.project, optionText(r, all, e), more ?? ''], url: linked(e) })
    // What was finished is told as finished, once.
    const out = outcomesOf(joined(decided, agenda?.decided ?? []), all.by, all.name).filter((o) => isOpen(o.e)), here = (o: Outcome): boolean => localDay(new Date(o.at)) === all.today
    const agreed = (o: Outcome): Card => ({ name: o.e.title, facts: [outcomeText(m, o, all.name), o.e.projectId === scope ? '' : o.e.project, optionText(r, all, o.e)], url: linked(o.e) })
    const point = (r: Result): Card => ({ name: r.title, facts: [resultText(m, r, all.name)], url: '' })
    const at = all.projects.find((p) => p.id === scope)
    const parts = [
      { title: m('Decided on {{day}}', { day: fullDay(all.today) }), cards: [...points.filter((r) => !r.old).map(point), ...out.filter(here).map(agreed)] }, ...(at ? points.filter((r) => !r.old && r.key.startsWith(OPTION)).flatMap((r) => optionParts(at, r.key.slice(OPTION.length), tr, lang)) : []), { title: m('Decided before, in a meeting that nobody closed'), cards: [...points.filter((r) => r.old).map(point), ...out.filter((o) => !here(o)).map(agreed)] },
      { title: m('Finished'), cards: said.ended.map((e) => card(e)) }, { title: m('Called done, and the last version still has it'), cards: said.back.map((e) => card(e)) }, { title: m('Late'), cards: said.late.map((e) => { const w = waitOf(e, all.by); return card(e, [m('It was for {{day}}', { day: fullDay(e.due) }), w && waitText(m, w, all.name)].filter(Boolean).join(' · ')) }) },
      { title: m('New problems'), cards: said.made.map((e) => card(e)) }, { title: m('Waiting for somebody'), cards: said.waiting.map((w) => card(w.e, waitText(m, w, all.name))) },
      { title: a('Of options that do not count'), cards: said.aside.map((e) => { const w = waitOf(e, all.by); return card(e, w ? waitText(m, w, all.name) : '') }) },
    ].filter((p) => p.cards.length)
    const without = alone.size, foot = without ? m('They have no link: {{n}}. Ask whoever sends this to show them to you.', { n: without }) : ''
    return { ...richList([m('Meeting'), project, fullDay(all.today), m('Counting from {{day}}', { day: fullDay(since.at) })].filter(Boolean).join(' · '), parts, [parts.length ? '' : m('Nothing was finished, nothing is late and nobody is waiting.'), foot].filter(Boolean).join(' ')), parts, without }
  }, [said, decided, agenda, points, all.name, all.by, all.projects, all.today, a, r, m, tr, lang, linkOf, scope, project, since])
  const end = async (copy: boolean): Promise<void> => {
    const ok = copy ? await copyRich(text) : true
    const kept = scope ? endWhole(scope, points) : endMeeting(scope); if (!scope) keepGoing(scope, null); onEnd(); setDone(!ok ? 'by-hand' : !kept ? 'unsaved' : copy ? 'copied' : 'ended'); if (!copy && kept) onLeave()
  }
  return (
    <div data-testid="meeting-end" className="mt-6">
      <div role="status" className="text-[17px] text-[var(--text-dim)]">{done === 'copied' ? m('Copied. Paste it in the chat of your team. The next meeting counts from now.') : done === 'by-hand' ? m('This browser does not let us copy. Select it and copy it from here.') : done === 'unsaved' ? m('This browser could not write when it was: the next meeting will count from another day.') : text.parts.length ? m('This is what gets copied:') : m('Nothing was finished, nothing is late and nobody is waiting.')}</div>
      {done === 'by-hand' ? <textarea readOnly rows={12} aria-label={m('The summary')} value={text.plain} ref={(el) => el?.select()} className="mt-4 w-full rounded-[10px] border border-[var(--border-control)] bg-[var(--surface)] p-3 text-[15px]" />
        : <div className="mt-5 space-y-5">{text.parts.map((p) => <section key={p.title}><h2 className="text-[15px] font-medium text-[var(--text-dim)]">{p.title}</h2><ul className="mt-1">{p.cards.map((c, i) => <li key={i} className="py-1 text-[17px] leading-snug [overflow-wrap:anywhere]">{c.name}<span className="text-[15px] text-[var(--text-dim)]">{c.facts.filter(Boolean).map((f) => ` · ${f}`).join('')}</span></li>)}</ul></section>)}</div>}
      {text.without > 0 && <p className="mt-5 text-[15px] text-[var(--text-dim)]">{m('Without a link, because only this browser has them: {{n}}.', { n: text.without })}</p>}
      <div className="mt-8 flex flex-wrap gap-3">{done === 'copied' || done === 'by-hand' || done === 'unsaved' ? <Primary className="!h-[48px] !text-[16px]" onClick={onLeave}>{m('Leave the meeting')}</Primary>
        : <><Primary className="!h-[48px] !text-[16px]" onClick={() => void end(true)}>{m('Copy the summary and finish')}</Primary><Quiet className="!h-[48px] !text-[16px]" onClick={() => void end(false)}>{m('Finish without copying')}</Quiet></>}</div>
    </div>
  )
}
