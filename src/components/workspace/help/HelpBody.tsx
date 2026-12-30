// What is said of one entry, the same in the card and on the page Help: what it
// is, what is written there, how it is done and what happens afterwards.

import { Suspense } from 'react'
import { Check, X } from 'lucide-react'
import { entryOf, type HelpEntry } from '../../../lib/workspace/help/entries'
import { FunctionPicture } from '../../covers/WhatItDoes'
import { useK } from '../../covers/strings'
import { page } from '../page'
import { AskForIt, Inside } from './Reference'
import { useHelp } from './text'

const HelpClip = page(() => import('./clip/HelpClip'), true)

const code = 'font-mono text-[13px] [overflow-wrap:anywhere] select-all'
export default function HelpBody({ entry, onMore, line = true, seen }: { entry: HelpEntry; onMore: (id: string) => void; /** Its first line is already on the page. */ line?: boolean; /** The ones that this person can open. */ seen?: ReadonlySet<string> }) {
  const { h, titleOf, lineOf } = useHelp(), k = useK(), v = entry.value, more = (entry.related ?? []).filter((id) => !seen || seen.has(id))
  return (
    <div className="text-[14px] leading-[1.5] [overflow-wrap:anywhere]">
      {line && <p>{lineOf(entry)}</p>}
      {entry.clip && <span data-cover-card data-plays className="block mt-2.5 max-w-[340px]"><span className="relative block aspect-[8/5] overflow-hidden rounded-[8px] border border-[var(--border-subtle)]"><Suspense fallback={null}><HelpClip id={entry.clip} /></Suspense></span><span className="block mt-1.5 text-[12px] leading-[18px] text-[var(--text-dim)]">{k('Example')}</span></span>}
      {(entry.picture ?? entry.fn) && entry.kind === 'page' && <span data-cover-card data-plays className="block mt-2.5 max-w-[340px]"><FunctionPicture id={(entry.picture ?? entry.fn)!} className="rounded-[8px] border border-[var(--border-subtle)]" /></span>}
      {entry.steps && <ol className="mt-2.5 space-y-1.5">{entry.steps.map((s, i) => <li key={s} className="flex gap-2.5"><span aria-hidden className="shrink-0 w-[1ch] text-[var(--text-dim)] tabular-nums">{i + 1}</span><span>{h(s)}</span></li>)}</ol>}
      {v && <div className="mt-2.5">
        <p>{v.text && h(v.text)}</p>
        {v.good && <p className="mt-2 flex gap-2"><Check size={16} aria-hidden className="mt-[3px] shrink-0 text-[var(--ok)]" /><span><span className="sr-only">{h('Right')}: </span><span className={code}>{h(v.good)}</span></span></p>}
        {v.bad && <p className="mt-1.5 flex gap-2"><X size={16} aria-hidden className="mt-[3px] shrink-0 text-[var(--danger)]" /><span><span className="sr-only">{h('Wrong')}: </span><span className={code}>{h(v.bad)}</span><span className="block text-[13px] text-[var(--text-dim)]">{h(v.why!)}</span></span></p>}
      </div>}
      {entry.inside && <Inside {...entry.inside} />}
      {entry.ask && <AskForIt text={entry.ask} />}
      {entry.then && <p className="mt-2.5 text-[var(--text-dim)]">{h(entry.then)}</p>}
      {more.length > 0 && <p className="mt-2.5 flex flex-wrap items-center gap-x-3 text-[13.5px]"><span className="text-[var(--text-dim)]">{h('See also')}</span>{more.map((id) => { const e = entryOf(id)!; return <button key={id} type="button" onClick={() => onMore(id)} className="min-h-[44px] sm:min-h-[28px] text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{titleOf(e)}</button> })}</p>}
    </div>
  )
}
