// The pieces of the page to decide: one row of one solution, a number that
// opens what it counts, and what is not known, with its reason.

import type { ReactNode } from 'react'
import { fmtInt } from '../../../ui'
import type { Delivery } from '../../../../../lib/workspace/projects/model'
import type { Got } from './useAgainst'
import type { Pieces } from './facts'
import type { Ot } from './strings'

export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
/** The same height in all the solutions, side by side: each row says its own name, also one under another on a phone. */
/** `level`: it is only there to keep the rows level side by side. One under the other it says nothing, and the page hides it. */
export const Cell = ({ label, children, id, level }: { label: string; children: ReactNode; id: string; level?: boolean }) => <div data-row={id} {...(level ? { 'data-level': '' } : {})} className="min-w-0 py-3 border-t border-[var(--border)]"><h3 className="text-[12.5px] text-[var(--text-dim)]">{label}</h3><div className="mt-1 space-y-1 text-[14px] leading-[1.45] [overflow-wrap:anywhere]">{children}</div></div>
/** All of them look the same: no colour says which one is better. */
export function Count({ n, text, onOpen, main }: { n: number; text: string; onOpen?: () => void; main?: boolean }) {
  const says = <><span className={`tabular-nums ${main ? 'text-[20px] leading-[1.2] font-semibold' : 'font-semibold'}`}>{fmtInt(n)}</span> <span>{text}</span></>
  return onOpen && n > 0 ? <button type="button" onClick={onOpen} className={`block min-h-[44px] sm:min-h-[26px] text-left rounded-[4px] underline decoration-[var(--border-strong)] underline-offset-[4px] hover:decoration-[var(--text)] ${ring}`}>{says}</button> : <p>{says}</p>
}
export const Dim = ({ children }: { children: ReactNode }) => <p className="text-[13px] text-[var(--text-dim)]">{children}</p>
export const Link = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => <button type="button" onClick={onClick} className={`inline-flex items-center min-h-[44px] sm:min-h-[26px] text-left text-[13.5px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] ${ring}`}>{children}</button>

export function whyPieces(o: Ot, p: Extract<Pieces, { known: false }>, d: Delivery, current: Delivery): string {
  switch (p.why) {
    case 'no-file': return o('It is not known: the model of {{label}} is not in this browser.', { label: p.own ? d.label : current.label })
    case 'other-model': return o('It is not known: it does not look like the same building as {{label}}.', { label: current.label })
    case 'too-big': return o('It is not known: this computer ran out of memory comparing them.')
    default: return o('It is not known: one of the two files could not be read.')
  }
}
/** While it is being compared, or when that did not work. Null: it is done. */
export function Waiting({ got, o, again }: { got: Got; o: Ot; again: () => void }) {
  return got.is === 'working' ? <p role="status" className="text-[13px] text-[var(--text-dim)] tabular-nums">{o('Comparing…')}{got.pct > 0 && got.pct < 100 ? ` ${Math.round(got.pct)} %` : ''}</p>
    : got.is === 'failed' ? <><p>{o('It could not be compared.')}</p><Link onClick={again}>{o('Try again')}</Link></> : null
}
