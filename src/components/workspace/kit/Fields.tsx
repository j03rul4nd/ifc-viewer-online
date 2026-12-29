// The fields. The name is always above; the size says how much is expected; what
// is wrong is said under it when it is left, as what to do, and goes away while
// it is being put right.

import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { CalendarDays, X } from 'lucide-react'
import { localDay } from '../../../lib/workspace/work/model'
import { addDays } from '../../../lib/workspace/work/work-all'
import { namedDay } from '../dates'
import { wsLocale } from '../i18n'
import { readDay } from './day'
import { useK } from './strings'

/** How wide it is by what goes in it. */
const WIDE = { day: 'max-w-[190px]', number: 'max-w-[120px]', name: 'max-w-[320px]', full: '' }
const BOX = 'w-full h-[44px] sm:h-[34px] rounded-[8px] border bg-[var(--surface)] px-2.5 text-[13px] text-[var(--text)] placeholder:text-[var(--hint)] focus:outline focus:outline-2 focus:-outline-offset-1'
const line = (bad: boolean): string => (bad ? 'border-[var(--danger)] focus:outline-[var(--danger)]' : 'border-[var(--border-control)] focus:outline-[var(--focus-ring)]')

/** What is wrong is said on leaving, and is not said while it is being written. */
export function useFault(value: string, check?: (v: string) => string | null | undefined): { bad: string; leave: () => void; hush: () => void } {
  const [bad, setBad] = useState('')
  useEffect(() => { if (bad && !check?.(value)) setBad('') }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return { bad, leave: () => setBad(check?.(value) ?? ''), hush: () => setBad('') }
}

type Own = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'>
export function TextField({ label, value, onChange, check, hint, size = 'full', icon, clear, className = '', ...rest }: Own & {
  label: string; value: string; onChange: (v: string) => void; /** What is wrong with it, or nothing. */ check?: (v: string) => string | null | undefined
  hint?: ReactNode; size?: keyof typeof WIDE; icon?: ReactNode; /** With something written, a button takes it all out: in searches. */ clear?: boolean
}) {
  const id = useId(), k = useK(), box = useRef<HTMLInputElement>(null), { bad, leave, hush } = useFault(value, check)
  return (
    <div className={`min-w-0 ${WIDE[size]} ${className}`}>
      <label htmlFor={id} className="block mb-1 text-[12px] text-[var(--text-dim)]">{label}</label>
      <div className="relative">
        {icon && <span aria-hidden className="absolute left-2.5 inset-y-0 grid place-items-center text-[var(--text-faint)] pointer-events-none">{icon}</span>}
        <input ref={box} id={id} {...rest} value={value} onChange={(e) => { hush(); onChange(e.target.value) }} onBlur={(e) => { leave(); rest.onBlur?.(e) }} aria-invalid={bad ? true : undefined} aria-describedby={bad || hint ? `${id}-said` : undefined}
          className={`${BOX} ${line(!!bad)} ${icon ? '!pl-8' : ''} ${clear && value ? '!pr-9' : ''} ${size === 'number' ? 'tabular-nums' : ''}`} />
        {clear && value && <button type="button" aria-label={k('Clear what is written')} title={k('Clear what is written')} onClick={() => { onChange(''); box.current?.focus() }} className="absolute right-0 inset-y-0 w-[44px] sm:w-[34px] grid place-items-center text-[var(--text-dim)] hover:text-[var(--text)] rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><X aria-hidden size={14} /></button>}
      </div>
      <p id={`${id}-said`} role={bad ? 'alert' : undefined} className={`mt-1 text-[12px] empty:hidden ${bad ? 'text-[var(--danger)]' : 'text-[var(--text-faint)]'}`}>{bad || hint}</p>
    </div>
  )
}

/** A day, written as it is said: "tomorrow", "fri", "12/1". On leaving it says which day that is. */
export function DayField({ label, value, onChange, from, autoFocus, onDone }: { label: string; value: string; onChange: (d: string) => void; /** Not before this day. */ from?: string; autoFocus?: boolean; /** Enter, with a day that is right. */ onDone?: () => void }) {
  const k = useK(), today = localDay(new Date()), say = (d: string): string => (d ? namedDay(d) : ''), [text, setText] = useState(() => say(value)), told = useRef(value), asked = useRef<HTMLInputElement>(null)
  useEffect(() => { if (value !== told.current) { told.current = value; setText(say(value)) } }, [value])
  const read = (s: string): string | null => (!s.trim() ? '' : s === say(told.current) ? told.current : ((d) => (d && from && d < from ? null : d))(readDay(s, wsLocale(), today)))
  const keep = (): boolean => { const d = read(text); if (d === null) return false; if (d !== told.current) { told.current = d; onChange(d) } setText(say(d)); return true }
  const short = new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'numeric' }).format(new Date(`${addDays(today, 7)}T00:00:00`))
  return (
    <div className="relative max-w-[190px]">
      <TextField label={label} size="day" value={text} onChange={setText} autoFocus={autoFocus} autoComplete="off" spellCheck={false} onFocus={(e) => e.currentTarget.select()} onBlur={() => { keep() }}
        onKeyDown={(e) => { if (e.key === 'Enter' && text.trim()) { e.preventDefault(); if (keep()) onDone?.(); else e.currentTarget.blur() } }}
        check={(s) => (read(s) === null ? k('This is not a day. Write “{{one}}” or “{{two}}”.', { one: namedDay(addDays(today, 1)), two: short }) : '')} />
      {/* The calendar of the system is one press away, for who thinks in weeks. */}
      <button type="button" tabIndex={-1} aria-hidden onClick={() => { try { asked.current?.showPicker() } catch { asked.current?.focus() } }} className="absolute right-0 top-[22px] w-[34px] h-[44px] sm:h-[34px] grid place-items-center text-[var(--text-dim)] hover:text-[var(--text)]"><CalendarDays aria-hidden size={15} /></button>
      <input ref={asked} type="date" tabIndex={-1} aria-hidden min={from} value={value} onChange={(e) => { if (e.target.value) { told.current = e.target.value; setText(say(e.target.value)); onChange(e.target.value) } }} className="absolute right-0 bottom-0 w-0 h-0 opacity-0 pointer-events-none" />
    </div>
  )
}
