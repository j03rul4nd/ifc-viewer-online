// All the decisions at once, in their order and with what was decided, for who
// prefers a list. From here one goes to any of them, and takes any of them back.

import { Check } from 'lucide-react'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { actionText } from './Actions'
import { groupText, lengthText, sentenceOf, shortName, type Words } from './say'

/** To whom, when it is known: beside "assigned", the name of who decided it reads as who has it. */
const givenTo = (i: ReviewItem, input: ReviewInput): string => { const line = input.decisions.find((d) => d.id === i.done?.decision); return (line?.issue && input.issues.find((x) => x.guid === line.issue)?.assignee) || '' }
export const byText = (i: ReviewItem, input: ReviewInput): string => (i.done?.what === 'assign' && givenTo(i, input) ? '' : i.done?.by ?? '')
export const doneText = (i: ReviewItem, input: ReviewInput, w: Words): string => (i.done ? { assign: givenTo(i, input) ? w.t('Assigned to {{who}}', { who: givenTo(i, input) }) : w.t('Assigned'), accept: w.t('Accepted'), later: w.t('Left for later'), close: w.t('Closed'), reopen: w.t('Opened again'), keep: w.t('Left as it was') }[i.done.what] : '')
/** "The finish crosses 9 fixings", twice: which finish, and how deep. */
function whichOne(i: ReviewItem, input: ReviewInput, w: Words): string {
  const run = input.clashes, c = i.about === 'cause' && run ? run.causes[i.cause!] : undefined, depth = c && i.proof.kind === 'clash' ? run!.clashes[i.proof.clash]?.depth : undefined
  return c ? [c.main && shortName(c.main.n), depth !== undefined && lengthText(depth, w.lang)].filter(Boolean).join(' · ') : ''
}
export default function Queue({ items, at, input, w, busy, onGo, onUndo }: { items: readonly ReviewItem[]; at: number; input: ReviewInput; w: Words; busy: boolean; onGo: (k: number) => void; onUndo: (i: ReviewItem) => void }) {
  let last = ''
  return (
    <div data-testid="review-queue">
      <p className="mb-3 max-w-[62ch] text-[13px] leading-relaxed text-[var(--text-dim)]">{w.t('First what is back, then what changed after somebody accepted it, what is new, what looks fixed and, last, what could not be checked. In each one, the most serious first.')}</p>
      <ol className="border-t border-[var(--border)]">
        {items.map((x, k) => {
          // What was there before has its own heading: it is not new.
          const title = groupText(x, w.t), head = title !== last && title
          last = title
          return (
            <li key={x.id} className="border-b border-[var(--border)]">
              {head && <h3 className="pt-4 pb-1 text-[12.5px] text-[var(--text-dim)]">{head}</h3>}
              <div className="flex items-center gap-2">
                <button type="button" aria-current={k === at ? 'step' : undefined} onClick={() => onGo(k)} className={`flex-1 min-w-0 flex items-start gap-2.5 min-h-[48px] py-3 text-left rounded-[7px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${k === at ? 'font-medium' : ''}`}>
                  <span aria-hidden className="mt-[3px] w-[16px] shrink-0">{x.done && <Check size={15} className="text-[var(--ok)]" />}</span>
                  <span className="min-w-0 text-[14px] leading-[1.45] [overflow-wrap:anywhere]">{sentenceOf(x, input, w.lang)}{whichOne(x, input, w) && <span className="block text-[12.5px] font-normal text-[var(--text-dim)]">{whichOne(x, input, w)}</span>}{x.done && <span className="block text-[12.5px] font-normal text-[var(--text-dim)]">{[doneText(x, input, w), byText(x, input)].filter(Boolean).join(' · ')}</span>}</span>
                </button>
                {x.done && <button type="button" disabled={busy} aria-label={`${w.t('Undo')}: ${actionText(x.done.what, w)}, ${sentenceOf(x, input, w.lang)}`} onClick={() => onUndo(x)} className="shrink-0 min-h-[44px] px-3 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{w.t('Undo')}</button>}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
