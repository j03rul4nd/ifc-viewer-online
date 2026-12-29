// The technical part, closed until somebody asks: which elements, their class,
// their identifier, the rule and what the checker wrote.

import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { isRequirement } from '../../../../../lib/workspace/projects/model'
import { fmtInt } from '../../../ui'
import What, { Told } from '../../../what/What'
import { dataIn } from '../../../../../lib/workspace/what/about'
import { ruleOf, shortName, type Words } from './say'
import { versionOf } from './story-of'

const PAGE = 20
export default function Detail({ i, input, w, open, onOpen }: { i: ReviewItem; input: ReviewInput; w: Words; open: boolean; onOpen: (on: boolean) => void }) {
  const [shown, setShown] = useState(PAGE), rule = ruleOf(i, w.lang)
  // An empty field keeps the ids of all that have it, and says who are only the first.
  const els = [...new Map(i.els.map((e, k) => [e.g || `${k}`, e])).values()], all = Math.max(els.length, new Set(i.prints.flatMap((p) => (p.k === 'problem' && p.ids) || [])).size, i.about === 'problems' && i.els.length >= 1000 ? i.size : 0)
  // In English and with codes: only when there is no plain name of the rule to say instead.
  const said = i.about === 'problems' && rule === i.rule ? [...new Set(i.prints.flatMap((p) => (p.k === 'problem' && p.m && !isRequirement(p.rule) ? [p.m] : [])))] : []
  return (
    <details open={open} onToggle={(e) => onOpen(e.currentTarget.open)} className="group" data-testid="review-detail">
      <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={14} className="shrink-0 motion-safe:transition-transform group-open:rotate-90" />{els.length ? w.n('See the element/See the {{n}} elements', all) : w.t('See the detail')}</summary>
      {open && (
        <div className="pb-2 text-[12.5px] leading-[1.5]">
          {i.rule && <p className="mb-1 text-[var(--text-dim)] [overflow-wrap:anywhere]"><Told text={rule} things={dataIn(rule)} /></p>}
          {said.slice(0, 3).map((m) => <p key={m} lang="en" className="mb-1 text-[var(--text-dim)] [overflow-wrap:anywhere]">{m}</p>)}
          <ul className="mt-2 divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {els.slice(0, shown).map((e, k) => { const d = versionOf(input, i, e.g); return (
              <li key={`${e.g}|${k}`} className="py-2">
                <span className="block text-[13px] [overflow-wrap:anywhere]"><What of={d && e.g ? { kind: 'element', project: input.project, delivery: d, el: e } : null}>{e.n ? shortName(e.n) : w.t('Without a name')}</What></span>
                <span className="block text-[var(--text-dim)] [overflow-wrap:anywhere]">{[e.c, e.storey].filter(Boolean).join(' · ')} <code className="text-[11.5px] select-all">{e.g}</code></span>
              </li>
            ) })}
          </ul>
          {all > els.length && els.length <= shown && <p className="mt-2 text-[var(--text-dim)]">{w.t('These are {{n}} of them, as an example.', { n: fmtInt(els.length) })}</p>}
          {els.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE * 5)} className="min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{w.t('Show more ({{n}})', { n: fmtInt(els.length - shown) })}</button>}
        </div>
      )}
    </details>
  )
}
