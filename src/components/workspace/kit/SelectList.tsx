// The list that opens, for every `<select>` of the workspace at once. The select
// stays what it is, with its name, its value and its keys, and so do the screens
// and the tests that use it: only what opens is ours, and only for a mouse or the
// keys. A finger gets the wheel of its phone.
//
// `data-why` on an option is its second line, when a name alone does not say enough.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Check, Search } from 'lucide-react'
import { useFloat } from './float'
import { byKeys, byMouse } from './hand'
import { useK } from './strings'

interface Opt { at: number; text: string; why?: string; off: boolean; group?: string }
const SEARCH = 8, EDGE = 8
export const bare = (s: string): string => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const read = (s: HTMLSelectElement): Opt[] => [...s.options].map((o, at) => ({ at, text: o.text, why: o.dataset.why, off: o.disabled, group: o.parentElement instanceof HTMLOptGroupElement ? o.parentElement.label : undefined })).filter((o) => !s.options[o.at].hidden)

/** As if it had been chosen in the browser's own list: what listens hears the same. */
export function choose(s: HTMLSelectElement, at: number): void {
  if (s.selectedIndex === at) return
  s.selectedIndex = at
  s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }))
}
/** A list that shows several lines is already open. */
const ours = (t: EventTarget | null): HTMLSelectElement | null => { const s = (t as HTMLElement | null)?.closest?.('select'); return s && !s.multiple && s.size < 2 && !s.disabled ? s : null }

export default function SelectLists({ box }: { box: RefObject<HTMLElement> }) {
  const [of, setOf] = useState<HTMLSelectElement | null>(null), turn = useRef(0), now = useRef(of); now.current = of
  const close = useCallback((back = true) => { if (back) now.current?.focus({ preventScroll: true }); setOf(null) }, [])
  useEffect(() => {
    const el = box.current; if (!el) return
    const press = (e: MouseEvent): void => { const s = ours(e.target); if (!s || e.button || !byMouse()) return; e.preventDefault(); s.focus({ preventScroll: true }); turn.current++; setOf(now.current === s ? null : s) }
    const key = (e: KeyboardEvent): void => {
      const s = ours(e.target); if (!s || e.ctrlKey || e.metaKey || e.shiftKey || ![' ', 'Enter', 'ArrowDown', 'ArrowUp', 'F4'].includes(e.key)) return
      // Enter sends the form, as in any other field.
      if (e.key === 'Enter' && s.form) return
      e.preventDefault(); e.stopPropagation(); turn.current++; setOf(s)
    }
    el.addEventListener('mousedown', press); el.addEventListener('keydown', key)
    return () => { el.removeEventListener('mousedown', press); el.removeEventListener('keydown', key) }
  }, [box])
  if (!of || !of.isConnected) return null
  // Inside of the window it is in, so that it is of that window for its keys and for who does not see it.
  return createPortal(<List key={turn.current} of={of} close={close} />, of.closest<HTMLElement>('[role="dialog"]') ?? box.current ?? document.body)
}

function List({ of, close }: { of: HTMLSelectElement; close: (back?: boolean) => void }) {
  const k = useK(), all = useMemo(() => read(of), [of]), [q, setQ] = useState(''), find = all.length >= SEARCH
  const list = useMemo(() => { const x = bare(q); return x ? all.filter((o) => bare(`${o.text} ${o.why ?? ''} ${o.group ?? ''}`).includes(x)) : all }, [all, q])
  const [on, setOn] = useState(() => Math.max(0, all.findIndex((o) => o.at === of.selectedIndex)))
  const el = useRef<HTMLDivElement>(null), ul = useRef<HTMLUListElement>(null), [pos, setPos] = useState<React.CSSProperties>({ opacity: 0 }), typed = useRef({ s: '', t: 0 }), began = useRef<[number, number] | null>(null)
  const take = (o: Opt | undefined): void => { if (!o || o.off) return; close(); choose(of, o.at) }

  useLayoutEffect(() => {
    const a = of.getBoundingClientRect(), b = el.current!, wide = Math.min(Math.max(a.width, Math.min(b.offsetWidth, 380)), innerWidth - EDGE * 2), line = ul.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    const left = Math.max(EDGE, Math.min(find ? a.left : a.left - 4, innerWidth - wide - EDGE)), full = b.scrollHeight
    // Over the field, with the chosen one where the hand already is. With a search in it, or no room, under it.
    const top = !find && line ? a.top + a.height / 2 - (line.offsetTop + line.offsetHeight / 2) : a.bottom + 4
    const room = innerHeight - a.bottom - EDGE - 4, fits = !find && full <= innerHeight - EDGE * 2
    if (fits) setPos({ left, width: wide, top: Math.max(EDGE, Math.min(top, innerHeight - full - EDGE)) })
    else if (room >= Math.min(full, 240) || room >= a.top) setPos({ left, width: wide, top: a.bottom + 4, maxHeight: Math.min(room, 420) })
    else setPos({ left, width: wide, bottom: innerHeight - a.top + 4, maxHeight: Math.min(a.top - EDGE - 4, 420) })
    b.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true })
  }, [of, find])
  useFloat(el, true, true, { from: () => { const a = of.getBoundingClientRect(), b = el.current!.getBoundingClientRect(); return `50% ${Math.round(a.top + a.height / 2 - b.top)}px` } })
  useLayoutEffect(() => { ul.current?.querySelector('[data-now]')?.scrollIntoView?.({ block: 'nearest' }) }, [on, pos])

  useEffect(() => {
    const go = (to: number, by: number): void => { if (!list.length) return; let i = (to + list.length) % list.length; for (let k = 0; k < list.length && list[i].off; k++) i = (i + by + list.length) % list.length; setOn(i) }
    const key = (e: KeyboardEvent): void => {
      const stop = (): void => { e.preventDefault(); e.stopPropagation() }
      if (e.key === 'Escape') { stop(); close() }
      else if (e.key === 'Tab') { stop(); close() }
      else if (e.key === 'ArrowDown') { stop(); go(on + 1, 1) }
      else if (e.key === 'ArrowUp') { stop(); go(on - 1, -1) }
      else if (e.key === 'Home' && !q) { stop(); go(0, 1) }
      else if (e.key === 'End' && !q) { stop(); go(list.length - 1, -1) }
      else if (e.key === 'Enter' || (e.key === ' ' && !find)) { stop(); take(list[on]) }
      else if (!find && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        stop(); const t = typed.current, now = Date.now(); t.s = now - t.t < 700 ? t.s + e.key : e.key; t.t = now
        const x = bare(t.s), i = list.findIndex((o) => !o.off && bare(o.text).startsWith(x)); if (i >= 0) setOn(i)
      } else e.stopPropagation()
    }
    const out = (e: PointerEvent): void => { if (!el.current?.contains(e.target as Node)) { if (e.target === of || of.contains(e.target as Node)) return; close(false) } }
    // Pressed, moved to one and let go: it is chosen, as in any menu of a computer.
    const first = (e: PointerEvent): void => { began.current ??= [e.clientX, e.clientY] }
    const up = (e: PointerEvent): void => {
      const b = began.current, li = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-at]'); if (!b || Math.abs(e.clientX - b[0]) + Math.abs(e.clientY - b[1]) < 8) { removeEventListener('pointerup', up); return }
      if (li && ul.current?.contains(li)) take(all.find((o) => o.at === Number(li.dataset.at)))
    }
    const away = (e: Event): void => { if (!el.current?.contains(e.target as Node)) close(false) }
    addEventListener('keydown', key, true); addEventListener('pointerdown', out, true); addEventListener('pointermove', first, true); addEventListener('pointerup', up); addEventListener('resize', away); addEventListener('scroll', away, true)
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', out, true); removeEventListener('pointermove', first, true); removeEventListener('pointerup', up); removeEventListener('resize', away); removeEventListener('scroll', away, true) }
  })

  const id = 'k-list', name = of.getAttribute('aria-label') ?? of.labels?.[0]?.textContent ?? ''
  return (
    <div ref={el} style={pos} onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault() }} onClick={(e) => e.stopPropagation()}
      className="fixed z-[80] flex flex-col overflow-hidden rounded-[12px] bg-[var(--surface)] text-[var(--text)] shadow-[var(--float)] text-left font-normal">
      {find && <div className="relative shrink-0 p-1 pb-0"><Search aria-hidden size={14} className="absolute left-3.5 top-[14px] text-[var(--text-faint)]" />
        <input data-first role="combobox" aria-expanded aria-controls={id} aria-activedescendant={list[on] ? `${id}-${list[on].at}` : undefined} aria-label={name} value={q} onChange={(e) => { setQ(e.target.value); setOn(0) }} placeholder={k('Search')} className="w-full h-[34px] pl-8 pr-2 rounded-[8px] bg-[var(--soft)] text-[13px] outline-none placeholder:text-[var(--hint)]" /></div>}
      <ul ref={ul} id={id} role="listbox" aria-label={name} tabIndex={find ? undefined : -1} data-first={find ? undefined : ''} aria-activedescendant={!find && list[on] ? `${id}-${list[on].at}` : undefined} className="relative min-h-0 p-1 overflow-y-auto overscroll-contain outline-none">
        {list.map((o, i) => (
          <li key={o.at} role="presentation">
            {o.group && o.group !== list[i - 1]?.group && <p className="px-2 pt-2 pb-1 text-[12px] text-[var(--text-faint)]">{o.group}</p>}
            <div id={`${id}-${o.at}`} role="option" data-at={o.at} data-now={i === on ? '' : undefined} aria-selected={o.at === of.selectedIndex} aria-disabled={o.off || undefined} onMouseMove={() => { if (i !== on && !byKeys() && !o.off) setOn(i) }} onClick={() => take(o)}
              className={`flex items-start gap-1.5 min-h-[28px] pl-1.5 pr-3 py-[5px] rounded-[8px] text-[13px] leading-[18px] cursor-default select-none ${o.off ? 'text-[var(--text-faint)]' : i === on ? 'bg-[var(--soft-2)]' : ''}`}>
              <Check aria-hidden size={14} strokeWidth={2.4} className={`mt-[2px] shrink-0 ${o.at === of.selectedIndex ? '' : 'invisible'}`} />
              <span className="min-w-0 [overflow-wrap:anywhere]">{o.text || '—'}{o.why && <span className="block text-[12px] text-[var(--text-dim)]">{o.why}</span>}</span>
            </div>
          </li>))}
        {!list.length && <li className="px-2 py-2 text-[13px] text-[var(--text-dim)]">{k('Nothing with that name')}</li>}
      </ul>
    </div>
  )
}
