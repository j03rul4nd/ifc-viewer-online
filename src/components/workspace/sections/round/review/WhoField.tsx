// The name of a person, with the ones of this project under it. The list of the
// browser kept what was typed when one was chosen with the arrow, and "Mar" was
// saved instead of "Marta Ruiz": here the arrow writes the name in the field,
// and what is saved is always what is read in it.

import { useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'

const MOST = 6
const bare = (x: string): string => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

export default function WhoField({ label, list, value, names, disabled, className, input, onChange, onPick }: {
  label: string; /** What the names are, for who cannot see them. */ list: string; value: string; names: readonly string[]; disabled: boolean; className: string; input: RefObject<HTMLInputElement>
  onChange: (who: string) => void; /** One was chosen with the mouse or the finger. */ onPick: () => void
}) {
  // What the hand wrote, that the arrows do not change. Null: nothing yet, and all are offered.
  const id = useId(), kept = useRef(''), [typed, setTyped] = useState<string | null>(null), [at, setAt] = useState(-1)
  const found = typed === null || !bare(typed) ? names : names.filter((n) => bare(n).includes(bare(typed))), shown = found.slice(0, MOST), open = shown.length > 0 && !(shown.length === 1 && shown[0] === value && at < 0)
  const move = (by: number): void => {
    // Past the last one comes back what was written.
    const n = shown.length + 1, k = ((at + 1 + by + n) % n) - 1
    if (at < 0) kept.current = value
    setAt(k); onChange(k < 0 ? kept.current : shown[k])
  }
  const key = (e: KeyboardEvent): void => { if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey && !e.nativeEvent.isComposing) { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1) } }
  return (
    <div className="min-w-0">
      <label htmlFor={`${id}i`} className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{label}</label>
      <input id={`${id}i`} ref={input} role="combobox" aria-expanded={open} aria-controls={`${id}l`} aria-autocomplete="list" aria-activedescendant={open && at >= 0 ? `${id}${at}` : undefined} autoComplete="off" className={className} value={value} maxLength={120}
        onKeyDown={key} onChange={(e) => { setTyped(e.target.value); setAt(-1); onChange(e.target.value) }} />
      <ul id={`${id}l`} role="listbox" aria-label={list} className={`${open ? 'flex' : 'hidden'} mt-2 flex-wrap gap-1.5`}>
        {shown.map((n, k) => (
          <li key={n} id={`${id}${k}`} role="option" aria-selected={k === at} aria-disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (disabled) return; setTyped(n); setAt(-1); onChange(n); onPick() }}
            className={`inline-flex items-center max-w-full min-h-[44px] md:min-h-[30px] px-3 rounded-[8px] border text-[13px] cursor-pointer [overflow-wrap:anywhere] ${k === at || n === value ? 'border-[var(--text)] bg-[var(--surface-2)] font-medium' : 'border-[var(--border-control)] hover:bg-[var(--surface-2)]'}`}>{n}</li>
        ))}
      </ul>
    </div>
  )
}
