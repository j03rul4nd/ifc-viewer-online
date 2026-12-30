// `y`: the link of what is open, without looking for its button. With several
// open it is of the last one: the task over the list, and not the project under it.

import { useEffect, useRef } from 'react'
import { singleKeys } from '../../../lib/workspace/single-keys'

interface One { at: () => HTMLElement | null; run: () => void }
const open: One[] = []
const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]'
function hear(e: KeyboardEvent): void {
  if (e.key !== 'y' || e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !singleKeys() || (e.target as HTMLElement | null)?.closest?.(TYPING)) return
  // Under a window nothing is open.
  const modal = [...document.querySelectorAll('[aria-modal="true"]')].pop(), one = [...open].reverse().find((o) => { const el = o.at(); return !!el?.isConnected && (!modal || modal.contains(el)) })
  if (one) { e.preventDefault(); one.run() }
}
/** `on` false: one of many in a list, that is not what is open. */
export function useCopyKey(on: boolean, at: One['at'], run: () => void): void {
  const now = useRef(run), where = useRef(at); now.current = run; where.current = at
  useEffect(() => {
    if (!on) return
    const one: One = { at: () => where.current(), run: () => now.current() }
    if (!open.length) document.addEventListener('keydown', hear)
    open.push(one)
    return () => { open.splice(open.indexOf(one), 1); if (!open.length) document.removeEventListener('keydown', hear) }
  }, [on])
}
