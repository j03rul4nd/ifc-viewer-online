// A name that is changed where it is: F2, or pressing it twice. What the file is
// (.pdf) is seen and is not touched. Enter keeps it, Esc leaves it as it was.

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { endingOf, stem } from '../../../lib/workspace/papers/order'
import { useY } from './strings'

export interface NameHandle { edit: () => void }
export default forwardRef<NameHandle, { name: string; onOpen?: () => void; onName: (typed: string, was: string) => void; /** By default one line; in a card, two. */ lines?: 1 | 2 | 'all'; className?: string }>(function Name({ name, onOpen, onName, lines = 1, className = '' }, at) {
  const y = useY(), [text, setText] = useState<string | null>(null), was = useRef(name), box = useRef<HTMLInputElement>(null), button = useRef<HTMLButtonElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(), end = endingOf(name)
  const edit = (): void => { clearTimeout(wait.current); was.current = name; setText(stem(name)) }
  useImperativeHandle(at, () => ({ edit }))
  const on = text !== null
  useEffect(() => { if (on) { box.current?.focus(); box.current?.select() } }, [on]); useEffect(() => () => clearTimeout(wait.current), [])
  const leave = (keep: boolean): void => { if (text === null) return; const t = text.trim(); setText(null); if (keep && t && t !== stem(was.current)) onName(t, was.current); requestAnimationFrame(() => { if (document.activeElement === document.body) button.current?.focus({ preventScroll: true }) }) }
  if (on) return (
    <span className={`flex min-w-0 items-center rounded-[6px] border border-[var(--border-control)] bg-[var(--surface)] text-[var(--text)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--focus-ring)] ${className}`} data-testid="name-edit" onClick={(e) => e.stopPropagation()}>
      <input ref={box} value={text} maxLength={180} aria-label={y('Name of the paper')} onChange={(e) => setText(e.target.value)} onBlur={() => leave(true)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); leave(true) } else if (e.key === 'Escape') { e.preventDefault(); leave(false) } }} className="min-w-0 flex-1 bg-transparent px-1.5 h-[44px] sm:h-[28px] text-[13px] focus:outline-none" />
      <span aria-hidden className="shrink-0 pr-2 text-[13px] text-[var(--text-faint)]">{end}</span></span>)
  return (
    <button ref={button} type="button" title={name} aria-keyshortcuts="F2" onDoubleClick={(e) => { e.stopPropagation(); edit() }}
      // One press opens it, and two change its name: the first one waits to see if there is a second.
      onClick={(e) => { if (!onOpen || e.ctrlKey || e.metaKey || e.shiftKey) return; e.stopPropagation(); clearTimeout(wait.current); if (e.detail === 0) onOpen(); else if (e.detail === 1) wait.current = setTimeout(onOpen, 260) }}
      onKeyDown={(e) => { if (e.key === 'F2') { e.preventDefault(); e.stopPropagation(); edit() } }}
      className={`min-w-0 max-w-full rounded-[6px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${lines === 1 ? 'truncate' : lines === 2 ? 'line-clamp-2 [overflow-wrap:anywhere]' : '[overflow-wrap:anywhere]'} ${className}`}>{name}</button>)
})
