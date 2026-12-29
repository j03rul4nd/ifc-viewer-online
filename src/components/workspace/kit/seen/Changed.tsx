// What a version did, seen: three marks with the colours and the shapes that its
// picture has, and its problems before and now. Each figure is the length of the
// list that it opens; what is not known has no figure.

import { ArrowRight } from 'lucide-react'
import { colourTokens } from '../../../../lib/compare/revision-view'
import { MARKS3, type MarkOf, type Marks3, type Step } from '../../../../lib/workspace/round/marks'
import { fmtInt } from '../../ui'
import { useSeen } from './strings'

const COLOUR: Record<MarkOf, string> = { added: 'var(--rc-added)', changed: 'var(--rc-moved)', removed: 'var(--rc-removed)' }
/** A cross, an arrow and a line: told apart without their colour. */
const SHAPE: Record<MarkOf, string> = { added: 'M8 3.5v9M3.5 8h9', changed: 'M3 8h9.5M9 4.5 12.5 8 9 11.5', removed: 'M3.5 8h9' }
const WORD: Record<MarkOf, string> = { added: '{{n}} new/{{n}} new', changed: '{{n}} moved or changed/{{n}} moved or changed', removed: '{{n}} gone/{{n}} gone' }
const press = 'k-press relative z-[1] inline-flex items-center min-h-[44px] sm:min-h-[28px] rounded-[6px] text-left hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

export function Mark({ of, size = 18, reshaped = 0, all = 1 }: { of: MarkOf; size?: number; /** Of the ones that changed, how many have another shape: in the picture they are of another colour. */ reshaped?: number; all?: number }) {
  const some = of === 'changed' && reshaped > 0
  return <svg aria-hidden width={size} height={size} viewBox="0 0 16 16" className="shrink-0" style={colourTokens()}><rect width="16" height="16" rx="4.5" fill={some && reshaped >= all ? 'var(--rc-reshaped)' : COLOUR[of]} />{some && reshaped < all && <path d="M16 4.5v7a4.5 4.5 0 0 1-4.5 4.5h-7a4.5 4.5 0 0 1-3.2-1.3L14.7 1.3A4.5 4.5 0 0 1 16 4.5Z" fill="var(--rc-reshaped)" />}<path d={SHAPE[of]} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /* theme-allow-color: the marks of the picture, the same in both themes */ /></svg>
}

/** Fixed, still there and new. The ones whose element went are only an outline: nobody fixed them. */
function Bar({ s }: { s: Step }) {
  const all = s.fixed + s.gone + s.same + s.unknown + s.new; if (!all) return null
  const part = (n: number, look: string): JSX.Element | null => (n ? <span className={`h-full ${look}`} style={{ flexGrow: n, minWidth: 3 }} /> : null)
  return <span aria-hidden data-testid="step-bar" className="flex gap-[2px] h-[6px] w-[132px] max-w-full shrink-0 rounded-full overflow-hidden">{part(s.fixed, 'bg-[var(--ok)]')}{part(s.gone, 'border border-[var(--border-strong)]')}{part(s.unknown, 'border border-dashed border-[var(--border-control)]')}{part(s.same, 'bg-[var(--text-faint)]')}{part(s.new, 'bg-[var(--danger)]')}</span>
}

export type ChangedTo = { mark: MarkOf } | { show: 'new' | 'same' | 'fixed' | 'gone' | 'unknown' } | { problems: true }
export default function Changed({ marks, step, note, full, line, onGo, className = '' }: {
  marks?: Marks3 | null; step?: Step | null
  /** What no figure says: "all of it moved 2 m". */ note?: string
  /** With each part of the problems, that is pressed too. */ full?: boolean
  /** At the head of its version, all in one line: the list below says already which are only repeated names. */ line?: boolean
  onGo: (to: ChangedTo) => void; className?: string
}) {
  const { t, many } = useSeen(), some = marks ? MARKS3.filter((k) => marks[k] > 0) : []
  const parts = step ? (['new', 'same', 'fixed', 'gone', 'unknown'] as const).filter((k) => step[k] > 0) : []
  return (
    <div data-testid="changed" className={`text-[13px] ${line ? 'sm:flex sm:flex-wrap sm:items-center sm:gap-x-8' : ''} ${className}`}>
      {some.length > 0 && <div className="flex flex-wrap gap-x-4">{some.map((k) => (
        <button key={k} type="button" data-figure={marks![k]} data-mark={k} onClick={() => onGo({ mark: k })} className={`${press} gap-1.5`}><Mark of={k} reshaped={marks!.reshaped} all={marks![k]} /><span>{many(t(WORD[k]), marks![k])}</span></button>
      ))}</div>}
      {note && <p className="text-[var(--text-dim)] [overflow-wrap:anywhere]">{note}</p>}
      {step && step.now + (step.before ?? 0) + step.fixed + step.gone > 0 && <>
        <button type="button" data-figure={step.now} data-step onClick={() => onGo({ problems: true })} className={`${press} flex-wrap gap-x-2.5 gap-y-1 py-1`}>
          {step.before === null ? <span>{many(t('{{n}} problem/{{n}} problems'), step.now)}</span>
            : <span className="inline-flex items-center gap-1 tabular-nums"><span className="sr-only">{t('Problems before: {{a}}. Now: {{b}}.', { a: fmtInt(step.before), b: fmtInt(step.now) })}</span><span aria-hidden className="text-[var(--text-dim)]">{fmtInt(step.before)}</span><ArrowRight aria-hidden size={13} className="text-[var(--text-faint)]" /><span aria-hidden>{many(t('{{n}} problem/{{n}} problems'), step.now)}</span></span>}
          <Bar s={step} />
          {!!step.names && !line && <span className="text-[var(--text-dim)]">{many(t('{{n}} is only a repeated name/{{n}} are only repeated names'), step.names)}</span>}
        </button>
        {full && parts.length > 0 && <div className="flex flex-wrap gap-x-4 text-[var(--text-dim)]">{parts.map((k) => <button key={k} type="button" data-figure={step[k]} data-show={k} onClick={() => onGo({ show: k })} className={`${press} gap-1.5`}><Dot k={k} />{many(t(PART[k]), step[k])}</button>)}</div>}
      </>}
    </div>
  )
}
const PART = { new: '{{n}} new problem/{{n}} new problems', same: '{{n}} still there/{{n}} still there', fixed: '{{n}} fixed/{{n}} fixed', gone: '{{n}} whose element is gone/{{n}} whose element is gone', unknown: '{{n}} that nobody can tell/{{n}} that nobody can tell' } as const
const LOOK = { new: 'bg-[var(--danger)]', same: 'bg-[var(--text-faint)]', fixed: 'bg-[var(--ok)]', gone: 'border border-[var(--border-control)]', unknown: 'border border-dashed border-[var(--border-control)]' } as const
/** Of a problem, the same colour and shape that it has in the bar. */
export const Dot = ({ k }: { k: keyof typeof LOOK }) => <span aria-hidden className={`w-[8px] h-[8px] ${LOOK[k]}`} />
