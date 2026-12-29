// Several short things in one field: Enter adds one, Backspace takes out the last.

import { useId, useState } from 'react'
import { X } from 'lucide-react'

export interface Option { value: string; label?: string }

export function Chips({ values, onChange, label, remove, options = [], placeholder, show, comma = false, max = 60, autoFocus, few }: {
  values: readonly string[]; onChange: (v: string[]) => void; label: string
  /** "Remove {{name}}", already in the language of the person. */
  remove: (name: string) => string
  options?: readonly Option[]; placeholder?: string; show?: (v: string) => string
  /** A comma also adds: not for values, that may have one inside. */
  comma?: boolean; max?: number; autoFocus?: boolean
  /** With many, only the first ones until it is asked for: "and 36 more". */
  few?: { show: number; more: (n: number) => string }
}) {
  const id = useId(), [text, setText] = useState(''), [all, setAll] = useState(false)
  // Two values that are called the same are one for the person: Wall and WallStandardCase.
  const name = (v: string): string => (show ? show(v) : v), seen = values.filter((v, i) => values.findIndex((x) => name(x) === name(v)) === i)
  const shown = few && !all && seen.length > few.show + 2 ? seen.slice(0, few.show) : seen
  const known = (t: string): string => { const x = t.trim().toLowerCase(); return options.find((o) => o.value.toLowerCase() === x || o.label?.toLowerCase() === x)?.value ?? t.trim() }
  const add = (t: string): void => {
    const next = (comma ? t.split(',') : [t]).map(known).filter((x) => x && !values.includes(x))
    setText('')
    if (next.length) onChange([...values, ...new Set(next)].slice(0, max))
  }
  return (
    <span className="flex min-h-[var(--tap,38px)] w-full flex-wrap items-center gap-1 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface-2)] px-1.5 py-1 focus-within:outline focus-within:outline-2 focus-within:outline-[var(--accent)] sm:min-h-[34px]">
      {shown.map((v) => (
        <span key={v} className="inline-flex max-w-full items-center gap-0.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] pl-2 text-[12.5px]" title={show ? v : undefined}>
          <span className="truncate">{name(v)}</span>
          <button type="button" aria-label={remove(name(v))} onClick={() => onChange(values.filter((x) => name(x) !== name(v)))} className="relative max-sm:before:absolute max-sm:before:content-[''] max-sm:before:-inset-y-[10px] max-sm:before:-inset-x-[6px] grid h-6 w-6 shrink-0 place-items-center text-[var(--text-faint)] hover:text-[var(--text)]"><X size={12} aria-hidden /></button>
        </span>
      ))}
      {shown.length < seen.length && <button type="button" onClick={() => setAll(true)} className="min-h-[24px] px-1 text-[12.5px] underline underline-offset-2">{few!.more(seen.length - shown.length)}</button>}
      <input aria-label={label} autoFocus={autoFocus} list={options.length ? id : undefined} value={text} maxLength={200} placeholder={values.length ? '' : placeholder}
        className="h-6 min-w-[90px] flex-1 bg-transparent px-1 text-[13px] text-[var(--text)] outline-none placeholder:text-[var(--text-faint)]"
        onChange={(e) => {
          const t = e.target.value
          // Chosen in the list: there is no key press to wait for.
          if ((comma && t.includes(',')) || (options.some((o) => o.value === t) && (e.nativeEvent as InputEvent).inputType !== 'insertText')) add(t); else setText(t)
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' && text.trim()) { e.preventDefault(); add(text) } else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1)) }}
        onBlur={() => { if (text.trim()) add(text) }} />
      {options.length > 0 && <datalist id={id}>{options.filter((o) => !values.includes(o.value)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</datalist>}
    </span>
  )
}
