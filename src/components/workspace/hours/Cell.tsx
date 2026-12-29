// The hours of one day in one line. It is a text field and not a number one: people
// write "1,5" and "1:30", and the arrows go to the next cell and do not add.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { readHours } from '../../../lib/workspace/hours/period'
import { draft, keepDraft } from '../../../lib/workspace/keep/draft'
import { plain } from './data'
import { useH } from './strings'

/** The one beside it, if there is one that can be written. */
function move(from: HTMLElement, row: number, col: number): boolean {
  const [r, c] = from.dataset.cell!.split(':').map(Number), box = from.closest('[data-cells]')
  for (let y = r + row, x = c + col, n = 0; n < 200; y += row, x += col, n++) {
    const next = box?.querySelector<HTMLInputElement>(`[data-cell="${y}:${x}"]`); if (!next) return false
    if (!next.disabled) { next.focus(); return true }
  }
  return false
}

export interface CellProps {
  value: number
  /** Row and column. */
  at: string
  label: string
  /** Where what is being typed is kept until it is saved. */
  kept: string
  /** The day has not come. */
  off?: boolean
  /** Of a project where this person only looks: it is read, and not written. */
  still?: boolean
  /** '' when it was saved; if not, why. */
  onSave: (hours: number) => Promise<string>
  /** What is wrong with it, or '' when it is right again. */
  onBad: (text: string) => void
  onFocus: () => void
  className?: string
}
export default function Cell({ value, at, label, kept, off, still, onSave, onBad, onFocus, className = '' }: CellProps) {
  const h = useH(), [text, setText] = useState<string | null>(() => draft<string>(kept)), [bad, setBad] = useState(false)
  // What was typed stays until what is saved comes back.
  const first = useRef(true), sent = useRef<number | null>(null)
  useEffect(() => {
    if (first.current) { first.current = false; if (text !== null) void save(); return }
    // Somebody wrote in it in another window while this was being typed: what is typed is not taken away, and what is there now is said.
    const typed = text === null ? null : readHours(text)
    if (text !== null && !(typed!.ok && typed!.hours === value)) { if (value !== sent.current) onBad(h('Meanwhile it was changed to {{n}} h in another window. Leave the cell to put yours, or press Esc.', { n: plain(value) })); return }
    setText(null); setBad(false); keepDraft(kept, null)
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  const say = (why: string): void => { setBad(!!why); onBad(why) }
  const save = async (): Promise<void> => {
    if (text === null) return
    const r = readHours(text)
    if (!r.ok) { say(r.why === 'step' ? h('In quarters of an hour: 1.25, 1.5 or 1.75.') : r.why === 'day' ? h('A day has 24 hours.') : h('Write only the hours, like 1.5 or 1:30.')); return }
    if (r.hours === value) { setText(null); say(''); keepDraft(kept, null); return }
    sent.current = r.hours; say(await onSave(r.hours))
  }
  // The phone puts the page away without asking: what is written goes in before.
  const last = useRef(save); last.current = save
  useEffect(() => { const away = (): void => { if (document.visibilityState === 'hidden') void last.current() }; document.addEventListener('visibilitychange', away); return () => document.removeEventListener('visibilitychange', away) }, [])
  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    const x = e.currentTarget, all = x.selectionStart === 0 && x.selectionEnd === x.value.length, go = (r: number, c: number): void => { e.preventDefault(); if (!move(x, r, c)) void save() }
    if (e.key === 'Enter' || e.key === 'ArrowDown') go(e.shiftKey ? -1 : 1, 0)
    else if (e.key === 'ArrowUp') go(-1, 0)
    else if (e.key === 'ArrowLeft' && !e.shiftKey && (all || x.selectionEnd === 0)) go(0, -1)
    else if (e.key === 'ArrowRight' && !e.shiftKey && (all || x.selectionStart === x.value.length)) go(0, 1)
    else if (e.key === 'Escape' && text !== null) { e.preventDefault(); setText(null); say(''); keepDraft(kept, null) }
  }
  return (
    <input data-cell={at} data-typing={text !== null || undefined} type="text" inputMode="decimal" autoComplete="off" aria-label={label} aria-invalid={bad || undefined} disabled={off || still} maxLength={12}
      value={text ?? (value ? plain(value) : '')} onChange={(e) => { setText(e.target.value); keepDraft(kept, e.target.value) }} onFocus={(e) => { e.currentTarget.select(); onFocus() }} onBlur={() => void save()} onKeyDown={onKey}
      className={`h-[44px] sm:h-[34px] rounded-[6px] border bg-transparent px-1.5 text-center text-[14px] tabular-nums text-[var(--text)] hover:border-[var(--border-control)] focus:border-[var(--accent)] focus:outline focus:outline-2 focus:outline-[var(--accent)] disabled:hover:border-transparent ${still ? 'disabled:opacity-100' : 'disabled:opacity-40'} ${bad ? 'border-[var(--danger)]' : value ? 'border-transparent bg-[var(--surface-2)] font-medium' : 'border-[var(--border)]'} ${className}`} />
  )
}
