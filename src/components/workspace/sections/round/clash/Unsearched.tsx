// The issues made from clashes, while nobody has looked for clashes with this
// version: one line for all of them, because one search answers all of them.

import { ChevronRight } from 'lucide-react'
import { Quiet, fmtInt } from '../../../ui'
import type { IssueProposal } from '../../../../../lib/workspace/round/types'
import { goToIssue } from '../../issues/shared'
import { form, useR } from '../strings'
import { useC } from './strings'

export const unsearchedText = (c: ReturnType<typeof useC>, n: number): string => form(c('{{n}} issue comes from clashes/{{n}} issues come from clashes', { n: fmtInt(n) }), n, '')

/** `title`: the block above does not say it already. */
export default function Unsearched({ list, title, onSearch }: { list: readonly IssueProposal[]; title: boolean; onSearch: () => void }) {
  const c = useC(), r = useR()
  return (
    <div data-testid="clash-unsearched" className={title ? 'mt-2 pt-2 border-t border-[var(--border)]' : 'mt-1'}>
      {title && <p className="text-[13.5px] font-medium">{unsearchedText(c, list.length)}</p>}
      <p className="text-[13px] text-[var(--text-dim)]">{c('Look for clashes in this version to know whether they are still there.')}</p>
      <Quiet className="mt-2 !h-[44px] sm:!h-[34px]" onClick={onSearch}>{c('Look for clashes')}</Quiet>
      <details className="group mt-1">
        <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] rounded-[6px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={14} className="motion-safe:transition-transform group-open:rotate-90" />{r('See which')}</summary>
        <ul className="pl-[20px]">
          {list.map((p) => (
            <li key={p.guid}>
              <button type="button" onClick={() => goToIssue(p.n)} className="min-h-[44px] sm:min-h-[28px] text-left text-[13px] rounded-[6px] hover:underline [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><span className="tabular-nums text-[var(--text-dim)]">#{p.n}</span> {p.title}{p.assignee && <span className="text-[var(--text-dim)]"> · {p.assignee}</span>}</button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
