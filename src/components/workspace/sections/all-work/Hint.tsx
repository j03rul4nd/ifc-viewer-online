// What is usual here, to press. It is never put in by itself, and it is always
// said how many times it was so.

import type { LucideIcon } from 'lucide-react'
import { ring } from './pick'
import { wsLocale } from '../../i18n'
import { useA, type At } from './strings'

export const pill = `inline-flex items-center gap-1.5 h-[var(--tap,36px)] sm:h-[28px] rounded-full text-[13px] ${ring}`
/** What was counted: the ones that were for exactly so many days after they were written. */
const daysText = (a: At, d: number, n: number, of: number): string => (d === 0 ? a('The same day: {{n}} of {{of}}', { n, of }) : d === 1 ? a('The next day: {{n}} of {{of}}', { n, of }) : a('{{d}} days later: {{n}} of {{of}}', { d, n, of }))
const num = (n: number): string => new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: 2 }).format(n)
export function Hint({ icon: I, text, n, of, span, days, onClick }: { icon: LucideIcon; text: string; n?: number; of?: number; /** From how little to how much, when they were not all alike. */ span?: readonly [number, number]; /** Of a day: how many after it was written. */ days?: number; onClick: () => void }) {
  const a = useA(), why = n && span ? a('The last {{n}} like this were planned with {{low}} to {{high}} h', { n, low: num(span[0]), high: num(span[1]) }) : n ? a('Usual here: {{n}} of the last {{of}} like this', { n, of: of! }) : undefined, count = n && days !== undefined ? daysText(a, days, n, of!) : ''
  return <button type="button" onClick={onClick} title={[why, count].filter(Boolean).join('. ') || undefined} aria-label={why ? [text, why, count].filter(Boolean).join('. ') : undefined} className={`${pill} !h-auto min-h-[var(--tap,36px)] sm:min-h-[28px] flex-wrap gap-y-0 py-0.5 text-left px-2.5 bg-[var(--soft)] hover:bg-[var(--soft-2)] text-[var(--text-dim)] hover:text-[var(--text)] max-w-full`}><I aria-hidden size={13} className="shrink-0" /><span className="truncate">{text}</span>{n ? <span aria-hidden className="tabular-nums text-[12px] text-[var(--text-faint)]">{span ? `${num(span[0])}–${num(span[1])} h` : count || a('{{n}} of {{of}}', { n, of: of! })}</span> : null}</button>
}
/** What the numbers beside each one are. */
export function Usually() { const a = useA(); return <span className="text-[12px] text-[var(--text-dim)]">{a('Usual here:')}</span> }
