// ─── Help ─────────────────────────────────────────────────────────────────────
// One question on top, and under it everything by what one wants to do. It reads
// the same entries as the "?" of each page, so they never say different things.

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { entryOf, HELP_GOALS, type HelpEntry } from '../../../lib/workspace/help/entries'
import { helpPath } from '../../../lib/help-paths'
import { useW } from '../clean/strings'
import { useTx } from '../i18n'
import type { SectionDef, SectionProps } from '../registry'
import { openWorkspace } from '../sections/MyChecklist'
import { ANSWERS, Requests, TicketThread } from '../sections/Support'
import { GOALS } from '../tools/list'
import { Head, inputClass, Quiet } from '../ui'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useRoundOn } from '../sections/round/on'
import { useBuilding } from '../search/useBuilding'
import { entriesFor, findHelp, findText, noAnswer } from './find'
import HelpBody from './HelpBody'
import WithButton from './with/WithButton'
import { useHelp } from './text'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const asked = (): string => new URLSearchParams(location.search).get('about') ?? ''
const fold = 'group border-t border-[var(--border)]', sum = `flex items-center justify-between gap-3 min-h-[52px] cursor-pointer list-none text-[15px] font-medium rounded-[6px] ${ring}`

export default function HelpPage({ data, actions, visible }: SectionProps & { visible: readonly SectionDef[] }) {
  const say = useHelp(), { h, titleOf, lineOf } = say, tx = useTx(), w = useW(), { i18n } = useTranslation(), lang = (i18n.language || 'en').split('-')[0]
  const [q, setQ] = useState(''), [open, setOpen] = useState<string>(asked), [ticket, setTicket] = useState<string | null>(null), box = useRef<HTMLDivElement>(null), [come, setCome] = useState(open ? 1 : 0)
  const list = useMemo(() => entriesFor(visible), [visible]), seen = useMemo(() => new Set(list.map((e) => e.id)), [list]), found = useMemo(() => (q.trim() ? findHelp(list, say, q) : null), [q, list, say])
  // A link to one entry, from a "?" or from the search: it is opened and shown.
  const show = (id: string): void => { setQ(''); setOpen(id); setCome((n) => n + 1) }
  useEffect(() => { const f = (): void => { const id = asked(); if (id) show(id) }; addEventListener('workspace:navigate', f); return () => removeEventListener('workspace:navigate', f) }, [])
  useEffect(() => {
    if (!come) return
    const el = box.current?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(open)}"]`)
    el?.scrollIntoView({ block: 'start' }); (el?.querySelector<HTMLElement>('button') ?? el)?.focus({ preventScroll: true })
  }, [come]) // eslint-disable-line react-hooks/exhaustive-deps

  const built = useBuilding(q, useProjects(), lang, useRoundOn()), others = useMemo(() => (q.trim() ? findText(ANSWERS, (x) => tx(x.q), q, lang) : []), [q, lang, tx])
  const none = found && !found.length && !others.length && !built.asks ? noAnswer(q.trim(), lang) : null
  const t = data.tickets.find((x) => x.id === ticket)
  if (t) return <TicketThread t={t} onBack={() => setTicket(null)} />

  const row = (e: HelpEntry): JSX.Element => { const on = open === e.id; return (
    <li key={e.id} data-entry={e.id} className="border-t border-[var(--border)] first:border-t-0 scroll-mt-16">
      <button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : e.id)} className={`w-full py-3 flex items-start gap-3 text-left rounded-[6px] ${ring}`}>
        <span className="flex-1 min-w-0 [overflow-wrap:anywhere]"><span className="block text-[15px] font-medium">{titleOf(e)}</span><span className="block mt-0.5 text-[14px] leading-[1.45] text-[var(--text-dim)]">{lineOf(e)}</span></span>
        <ChevronDown size={17} aria-hidden className={`mt-1 shrink-0 text-[var(--text-dim)] transition-transform motion-reduce:transition-none ${on ? 'rotate-180' : ''}`} />
      </button>
      {on && <div className="pb-5 max-w-[62ch]"><HelpBody entry={e} line={false} seen={seen} onMore={show} />
        {e.to && seen.has(e.id) && <div className="mt-3 flex flex-wrap gap-2"><WithButton id={e.id} /><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(e.to!)}>{h('Go there')}</Quiet></div>}</div>}
    </li>) }
  const what = entryOf(open)
  return (
    <div ref={box} data-testid="help-page" className="max-w-[760px]">
      <Head title={tx('Help')} action={<><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => actions.contact('bug')}>{tx('Report a problem')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => actions.contact('question')}>{tx('Contact support')}</Quiet></>} />
      <div data-tour="help-search"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={h('What do you need to know?')} placeholder={h('What do you need to know?')} className={`${inputClass} !h-[48px] !text-[15px] !px-3.5`} /></div>
      <div role="status" className="text-[14.5px]">{built.wait ? <p className="mt-4">{built.wait}</p> : none && <p className="mt-4 [overflow-wrap:anywhere]">{none.said}</p>}</div>
      {none && <div className="mt-3 flex flex-wrap gap-2">{none.ways.map((x) => <Quiet key={x.label} className="!h-auto min-h-[44px] sm:min-h-[34px] text-left" onClick={() => (x.path ? openWorkspace(x.path) : actions.contact(x.ask === 'contact' ? 'bug' : 'question'))}>{x.label}</Quiet>)}</div>}
      {built.items.length > 0 && <section className="mt-4" aria-label={built.title}><ul>{built.items.map((x) => <li key={x.key} className="border-t border-[var(--border)] first:border-t-0"><button type="button" onClick={() => x.target.type === 'path' && openWorkspace(x.target.path)} className={`w-full min-h-[44px] py-3 text-left rounded-[6px] [overflow-wrap:anywhere] ${ring}`}><span className="block text-[15px] font-medium">{x.label}</span>{x.hint && <span className="block mt-0.5 text-[14px] leading-[1.45] text-[var(--text-dim)]">{x.hint}</span>}</button></li>)}</ul></section>}
      {found ? !built.asks && <><ul className="mt-3">{found.map(row)}</ul>{!found.length && <Answers list={others} />}</> : <>
        {HELP_GOALS.map((g) => { const its = list.filter((e) => e.goal === g.id), pages = its.filter((e) => e.kind === 'page'), fields = its.filter((e) => e.kind === 'field'); return its.length > 0 && (
          <section key={g.id} aria-labelledby={`help-${g.id}`} className="mt-8">
            <h2 id={`help-${g.id}`} className="mb-1 text-[17px] font-semibold">{g.title ? h(g.title) : w(GOALS.find((x) => x.id === g.id)!.title)}</h2>
            {g.id === 'words' ? <dl>{its.map((e) => <div key={e.id} data-entry={e.id} tabIndex={-1} className={`py-2.5 border-t border-[var(--border)] first:border-t-0 sm:grid sm:grid-cols-[150px_1fr] gap-x-5 text-[14.5px] leading-[1.45] rounded-[6px] scroll-mt-16 outline-offset-2 ${ring} ${open === e.id ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}><dt className="font-medium">{titleOf(e)}</dt><dd className="text-[var(--text-dim)]">{lineOf(e)}{open === e.id && (e.inside || e.ask) && <div className="text-[var(--text)]"><HelpBody entry={e} line={false} seen={seen} onMore={show} /></div>}</dd></div>)}</dl>
              : <ul>{pages.map(row)}</ul>}
            {fields.length > 0 && <details key={what?.kind === 'field' && what.goal === g.id ? come : 'rest'} open={what?.kind === 'field' && what.goal === g.id} className={fold}><summary className={sum}>{h('What to write')}<ChevronDown size={17} aria-hidden className="shrink-0 text-[var(--text-dim)] group-open:rotate-180" /></summary><ul className="pl-3 sm:pl-5">{fields.map(row)}</ul></details>}
          </section>) })}
        <div className="mt-10 border-b border-[var(--border)]">
          <details className={fold}><summary className={sum}>{h('Other questions')}<ChevronDown size={17} aria-hidden className="shrink-0 text-[var(--text-dim)] group-open:rotate-180" /></summary><Answers list={ANSWERS} /></details>
        </div>
        <p className="mt-4"><a href={helpPath(null, lang)} target="_blank" rel="noopener" className={`inline-flex items-center min-h-[44px] sm:min-h-0 text-[14px] text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{tx('Workspace guides: files, workflows, team, search, brand →')}</a></p>
        {data.tickets.length > 0 && <section className="mt-8" aria-labelledby="help-asked"><h2 id="help-asked" className="mb-3 text-[17px] font-semibold">{h('Your requests')}</h2><Requests data={data} onOpen={setTicket} /></section>}
      </>}
    </div>
  )
}

function Answers({ list }: { list: typeof ANSWERS }) {
  const tx = useTx()
  return <dl className="pb-4 mt-3 space-y-3 text-[14px]">{list.map((x) => <div key={x.q}><dt className="font-medium">{tx(x.q)}</dt><dd className="mt-0.5 text-[var(--text-dim)]">{tx(x.a)}</dd></div>)}</dl>
}
